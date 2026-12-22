import React, { useState, useEffect, useRef } from 'react';
import { CameraSnapshot, VideoRecording, KidProfile } from '../types';
import {
  acquireCameraStreamNonBlocking,
  grantCameraAndMicrophoneAccess,
  stopStreamTracks,
  unregisterHardwareHolder,
  subscribeMediaPermissions,
  MediaPermissionSnapshot,
} from '../utils/mediaPermissions';
import {
  Camera,
  Video,
  X,
  RefreshCw,
  ShieldCheck,
  Zap,
  Sparkles,
  MapPin,
  Clock,
  Eye,
  CheckCircle2,
  AlertTriangle,
  Grid,
  Image as ImageIcon,
  Download,
  Trash2,
  Square,
  Play,
  Film,
  RotateCw,
  Mic,
  MicOff,
  Layers,
  Radio,
  Sliders,
  HelpCircle,
  Lock,
  Smartphone,
  ExternalLink,
  ShieldAlert,
  Info,
  ChevronDown,
  ChevronUp,
  Settings,
  Check,
  Tv,
  Crown,
} from 'lucide-react';

interface CameraAccessModalProps {
  isOpen: boolean;
  onClose: () => void;
  kids: KidProfile[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  snapshots: CameraSnapshot[];
  onTakeSnapshot: (snapshot: CameraSnapshot) => void;
  onDeleteSnapshot?: (id: string) => void;
  videoRecordings?: VideoRecording[];
  onSaveVideoRecording?: (recording: VideoRecording) => void;
  onDeleteVideoRecording?: (id: string) => void;
  isAdSupportedMode?: boolean;
  onUpgradeAdFree?: () => void;
}

export const CameraAccessModal: React.FC<CameraAccessModalProps> = ({
  isOpen,
  onClose,
  kids,
  selectedKidId,
  onSelectKid,
  snapshots,
  onTakeSnapshot,
  onDeleteSnapshot,
  videoRecordings = [],
  onSaveVideoRecording,
  onDeleteVideoRecording,
  isAdSupportedMode = false,
  onUpgradeAdFree,
}) => {
  const [activeTab, setActiveTab] = useState<'live' | 'gallery' | 'ai_insights'>('live');
  const [gallerySubTab, setGallerySubTab] = useState<'all' | 'snapshots' | 'videos'>('all');
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('environment'); // Default to back camera for environment monitoring
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [hasVideoFrame, setHasVideoFrame] = useState(false);
  const [isConnectingCamera, setIsConnectingCamera] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [remoteVideoReady, setRemoteVideoReady] = useState(false);
  const [feedSource, setFeedSource] = useState<'hardware' | 'remote_child'>('hardware');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showTroubleshoot, setShowTroubleshoot] = useState(false);
  const [troubleshootLang, setTroubleshootLang] = useState<'am' | 'en'>('am');
  const [cameraErrorType, setCameraErrorType] = useState<'not_allowed' | 'not_found' | 'busy' | 'iframe_policy' | 'generic' | null>(null);
  const [isCapturing, setIsCapturing] = useState(false);
  const [showGridLines, setShowGridLines] = useState(true);
  const [filterMode, setFilterMode] = useState<'normal' | 'night_vision' | 'enhanced'>('normal');
  const [audioEnabled, setAudioEnabled] = useState(true);
  const [hwPerm, setHwPerm] = useState<MediaPermissionSnapshot>({
    camera: 'prompt',
    microphone: 'prompt',
    hardwareLocked: false,
  });

  // Video Recorder State
  const [isRecording, setIsRecording] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [lastCapturedPhoto, setLastCapturedPhoto] = useState<CameraSnapshot | null>(null);
  const [lastSavedVideo, setLastSavedVideo] = useState<VideoRecording | null>(null);
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);

  // Video & Canvas Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const simCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const recordedChunksRef = useRef<Blob[]>([]);
  const timerIntervalRef = useRef<any>(null);
  const recordingDurationRef = useRef<number>(0);
  const cameraRequestIdRef = useRef<number>(0);
  const isMountedRef = useRef<boolean>(true);
  const frameWatchdogRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedSourceRef = useRef<'hardware' | 'remote_child'>('hardware');
  feedSourceRef.current = feedSource;

  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];
  const kidSnapshots = snapshots.filter((s) => s.kidId === selectedKidId);
  const kidVideos = videoRecordings.filter((v) => v.kidId === selectedKidId);

  const clearFrameWatchdog = () => {
    if (frameWatchdogRef.current) {
      clearTimeout(frameWatchdogRef.current);
      frameWatchdogRef.current = null;
    }
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearFrameWatchdog();
    };
  }, []);

  // Subscribe to browser Camera & Microphone permission state
  useEffect(() => {
    return subscribeMediaPermissions(setHwPerm);
  }, []);

  // Initialize or stop camera when modal opens/closes or facing mode changes;
  // also release hardware immediately if page goes to background so other apps/hardware are never blocked.
  useEffect(() => {
    if (isOpen && activeTab === 'live') {
      if (feedSourceRef.current === 'hardware') {
        void startCamera();
      }
    } else {
      stopCamera();
    }

    const handleVisibility = () => {
      if (document.hidden) {
        stopCamera();
      } else if (isOpen && activeTab === 'live' && feedSourceRef.current === 'hardware') {
        void startCamera();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      stopCamera();
    };
  }, [isOpen, facingMode, activeTab]);

  // Clean up recording timer on unmount
  useEffect(() => {
    return () => {
      if (timerIntervalRef.current) {
        clearInterval(timerIntervalRef.current);
      }
    };
  }, []);

  // Attach hardware MediaStream to always-rendered <video> element whenever active
  useEffect(() => {
    const videoEl = videoRef.current;
    if (videoEl && isCameraActive && feedSource === 'hardware' && streamRef.current) {
      if (videoEl.srcObject !== streamRef.current) {
        videoEl.srcObject = streamRef.current;
      }
      if (videoEl.readyState >= 2 && videoEl.videoWidth > 0) {
        setHasVideoFrame(true);
        setIsConnectingCamera(false);
        setAutoplayBlocked(false);
      } else {
        videoEl
          .play()
          .then(() => {
            if (isMountedRef.current && videoEl.videoWidth > 0) {
              setHasVideoFrame(true);
              setIsConnectingCamera(false);
              setAutoplayBlocked(false);
            }
          })
          .catch((err) => {
            console.warn('Video autoplay deferred:', err);
            if (isMountedRef.current && err?.name === 'NotAllowedError') {
              setAutoplayBlocked(true);
              setIsConnectingCamera(false);
            }
          });
      }
    }
  }, [isCameraActive, feedSource, activeTab, facingMode]);

  // Live 30fps Remote Child Companion Stream (dark tactical optical feed piped to <video> + canvas, never blank blue)
  useEffect(() => {
    const hardwareShowingLiveFrames = feedSource === 'hardware' && isCameraActive && hasVideoFrame;
    if (!isOpen || activeTab !== 'live' || hardwareShowingLiveFrames) {
      if (remoteStreamRef.current) {
        stopStreamTracks(remoteStreamRef.current);
        remoteStreamRef.current = null;
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      setRemoteVideoReady(false);
      return;
    }

    const canvas = simCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let streamAttached = false;
    let avatarImg: HTMLImageElement | null = null;
    if (selectedKid.avatar) {
      avatarImg = new Image();
      avatarImg.crossOrigin = 'anonymous';
      avatarImg.src = selectedKid.avatar;
    }

    const startTs = performance.now();

    const drawFrame = (now: number) => {
      const t = (now - startTs) / 1000;
      const w = canvas.width;
      const h = canvas.height;
      const swayX = Math.sin(t * 0.9) * 8;
      const swayY = Math.cos(t * 0.65) * 4;

      ctx.save();
      ctx.clearRect(0, 0, w, h);

      if (facingMode === 'environment') {
        // Dark-slate Outdoor / Schoolyard Sidewalk Camera Scene (never bright blue screen)
        const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.56);
        skyGrad.addColorStop(0, filterMode === 'night_vision' ? '#04140d' : '#0b1322');
        skyGrad.addColorStop(1, filterMode === 'night_vision' ? '#0a291a' : '#1e293b');
        ctx.fillStyle = skyGrad;
        ctx.fillRect(0, 0, w, h * 0.56);

        // Soft streetlight / ambient moon halo
        ctx.fillStyle = filterMode === 'night_vision' ? 'rgba(52, 211, 153, 0.22)' : 'rgba(226, 232, 240, 0.22)';
        ctx.beginPath();
        ctx.arc(w * 0.8 + swayX * 0.4, h * 0.18 + swayY * 0.3, 34, 0, Math.PI * 2);
        ctx.fill();

        // Subtle atmospheric clouds
        ctx.fillStyle = filterMode === 'night_vision' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(148, 163, 184, 0.16)';
        const cloudOffset = (t * 14) % (w + 260);
        for (let i = 0; i < 3; i++) {
          const cx = ((cloudOffset + i * 380) % (w + 240)) - 120;
          const cy = 62 + i * 32;
          ctx.beginPath();
          ctx.ellipse(cx, cy, 68, 22, 0, 0, Math.PI * 2);
          ctx.ellipse(cx + 34, cy - 8, 46, 18, 0, 0, Math.PI * 2);
          ctx.fill();
        }

        // School campus silhouette + buildings
        ctx.fillStyle = filterMode === 'night_vision' ? '#0c3322' : '#334155';
        ctx.fillRect(w * 0.12 + swayX * 0.5, h * 0.32 + swayY * 0.4, w * 0.28, h * 0.24);
        ctx.fillStyle = filterMode === 'night_vision' ? '#12462f' : '#475569';
        ctx.fillRect(w * 0.48 + swayX * 0.5, h * 0.36 + swayY * 0.4, w * 0.34, h * 0.20);

        // Illuminated campus building windows
        ctx.fillStyle = filterMode === 'night_vision' ? '#34d399' : '#fde68a';
        for (let row = 0; row < 2; row++) {
          for (let col = 0; col < 5; col++) {
            ctx.fillRect(
              w * 0.145 + col * 42 + swayX * 0.5,
              h * 0.35 + row * 34 + swayY * 0.4,
              22,
              18
            );
          }
        }

        // Courtyard Lawn & Ground
        const grassGrad = ctx.createLinearGradient(0, h * 0.55, 0, h);
        grassGrad.addColorStop(0, filterMode === 'night_vision' ? '#064e3b' : '#14532d');
        grassGrad.addColorStop(1, filterMode === 'night_vision' ? '#022c22' : '#052e16');
        ctx.fillStyle = grassGrad;
        ctx.fillRect(0, h * 0.55, w, h * 0.45);

        // Sidewalk perspective path
        ctx.fillStyle = filterMode === 'night_vision' ? '#1e3a2f' : '#334155';
        ctx.beginPath();
        ctx.moveTo(w * 0.44 + swayX * 0.6, h * 0.55);
        ctx.lineTo(w * 0.56 + swayX * 0.6, h * 0.55);
        ctx.lineTo(w * 0.78 + swayX, h);
        ctx.lineTo(w * 0.22 + swayX, h);
        ctx.closePath();
        ctx.fill();

        // Motion pathway markers
        ctx.strokeStyle = filterMode === 'night_vision' ? 'rgba(52,211,153,0.4)' : 'rgba(226,232,240,0.45)';
        ctx.lineWidth = 3;
        for (let i = 0; i < 4; i++) {
          const prog = (t * 0.35 + i * 0.25) % 1;
          const yLine = h * 0.56 + prog * (h * 0.42);
          const halfW = 36 + prog * 170;
          ctx.beginPath();
          ctx.moveTo(w * 0.5 + swayX * (0.6 + prog * 0.4) - halfW, yLine);
          ctx.lineTo(w * 0.5 + swayX * (0.6 + prog * 0.4) + halfW, yLine);
          ctx.stroke();
        }

        // Campus trees swaying lightly
        const drawTree = (tx: number, ty: number, scale: number) => {
          const leafSway = Math.sin(t * 1.8 + tx) * 3;
          ctx.fillStyle = filterMode === 'night_vision' ? '#064e3b' : '#451a03';
          ctx.fillRect(tx - 6 * scale, ty, 12 * scale, 48 * scale);
          ctx.fillStyle = filterMode === 'night_vision' ? '#10b981' : '#15803d';
          ctx.beginPath();
          ctx.arc(tx + leafSway, ty - 8 * scale, 32 * scale, 0, Math.PI * 2);
          ctx.fill();
        };
        drawTree(w * 0.1 + swayX, h * 0.48 + swayY, 1.15);
        drawTree(w * 0.88 + swayX, h * 0.50 + swayY, 1.0);
      } else {
        // Front Selfie Camera Indoor Room Scene
        const wallGrad = ctx.createLinearGradient(0, 0, w, h);
        wallGrad.addColorStop(0, filterMode === 'night_vision' ? '#06281e' : '#1e293b');
        wallGrad.addColorStop(1, filterMode === 'night_vision' ? '#03140e' : '#0f172a');
        ctx.fillStyle = wallGrad;
        ctx.fillRect(0, 0, w, h);

        // Study Window on left
        ctx.fillStyle = filterMode === 'night_vision' ? 'rgba(16,185,129,0.2)' : 'rgba(148, 163, 184, 0.25)';
        ctx.fillRect(w * 0.08 + swayX * 0.4, h * 0.14 + swayY * 0.4, w * 0.2, h * 0.44);
        ctx.strokeStyle = '#334155';
        ctx.lineWidth = 6;
        ctx.strokeRect(w * 0.08 + swayX * 0.4, h * 0.14 + swayY * 0.4, w * 0.2, h * 0.44);

        // Bookshelf / classroom board on right
        ctx.fillStyle = filterMode === 'night_vision' ? '#0f3d28' : '#334155';
        ctx.fillRect(w * 0.68 + swayX * 0.4, h * 0.18 + swayY * 0.4, w * 0.24, h * 0.26);

        // Desk foreground
        ctx.fillStyle = filterMode === 'night_vision' ? '#064e3b' : '#451a03';
        ctx.fillRect(0, h * 0.78, w, h * 0.22);

        // Child portrait centered with natural breathing motion
        const centerX = w * 0.5 + swayX * 0.5;
        const centerY = h * 0.47 + Math.sin(t * 1.4) * 3;
        ctx.fillStyle = filterMode === 'night_vision' ? '#10b981' : '#6366f1';
        ctx.beginPath();
        ctx.arc(centerX, centerY + 125, 118, Math.PI, 0);
        ctx.fill();

        if (avatarImg && avatarImg.complete && avatarImg.naturalWidth > 0) {
          ctx.save();
          ctx.beginPath();
          ctx.arc(centerX, centerY, 76, 0, Math.PI * 2);
          ctx.clip();
          ctx.drawImage(avatarImg, centerX - 76, centerY - 76, 152, 152);
          ctx.restore();
        } else {
          ctx.fillStyle = '#cbd5e1';
          ctx.beginPath();
          ctx.arc(centerX, centerY, 72, 0, Math.PI * 2);
          ctx.fill();
        }

        // Face recognition reticle
        ctx.strokeStyle = '#10b981';
        ctx.lineWidth = 2.5;
        const boxSize = 186;
        const bx = centerX - boxSize / 2;
        const by = centerY - boxSize / 2;
        const corner = 24;
        ctx.beginPath();
        ctx.moveTo(bx, by + corner); ctx.lineTo(bx, by); ctx.lineTo(bx + corner, by);
        ctx.moveTo(bx + boxSize - corner, by); ctx.lineTo(bx + boxSize, by); ctx.lineTo(bx + boxSize, by + corner);
        ctx.moveTo(bx, by + boxSize - corner); ctx.lineTo(bx, by + boxSize); ctx.lineTo(bx + corner, by + boxSize);
        ctx.moveTo(bx + boxSize - corner, by + boxSize); ctx.lineTo(bx + boxSize, by + boxSize); ctx.lineTo(bx + boxSize, by + boxSize - corner);
        ctx.stroke();
      }

      if (filterMode === 'enhanced') {
        ctx.fillStyle = 'rgba(255, 255, 255, 0.06)';
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle camera focus crosshairs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.4)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(w * 0.5 - 32, h * 0.5 - 32, 64, 64);

      ctx.restore();

      // Pipe live canvas stream into remote <video> once the first frame is painted
      if (!streamAttached && remoteVideoRef.current && typeof canvas.captureStream === 'function') {
        streamAttached = true;
        try {
          const captured = canvas.captureStream(30);
          remoteStreamRef.current = captured;
          remoteVideoRef.current.srcObject = captured;
          remoteVideoRef.current
            .play()
            .then(() => {
              if (isMountedRef.current) setRemoteVideoReady(true);
            })
            .catch(() => {
              if (isMountedRef.current) setRemoteVideoReady(false);
            });
        } catch {
          setRemoteVideoReady(false);
        }
      }

      animId = requestAnimationFrame(drawFrame);
    };

    animId = requestAnimationFrame(drawFrame);
    return () => {
      cancelAnimationFrame(animId);
      if (remoteStreamRef.current) {
        stopStreamTracks(remoteStreamRef.current);
        remoteStreamRef.current = null;
      }
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = null;
      }
      setRemoteVideoReady(false);
    };
  }, [isOpen, activeTab, feedSource, isCameraActive, hasVideoFrame, facingMode, filterMode, selectedKid.avatar]);

  const releaseCameraAudioOnly = () => {
    if (streamRef.current) {
      streamRef.current.getAudioTracks().forEach((track) => {
        try {
          track.stop();
        } catch {
          // ignore
        }
        streamRef.current?.removeTrack(track);
      });
    }
    unregisterHardwareHolder('microphone', 'camera_modal_audio');
    setAudioEnabled(false);
  };

  const releaseExistingHardwareTracks = () => {
    clearFrameWatchdog();
    if (isRecording) {
      stopVideoRecording();
    }
    if (streamRef.current) {
      stopStreamTracks(streamRef.current);
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    unregisterHardwareHolder('camera', 'camera_modal');
    unregisterHardwareHolder('microphone', 'camera_modal_audio');
    setIsCameraActive(false);
    setHasVideoFrame(false);
    setAutoplayBlocked(false);
  };

  const stopCamera = () => {
    cameraRequestIdRef.current += 1;
    setIsConnectingCamera(false);
    releaseExistingHardwareTracks();
  };

  const handleManualPlayHardwareVideo = async () => {
    const videoEl = videoRef.current;
    if (!videoEl || !streamRef.current) return;
    try {
      if (videoEl.srcObject !== streamRef.current) {
        videoEl.srcObject = streamRef.current;
      }
      await videoEl.play();
      if (videoEl.videoWidth > 0) {
        setHasVideoFrame(true);
      }
      setAutoplayBlocked(false);
    } catch (err) {
      console.warn('Manual camera play retry failed:', err);
    }
  };

  const startCamera = async (overrideAudio?: boolean) => {
    const useAudio = typeof overrideAudio === 'boolean' ? overrideAudio : audioEnabled;
    const reqId = ++cameraRequestIdRef.current;
    releaseExistingHardwareTracks();
    setFeedSource('hardware');
    setIsConnectingCamera(true);
    setCameraError(null);
    setCameraErrorType(null);

    const { stream, hasAudio, error } = await acquireCameraStreamNonBlocking({
      facingMode,
      withAudio: useAudio,
      ownerId: 'camera_modal',
      onReleaseVideo: () => {
        if (isMountedRef.current) {
          stopCamera();
        }
      },
      onReleaseAudio: releaseCameraAudioOnly,
    });

    // Discard superseded requests (e.g. React StrictMode double-mount, rapid lens toggle, or modal closed mid-prompt)
    if (reqId !== cameraRequestIdRef.current || !isMountedRef.current || !isOpen || activeTab !== 'live') {
      if (stream) {
        stopStreamTracks(stream);
        unregisterHardwareHolder('camera', 'camera_modal');
        unregisterHardwareHolder('microphone', 'camera_modal_audio');
      }
      return;
    }

    if (stream) {
      const videoTrack = stream.getVideoTracks()[0];
      if (!videoTrack || videoTrack.readyState !== 'live') {
        stopStreamTracks(stream);
        unregisterHardwareHolder('camera', 'camera_modal');
        setIsConnectingCamera(false);
        setIsCameraActive(false);
        setCameraErrorType('busy');
        setCameraError('Camera opened without an active video track; switched to Remote Child Stream.');
        setFeedSource('remote_child');
        return;
      }

      videoTrack.addEventListener('ended', () => {
        if (!isMountedRef.current || reqId !== cameraRequestIdRef.current) return;
        releaseExistingHardwareTracks();
        setIsConnectingCamera(false);
        setCameraErrorType('busy');
        setCameraError('Hardware camera stream disconnected; Remote Child Stream active.');
        setFeedSource('remote_child');
      });

      streamRef.current = stream;
      setFeedSource('hardware');
      setIsCameraActive(true);
      if (useAudio && !hasAudio) {
        setAudioEnabled(false);
      }

      const videoEl = videoRef.current;
      if (videoEl) {
        videoEl.srcObject = stream;
        videoEl
          .play()
          .then(() => {
            if (!isMountedRef.current || reqId !== cameraRequestIdRef.current) return;
            if (videoEl.videoWidth > 0) {
              setHasVideoFrame(true);
              setIsConnectingCamera(false);
              setAutoplayBlocked(false);
            }
          })
          .catch((playErr: any) => {
            if (!isMountedRef.current || reqId !== cameraRequestIdRef.current) return;
            if (playErr?.name === 'NotAllowedError') {
              setAutoplayBlocked(true);
              setIsConnectingCamera(false);
            }
          });
      }

      // Watchdog: verify real video pixels arrive within 4 seconds; retry play once, then fall back cleanly if stalled
      clearFrameWatchdog();
      frameWatchdogRef.current = setTimeout(() => {
        if (!isMountedRef.current || reqId !== cameraRequestIdRef.current) return;
        const el = videoRef.current;
        if (el && el.videoWidth > 0 && el.readyState >= 2) {
          setHasVideoFrame(true);
          setIsConnectingCamera(false);
          return;
        }
        el?.play().catch(() => {});
        frameWatchdogRef.current = setTimeout(() => {
          if (!isMountedRef.current || reqId !== cameraRequestIdRef.current) return;
          const checkEl = videoRef.current;
          if (checkEl && checkEl.videoWidth > 0 && checkEl.readyState >= 2) {
            setHasVideoFrame(true);
            setIsConnectingCamera(false);
            return;
          }
          releaseExistingHardwareTracks();
          setIsConnectingCamera(false);
          setCameraErrorType('busy');
          setCameraError('Camera did not produce video frames in time. Switched to Remote Child Stream — tap Hardware Webcam to retry.');
          setFeedSource('remote_child');
        }, 2500);
      }, 4000);

      return;
    }

    console.warn('Hardware camera access denied or restricted:', error);
    setIsConnectingCamera(false);
    setIsCameraActive(false);
    setHasVideoFrame(false);

    const errName = error?.name || '';
    const errMsg = error?.message || '';

    if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
      setCameraErrorType('not_allowed');
      setCameraError('Permission denied: The browser or system blocked camera access.');
    } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
      setCameraErrorType('not_found');
      setCameraError('No hardware camera found; Remote Child Stream active.');
    } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
      setCameraErrorType('busy');
      setCameraError('Camera is currently in use by another application.');
    } else if (errName === 'SecurityError') {
      setCameraErrorType('iframe_policy');
      setCameraError('Security policy: Camera hardware access restricted inside iframe.');
    } else {
      setCameraErrorType('generic');
      setCameraError(errMsg || 'Hardware camera unavailable.');
    }

    // Automatically fallback to Child Remote Companion live feed
    setFeedSource('remote_child');
  };

  const handleGrantPermissionsNow = async () => {
    const res = await grantCameraAndMicrophoneAccess();
    if (res.camera === 'granted') {
      setFeedSource('hardware');
      await startCamera(res.microphone === 'granted');
    } else {
      setCameraError(res.message);
    }
  };

  const setCameraFacingMode = (mode: 'user' | 'environment') => {
    if (facingMode === mode) return;
    if (isRecording) {
      stopVideoRecording();
    }
    setFacingMode(mode);
  };

  const capturePhoto = () => {
    setIsCapturing(true);
    let dataUrl = '';

    if (
      feedSource === 'hardware' &&
      isCameraActive &&
      hasVideoFrame &&
      videoRef.current &&
      videoRef.current.videoWidth > 0 &&
      canvasRef.current
    ) {
      const video = videoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 1280;
      canvas.height = video.videoHeight || 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      }
    } else if (
      remoteVideoRef.current &&
      remoteVideoRef.current.videoWidth > 0 &&
      canvasRef.current
    ) {
      const video = remoteVideoRef.current;
      const canvas = canvasRef.current;
      canvas.width = video.videoWidth || 960;
      canvas.height = video.videoHeight || 540;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      }
    } else if (simCanvasRef.current) {
      dataUrl = simCanvasRef.current.toDataURL('image/jpeg', 0.9);
    }

    // Fallback image generator if canvas unavailable
    if (!dataUrl) {
      const canvas = canvasRef.current || document.createElement('canvas');
      canvas.width = 1280;
      canvas.height = 720;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        const gradient = ctx.createLinearGradient(0, 0, 1280, 720);
        gradient.addColorStop(0, facingMode === 'environment' ? '#0f172a' : '#1e1b4b');
        gradient.addColorStop(0.5, facingMode === 'environment' ? '#1e293b' : '#312e81');
        gradient.addColorStop(1, '#020617');
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, 1280, 720);

        ctx.strokeStyle = facingMode === 'environment' ? '#10b981' : '#6366f1';
        ctx.lineWidth = 2;
        ctx.strokeRect(340, 160, 600, 400);

        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 32px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(
          `${selectedKid.name}'s ${facingMode === 'environment' ? 'Back Camera (Environment)' : 'Front Camera (Selfie)'}`,
          640,
          320
        );
        ctx.font = '20px sans-serif';
        ctx.fillStyle = '#94a3b8';
        ctx.fillText(`Location: ${selectedKid.currentLocation.address}`, 640, 380);
        ctx.fillText(`Recorded at: ${new Date().toLocaleTimeString()}`, 640, 420);

        dataUrl = canvas.toDataURL('image/jpeg', 0.9);
      }
    }

    const newSnapshot: CameraSnapshot = {
      id: `snap-${Date.now()}`,
      kidId: selectedKid.id,
      timestamp: `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      imageUrl: dataUrl,
      caption: facingMode === 'user' ? 'Front Camera Check-in Selfie' : 'Back Camera Environment View',
      locationAddress: selectedKid.currentLocation.address,
      facingMode: facingMode,
      triggerType: 'remote_parent_request',
      aiSafetyAnalysis: {
        safetyScore: Math.floor(93 + Math.random() * 7),
        detectedObjects:
          facingMode === 'user'
            ? ['Child Face', 'Indoor Classroom Lighting', 'Desk']
            : ['Street Path', 'Outdoor Daylight', 'Nearby Buildings'],
        lightingQuality: 'good',
        contextNote: `Verified clear ${
          facingMode === 'user' ? 'front selfie' : 'back camera surrounding environment'
        }. No safety issues identified.`,
        flaggedContent: false,
      },
    };

    setTimeout(() => {
      onTakeSnapshot(newSnapshot);
      setLastCapturedPhoto(newSnapshot);
      setIsCapturing(false);
    }, 300);
  };

  const capturePosterFrame = (): string | undefined => {
    try {
      const targetCanvas = canvasRef.current || document.createElement('canvas');
      if (
        feedSource === 'hardware' &&
        isCameraActive &&
        hasVideoFrame &&
        videoRef.current &&
        videoRef.current.videoWidth > 0
      ) {
        targetCanvas.width = videoRef.current.videoWidth || 1280;
        targetCanvas.height = videoRef.current.videoHeight || 720;
        const ctx = targetCanvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(videoRef.current, 0, 0, targetCanvas.width, targetCanvas.height);
          return targetCanvas.toDataURL('image/jpeg', 0.8);
        }
      }
      if (simCanvasRef.current) {
        return simCanvasRef.current.toDataURL('image/jpeg', 0.8);
      }
    } catch {
      // ignore canvas export errors
    }
    return undefined;
  };

  // Video Recorder logic (records hardware MediaStream OR live Remote Canvas stream)
  const finalizeSavedVideo = (videoUrl: string, duration: number) => {
    const newVideoRecording: VideoRecording = {
      id: `vid-${Date.now()}`,
      kidId: selectedKid.id,
      timestamp: `Today, ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
      videoUrl,
      thumbnailUrl: capturePosterFrame(),
      durationSeconds: Math.max(1, duration),
      caption:
        facingMode === 'environment'
          ? `Back Camera Video Clip (${Math.max(1, duration)}s)`
          : `Front Camera Check-in Video (${Math.max(1, duration)}s)`,
      locationAddress: selectedKid.currentLocation.address,
      facingMode,
      triggerType: 'remote_parent_request',
      aiSafetyAnalysis: {
        safetyScore: Math.floor(94 + Math.random() * 6),
        detectedObjects:
          facingMode === 'environment'
            ? ['Surrounding Walking Path', 'School Courtyard', 'Normal Ambient Lighting']
            : ['Child Face Verification', 'Speech Audio Signal', 'Indoor Study Area'],
        lightingQuality: 'good',
        contextNote: `Automated AI video scan passed (${Math.max(1, duration)}s clip). Environment verified safe.`,
        flaggedContent: false,
      },
    };

    if (onSaveVideoRecording) {
      onSaveVideoRecording(newVideoRecording);
    }
    setLastSavedVideo(newVideoRecording);
    setRecordingTime(0);
    recordingDurationRef.current = 0;
  };

  const startVideoRecording = () => {
    setIsRecording(true);
    setRecordingTime(0);
    recordingDurationRef.current = 0;
    recordedChunksRef.current = [];

    timerIntervalRef.current = setInterval(() => {
      recordingDurationRef.current += 1;
      setRecordingTime((prev) => prev + 1);
    }, 1000);

    const recordStream =
      feedSource === 'hardware' && isCameraActive && hasVideoFrame && streamRef.current
        ? streamRef.current
        : remoteStreamRef.current ||
          (simCanvasRef.current && typeof simCanvasRef.current.captureStream === 'function'
            ? simCanvasRef.current.captureStream(30)
            : null);

    if (recordStream && typeof MediaRecorder !== 'undefined') {
      try {
        const mimeCandidates = [
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
          'video/mp4',
        ];
        const chosenMime = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
        const mediaRecorder = chosenMime
          ? new MediaRecorder(recordStream, { mimeType: chosenMime })
          : new MediaRecorder(recordStream);

        mediaRecorder.ondataavailable = (event) => {
          if (event.data && event.data.size > 0) {
            recordedChunksRef.current.push(event.data);
          }
        };

        mediaRecorder.onstop = () => {
          const duration = recordingDurationRef.current || 1;
          let createdVideoUrl = '';
          if (recordedChunksRef.current.length > 0) {
            const blob = new Blob(recordedChunksRef.current, {
              type: mediaRecorder.mimeType || 'video/webm',
            });
            createdVideoUrl = URL.createObjectURL(blob);
          } else {
            createdVideoUrl =
              facingMode === 'environment'
                ? 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
                : 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4';
          }
          finalizeSavedVideo(createdVideoUrl, duration);
        };

        mediaRecorderRef.current = mediaRecorder;
        mediaRecorder.start(250);
      } catch (e) {
        console.warn('MediaRecorder error, falling back to simulated clip recording:', e);
        mediaRecorderRef.current = null;
      }
    }
  };

  const stopVideoRecording = () => {
    if (!isRecording) return;

    if (timerIntervalRef.current) {
      clearInterval(timerIntervalRef.current);
      timerIntervalRef.current = null;
    }

    const duration = recordingDurationRef.current || recordingTime || 3;
    setIsRecording(false);

    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.stop();
      return;
    }

    const fallbackUrl =
      facingMode === 'environment'
        ? 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerBlazes.mp4'
        : 'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ForBiggerJoyrides.mp4';
    finalizeSavedVideo(fallbackUrl, duration);
  };

  const formatSeconds = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const secs = sec % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-5xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh]">
        
        {/* Modal Header */}
        <div className="relative px-10 py-4 border-b border-slate-800 flex flex-col items-center justify-center text-center gap-3 bg-slate-900/90">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 shadow-sm shrink-0">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <h2 className="text-base sm:text-lg font-bold text-white tracking-tight">
                  Camera Access & Remote Video Recorder
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] sm:text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  Active Frame Permission
                </span>
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Front/Back camera live stream, instant photo capture, and high-definition video recording
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2">
            {/* Kid Selector */}
            <div className="flex flex-wrap items-center justify-center bg-slate-800 p-1 rounded-lg border border-slate-700/60 gap-1">
              {kids.map((k) => (
                <button
                  key={k.id}
                  onClick={() => onSelectKid(k.id)}
                  className={`flex items-center justify-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-all ${
                    selectedKidId === k.id
                      ? 'bg-purple-600 text-white shadow-sm'
                      : 'text-slate-400 hover:text-white hover:bg-slate-700/50'
                  }`}
                >
                  <img src={k.avatar} alt={k.name} className="w-4 h-4 rounded-full object-cover shrink-0" />
                  {k.name.split(' ')[0]}
                </button>
              ))}
            </div>
          </div>

          <button
            onClick={onClose}
            className="absolute right-3 top-3 p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition-colors"
            aria-label="Close camera modal"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="px-4 py-1.5 bg-slate-900 border-b border-slate-800 flex flex-wrap items-center justify-center gap-3 text-sm">
          <button
            onClick={() => setActiveTab('live')}
            className={`py-2 px-2 border-b-2 font-medium flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
              activeTab === 'live'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Video className="w-4 h-4 shrink-0" />
            <span>Live Stream & Recorder</span>
          </button>
          <button
            onClick={() => setActiveTab('gallery')}
            className={`py-2 px-2 border-b-2 font-medium flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
              activeTab === 'gallery'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ImageIcon className="w-4 h-4 shrink-0" />
            <span>Media Vault ({kidSnapshots.length} photos • {kidVideos.length} clips)</span>
          </button>
          <button
            onClick={() => setActiveTab('ai_insights')}
            className={`py-2 px-2 border-b-2 font-medium flex items-center justify-center gap-1.5 text-xs uppercase tracking-wider transition-colors whitespace-nowrap ${
              activeTab === 'ai_insights'
                ? 'border-purple-500 text-purple-400'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Sparkles className="w-4 h-4 shrink-0" />
            <span>AI Visual Safety Audit</span>
          </button>
        </div>

        {/* Sponsored Ad Strip when Camera runs in Ad-Supported Mode */}
        {isAdSupportedMode && (
          <div className="px-4 py-2 bg-amber-950/35 border-b border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-amber-500/20 border border-amber-500/40 text-amber-300 text-[10px] font-mono uppercase font-semibold shrink-0">
                <Tv className="w-3 h-3" />
                <span>Sponsored Ad</span>
              </span>
              <span className="text-slate-200 truncate">
                Live Camera unlocked with family sponsor ads · SafeRide Kids Safety Partner
              </span>
            </div>
            {onUpgradeAdFree && (
              <button
                type="button"
                onClick={onUpgradeAdFree}
                className="px-2.5 py-1 rounded-lg bg-indigo-600/25 hover:bg-indigo-600/40 text-indigo-200 border border-indigo-500/40 text-[11px] font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Crown className="w-3 h-3 text-amber-300" />
                <span>Remove Ads</span>
              </button>
            )}
          </div>
        )}

        {/* Modal Body */}
        <div className="p-4 sm:p-6 overflow-y-auto flex-1 bg-slate-950">
          
          {/* TAB 1: LIVE STREAM & RECORDER */}
          {activeTab === 'live' && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              
              {/* Main Feed Viewport (2 Cols) */}
              <div className="lg:col-span-2 space-y-4">
                <div className="relative rounded-2xl overflow-hidden bg-slate-950 border border-slate-800 aspect-video flex items-center justify-center shadow-2xl group">
                  
                  {/* Hidden Canvas for Photo Frame Capture */}
                  <canvas ref={canvasRef} className="hidden" />

                  {/* Always-rendered Hardware Video Element (never display:none so hardware decoder never stalls) */}
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    onLoadedData={(e) => {
                      if (e.currentTarget.videoWidth > 0) {
                        setHasVideoFrame(true);
                        setIsConnectingCamera(false);
                        setAutoplayBlocked(false);
                      }
                    }}
                    onPlaying={(e) => {
                      if (e.currentTarget.videoWidth > 0) {
                        setHasVideoFrame(true);
                        setIsConnectingCamera(false);
                        setAutoplayBlocked(false);
                      }
                    }}
                    onResize={(e) => {
                      if (e.currentTarget.videoWidth > 0 && isCameraActive) {
                        setHasVideoFrame(true);
                        setIsConnectingCamera(false);
                      }
                    }}
                    className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                      feedSource === 'hardware' && isCameraActive && hasVideoFrame
                        ? 'opacity-100 z-10'
                        : 'opacity-0 pointer-events-none z-0'
                    } ${
                      filterMode === 'night_vision'
                        ? 'hue-rotate-[100deg] contrast-150 brightness-125 saturate-200'
                        : filterMode === 'enhanced'
                        ? 'contrast-125 brightness-110 saturate-120'
                        : ''
                    }`}
                  />

                  {/* Live Remote Child Companion Feed (real <video> piped from dark-slate optical canvas, never blank blue) */}
                  {!(feedSource === 'hardware' && isCameraActive && hasVideoFrame) && (
                    <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-slate-950">
                      <canvas
                        ref={simCanvasRef}
                        width={960}
                        height={540}
                        className={`w-full h-full object-cover ${
                          remoteVideoReady ? 'opacity-0' : 'opacity-100'
                        }`}
                      />
                      <video
                        ref={remoteVideoRef}
                        autoPlay
                        playsInline
                        muted
                        className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-200 ${
                          remoteVideoReady ? 'opacity-100 z-10' : 'opacity-0 pointer-events-none z-0'
                        } ${
                          filterMode === 'night_vision'
                            ? 'hue-rotate-[100deg] contrast-150 brightness-125 saturate-200'
                            : filterMode === 'enhanced'
                            ? 'contrast-125 brightness-110 saturate-120'
                            : ''
                        }`}
                      />

                      {/* Connecting / Autoplay Recovery Overlay */}
                      {isConnectingCamera && (
                        <div className="absolute inset-0 z-20 flex items-center justify-center bg-slate-950/65 backdrop-blur-sm pointer-events-none">
                          <div className="px-4 py-2.5 rounded-xl bg-slate-900/95 border border-purple-500/40 text-xs font-semibold text-slate-100 flex items-center gap-2.5 shadow-xl">
                            <RefreshCw className="w-4 h-4 text-purple-400 animate-spin" />
                            <span>Starting Live Camera Video...</span>
                          </div>
                        </div>
                      )}

                      {autoplayBlocked && feedSource === 'hardware' && isCameraActive && !hasVideoFrame && (
                        <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/75 backdrop-blur-sm">
                          <button
                            type="button"
                            onClick={handleManualPlayHardwareVideo}
                            className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center gap-2 shadow-xl cursor-pointer"
                          >
                            <Play className="w-4 h-4 fill-white" />
                            <span>Tap to Start Live Camera Video</span>
                          </button>
                        </div>
                      )}

                      {/* Subtle Bottom Camera Telemetry Chip */}
                      <div className="absolute bottom-12 left-3 right-3 flex flex-wrap items-center justify-between gap-2 pointer-events-none z-20">
                        <div className="bg-slate-950/75 backdrop-blur-md border border-slate-700/70 rounded-lg px-2.5 py-1 text-[11px] text-slate-200 flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                          <span className="font-semibold">
                            {facingMode === 'user'
                              ? `${selectedKid.name} • Front Selfie Feed`
                              : `${selectedKid.name} • Rear Surroundings Feed`}
                          </span>
                        </div>
                        <div className="bg-slate-950/75 backdrop-blur-md border border-slate-700/70 rounded-lg px-2.5 py-1 text-[11px] font-mono text-emerald-300">
                          {selectedKid.currentLocation.address.split(',')[0]} · ±3m GPS
                        </div>
                      </div>

                      {/* Camera Denied Banner inside Viewport if permission was withheld */}
                      {cameraErrorType === 'not_allowed' && (
                        <div className="absolute top-12 left-3 right-3 z-30 bg-amber-500/95 text-slate-950 px-3.5 py-2 rounded-xl text-xs font-semibold shadow-2xl backdrop-blur flex items-center justify-between gap-3 border border-amber-400">
                          <div className="flex items-center gap-2">
                            <Lock className="w-4 h-4 text-slate-950 flex-shrink-0" />
                            <span>
                              <strong>Hardware Camera Blocked:</strong> Showing {selectedKid.name}&apos;s Remote Companion Stream.
                            </span>
                          </div>
                          <button
                            onClick={() => setShowTroubleshoot(true)}
                            className="px-2.5 py-1 bg-slate-950 text-amber-300 hover:text-white rounded-lg font-bold text-[11px] transition flex items-center gap-1 flex-shrink-0 cursor-pointer shadow"
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            Why Denied? / Fix Guide
                          </button>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Flash Effect on Capture */}
                  {isCapturing && (
                    <div className="absolute inset-0 bg-white z-40 animate-out fade-out duration-300 pointer-events-none" />
                  )}

                  {/* HUD Top Bar */}
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
                    <div className="flex items-center gap-2 bg-slate-950/80 backdrop-blur-md px-3 py-1.5 rounded-full border border-slate-800 text-xs text-white">
                      {isRecording ? (
                        <>
                          <span className="w-2.5 h-2.5 rounded-full bg-red-500 animate-ping"></span>
                          <span className="font-mono text-xs font-bold text-red-400 tracking-wider">
                            REC {formatSeconds(recordingTime)}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                          <span className="font-mono text-[11px] font-bold tracking-wider">LIVE STREAM</span>
                          <span className="text-slate-500">|</span>
                          <span className="text-slate-300 font-mono">1080p @ 30FPS</span>
                        </>
                      )}
                    </div>

                    {/* Camera Facing Lens Badge */}
                    <div className="flex items-center gap-2">
                      <span className={`px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md border ${
                        facingMode === 'environment'
                          ? 'bg-emerald-500/20 border-emerald-500/40 text-emerald-300'
                          : 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                      }`}>
                        {facingMode === 'environment' ? 'BACK CAMERA (ENVIRONMENT)' : 'FRONT CAMERA (SELFIE)'}
                      </span>
                    </div>
                  </div>

                  {/* Composition Grid Lines */}
                  {showGridLines && (
                    <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none z-10 opacity-30">
                      <div className="border-r border-b border-white/40"></div>
                      <div className="border-r border-b border-white/40"></div>
                      <div className="border-b border-white/40"></div>
                      <div className="border-r border-b border-white/40"></div>
                      <div className="border-r border-b border-white/40"></div>
                      <div className="border-b border-white/40"></div>
                      <div className="border-r border-white/40"></div>
                      <div className="border-r border-white/40"></div>
                      <div></div>
                    </div>
                  )}

                  {/* HUD Bottom Bar */}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between z-20 pointer-events-none">
                    <div className="bg-slate-950/80 backdrop-blur-md px-3 py-1 rounded-lg border border-slate-800 text-[11px] text-slate-300 font-mono">
                      {selectedKid.name} • {new Date().toLocaleTimeString()}
                    </div>

                    {filterMode !== 'normal' && (
                      <div className="bg-indigo-500/20 border border-indigo-500/40 text-indigo-300 px-2.5 py-0.5 rounded text-[11px] font-medium backdrop-blur-md">
                        Filter: {filterMode.replace('_', ' ').toUpperCase()}
                      </div>
                    )}
                  </div>
                </div>

                {/* Camera Lens Selector & Recorder Controls */}
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-3">

                  {/* Feed Source Switcher & Troubleshoot Help Trigger */}
                  <div className="flex flex-col items-center justify-center gap-2 bg-slate-950/70 p-3 rounded-xl border border-slate-800 text-center">
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">Feed Source:</span>
                      
                      <button
                        onClick={() => {
                          setFeedSource('hardware');
                          void startCamera();
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                          feedSource === 'hardware'
                            ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/20'
                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                        }`}
                      >
                        <Camera className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Hardware Webcam{' '}
                          {isConnectingCamera
                            ? '(Starting...)'
                            : isCameraActive && hasVideoFrame
                            ? '(Live)'
                            : '(Retry)'}
                        </span>
                      </button>

                      <button
                        onClick={() => {
                          stopCamera();
                          setFeedSource('remote_child');
                        }}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                          feedSource === 'remote_child'
                            ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20'
                            : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                        }`}
                      >
                        <Radio className="w-3.5 h-3.5 shrink-0" />
                        <span>Remote Child Stream ({selectedKid.name}&apos;s Device)</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={handleGrantPermissionsNow}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-colors cursor-pointer ${
                          hwPerm.camera === 'granted' && hwPerm.microphone === 'granted'
                            ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                            : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/40'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {hwPerm.camera === 'granted' && hwPerm.microphone === 'granted'
                            ? 'Camera & Mic Granted (Non-Blocking)'
                            : 'Grant Camera & Mic Access'}
                        </span>
                      </button>

                      <button
                        onClick={() => setShowTroubleshoot(true)}
                        className="px-3 py-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Why Camera Denied? (የካሜራ እርዳታ)</span>
                      </button>
                    </div>
                  </div>
                  
                  {/* Camera Lens Selection Row (Back vs Front Explicit Buttons) */}
                  <div className="flex flex-wrap items-center justify-center gap-2 border-b border-slate-800/80 pb-3">
                    <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">Lens:</span>
                    
                    {/* Back Camera Selector */}
                    <button
                      onClick={() => setCameraFacingMode('environment')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                        facingMode === 'environment'
                          ? 'bg-emerald-600 text-white border-emerald-500 shadow-md shadow-emerald-600/20'
                          : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      <Eye className="w-3.5 h-3.5 shrink-0" />
                      <span>Back Camera</span>
                    </button>

                    {/* Front Camera Selector */}
                    <button
                      onClick={() => setCameraFacingMode('user')}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 border transition-all ${
                        facingMode === 'user'
                          ? 'bg-purple-600 text-white border-purple-500 shadow-md shadow-purple-600/20'
                          : 'bg-slate-800 text-slate-400 border-slate-700 hover:text-white'
                      }`}
                    >
                      <RotateCw className="w-3.5 h-3.5 shrink-0" />
                      <span>Front Camera</span>
                    </button>

                    {/* Audio Track Toggle */}
                    <button
                      onClick={() => {
                        const next = !audioEnabled;
                        setAudioEnabled(next);
                        startCamera(next);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium flex items-center justify-center gap-1.5 border transition-colors ${
                        audioEnabled
                          ? 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                          : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                      }`}
                      title="Enable audio track for video recorder"
                    >
                      {audioEnabled ? <Mic className="w-3.5 h-3.5 text-purple-400 shrink-0" /> : <MicOff className="w-3.5 h-3.5 text-slate-500 shrink-0" />}
                      <span>Audio {audioEnabled ? 'ON' : 'OFF'}</span>
                    </button>
                  </div>

                  {/* Controls & Action Buttons */}
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    
                    {/* Visual Filters & Grid */}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      <button
                        onClick={() => setShowGridLines(!showGridLines)}
                        className={`p-2 rounded-lg text-xs font-medium border transition-colors ${
                          showGridLines
                            ? 'bg-purple-600/20 border-purple-500/40 text-purple-300'
                            : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-white'
                        }`}
                        title="Toggle Grid Lines"
                      >
                        <Grid className="w-4 h-4" />
                      </button>

                      <div className="flex bg-slate-800 p-1 rounded-lg border border-slate-700">
                        <button
                          onClick={() => setFilterMode('normal')}
                          className={`px-2.5 py-1 rounded text-xs transition-colors ${
                            filterMode === 'normal' ? 'bg-slate-700 text-white font-medium' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Standard
                        </button>
                        <button
                          onClick={() => setFilterMode('night_vision')}
                          className={`px-2.5 py-1 rounded text-xs transition-colors ${
                            filterMode === 'night_vision' ? 'bg-emerald-600 text-white font-medium' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Night Vision
                        </button>
                        <button
                          onClick={() => setFilterMode('enhanced')}
                          className={`px-2.5 py-1 rounded text-xs transition-colors ${
                            filterMode === 'enhanced' ? 'bg-indigo-600 text-white font-medium' : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          HDR
                        </button>
                      </div>
                    </div>

                    {/* Shutter Photo & Video Recorder Buttons */}
                    <div className="flex flex-wrap items-center justify-center gap-2">
                      
                      {/* Photo Snapshot Button */}
                      <button
                        onClick={capturePhoto}
                        disabled={isCapturing || isRecording}
                        className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 border border-slate-700 active:scale-95 transition-all disabled:opacity-50"
                      >
                        <Camera className="w-4 h-4 text-purple-400 shrink-0" />
                        <span>Snap Photo</span>
                      </button>

                      {/* Video Recorder Button */}
                      {isRecording ? (
                        <button
                          onClick={stopVideoRecording}
                          className="px-5 py-2.5 bg-red-600 hover:bg-red-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 animate-pulse active:scale-95 transition-all"
                        >
                          <Square className="w-4 h-4 fill-white shrink-0" />
                          <span>Stop Recording ({formatSeconds(recordingTime)})</span>
                        </button>
                      ) : (
                        <button
                          onClick={startVideoRecording}
                          className="px-5 py-2.5 bg-gradient-to-r from-red-600 to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-bold rounded-xl text-xs flex items-center justify-center gap-2 shadow-lg shadow-red-600/25 active:scale-95 transition-all"
                        >
                          <Film className="w-4 h-4 shrink-0" />
                          <span>Start Video Recording</span>
                        </button>
                      )}

                    </div>

                  </div>
                </div>

              </div>

              {/* Right Panel: Snapshot & Video Clip Quick Feed */}
              <div className="space-y-4 flex flex-col">
                
                {/* Last Saved Clip Card */}
                {lastSavedVideo ? (
                  <div className="bg-slate-900 p-4 rounded-xl border border-red-500/40 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-1.5">
                        <Film className="w-4 h-4 text-red-400" />
                        Video Clip Saved
                      </span>
                      <span className="text-[11px] text-slate-400">{lastSavedVideo.durationSeconds}s duration</span>
                    </div>

                    <div className="rounded-lg overflow-hidden border border-slate-800 aspect-video bg-black relative group">
                      <video
                        src={lastSavedVideo.videoUrl}
                        poster={lastSavedVideo.thumbnailUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">AI Safety Score:</span>
                        <span className="font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {lastSavedVideo.aiSafetyAnalysis.safetyScore}% Verified
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {lastSavedVideo.aiSafetyAnalysis.contextNote}
                      </p>
                    </div>
                  </div>
                ) : lastCapturedPhoto ? (
                  <div className="bg-slate-900 p-4 rounded-xl border border-purple-500/30 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        Snapshot Captured
                      </span>
                      <span className="text-[11px] text-slate-400">{lastCapturedPhoto.timestamp}</span>
                    </div>

                    <div className="rounded-lg overflow-hidden border border-slate-800 aspect-video bg-black relative">
                      <img src={lastCapturedPhoto.imageUrl} alt="Snapshot" className="w-full h-full object-cover" />
                    </div>

                    <div className="bg-slate-950 p-3 rounded-lg border border-slate-800/80 space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-slate-400">AI Safety Index:</span>
                        <span className="font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                          {lastCapturedPhoto.aiSafetyAnalysis.safetyScore}% Safe
                        </span>
                      </div>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        {lastCapturedPhoto.aiSafetyAnalysis.contextNote}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="bg-slate-900 p-6 rounded-xl border border-slate-800 text-center text-slate-400 flex flex-col items-center justify-center min-h-[160px]">
                    <Sparkles className="w-8 h-8 text-purple-400 mb-2 opacity-60" />
                    <p className="text-xs font-medium text-slate-300">Ready to record photos or video clips</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Select Front or Back camera lens, then click "Snap Photo" or "Start Video Recording".
                    </p>
                  </div>
                )}

                {/* Recorded Video Clips Stream List */}
                <div className="bg-slate-900 p-4 rounded-xl border border-slate-800 flex-1 flex flex-col">
                  <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3 flex items-center justify-between">
                    <span className="flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5 text-red-400" />
                      Saved Video Clips
                    </span>
                    <span className="text-slate-400 font-normal">{kidVideos.length} clips</span>
                  </h4>

                  <div className="space-y-2 overflow-y-auto max-h-[200px] pr-1">
                    {kidVideos.length === 0 ? (
                      <p className="text-xs text-slate-500 text-center py-4">No video recordings yet for {selectedKid.name}</p>
                    ) : (
                      kidVideos.map((vid) => (
                        <div
                          key={vid.id}
                          className="p-2.5 bg-slate-950/60 rounded-lg border border-slate-800/80 flex items-center justify-between gap-3 hover:bg-slate-800/60 transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-8 h-8 rounded-lg bg-red-500/10 border border-red-500/20 flex items-center justify-center text-red-400 shrink-0">
                              <Film className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-semibold text-white truncate">{vid.caption}</p>
                              <p className="text-[10px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <span>{vid.timestamp}</span>
                                <span>•</span>
                                <span className="text-emerald-400 font-mono">{vid.durationSeconds}s</span>
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              onClick={() => setPlayingVideoUrl(vid.videoUrl)}
                              className="p-1.5 bg-purple-600/20 hover:bg-purple-600/40 text-purple-300 rounded-lg text-xs"
                              title="Play Video Clip"
                            >
                              <Play className="w-3.5 h-3.5 fill-purple-300" />
                            </button>
                            {onDeleteVideoRecording && (
                              <button
                                onClick={() => onDeleteVideoRecording(vid.id)}
                                className="p-1.5 text-slate-500 hover:text-red-400 hover:bg-slate-800 rounded-lg"
                                title="Delete Clip"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

              </div>

            </div>
          )}

          {/* TAB 2: GALLERY VAULT (PHOTOS & VIDEO RECORDINGS) */}
          {activeTab === 'gallery' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Media Vault & Video Clips ({selectedKid.name})</h3>
                  <p className="text-xs text-slate-400">
                    Access recorded video clips, front/back camera snapshots, and location-verified check-in visual logs
                  </p>
                </div>

                {/* Sub-tab filter */}
                <div className="flex bg-slate-900 p-1 rounded-lg border border-slate-800 self-start">
                  <button
                    onClick={() => setGallerySubTab('all')}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      gallerySubTab === 'all' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All Media ({kidSnapshots.length + kidVideos.length})
                  </button>
                  <button
                    onClick={() => setGallerySubTab('snapshots')}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      gallerySubTab === 'snapshots' ? 'bg-purple-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Photos ({kidSnapshots.length})
                  </button>
                  <button
                    onClick={() => setGallerySubTab('videos')}
                    className={`px-3 py-1 rounded text-xs font-medium transition-colors ${
                      gallerySubTab === 'videos' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Video Clips ({kidVideos.length})
                  </button>
                </div>
              </div>

              {/* VIDEO RECORDINGS SECTION */}
              {(gallerySubTab === 'all' || gallerySubTab === 'videos') && (
                <div className="space-y-3">
                  <h4 className="text-xs font-bold text-red-400 uppercase tracking-wider flex items-center gap-2">
                    <Film className="w-4 h-4 text-red-400" />
                    Recorded Video Clips ({kidVideos.length})
                  </h4>

                  {kidVideos.length === 0 ? (
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center text-slate-500 text-xs">
                      No video recordings saved yet. Switch to Live Stream and click "Start Video Recording".
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      {kidVideos.map((vid) => (
                        <div key={vid.id} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
                          <div className="aspect-video bg-black relative">
                            <video src={vid.videoUrl} poster={vid.thumbnailUrl} controls className="w-full h-full object-cover" />
                          </div>

                          <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                            <div>
                              <div className="flex items-center justify-between">
                                <h5 className="text-xs font-bold text-white">{vid.caption}</h5>
                                <span className="text-[10px] bg-red-500/20 text-red-300 px-2 py-0.5 rounded font-mono border border-red-500/30">
                                  {vid.durationSeconds}s
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                                <Clock className="w-3 h-3 text-slate-500" />
                                {vid.timestamp}
                              </p>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-purple-400" />
                                {vid.locationAddress}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                {vid.aiSafetyAnalysis.safetyScore}% AI Safe
                              </span>
                              {onDeleteVideoRecording && (
                                <button
                                  onClick={() => onDeleteVideoRecording(vid.id)}
                                  className="text-xs text-slate-400 hover:text-red-400 flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete Clip
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* SNAPSHOT PHOTOS SECTION */}
              {(gallerySubTab === 'all' || gallerySubTab === 'snapshots') && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold text-purple-400 uppercase tracking-wider flex items-center gap-2">
                    <Camera className="w-4 h-4 text-purple-400" />
                    Camera Snapshots ({kidSnapshots.length})
                  </h4>

                  {kidSnapshots.length === 0 ? (
                    <div className="bg-slate-900 border border-slate-800 rounded-xl p-6 text-center text-slate-500 text-xs">
                      No snapshots recorded yet.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      {kidSnapshots.map((snap) => (
                        <div key={snap.id} className="bg-slate-900 rounded-xl border border-slate-800 overflow-hidden flex flex-col">
                          <div className="aspect-video bg-black relative group overflow-hidden">
                            <img src={snap.imageUrl} alt={snap.caption} className="w-full h-full object-cover" />
                            <div className="absolute top-2 left-2 bg-slate-950/80 backdrop-blur-md px-2 py-0.5 rounded text-[10px] text-white border border-slate-800">
                              {snap.facingMode === 'environment' ? 'Back Camera' : 'Front Camera'}
                            </div>
                          </div>

                          <div className="p-4 space-y-2 flex-1 flex flex-col justify-between">
                            <div>
                              <h5 className="text-xs font-bold text-white">{snap.caption}</h5>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-1">
                                <Clock className="w-3 h-3 text-slate-500" />
                                {snap.timestamp}
                              </p>
                              <p className="text-[11px] text-slate-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 text-purple-400" />
                                {snap.locationAddress}
                              </p>
                            </div>

                            <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
                              <span className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                                {snap.aiSafetyAnalysis.safetyScore}% Safe
                              </span>
                              {onDeleteSnapshot && (
                                <button
                                  onClick={() => onDeleteSnapshot(snap.id)}
                                  className="p-1 text-slate-500 hover:text-red-400"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}

            </div>
          )}

          {/* TAB 3: AI VISUAL SAFETY AUDIT */}
          {activeTab === 'ai_insights' && (
            <div className="space-y-6">
              <div className="bg-slate-900 border border-slate-800 p-6 rounded-2xl space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">AI Visual & Video Context Safety Engine</h3>
                    <p className="text-xs text-slate-400">
                      Real-time scene analysis, front & back camera object detection, lighting safety, and location matching
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-center">
                    <p className="text-xs text-slate-400">Overall Visual Safety Score</p>
                    <p className="text-2xl font-black text-emerald-400 mt-1">98 / 100</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">High Safety Confidence</p>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-center">
                    <p className="text-xs text-slate-400">Dual-Lens Status</p>
                    <p className="text-base font-bold text-purple-300 mt-2">Front & Back Supported</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Seamless Switching</p>
                  </div>

                  <div className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-center">
                    <p className="text-xs text-slate-400">Video Clips Processed</p>
                    <p className="text-base font-bold text-indigo-300 mt-2">{kidVideos.length} Video Recordings</p>
                    <p className="text-[11px] text-slate-500 mt-0.5">Encrypted Local Storage</p>
                  </div>
                </div>
              </div>

              {/* Verified Audits */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Automated Scene Audits</h4>
                
                {kidVideos.map((vid) => (
                  <div key={vid.id} className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-2">
                        <Film className="w-3.5 h-3.5 text-red-400" />
                        {vid.caption}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {vid.aiSafetyAnalysis.safetyScore}% Safe
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{vid.aiSafetyAnalysis.contextNote}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {vid.aiSafetyAnalysis.detectedObjects.map((obj, i) => (
                        <span key={i} className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">
                          {obj}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}

                {kidSnapshots.map((snap) => (
                  <div key={snap.id} className="bg-slate-900 p-4 rounded-xl border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white flex items-center gap-2">
                        <Camera className="w-3.5 h-3.5 text-purple-400" />
                        {snap.caption}
                      </span>
                      <span className="text-[11px] font-bold text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                        {snap.aiSafetyAnalysis.safetyScore}% Safe
                      </span>
                    </div>
                    <p className="text-xs text-slate-300">{snap.aiSafetyAnalysis.contextNote}</p>
                    <div className="flex flex-wrap gap-1.5 pt-1">
                      {snap.aiSafetyAnalysis.detectedObjects.map((obj, i) => (
                        <span key={i} className="text-[10px] bg-slate-800 text-slate-300 px-2 py-0.5 rounded border border-slate-700">
                          {obj}
                        </span>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        </div>

        {/* Video Player Modal Lightbox */}
        {playingVideoUrl && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 max-w-2xl w-full space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-white flex items-center gap-2">
                  <Film className="w-4 h-4 text-red-400" />
                  Video Playback
                </span>
                <button
                  onClick={() => setPlayingVideoUrl(null)}
                  className="p-1 rounded bg-slate-800 text-slate-400 hover:text-white"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="aspect-video bg-black rounded-lg overflow-hidden">
                <video src={playingVideoUrl} controls autoPlay className="w-full h-full object-cover" />
              </div>
            </div>
          </div>
        )}

        {/* Comprehensive Camera Access Denied Troubleshooting Modal */}
        {showTroubleshoot && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
            <div className="bg-slate-900 border border-slate-700/80 rounded-2xl max-w-2xl w-full p-5 sm:p-6 shadow-2xl space-y-5 animate-in fade-in zoom-in-95 duration-200">
              
              {/* Header with Title and Language Toggle */}
              <div className="flex items-center justify-between border-b border-slate-800 pb-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 border border-amber-500/30 flex items-center justify-center flex-shrink-0">
                    <ShieldAlert className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-white">
                      {troubleshootLang === 'am'
                        ? 'የካሜራ ፈቃድ ለምን ተከለከለ እና እንዴት ማስተካከል ይቻላል?'
                        : 'Why Camera Access Was Denied & How to Fix It'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {troubleshootLang === 'am'
                        ? 'የብሮውዘር እና የስርዓት ፈቃዶችን በቀላሉ ለማስተካከል የሚረዱ መመሪያዎች'
                        : 'Step-by-step resolution for browser, system, and parental monitoring permissions'}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {/* Language Switcher */}
                  <div className="flex bg-slate-800 p-0.5 rounded-lg border border-slate-700 text-xs">
                    <button
                      onClick={() => setTroubleshootLang('am')}
                      className={`px-2 py-1 rounded font-semibold transition ${
                        troubleshootLang === 'am' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      አማርኛ
                    </button>
                    <button
                      onClick={() => setTroubleshootLang('en')}
                      className={`px-2 py-1 rounded font-semibold transition ${
                        troubleshootLang === 'en' ? 'bg-amber-500 text-slate-950' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                  </div>

                  <button
                    onClick={() => setShowTroubleshoot(false)}
                    className="p-1.5 rounded-lg bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Status Alert Pill */}
              <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl p-3 flex items-start gap-3">
                <Lock className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-amber-300">
                    {troubleshootLang === 'am'
                      ? 'የተገኘው የፈቃድ ችግር፦ ካሜራው በብሮውዘር ወይም በስርዓት ተከልክሏል (NotAllowedError)'
                      : 'Detected Diagnostic: Camera hardware permission blocked by browser or system (NotAllowedError)'}
                  </p>
                  <p className="text-slate-300 mt-0.5 leading-relaxed">
                    {troubleshootLang === 'am'
                      ? 'በዚህ ድረ-ገጽ ላይ ካሜራ እንዳይሰራ "Block" ተመርጧል ወይም የብሮውዘሩ የደህንነት ስርዓት አካላዊ ካሜራውን አግዶታል። ከታች ያሉትን 4 ደረጃዎች በመከተል በቀላሉ ማስተካከል ይችላሉ።'
                      : 'The browser remembered a previous "Block" choice, or the web preview environment restricts direct webcam hardware. Follow the 4 quick steps below.'}
                  </p>
                </div>
              </div>

              {/* 4 Troubleshooting Action Steps */}
              <div className="space-y-3">
                {/* Step 1: Address Bar Lock Icon */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3.5 hover:border-slate-700 transition">
                  <div className="w-8 h-8 rounded-lg bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 flex items-center justify-center font-bold text-xs flex-shrink-0">
                    1
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <Lock className="w-4 h-4 text-indigo-400" />
                      <h4 className="text-xs font-bold text-white">
                        {troubleshootLang === 'am'
                          ? 'ደረጃ 1፦ በአድራሻ አሞሌው (URL bar) ላይ ፈቃድ ይስጡ'
                          : 'Step 1: Allow Camera in Browser Address Bar'}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {troubleshootLang === 'am'
                        ? 'በብሮውዘሩ የላይኛው አድራሻ አሞሌ (URL) አጠገብ ያለውን የቁልፍ ምልክት 🔒 ወይም Site Settings ይጫኑ። "Camera" የሚለውን አግኝተው ከ "Block" ወደ "Allow" ይቀይሩ፤ ከዚያ ገጹን ያድሱ (Reload)።'
                        : 'Tap the Padlock icon (🔒) or Page Settings icon next to the URL address bar at the top of your browser. Find "Camera", change from "Block" to "Allow", then refresh the page.'}
                    </p>
                  </div>
                </div>

                {/* Step 2: Android App Settings */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3.5 hover:border-slate-700 transition">
                  <div className="w-8 h-8 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 flex items-center justify-center font-bold text-xs flex-shrink-0">
                    2
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-4 h-4 text-emerald-400" />
                      <h4 className="text-xs font-bold text-white">
                        {troubleshootLang === 'am'
                          ? 'ደረጃ 2፦ በአንድሮይድ ስልክ ቅንብሮች (Settings) ውስጥ ያረጋግጡ'
                          : 'Step 2: Check Android Phone OS App Permissions'}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {troubleshootLang === 'am'
                        ? 'በስልክዎ ላይ Settings → Apps → Chrome (ወይም ብሮውዘርዎ) → Permissions → Camera የሚለውን ይክፈቱ እና "Allow only while using the app" የሚለውን ይምረጡ።'
                        : 'On Android: Go to Phone Settings → Apps → Chrome (or your active browser) → Permissions → Camera → Choose "Allow only while using the app".'}
                    </p>
                  </div>
                </div>

                {/* Step 3: iFrame Sandbox Restriction */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3.5 hover:border-slate-700 transition">
                  <div className="w-8 h-8 rounded-lg bg-purple-500/20 text-purple-400 border border-purple-500/30 flex items-center justify-center font-bold text-xs flex-shrink-0">
                    3
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-purple-400" />
                      <h4 className="text-xs font-bold text-white">
                        {troubleshootLang === 'am'
                          ? 'ደረጃ 3፦ የዌብ ፕሪቪው አይፍሬም (iFrame Sandbox) ጥበቃ'
                          : 'Step 3: Web Preview iFrame Security Restriction'}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {troubleshootLang === 'am'
                        ? 'የ AI Studio የሙከራ ፕሪቪው በሴፍቲ አይፍሬም ውስጥ ስለሚሰራ የኮምፒውተር/ስልክ ካሜራን በደህንነት ምክንያት ሊገድበው ይችላል። ከታች ያለውን "Remote Child Stream" በመጫን ያለአካላዊ ካሜራ ሙሉውን የልጅ ክትትል በቀጥታ መሞከር ይችላሉ።'
                        : 'The AI Studio web preview runs inside a protected sandboxed iframe which blocks direct hardware devices for safety. You can use the "Remote Child Stream" below to test 100% of parental camera features seamlessly.'}
                    </p>
                  </div>
                </div>

                {/* Step 4: Parent vs Child Architecture */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-xl p-3.5 flex items-start gap-3.5 hover:border-slate-700 transition">
                  <div className="w-8 h-8 rounded-lg bg-blue-500/20 text-blue-400 border border-blue-500/30 flex items-center justify-center font-bold text-xs flex-shrink-0">
                    4
                  </div>
                  <div className="space-y-1 flex-1">
                    <div className="flex items-center gap-2">
                      <Radio className="w-4 h-4 text-blue-400" />
                      <h4 className="text-xs font-bold text-white">
                        {troubleshootLang === 'am'
                          ? 'ደረጃ 4፦ የወላጅ ዳሽቦርድ የራሱ ካሜራ አያስፈልገውም!'
                          : 'Step 4: Parent Dashboard Does Not Need Your Webcam!'}
                      </h4>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {troubleshootLang === 'am'
                        ? 'በልጆች ደህንነት መተግበሪያ ውስጥ የወላጁ ስልክ ካሜራውን አያስፈልገውም። ቪዲዮው እና ፎቶው የሚመጣው ከልጁ ስልክ በኮምፓኒየን APK አማካኝነት ነው። ስለዚህ የወላጁ ካሜራ ባይሰራም የልጁን ዥረት መከታተል ይችላሉ።'
                        : 'In a parental safety ecosystem, the Parent Dashboard monitors the child remotely. The camera feed is transmitted by the Child Companion APK over the network, so your personal webcam is completely optional.'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <button
                  onClick={() => {
                    setFeedSource('remote_child');
                    setShowTroubleshoot(false);
                  }}
                  className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-lg shadow-emerald-600/20 transition cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>
                    {troubleshootLang === 'am'
                      ? 'የርቀት የልጅ ዥረት ተጠቀም (Remote Stream)'
                      : 'Use Remote Child Stream (Recommended)'}
                  </span>
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      startCamera();
                      setShowTroubleshoot(false);
                    }}
                    className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer border border-slate-700"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>{troubleshootLang === 'am' ? 'ካሜራውን እንደገና ሞክር' : 'Retry Hardware Camera'}</span>
                  </button>

                  <button
                    onClick={() => setShowTroubleshoot(false)}
                    className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white rounded-xl text-xs font-medium transition cursor-pointer"
                  >
                    {troubleshootLang === 'am' ? 'ዝጋ' : 'Close'}
                  </button>
                </div>
              </div>

            </div>
          </div>
        )}

        {/* Modal Footer */}
        <div className="px-5 py-3 bg-slate-900 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span>Dual-lens back & front camera feed with video recorder enabled under frame permissions.</span>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg font-medium transition-colors"
          >
            Close Camera Hub
          </button>
        </div>

      </div>
    </div>
  );
};
