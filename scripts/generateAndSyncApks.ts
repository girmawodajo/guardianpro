import fs from 'fs';
import path from 'path';
import { buildApk } from './buildApk';

function run() {
  console.log('Generating verified WebView APKs for Companion and Parent Console...');

  // 1. Full MB-scale APKs (with dist/ compiled web & PWA assets in assets/www/) for server & static downloads
  const companionFullBuffer = buildApk(true, { includeWebAssets: true });
  const parentFullBuffer = buildApk(false, { includeWebAssets: true });

  console.log(
    `Full Companion APK size: ${companionFullBuffer.length} bytes (${(
      companionFullBuffer.length /
      (1024 * 1024)
    ).toFixed(2)} MB)`
  );
  console.log(
    `Full Parent Console APK size: ${parentFullBuffer.length} bytes (${(
      parentFullBuffer.length /
      (1024 * 1024)
    ).toFixed(2)} MB)`
  );

  // 2. Compact offline-fallback APKs (WebView DEX + manifest + resources + icon, same v1+v2 0xa5 signatures)
  // Keeps src/utils/genuineApks.ts lightweight inside the frontend JS bundle
  const companionCompactBuffer = buildApk(true, { includeWebAssets: false });
  const parentCompactBuffer = buildApk(false, { includeWebAssets: false });

  console.log(`Compact Offline-Fallback Companion APK size: ${companionCompactBuffer.length} bytes`);
  console.log(`Compact Offline-Fallback Parent APK size: ${parentCompactBuffer.length} bytes`);

  const apksHeaderComment = `/**
 * Genuine Signed APKs for Android Sideloading & Installation
 * Built with:
 * 1. Compiled Android Binary XML (AXML) (minSdkVersion=21, targetSdkVersion=33).
 * 2. ART-verified Dalvik classes.dex launching fullscreen android.webkit.WebView MainActivity.
 * 3. 4-byte strict zipalign on uncompressed assets and resources.arsc.
 * 4. Dual Android Cryptographic Signature Schemes:
 *    - Scheme v1: JAR signing (MANIFEST.MF, KIDSGUAR.SF, KIDSGUAR.RSA via CMS DER SHA-256).
 *    - Scheme v2: APK Sig Block 42 with verified SHA256withRSA (0x0103), 0xa5 chunk & 0x5a top-level digests.
 */
`;

  const makeTsModule = (compBuf: Buffer, parBuf: Buffer) => `${apksHeaderComment}
export const GENUINE_COMPANION_APK_BASE64 = "${compBuf.toString('base64')}";

export const GENUINE_PARENT_APK_BASE64 = "${parBuf.toString('base64')}";
`;

  // Update server/genuineApks.ts (compact backup if disk files ever missing) & src/utils/genuineApks.ts
  fs.writeFileSync(
    path.join(process.cwd(), 'server', 'genuineApks.ts'),
    makeTsModule(companionCompactBuffer, parentCompactBuffer)
  );
  console.log('Updated server/genuineApks.ts');

  fs.writeFileSync(
    path.join(process.cwd(), 'src', 'utils', 'genuineApks.ts'),
    makeTsModule(companionCompactBuffer, parentCompactBuffer)
  );
  console.log('Updated src/utils/genuineApks.ts (compact WebView fallback)');

  // 3. Write full MB-scale static APK files to public/downloads/
  const publicDownloads = path.join(process.cwd(), 'public', 'downloads');
  if (!fs.existsSync(publicDownloads)) {
    fs.mkdirSync(publicDownloads, { recursive: true });
  }

  fs.writeFileSync(path.join(publicDownloads, 'GuardianPath-Child-Companion-v2.4.2.apk'), companionFullBuffer);
  fs.writeFileSync(path.join(publicDownloads, 'guardianpath-companion.apk'), companionFullBuffer);
  fs.writeFileSync(path.join(publicDownloads, 'GuardianPath-Parent-Console-v2.4.2.apk'), parentFullBuffer);
  fs.writeFileSync(path.join(publicDownloads, 'guardianpath-parent.apk'), parentFullBuffer);
  console.log('Updated public/downloads/ with full MB-scale APK binaries');

  // 4. Write full MB-scale static APK files to dist/downloads/ if dist exists
  const distDir = path.join(process.cwd(), 'dist');
  if (fs.existsSync(distDir)) {
    const distDownloads = path.join(distDir, 'downloads');
    if (!fs.existsSync(distDownloads)) {
      fs.mkdirSync(distDownloads, { recursive: true });
    }
    fs.writeFileSync(path.join(distDownloads, 'GuardianPath-Child-Companion-v2.4.2.apk'), companionFullBuffer);
    fs.writeFileSync(path.join(distDownloads, 'guardianpath-companion.apk'), companionFullBuffer);
    fs.writeFileSync(path.join(distDownloads, 'GuardianPath-Parent-Console-v2.4.2.apk'), parentFullBuffer);
    fs.writeFileSync(path.join(distDownloads, 'guardianpath-parent.apk'), parentFullBuffer);
    console.log('Updated dist/downloads/ with full MB-scale APK binaries');
  }

  console.log('All APK binaries and TypeScript sources successfully synchronized!');
}

run();
