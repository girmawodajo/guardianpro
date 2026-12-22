/**
 * Non-Blocking Hardware Camera & Microphone Permission & Stream Coordinator
 *
 * Ensures:
 * 1. Camera & microphone permissions can be requested and verified cleanly without
 *    ever leaving hardware locked in the background (all probe tracks are stopped immediately).
 * 2. Video (camera) and Audio (microphone) never deadlock or block each other:
 *    - If combined acquisition fails, video and audio are negotiated independently.
 *    - Before any component opens a camera or microphone track, any previous internal
 *      holder on that hardware slot is gracefully released with a short HAL settle delay (~160ms)
 *      so Android/mobile drivers never fail with NotReadableError ("Hardware busy").
 */

export type HwPermissionState = 'granted' | 'prompt' | 'denied' | 'unavailable';

export interface MediaPermissionSnapshot {
  camera: HwPermissionState;
  microphone: HwPermissionState;
  hardwareLocked: boolean;
}

type HardwareSlot = 'camera' | 'microphone';

interface HolderRecord {
  ownerId: string;
  release: () => void;
}

const activeHolders: Record<HardwareSlot, Map<string, HolderRecord>> = {
  camera: new Map(),
  microphone: new Map(),
};

const listeners = new Set<(snap: MediaPermissionSnapshot) => void>();

const STORAGE_KEY = 'kg_hw_permissions_v1';

const waitMs = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function loadCachedState(): Pick<MediaPermissionSnapshot, 'camera' | 'microphone'> {
  if (typeof window === 'undefined') {
    return { camera: 'prompt', microphone: 'prompt' };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        camera: parsed.camera || 'prompt',
        microphone: parsed.microphone || 'prompt',
      };
    }
  } catch {
    // ignore storage errors
  }
  return { camera: 'prompt', microphone: 'prompt' };
}

function saveCachedState(camera: HwPermissionState, microphone: HwPermissionState) {
  if (typeof window === 'undefined') return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ camera, microphone }));
  } catch {
    // ignore storage errors
  }
}

let currentSnapshot: MediaPermissionSnapshot = {
  ...loadCachedState(),
  hardwareLocked: false,
};

function notifyListeners() {
  const isLocked = activeHolders.camera.size > 0 || activeHolders.microphone.size > 0;
  currentSnapshot = {
    ...currentSnapshot,
    hardwareLocked: isLocked,
  };
  listeners.forEach((cb) => {
    try {
      cb({ ...currentSnapshot });
    } catch {
      // ignore subscriber errors
    }
  });
}

export function getMediaPermissionSnapshot(): MediaPermissionSnapshot {
  return {
    ...currentSnapshot,
    hardwareLocked: activeHolders.camera.size > 0 || activeHolders.microphone.size > 0,
  };
}

export function subscribeMediaPermissions(
  cb: (snap: MediaPermissionSnapshot) => void
): () => void {
  listeners.add(cb);
  void refreshBrowserPermissionStates();
  cb(getMediaPermissionSnapshot());
  return () => {
    listeners.delete(cb);
  };
}

export function updateCachedPermissionState(
  partial: Partial<Pick<MediaPermissionSnapshot, 'camera' | 'microphone'>>
) {
  currentSnapshot = {
    ...currentSnapshot,
    ...partial,
  };
  saveCachedState(currentSnapshot.camera, currentSnapshot.microphone);
  notifyListeners();
}

let permissionWatcherInitialized = false;

export async function refreshBrowserPermissionStates(): Promise<MediaPermissionSnapshot> {
  if (typeof navigator === 'undefined') return getMediaPermissionSnapshot();

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    updateCachedPermissionState({
      camera: 'unavailable',
      microphone: 'unavailable',
    });
    return getMediaPermissionSnapshot();
  }

  if (navigator.permissions && typeof navigator.permissions.query === 'function') {
    const queryOne = async (name: 'camera' | 'microphone') => {
      try {
        const status = await navigator.permissions.query({ name: name as PermissionName });
        const mapped: HwPermissionState =
          status.state === 'granted'
            ? 'granted'
            : status.state === 'denied'
            ? 'denied'
            : 'prompt';
        updateCachedPermissionState({ [name]: mapped } as any);

        if (!permissionWatcherInitialized) {
          status.onchange = () => {
            const nextMapped: HwPermissionState =
              status.state === 'granted'
                ? 'granted'
                : status.state === 'denied'
                ? 'denied'
                : 'prompt';
            updateCachedPermissionState({ [name]: nextMapped } as any);
          };
        }
      } catch {
        // Safari/Firefox or strict iframe may not support querying 'camera' / 'microphone'
      }
    };

    await Promise.all([queryOne('camera'), queryOne('microphone')]);
    permissionWatcherInitialized = true;
  }

  return getMediaPermissionSnapshot();
}

export function stopStreamTracks(stream: MediaStream | null | undefined) {
  if (!stream) return;
  try {
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // ignore stop errors
      }
    });
  } catch {
    // ignore
  }
}

export function registerHardwareHolder(
  slot: HardwareSlot,
  ownerId: string,
  release: () => void
) {
  activeHolders[slot].set(ownerId, { ownerId, release });
  notifyListeners();
}

export function unregisterHardwareHolder(slot: HardwareSlot, ownerId: string) {
  activeHolders[slot].delete(ownerId);
  notifyListeners();
}

/**
 * Politely asks any other component currently using a hardware slot (camera or microphone)
 * to stop and free its MediaStream tracks first, then waits briefly for OS/Android HAL release.
 */
export async function releaseHardwareSlot(
  slot: HardwareSlot,
  exceptOwnerId?: string
): Promise<boolean> {
  let releasedAny = false;
  const entries = Array.from(activeHolders[slot].entries());
  for (const [ownerId, holder] of entries) {
    if (exceptOwnerId && ownerId === exceptOwnerId) continue;
    releasedAny = true;
    activeHolders[slot].delete(ownerId);
    try {
      holder.release();
    } catch {
      // ignore holder release error
    }
  }
  notifyListeners();
  if (releasedAny) {
    // Allow Android Camera2 / WebRTC Audio HAL to release exclusive hardware pipeline
    await waitMs(160);
  }
  return releasedAny;
}

export async function releaseAllHardware(): Promise<void> {
  const hadAny = activeHolders.camera.size > 0 || activeHolders.microphone.size > 0;
  for (const slot of ['camera', 'microphone'] as const) {
    const entries = Array.from(activeHolders[slot].entries());
    activeHolders[slot].clear();
    for (const [, holder] of entries) {
      try {
        holder.release();
      } catch {
        // ignore
      }
    }
  }
  notifyListeners();
  if (hadAny) {
    await waitMs(160);
  }
}

/**
 * Grants both Camera & Microphone permissions cleanly in a user gesture,
 * then IMMEDIATELY stops all probe tracks so hardware devices are NEVER left blocked.
 */
export async function grantCameraAndMicrophoneAccess(): Promise<{
  camera: HwPermissionState;
  microphone: HwPermissionState;
  message: string;
}> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
    updateCachedPermissionState({ camera: 'unavailable', microphone: 'unavailable' });
    return {
      camera: 'unavailable',
      microphone: 'unavailable',
      message: 'Browser mediaDevices API unavailable; using non-blocking remote stream mode.',
    };
  }

  // Ensure no internal feature is locking hardware before permission negotiation
  await releaseAllHardware();

  let camState: HwPermissionState = currentSnapshot.camera;
  let micState: HwPermissionState = currentSnapshot.microphone;

  // 1. Try combined prompt first so user approves Camera + Microphone together in one step
  try {
    const combined = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    const hasVideo = combined.getVideoTracks().length > 0;
    const hasAudio = combined.getAudioTracks().length > 0;
    // CRITICAL: Release tracks immediately so hardware camera/mic LED turns off & hardware is never blocked
    stopStreamTracks(combined);
    camState = hasVideo ? 'granted' : camState;
    micState = hasAudio ? 'granted' : micState;
    updateCachedPermissionState({ camera: camState, microphone: micState });
    return {
      camera: camState,
      microphone: micState,
      message: 'Camera and Microphone permissions granted cleanly without locking hardware.',
    };
  } catch (err: any) {
    // If combined failed (e.g. one hardware device is missing, muted at OS level, or denied),
    // test each device independently so one never blocks the other!
    console.warn('Combined camera+mic grant fell back to independent non-blocking probes:', err?.name);
  }

  // 2. Probe Camera independently & release immediately
  try {
    const camStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
    stopStreamTracks(camStream);
    camState = 'granted';
  } catch (err: any) {
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'SecurityError') {
      camState = 'denied';
    } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
      camState = 'unavailable';
    }
  }

  await waitMs(100);

  // 3. Probe Microphone independently & release immediately
  try {
    const micStream = await navigator.mediaDevices.getUserMedia({ video: false, audio: true });
    stopStreamTracks(micStream);
    micState = 'granted';
  } catch (err: any) {
    if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError' || err?.name === 'SecurityError') {
      micState = 'denied';
    } else if (err?.name === 'NotFoundError' || err?.name === 'DevicesNotFoundError') {
      micState = 'unavailable';
    }
  }

  updateCachedPermissionState({ camera: camState, microphone: micState });

  const parts: string[] = [];
  parts.push(camState === 'granted' ? 'Camera granted' : `Camera: ${camState}`);
  parts.push(micState === 'granted' ? 'Microphone granted' : `Microphone: ${micState}`);

  return {
    camera: camState,
    microphone: micState,
    message: `${parts.join(' · ')} (hardware tracks released).`,
  };
}

/**
 * Acquires a hardware camera stream (optionally with audio) safely without blocking hardware:
 * - Releases any conflicting holder and waits for HAL release settle.
 * - Falls back through constraint tiers AND gracefully drops audio if mic is busy/denied
 *   so camera hardware is never blocked by microphone unavailability.
 */
export async function acquireCameraStreamNonBlocking(options: {
  facingMode: 'user' | 'environment';
  withAudio: boolean;
  ownerId: string;
  onReleaseVideo: () => void;
  onReleaseAudio?: () => void;
}): Promise<{
  stream: MediaStream | null;
  hasAudio: boolean;
  error: any;
}> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      hasAudio: false,
      error: Object.assign(new Error('mediaDevices API unavailable'), { name: 'SecurityError' }),
    };
  }

  await releaseHardwareSlot('camera', options.ownerId);
  if (options.withAudio) {
    await releaseHardwareSlot('microphone', `${options.ownerId}_audio`);
  }

  const videoCandidates: MediaTrackConstraints[] = [
    { facingMode: options.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } },
    { facingMode: options.facingMode },
  ];

  const hasLiveVideoTrack = (s: MediaStream) =>
    s.getVideoTracks().some((track) => track.readyState === 'live');

  // Try video + audio only if requested, then fall back to video-only seamlessly
  let lastError: any = null;

  if (options.withAudio) {
    for (const vConstraint of videoCandidates) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: vConstraint,
          audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        });
        if (!hasLiveVideoTrack(stream)) {
          stopStreamTracks(stream);
          lastError = Object.assign(new Error('Camera stream returned no live video tracks'), {
            name: 'NotReadableError',
          });
          continue;
        }
        updateCachedPermissionState({ camera: 'granted', microphone: 'granted' });
        registerHardwareHolder('camera', options.ownerId, options.onReleaseVideo);
        if (stream.getAudioTracks().length > 0 && options.onReleaseAudio) {
          registerHardwareHolder('microphone', `${options.ownerId}_audio`, options.onReleaseAudio);
        }
        return { stream, hasAudio: stream.getAudioTracks().length > 0, error: null };
      } catch (err: any) {
        lastError = err;
        // Do NOT abort early on NotAllowed/NotReadable if audio caused it; let video-only probe decide!
      }
    }
  }

  // Video-only tiers (camera never gets blocked by microphone permissions/busy mic)
  const fallbackCandidates: MediaStreamConstraints[] = [
    { video: { facingMode: options.facingMode, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false },
    { video: { facingMode: options.facingMode }, audio: false },
    { video: true, audio: false },
  ];

  for (const constraints of fallbackCandidates) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      if (!hasLiveVideoTrack(stream)) {
        stopStreamTracks(stream);
        lastError = Object.assign(new Error('Camera stream returned no live video tracks'), {
          name: 'NotReadableError',
        });
        continue;
      }
      updateCachedPermissionState({ camera: 'granted' });
      registerHardwareHolder('camera', options.ownerId, options.onReleaseVideo);
      return { stream, hasAudio: false, error: null };
    } catch (err: any) {
      lastError = err;
      if (
        err?.name === 'NotAllowedError' ||
        err?.name === 'PermissionDeniedError' ||
        err?.name === 'SecurityError'
      ) {
        updateCachedPermissionState({ camera: 'denied' });
        break;
      }
    }
  }

  if (lastError?.name === 'NotFoundError' || lastError?.name === 'DevicesNotFoundError') {
    updateCachedPermissionState({ camera: 'unavailable' });
  }
  return { stream: null, hasAudio: false, error: lastError };
}

/**
 * Acquires a hardware microphone stream safely without blocking camera video:
 * - If CameraModal holds an idle audio track alongside video, releases ONLY that audio track first.
 * - Immediately releases hardware once the caller unregisters/stops.
 */
export async function acquireMicrophoneStreamNonBlocking(options: {
  ownerId: string;
  onRelease: () => void;
}): Promise<{
  stream: MediaStream | null;
  error: any;
}> {
  if (!navigator.mediaDevices?.getUserMedia) {
    return {
      stream: null,
      error: Object.assign(new Error('mediaDevices API unavailable'), { name: 'SecurityError' }),
    };
  }

  await releaseHardwareSlot('microphone', options.ownerId);

  const candidates: MediaStreamConstraints[] = [
    {
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      },
      video: false,
    },
    { audio: true, video: false },
  ];

  let lastError: any = null;
  for (const constraints of candidates) {
    try {
      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      updateCachedPermissionState({ microphone: 'granted' });
      registerHardwareHolder('microphone', options.ownerId, options.onRelease);
      return { stream, error: null };
    } catch (err: any) {
      lastError = err;
      if (
        err?.name === 'NotAllowedError' ||
        err?.name === 'PermissionDeniedError' ||
        err?.name === 'SecurityError'
      ) {
        updateCachedPermissionState({ microphone: 'denied' });
        break;
      }
    }
  }

  if (lastError?.name === 'NotFoundError' || lastError?.name === 'DevicesNotFoundError') {
    updateCachedPermissionState({ microphone: 'unavailable' });
  }
  return { stream: null, error: lastError };
}
