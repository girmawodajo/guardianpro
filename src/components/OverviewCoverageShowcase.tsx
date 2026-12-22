import React, { useMemo, useState, useEffect } from 'react';
import {
  CallLog,
  CameraSnapshot,
  KidProfile,
  SmsMessage,
  SocialAccountConfig,
  SocialActivityItem,
  SocialChatThread,
  SurroundAudioSession,
  VideoRecording,
} from '../types';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  CheckCircle2,
  Lock,
  MessageSquare,
  Mic,
  Pause,
  Phone,
  PhoneIncoming,
  PhoneOff,
  PhoneOutgoing,
  Play,
  Radio,
  Share2,
  ShieldAlert,
  ShieldCheck,
  UserX,
  Video,
  Volume2,
} from 'lucide-react';

interface OverviewCoverageShowcaseProps {
  selectedKid: KidProfile;
  kids: KidProfile[];
  socialAccounts: SocialAccountConfig[];
  socialActivities: SocialActivityItem[];
  socialChatThreads: SocialChatThread[];
  callLogs: CallLog[];
  smsMessages: SmsMessage[];
  audioSessions: SurroundAudioSession[];
  cameraSnapshots: CameraSnapshot[];
  videoRecordings: VideoRecording[];
  hasPremiumAccess: boolean;
  fullProUnlocked: boolean;
  isAdSupportedMode: boolean;
  onOpenSocialTab: () => void;
  onOpenCommsTab: () => void;
  onOpenLiveCamera?: () => void;
  onUpdateSocialAccountStatus: (accountId: string, newStatus: SocialAccountConfig['status']) => void;
  onPauseAllSocial: (kidId: string) => void;
  onTakeSocialParentAction: (
    activityId: string,
    action: 'blocked_contact' | 'warned_kid' | 'removed_content' | 'dismissed'
  ) => void;
  onStartSurroundAudio: (kidId: string) => void;
  onOpenUpgradeModal: (featureName?: string) => void;
}

const formatAmbientContextLabel = (ctx: SurroundAudioSession['ambientContext']) => {
  switch (ctx) {
    case 'playground':
      return 'Outdoor Playground';
    case 'quiet_classroom':
      return 'Classroom / Study';
    case 'street_traffic':
      return 'Street Transit';
    case 'home_conversation':
      return 'Home Living Area';
    default:
      return 'Surrounding Room';
  }
};

const formatDurationShort = (seconds: number) => {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return m > 0 ? `${m}m ${s.toString().padStart(2, '0')}s` : `${s}s`;
};

export const OverviewCoverageShowcase: React.FC<OverviewCoverageShowcaseProps> = ({
  selectedKid,
  kids,
  socialAccounts,
  socialActivities,
  socialChatThreads,
  callLogs,
  smsMessages,
  audioSessions,
  cameraSnapshots,
  videoRecordings,
  hasPremiumAccess,
  fullProUnlocked,
  isAdSupportedMode,
  onOpenSocialTab,
  onOpenCommsTab,
  onOpenLiveCamera,
  onUpdateSocialAccountStatus,
  onPauseAllSocial,
  onTakeSocialParentAction,
  onStartSurroundAudio,
  onOpenUpgradeModal,
}) => {
  const [coverageScope, setCoverageScope] = useState<'selected' | 'family'>('selected');
  const [selectedSnapshotId, setSelectedSnapshotId] = useState<string | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isAudioPreviewPlaying, setIsAudioPreviewPlaying] = useState(false);
  const [audioTick, setAudioTick] = useState(0);
  const [liveCaptureFeedback, setLiveCaptureFeedback] = useState<string | null>(null);
  const [actionNotice, setActionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isAudioPreviewPlaying) return;
    const id = setInterval(() => {
      setAudioTick((t) => (t + 1) % 100);
    }, 280);
    return () => clearInterval(id);
  }, [isAudioPreviewPlaying]);

  const kidNameMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const k of kids) {
      map[k.id] = k.name.split(' ')[0];
    }
    return map;
  }, [kids]);

  // Scoped Social Shield metrics
  const scopedSocialAccounts = useMemo(
    () =>
      coverageScope === 'family'
        ? socialAccounts
        : socialAccounts.filter((a) => a.kidId === selectedKid.id),
    [coverageScope, socialAccounts, selectedKid.id]
  );

  const scopedSocialActivities = useMemo(
    () =>
      coverageScope === 'family'
        ? socialActivities
        : socialActivities.filter((a) => a.kidId === selectedKid.id),
    [coverageScope, socialActivities, selectedKid.id]
  );

  const scopedChatThreads = useMemo(
    () =>
      coverageScope === 'family'
        ? socialChatThreads
        : socialChatThreads.filter((t) => t.kidId === selectedKid.id),
    [coverageScope, socialChatThreads, selectedKid.id]
  );

  const flaggedSocialItems = useMemo(
    () =>
      scopedSocialActivities.filter(
        (a) => a.isFlagged && a.parentActionTaken !== 'dismissed'
      ),
    [scopedSocialActivities]
  );

  const primarySocialAlert = flaggedSocialItems[0] || scopedSocialActivities[0] || null;
  const activeSocialShieldCount = scopedSocialAccounts.filter(
    (a) => a.dmShieldEnabled && a.nsfwShieldEnabled
  ).length;
  const blockedOrRestrictedSocial = scopedSocialAccounts.filter(
    (a) => a.status === 'blocked' || a.status === 'restricted'
  ).length;

  // Scoped Audio, Calls & SMS metrics
  const scopedCalls = useMemo(
    () =>
      coverageScope === 'family'
        ? callLogs
        : callLogs.filter((c) => c.kidId === selectedKid.id),
    [coverageScope, callLogs, selectedKid.id]
  );

  const scopedSms = useMemo(
    () =>
      coverageScope === 'family'
        ? smsMessages
        : smsMessages.filter((s) => s.kidId === selectedKid.id),
    [coverageScope, smsMessages, selectedKid.id]
  );

  const scopedAudio = useMemo(
    () =>
      coverageScope === 'family'
        ? audioSessions
        : audioSessions.filter((a) => a.kidId === selectedKid.id),
    [coverageScope, audioSessions, selectedKid.id]
  );

  const latestAudio = scopedAudio[0] || audioSessions[0] || null;
  const flaggedCalls = scopedCalls.filter((c) => c.isFlagged || c.type === 'blocked');
  const flaggedSms = scopedSms.filter((m) => m.isFlagged);

  // Scoped Camera & Video Coverage metrics
  const scopedSnapshots = useMemo(() => {
    const list =
      coverageScope === 'family'
        ? cameraSnapshots
        : cameraSnapshots.filter((s) => s.kidId === selectedKid.id);
    return list.length > 0 ? list : cameraSnapshots;
  }, [coverageScope, cameraSnapshots, selectedKid.id]);

  const scopedVideos = useMemo(() => {
    const list =
      coverageScope === 'family'
        ? videoRecordings
        : videoRecordings.filter((v) => v.kidId === selectedKid.id);
    return list.length > 0 ? list : videoRecordings;
  }, [coverageScope, videoRecordings, selectedKid.id]);

  const activeSnapshot = useMemo(() => {
    if (selectedSnapshotId) {
      const match = scopedSnapshots.find((s) => s.id === selectedSnapshotId);
      if (match) return match;
    }
    return scopedSnapshots[0] || null;
  }, [scopedSnapshots, selectedSnapshotId]);

  const handleSocialAction = (
    activityId: string,
    action: 'blocked_contact' | 'warned_kid'
  ) => {
    if (!fullProUnlocked) {
      onOpenUpgradeModal('Social Media Shield Controls');
      return;
    }
    onTakeSocialParentAction(activityId, action);
    setActionNotice(
      action === 'blocked_contact'
        ? 'Sender blocked across child social apps'
        : 'Safety caution notification sent to device'
    );
    setTimeout(() => setActionNotice(null), 2600);
  };

  const handleTriggerLiveAudio = () => {
    if (!hasPremiumAccess || isAdSupportedMode) {
      onOpenCommsTab();
      return;
    }
    onStartSurroundAudio(selectedKid.id);
    setIsAudioPreviewPlaying(true);
    setLiveCaptureFeedback(`Captures live ambient audio from ${selectedKid.name.split(' ')[0]}'s mic`);
    setTimeout(() => setLiveCaptureFeedback(null), 3200);
  };

  const waveformBars = useMemo(() => {
    const base =
      latestAudio?.audioWaveform || [18, 34, 52, 70, 44, 82, 60, 38, 66, 48, 76, 54, 30, 42, 24];
    if (!isAudioPreviewPlaying) return base;
    return base.map((val, idx) => {
      const waveOffset = Math.round(Math.sin((audioTick + idx * 3) * 0.65) * 18);
      return Math.max(12, Math.min(98, val + waveOffset));
    });
  }, [latestAudio, isAudioPreviewPlaying, audioTick]);

  return (
    <section
      aria-label="Multi-channel live protection coverage"
      className="space-y-4"
    >
      {/* Coverage Showcase Header Bar */}
      <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-indigo-300 font-medium">
            <span>360° Device Protection Coverage</span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-slate-400">
              {coverageScope === 'selected' ? selectedKid.name : `All ${kids.length} Paired Devices`}
            </span>
          </div>
          <h3 className="font-display text-base sm:text-lg font-bold text-white tracking-tight">
            {isAdSupportedMode
              ? 'Social Media Shield and Surround Audio & Calls Coverage'
              : 'Social Media Shield, Surround Audio & Calls, and Remote Camera Coverage'}
          </h3>
          <p className="text-xs text-slate-400">
            {isAdSupportedMode
              ? 'Real-time social DM threat preview, live surrounding microphone capture, and call & SMS filtering alongside GPS Radar.'
              : 'Real-time social DM threat inspection, live surrounding microphone capture, call & SMS filtering, and remote dual-lens photo/video check-ins alongside GPS Radar.'}
          </p>
        </div>

        {/* Segmented Scope Filter */}
        <div className="flex items-center gap-1 p-1 bg-slate-950/90 border border-slate-800 rounded-xl shrink-0 self-start md:self-auto">
          <button
            type="button"
            onClick={() => {
              setCoverageScope('selected');
              setSelectedSnapshotId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              coverageScope === 'selected'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            {selectedKid.name.split(' ')[0]} Only
          </button>
          <button
            type="button"
            onClick={() => {
              setCoverageScope('family');
              setSelectedSnapshotId(null);
            }}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition whitespace-nowrap shrink-0 cursor-pointer ${
              coverageScope === 'family'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All Family ({kids.length})
          </button>
        </div>
      </div>

      {/* Protection Coverage Suite */}
      <div
        className={`grid grid-cols-1 ${
          isAdSupportedMode ? 'lg:grid-cols-2' : 'lg:grid-cols-3'
        } gap-5 items-stretch`}
      >
        {/* PILLAR 1: SOCIAL MEDIA SHIELD */}
        <article className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Title & Top Action */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-cyan-400 shrink-0" />
                  <h4 className="font-display font-bold text-sm sm:text-base text-white">
                    Social Media Shield
                  </h4>
                  {!fullProUnlocked && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  DM phishing guard · Cyberbullying &amp; NSFW filter
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenSocialTab}
                className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Open Shield</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Clean Tabular Summary Strip */}
            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Apps Shielded</span>
                <span className="font-mono font-bold text-white tabular-nums text-sm">
                  {activeSocialShieldCount}/{scopedSocialAccounts.length}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Flagged Alerts</span>
                <span
                  className={`font-mono font-bold tabular-nums text-sm ${
                    flaggedSocialItems.length > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {flaggedSocialItems.length}
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Blocked / Cap</span>
                <span className="font-mono font-bold text-amber-300 tabular-nums text-sm">
                  {blockedOrRestrictedSocial} rules
                </span>
              </div>
            </div>

            {/* Monitored Social Apps Table */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>Monitored Platforms ({scopedChatThreads.length} chat threads audited)</span>
                <button
                  type="button"
                  onClick={() =>
                    fullProUnlocked
                      ? onPauseAllSocial(selectedKid.id)
                      : onOpenUpgradeModal('Pause All Social Platforms')
                  }
                  className="text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                >
                  Pause All
                </button>
              </div>

              <div className="divide-y divide-slate-800/70">
                {scopedSocialAccounts.length === 0 ? (
                  <div className="py-4 text-center text-xs text-slate-400">
                    No social accounts linked yet for {selectedKid.name.split(' ')[0]}.
                  </div>
                ) : (
                  scopedSocialAccounts.slice(0, 4).map((acc) => {
                    const pct = acc.dailyLimitMinutes > 0
                      ? Math.min(100, Math.round((acc.usedMinutesToday / acc.dailyLimitMinutes) * 100))
                      : 100;
                    const nextStatus: SocialAccountConfig['status'] =
                      acc.status === 'active'
                        ? 'restricted'
                        : acc.status === 'restricted'
                        ? 'blocked'
                        : 'active';

                    return (
                      <div key={acc.id} className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2.5">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-semibold text-white truncate">{acc.platformName}</span>
                            {coverageScope === 'family' && (
                              <span className="text-[11px] text-slate-500 shrink-0">
                                · {kidNameMap[acc.kidId]}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-2 mt-1">
                            <div className="flex-1 h-1.5 bg-slate-950 rounded-full overflow-hidden">
                              <div
                                className={`h-full rounded-full ${
                                  acc.status === 'blocked'
                                    ? 'bg-rose-500'
                                    : pct > 80
                                    ? 'bg-amber-400'
                                    : 'bg-cyan-400'
                                }`}
                                style={{ width: `${acc.status === 'blocked' ? 100 : pct}%` }}
                              />
                            </div>
                            <span className="text-[11px] font-mono tabular-nums text-slate-400 shrink-0">
                              {acc.dailyLimitMinutes === 0
                                ? 'Blocked'
                                : `${acc.usedMinutesToday}/${acc.dailyLimitMinutes}m`}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            fullProUnlocked
                              ? onUpdateSocialAccountStatus(acc.id, nextStatus)
                              : onOpenUpgradeModal('Social Platform Controls')
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-semibold border transition whitespace-nowrap shrink-0 cursor-pointer ${
                            acc.status === 'blocked'
                              ? 'bg-rose-500/15 text-rose-300 border-rose-500/35 hover:bg-rose-500/25'
                              : acc.status === 'restricted'
                              ? 'bg-amber-500/15 text-amber-300 border-amber-500/35 hover:bg-amber-500/25'
                              : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-emerald-500/25'
                          }`}
                          title="Click to cycle Active / Restricted / Blocked"
                        >
                          {acc.status === 'blocked'
                            ? 'Blocked'
                            : acc.status === 'restricted'
                            ? 'Restricted'
                            : 'Active'}
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Priority Intercepted Alert Box */}
            {primarySocialAlert && (
              <div className="pt-3 border-t border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span
                    className={`font-semibold flex items-center gap-1.5 ${
                      primarySocialAlert.isFlagged ? 'text-rose-300' : 'text-emerald-300'
                    }`}
                  >
                    {primarySocialAlert.isFlagged ? (
                      <ShieldAlert className="w-3.5 h-3.5 shrink-0" />
                    ) : (
                      <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                    )}
                    <span className="truncate">
                      {primarySocialAlert.isFlagged ? 'Threat Intercepted' : 'Recent Activity'} ·{' '}
                      {primarySocialAlert.platform}
                    </span>
                  </span>
                  <span className="text-[11px] font-mono tabular-nums text-slate-500 shrink-0">
                    {primarySocialAlert.timestamp}
                  </span>
                </div>

                <p className="text-xs text-slate-200 line-clamp-2">
                  <span className="font-semibold text-white">{primarySocialAlert.senderOrAuthor}:</span>{' '}
                  &ldquo;{primarySocialAlert.content}&rdquo;
                </p>

                {actionNotice ? (
                  <p className="text-[11px] font-medium text-emerald-400 flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{actionNotice}</span>
                  </p>
                ) : (
                  primarySocialAlert.isFlagged && (
                    <div className="flex items-center gap-2 pt-0.5">
                      <button
                        type="button"
                        onClick={() => handleSocialAction(primarySocialAlert.id, 'blocked_contact')}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-rose-600/20 hover:bg-rose-600/35 text-rose-200 border border-rose-500/40 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                      >
                        <UserX className="w-3 h-3 shrink-0" />
                        <span>Block Sender</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSocialAction(primarySocialAlert.id, 'warned_kid')}
                        className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-semibold flex items-center justify-center gap-1 transition cursor-pointer whitespace-nowrap"
                      >
                        <AlertTriangle className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>Warn Child</span>
                      </button>
                    </div>
                  )
                )}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSocialTab}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950/90 hover:bg-indigo-600 text-slate-100 hover:text-white border border-slate-800 hover:border-indigo-500 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span>
              {fullProUnlocked ? 'Inspect All Social Chats & Rules' : 'Explore Social Shield Protection'}
            </span>
          </button>
        </article>

        {/* PILLAR 2: SURROUND AUDIO, CALLS & SMS */}
        <article className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Title & Top Action */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-emerald-400 shrink-0" />
                  <h4 className="font-display font-bold text-sm sm:text-base text-white">
                    Audio, Calls &amp; SMS
                  </h4>
                  {(!hasPremiumAccess || isAdSupportedMode) && (
                    <span className="text-[11px] font-mono text-amber-300">· Ad / Pro</span>
                  )}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Surrounding sound monitor · Call &amp; SMS risk inspection
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenCommsTab}
                className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Audio Studio</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Clean Tabular Summary Strip */}
            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Audio Clips</span>
                <span className="font-mono font-bold text-white tabular-nums text-sm">
                  {scopedAudio.length} saved
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Call Logs</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums text-sm">
                  {scopedCalls.length} tracked
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Call / SMS Flags</span>
                <span
                  className={`font-mono font-bold tabular-nums text-sm ${
                    flaggedCalls.length + flaggedSms.length > 0 ? 'text-rose-400' : 'text-emerald-400'
                  }`}
                >
                  {flaggedCalls.length + flaggedSms.length} caught
                </span>
              </div>
            </div>

            {/* Live Ambient Surround Sound Waveform Widget */}
            {latestAudio && (
              <div className="bg-slate-950/85 border border-slate-800/80 rounded-xl p-3.5 space-y-2.5">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <Mic className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="font-semibold text-white truncate">
                      {formatAmbientContextLabel(latestAudio.ambientContext)}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-emerald-300 shrink-0">
                    {latestAudio.noiseLevelDb} dB · {formatDurationShort(latestAudio.durationSeconds)}
                  </span>
                </div>

                {/* Acoustic Waveform Bars */}
                <div
                  className="h-10 flex items-end justify-between gap-1 px-1"
                  aria-label="Surrounding microphone waveform"
                >
                  {waveformBars.slice(0, 16).map((bar, i) => (
                    <span
                      key={i}
                      className={`flex-1 rounded-sm transition-all duration-200 ${
                        isAudioPreviewPlaying ? 'bg-emerald-400' : 'bg-indigo-400/75'
                      }`}
                      style={{ height: `${Math.max(14, Math.min(100, bar))}%` }}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400 truncate">
                    Detected: {latestAudio.detectedKeywords.slice(0, 3).join(' · ')}
                  </span>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsAudioPreviewPlaying((p) => !p)}
                      className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-100 font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      {isAudioPreviewPlaying ? (
                        <Pause className="w-3 h-3 text-amber-300" />
                      ) : (
                        <Play className="w-3 h-3 text-emerald-400" />
                      )}
                      <span>{isAudioPreviewPlaying ? 'Pause' : 'Play'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleTriggerLiveAudio}
                      className="px-2 py-1 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 text-emerald-200 border border-emerald-500/40 font-semibold flex items-center gap-1 cursor-pointer"
                      title="Capture fresh live ambient sound from child microphone"
                    >
                      <Volume2 className="w-3 h-3" />
                      <span>Listen Live</span>
                    </button>
                  </div>
                </div>

                {liveCaptureFeedback && (
                  <p className="text-[11px] text-emerald-400 font-medium">{liveCaptureFeedback}</p>
                )}
              </div>
            )}

            {/* Recent Calls & Flagged SMS Feed */}
            <div className="divide-y divide-slate-800/70">
              {scopedCalls.slice(0, 2).map((call) => (
                <div key={call.id} className="py-2 first:pt-0 flex items-center justify-between gap-2.5 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {call.type === 'blocked' ? (
                      <PhoneOff className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    ) : call.type === 'incoming' ? (
                      <PhoneIncoming className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                    ) : (
                      <PhoneOutgoing className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">{call.contactName}</p>
                      <p className="text-[11px] font-mono tabular-nums text-slate-400 truncate">
                        {call.phoneNumber} · {call.timestamp}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold font-mono tabular-nums shrink-0 ${
                      call.type === 'blocked'
                        ? 'text-rose-400'
                        : call.isFlagged
                        ? 'text-amber-300'
                        : 'text-slate-400'
                    }`}
                  >
                    {call.type === 'blocked'
                      ? 'Blocked'
                      : call.isFlagged
                      ? 'Flagged'
                      : formatDurationShort(call.durationSeconds)}
                  </span>
                </div>
              ))}

              {(flaggedSms[0] || scopedSms[0]) && (
                <div className="pt-2 flex items-start justify-between gap-2.5 text-xs">
                  <div className="flex items-start gap-2 min-w-0">
                    <MessageSquare
                      className={`w-3.5 h-3.5 mt-0.5 shrink-0 ${
                        (flaggedSms[0] || scopedSms[0]).isFlagged ? 'text-rose-400' : 'text-indigo-400'
                      }`}
                    />
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        SMS · {(flaggedSms[0] || scopedSms[0]).contactName}
                      </p>
                      <p className="text-[11px] text-slate-300 line-clamp-1">
                        &ldquo;{(flaggedSms[0] || scopedSms[0]).messageText}&rdquo;
                      </p>
                    </div>
                  </div>
                  <span
                    className={`text-[11px] font-semibold shrink-0 ${
                      (flaggedSms[0] || scopedSms[0]).isFlagged ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {(flaggedSms[0] || scopedSms[0]).isFlagged ? 'Risk Caught' : 'Safe'}
                  </span>
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={onOpenCommsTab}
            className="w-full py-2.5 px-4 rounded-xl bg-slate-950/90 hover:bg-emerald-600 text-slate-100 hover:text-white border border-slate-800 hover:border-emerald-500 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
          >
            <Phone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            <span>Open Full Audio, Call &amp; SMS Monitor</span>
          </button>
        </article>

        {/* PILLAR 3: REMOTE CAMERA & VIDEO COVERAGE (Pro & Trial Only — Hidden in Free With Ads) */}
        {!isAdSupportedMode && (
        <article className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="space-y-4">
            {/* Title & Top Action */}
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Camera className="w-4 h-4 text-purple-400 shrink-0" />
                  <h4 className="font-display font-bold text-sm sm:text-base text-white">
                    Camera &amp; Video Coverage
                  </h4>
                  {!hasPremiumAccess && <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                </div>
                <p className="text-xs text-slate-400 mt-0.5">
                  Front &amp; rear lens feed · Instant photo &amp; HD clip vault
                </p>
              </div>
              {onOpenLiveCamera && (
                <button
                  type="button"
                  onClick={onOpenLiveCamera}
                  className="text-xs font-semibold text-purple-300 hover:text-purple-200 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>Live View</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            {/* Clean Tabular Summary Strip */}
            <div className="grid grid-cols-3 gap-2 py-2.5 border-y border-slate-800/80 text-xs">
              <div>
                <span className="text-slate-400 block text-[11px]">Snapshots</span>
                <span className="font-mono font-bold text-white tabular-nums text-sm">
                  {scopedSnapshots.length} verified
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Video Clips</span>
                <span className="font-mono font-bold text-purple-300 tabular-nums text-sm">
                  {scopedVideos.length} saved
                </span>
              </div>
              <div>
                <span className="text-slate-400 block text-[11px]">Scene Safety</span>
                <span className="font-mono font-bold text-emerald-400 tabular-nums text-sm">
                  {activeSnapshot?.aiSafetyAnalysis.safetyScore ?? 98}%
                </span>
              </div>
            </div>

            {/* Featured Remote Camera Frame Preview */}
            {activeSnapshot && (
              <div className="space-y-2.5">
                <div className="relative rounded-xl overflow-hidden border border-slate-800 aspect-[16/10] bg-slate-950">
                  {!failedImages[activeSnapshot.id] ? (
                    <img
                      src={activeSnapshot.imageUrl}
                      alt={`${activeSnapshot.caption} at ${activeSnapshot.locationAddress}`}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setFailedImages((prev) => ({ ...prev, [activeSnapshot.id]: true }))
                      }
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-slate-900 to-slate-950 text-slate-400 p-4 text-center">
                      <Camera className="w-7 h-7 text-purple-400 mb-1.5" />
                      <span className="text-xs font-semibold text-white">{activeSnapshot.caption}</span>
                      <span className="text-[11px] text-slate-400 mt-0.5">
                        {activeSnapshot.locationAddress}
                      </span>
                    </div>
                  )}

                  {/* Measured Contrast Scrim for Legible Camera Details */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/35 to-transparent pointer-events-none" />

                  <div className="absolute inset-x-0 bottom-0 p-3 flex items-end justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-[11px] font-mono text-purple-200 truncate">
                        {activeSnapshot.facingMode === 'environment' ? 'Rear Camera' : 'Front Camera'} ·{' '}
                        {activeSnapshot.timestamp}
                      </div>
                      <p className="text-xs font-bold text-white truncate">
                        {activeSnapshot.caption}
                      </p>
                      <p className="text-[11px] text-slate-300 truncate">
                        {activeSnapshot.locationAddress} ·{' '}
                        {activeSnapshot.aiSafetyAnalysis.detectedObjects.slice(0, 3).join(', ')}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Clickable Multi-Lens / Multi-Check-in Thumbnail Selector */}
                <div className="grid grid-cols-3 gap-2">
                  {scopedSnapshots.slice(0, 3).map((snap) => {
                    const isSelected = snap.id === activeSnapshot.id;
                    return (
                      <button
                        key={snap.id}
                        type="button"
                        onClick={() => setSelectedSnapshotId(snap.id)}
                        className={`group text-left rounded-xl overflow-hidden border transition cursor-pointer ${
                          isSelected
                            ? 'border-purple-400 ring-1 ring-purple-400/50 bg-slate-950'
                            : 'border-slate-800 hover:border-slate-600 bg-slate-950/70 opacity-80 hover:opacity-100'
                        }`}
                      >
                        <div className="relative h-12 bg-slate-950 overflow-hidden">
                          {!failedImages[snap.id] ? (
                            <img
                              src={snap.imageUrl}
                              alt={snap.caption}
                              referrerPolicy="no-referrer"
                              onError={() =>
                                setFailedImages((prev) => ({ ...prev, [snap.id]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center bg-slate-900">
                              <Camera className="w-4 h-4 text-purple-400" />
                            </div>
                          )}
                        </div>
                        <div className="px-2 py-1 text-[10px] font-medium text-slate-200 truncate">
                          {snap.facingMode === 'environment' ? 'Rear' : 'Front'} ·{' '}
                          {kidNameMap[snap.kidId] || 'Child'}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Video Recording Vault Preview Line */}
            {scopedVideos[0] && (
              <div className="pt-2 border-t border-slate-800/80 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <Video className="w-3.5 h-3.5 text-purple-400 shrink-0" />
                  <span className="text-slate-300 truncate">{scopedVideos[0].caption}</span>
                </div>
                <span className="font-mono tabular-nums text-[11px] text-slate-400 shrink-0">
                  {scopedVideos[0].durationSeconds}s clip
                </span>
              </div>
            )}
          </div>

          {onOpenLiveCamera && (
            <button
              type="button"
              onClick={onOpenLiveCamera}
              className="btn-3d-shimmer w-full py-2.5 px-4 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer"
            >
              {hasPremiumAccess ? (
                <Camera className="w-3.5 h-3.5 shrink-0" />
              ) : (
                <Lock className="w-3.5 h-3.5 shrink-0" />
              )}
              <span>
                {hasPremiumAccess
                  ? 'Launch Live Camera & Recorder'
                  : 'Unlock Live Camera (Pro Plan)'}
              </span>
            </button>
          )}
        </article>
        )}
      </div>
    </section>
  );
};
