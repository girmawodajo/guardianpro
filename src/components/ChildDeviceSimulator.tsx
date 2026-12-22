import React, { useMemo, useState } from 'react';
import {
  KidProfile,
  ScreenTimeRequest,
  BlockedSiteRequest,
  ChildFileItem,
  AppPermission,
  StolenDeviceState,
  EmergencyDispatchType,
} from '../types';
import {
  checkAppLaunchAllowed,
  evaluateChildDeviceAccess,
  formatMinutesLabel,
} from '../utils/screenTimeEngine';
import {
  Smartphone,
  ShieldAlert,
  Lock,
  Wifi,
  Battery,
  Clock,
  Globe,
  Send,
  AlertOctagon,
  Sparkles,
  Gamepad2,
  Tv,
  Languages,
  BookOpen,
  Share2,
  FolderOpen,
  Box,
  Camera,
  Music,
  CheckCircle2,
  XCircle,
  HelpCircle,
  ArrowLeft,
  Search,
  EyeOff,
  Eye,
  Settings,
  Cpu,
  HardDrive,
  ShieldCheck,
  Activity,
  Zap,
  Download,
  KeyRound,
  Link2,
  Volume2,
  PhoneCall,
  CloudLightning,
  Ambulance,
  Car,
} from 'lucide-react';
import { formatPairingKeyInput } from '../utils/devicePairing';

interface ChildDeviceSimulatorProps {
  kids: KidProfile[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  onRequestExtraTime: (request: Omit<ScreenTimeRequest, 'id' | 'timestamp' | 'status'>) => void;
  onRequestBlockedSite: (request: Omit<BlockedSiteRequest, 'id' | 'timestamp' | 'status'>) => void;
  onTriggerSos: (kidId: string, kidName: string) => void;
  pendingRequests: ScreenTimeRequest[];
  pendingSiteRequests: BlockedSiteRequest[];
  onToggleStealthMode?: (kidId: string, enabled: boolean) => void;
  onOpenLiveCamera?: () => void;
  onOpenApkDownload?: () => void;
  files?: ChildFileItem[];
  initialPairingKey?: string;
  onConnectDeviceWithKey?: (
    pairingKey: string,
    deviceModel?: string
  ) => Promise<{ success: boolean; kid?: KidProfile; message: string }> | { success: boolean; kid?: KidProfile; message: string };
  stolenState?: StolenDeviceState;
  disasterCheckPending?: boolean;
  onConfirmDisasterSafe?: () => void;
  onTriggerPanicCategory?: (type: EmergencyDispatchType, subLabel: string) => void;
}

export const ChildDeviceSimulator: React.FC<ChildDeviceSimulatorProps> = ({
  kids,
  selectedKidId,
  onSelectKid,
  onRequestExtraTime,
  onRequestBlockedSite,
  onTriggerSos,
  pendingRequests,
  pendingSiteRequests,
  onToggleStealthMode,
  onOpenLiveCamera,
  onOpenApkDownload,
  files = [],
  initialPairingKey = '',
  onConnectDeviceWithKey,
  stolenState,
  disasterCheckPending = false,
  onConfirmDisasterSafe,
  onTriggerPanicCategory,
}) => {
  const kid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const [activeTab, setActiveTab] = useState<'home' | 'browser' | 'requests' | 'system_diag' | 'social_shield' | 'files_explorer'>('home');
  const [selectedApp, setSelectedApp] = useState<AppPermission | null>(null);
  const [simClockPreset, setSimClockPreset] = useState<'live' | 'school' | 'homework' | 'bedtime'>('live');
  const [browserUrl, setBrowserUrl] = useState('https://khanacademy.org');
  const [activeWebPage, setActiveWebPage] = useState<string | null>('https://khanacademy.org');
  const [extraTimeReason, setExtraTimeReason] = useState('');
  const [requestedMinutes, setRequestedMinutes] = useState(30);
  const [sosSending, setSosSending] = useState(false);
  const [sosSuccess, setSosSuccess] = useState(false);
  const [showStealthDiagView, setShowStealthDiagView] = useState(false);
  const [showPairPanel, setShowPairPanel] = useState<boolean>(Boolean(initialPairingKey));
  const [pairKeyInput, setPairKeyInput] = useState<string>(initialPairingKey);
  const [pairDeviceModelInput, setPairDeviceModelInput] = useState<string>('');
  const [pairStatusMsg, setPairStatusMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [isPairingSubmitting, setIsPairingSubmitting] = useState(false);

  React.useEffect(() => {
    if (initialPairingKey) {
      setPairKeyInput(initialPairingKey);
      setShowPairPanel(true);
    }
  }, [initialPairingKey]);

  const isCompactNotice = kid.isStealthModeEnabled ?? false;
  const visibleServiceLabel =
    kid.stealthAppName === 'Family Safety Service' || kid.stealthAppName === 'Battery Optimizer'
      ? 'Family Safety Service'
      : kid.stealthAppName === 'Child Guardian Monitor' || kid.stealthAppName === 'System Settings'
      ? 'Child Guardian Monitor'
      : 'kidsGuardianPro Guard';

  // App icon mapping
  const getAppIcon = (iconName: string) => {
    switch (iconName) {
      case 'Gamepad2':
        return <Gamepad2 className="w-6 h-6 text-amber-400" />;
      case 'Tv':
        return <Tv className="w-6 h-6 text-red-400" />;
      case 'Languages':
        return <Languages className="w-6 h-6 text-emerald-400" />;
      case 'BookOpen':
        return <BookOpen className="w-6 h-6 text-blue-400" />;
      case 'Share2':
        return <Share2 className="w-6 h-6 text-pink-400" />;
      case 'Box':
        return <Box className="w-6 h-6 text-emerald-500" />;
      case 'Camera':
        return <Camera className="w-6 h-6 text-purple-400" />;
      case 'Music':
        return <Music className="w-6 h-6 text-green-400" />;
      default:
        return <Sparkles className="w-6 h-6 text-indigo-400" />;
    }
  };

  // Check if browser URL is blocked by content filters
  const isUrlBlocked = (urlToCheck: string) => {
    const domain = urlToCheck.replace(/https?:\/\//, '').split('/')[0].toLowerCase();
    if (kid.contentFilters.customBlockedWebsites.some((b) => domain.includes(b.toLowerCase()))) {
      return true;
    }
    if (domain.includes('discord') || domain.includes('reddit') || domain.includes('omegle') || domain.includes('adult') || domain.includes('casino')) {
      return true;
    }
    return false;
  };

  const handleBrowserNavigate = (e: React.FormEvent) => {
    e.preventDefault();
    let formatted = browserUrl.trim();
    if (!formatted.startsWith('http://') && !formatted.startsWith('https://')) {
      formatted = 'https://' + formatted;
    }
    setActiveWebPage(formatted);
  };

  const handleSendExtraTimeRequest = (e: React.FormEvent) => {
    e.preventDefault();
    onRequestExtraTime({
      kidId: kid.id as any,
      kidName: kid.name,
      requestMinutes: requestedMinutes,
      reason: extraTimeReason || 'Finished homework, asking for extra leisure time',
      appName: selectedApp ? selectedApp.name : 'General Device',
    });
    setExtraTimeReason('');
    setSelectedApp(null);
  };

  const handleSendSiteRequest = (url: string) => {
    onRequestBlockedSite({
      kidId: kid.id as any,
      kidName: kid.name,
      url: url,
      siteName: url.replace(/https?:\/\//, '').split('/')[0],
      category: 'Web Browsing',
    });
  };

  const handleSosHold = () => {
    setSosSending(true);
    setTimeout(() => {
      onTriggerSos(kid.id, kid.name);
      setSosSending(false);
      setSosSuccess(true);
      setTimeout(() => setSosSuccess(false), 5000);
    }, 1000);
  };

  const simulatedDate = useMemo(() => {
    const d = new Date();
    if (simClockPreset === 'school') {
      // Force Monday 10:00 AM for schedule verification
      const diffToMon = (1 - d.getDay() + 7) % 7;
      d.setDate(d.getDate() + diffToMon);
      d.setHours(10, 0, 0, 0);
    } else if (simClockPreset === 'homework') {
      const diffToMon = (1 - d.getDay() + 7) % 7;
      d.setDate(d.getDate() + diffToMon);
      d.setHours(16, 30, 0, 0);
    } else if (simClockPreset === 'bedtime') {
      const diffToMon = (1 - d.getDay() + 7) % 7;
      d.setDate(d.getDate() + diffToMon);
      d.setHours(21, 0, 0, 0);
    }
    return d;
  }, [simClockPreset]);

  const screenEval = useMemo(
    () => evaluateChildDeviceAccess(kid, simulatedDate),
    [kid, simulatedDate]
  );

  const totalUsed = screenEval.effectiveUsed;
  const totalLimit = screenEval.effectiveLimit;
  const isTimeExceeded = screenEval.isTotalBudgetExceeded;
  const selectedAppCheck = selectedApp
    ? checkAppLaunchAllowed(kid, selectedApp, screenEval)
    : null;

  return (
    <div className="w-full max-w-md mx-auto my-2">
      {/* Device Selector Switcher Bar */}
      <div className="mb-4 flex flex-col items-center justify-center text-center gap-2.5 bg-slate-900/75 p-3.5 rounded-2xl border border-slate-800/80">
        <span className="text-[11px] uppercase tracking-wider text-slate-400 font-semibold">Previewing Device</span>
        <div className="flex flex-wrap items-center justify-center gap-1.5">
          {kids.map((k) => (
            <button
              key={k.id}
              onClick={() => {
                onSelectKid(k.id);
                setSelectedApp(null);
              }}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                k.id === selectedKidId
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-950/60 text-slate-300 hover:bg-slate-800 border border-slate-800/80'
              }`}
            >
              {k.name} ({k.deviceModel})
            </button>
          ))}
        </div>

        {/* Schedule Clock Simulator Switcher & Connection Key Pair Button */}
        <div className="w-full pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-center gap-1.5">
          <span className="text-[10px] font-mono text-slate-400 mr-1">Test Time:</span>
          {([
            { id: 'live', label: 'Live' },
            { id: 'school', label: 'School 10:00' },
            { id: 'homework', label: 'Afternoon 16:30' },
            { id: 'bedtime', label: 'Bedtime 21:00' },
          ] as const).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setSimClockPreset(item.id)}
              className={`px-2 py-1 rounded-md text-[10px] font-mono font-semibold transition cursor-pointer ${
                simClockPreset === item.id
                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                  : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
          {onConnectDeviceWithKey && (
            <button
              type="button"
              onClick={() => setShowPairPanel((prev) => !prev)}
              className={`ml-1 px-2.5 py-1 rounded-md text-[10px] font-semibold flex items-center gap-1 transition cursor-pointer ${
                showPairPanel
                  ? 'bg-indigo-600 text-white'
                  : 'bg-indigo-500/15 text-indigo-300 border border-indigo-500/40 hover:bg-indigo-500/25'
              }`}
            >
              <KeyRound className="w-3 h-3" />
              <span>Connect with Key</span>
            </button>
          )}
        </div>
      </div>

      {/* Pair / Connect Child Device Using Parent Connection Key */}
      {showPairPanel && onConnectDeviceWithKey && (
        <div className="mb-4 bg-slate-900 border border-indigo-500/40 rounded-2xl p-4 space-y-3 text-xs">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-bold text-white">
              <Link2 className="w-4 h-4 text-indigo-400 shrink-0" />
              <span>Connect Device with Connection Key</span>
            </div>
            <button
              type="button"
              data-flat="true"
              onClick={() => setShowPairPanel(false)}
              className="text-slate-400 hover:text-white text-[11px] cursor-pointer"
            >
              Hide
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Enter the <span className="font-mono text-indigo-300">KGP-XXXX-XXXX</span> key generated from Add New Child to link this phone or tablet with the Parent Console.
          </p>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!pairKeyInput.trim()) return;
              setIsPairingSubmitting(true);
              const res = await onConnectDeviceWithKey(
                pairKeyInput.trim(),
                pairDeviceModelInput.trim() || undefined
              );
              setPairStatusMsg({ ok: res.success, text: res.message });
              setIsPairingSubmitting(false);
            }}
            className="space-y-2.5"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={pairKeyInput}
                onChange={(e) => {
                  setPairKeyInput(formatPairingKeyInput(e.target.value));
                  setPairStatusMsg(null);
                }}
                placeholder="KGP-XXXX-XXXX"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white font-mono uppercase tracking-wider outline-none focus:ring-2 focus:ring-indigo-500"
              />
              <input
                type="text"
                value={pairDeviceModelInput}
                onChange={(e) => setPairDeviceModelInput(e.target.value)}
                placeholder="This device name (optional)"
                className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            {kids.some((k) => k.pairingKey) && (
              <div className="space-y-1">
                <span className="text-[10px] text-slate-400 block">
                  Available Pairing Keys (click to autofill):
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {kids
                    .filter((k) => k.pairingKey)
                    .map((k) => (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => {
                          setPairKeyInput(k.pairingKey || '');
                          setPairStatusMsg(null);
                        }}
                        className="px-2 py-1 rounded-lg bg-slate-950 hover:bg-slate-800 border border-slate-700 text-[10px] font-mono text-indigo-300 cursor-pointer"
                      >
                        {k.name}: {k.pairingKey}
                      </button>
                    ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={isPairingSubmitting || !pairKeyInput.trim()}
              className="btn-3d-shimmer w-full py-2 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <KeyRound className="w-3.5 h-3.5" />
              <span>{isPairingSubmitting ? 'Connecting Device...' : 'Connect Device Now'}</span>
            </button>

            {pairStatusMsg && (
              <p
                className={`text-[11px] rounded-xl px-3 py-2 border ${
                  pairStatusMsg.ok
                    ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                    : 'bg-rose-950/40 border-rose-500/40 text-rose-300'
                }`}
              >
                {pairStatusMsg.text}
              </p>
            )}
          </form>
        </div>
      )}

      {/* Real Device APK Download Callout */}
      {onOpenApkDownload && (
        <div className="mb-5 bg-slate-900/75 border border-emerald-500/30 p-3.5 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0 border border-emerald-500/25">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                <span>Install on Real Android Phone</span>
                <span className="text-[10px] bg-emerald-500/15 text-emerald-300 px-1.5 py-0.5 leading-none rounded font-mono">APK v2.4</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5">Scan QR or download APK for {kid.name}&apos;s device</p>
            </div>
          </div>
          <button
            onClick={onOpenApkDownload}
            className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            Get APK Link
          </button>
        </div>
      )}

      {/* Simulated Smartphone Container */}
      <div className="relative mx-auto w-full max-w-[360px] h-[720px] bg-slate-950 rounded-[44px] p-3 shadow-2xl border-[6px] border-slate-800 ring-1 ring-slate-700/50 flex flex-col overflow-hidden text-slate-100">
        {/* Dynamic Island / Notch */}
        <div className="absolute top-4 left-1/2 -translate-x-1/2 z-40 w-28 h-5 bg-black rounded-full flex items-center justify-center space-x-2">
          <div className="w-2.5 h-2.5 rounded-full bg-slate-900 border border-slate-700"></div>
          <div className="w-1.5 h-1.5 rounded-full bg-blue-900"></div>
        </div>

        {/* Status Bar */}
        <div className="relative z-30 pt-1.5 px-6 flex items-center justify-between text-[11px] font-semibold text-slate-300 tabular-nums">
          <span>
            {simClockPreset === 'live'
              ? simulatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
              : simulatedDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })}
          </span>
          <div className="flex items-center space-x-1.5">
            <Wifi className="w-3.5 h-3.5 text-slate-300" />
            <span className="text-[10px]">{kid.batteryLevel}%</span>
            <Battery className="w-4 h-4 text-emerald-400" />
          </div>
        </div>

        {/* Kids Guardian Persistent Transparency Banner (Google Play Parental Control Compliant) */}
        <div className="bg-slate-900/95 border-b border-emerald-500/30 px-3 py-1.5 flex items-center justify-between text-xs text-slate-200 mt-1">
          <div className="flex items-center space-x-1.5 min-w-0">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
            <span className="font-semibold text-white flex items-center gap-1 truncate">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span className="truncate">
                {isCompactNotice ? `kidsGuardianPro · ${visibleServiceLabel}` : 'Monitored by kidsGuardianPro'}
              </span>
            </span>
          </div>
          <button
            type="button"
            data-flat="true"
            onClick={() => {
              if (onToggleStealthMode) {
                onToggleStealthMode(kid.id, !isCompactNotice);
              }
            }}
            className="text-[10px] text-emerald-300 hover:text-emerald-200 font-semibold flex items-center space-x-1 shrink-0"
            title="Google Play Policy requires persistent visible guardian notice on paired child devices"
          >
            <Eye className="w-3 h-3 text-emerald-400" />
            <span>Notice Active</span>
          </button>
        </div>

        {/* SCREEN STATE: 0. STOLEN PHONE ANTI-THEFT LOCKDOWN */}
        {stolenState?.isStolenMode ? (
          <div className="flex-1 bg-rose-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-30 space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-rose-600/30 border border-rose-400/50 text-rose-200 flex items-center justify-center">
              <Lock className="w-8 h-8" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[10px] font-mono uppercase tracking-wider text-rose-300 font-bold block">
                Stolen Phone Protection Active
              </span>
              <h3 className="text-lg font-bold text-white">Device Locked by Owner</h3>
              <p className="text-xs text-rose-100/90 leading-relaxed max-w-xs">
                {stolenState.lockMessage}
              </p>
            </div>

            {stolenState.sirenActive && (
              <div className="w-full bg-amber-500/20 border border-amber-400/50 rounded-xl px-3 py-2 text-xs font-bold text-amber-200 flex items-center justify-center gap-2">
                <Volume2 className="w-4 h-4 shrink-0" />
                <span>LOUD ANTI-THEFT SIREN SOUNDING</span>
              </div>
            )}

            <div className="w-full bg-slate-950/80 border border-rose-500/35 rounded-2xl p-3.5 text-left text-[11px] space-y-1 text-slate-300">
              <div className="flex items-center justify-between">
                <span>SIM-Swap Guard</span>
                <span className="font-mono text-emerald-400 font-bold">
                  {stolenState.simSwapLock ? 'LOCKED' : 'OFF'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>Power-Off Menu Block</span>
                <span className="font-mono text-emerald-400 font-bold">
                  {stolenState.powerOffGuard ? 'ACTIVE' : 'OFF'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span>GPS Beacon</span>
                <span className="font-mono text-indigo-300">Tracking Every 15s</span>
              </div>
            </div>

            <a
              href={`tel:${stolenState.callbackNumber.replace(/\s+/g, '')}`}
              className="w-full py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              <PhoneCall className="w-4 h-4" />
              <span>Call Owner: {stolenState.callbackNumber}</span>
            </a>

            <p className="text-[10px] text-rose-200/75">
              Only the Parent Console can unlock this device.
            </p>
          </div>
        ) : (kid.isDeviceLocked || kid.isInternetPaused) ? (
          <div className="flex-1 bg-slate-900/95 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center z-20 animate-fade-in">
            <div className="w-16 h-16 rounded-3xl bg-red-500/20 text-red-400 flex items-center justify-center mb-4 ring-1 ring-red-500/40 shadow-lg">
              <Lock className="w-8 h-8" />
            </div>
            <h3 className="text-xl font-bold text-white mb-2">
              {kid.isDeviceLocked ? 'Device Locked by Parent' : 'Internet Connection Paused'}
            </h3>
            <p className="text-xs text-slate-400 mb-6 max-w-xs">
              {kid.isDeviceLocked
                ? 'Your parents have locked screen access for bedtime, study hour, or family time.'
                : 'Web access is currently paused on your device.'}
            </p>

            {/* Request Time Button */}
            <form onSubmit={handleSendExtraTimeRequest} className="w-full bg-slate-800 p-4 rounded-2xl border border-slate-700 text-left">
              <label className="text-xs font-semibold text-slate-300 block mb-1">Send Request to Mom & Dad:</label>
              <input
                type="text"
                placeholder="Why do you need extra time? (e.g. math homework)"
                value={extraTimeReason}
                onChange={(e) => setExtraTimeReason(e.target.value)}
                className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white mb-2 focus:ring-2 focus:ring-blue-500 outline-none"
              />
              <button
                type="submit"
                className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded-xl text-xs flex items-center justify-center space-x-1.5 shadow-md shadow-blue-600/30"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Request Unlock / Extra Time</span>
              </button>
            </form>

            {/* SOS Emergency button */}
            <div className="mt-6">
              <button
                type="button"
                onClick={handleSosHold}
                disabled={sosSending}
                className="btn-3d-shimmer bg-red-600/30 hover:bg-red-600 text-red-300 hover:text-white border border-red-500/50 px-4 py-2 rounded-xl text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md"
              >
                <AlertOctagon className="w-4 h-4 text-red-400" />
                <span>{sosSending ? 'Sending SOS...' : 'Emergency SOS Button'}</span>
              </button>
            </div>
          </div>
        ) : selectedApp && selectedAppCheck ? (
          /* APP LAUNCH SCREEN / POLICY ENFORCEMENT STATE */
          <div className="flex-1 bg-slate-900 flex flex-col p-4 z-20">
            <button
              type="button"
              data-flat="true"
              onClick={() => setSelectedApp(null)}
              className="flex items-center space-x-1 text-xs text-slate-400 hover:text-white mb-4 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back to Home</span>
            </button>

            {!selectedAppCheck.allowed ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-4">
                <div
                  className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-3 ${
                    selectedAppCheck.reasonCode === 'blocked_by_parent'
                      ? 'bg-red-500/20 text-red-400'
                      : selectedAppCheck.reasonCode === 'downtime_schedule' || selectedAppCheck.reasonCode === 'focus_mode'
                      ? 'bg-indigo-500/20 text-indigo-300'
                      : 'bg-amber-500/20 text-amber-400'
                  }`}
                >
                  {selectedAppCheck.reasonCode === 'blocked_by_parent' ? (
                    <ShieldAlert className="w-7 h-7" />
                  ) : selectedAppCheck.reasonCode === 'downtime_schedule' || selectedAppCheck.reasonCode === 'focus_mode' ? (
                    <Lock className="w-7 h-7" />
                  ) : (
                    <Clock className="w-7 h-7" />
                  )}
                </div>
                <h4 className="text-lg font-bold text-white mb-1">{selectedAppCheck.title}</h4>
                <p className="text-xs text-slate-400 mb-6 max-w-[260px]">
                  {selectedAppCheck.message}
                </p>

                <form onSubmit={handleSendExtraTimeRequest} className="w-full bg-slate-800 p-4 rounded-2xl border border-slate-700 text-left">
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5 font-mono">
                    {selectedAppCheck.reasonCode === 'blocked_by_parent'
                      ? 'Ask Parent for App Access:'
                      : 'Request +15m or +30m Bonus:'}
                  </label>
                  {selectedAppCheck.reasonCode !== 'blocked_by_parent' && (
                    <div className="flex space-x-2 mb-3">
                      <button
                        type="button"
                        onClick={() => setRequestedMinutes(15)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          requestedMinutes === 15 ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        +15 mins
                      </button>
                      <button
                        type="button"
                        onClick={() => setRequestedMinutes(30)}
                        className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                          requestedMinutes === 30 ? 'bg-blue-600 text-white' : 'bg-slate-900 text-slate-400'
                        }`}
                      >
                        +30 mins
                      </button>
                    </div>
                  )}
                  <input
                    type="text"
                    placeholder="Brief explanation..."
                    value={extraTimeReason}
                    onChange={(e) => setExtraTimeReason(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-xs text-white mb-3 outline-none"
                  />
                  <button
                    type="submit"
                    className="w-full bg-blue-600 hover:bg-blue-500 text-white font-semibold py-2 rounded-xl text-xs flex items-center justify-center space-x-1.5 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>Send Request to Parents</span>
                  </button>
                </form>
              </div>
            ) : (
              /* ACTIVE APP OPEN SIMULATION */
              <div className="flex-1 bg-slate-950 rounded-2xl border border-slate-800 p-4 flex flex-col justify-between">
                <div>
                  <div className="flex items-center space-x-3 mb-4">
                    <div className="p-3 bg-slate-900 rounded-2xl border border-slate-800">
                      {getAppIcon(selectedApp.icon)}
                    </div>
                    <div>
                      <h4 className="font-bold text-white text-base">{selectedApp.name}</h4>
                      <p className="text-xs text-emerald-400 font-medium">
                        {selectedApp.alwaysAllow ? 'Always-Allowed Exemption' : 'Active & Approved Session'}
                      </p>
                    </div>
                  </div>
                  <div className="bg-slate-900 p-3 rounded-xl border border-slate-800 text-xs text-slate-300 space-y-2">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Category:</span>
                      <span className="font-semibold capitalize">{selectedApp.category}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Time Used Today:</span>
                      <span className="font-semibold font-mono tabular-nums text-amber-400">
                        {selectedApp.usedMinutesToday}m
                        {selectedApp.dailyLimitMinutes ? ` / ${selectedApp.dailyLimitMinutes}m` : ''}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="text-center p-4 bg-emerald-950/40 border border-emerald-500/30 rounded-2xl">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-1" />
                  <p className="text-xs font-semibold text-emerald-300">Safe Child Environment Active</p>
                  <p className="text-[10px] text-slate-400 mt-1">Screen time monitored automatically</p>
                </div>
              </div>
            )}
          </div>
        ) : activeTab === 'browser' ? (
          /* BROWSER TAB SIMULATOR */
          <div className="flex-1 bg-slate-900 flex flex-col z-20">
            {/* Address Bar */}
            <form onSubmit={handleBrowserNavigate} className="p-2.5 bg-slate-950 border-b border-slate-800 flex items-center space-x-2">
              <Globe className="w-4 h-4 text-blue-400 shrink-0" />
              <input
                type="text"
                value={browserUrl}
                onChange={(e) => setBrowserUrl(e.target.value)}
                placeholder="Enter website URL..."
                className="w-full bg-slate-900 border border-slate-800 rounded-xl px-3 py-1.5 text-xs text-white outline-none focus:ring-1 focus:ring-blue-500"
              />
              <button type="submit" className="bg-blue-600 text-white px-2.5 py-1.5 rounded-xl text-xs font-semibold">
                Go
              </button>
            </form>

            {/* Quick Web Shortcuts */}
            <div className="p-2 bg-slate-950/60 border-b border-slate-800/60 flex space-x-2 overflow-x-auto text-[10px]">
              <button
                onClick={() => {
                  setBrowserUrl('https://khanacademy.org');
                  setActiveWebPage('https://khanacademy.org');
                }}
                className="bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg text-emerald-400 border border-slate-700 shrink-0"
              >
                Khan Academy (Safe)
              </button>
              <button
                onClick={() => {
                  setBrowserUrl('https://scratch.mit.edu');
                  setActiveWebPage('https://scratch.mit.edu');
                }}
                className="bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg text-blue-400 border border-slate-700 shrink-0"
              >
                Scratch Coding (Safe)
              </button>
              <button
                onClick={() => {
                  setBrowserUrl('https://discord.com');
                  setActiveWebPage('https://discord.com');
                }}
                className="bg-slate-800 hover:bg-slate-700 px-2 py-1 rounded-lg text-red-400 border border-slate-700 shrink-0"
              >
                Discord (Blocked Test)
              </button>
            </div>

            {/* Render Simulated Web Content or Blocked Web Banner */}
            {activeWebPage && isUrlBlocked(activeWebPage) ? (
              <div className="flex-1 p-6 flex flex-col items-center justify-center text-center bg-slate-950">
                <div className="w-14 h-14 rounded-2xl bg-red-500/20 text-red-400 flex items-center justify-center mb-3">
                  <ShieldAlert className="w-7 h-7" />
                </div>
                <h4 className="text-base font-bold text-white mb-1">Website Blocked by KidsGuardian</h4>
                <p className="text-xs text-slate-400 mb-4 max-w-xs">
                  Access to <span className="text-red-300 font-mono">{activeWebPage}</span> is restricted by content safety filters.
                </p>

                <button
                  onClick={() => handleSendSiteRequest(activeWebPage)}
                  className="bg-blue-600 hover:bg-blue-500 text-white px-4 py-2 rounded-xl text-xs font-semibold shadow-md flex items-center space-x-1.5"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Ask Mom & Dad to Allow Site</span>
                </button>
              </div>
            ) : (
              <div className="flex-1 p-4 bg-slate-950 flex flex-col items-center justify-center text-center">
                <Globe className="w-10 h-10 text-emerald-400 mb-2" />
                <h5 className="font-bold text-white text-sm">{activeWebPage}</h5>
                <p className="text-xs text-emerald-400 font-medium mt-1">Verified Safe Content Category</p>
                <div className="mt-4 p-3 bg-slate-900 border border-slate-800 rounded-xl text-left text-xs text-slate-400 w-full max-w-xs">
                  <span className="text-slate-300 font-semibold block mb-1">SafeSearch Protection Active</span>
                  Filtered for explicit keywords, malware domains, and mature content.
                </div>
              </div>
            )}
          </div>
        ) : (
          /* HOME SCREEN APP GRID */
          <div className="flex-1 p-4 flex flex-col justify-between overflow-y-auto">
            <div>
              {/* Daily Screen Time Progress Widget */}
              <div className="bg-slate-900/90 p-3.5 rounded-2xl border border-slate-800 mb-3 space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-300 font-semibold">
                    {screenEval.isWeekend ? 'Weekend' : 'Weekday'} Screen Budget
                  </span>
                  <span className={`font-bold font-mono tabular-nums ${isTimeExceeded ? 'text-red-400' : 'text-blue-400'}`}>
                    {formatMinutesLabel(totalUsed)} / {formatMinutesLabel(totalLimit)}
                  </span>
                </div>
                <div className="w-full bg-slate-800 h-2 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isTimeExceeded ? 'bg-red-500' : totalUsed > totalLimit * 0.8 ? 'bg-amber-500' : 'bg-blue-500'
                    }`}
                    style={{ width: `${Math.min(100, (totalUsed / Math.max(1, totalLimit)) * 100)}%` }}
                  ></div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] font-mono text-slate-400">
                  <span>
                    {kid.screenTime.exemptEducationalFromTotal ? 'Edu apps exempt' : 'All apps counted'}
                  </span>
                  {screenEval.bonusMinutes !== 0 && (
                    <span className={screenEval.bonusMinutes > 0 ? 'text-emerald-400' : 'text-rose-400'}>
                      {screenEval.bonusMinutes > 0 ? `+${screenEval.bonusMinutes}m bonus` : `${screenEval.bonusMinutes}m adj`}
                    </span>
                  )}
                </div>
              </div>

              {/* Active Focus / Downtime / Wind-Down Banner */}
              {(screenEval.activeFocusMode || screenEval.activeSchedule || screenEval.windDownMinutesRemaining !== null) && (
                <div
                  className={`mb-3 p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                    screenEval.activeFocusMode || screenEval.activeSchedule
                      ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-200'
                      : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                  }`}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Clock className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate font-semibold">
                      {screenEval.activeFocusMode
                        ? `${screenEval.activeFocusMode.label} (${screenEval.activeFocusMode.remainingMinutes}m left)`
                        : screenEval.activeSchedule
                        ? `${screenEval.activeSchedule.name} (${screenEval.activeSchedule.startTime}–${screenEval.activeSchedule.endTime})`
                        : `${screenEval.windDownScheduleName} in ${screenEval.windDownMinutesRemaining}m`}
                    </span>
                  </div>
                  {(screenEval.activeSchedule?.allowEducationalOnly || screenEval.activeFocusMode?.allowEducationalOnly) && (
                    <span className="text-[10px] font-mono text-emerald-300 shrink-0">Edu Open</span>
                  )}
                </div>
              )}

              {/* Installed Apps Grid */}
              <h4 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-3">Your Installed Apps</h4>
              <div className="grid grid-cols-3 gap-2.5">
                {kid.installedApps.map((app) => {
                  const check = checkAppLaunchAllowed(kid, app, screenEval);
                  return (
                    <button
                      key={app.id}
                      onClick={() => setSelectedApp(app)}
                      className={`flex flex-col items-center p-2.5 rounded-2xl border transition-all relative group cursor-pointer ${
                        check.allowed
                          ? 'bg-slate-900 hover:bg-slate-800 border-slate-800/80 hover:scale-105'
                          : 'bg-slate-950/80 border-slate-800/60 opacity-75 hover:opacity-100'
                      }`}
                    >
                      <div className="p-2.5 bg-slate-800 rounded-xl mb-1.5 shadow-md">
                        {getAppIcon(app.icon)}
                      </div>
                      <span className="text-[11px] font-medium text-slate-200 text-center truncate w-full">{app.name}</span>
                      {app.dailyLimitMinutes ? (
                        <span className="text-[9px] font-mono tabular-nums text-slate-400">
                          {app.usedMinutesToday}/{app.dailyLimitMinutes}m
                        </span>
                      ) : app.alwaysAllow ? (
                        <span className="text-[9px] font-mono text-emerald-400">Always</span>
                      ) : null}
                      {!check.allowed && (
                        <span
                          className={`absolute top-1.5 right-1.5 w-4 h-4 rounded-full flex items-center justify-center text-[10px] text-white ${
                            check.reasonCode === 'blocked_by_parent'
                              ? 'bg-red-500/90'
                              : check.reasonCode === 'downtime_schedule' || check.reasonCode === 'focus_mode'
                              ? 'bg-indigo-500/90'
                              : 'bg-amber-500/90'
                          }`}
                          title={check.title}
                        >
                          <Lock className="w-2.5 h-2.5" />
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              {/* Disaster Response Safe Check-In Prompt */}
              {disasterCheckPending && onConfirmDisasterSafe && (
                <div className="mb-3 bg-amber-950/50 border border-amber-500/50 rounded-xl p-3 space-y-2 text-xs">
                  <div className="flex items-center gap-2 text-amber-200 font-bold">
                    <CloudLightning className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Parent Requested Disaster Check-In</span>
                  </div>
                  <button
                    type="button"
                    onClick={onConfirmDisasterSafe}
                    className="w-full py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-[11px] cursor-pointer"
                  >
                    Tap to Confirm: I Am Safe
                  </button>
                </div>
              )}
            </div>

            {/* Camera Check-in Button */}
            {onOpenLiveCamera && (
              <div className="pt-2">
                <button
                  onClick={onOpenLiveCamera}
                  className="w-full bg-purple-600/20 hover:bg-purple-600/30 border border-purple-500/40 text-purple-200 py-2 rounded-2xl text-xs font-semibold flex items-center justify-center space-x-2 transition-all"
                >
                  <Camera className="w-4 h-4 text-purple-400" />
                  <span>Camera Check-in / Photo Verification</span>
                </button>
              </div>
            )}

            {/* Dedicated Panic Button & Quick Emergency Dispatch */}
            <div className="pt-3 border-t border-slate-900 space-y-2">
              {sosSuccess ? (
                <div className="bg-emerald-600/20 border border-emerald-500/40 text-emerald-300 p-2.5 rounded-xl text-xs font-semibold text-center flex items-center justify-center space-x-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Panic SOS Dispatched to Parents &amp; Responders!</span>
                </div>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleSosHold}
                    disabled={sosSending}
                    className="btn-3d-shimmer w-full bg-red-600 hover:bg-red-500 text-white py-2.5 rounded-2xl text-xs font-bold flex items-center justify-center space-x-2 transition-all active:scale-95"
                  >
                    <AlertOctagon className="w-4 h-4" />
                    <span>{sosSending ? 'Broadcasting Location...' : 'DEDICATED PANIC BUTTON (SOS)'}</span>
                  </button>
                  {onTriggerPanicCategory && (
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        onClick={() => onTriggerPanicCategory('medical', 'Child Medical Help Request')}
                        className="py-1.5 px-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/35 text-[10px] font-semibold text-rose-200 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Ambulance className="w-3 h-3 text-rose-400" />
                        <span>Medical Help</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onTriggerPanicCategory('roadside', 'Child Crash / Roadside Alert')}
                        className="py-1.5 px-2 rounded-xl bg-amber-950/50 hover:bg-amber-900/60 border border-amber-500/35 text-[10px] font-semibold text-amber-200 flex items-center justify-center gap-1 cursor-pointer"
                      >
                        <Car className="w-3 h-3 text-amber-400" />
                        <span>Roadside / Crash</span>
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}

        {/* SCREEN STATE: 4. Device Health & Transparent Protection Status */}
        {activeTab === 'system_diag' && (
          <div className="flex-1 p-4 space-y-3 bg-slate-950 text-slate-200 overflow-y-auto z-10">
            <div className="bg-slate-900 border border-slate-800 p-3.5 rounded-2xl flex items-center justify-between">
              <div className="flex items-center space-x-2.5">
                <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center border border-emerald-500/30">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-bold text-xs text-white">kidsGuardianPro · {visibleServiceLabel}</h4>
                  <p className="text-[10px] text-slate-400 font-mono">Visible Safety Notice • Build v2.4.2</p>
                </div>
              </div>
              <span className="text-[10px] bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded font-mono font-bold">
                PROTECTED
              </span>
            </div>

            {/* Disguise Card 1: Storage Analysis */}
            <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-300 flex items-center space-x-1.5">
                  <HardDrive className="w-3.5 h-3.5 text-blue-400" />
                  <span>Internal Storage</span>
                </span>
                <span className="font-mono text-[11px] text-slate-400">64.2 GB / 128 GB (50%)</span>
              </div>
              <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-blue-500 w-1/2 rounded-full"></div>
              </div>
              <p className="text-[10px] text-slate-400">System cache clean. No junk files detected.</p>
            </div>

            {/* Disguise Card 2: Memory & Battery */}
            <div className="grid grid-cols-2 gap-2 text-xs">
              <div className="bg-slate-900 p-3 rounded-2xl border border-slate-800 space-y-1">
                <div className="flex items-center space-x-1.5 text-slate-400 text-[11px]">
                  <Cpu className="w-3.5 h-3.5 text-emerald-400" />
                  <span>RAM Usage</span>
                </div>
                <span className="text-sm font-bold text-white font-mono">2.8 GB / 4 GB</span>
                <span className="text-[9px] text-emerald-400 block font-medium">Normal Load</span>
              </div>

              <div className="bg-slate-900 p-3 rounded-2xl border border-slate-800 space-y-1">
                <div className="flex items-center space-x-1.5 text-slate-400 text-[11px]">
                  <Battery className="w-3.5 h-3.5 text-amber-400" />
                  <span>Battery Health</span>
                </div>
                <span className="text-sm font-bold text-white font-mono">{kid.batteryLevel}% (Good)</span>
                <span className="text-[9px] text-amber-400 block font-medium">Power Saver Ready</span>
              </div>
            </div>

            {/* Disguise Card 3: Background Services */}
            <div className="bg-slate-900 p-3.5 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-xs font-semibold text-slate-300 flex items-center space-x-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>Background Protection Services</span>
              </span>
              <div className="space-y-1.5 text-[11px]">
                <div className="flex justify-between items-center text-slate-400 border-b border-slate-800/80 pb-1">
                  <span>Device Policy Enforcer</span>
                  <span className="text-emerald-400 font-mono text-[10px]">Active</span>
                </div>
                <div className="flex justify-between items-center text-slate-400 border-b border-slate-800/80 pb-1">
                  <span>Location Telemetry Protocol</span>
                  <span className="text-emerald-400 font-mono text-[10px]">Active</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span>Network Content Inspection</span>
                  <span className="text-emerald-400 font-mono text-[10px]">Active</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'social_shield' && (
          /* SOCIAL SHIELD VIEW */
          <div className="flex-1 bg-slate-950 p-4 space-y-3 overflow-y-auto z-20">
            <div className="flex items-center space-x-2 text-pink-400 border-b border-slate-800 pb-2">
              <Share2 className="w-4 h-4" />
              <h4 className="font-bold text-xs text-white">Social Media Safety Status</h4>
            </div>

            <div className="bg-slate-900 p-3 rounded-2xl border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-300 font-semibold">Active Protections</span>
                <span className="text-emerald-400 font-mono font-semibold text-[10px] bg-emerald-500/15 px-2 py-0.5 leading-none rounded border border-emerald-500/30">
                  3 Shields On
                </span>
              </div>
              <div className="space-y-1 text-[11px] text-slate-400">
                <p className="flex items-center space-x-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Stranger Direct Message Shield (Active)</span>
                </p>
                <p className="flex items-center space-x-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span>Cyberbullying Comment Filter (Active)</span>
                </p>
                <p className="flex items-center space-x-1.5">
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                  <span>Force Private Profile Enforcement (Active)</span>
                </p>
              </div>
            </div>

            <div className="bg-slate-900 p-3 rounded-2xl border border-slate-800 space-y-2">
              <span className="text-xs font-semibold text-slate-300 block">Monitored Social Apps</span>
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="font-bold text-white block">TikTok</span>
                  <span className="text-slate-400 text-[10px]">30m limit • DM Blocked</span>
                </div>
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="font-bold text-white block">Instagram</span>
                  <span className="text-slate-400 text-[10px]">45m limit • Filter On</span>
                </div>
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="font-bold text-white block">Snapchat</span>
                  <span className="text-slate-400 text-[10px]">30m limit • Shield On</span>
                </div>
                <div className="bg-slate-950 p-2 rounded-xl border border-slate-800">
                  <span className="font-bold text-white block">Discord</span>
                  <span className="text-slate-400 text-[10px]">60m limit • Safe Mode</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {activeTab === 'files_explorer' && (
          /* CHILD FILE EXPLORER VIEW */
          <div className="flex-1 bg-slate-950 p-4 space-y-3 overflow-y-auto z-20">
            <div className="flex items-center space-x-2 text-amber-400 border-b border-slate-800 pb-2">
              <FolderOpen className="w-4 h-4" />
              <h4 className="font-bold text-xs text-white">Files & Downloads</h4>
            </div>

            <div className="space-y-2">
              {files.filter((f) => f.kidId === kid.id && f.status !== 'deleted').length === 0 ? (
                <p className="text-xs text-slate-500 text-center py-4">No local files stored.</p>
              ) : (
                files
                  .filter((f) => f.kidId === kid.id && f.status !== 'deleted')
                  .map((f) => (
                    <div
                      key={f.id}
                      className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                        f.status === 'quarantined'
                          ? 'bg-purple-950/20 border-purple-500/40 text-purple-200'
                          : f.isFlagged
                          ? 'bg-red-950/20 border-red-500/40 text-red-200'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      <div className="flex items-center justify-between font-semibold text-[11px]">
                        <span className="truncate max-w-[160px] text-white">{f.fileName}</span>
                        <span className="text-[10px] opacity-70">{f.fileSizeMb} MB</span>
                      </div>
                      <div className="flex items-center justify-between text-[10px]">
                        <span className="opacity-60">{f.category}</span>
                        {f.status === 'quarantined' ? (
                          <span className="text-purple-400 font-bold">Quarantined by Parent</span>
                        ) : f.parentPermission === 'blocked' ? (
                          <span className="text-red-400 font-bold">Access Blocked</span>
                        ) : (
                          <span className="text-emerald-400 font-bold">Available</span>
                        )}
                      </div>
                    </div>
                  ))
              )}
            </div>
          </div>
        )}

        {/* Bottom Navigation Dock */}
        <div className="bg-slate-900/95 border-t border-slate-800 px-4 py-2 flex items-center justify-around z-30">
          <button
            onClick={() => {
              setActiveTab('home');
              setSelectedApp(null);
            }}
            className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium ${
              activeTab === 'home' && !selectedApp ? 'text-blue-400' : 'text-slate-400'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Apps</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('browser');
              setSelectedApp(null);
            }}
            className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium ${
              activeTab === 'browser' ? 'text-blue-400' : 'text-slate-400'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>Web</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('files_explorer');
              setSelectedApp(null);
            }}
            className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium ${
              activeTab === 'files_explorer' ? 'text-amber-400' : 'text-slate-400'
            }`}
          >
            <FolderOpen className="w-4 h-4" />
            <span>Files</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('social_shield');
              setSelectedApp(null);
            }}
            className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium ${
              activeTab === 'social_shield' ? 'text-pink-400' : 'text-slate-400'
            }`}
          >
            <Share2 className="w-4 h-4" />
            <span>Social</span>
          </button>
          <button
            onClick={() => {
              setActiveTab('system_diag');
              setSelectedApp(null);
            }}
            className={`flex flex-col items-center space-y-0.5 text-[10px] font-medium ${
              activeTab === 'system_diag' ? 'text-emerald-400' : 'text-slate-400'
            }`}
            title="View active kidsGuardianPro safety & health status"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="font-semibold">Shield</span>
          </button>
        </div>

        {/* Home Indicator Bar */}
        <div className="w-32 h-1 bg-slate-700 rounded-full mx-auto my-1"></div>
      </div>
    </div>
  );
};
