import React from 'react';
import { ViewMode, KidProfile, SafetyAlert, UserAccountProfile, SubscriptionStatus } from '../types';
import {
  Shield,
  Smartphone,
  UserCheck,
  AlertTriangle,
  Lock,
  Pause,
  Play,
  Bell,
  Camera,
  Download,
  User,
  Crown,
  Hourglass,
  Settings,
  Siren,
} from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

interface HeaderNavbarProps {
  viewMode: ViewMode;
  onSetViewMode: (mode: ViewMode) => void;
  kids: KidProfile[];
  alerts: SafetyAlert[];
  userProfile?: UserAccountProfile | null;
  subscriptionStatus: SubscriptionStatus;
  hasPremiumAccess: boolean;
  isAdSupportedMode?: boolean;
  onOpenUpgradeModal: (featureName?: string) => void;
  onOpenProfileModal: () => void;
  onOpenSettingsModal?: () => void;
  onOpenOnboarding?: () => void;
  onOpenAiDigest: () => void;
  onOpenAiCoach: () => void;
  onOpenLiveCamera?: () => void;
  onOpenApkDownload?: () => void;
  onOpenAlerts?: () => void;
  onToggleAllLock: () => void;
  onToggleAllInternet: () => void;
  allLocked: boolean;
  allPaused: boolean;
  activeSosAlert?: SafetyAlert | null;
  onDismissSos?: () => void;
  onOpenPanicModal?: () => void;
  onGoHome?: () => void;
}

export const HeaderNavbar: React.FC<HeaderNavbarProps> = ({
  viewMode,
  onSetViewMode,
  alerts,
  userProfile,
  subscriptionStatus,
  hasPremiumAccess,
  isAdSupportedMode = false,
  onOpenUpgradeModal,
  onOpenProfileModal,
  onOpenSettingsModal,
  onOpenLiveCamera,
  onOpenApkDownload,
  onOpenAlerts,
  onToggleAllLock,
  onToggleAllInternet,
  allLocked,
  allPaused,
  activeSosAlert,
  onDismissSos,
  onOpenPanicModal,
  onGoHome,
}) => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  const unreadAlertsCount = alerts.filter((a) => !a.read).length;

  const planLabel =
    subscriptionStatus === 'premium'
      ? 'Premium'
      : subscriptionStatus === 'trial'
      ? '7-Day Trial'
      : subscriptionStatus === 'pending_approval'
      ? 'Pending Approval'
      : 'Expired';

  return (
    <header className="sticky top-0 z-50 w-full bg-slate-950/85 backdrop-blur-xl border-b border-slate-800/80 text-slate-100">
      {/* Active SOS Urgent Alert Bar */}
      {activeSosAlert && (
        <div className="bg-rose-600/95 border-b border-rose-400/30 text-white px-4 py-2 flex flex-col sm:flex-row items-center justify-center text-center gap-2.5 text-xs font-semibold">
          <div className="flex items-center justify-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-200 shrink-0" />
            <span>
              Emergency SOS Triggered: {activeSosAlert.kidName} at {activeSosAlert.timestamp}
            </span>
          </div>
          <button
            type="button"
            onClick={onDismissSos}
            className="bg-rose-950/70 hover:bg-rose-950 px-3 py-1 rounded-lg text-xs text-white border border-rose-300/30 shrink-0 transition cursor-pointer"
          >
            Acknowledge
          </button>
        </div>
      )}

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-2.5 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3">
        {/* Zone 1: Brand Lockup */}
        <button
          type="button"
          data-flat="true"
          onClick={onGoHome}
          title={onGoHome ? 'Back to kidsGuardianPro Website' : undefined}
          className={`flex items-center gap-3 shrink-0 text-left ${onGoHome ? 'cursor-pointer hover:opacity-90 transition-opacity' : ''}`}
        >
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-indigo-500 via-indigo-600 to-blue-600 flex items-center justify-center ring-1 ring-white/15 shrink-0">
            <Shield className="w-4.5 h-4.5 text-white" />
          </div>
          <div className="flex items-baseline gap-2">
            <h1 className="font-display text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap">
              kids<span className="text-indigo-400">GuardianPro</span>
            </h1>
            <span className="text-[11px] font-medium text-slate-400 whitespace-nowrap hidden sm:inline">
              · {planLabel}
            </span>
          </div>
        </button>

        {/* Zone 2: Workspace Mode Segmented Switcher */}
        <div className="order-3 lg:order-2 w-full lg:w-auto flex justify-center">
          <div className="inline-flex items-center bg-slate-900/90 p-1 rounded-xl border border-slate-800/90 shrink-0">
            <button
              type="button"
              onClick={() => onSetViewMode('parent')}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'parent'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <UserCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Parent Console</span>
            </button>
            <button
              type="button"
              onClick={() => onSetViewMode('child')}
              className={`flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                viewMode === 'child'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span>Child Device</span>
            </button>
          </div>
        </div>

        {/* Zone 3: Quick Safety Controls & Account */}
        <div className="order-2 lg:order-3 flex items-center gap-1.5 sm:gap-2 shrink-0">
          {!isInstalled && isInstallable && (
            <button
              type="button"
              onClick={() => install()}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
              title="Install App on Device"
            >
              <Smartphone className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden xl:inline">Install</span>
            </button>
          )}

          {onOpenApkDownload && (
            <button
              type="button"
              onClick={onOpenApkDownload}
              className="flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 text-xs font-semibold border border-emerald-500/30 transition whitespace-nowrap shrink-0 cursor-pointer"
              title="Download Android APK"
              aria-label="Download Android APK"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="hidden sm:inline">Get APK</span>
            </button>
          )}

          {onOpenLiveCamera && (
            <button
              type="button"
              onClick={onOpenLiveCamera}
              className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl text-xs font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                hasPremiumAccess && !isAdSupportedMode
                  ? 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700/80 hover:border-indigo-500/50'
                  : 'bg-slate-900/70 hover:bg-slate-800 text-slate-400 border-slate-800 hover:border-amber-500/40'
              }`}
              title={hasPremiumAccess && !isAdSupportedMode ? 'Live Camera' : 'Live Camera (Pro Plan)'}
              aria-label="Live Camera"
            >
              <Camera
                className={`w-3.5 h-3.5 shrink-0 ${
                  hasPremiumAccess && !isAdSupportedMode ? 'text-indigo-400' : 'text-amber-400'
                }`}
              />
              <span className="hidden xl:inline">Camera</span>
              {(!hasPremiumAccess || isAdSupportedMode) && (
                <span className="px-1 py-0.5 leading-none rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono uppercase">
                  Pro
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() =>
              hasPremiumAccess ? onToggleAllInternet() : onOpenUpgradeModal('Pause Web Controls')
            }
            className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              !hasPremiumAccess
                ? 'bg-slate-900/70 text-slate-400 border-slate-800 hover:border-amber-500/40'
                : allPaused
                ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700/80'
            }`}
            title={hasPremiumAccess ? (allPaused ? 'Resume Internet for all kids' : 'Pause Internet for all kids') : 'Upgrade to unlock Pause Web'}
            aria-label="Pause Web"
          >
            {!hasPremiumAccess ? (
              <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : allPaused ? (
              <Play className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            ) : (
              <Pause className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            )}
            <span className="hidden md:inline">{allPaused && hasPremiumAccess ? 'Resume Web' : 'Pause Web'}</span>
          </button>

          <button
            type="button"
            onClick={() =>
              hasPremiumAccess ? onToggleAllLock() : onOpenUpgradeModal('Instant Device Lock')
            }
            className={`px-2.5 py-2 rounded-xl text-xs font-semibold border transition flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer ${
              !hasPremiumAccess
                ? 'bg-slate-900/70 text-slate-400 border-slate-800 hover:border-amber-500/40'
                : allLocked
                ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700/80'
            }`}
            title={hasPremiumAccess ? (allLocked ? 'Unlock all kid devices' : 'Lock all kid devices') : 'Upgrade to unlock Lock All'}
            aria-label="Lock All Devices"
          >
            <Lock className={`w-3.5 h-3.5 shrink-0 ${!hasPremiumAccess ? 'text-amber-400' : allLocked ? 'text-rose-400' : 'text-slate-400'}`} />
            <span className="hidden md:inline">{allLocked && hasPremiumAccess ? 'Unlock All' : 'Lock All'}</span>
          </button>

          {onOpenPanicModal && (
            <button
              type="button"
              onClick={onOpenPanicModal}
              className="btn-3d-shimmer px-2.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              title="Dedicated Panic Button (Medical, Crash, Disaster, Stolen Phone SOS)"
              aria-label="Dedicated Panic Button"
            >
              <Siren className="w-3.5 h-3.5 shrink-0" />
              <span className="hidden sm:inline">Panic SOS</span>
            </button>
          )}

          <div className="hidden sm:block h-5 w-px bg-slate-800 mx-0.5" aria-hidden="true" />

          {/* Interactive Alerts Bell */}
          <button
            type="button"
            onClick={onOpenAlerts}
            className="relative p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            title="View Safety Alerts"
            aria-label="View Safety Alerts"
          >
            <Bell className="w-4 h-4" />
            {unreadAlertsCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 bg-rose-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center font-mono tabular-nums">
                {unreadAlertsCount}
              </span>
            )}
          </button>

          {/* Settings Button */}
          <button
            type="button"
            onClick={onOpenSettingsModal || onOpenProfileModal}
            className="p-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white flex items-center justify-center transition shrink-0 cursor-pointer"
            title="App Settings, Profile & Account"
            aria-label="Settings"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Account Profile */}
          <button
            type="button"
            onClick={onOpenProfileModal}
            className={`flex items-center justify-center gap-1.5 px-2.5 py-2 rounded-xl border text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              subscriptionStatus === 'premium'
                ? 'bg-emerald-950/55 hover:bg-emerald-950 text-emerald-200 border-emerald-500/35'
                : 'bg-slate-900/90 hover:bg-slate-800 text-slate-200 border-slate-700/80'
            }`}
            title="Account & Subscription Profile"
            aria-label="Account Profile"
          >
            {subscriptionStatus === 'premium' ? (
              <Crown className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : subscriptionStatus === 'pending_approval' ? (
              <Hourglass className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            ) : (
              <User className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            )}
            <span className="hidden sm:inline">
              {userProfile?.name ? userProfile.name.split(' ')[0] : 'Account'}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
};
