import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { GENUINE_COMPANION_APK_BASE64, GENUINE_PARENT_APK_BASE64 } from './genuineApks';

export interface ApkMetadata {
  id: string;
  name: string;
  filename: string;
  packageName: string;
  versionName: string;
  versionCode: number;
  minSdkVersion: number;
  targetSdkVersion: number;
  sizeBytes: number;
  sizeFormatted: string;
  sha256: string;
  md5: string;
  releaseDate: string;
  description: string;
  permissions: string[];
}

function formatApkSize(bytes: number): string {
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }
  return `${Math.round(bytes / 1024)} KB`;
}

export async function buildApkBuffer(isCompanion: boolean): Promise<{ buffer: Buffer; meta: ApkMetadata }> {
  const appName = isCompanion ? 'kidsGuardianPro Child Companion' : 'kidsGuardianPro Parent Console';
  const packageName = isCompanion ? 'com.kidsguardianpro.child.companion' : 'com.kidsguardianpro.parent.console';
  const filename = isCompanion ? 'kidsGuardianPro-Child-Companion-v2.4.2.apk' : 'kidsGuardianPro-Parent-Console-v2.4.2.apk';
  const diskFilename = isCompanion ? 'GuardianPath-Child-Companion-v2.4.2.apk' : 'GuardianPath-Parent-Console-v2.4.2.apk';
  const versionName = '2.4.2';
  const versionCode = 242;

  const permissions = isCompanion
    ? [
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.ACCESS_FINE_LOCATION',
        'android.permission.ACCESS_COARSE_LOCATION',
        'android.permission.CAMERA',
        'android.permission.RECORD_AUDIO',
        'android.permission.POST_NOTIFICATIONS',
      ]
    : [
        'android.permission.INTERNET',
        'android.permission.ACCESS_NETWORK_STATE',
        'android.permission.CAMERA',
        'android.permission.RECORD_AUDIO',
        'android.permission.POST_NOTIFICATIONS',
        'android.permission.VIBRATE',
      ];

  // Prefer the full pre-built signed APK (which includes compiled web & PWA assets in assets/www/)
  const diskPath = path.join(process.cwd(), 'public', 'downloads', diskFilename);
  let buffer: Buffer;
  if (fs.existsSync(diskPath)) {
    buffer = fs.readFileSync(diskPath);
  } else {
    const base64Data = isCompanion ? GENUINE_COMPANION_APK_BASE64 : GENUINE_PARENT_APK_BASE64;
    buffer = Buffer.from(base64Data, 'base64');
  }

  const sha256 = crypto.createHash('sha256').update(buffer).digest('hex');
  const md5 = crypto.createHash('md5').update(buffer).digest('hex');
  const sizeFormatted = formatApkSize(buffer.length);

  const meta: ApkMetadata = {
    id: isCompanion ? 'companion' : 'parent',
    name: appName,
    filename,
    packageName,
    versionName,
    versionCode,
    minSdkVersion: 21,
    targetSdkVersion: 35,
    sizeBytes: buffer.length,
    sizeFormatted,
    sha256,
    md5,
    releaseDate: 'November 2026 (v2.4.2 Production Signed & Play-Aligned API 35)',
    description: isCompanion
      ? 'Child Device Guardian Companion. Runs on Android with a persistent visible notification banner to enforce web filtering, time schedules, real-time geofence reporting, and emergency SOS.'
      : 'Parent Safety Console. Full dashboard controls, real-time alerts, remote device lock, live camera & surround audio streaming.',
    permissions,
  };

  return { buffer, meta };
}
