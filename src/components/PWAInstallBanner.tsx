import React, { useState } from 'react';
import { Download, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface PWAInstallBannerProps {
  onOpenApkModal?: () => void;
}

export const PWAInstallBanner: React.FC<PWAInstallBannerProps> = ({ onOpenApkModal }) => {
  const { isInstalled, install } = usePWAInstall();
  const [dismissed, setDismissed] = useState(() => {
    return sessionStorage.getItem('kg_pwa_banner_dismissed') === 'true';
  });
  const [installing, setInstalling] = useState(false);
  const [showHowTo, setShowHowTo] = useState(false);

  if (isInstalled || dismissed) {
    return null;
  }

  const handleInstallClick = async () => {
    setInstalling(true);
    const result = await install();
    setInstalling(false);
    if (result === 'unsupported') {
      setShowHowTo(true);
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('kg_pwa_banner_dismissed', 'true');
  };

  return (
    <div className="relative bg-slate-950/60 border-b border-slate-800/70 text-slate-200 px-4 sm:px-6 lg:px-8 py-2 z-40">
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
        <div className="flex items-center justify-center sm:justify-start gap-2">
          <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
          <span className="font-semibold text-white">Android App &amp; Companion Install</span>
          <span className="text-slate-400 hidden md:inline">
            · Install full-screen WebAPK or signed Android APK
          </span>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            type="button"
            onClick={handleInstallClick}
            disabled={installing}
            className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>{installing ? 'Opening...' : 'Install WebAPK'}</span>
          </button>

          {onOpenApkModal && (
            <button
              type="button"
              onClick={onOpenApkModal}
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 text-xs font-medium border border-slate-700/80 transition whitespace-nowrap cursor-pointer"
            >
              APK Download Center
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowHowTo(!showHowTo)}
            className="px-2.5 py-1 rounded-lg text-slate-400 hover:text-white text-xs font-medium transition whitespace-nowrap cursor-pointer"
          >
            {showHowTo ? 'Hide Guide' : 'Guide'}
          </button>

          <button
            type="button"
            onClick={handleDismiss}
            className="p-1 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800 transition cursor-pointer"
            title="Dismiss banner"
            aria-label="Dismiss install banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {showHowTo && (
        <div className="max-w-[1440px] mx-auto mt-2.5 pt-2.5 border-t border-slate-800/80 grid grid-cols-1 md:grid-cols-3 gap-3 text-xs text-left">
          <div className="bg-slate-900/70 p-3 rounded-xl border border-slate-800/80 space-y-1">
            <div className="font-semibold text-emerald-400">1. Clean WebAPK Minting</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Chrome mints a certified Android WebAPK directly when you tap Install WebAPK, avoiding manual parser hurdles.
            </p>
          </div>
          <div className="bg-slate-900/70 p-3 rounded-xl border border-slate-800/80 space-y-1">
            <div className="font-semibold text-indigo-400">2. Child Companion Pairing</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Use the APK Download Center to pair child phones via QR code or direct APK download.
            </p>
          </div>
          <div className="bg-slate-900/70 p-3 rounded-xl border border-slate-800/80 space-y-1">
            <div className="font-semibold text-amber-400">3. Signed Binary APKs</div>
            <p className="text-slate-400 text-[11px] leading-relaxed">
              Includes compiled Android Binary XML and v1+v2 signatures ready for Android 5–14 sideloading.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
