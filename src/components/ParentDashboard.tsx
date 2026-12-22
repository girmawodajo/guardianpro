import React, { useState } from 'react';
import {
  KidProfile,
  GeofenceZone,
  SafetyAlert,
  ScreenTimeRequest,
  BlockedSiteRequest,
  LocationPoint,
  RouteMovementRecord,
  CallLog,
  SmsMessage,
  SurroundAudioSession,
  CameraSnapshot,
  VideoRecording,
  SocialAccountConfig,
  SocialActivityItem,
  ChildFileItem,
  SubscriptionStatus,
  OfflineTrackingConfig,
  SocialChatThread,
  SocialKeywordRule,
  DowntimeSchedule,
  AppPermission,
  EmergencyProtectionState,
  EmergencyDispatchType,
  MedicalEmergencyProfile,
  StolenDeviceState,
  IdentityMonitorItem,
} from '../types';
import { EmergencyProtectionPanel } from './EmergencyProtectionPanel';
import { InteractiveMap } from './InteractiveMap';
import { OverviewCoverageShowcase } from './OverviewCoverageShowcase';
import { RouteHistoryPanel } from './RouteHistoryPanel';
import { SurroundSoundAndCommsPanel } from './SurroundSoundAndCommsPanel';
import { SocialMediaPanel } from './SocialMediaPanel';
import { FileAccessPanel } from './FileAccessPanel';
import { LockedFeatureOverlay } from './LockedFeatureOverlay';
import { DeviceTrackerPanel } from './DeviceTrackerPanel';
import {
  AdvancedScreenTimePanel,
  ScreenTimePolicyUpdates,
} from './AdvancedScreenTimePanel';
import {
  ScreenTimePreset,
  formatMinutesLabel,
  getEffectiveDailyLimit,
  getEffectiveUsedMinutes,
} from '../utils/screenTimeEngine';
import {
  getKidGeofenceStatuses,
  formatDistanceMeters,
  getEffectiveHysteresis,
} from '../utils/gpsRadarEngine';
import {
  Clock,
  ShieldCheck,
  MapPin,
  Sparkles,
  Lock,
  Unlock,
  Pause,
  Play,
  Share2,
  FolderOpen,
  Battery,
  AlertTriangle,
  Smartphone,
  Plus,
  Check,
  X,
  Bell,
  Calendar,
  EyeOff,
  Eye,
  Settings,
  Radio,
  Camera,
  ArrowRight,
  LayoutGrid,
  UserPlus,
  Shield,
  Sliders,
  Tv,
  Crosshair,
  Power,
  Trash2,
  Pencil,
  KeyRound,
  Copy,
  RefreshCw,
  QrCode,
  Siren,
} from 'lucide-react';

export type DashboardTabId =
  | 'overview'
  | 'screentime'
  | 'content'
  | 'location'
  | 'insights'
  | 'surround_comms'
  | 'social_media'
  | 'files'
  | 'emergency_shield';

interface ParentDashboardProps {
  kids: KidProfile[];
  selectedKidId: string;
  onSelectKid: (id: string) => void;
  activeTab?: DashboardTabId;
  onTabChange?: (tab: DashboardTabId) => void;
  geofences: GeofenceZone[];
  alerts: SafetyAlert[];
  pendingRequests: ScreenTimeRequest[];
  pendingSiteRequests: BlockedSiteRequest[];
  locationHistory: LocationPoint[];
  routeMovementRecords?: RouteMovementRecord[];
  callLogs?: CallLog[];
  smsMessages?: SmsMessage[];
  audioSessions?: SurroundAudioSession[];
  cameraSnapshots?: CameraSnapshot[];
  videoRecordings?: VideoRecording[];
  onToggleKidLock: (kidId: string) => void;
  onToggleKidInternet: (kidId: string) => void;
  onUpdateCategoryLimit: (kidId: string, category: string, newLimitMinutes: number) => void;
  onUpdateScreenTimePolicy?: (kidId: string, updates: ScreenTimePolicyUpdates) => void;
  onApplyScreenTimePreset?: (kidId: string, preset: ScreenTimePreset) => void;
  onUpsertSchedule?: (kidId: string, schedule: DowntimeSchedule) => void;
  onDeleteSchedule?: (kidId: string, scheduleId: string) => void;
  onToggleScheduleActive?: (kidId: string, scheduleId: string) => void;
  onUpdateAppRule?: (kidId: string, appId: string, updates: Partial<AppPermission>) => void;
  onToggleContentFilter: (kidId: string, filterId: string) => void;
  onToggleAppStatus: (kidId: string, appId: string, newStatus: 'allowed' | 'time_limited' | 'blocked') => void;
  onApproveScreenTimeRequest: (requestId: string, approvedMinutes: number) => void;
  onDeclineScreenTimeRequest: (requestId: string) => void;
  onApproveSiteRequest: (requestId: string) => void;
  onDeclineSiteRequest: (requestId: string) => void;
  onAddCustomBlockedWebsite: (kidId: string, domain: string) => void;
  onRemoveCustomBlockedWebsite: (kidId: string, domain: string) => void;
  onAddGeofenceClick: () => void;
  onAddChildClick?: () => void;
  onRegenerateChildKey?: (kidId: string) => void;
  onOpenAiScanner: () => void;
  onOpenAiCoach: () => void;
  onOpenAiDigest: () => void;
  onOpenLiveCamera?: () => void;
  isSimulating: boolean;
  onToggleSimulation: () => void;
  onUseRealLocation?: () => void;
  usingRealLocation?: boolean;
  onToggleStealthMode?: (kidId: string, enabled?: boolean, appName?: any) => void;
  onSimulateCall?: (kidId: string, contactName: string, phone: string, type: 'incoming' | 'outgoing' | 'blocked') => void;
  onSimulateSms?: (kidId: string, contactName: string, phone: string, text: string, riskCategory: any) => void;
  onStartSurroundAudio?: (kidId: string) => void;
  onSaveAudioRecording?: (session: SurroundAudioSession) => void;
  onDeleteAudioRecording?: (sessionId: string) => void;
  socialAccounts?: SocialAccountConfig[];
  socialActivities?: SocialActivityItem[];
  socialChatThreads?: SocialChatThread[];
  socialKeywordRules?: SocialKeywordRule[];
  onUpdateSocialAccountStatus?: (accountId: string, newStatus: SocialAccountConfig['status']) => void;
  onUpdateSocialAccountLimit?: (accountId: string, newLimitMinutes: number) => void;
  onToggleSocialAccountShield?: (
    accountId: string,
    field: 'dmShieldEnabled' | 'safeModeEnforced' | 'nsfwShieldEnabled' | 'commentFilterEnabled'
  ) => void;
  onPauseAllSocial?: (kidId: string) => void;
  onTakeSocialParentAction?: (
    activityId: string,
    action: 'blocked_contact' | 'warned_kid' | 'removed_content' | 'dismissed'
  ) => void;
  onAddSimulatedSocialActivity?: (activity: Omit<SocialActivityItem, 'id'>) => void;
  onAddSocialAccount?: (account: Omit<SocialAccountConfig, 'id'>) => void;
  onUpdateChatThreadStatus?: (threadId: string, trustStatus: SocialChatThread['trustStatus']) => void;
  onAppendChatMessage?: (
    threadId: string,
    messageText: string,
    sender: 'contact' | 'child',
    isFlagged?: boolean,
    flagReason?: string
  ) => void;
  onAddKeywordRule?: (rule: Omit<SocialKeywordRule, 'id' | 'createdAt'>) => void;
  onRemoveKeywordRule?: (ruleId: string) => void;
  files?: ChildFileItem[];
  onUpdateFileStatus?: (fileId: string, status: ChildFileItem['status']) => void;
  onUpdateFilePermission?: (fileId: string, permission: ChildFileItem['parentPermission']) => void;
  onDeleteFile?: (fileId: string) => void;
  onAddSimulatedFile?: (file: Omit<ChildFileItem, 'id'>) => void;
  onOpenApkDownload?: () => void;
  hasPremiumAccess: boolean;
  hasFullPremiumAccess?: boolean;
  isAdSupportedMode?: boolean;
  subscriptionStatus: SubscriptionStatus;
  onOpenUpgradeModal: (featureName?: string) => void;
  onProvokeSurroundSoundWithAd?: () => void;
  onToggleKidOnline?: (kidId: string) => void;
  onUpdateOfflineTracking?: (kidId: string, updates: Partial<OfflineTrackingConfig>) => void;
  onRunOfflinePing?: (kidId: string) => Promise<{
    source: string;
    accuracyMeters: number;
    lat: number;
    lng: number;
    message: string;
  }>;
  autoRecordGps?: boolean;
  onToggleAutoRecordGps?: () => void;
  onCaptureAllDevicesGps?: () => void;
  onClearGpsHistory?: (kidId?: string) => void;
  onUpdateGeofence?: (geofence: GeofenceZone) => void;
  onDeleteGeofence?: (geofenceId: string) => void;
  onToggleGeofenceActive?: (geofenceId: string) => void;
  onEditGeofenceClick?: (geofence: GeofenceZone) => void;
  onPickGeofenceLocation?: (lat: number, lng: number) => void;
  isPickingGeofence?: boolean;
  onTogglePickGeofence?: (active: boolean) => void;
  emergencyState?: EmergencyProtectionState;
  onOpenPanicModal?: () => void;
  onDispatchEmergency?: (input: {
    kidId: string;
    type: EmergencyDispatchType;
    subLabel: string;
    notes: string;
    soundAlarm?: boolean;
  }) => Promise<void>;
  onResolveDispatch?: (dispatchId: string) => void;
  onUpdateMedicalProfile?: (kidId: string, profile: MedicalEmergencyProfile) => void;
  onUpdateStolenState?: (kidId: string, updates: Partial<StolenDeviceState>) => void;
  onTriggerStolenSiren?: (kidId: string) => void;
  onUpdateCrashConfig?: (updates: Partial<EmergencyProtectionState['crashRoadside']>) => void;
  onUpdateDisasterState?: (updates: Partial<EmergencyProtectionState['disaster']>) => void;
  onToggleIdentityFreeze?: () => void;
  onRunIdentityScan?: () => Promise<string>;
  onResolveIdentityItem?: (itemId: string) => void;
  onAddIdentityMonitor?: (item: Omit<IdentityMonitorItem, 'id' | 'lastCheckedAt' | 'status'>) => void;
}

export const ParentDashboard: React.FC<ParentDashboardProps> = ({
  kids,
  selectedKidId,
  onSelectKid,
  activeTab: controlledTab,
  onTabChange,
  geofences,
  alerts,
  pendingRequests,
  pendingSiteRequests,
  locationHistory,
  onToggleKidLock,
  onToggleKidInternet,
  onUpdateCategoryLimit,
  onUpdateScreenTimePolicy = () => {},
  onApplyScreenTimePreset = () => {},
  onUpsertSchedule = () => {},
  onDeleteSchedule = () => {},
  onToggleScheduleActive = () => {},
  onUpdateAppRule = () => {},
  onToggleContentFilter,
  onToggleAppStatus,
  onApproveScreenTimeRequest,
  onDeclineScreenTimeRequest,
  onApproveSiteRequest,
  onDeclineSiteRequest,
  onAddCustomBlockedWebsite,
  onRemoveCustomBlockedWebsite,
  onAddGeofenceClick,
  onAddChildClick,
  onRegenerateChildKey,
  onOpenAiScanner,
  onOpenAiCoach,
  onOpenAiDigest,
  onOpenLiveCamera,
  isSimulating,
  onToggleSimulation,
  onUseRealLocation,
  usingRealLocation,
  routeMovementRecords = [],
  onToggleStealthMode,
  callLogs = [],
  smsMessages = [],
  audioSessions = [],
  cameraSnapshots = [],
  videoRecordings = [],
  onSimulateCall = () => {},
  onSimulateSms = () => {},
  onStartSurroundAudio = () => {},
  onSaveAudioRecording = () => {},
  onDeleteAudioRecording = () => {},
  socialAccounts = [],
  socialActivities = [],
  socialChatThreads = [],
  socialKeywordRules = [],
  onUpdateSocialAccountStatus = () => {},
  onUpdateSocialAccountLimit = () => {},
  onToggleSocialAccountShield = () => {},
  onPauseAllSocial = () => {},
  onTakeSocialParentAction = () => {},
  onAddSimulatedSocialActivity = () => {},
  onAddSocialAccount,
  onUpdateChatThreadStatus,
  onAppendChatMessage,
  onAddKeywordRule,
  onRemoveKeywordRule,
  files = [],
  onUpdateFileStatus = () => {},
  onUpdateFilePermission = () => {},
  onDeleteFile = () => {},
  onAddSimulatedFile = () => {},
  onOpenApkDownload,
  hasPremiumAccess,
  hasFullPremiumAccess,
  isAdSupportedMode = false,
  subscriptionStatus,
  onOpenUpgradeModal,
  onProvokeSurroundSoundWithAd,
  onToggleKidOnline,
  onUpdateOfflineTracking,
  onRunOfflinePing,
  autoRecordGps = true,
  onToggleAutoRecordGps,
  onCaptureAllDevicesGps,
  onClearGpsHistory,
  onDeleteGeofence,
  onToggleGeofenceActive,
  onEditGeofenceClick,
  onPickGeofenceLocation,
  isPickingGeofence = false,
  onTogglePickGeofence,
  emergencyState,
  onOpenPanicModal,
  onDispatchEmergency,
  onResolveDispatch,
  onUpdateMedicalProfile,
  onUpdateStolenState,
  onTriggerStolenSiren,
  onUpdateCrashConfig,
  onUpdateDisasterState,
  onToggleIdentityFreeze,
  onRunIdentityScan,
  onResolveIdentityItem,
  onAddIdentityMonitor,
}) => {
  const [internalTab, setInternalTab] = useState<DashboardTabId>('overview');
  const activeTab = controlledTab ?? internalTab;
  const setActiveTab = (tab: DashboardTabId) => {
    if (tab === 'surround_comms' && (!hasPremiumAccess || isAdSupportedMode) && onProvokeSurroundSoundWithAd) {
      onProvokeSurroundSoundWithAd();
      return;
    }
    setInternalTab(tab);
    onTabChange?.(tab);
  };

  const [customDomainInput, setCustomDomainInput] = useState('');
  const [flaggedTextInput, setFlaggedTextInput] = useState('');
  const [flaggedScanResult, setFlaggedScanResult] = useState<any | null>(null);
  const [flaggedScanLoading, setFlaggedScanLoading] = useState(false);
  const [selectedWaypoint, setSelectedWaypoint] = useState<RouteMovementRecord | null>(null);
  const [copiedKeyKidId, setCopiedKeyKidId] = useState<string | null>(null);
  const [radarFocusTarget, setRadarFocusTarget] = useState<{
    lat: number;
    lng: number;
    zoom?: number;
    ts: number;
  } | null>(null);

  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const handleCopyKidKey = async (kidId: string, key: string) => {
    try {
      await navigator.clipboard.writeText(key);
    } catch {
      // ignore clipboard errors
    }
    setCopiedKeyKidId(kidId);
    setTimeout(() => setCopiedKeyKidId(null), 2000);
  };

  const handleAddDomain = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDomainInput.trim()) return;
    onAddCustomBlockedWebsite(selectedKid.id, customDomainInput.trim());
    setCustomDomainInput('');
  };

  const handleScanFlaggedText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!flaggedTextInput.trim()) return;

    setFlaggedScanLoading(true);
    setFlaggedScanResult(null);

    try {
      const res = await fetch('/api/ai/flagged-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ textSnippet: flaggedTextInput.trim() }),
      });
      const data = await res.json();
      setFlaggedScanResult(data);
    } catch (err) {
      console.error(err);
    } finally {
      setFlaggedScanLoading(false);
    }
  };

  const effectiveScreenTimeUsed = getEffectiveUsedMinutes(selectedKid);
  const effectiveScreenTimeLimit = getEffectiveDailyLimit(selectedKid);
  const usagePercent = Math.min(
    100,
    Math.round((effectiveScreenTimeUsed / Math.max(1, effectiveScreenTimeLimit)) * 100)
  );
  const blockedCount = selectedKid.contentFilters.blockedCategories.filter((c) => c.isBlocked).length;
  const totalFilterCats = selectedKid.contentFilters.blockedCategories.length;
  const blockedAppsCount = selectedKid.installedApps.filter((a) => a.status === 'blocked').length;
  const kidAlerts = alerts.filter((a) => a.kidId === selectedKid.id || !a.kidId);
  const totalPendingCount = pendingRequests.length + pendingSiteRequests.length;
  const flaggedSocialCount = socialActivities.filter(
    (a) => a.kidId === selectedKid.id && a.isFlagged && a.parentActionTaken !== 'dismissed'
  ).length;
  const flaggedFilesCount = files.filter(
    (f) => f.kidId === selectedKid.id && f.isFlagged && f.status !== 'quarantined' && f.status !== 'deleted'
  ).length;

  const fullProUnlocked = hasFullPremiumAccess ?? (hasPremiumAccess && !isAdSupportedMode);

  const activeEmergencyCount =
    (emergencyState?.dispatches.filter((d) => d.status !== 'resolved').length || 0) +
    (emergencyState?.identityItems.filter((i) => i.status === 'breach_detected').length || 0);

  const navGroups: {
    group: string;
    items: {
      id: DashboardTabId;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      premiumOnly: boolean;
      fullProOnly?: boolean;
    }[];
  }[] = [
    {
      group: 'Monitoring',
      items: [
        { id: 'overview', label: 'Overview', icon: LayoutGrid, premiumOnly: false },
        { id: 'location', label: 'Live Radar', icon: MapPin, premiumOnly: true },
        { id: 'insights', label: 'Alerts & AI', icon: Sparkles, badge: kidAlerts.filter((a) => !a.read).length, premiumOnly: true, fullProOnly: true },
      ],
    },
    {
      group: 'Protection',
      items: [
        { id: 'emergency_shield', label: 'Emergency & Theft', icon: Siren, badge: activeEmergencyCount, premiumOnly: false },
        { id: 'screentime', label: 'Screen Time', icon: Clock, badge: pendingRequests.length, premiumOnly: true },
        { id: 'content', label: 'Apps & Web', icon: ShieldCheck, badge: pendingSiteRequests.length, premiumOnly: true },
        { id: 'social_media', label: 'Social Shield', icon: Share2, badge: flaggedSocialCount, premiumOnly: true, fullProOnly: true },
        { id: 'surround_comms', label: 'Audio & Calls', icon: Radio, premiumOnly: true },
        { id: 'files', label: 'File Vault', icon: FolderOpen, badge: flaggedFilesCount, premiumOnly: true, fullProOnly: true },
      ],
    },
  ];

  const allTabs = navGroups.flatMap((g) => g.items);

  const sectionMeta: Record<DashboardTabId, { title: string; subtitle: string }> = {
    overview: {
      title: `${selectedKid.name}'s Safety Overview`,
      subtitle: 'Live telemetry, screen balance, active rules, and pending family requests',
    },
    location: {
      title: 'Live GPS Radar & Geofences',
      subtitle: 'Real-time location pin, safe perimeter alerts, and route playback history',
    },
    screentime: {
      title: 'Screen Time & Downtime Schedules',
      subtitle: 'Manage daily app category allowances and automatic bedtime device locks',
    },
    content: {
      title: 'Web Filtering & Application Blocker',
      subtitle: 'Category web filtering, custom domain rules, and per-app access posture',
    },
    social_media: {
      title: 'Social Media Shield & DM Protection',
      subtitle: 'Inspect direct messages, cyberbullying flags, and social usage limits',
    },
    surround_comms: {
      title: 'Surround Sound & Call/SMS Telemetry',
      subtitle: 'Live surround audio recorder, call history inspection, and SMS risk filtering',
    },
    files: {
      title: 'Device File Vault & Sideload Scanner',
      subtitle: 'Inspect child device storage, quarantine risky APKs, and enforce permissions',
    },
    insights: {
      title: 'Safety Event Log & AI Inspector',
      subtitle: 'Review flagged communications, AI safety digests, and real-time alert history',
    },
    emergency_shield: {
      title: 'Emergency, Anti-Theft & Personal Protection',
      subtitle:
        'Dedicated Panic Button, Medical EMS ID, Disaster Response, 24/7 Roadside & Crash Detection, Stolen Phone Lock, and Identity Shield',
    },
  };

  // SVG Ring math for Daily Screen Time KPI
  const ringRadius = 18;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference - (usagePercent / 100) * ringCircumference;

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* DESKTOP EXECUTIVE LEFT SIDEBAR */}
      <aside className="hidden lg:flex flex-col w-[264px] shrink-0 sticky top-[76px] bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 space-y-5">
        {/* Monitored Devices Roster */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2 px-1">
            <span className="text-[11px] font-semibold text-slate-400">Family Devices</span>
            {onAddChildClick && (
              <button
                type="button"
                onClick={onAddChildClick}
                className="btn-3d-shimmer px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 border border-indigo-500/40 text-[11px] font-semibold text-indigo-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition"
                title="Add New Child with Phone or Gmail & Generate Connection Key"
              >
                <UserPlus className="w-3 h-3 shrink-0" />
                <span>Add New Child</span>
              </button>
            )}
          </div>

          <div className="space-y-1.5">
            {kids.map((kid) => {
              const isSelected = kid.id === selectedKidId;
              return (
                <button
                  key={kid.id}
                  type="button"
                  onClick={() => onSelectKid(kid.id)}
                  className={`w-full flex items-center gap-2.5 p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600/15 border-indigo-500/50 text-white'
                      : 'bg-slate-950/60 hover:bg-slate-800/60 border-slate-800/80 text-slate-300'
                  }`}
                >
                  <img
                    src={kid.avatar}
                    alt={kid.name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover ring-1 ring-white/20 shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-xs text-white truncate">{kid.name}</span>
                      <span className="font-mono text-[10px] text-emerald-400 tabular-nums shrink-0">
                        {kid.batteryLevel}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400 truncate">
                      {kid.deviceModel}
                      {kid.pairingStatus === 'pending' && kid.pairingKey
                        ? ` · Key ${kid.pairingKey}`
                        : kid.isDeviceLocked
                        ? ' · Locked'
                        : kid.isInternetPaused
                        ? ' · Paused'
                        : ''}
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Grouped Navigation Menu */}
        <nav aria-label="Workspace navigation" className="space-y-4 border-t border-slate-800/80 pt-4">
          {navGroups.map((grp) => (
            <div key={grp.group} className="space-y-1">
              <div className="px-2.5 pb-1 text-[11px] font-semibold text-slate-500">
                {grp.group}
              </div>
              {grp.items.map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                const isAdUnlockableTab = tab.id === 'surround_comms' && (!hasPremiumAccess || isAdSupportedMode);
                const isTabLocked =
                  tab.id !== 'surround_comms' &&
                  (tab.fullProOnly ? !fullProUnlocked : tab.premiumOnly && !hasPremiumAccess);
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition cursor-pointer ${
                      isActive
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{tab.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {isAdUnlockableTab && (
                        <span className="px-1.5 py-0.5 leading-none rounded bg-amber-500/20 text-amber-300 border border-amber-500/35 text-[9px] font-mono uppercase">
                          Ad
                        </span>
                      )}
                      {isTabLocked && <Lock className={`w-3 h-3 ${isActive ? 'text-amber-200' : 'text-amber-400'}`} />}
                      {tab.badge !== undefined && tab.badge > 0 && (
                        <span
                          className={`px-1.5 py-0.5 leading-none rounded-md font-mono text-[10px] tabular-nums ${
                            isActive ? 'bg-white/20 text-white' : 'bg-rose-500/20 text-rose-300'
                          }`}
                        >
                          {tab.badge}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        {/* Bottom Companion Pairing Shortcut */}
        <div className="border-t border-slate-800/80 pt-4 space-y-2">
          {onOpenApkDownload && (
            <button
              type="button"
              onClick={onOpenApkDownload}
              className="w-full py-2 px-3 rounded-xl bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Pair Child APK</span>
            </button>
          )}
          <button
            type="button"
            onClick={() =>
              hasPremiumAccess ? onOpenAiDigest() : onOpenUpgradeModal('AI Safety Digest Reports')
            }
            className="w-full py-2 px-3 rounded-xl bg-slate-950/80 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
            <span>AI Safety Digest</span>
          </button>
        </div>
      </aside>

      {/* MOBILE / TABLET DEVICE SWITCHER & HORIZONTAL TABS */}
      <div className="lg:hidden w-full space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-900/75 border border-slate-800/80 p-3 rounded-2xl">
          <div className="flex flex-wrap items-center gap-2">
            {kids.map((kid) => {
              const isSelected = kid.id === selectedKidId;
              return (
                <button
                  key={kid.id}
                  type="button"
                  onClick={() => onSelectKid(kid.id)}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-xl border text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-600/20 text-white border-indigo-500/60'
                      : 'bg-slate-950/70 text-slate-300 border-slate-800'
                  }`}
                >
                  <img
                    src={kid.avatar}
                    alt={kid.name}
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                  <span>{kid.name}</span>
                  <span className="text-[11px] font-mono text-emerald-400 tabular-nums">{kid.batteryLevel}%</span>
                </button>
              );
            })}
          </div>
          {onAddChildClick && (
            <button
              type="button"
              onClick={onAddChildClick}
              className="btn-3d-shimmer px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add New Child</span>
            </button>
          )}
        </div>

        <nav
          aria-label="Mobile sections"
          className="flex items-center gap-1.5 overflow-x-auto pb-1 bg-slate-900/75 border border-slate-800/80 p-1.5 rounded-2xl"
        >
          {allTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            const isAdUnlockableTab = tab.id === 'surround_comms' && (!hasPremiumAccess || isAdSupportedMode);
            const isTabLocked =
              tab.id !== 'surround_comms' &&
              (tab.fullProOnly ? !fullProUnlocked : tab.premiumOnly && !hasPremiumAccess);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white hover:bg-slate-800/60'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
                {isAdUnlockableTab && (
                  <span className="px-1 py-0.5 leading-none rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono uppercase">
                    Ad
                  </span>
                )}
                {isTabLocked && <Lock className="w-3 h-3 text-amber-400 shrink-0" />}
                {tab.badge !== undefined && tab.badge > 0 && (
                  <span className="px-1.5 py-0.5 leading-none rounded-md bg-rose-500 text-white text-[10px] font-bold font-mono tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      {/* MAIN EXECUTIVE COMMAND WORKSPACE */}
      <div className="flex-1 min-w-0 w-full space-y-6">
        {/* Contextual Header & Selected Device Command Strip */}
        <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 mb-1">
              <span>Family Workspace</span>
              <span aria-hidden="true">/</span>
              <span className="text-indigo-300 font-medium">{selectedKid.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{selectedKid.deviceModel}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-emerald-400 tabular-nums">{selectedKid.batteryLevel}% Battery</span>
              {selectedKid.contactValue && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono text-slate-300">{selectedKid.contactValue}</span>
                </>
              )}
              {selectedKid.pairingKey && (
                <>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    onClick={() => handleCopyKidKey(selectedKid.id, selectedKid.pairingKey!)}
                    className="inline-flex items-center gap-1 text-indigo-300 hover:text-indigo-200 font-mono cursor-pointer"
                    title="Copy device connection key"
                  >
                    <KeyRound className="w-3 h-3" />
                    <span>{selectedKid.pairingKey}</span>
                    {copiedKeyKidId === selectedKid.id ? (
                      <Check className="w-3 h-3 text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                  <span className={selectedKid.pairingStatus === 'connected' ? 'text-emerald-400' : 'text-amber-300'}>
                    ({selectedKid.pairingStatus === 'connected' ? 'Connected' : 'Pending Pair'})
                  </span>
                </>
              )}
              {onRegenerateChildKey && (
                <button
                  type="button"
                  onClick={() => onRegenerateChildKey(selectedKid.id)}
                  className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-white cursor-pointer"
                  title="Generate new connection key for this device"
                >
                  <RefreshCw className="w-3 h-3" />
                  <span>{selectedKid.pairingKey ? 'New Key' : 'Generate Key'}</span>
                </button>
              )}
              {onOpenApkDownload && (
                <button
                  type="button"
                  onClick={onOpenApkDownload}
                  className="inline-flex items-center gap-1 text-[11px] text-emerald-400 hover:text-emerald-300 font-medium cursor-pointer"
                  title="Open Child App Download Link & QR Code"
                >
                  <QrCode className="w-3 h-3" />
                  <span>App Link &amp; QR</span>
                </button>
              )}
            </div>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-white tracking-tight">
              {sectionMeta[activeTab].title}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-0.5">
              {sectionMeta[activeTab].subtitle}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onAddChildClick && (
              <button
                type="button"
                onClick={onAddChildClick}
                className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white flex items-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5 shrink-0" />
                <span>Add New Child</span>
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                hasPremiumAccess
                  ? onToggleKidInternet(selectedKid.id)
                  : onOpenUpgradeModal('Web Pause & Internet Control')
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                !hasPremiumAccess
                  ? 'bg-slate-950/75 text-slate-400 border-slate-800 hover:border-amber-500/40'
                  : selectedKid.isInternetPaused
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/40'
                  : 'bg-slate-950/75 hover:bg-slate-800 text-slate-200 border-slate-700/80'
              }`}
            >
              {!hasPremiumAccess ? (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              ) : selectedKid.isInternetPaused ? (
                <Play className="w-3.5 h-3.5 text-amber-400" />
              ) : (
                <Pause className="w-3.5 h-3.5 text-amber-400" />
              )}
              <span>{selectedKid.isInternetPaused && hasPremiumAccess ? 'Resume Web' : 'Pause Web'}</span>
            </button>

            {onOpenLiveCamera && (
              <button
                type="button"
                onClick={onOpenLiveCamera}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                  hasPremiumAccess && !isAdSupportedMode
                    ? 'border-indigo-500/35 bg-indigo-500/15 text-indigo-200 hover:bg-indigo-500/25'
                    : 'border-slate-800 bg-slate-950/75 text-slate-400 hover:border-amber-500/40'
                }`}
              >
                {hasPremiumAccess && !isAdSupportedMode ? (
                  <Camera className="w-3.5 h-3.5 shrink-0 text-indigo-300" />
                ) : (
                  <Lock className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                )}
                <span>Camera Stream</span>
                {(!hasPremiumAccess || isAdSupportedMode) && (
                  <span className="px-1.5 py-0.5 leading-none rounded bg-amber-500/20 text-amber-300 text-[9px] font-mono uppercase">
                    Pro
                  </span>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={() =>
                hasPremiumAccess
                  ? onToggleKidLock(selectedKid.id)
                  : onOpenUpgradeModal('Instant Device Lock')
              }
              className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer ${
                !hasPremiumAccess
                  ? 'bg-slate-950/75 text-slate-400 border-slate-800 hover:border-amber-500/40'
                  : selectedKid.isDeviceLocked
                  ? 'bg-rose-500/20 text-rose-200 border-rose-500/40'
                  : 'bg-slate-950/75 hover:bg-slate-800 text-slate-200 border-slate-700/80'
              }`}
            >
              {!hasPremiumAccess ? (
                <Lock className="w-3.5 h-3.5 text-amber-400" />
              ) : selectedKid.isDeviceLocked ? (
                <Unlock className="w-3.5 h-3.5 text-rose-400" />
              ) : (
                <Lock className="w-3.5 h-3.5 text-slate-400" />
              )}
              <span>{selectedKid.isDeviceLocked && hasPremiumAccess ? 'Unlock Device' : 'Lock Device'}</span>
            </button>

            {onOpenPanicModal && (
              <button
                type="button"
                onClick={onOpenPanicModal}
                className="btn-3d-shimmer px-3.5 py-2 rounded-xl text-xs font-bold bg-rose-600 hover:bg-rose-500 text-white flex items-center gap-1.5 transition whitespace-nowrap cursor-pointer"
                title="Open Dedicated Panic Button Dispatch"
              >
                <Siren className="w-3.5 h-3.5 shrink-0" />
                <span>Panic Button</span>
              </button>
            )}
          </div>
        </div>

        {/* TAB 1: EXECUTIVE BENTO OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6">
            {/* Row 1: 4 Telemetry KPI Gateway Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
              {/* KPI 1: Daily Screen Time with SVG Ring Gauge */}
              <button
                type="button"
                onClick={() => setActiveTab('screentime')}
                className="group text-left bg-slate-900/75 hover:bg-slate-900 border border-slate-800/80 hover:border-indigo-500/40 p-5 rounded-2xl flex flex-col justify-between transition cursor-pointer"
              >
                <div className="flex items-start justify-between gap-3 w-full">
                  <div>
                    <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                      <span>Daily Screen Time</span>
                    </span>
                    <div className="mt-2 flex items-baseline gap-1.5">
                      <span className="font-display text-2xl font-bold text-white font-mono tabular-nums">
                        {formatMinutesLabel(effectiveScreenTimeUsed)}
                      </span>
                      <span className="text-xs text-slate-400 font-mono tabular-nums">
                        / {formatMinutesLabel(effectiveScreenTimeLimit)}
                      </span>
                    </div>
                  </div>

                  {/* SVG Ring Gauge */}
                  <svg className="w-12 h-12 -rotate-90 shrink-0" viewBox="0 0 44 44" aria-hidden="true">
                    <circle cx="22" cy="22" r={ringRadius} fill="none" stroke="#1e293b" strokeWidth="4" />
                    <circle
                      cx="22"
                      cy="22"
                      r={ringRadius}
                      fill="none"
                      stroke={usagePercent > 85 ? '#f59e0b' : '#6366f1'}
                      strokeWidth="4"
                      strokeLinecap="round"
                      strokeDasharray={ringCircumference}
                      strokeDashoffset={ringOffset}
                    />
                  </svg>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs">
                  <span className="text-slate-400 font-mono tabular-nums">{usagePercent}% of daily quota</span>
                  <span className="font-semibold text-indigo-400 group-hover:text-indigo-300 flex items-center gap-1">
                    <span>Limits</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* KPI 2: Web & App Protection Posture */}
              <button
                type="button"
                onClick={() => setActiveTab('content')}
                className="group text-left bg-slate-900/75 hover:bg-slate-900 border border-slate-800/80 hover:border-emerald-500/40 p-5 rounded-2xl flex flex-col justify-between transition cursor-pointer"
              >
                <div>
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span>Protection Posture</span>
                  </span>
                  <div className="mt-2 font-display text-2xl font-bold text-white capitalize">
                    {selectedKid.contentFilters.strictnessLevel} Shield
                  </div>
                  <p className="text-xs text-emerald-400 mt-1 font-mono tabular-nums">
                    {blockedCount}/{totalFilterCats} web filters · {blockedAppsCount} apps blocked
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs">
                  <span className="text-slate-400">SafeSearch enforced</span>
                  <span className="font-semibold text-emerald-400 group-hover:text-emerald-300 flex items-center gap-1">
                    <span>Manage</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* KPI 3: Live Location & Telemetry */}
              <button
                type="button"
                onClick={() => setActiveTab('location')}
                className="group text-left bg-slate-900/75 hover:bg-slate-900 border border-slate-800/80 hover:border-blue-500/40 p-5 rounded-2xl flex flex-col justify-between transition cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="text-xs font-medium text-slate-400 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span>Current Position</span>
                  </span>
                  <p className="mt-2 font-display text-base font-bold text-white truncate">
                    {selectedKid.currentLocation.address}
                  </p>
                  <p className="text-xs text-slate-400 font-mono tabular-nums mt-1">
                    {selectedKid.currentLocation.lat.toFixed(4)}°N, {Math.abs(selectedKid.currentLocation.lng).toFixed(4)}°W
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800/70 flex items-center justify-between text-xs">
                  <span className="text-slate-400 tabular-nums">Updated {selectedKid.currentLocation.lastUpdated}</span>
                  <span className="font-semibold text-blue-400 group-hover:text-blue-300 flex items-center gap-1">
                    <span>Radar</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </span>
                </div>
              </button>

              {/* KPI 4: AI Safety Digest & Review Queue */}
              <div className="bg-slate-900/75 border border-indigo-500/30 p-5 rounded-2xl flex flex-col justify-between">
                <div>
                  <span className="text-xs font-medium text-indigo-300 flex items-center gap-1.5">
                    <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                    <span>AI Safety Briefing</span>
                    {!fullProUnlocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                  </span>
                  <div className="mt-2 flex items-baseline gap-2">
                    <span className="font-display text-2xl font-bold text-white font-mono tabular-nums">
                      {totalPendingCount}
                    </span>
                    <span className="text-xs text-slate-400">
                      pending requests · {kidAlerts.filter((a) => !a.read).length} unread alerts
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    fullProUnlocked ? onOpenAiDigest() : onOpenUpgradeModal('AI Safety Digest (Ad-Free Pro)')
                  }
                  className={`mt-4 w-full font-semibold py-2 px-3.5 rounded-xl text-xs flex items-center justify-center gap-1.5 transition cursor-pointer ${
                    fullProUnlocked
                      ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      : 'bg-slate-950 hover:bg-slate-800 text-amber-300 border border-amber-500/40'
                  }`}
                >
                  {!fullProUnlocked && <Lock className="w-3.5 h-3.5 shrink-0" />}
                  <span>{fullProUnlocked ? 'Open AI Daily Digest' : 'Unlock with Pro ($60/yr)'}</span>
                </button>
              </div>
            </div>

            {/* Row 2: 12-Column Asymmetric Command Grid */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
              {/* Left 7 Cols: Dominant Map Anchor */}
              <div className="xl:col-span-7">
                <LockedFeatureOverlay
                  isLocked={!hasPremiumAccess}
                  status={subscriptionStatus}
                  featureName="Real-Time GPS Location Tracking & Geofences"
                  description="Track your child's live route, receive arrival alerts, and manage Safe Geofence zones with Premium."
                  onUnlockClick={onOpenUpgradeModal}
                  minHeightClass="min-h-[340px]"
                >
                  <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 sm:p-5 space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <MapPin className="w-4 h-4 text-indigo-400 shrink-0" />
                        <h3 className="font-display font-bold text-sm sm:text-base text-white">
                          Live Location Radar &amp; Geofences
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActiveTab('location')}
                        className="text-xs text-indigo-400 hover:text-indigo-300 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <span>Full Map &amp; Playback</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <InteractiveMap
                      kids={kids}
                      geofences={geofences}
                      selectedKidId={selectedKidId}
                      onSelectKid={onSelectKid}
                      locationHistory={locationHistory}
                      recordedWaypoints={routeMovementRecords}
                      isSimulating={isSimulating}
                      onToggleSimulation={onToggleSimulation}
                      onAddGeofenceClick={onAddGeofenceClick}
                      onEditGeofence={onEditGeofenceClick}
                      onPickGeofenceLocation={onPickGeofenceLocation}
                      isPickingGeofence={isPickingGeofence}
                      onTogglePickGeofence={onTogglePickGeofence}
                      onUseRealLocation={onUseRealLocation}
                      usingRealLocation={usingRealLocation}
                    />
                  </div>
                </LockedFeatureOverlay>
              </div>

              {/* Right 5 Cols: Action Queue, Safety Events & Stealth Controls */}
              <div className="xl:col-span-5 space-y-5">
                {/* 1. Pending Approvals Queue */}
                <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <Bell className="w-4 h-4 text-amber-400 shrink-0" />
                      <span>Pending Approvals</span>
                    </h3>
                    <span className="text-xs font-mono tabular-nums text-slate-400">
                      {totalPendingCount} waiting
                    </span>
                  </div>

                  {totalPendingCount === 0 ? (
                    <div className="py-5 text-center text-xs text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800/70">
                      All caught up — no pending approval requests.
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      {pendingRequests.map((req) => (
                        <div
                          key={req.id}
                          className="bg-slate-950/75 p-3.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-white">{req.kidName}</span>
                              <span className="text-indigo-400 font-mono tabular-nums">+{req.requestMinutes}m</span>
                              <span className="text-slate-500">· {req.timestamp}</span>
                            </div>
                            <p className="text-xs text-slate-300 mt-0.5 truncate">&ldquo;{req.reason}&rdquo;</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onApproveScreenTimeRequest(req.id, req.requestMinutes)}
                              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition"
                              title="Approve extra time"
                              aria-label="Approve extra time"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeclineScreenTimeRequest(req.id)}
                              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer transition"
                              title="Decline request"
                              aria-label="Decline request"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}

                      {pendingSiteRequests.map((req) => (
                        <div
                          key={req.id}
                          className="bg-slate-950/75 p-3.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs">
                              <span className="font-bold text-white">{req.kidName}</span>
                              <span className="text-indigo-400">Site Unblock</span>
                              <span className="text-slate-500">· {req.timestamp}</span>
                            </div>
                            <p className="text-xs text-blue-400 mt-0.5 font-mono truncate">{req.url}</p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => onApproveSiteRequest(req.id)}
                              className="p-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white cursor-pointer transition"
                              title="Allow site"
                              aria-label="Allow site"
                            >
                              <Check className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeclineSiteRequest(req.id)}
                              className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-white cursor-pointer transition"
                              title="Keep blocked"
                              aria-label="Keep blocked"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* 2. Recent Safety Feed */}
                <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
                      <span>Recent Safety Events</span>
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveTab('insights')}
                      className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                    >
                      View All →
                    </button>
                  </div>

                  <div className="divide-y divide-slate-800/70">
                    {kidAlerts.slice(0, 3).map((alt) => (
                      <div key={alt.id} className="py-2.5 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-white truncate">{alt.title}</p>
                          <p className="text-xs text-slate-400 line-clamp-1 mt-0.5">{alt.description}</p>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                          {alt.timestamp}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* 3. Persistent Monitoring Notice (Google Play Compliant) */}
                <LockedFeatureOverlay
                  isLocked={!hasPremiumAccess}
                  status={subscriptionStatus}
                  featureName="Companion Protection Notice & Controls"
                  description="Upgrade to Premium to customize persistent family protection labels on child devices."
                  onUnlockClick={onOpenUpgradeModal}
                  minHeightClass="min-h-[150px]"
                >
                  <div className="bg-slate-900/75 border border-slate-800/80 p-5 rounded-2xl space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                        <h4 className="font-display font-bold text-sm text-white">Persistent Protection Notice</h4>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onToggleStealthMode &&
                          onToggleStealthMode(selectedKid.id, !(selectedKid.isStealthModeEnabled ?? true))
                        }
                        className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border flex items-center gap-1.5 transition cursor-pointer ${
                          (selectedKid.isStealthModeEnabled ?? true)
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        <span>{(selectedKid.isStealthModeEnabled ?? true) ? 'Compact Banner' : 'Expanded'}</span>
                      </button>
                    </div>

                    <p className="text-xs text-slate-400">
                      Visible notification label shown to {selectedKid.name} (Play Store policy keeps kidsGuardianPro clearly identified):
                    </p>

                    <div className="grid grid-cols-3 gap-2">
                      {(['kidsGuardianPro Guard', 'Family Safety Service', 'Child Guardian Monitor'] as const).map((persona) => {
                        const normalizedCurrent =
                          selectedKid.stealthAppName === 'Family Safety Service' || selectedKid.stealthAppName === 'Battery Optimizer'
                            ? 'Family Safety Service'
                            : selectedKid.stealthAppName === 'Child Guardian Monitor' || selectedKid.stealthAppName === 'System Settings'
                            ? 'Child Guardian Monitor'
                            : 'kidsGuardianPro Guard';
                        const isSelected = normalizedCurrent === persona;
                        return (
                          <button
                            key={persona}
                            type="button"
                            onClick={() => onToggleStealthMode && onToggleStealthMode(selectedKid.id, true, persona)}
                            className={`p-2.5 rounded-xl text-center border transition cursor-pointer ${
                              isSelected
                                ? 'bg-emerald-600/20 border-emerald-500 text-white'
                                : 'bg-slate-950/75 border-slate-800/80 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            <ShieldCheck
                              className={`w-3.5 h-3.5 mx-auto mb-1 ${isSelected ? 'text-emerald-400' : 'text-slate-500'}`}
                            />
                            <span className="text-[11px] font-semibold block leading-tight">{persona}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </LockedFeatureOverlay>
              </div>
            </div>

            {/* Row 2B: Multi-Channel Safety Coverage (Social Shield, Audio & Calls, Camera) */}
            <OverviewCoverageShowcase
              selectedKid={selectedKid}
              kids={kids}
              socialAccounts={socialAccounts}
              socialActivities={socialActivities}
              socialChatThreads={socialChatThreads}
              callLogs={callLogs}
              smsMessages={smsMessages}
              audioSessions={audioSessions}
              cameraSnapshots={cameraSnapshots}
              videoRecordings={videoRecordings}
              hasPremiumAccess={hasPremiumAccess}
              fullProUnlocked={fullProUnlocked}
              isAdSupportedMode={isAdSupportedMode}
              onOpenSocialTab={() => setActiveTab('social_media')}
              onOpenCommsTab={() => setActiveTab('surround_comms')}
              onOpenLiveCamera={onOpenLiveCamera}
              onUpdateSocialAccountStatus={onUpdateSocialAccountStatus}
              onPauseAllSocial={onPauseAllSocial}
              onTakeSocialParentAction={onTakeSocialParentAction}
              onStartSurroundAudio={onStartSurroundAudio}
              onOpenUpgradeModal={onOpenUpgradeModal}
            />

            {/* Row 3: Screen Time Category Breakdown & Quick App Policy Table */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Screen Time Category Distribution */}
              <div className="lg:col-span-6 bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Sliders className="w-4 h-4 text-indigo-400 shrink-0" />
                    <h3 className="font-display font-bold text-sm text-white">
                      Category Screen Allocation
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('screentime')}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    Adjust Limits →
                  </button>
                </div>

                <div className="space-y-3">
                  {selectedKid.screenTime.categories.map((cat) => {
                    const pct = Math.min(
                      100,
                      Math.round((cat.usedMinutes / Math.max(1, cat.limitMinutes)) * 100)
                    );
                    return (
                      <div key={cat.category} className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-medium text-slate-200">{cat.category}</span>
                          <span className="font-mono tabular-nums text-slate-400">
                            <strong className="text-white">{cat.usedMinutes}m</strong> / {cat.limitMinutes}m ({pct}%)
                          </span>
                        </div>
                        <div className="w-full h-2 bg-slate-950 rounded-full overflow-hidden border border-slate-800/60">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: cat.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Application Access Controls */}
              <div className="lg:col-span-6 bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Shield className="w-4 h-4 text-emerald-400 shrink-0" />
                    <h3 className="font-display font-bold text-sm text-white">
                      Installed App Posture
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab('content')}
                    className="text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                  >
                    All {selectedKid.installedApps.length} Apps →
                  </button>
                </div>

                <div className="divide-y divide-slate-800/70">
                  {selectedKid.installedApps.slice(0, 5).map((app) => (
                    <div key={app.id} className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-semibold text-white block truncate">{app.name}</span>
                        <span className="text-[11px] text-slate-400 capitalize font-mono tabular-nums">
                          {app.category} · {app.usedMinutesToday}m today
                        </span>
                      </div>

                      <select
                        value={app.status}
                        aria-label={`Status for ${app.name}`}
                        onChange={(e) => {
                          if (!hasPremiumAccess) {
                            onOpenUpgradeModal('Application Access Rules');
                            return;
                          }
                          onToggleAppStatus(selectedKid.id, app.id, e.target.value as any);
                        }}
                        className="bg-slate-950 border border-slate-700/80 text-xs text-slate-100 px-2.5 py-1.5 rounded-lg outline-none focus:border-indigo-500 cursor-pointer shrink-0"
                      >
                        <option value="allowed">Allowed</option>
                        <option value="time_limited">Time Limited</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: SCREEN TIME & SCHEDULES */}
        {activeTab === 'screentime' && (
          <LockedFeatureOverlay
            isLocked={!hasPremiumAccess}
            status={subscriptionStatus}
            featureName="Advanced Screen Time & Custom Schedules"
            description="Configure weekday/weekend caps, instant focus locks, custom 24-hour downtime windows, and per-app quotas."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[360px]"
          >
            <AdvancedScreenTimePanel
              selectedKid={selectedKid}
              onUpdateCategoryLimit={onUpdateCategoryLimit}
              onUpdateScreenTimePolicy={onUpdateScreenTimePolicy}
              onApplyPreset={onApplyScreenTimePreset}
              onUpsertSchedule={onUpsertSchedule}
              onDeleteSchedule={onDeleteSchedule}
              onToggleScheduleActive={onToggleScheduleActive}
              onUpdateAppRule={onUpdateAppRule}
              onOpenAiCoach={onOpenAiCoach}
            />
          </LockedFeatureOverlay>
        )}

        {/* TAB 3: CONTENT FILTERS & APP BLOCKER */}
        {activeTab === 'content' && (
          <LockedFeatureOverlay
            isLocked={!hasPremiumAccess}
            status={subscriptionStatus}
            featureName="Web Content Filtering & App Blocker"
            description="Block adult or unsafe web categories, manage installed app permissions, and run AI URL safety scans."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[360px]"
          >
            <div className="space-y-5">
              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    Web Content Filtering &amp; App Controls
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Enforce SafeSearch categories, custom blocklists, and per-app access rules
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenAiScanner}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>AI URL Safety Inspector</span>
                </button>
              </div>

              {/* Web Category Blockers */}
              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200">Enforced Web Filter Categories</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {selectedKid.contentFilters.blockedCategories.map((cat) => (
                    <div
                      key={cat.id}
                      className="bg-slate-950/75 p-3.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-3"
                    >
                      <div>
                        <h5 className="font-bold text-xs text-white">{cat.name}</h5>
                        <p className="text-xs text-slate-400 mt-0.5">{cat.description}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => onToggleContentFilter(selectedKid.id, cat.id)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-semibold border transition cursor-pointer shrink-0 ${
                          cat.isBlocked
                            ? 'bg-rose-500/15 text-rose-300 border-rose-500/40'
                            : 'bg-slate-800 text-slate-300 border-slate-700'
                        }`}
                      >
                        {cat.isBlocked ? 'Blocked' : 'Allowed'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Installed Apps Permissive Grid */}
              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200">
                  Application Access Matrix ({selectedKid.name})
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                  {selectedKid.installedApps.map((app) => (
                    <div
                      key={app.id}
                      className="bg-slate-950/75 p-3.5 rounded-xl border border-slate-800/80 flex items-center justify-between gap-2"
                    >
                      <div className="min-w-0">
                        <h5 className="font-bold text-xs text-white truncate">{app.name}</h5>
                        <span className="text-[11px] text-slate-400 capitalize">{app.category}</span>
                      </div>

                      <select
                        value={app.status}
                        onChange={(e) => onToggleAppStatus(selectedKid.id, app.id, e.target.value as any)}
                        className="bg-slate-900 border border-slate-700/80 text-xs text-white px-2.5 py-1.5 rounded-lg outline-none focus:border-indigo-500 cursor-pointer"
                      >
                        <option value="allowed">Allowed</option>
                        <option value="time_limited">Time Limited</option>
                        <option value="blocked">Blocked</option>
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Custom Blocked Websites Editor */}
              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200">Custom Blocked Domains</h4>
                <form onSubmit={handleAddDomain} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="e.g. gambling-site.com, custom-domain.org"
                    value={customDomainInput}
                    onChange={(e) => setCustomDomainInput(e.target.value)}
                    className="flex-1 min-w-0 bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    Block Domain
                  </button>
                </form>

                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedKid.contentFilters.customBlockedWebsites.map((dom, i) => (
                    <span
                      key={i}
                      className="bg-rose-500/10 text-rose-300 border border-rose-500/30 text-xs px-2.5 py-1 rounded-lg flex items-center gap-1.5"
                    >
                      <span className="font-mono">{dom}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveCustomBlockedWebsite(selectedKid.id, dom)}
                        className="hover:text-white cursor-pointer"
                        aria-label={`Remove ${dom}`}
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </LockedFeatureOverlay>
        )}

        {/* TAB 4: LOCATION & GEOFENCES */}
        {activeTab === 'location' && (
          <LockedFeatureOverlay
            isLocked={!hasPremiumAccess}
            status={subscriptionStatus}
            featureName="Real-Time GPS Tracking & Safe Geofences"
            description="Monitor live GPS movement, manage Safe Geofence zones, and inspect full route history playback."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[380px]"
          >
            <div className="space-y-5">
              <div className="bg-slate-900/75 p-5 rounded-2xl border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    Live Location Radar &amp; Safe Zones
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Active geofence perimeter rules and live coordinate telemetry
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onAddGeofenceClick}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Create Geofence Zone</span>
                </button>
              </div>

              <InteractiveMap
                kids={kids}
                geofences={geofences}
                selectedKidId={selectedKidId}
                onSelectKid={onSelectKid}
                locationHistory={locationHistory}
                recordedWaypoints={routeMovementRecords}
                activeWaypoint={selectedWaypoint}
                onSelectWaypoint={setSelectedWaypoint}
                autoRecordGps={autoRecordGps}
                onToggleAutoRecordGps={onToggleAutoRecordGps}
                onCaptureAllDevicesGps={onCaptureAllDevicesGps}
                isSimulating={isSimulating}
                onToggleSimulation={onToggleSimulation}
                onAddGeofenceClick={onAddGeofenceClick}
                onEditGeofence={onEditGeofenceClick}
                onPickGeofenceLocation={onPickGeofenceLocation}
                isPickingGeofence={isPickingGeofence}
                onTogglePickGeofence={onTogglePickGeofence}
                focusTarget={radarFocusTarget}
                onUseRealLocation={onUseRealLocation}
                usingRealLocation={usingRealLocation}
              />

              {/* Live Geofence Perimeters & Geodesic Containment Matrix */}
              <div className="bg-slate-900/75 p-5 rounded-2xl border border-slate-800/80 space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Geofence Perimeters &amp; Live Containment ({selectedKid.name.split(' ')[0]})</span>
                    </h4>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Real-time Haversine edge distances with anti-jitter hysteresis buffering
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {onTogglePickGeofence && (
                      <button
                        type="button"
                        onClick={() => onTogglePickGeofence(!isPickingGeofence)}
                        className="px-3 py-1.5 rounded-xl bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border border-cyan-500/35 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Crosshair className="w-3.5 h-3.5" />
                        <span>Drop Zone on Map</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={onAddGeofenceClick}
                      className="px-3 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>New Zone</span>
                    </button>
                  </div>
                </div>

                {geofences.length === 0 ? (
                  <div className="py-6 text-center text-xs text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800/70">
                    No geofence zones configured yet. Click &quot;Drop Zone on Map&quot; or &quot;New Zone&quot; to add one.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                    {getKidGeofenceStatuses(selectedKid, geofences).map((item) => {
                      const gf = item.geofence;
                      const hysteresisM = getEffectiveHysteresis(gf);
                      return (
                        <div
                          key={gf.id}
                          className={`p-3.5 rounded-xl border transition space-y-2.5 ${
                            !item.isActive
                              ? 'bg-slate-950/50 border-slate-800/60 opacity-75'
                              : item.isInside
                              ? 'bg-emerald-950/20 border-emerald-500/40'
                              : item.inHysteresisBand
                              ? 'bg-amber-950/20 border-amber-500/40'
                              : 'bg-slate-950/80 border-slate-800'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h5 className="font-bold text-xs text-white truncate">{gf.name}</h5>
                                <span className="text-[10px] uppercase font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-300">
                                  {gf.type}
                                </span>
                              </div>
                              <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                                {gf.lat.toFixed(4)}°, {gf.lng.toFixed(4)}° · R={gf.radiusMeters}m (±{hysteresisM}m)
                              </p>
                            </div>

                            <span
                              className={`text-[10px] font-bold px-2 py-0.5 rounded-md shrink-0 ${
                                !item.isActive
                                  ? 'bg-slate-800 text-slate-400'
                                  : item.isInside
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/35'
                                  : item.inHysteresisBand
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35'
                                  : 'bg-slate-800 text-slate-300'
                              }`}
                            >
                              {!item.isActive
                                ? 'PAUSED'
                                : item.isInside
                                ? 'INSIDE'
                                : item.inHysteresisBand
                                ? 'BUFFER EDGE'
                                : 'OUTSIDE'}
                            </span>
                          </div>

                          <div className="flex items-center justify-between text-[11px] font-mono tabular-nums bg-slate-900/70 px-2.5 py-1.5 rounded-lg border border-slate-800/80">
                            <span className="text-slate-400">
                              Center: {formatDistanceMeters(item.distanceToCenterMeters)}
                            </span>
                            <span
                              className={
                                item.isInside
                                  ? 'text-emerald-300 font-semibold'
                                  : item.inHysteresisBand
                                  ? 'text-amber-300 font-semibold'
                                  : 'text-slate-300'
                              }
                            >
                              {item.isInside
                                ? `${formatDistanceMeters(Math.abs(item.signedEdgeMeters))} inside edge`
                                : `${formatDistanceMeters(item.signedEdgeMeters)} outside`}
                            </span>
                          </div>

                          <div className="flex items-center justify-between gap-2 pt-1">
                            <div className="flex items-center gap-1 min-w-0">
                              {kids
                                .filter((k) => gf.assignedKidIds.includes(k.id))
                                .map((k) => (
                                  <img
                                    key={k.id}
                                    src={k.avatar}
                                    alt={k.name}
                                    title={k.name}
                                    referrerPolicy="no-referrer"
                                    className="w-5 h-5 rounded-full object-cover ring-1 ring-slate-700"
                                  />
                                ))}
                              <span className="text-[10px] text-slate-400 ml-1 truncate">
                                {gf.notifyOnArrival && gf.notifyOnDeparture
                                  ? 'Arrive + Exit alerts'
                                  : gf.notifyOnArrival
                                  ? 'Arrival alert'
                                  : gf.notifyOnDeparture
                                  ? 'Exit alert'
                                  : 'Silent'}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  setRadarFocusTarget({ lat: gf.lat, lng: gf.lng, zoom: 16, ts: Date.now() })
                                }
                                className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 cursor-pointer"
                                title="Center Radar on this zone"
                              >
                                <Crosshair className="w-3.5 h-3.5" />
                              </button>
                              {onToggleGeofenceActive && (
                                <button
                                  type="button"
                                  onClick={() => onToggleGeofenceActive(gf.id)}
                                  className={`p-1.5 rounded-lg border cursor-pointer ${
                                    item.isActive
                                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                                      : 'bg-slate-900 text-slate-400 border-slate-800'
                                  }`}
                                  title={item.isActive ? 'Pause geofence alerts' : 'Resume geofence alerts'}
                                >
                                  <Power className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onEditGeofenceClick && (
                                <button
                                  type="button"
                                  onClick={() => onEditGeofenceClick(gf)}
                                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-indigo-300 border border-slate-800 cursor-pointer"
                                  title="Edit geofence"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteGeofence && (
                                <button
                                  type="button"
                                  onClick={() => onDeleteGeofence(gf.id)}
                                  className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/70 text-rose-400 border border-slate-800 cursor-pointer"
                                  title="Delete geofence"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {onToggleKidOnline && onUpdateOfflineTracking && onRunOfflinePing && (
                <DeviceTrackerPanel
                  kid={selectedKid}
                  onToggleKidOnline={onToggleKidOnline}
                  onToggleStealthMode={onToggleStealthMode}
                  onUpdateOfflineTracking={onUpdateOfflineTracking}
                  onRunOfflinePing={onRunOfflinePing}
                />
              )}

              <RouteHistoryPanel
                records={routeMovementRecords}
                kids={kids}
                selectedKidId={selectedKidId}
                onSelectKid={onSelectKid}
                selectedRecordId={selectedWaypoint?.id || null}
                onSelectRecord={setSelectedWaypoint}
                autoRecordGps={autoRecordGps}
                onToggleAutoRecordGps={onToggleAutoRecordGps}
                onCaptureAllDevicesGps={onCaptureAllDevicesGps}
                onClearHistory={onClearGpsHistory}
                isSimulating={isSimulating}
                onToggleSimulation={onToggleSimulation}
              />

              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200">
                  Today&apos;s Movement Timeline for {selectedKid.name}
                </h4>
                <div className="space-y-3 relative before:absolute before:left-3.5 before:top-2 before:bottom-2 before:w-px before:bg-slate-800">
                  {locationHistory.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 relative z-10 pl-1">
                      <div className="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-[10px] font-bold font-mono tabular-nums shrink-0">
                        {idx + 1}
                      </div>
                      <div className="bg-slate-950/75 p-3 rounded-xl border border-slate-800/80 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <h5 className="font-bold text-xs text-white">{item.locationName}</h5>
                          <span className="text-[11px] text-slate-400 font-mono tabular-nums">{item.time}</span>
                        </div>
                        <p className="text-xs text-indigo-400 mt-0.5 font-medium">{item.activity}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </LockedFeatureOverlay>
        )}

        {/* TAB 5: SURROUND SOUND & COMMS */}
        {activeTab === 'surround_comms' && (
          !hasPremiumAccess ? (
            <div className="bg-slate-900/80 border border-amber-500/35 rounded-2xl p-6 sm:p-8 flex flex-col items-center justify-center text-center gap-4 min-h-[340px]">
              <div className="w-12 h-12 rounded-2xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center">
                <Tv className="w-6 h-6" />
              </div>
              <div className="max-w-md space-y-1.5">
                <h3 className="font-display text-lg font-bold text-white">
                  Unlock Surrounding Sound &amp; Audio Recorder with Ads
                </h3>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  Watch a quick 5-second family sponsor spot to provoke live ambient microphone listening and audio recording for 24 hours, or upgrade for an ad-free console.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {onProvokeSurroundSoundWithAd && (
                  <button
                    type="button"
                    onClick={onProvokeSurroundSoundWithAd}
                    className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-bold flex items-center gap-2 transition cursor-pointer"
                  >
                    <Tv className="w-4 h-4 shrink-0" />
                    <span>Watch 5s Sponsor Ad to Unlock</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onOpenUpgradeModal('Ad-Free Surround Sound')}
                  className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition cursor-pointer"
                >
                  Upgrade Ad-Free
                </button>
              </div>
            </div>
          ) : (
            <SurroundSoundAndCommsPanel
              callLogs={callLogs}
              smsMessages={smsMessages}
              audioSessions={audioSessions}
              kids={kids}
              selectedKidId={selectedKidId}
              onSelectKid={onSelectKid}
              onSimulateCall={onSimulateCall}
              onSimulateSms={onSimulateSms}
              onStartSurroundAudio={onStartSurroundAudio}
              onSaveAudioRecording={onSaveAudioRecording}
              onDeleteAudioRecording={onDeleteAudioRecording}
              isAdSupportedMode={isAdSupportedMode}
              onUpgradeAdFree={() => onOpenUpgradeModal('Ad-Free Surround Sound')}
            />
          )
        )}

        {/* TAB 6: AI SAFETY & ALERTS */}
        {activeTab === 'insights' && (
          <LockedFeatureOverlay
            isLocked={!fullProUnlocked}
            status={subscriptionStatus}
            featureName="Detailed Activity Reports & AI Safety Alerts"
            description="Included in Monthly Pro ($7.99/mo) & Annual Family Pro ($60/yr). Not included in the Free (With Ads) tier."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[360px]"
          >
            <div className="space-y-5">
              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h3 className="font-display font-bold text-base text-white">
                    AI Cyber Safety &amp; Alert Center
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Flagged keyword analyzer and real-time family safety event log
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onOpenAiDigest}
                  className="bg-indigo-600 hover:bg-indigo-500 text-white px-4 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
                >
                  <Sparkles className="w-4 h-4 text-amber-300 shrink-0" />
                  <span>Generate AI Daily Report</span>
                </button>
              </div>

              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200 flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-amber-400" />
                  <span>AI Message &amp; Search Danger Inspector</span>
                </h4>
                <form onSubmit={handleScanFlaggedText} className="flex flex-col sm:flex-row gap-2">
                  <input
                    type="text"
                    placeholder="Paste suspicious text message or search term (e.g. 'meet me at secret location')"
                    value={flaggedTextInput}
                    onChange={(e) => setFlaggedTextInput(e.target.value)}
                    className="flex-1 min-w-0 bg-slate-950 border border-slate-700/80 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-indigo-500"
                  />
                  <button
                    type="submit"
                    disabled={flaggedScanLoading}
                    className="bg-amber-600 hover:bg-amber-500 disabled:opacity-50 text-white px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap cursor-pointer"
                  >
                    {flaggedScanLoading ? 'Scanning...' : 'Scan Text'}
                  </button>
                </form>

                {flaggedScanResult && (
                  <div className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80 text-xs space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-bold text-white">Category: {flaggedScanResult.riskCategory}</span>
                      <span
                        className={`text-xs font-bold uppercase ${
                          flaggedScanResult.isRiskFlagged ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {flaggedScanResult.severity}
                      </span>
                    </div>
                    <p className="text-slate-300">{flaggedScanResult.explanation}</p>
                    <div className="text-amber-300 font-semibold">Recommended: {flaggedScanResult.actionRecommended}</div>
                  </div>
                )}
              </div>

              <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-3">
                <h4 className="font-display font-bold text-sm text-slate-200">Recent Safety Alerts Log</h4>
                <div className="divide-y divide-slate-800/70">
                  {alerts.map((alt) => (
                    <div key={alt.id} className="py-3 first:pt-0 last:pb-0 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`p-2 rounded-xl shrink-0 ${
                            alt.severity === 'critical'
                              ? 'bg-rose-500/15 text-rose-400'
                              : alt.severity === 'warning'
                              ? 'bg-amber-500/15 text-amber-400'
                              : 'bg-blue-500/15 text-blue-400'
                          }`}
                        >
                          <AlertTriangle className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <h5 className="font-bold text-xs text-white truncate">{alt.title}</h5>
                          <p className="text-xs text-slate-300">{alt.description}</p>
                        </div>
                      </div>
                      <span className="text-[11px] text-slate-500 font-mono tabular-nums shrink-0">
                        {alt.timestamp}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </LockedFeatureOverlay>
        )}

        {/* TAB 7: SOCIAL MEDIA MANAGEMENT */}
        {activeTab === 'social_media' && (
          <LockedFeatureOverlay
            isLocked={!fullProUnlocked}
            status={subscriptionStatus}
            featureName="Social Media Safety & DM Shield"
            description="Included in Monthly Pro ($7.99/mo) & Annual Family Pro ($60/yr). Not included in the Free (With Ads) tier."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[360px]"
          >
            <SocialMediaPanel
              selectedKid={selectedKid}
              accounts={socialAccounts}
              activities={socialActivities}
              chatThreads={socialChatThreads}
              keywordRules={socialKeywordRules}
              onUpdateAccountStatus={onUpdateSocialAccountStatus}
              onUpdateAccountLimit={onUpdateSocialAccountLimit}
              onToggleAccountShield={onToggleSocialAccountShield}
              onPauseAllSocial={onPauseAllSocial}
              onTakeParentAction={onTakeSocialParentAction}
              onAddSimulatedSocialActivity={onAddSimulatedSocialActivity}
              onAddSocialAccount={onAddSocialAccount}
              onUpdateChatThreadStatus={onUpdateChatThreadStatus}
              onAppendChatMessage={onAppendChatMessage}
              onAddKeywordRule={onAddKeywordRule}
              onRemoveKeywordRule={onRemoveKeywordRule}
            />
          </LockedFeatureOverlay>
        )}

        {/* TAB 8: FILE ACCESS & SIDELOAD VAULT */}
        {activeTab === 'files' && (
          <LockedFeatureOverlay
            isLocked={!fullProUnlocked}
            status={subscriptionStatus}
            featureName="File Access & Sideload Malware Vault"
            description="Included in Monthly Pro ($7.99/mo) & Annual Family Pro ($60/yr). Not included in the Free (With Ads) tier."
            onUnlockClick={onOpenUpgradeModal}
            minHeightClass="min-h-[360px]"
          >
            <FileAccessPanel
              selectedKid={selectedKid}
              files={files}
              onUpdateFileStatus={onUpdateFileStatus}
              onUpdateFilePermission={onUpdateFilePermission}
              onDeleteFile={onDeleteFile}
              onAddSimulatedFile={onAddSimulatedFile}
            />
          </LockedFeatureOverlay>
        )}

        {/* TAB 9: EMERGENCY, ANTI-THEFT & PERSONAL PROTECTION */}
        {activeTab === 'emergency_shield' &&
          emergencyState &&
          onDispatchEmergency &&
          onResolveDispatch &&
          onUpdateMedicalProfile &&
          onUpdateStolenState &&
          onTriggerStolenSiren &&
          onUpdateCrashConfig &&
          onUpdateDisasterState &&
          onToggleIdentityFreeze &&
          onRunIdentityScan &&
          onResolveIdentityItem &&
          onAddIdentityMonitor && (
            <EmergencyProtectionPanel
              selectedKid={selectedKid}
              state={emergencyState}
              onDispatchEmergency={onDispatchEmergency}
              onResolveDispatch={onResolveDispatch}
              onUpdateMedicalProfile={onUpdateMedicalProfile}
              onUpdateStolenState={onUpdateStolenState}
              onTriggerStolenSiren={onTriggerStolenSiren}
              onUpdateCrashConfig={onUpdateCrashConfig}
              onUpdateDisasterState={onUpdateDisasterState}
              onToggleIdentityFreeze={onToggleIdentityFreeze}
              onRunIdentityScan={onRunIdentityScan}
              onResolveIdentityItem={onResolveIdentityItem}
              onAddIdentityMonitor={onAddIdentityMonitor}
            />
          )}
      </div>
    </div>
  );
};
