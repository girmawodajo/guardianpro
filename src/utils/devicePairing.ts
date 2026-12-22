export type ChildContactType = 'phone' | 'gmail';

export interface DevicePairingRecord {
  pairingKey: string;
  kidId: string;
  kidName: string;
  contactType: ChildContactType;
  contactValue: string;
  deviceModel: string;
  status: 'pending' | 'connected';
  createdAt: string;
  pairedAt?: string;
}

const KEY_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

/**
 * Generates an unambiguous 8-character pairing key formatted as KGP-XXXX-XXXX.
 */
export function generateDeviceConnectionKey(): string {
  const part = (len: number) => {
    let out = '';
    for (let i = 0; i < len; i += 1) {
      out += KEY_CHARS[Math.floor(Math.random() * KEY_CHARS.length)];
    }
    return out;
  };
  return `KGP-${part(4)}-${part(4)}`;
}

/**
 * Normalizes a user-typed pairing key for forgiving comparison (ignores dashes/spaces/case).
 */
export function normalizePairingKey(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
}

export function formatPairingKeyInput(raw: string): string {
  const cleaned = normalizePairingKey(raw);
  if (!cleaned) return '';
  if (cleaned.startsWith('KGP')) {
    const body = cleaned.slice(3, 11);
    if (body.length > 4) return `KGP-${body.slice(0, 4)}-${body.slice(4)}`;
    return `KGP-${body}`;
  }
  return cleaned.slice(0, 11);
}

/**
 * Validates Phone Number (Ethiopia +251 or international) or Gmail address.
 */
export function validateChildContact(
  contactType: ChildContactType,
  countryCode: string,
  rawInput: string
): { valid: boolean; normalizedValue: string; error?: string } {
  const trimmed = rawInput.trim();
  if (!trimmed) {
    return {
      valid: false,
      normalizedValue: '',
      error:
        contactType === 'phone'
          ? 'Please enter the child’s phone number.'
          : 'Please enter the child’s Gmail address.',
    };
  }

  if (contactType === 'phone') {
    const digitsOnly = trimmed.replace(/\D/g, '');
    if (digitsOnly.length < 7 || digitsOnly.length > 15) {
      return {
        valid: false,
        normalizedValue: '',
        error: 'Enter a valid phone number (7–15 digits).',
      };
    }
    const cleanLocal = trimmed.startsWith('+')
      ? trimmed
      : `${countryCode} ${trimmed.replace(/^0+/, '')}`;
    return { valid: true, normalizedValue: cleanLocal };
  }

  const lowerEmail = trimmed.toLowerCase();
  const basicEmailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  if (!basicEmailRegex.test(lowerEmail)) {
    return {
      valid: false,
      normalizedValue: '',
      error: 'Enter a valid Gmail address (e.g. childname@gmail.com).',
    };
  }
  return { valid: true, normalizedValue: lowerEmail };
}

const AVATAR_PALETTES = [
  ['#4f46e5', '#0ea5e9'],
  ['#059669', '#14b8a6'],
  ['#d97706', '#f59e0b'],
  ['#2563eb', '#6366f1'],
  ['#0284c7', '#10b981'],
];

/**
 * Generates a self-contained SVG data URI avatar with the child's initials (zero external URLs).
 */
export function createInitialsAvatarDataUri(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : (parts[0]?.slice(0, 2) || 'KG').toUpperCase();

  let hash = 0;
  for (let i = 0; i < name.length; i += 1) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
  }
  const [c1, c2] = AVATAR_PALETTES[hash % AVATAR_PALETTES.length];

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${c1}"/>
        <stop offset="100%" stop-color="${c2}"/>
      </linearGradient>
    </defs>
    <rect width="128" height="128" rx="64" fill="url(#g)"/>
    <text x="64" y="76" text-anchor="middle" font-family="system-ui,-apple-system,sans-serif" font-size="46" font-weight="700" fill="#ffffff">${initials}</text>
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Builds a deterministic 9x9 visual pairing matrix from a pairing key string for inline SVG rendering.
 */
export function buildQrMatrixFromKey(key: string): boolean[][] {
  const size = 9;
  const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));
  const normalized = normalizePairingKey(key) || 'KGP00000000';

  // Fixed corner finder markers
  const stampCorner = (r0: number, c0: number) => {
    for (let r = 0; r < 3; r += 1) {
      for (let c = 0; c < 3; c += 1) {
        const edge = r === 0 || r === 2 || c === 0 || c === 2 || (r === 1 && c === 1);
        grid[r0 + r][c0 + c] = edge;
      }
    }
  };
  stampCorner(0, 0);
  stampCorner(0, size - 3);
  stampCorner(size - 3, 0);

  let seed = 2166136261;
  for (let i = 0; i < normalized.length; i += 1) {
    seed ^= normalized.charCodeAt(i);
    seed = Math.imul(seed, 16777619);
  }

  for (let r = 0; r < size; r += 1) {
    for (let c = 0; c < size; c += 1) {
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= size - 3;
      const inBottomLeft = r >= size - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) continue;
      seed ^= (r + 1) * 37 + (c + 1) * 17;
      seed = Math.imul(seed, 16777619);
      grid[r][c] = (seed >>> 0) % 2 === 0;
    }
  }
  return grid;
}

export function buildChildDownloadPortalUrl(kidId: string, pairingKey: string): string {
  if (typeof window === 'undefined') {
    return `/?install=true&role=child&kid=${encodeURIComponent(kidId)}&pair=${encodeURIComponent(pairingKey)}`;
  }
  return `${window.location.origin}/?install=true&role=child&kid=${encodeURIComponent(kidId)}&pair=${encodeURIComponent(pairingKey)}`;
}

export function buildChildApkDirectUrl(pairingKey: string): string {
  if (typeof window === 'undefined') {
    return `/api/download/guardianpath-companion.apk?pair=${encodeURIComponent(pairingKey)}`;
  }
  return `${window.location.origin}/api/download/guardianpath-companion.apk?pair=${encodeURIComponent(pairingKey)}`;
}

export function buildPairingInviteLink(pairingKey: string, kidId?: string): string {
  if (kidId) return buildChildDownloadPortalUrl(kidId, pairingKey);
  if (typeof window === 'undefined') return `/?install=true&role=child&pair=${encodeURIComponent(pairingKey)}`;
  return `${window.location.origin}/?install=true&role=child&pair=${encodeURIComponent(pairingKey)}`;
}

export function buildPairingShareMessage(
  kidName: string,
  contactValue: string,
  pairingKey: string,
  kidId?: string
): string {
  const downloadUrl = buildPairingInviteLink(pairingKey, kidId);
  return `kidsGuardianPro Child App Setup for ${kidName} (${contactValue})\n1. Download & Open Child App: ${downloadUrl}\n2. Enter Connection Key: ${pairingKey}`;
}

export async function createPairingOnServer(payload: {
  kidId: string;
  kidName: string;
  contactType: ChildContactType;
  contactValue: string;
  deviceModel: string;
  pairingKey: string;
}): Promise<DevicePairingRecord> {
  try {
    const res = await fetch('/api/devices/pairing/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.pairing) return data.pairing as DevicePairingRecord;
    }
  } catch {
    // Fallback to client record if backend is unreachable
  }
  return {
    ...payload,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export async function regeneratePairingOnServer(payload: {
  kidId: string;
  kidName: string;
  contactType: ChildContactType;
  contactValue: string;
  deviceModel: string;
  pairingKey: string;
}): Promise<DevicePairingRecord> {
  try {
    const res = await fetch('/api/devices/pairing/regenerate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.pairing) return data.pairing as DevicePairingRecord;
    }
  } catch {
    // Fallback
  }
  return {
    ...payload,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };
}

export async function connectDeviceWithKeyOnServer(
  pairingKey: string,
  deviceModel?: string
): Promise<{ connected: boolean; pairing?: DevicePairingRecord }> {
  try {
    const res = await fetch('/api/devices/pairing/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ pairingKey, deviceModel }),
    });
    if (res.ok) {
      const data = await res.json();
      return { connected: Boolean(data?.connected), pairing: data?.pairing };
    }
  } catch {
    // Client-side matching still validates local kids state
  }
  return { connected: false };
}
