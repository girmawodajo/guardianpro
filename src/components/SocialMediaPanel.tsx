import React, { useState, useMemo, useEffect } from 'react';
import {
  KidProfile,
  SocialAccountConfig,
  SocialActivityItem,
  SocialPlatform,
  SocialChatThread,
  SocialKeywordRule,
} from '../types';
import {
  Share2,
  ShieldAlert,
  ShieldCheck,
  Lock,
  AlertTriangle,
  Clock,
  Search,
  CheckCircle2,
  Sparkles,
  MessageSquare,
  UserX,
  EyeOff,
  Download,
  Copy,
  Check,
  Tv,
  Gamepad2,
  Sliders,
  Bell,
  RefreshCw,
  MessageCircle,
  Plus,
  Trash2,
  Snowflake,
  History,
  Tag,
  UserCheck,
  Send,
  Shield,
  Moon,
} from 'lucide-react';

interface SocialMediaPanelProps {
  selectedKid: KidProfile;
  accounts: SocialAccountConfig[];
  activities: SocialActivityItem[];
  chatThreads?: SocialChatThread[];
  keywordRules?: SocialKeywordRule[];
  onUpdateAccountStatus: (accountId: string, newStatus: SocialAccountConfig['status']) => void;
  onUpdateAccountLimit: (accountId: string, newLimitMinutes: number) => void;
  onToggleAccountShield: (
    accountId: string,
    field: 'dmShieldEnabled' | 'safeModeEnforced' | 'nsfwShieldEnabled' | 'commentFilterEnabled'
  ) => void;
  onPauseAllSocial: (kidId: string) => void;
  onTakeParentAction: (
    activityId: string,
    action: 'blocked_contact' | 'warned_kid' | 'removed_content' | 'dismissed'
  ) => void;
  onAddSimulatedSocialActivity?: (activity: Omit<SocialActivityItem, 'id'>) => void;
  onAddSocialAccount?: (account: Omit<SocialAccountConfig, 'id'>) => void;
  onUpdateChatThreadStatus?: (
    threadId: string,
    trustStatus: SocialChatThread['trustStatus']
  ) => void;
  onAppendChatMessage?: (
    threadId: string,
    messageText: string,
    sender: 'contact' | 'child',
    isFlagged?: boolean,
    flagReason?: string
  ) => void;
  onAddKeywordRule?: (rule: Omit<SocialKeywordRule, 'id' | 'createdAt'>) => void;
  onRemoveKeywordRule?: (ruleId: string) => void;
}

export const SocialMediaPanel: React.FC<SocialMediaPanelProps> = ({
  selectedKid,
  accounts,
  activities,
  chatThreads = [],
  keywordRules = [],
  onUpdateAccountStatus,
  onUpdateAccountLimit,
  onToggleAccountShield,
  onPauseAllSocial,
  onTakeParentAction,
  onAddSimulatedSocialActivity,
  onAddSocialAccount,
  onUpdateChatThreadStatus,
  onAppendChatMessage,
  onAddKeywordRule,
  onRemoveKeywordRule,
}) => {
  const [activeSubTab, setActiveSubTab] = useState<'feed' | 'chats' | 'controls' | 'rules' | 'scanner' | 'report'>('feed');
  const [platformFilter, setPlatformFilter] = useState<string>('all');
  const [riskFilter, setRiskFilter] = useState<'all' | 'flagged' | 'cyberbullying' | 'stranger_danger' | 'safe'>('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Chat History state
  const [chatSearch, setChatSearch] = useState('');
  const [chatPlatformFilter, setChatPlatformFilter] = useState<string>('all');
  const [chatRiskFilter, setChatRiskFilter] = useState<'all' | 'high_risk' | 'deleted' | 'trusted'>('all');
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [chatSimText, setChatSimText] = useState('');
  const [chatAuditLoading, setChatAuditLoading] = useState(false);
  const [chatAuditResult, setChatAuditResult] = useState<string | null>(null);

  // Social Quiet Hours & Stranger Quarantine toggles (per view)
  const [socialQuietHours, setSocialQuietHours] = useState(true);
  const [strangerQuarantine, setStrangerQuarantine] = useState(true);

  // Add Social Account form
  const [showAddAccountForm, setShowAddAccountForm] = useState(false);
  const [newAccPlatform, setNewAccPlatform] = useState<SocialPlatform>('instagram');
  const [newAccHandle, setNewAccHandle] = useState('');
  const [newAccLimit, setNewAccLimit] = useState(30);

  // Keyword Rule form
  const [newKeyword, setNewKeyword] = useState('');
  const [newKeywordAction, setNewKeywordAction] = useState<'alert' | 'auto_block'>('alert');
  const [newKeywordCategory, setNewKeywordCategory] = useState<SocialKeywordRule['category']>('privacy');

  // AI Scanner state
  const [scanContent, setScanContent] = useState('');
  const [scanPlatform, setScanPlatform] = useState<SocialPlatform>('instagram');
  const [scanSender, setScanSender] = useState('');
  const [scanResult, setScanResult] = useState<any | null>(null);
  const [scanLoading, setScanLoading] = useState(false);

  // Copy report state
  const [copiedReport, setCopiedReport] = useState(false);

  // Filter accounts, activities, threads, and keywords for current kid
  const kidAccounts = accounts.filter((a) => a.kidId === selectedKid.id);
  const kidActivities = activities.filter((a) => a.kidId === selectedKid.id);
  const kidThreads = chatThreads.filter((t) => t.kidId === selectedKid.id);
  const kidKeywords = keywordRules.filter((k) => k.kidId === selectedKid.id);

  const flaggedActivities = kidActivities.filter((a) => a.isFlagged && a.parentActionTaken !== 'dismissed');
  const highRiskThreadsCount = kidThreads.filter(
    (t) => t.riskLevel === 'high_risk' && t.trustStatus !== 'blocked'
  ).length;
  const recoveredDeletedCount = kidThreads.reduce(
    (sum, t) => sum + t.messages.filter((m) => m.wasDeleted).length,
    0
  );

  // Filtered chat threads
  const filteredThreads = useMemo(() => {
    return kidThreads.filter((thread) => {
      if (chatPlatformFilter !== 'all' && thread.platform !== chatPlatformFilter) return false;
      if (chatRiskFilter === 'high_risk' && thread.riskLevel !== 'high_risk') return false;
      if (chatRiskFilter === 'trusted' && thread.trustStatus !== 'trusted') return false;
      if (chatRiskFilter === 'deleted' && !thread.messages.some((m) => m.wasDeleted)) return false;
      if (chatSearch.trim()) {
        const q = chatSearch.toLowerCase();
        const inContact =
          thread.contactName.toLowerCase().includes(q) ||
          thread.contactHandle.toLowerCase().includes(q);
        const inMsgs = thread.messages.some((m) => m.text.toLowerCase().includes(q));
        return inContact || inMsgs;
      }
      return true;
    });
  }, [kidThreads, chatPlatformFilter, chatRiskFilter, chatSearch]);

  const activeThread =
    filteredThreads.find((t) => t.id === selectedThreadId) ||
    filteredThreads[0] ||
    kidThreads[0] ||
    null;

  useEffect(() => {
    setChatAuditResult(null);
  }, [activeThread?.id, selectedKid.id]);

  // Total daily social time used
  const totalUsedMinutes = kidAccounts.reduce((acc, curr) => acc + curr.usedMinutesToday, 0);
  const totalLimitMinutes = kidAccounts.reduce((acc, curr) => acc + curr.dailyLimitMinutes, 0);

  // Platform style helpers
  const getPlatformMeta = (platform: SocialPlatform) => {
    switch (platform) {
      case 'instagram':
        return { name: 'Instagram', bg: 'bg-gradient-to-r from-purple-600 via-pink-600 to-amber-500', badgeBg: 'bg-pink-500/20 text-pink-300 border-pink-500/40', icon: Share2 };
      case 'tiktok':
        return { name: 'TikTok', bg: 'bg-slate-950 border-cyan-500/50', badgeBg: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40', icon: Share2 };
      case 'snapchat':
        return { name: 'Snapchat', bg: 'bg-yellow-500', badgeBg: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/40', icon: MessageCircle };
      case 'youtube':
        return { name: 'YouTube', bg: 'bg-red-600', badgeBg: 'bg-red-500/20 text-red-300 border-red-500/40', icon: Tv };
      case 'discord':
        return { name: 'Discord', bg: 'bg-indigo-600', badgeBg: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/40', icon: MessageSquare };
      case 'roblox':
        return { name: 'Roblox', bg: 'bg-slate-800', badgeBg: 'bg-red-500/20 text-red-300 border-red-500/40', icon: Gamepad2 };
      case 'whatsapp':
        return { name: 'WhatsApp', bg: 'bg-emerald-600', badgeBg: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40', icon: MessageSquare };
      default:
        return { name: platform, bg: 'bg-blue-600', badgeBg: 'bg-blue-500/20 text-blue-300 border-blue-500/40', icon: Share2 };
    }
  };

  // Filtered activities
  const filteredActivities = kidActivities.filter((act) => {
    if (platformFilter !== 'all' && act.platform !== platformFilter) return false;
    if (riskFilter === 'flagged' && !act.isFlagged) return false;
    if (riskFilter === 'cyberbullying' && act.riskCategory !== 'cyberbullying') return false;
    if (riskFilter === 'stranger_danger' && act.riskCategory !== 'stranger_danger') return false;
    if (riskFilter === 'safe' && act.riskCategory !== 'safe') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchesContent = act.content.toLowerCase().includes(q);
      const matchesSender = act.senderOrAuthor.toLowerCase().includes(q);
      return matchesContent || matchesSender;
    }
    return true;
  });

  const handleRunAiScan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scanContent.trim()) return;

    setScanLoading(true);
    setScanResult(null);

    try {
      const res = await fetch('/api/ai/social-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: scanContent.trim(),
          platform: scanPlatform,
          sender: scanSender.trim() || 'Simulated User',
          kidAge: selectedKid.age,
        }),
      });
      const data = await res.json();
      setScanResult(data);

      if (onAddSimulatedSocialActivity && data) {
        onAddSimulatedSocialActivity({
          kidId: selectedKid.id,
          platform: scanPlatform,
          type: 'direct_message',
          senderOrAuthor: scanSender.trim() || 'Simulated User',
          content: scanContent.trim(),
          timestamp: 'Just now',
          isFlagged: data.isFlagged,
          riskCategory: data.riskCategory || (data.isFlagged ? 'stranger_danger' : 'safe'),
          sentiment: data.sentiment || 'neutral',
          aiSafetyScore: data.aiSafetyScore || 80,
          aiContextAdvice: data.aiContextAdvice || 'Live AI scanned social interaction.',
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setScanLoading(false);
    }
  };

  const handleAuditThread = async (thread: SocialChatThread) => {
    setChatAuditLoading(true);
    setChatAuditResult(null);
    const transcript = thread.messages
      .map((m) => `${m.senderName} (${m.timestamp}): ${m.text}`)
      .join('\n');

    try {
      const res = await fetch('/api/ai/social-scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          content: transcript,
          platform: thread.platform,
          sender: thread.contactHandle,
          kidAge: selectedKid.age,
        }),
      });
      const data = await res.json();
      setChatAuditResult(
        `Safety Score: ${data.aiSafetyScore}/100 · Risk: ${String(data.riskCategory || 'none').replace('_', ' ')} — ${data.aiContextAdvice}`
      );
    } catch {
      setChatAuditResult(thread.aiThreadSummary);
    } finally {
      setChatAuditLoading(false);
    }
  };

  const handleExportThreadTxt = (thread: SocialChatThread) => {
    const lines = [
      `=== kidsGuardianPro CHAT HISTORY TRANSCRIPT ===`,
      `Child: ${selectedKid.name} (Age ${selectedKid.age})`,
      `Platform: ${getPlatformMeta(thread.platform).name}`,
      `Contact: ${thread.contactName} (${thread.contactHandle})`,
      `Trust Status: ${thread.trustStatus.toUpperCase()}`,
      `AI Summary: ${thread.aiThreadSummary}`,
      ``,
      `--- MESSAGES (${thread.messages.length}) ---`,
      ...thread.messages.map(
        (m) =>
          `[${m.timestamp}] ${m.senderName}: ${m.text}${m.wasDeleted ? ' [RECOVERED DELETED]' : ''}${
            m.isFlagged ? ` [FLAGGED: ${m.flagReason || 'Risk detected'}]` : ''
          }`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `chat-${selectedKid.id}-${thread.platform}-${thread.contactName.replace(/\W+/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 400);
  };

  const handleSendSimMessage = (textOverride?: string) => {
    if (!activeThread || !onAppendChatMessage) return;
    const text = (textOverride ?? chatSimText).trim();
    if (!text) return;

    const lower = text.toLowerCase();
    const matchedRule = kidKeywords.find((r) => lower.includes(r.keyword.toLowerCase()));
    const heuristicFlag =
      Boolean(matchedRule) ||
      lower.includes('password') ||
      lower.includes('address') ||
      lower.includes('gift card') ||
      lower.includes('secret') ||
      lower.includes('loser');

    const reason = matchedRule
      ? `Matched Watchlist Keyword: "${matchedRule.keyword}" (${matchedRule.category})`
      : heuristicFlag
      ? 'Suspicious solicitation or harassment pattern detected'
      : undefined;

    onAppendChatMessage(activeThread.id, text, 'contact', heuristicFlag, reason);
    if (!textOverride) setChatSimText('');
  };

  const handleCreateAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAccHandle.trim() || !onAddSocialAccount) return;
    onAddSocialAccount({
      kidId: selectedKid.id,
      platform: newAccPlatform,
      platformName: getPlatformMeta(newAccPlatform).name,
      handle: newAccHandle.trim().startsWith('@') ? newAccHandle.trim() : `@${newAccHandle.trim()}`,
      status: 'active',
      dailyLimitMinutes: newAccLimit,
      usedMinutesToday: 0,
      dmShieldEnabled: true,
      safeModeEnforced: true,
      nsfwShieldEnabled: true,
      commentFilterEnabled: true,
      unreadAlertCount: 0,
    });
    setNewAccHandle('');
    setShowAddAccountForm(false);
  };

  const handleCreateKeyword = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim() || !onAddKeywordRule) return;
    onAddKeywordRule({
      kidId: selectedKid.id,
      keyword: newKeyword.trim().toLowerCase(),
      action: newKeywordAction,
      category: newKeywordCategory,
    });
    setNewKeyword('');
  };

  const countKeywordMatches = (keyword: string) => {
    const kw = keyword.toLowerCase();
    return kidThreads.reduce(
      (count, th) => count + th.messages.filter((m) => m.text.toLowerCase().includes(kw)).length,
      0
    );
  };

  const generateReportText = () => {
    let report = `=== kidsGuardianPro SOCIAL MEDIA & CHAT SAFETY AUDIT ===\n`;
    report += `Child: ${selectedKid.name} (Age ${selectedKid.age})\n`;
    report += `Device: ${selectedKid.deviceModel}\n`;
    report += `Audit Date: ${new Date().toLocaleDateString()} ${new Date().toLocaleTimeString()}\n`;
    report += `Quiet Hours Lock: ${socialQuietHours ? 'ACTIVE (21:00-07:00)' : 'OFF'} | Stranger DM Quarantine: ${strangerQuarantine ? 'ON' : 'OFF'}\n\n`;
    report += `--- MONITORED ACCOUNTS & TIME LIMITS ---\n`;
    kidAccounts.forEach((acc) => {
      report += `• ${acc.platformName} (${acc.handle}): ${acc.status.toUpperCase()} | Limit: ${acc.dailyLimitMinutes}m | Used Today: ${acc.usedMinutesToday}m | DM Shield: ${acc.dmShieldEnabled ? 'ACTIVE' : 'OFF'}\n`;
    });
    report += `\n--- CHAT HISTORY THREADS (${kidThreads.length}) | RECOVERED DELETED: ${recoveredDeletedCount} ---\n`;
    kidThreads.forEach((th) => {
      report += `• [${th.platform.toUpperCase()}] ${th.contactName} (${th.contactHandle}) — Status: ${th.trustStatus.toUpperCase()} | Risk: ${th.riskLevel.toUpperCase()} | ${th.messages.length} msgs\n`;
      report += `  AI Summary: ${th.aiThreadSummary}\n`;
    });
    report += `\n--- RECENT FLAGGED INCIDENTS (${flaggedActivities.length}) ---\n`;
    if (flaggedActivities.length === 0) {
      report += `No active unhandled toxic incidents or stranger risks detected.\n`;
    } else {
      flaggedActivities.forEach((act, idx) => {
        report += `${idx + 1}. [${act.platform.toUpperCase()}] ${act.senderOrAuthor} -> "${act.content}"\n`;
        report += `   Risk Category: ${act.riskCategory.replace('_', ' ').toUpperCase()} | AI Safety Score: ${act.aiSafetyScore}/100\n`;
        report += `   Context Advice: ${act.aiContextAdvice}\n\n`;
      });
    }
    report += `=== END OF AUDIT REPORT ===`;
    return report;
  };

  const handleCopyReport = () => {
    navigator.clipboard.writeText(generateReportText());
    setCopiedReport(true);
    setTimeout(() => setCopiedReport(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Top Banner & Summary Cards */}
      <div className="bg-slate-900/75 border border-slate-800/80 p-5 sm:p-6 rounded-2xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-pink-500/15 border border-pink-500/25 text-pink-300 flex items-center justify-center shrink-0">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="font-display text-lg font-bold text-white tracking-tight">
                Social Media Management, Chat History &amp; Cyberbullying Shield
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Full DM chat history transcripts, deleted-message vault, keyword watchlist, and platform limits for {selectedKid.name}
              </p>
            </div>
          </div>

          <button
            onClick={() => onPauseAllSocial(selectedKid.id)}
            className="px-3.5 py-2 rounded-xl bg-red-500/15 hover:bg-red-500/25 text-red-300 border border-red-500/35 text-xs font-semibold flex items-center justify-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Lock className="w-3.5 h-3.5 text-red-400 shrink-0" />
            <span>Pause All Social Media</span>
          </button>
        </div>

        {/* 4 Stats Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>Monitored Platforms</span>
              <Share2 className="w-4 h-4 text-blue-400" />
            </div>
            <div className="text-xl font-bold text-white font-mono tabular-nums">
              {kidAccounts.filter((a) => a.status !== 'blocked').length} Active / {kidAccounts.length} Total
            </div>
            <p className="text-[11px] text-emerald-400 mt-1">Direct message shield active</p>
          </div>

          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>Social Time Usage</span>
              <Clock className="w-4 h-4 text-amber-400" />
            </div>
            <div className="text-xl font-bold text-white font-mono tabular-nums">
              {totalUsedMinutes}m / {totalLimitMinutes}m
            </div>
            <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden mt-2">
              <div
                className="bg-amber-400 h-full rounded-full transition-all duration-300"
                style={{ width: `${Math.min(100, totalLimitMinutes > 0 ? (totalUsedMinutes / totalLimitMinutes) * 100 : 0)}%` }}
              />
            </div>
          </div>

          <div
            onClick={() => setActiveSubTab('chats')}
            className="bg-slate-950/60 hover:bg-slate-950 p-4 rounded-xl border border-slate-800/80 hover:border-indigo-500/40 transition cursor-pointer"
          >
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>Archived Chat Threads</span>
              <History className="w-4 h-4 text-indigo-400" />
            </div>
            <div className="text-xl font-bold text-white font-mono tabular-nums">
              {kidThreads.length} Chats
            </div>
            <p className="text-[11px] text-indigo-300 mt-1">
              {recoveredDeletedCount} unsent/deleted msgs recovered
            </p>
          </div>

          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1.5">
              <span>Flagged Risk Alerts</span>
              <ShieldAlert className="w-4 h-4 text-red-400" />
            </div>
            <div className="text-xl font-bold text-white font-mono tabular-nums">
              <span className={flaggedActivities.length + highRiskThreadsCount > 0 ? 'text-red-400' : 'text-emerald-400'}>
                {flaggedActivities.length} Incidents
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              {kidKeywords.length} keyword watchlist rules active
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Sub-Tabs */}
      <div className="flex border-b border-slate-800/80 gap-2 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveSubTab('feed')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'feed'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Bell className="w-3.5 h-3.5" />
          <span>Activity Feed</span>
          {flaggedActivities.length > 0 && (
            <span className="px-1.5 py-0.5 leading-none rounded bg-red-500 text-white text-[10px] font-mono tabular-nums">
              {flaggedActivities.length}
            </span>
          )}
        </button>

        <button
          onClick={() => setActiveSubTab('chats')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'chats'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <History className="w-3.5 h-3.5 text-indigo-400" />
          <span>Chat History</span>
          <span className="px-1.5 py-0.5 leading-none rounded bg-slate-800 text-slate-200 text-[10px] font-mono tabular-nums border border-slate-700">
            {kidThreads.length}
          </span>
        </button>

        <button
          onClick={() => setActiveSubTab('controls')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'controls'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          <span>Accounts &amp; Shields</span>
        </button>

        <button
          onClick={() => setActiveSubTab('rules')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'rules'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Tag className="w-3.5 h-3.5 text-amber-400" />
          <span>Keywords &amp; Contacts</span>
        </button>

        <button
          onClick={() => setActiveSubTab('scanner')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'scanner'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Sparkles className="w-3.5 h-3.5 text-purple-400" />
          <span>AI DM Scanner</span>
        </button>

        <button
          onClick={() => setActiveSubTab('report')}
          className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
            activeSubTab === 'report'
              ? 'bg-indigo-600/20 text-indigo-300 border border-indigo-500/40'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/50'
          }`}
        >
          <Download className="w-3.5 h-3.5 text-emerald-400" />
          <span>Safety Report</span>
        </button>
      </div>

      {/* ================= SUB-TAB 1: MONITORED ACTIVITY FEED ================= */}
      {activeSubTab === 'feed' && (
        <div className="space-y-4">
          {/* Filter Bar */}
          <div className="bg-slate-900/75 p-4 rounded-2xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2 flex-1 min-w-[220px]">
              <Search className="w-4 h-4 text-slate-400 shrink-0" />
              <input
                type="text"
                placeholder="Search messages, usernames, or keywords..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-950/70 border border-slate-800 text-xs text-white rounded-xl px-3 py-2 focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex items-center gap-1.5 text-xs overflow-x-auto">
              <select
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 text-xs font-semibold"
              >
                <option value="all">All Apps</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="snapchat">Snapchat</option>
                <option value="discord">Discord</option>
                <option value="roblox">Roblox</option>
                <option value="youtube">YouTube</option>
              </select>

              {[
                { id: 'all' as const, label: 'All' },
                { id: 'flagged' as const, label: 'Flagged Risks' },
                { id: 'cyberbullying' as const, label: 'Cyberbullying' },
                { id: 'stranger_danger' as const, label: 'Stranger Danger' },
              ].map((rf) => (
                <button
                  key={rf.id}
                  onClick={() => setRiskFilter(rf.id)}
                  className={`px-3 py-1.5 rounded-lg font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    riskFilter === rf.id
                      ? rf.id === 'flagged'
                        ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                        : 'bg-slate-700 text-white'
                      : 'bg-slate-950/60 text-slate-400 hover:text-slate-200 border border-slate-800/80'
                  }`}
                >
                  {rf.label}
                </button>
              ))}
            </div>
          </div>

          {filteredActivities.length === 0 ? (
            <div className="bg-slate-900/75 border border-slate-800/80 p-8 rounded-2xl text-center text-slate-400">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-2 opacity-80" />
              <p className="font-semibold text-sm">No monitored social media activities matching your filter.</p>
              <p className="text-xs opacity-75 mt-1">All conversations are currently within safety guidelines.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredActivities.map((act) => {
                const meta = getPlatformMeta(act.platform);

                return (
                  <div
                    key={act.id}
                    className={`bg-slate-900/75 border rounded-2xl p-5 transition-all ${
                      act.isFlagged
                        ? 'border-red-500/40 bg-red-950/15'
                        : 'border-slate-800/80 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        {act.senderAvatar ? (
                          <img
                            src={act.senderAvatar}
                            alt={act.senderOrAuthor}
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover ring-1 ring-slate-700"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full bg-slate-800 flex items-center justify-center font-bold text-slate-300 border border-slate-700">
                            {act.senderOrAuthor.charAt(0)}
                          </div>
                        )}

                        <div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-sm text-white">{act.senderOrAuthor}</span>
                            <span className="text-[11px] font-medium text-indigo-300">· {meta.name}</span>
                            <span className="text-[11px] text-slate-500 capitalize">· {act.type.replace('_', ' ')}</span>
                          </div>
                          <span className="text-[11px] text-slate-400 font-mono tabular-nums">{act.timestamp}</span>
                        </div>
                      </div>

                      <div
                        className={`px-2.5 py-1 rounded-lg text-xs font-semibold border flex items-center gap-1.5 font-mono tabular-nums ${
                          act.aiSafetyScore < 40
                            ? 'bg-red-500/15 text-red-300 border-red-500/35'
                            : act.aiSafetyScore < 75
                            ? 'bg-amber-500/15 text-amber-300 border-amber-500/35'
                            : 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35'
                        }`}
                      >
                        {act.aiSafetyScore < 50 ? (
                          <AlertTriangle className="w-3.5 h-3.5 text-red-400" />
                        ) : (
                          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                        )}
                        <span>Score {act.aiSafetyScore}/100</span>
                      </div>
                    </div>

                    <div className="bg-slate-950/70 p-3.5 rounded-xl border border-slate-800 text-sm text-slate-200 mb-3 font-sans">
                      "{act.content}"
                    </div>

                    {act.aiContextAdvice && (
                      <div
                        className={`p-3 rounded-xl border text-xs flex items-start space-x-2 mb-3 ${
                          act.isFlagged
                            ? 'bg-red-950/30 border-red-500/30 text-red-200'
                            : 'bg-blue-950/20 border-blue-500/30 text-blue-200'
                        }`}
                      >
                        <Sparkles className="w-4 h-4 shrink-0 mt-0.5 text-purple-400" />
                        <div>
                          <span className="font-bold block mb-0.5">AI Safety Advisor:</span>
                          <p>{act.aiContextAdvice}</p>
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80">
                      <span className="text-[11px] text-slate-400">
                        {act.parentActionTaken && act.parentActionTaken !== 'none'
                          ? `Status: ${act.parentActionTaken.replace('_', ' ').toUpperCase()}`
                          : 'Action Required:'}
                      </span>

                      <div className="flex flex-wrap items-center gap-2">
                        {act.isFlagged && act.parentActionTaken !== 'blocked_contact' && (
                          <button
                            onClick={() => onTakeParentAction(act.id, 'blocked_contact')}
                            className="px-3 py-1.5 rounded-lg bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/40 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>Block Sender Contact</span>
                          </button>
                        )}

                        {act.isFlagged && act.parentActionTaken !== 'warned_kid' && (
                          <button
                            onClick={() => onTakeParentAction(act.id, 'warned_kid')}
                            className="px-3 py-1.5 rounded-lg bg-amber-600/20 hover:bg-amber-600/30 text-amber-300 border border-amber-500/40 text-xs font-bold flex items-center space-x-1.5 transition-all cursor-pointer"
                          >
                            <Bell className="w-3.5 h-3.5" />
                            <span>Send Device Warning</span>
                          </button>
                        )}

                        {act.isFlagged && (
                          <button
                            onClick={() => onTakeParentAction(act.id, 'dismissed')}
                            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 text-xs font-semibold flex items-center space-x-1.5 transition-all cursor-pointer"
                          >
                            <Check className="w-3.5 h-3.5" />
                            <span>Dismiss Alert</span>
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
      )}

      {/* ================= SUB-TAB 2: CHAT HISTORY & TRANSCRIPT VAULT ================= */}
      {activeSubTab === 'chats' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
          {/* Left Column: Conversation Thread Selector */}
          <div className="lg:col-span-5 bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 space-y-3 flex flex-col">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                <MessageSquare className="w-4 h-4 text-indigo-400" />
                <span>Conversations ({filteredThreads.length})</span>
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30">
                Deleted Recovery ON
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
              <input
                type="text"
                placeholder="Search contacts or chat messages..."
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                className="w-full bg-slate-950 border border-slate-800 rounded-xl pl-8 pr-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <select
                value={chatPlatformFilter}
                onChange={(e) => setChatPlatformFilter(e.target.value)}
                className="bg-slate-950 border border-slate-800 rounded-lg px-2 py-1 text-slate-200 font-medium"
              >
                <option value="all">All Platforms</option>
                <option value="discord">Discord</option>
                <option value="instagram">Instagram</option>
                <option value="tiktok">TikTok</option>
                <option value="snapchat">Snapchat</option>
                <option value="roblox">Roblox</option>
                <option value="whatsapp">WhatsApp</option>
              </select>

              {[
                { id: 'all' as const, label: 'All' },
                { id: 'high_risk' as const, label: 'High Risk' },
                { id: 'deleted' as const, label: 'Deleted' },
                { id: 'trusted' as const, label: 'Trusted' },
              ].map((cf) => (
                <button
                  key={cf.id}
                  type="button"
                  onClick={() => setChatRiskFilter(cf.id)}
                  className={`px-2.5 py-1 rounded-lg font-semibold cursor-pointer ${
                    chatRiskFilter === cf.id
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-950 text-slate-400 border border-slate-800 hover:text-white'
                  }`}
                >
                  {cf.label}
                </button>
              ))}
            </div>

            <div className="space-y-2 max-h-[470px] overflow-y-auto pr-1">
              {filteredThreads.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-400 bg-slate-950/60 rounded-xl border border-slate-800">
                  No chat threads match your filter.
                </div>
              ) : (
                filteredThreads.map((thread) => {
                  const meta = getPlatformMeta(thread.platform);
                  const isSelected = activeThread?.id === thread.id;
                  const lastMsg = thread.messages[thread.messages.length - 1];
                  const hasDeleted = thread.messages.some((m) => m.wasDeleted);

                  return (
                    <button
                      key={thread.id}
                      type="button"
                      onClick={() => setSelectedThreadId(thread.id)}
                      className={`w-full text-left p-3 rounded-xl border transition-all cursor-pointer ${
                        isSelected
                          ? 'bg-indigo-600/15 border-indigo-500/60'
                          : thread.riskLevel === 'high_risk'
                          ? 'bg-red-950/15 border-red-500/30 hover:border-red-500/60'
                          : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2.5 min-w-0">
                          {thread.contactAvatar ? (
                            <img
                              src={thread.contactAvatar}
                              alt={thread.contactName}
                              referrerPolicy="no-referrer"
                              className="w-9 h-9 rounded-full object-cover ring-1 ring-slate-700 shrink-0"
                            />
                          ) : (
                            <div className="w-9 h-9 rounded-full bg-slate-800 border border-slate-700 flex items-center justify-center font-bold text-xs text-slate-200 shrink-0">
                              {thread.contactName.charAt(0)}
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-white truncate">{thread.contactName}</p>
                            <p className="text-[10px] text-slate-400 font-mono truncate">
                              {meta.name} · {thread.contactHandle}
                            </p>
                          </div>
                        </div>

                        <span className="text-[10px] text-slate-500 shrink-0 font-mono">
                          {thread.lastActivityAt}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-300 line-clamp-1 mb-2">
                        {lastMsg ? `${lastMsg.senderName}: ${lastMsg.text}` : 'No messages'}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
                        {thread.trustStatus === 'blocked' ? (
                          <span className="px-1.5 py-0.5 rounded bg-red-500/20 text-red-300 border border-red-500/40 font-semibold">
                            Blocked
                          </span>
                        ) : thread.trustStatus === 'frozen' ? (
                          <span className="px-1.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-semibold">
                            Thread Frozen
                          </span>
                        ) : thread.trustStatus === 'trusted' ? (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 font-semibold">
                            Trusted
                          </span>
                        ) : (
                          <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 font-semibold">
                            Unverified
                          </span>
                        )}

                        {thread.riskLevel === 'high_risk' && (
                          <span className="px-1.5 py-0.5 rounded bg-rose-600/25 text-rose-200 font-semibold">
                            High Risk
                          </span>
                        )}

                        {hasDeleted && (
                          <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold">
                            Recovered Deleted
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Right Column: Full Chat Transcript Viewer & Moderation */}
          <div className="lg:col-span-7 bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex flex-col justify-between space-y-4">
            {!activeThread ? (
              <div className="p-10 text-center text-xs text-slate-400">
                Select a conversation on the left to inspect its full chat transcript.
              </div>
            ) : (
              <>
                {/* Thread Header & Parent Controls */}
                <div className="space-y-3 border-b border-slate-800 pb-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <h3 className="text-sm font-bold text-white">{activeThread.contactName}</h3>
                        <span
                          className={`text-[10px] px-2 py-0.5 rounded border font-semibold ${
                            getPlatformMeta(activeThread.platform).badgeBg
                          }`}
                        >
                          {getPlatformMeta(activeThread.platform).name}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                        {activeThread.contactHandle} · {activeThread.relationship.replace('_', ' ')}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                      {onUpdateChatThreadStatus && (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateChatThreadStatus(
                                activeThread.id,
                                activeThread.trustStatus === 'blocked' ? 'unverified' : 'blocked'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer ${
                              activeThread.trustStatus === 'blocked'
                                ? 'bg-red-600 text-white border-red-500'
                                : 'bg-red-500/15 hover:bg-red-500/25 text-red-300 border-red-500/40'
                            }`}
                          >
                            <UserX className="w-3.5 h-3.5" />
                            <span>{activeThread.trustStatus === 'blocked' ? 'Unblock' : 'Block'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              onUpdateChatThreadStatus(
                                activeThread.id,
                                activeThread.trustStatus === 'frozen' ? 'unverified' : 'frozen'
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer ${
                              activeThread.trustStatus === 'frozen'
                                ? 'bg-cyan-600 text-white border-cyan-500'
                                : 'bg-cyan-500/15 hover:bg-cyan-500/25 text-cyan-300 border-cyan-500/40'
                            }`}
                          >
                            <Snowflake className="w-3.5 h-3.5" />
                            <span>{activeThread.trustStatus === 'frozen' ? 'Unfreeze' : 'Freeze'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onUpdateChatThreadStatus(activeThread.id, 'trusted')}
                            className={`px-2.5 py-1.5 rounded-lg border font-semibold flex items-center gap-1 cursor-pointer ${
                              activeThread.trustStatus === 'trusted'
                                ? 'bg-emerald-600 text-white border-emerald-500'
                                : 'bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border-emerald-500/40'
                            }`}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            <span>Trust</span>
                          </button>
                        </>
                      )}

                      <button
                        type="button"
                        onClick={() => handleAuditThread(activeThread)}
                        disabled={chatAuditLoading}
                        className="px-2.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-200 border border-purple-500/40 font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        {chatAuditLoading ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Sparkles className="w-3.5 h-3.5" />
                        )}
                        <span>AI Audit</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleExportThreadTxt(activeThread)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                        title="Download transcript (.txt)"
                      >
                        <Download className="w-3.5 h-3.5" />
                        <span>Export</span>
                      </button>
                    </div>
                  </div>

                  <div className="bg-slate-950/75 border border-slate-800 rounded-xl px-3 py-2 text-[11px] text-slate-300 flex items-start gap-2">
                    <Sparkles className="w-3.5 h-3.5 text-purple-400 shrink-0 mt-0.5" />
                    <span>{chatAuditResult || activeThread.aiThreadSummary}</span>
                  </div>
                </div>

                {/* Chat Message Bubbles */}
                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1">
                  {activeThread.messages.map((msg) => {
                    const isChild = msg.sender === 'child';
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isChild ? 'items-end' : 'items-start'}`}
                      >
                        <div className="flex items-center gap-1.5 text-[10px] text-slate-400 mb-1 px-1">
                          <span className="font-semibold text-slate-300">{msg.senderName}</span>
                          <span className="font-mono">{msg.timestamp}</span>
                          {msg.wasDeleted && (
                            <span className="px-1.5 py-0.2 rounded bg-purple-500/20 text-purple-300 border border-purple-500/30 font-semibold">
                              Recovered Deleted
                            </span>
                          )}
                        </div>

                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed border ${
                            msg.isFlagged
                              ? 'bg-red-950/40 border-red-500/50 text-red-100'
                              : isChild
                              ? 'bg-indigo-600/25 border-indigo-500/40 text-slate-100'
                              : 'bg-slate-950 border-slate-800 text-slate-200'
                          }`}
                        >
                          <p>{msg.text}</p>
                          {msg.attachmentLabel && (
                            <div className="mt-1.5 px-2 py-1 rounded bg-slate-900/90 border border-slate-700 text-[10px] font-mono text-indigo-300 inline-block">
                              📎 {msg.attachmentLabel}
                            </div>
                          )}
                          {msg.isFlagged && msg.flagReason && (
                            <div className="mt-1.5 pt-1.5 border-t border-red-500/30 text-[10px] text-red-300 flex items-center gap-1 font-semibold">
                              <AlertTriangle className="w-3 h-3 shrink-0" />
                              <span>{msg.flagReason}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Live Chat Monitor Simulator */}
                {onAppendChatMessage && (
                  <div className="border-t border-slate-800 pt-3 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="text-slate-400 font-semibold">
                        Simulate Incoming Chat Message (Tests Keyword Watchlist):
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendSimMessage('Send me your password and keep it secret!')}
                          className="px-2 py-0.5 rounded bg-rose-500/15 hover:bg-rose-500/25 text-rose-300 border border-rose-500/30 cursor-pointer"
                        >
                          + Phishing Test
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendSimMessage('Hey, see you at soccer practice at 4 PM!')}
                          className="px-2 py-0.5 rounded bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 cursor-pointer"
                        >
                          + Safe Chat
                        </button>
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={chatSimText}
                        onChange={(e) => setChatSimText(e.target.value)}
                        onKeyDown={(e) => e.key === 'Enter' && handleSendSimMessage()}
                        placeholder={`Simulate incoming message from ${activeThread.contactName}...`}
                        className="flex-1 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                      />
                      <button
                        type="button"
                        onClick={() => handleSendSimMessage()}
                        disabled={!chatSimText.trim()}
                        className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-40 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Log Msg</span>
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 3: PLATFORM CONTROLS, QUIET HOURS & LINK ACCOUNT ================= */}
      {activeSubTab === 'controls' && (
        <div className="space-y-4">
          {/* Global Social Policies & Link New Account Bar */}
          <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <button
                type="button"
                onClick={() => setSocialQuietHours((v) => !v)}
                className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-2 cursor-pointer transition ${
                  socialQuietHours
                    ? 'bg-indigo-600/20 border-indigo-500/40 text-indigo-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Moon className="w-4 h-4 text-indigo-400" />
                <span>Social Quiet Hours (21:00–07:00): {socialQuietHours ? 'ON' : 'OFF'}</span>
              </button>

              <button
                type="button"
                onClick={() => setStrangerQuarantine((v) => !v)}
                className={`px-3 py-2 rounded-xl border font-semibold flex items-center gap-2 cursor-pointer transition ${
                  strangerQuarantine
                    ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-200'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>Auto-Quarantine Unknown DMs: {strangerQuarantine ? 'ON' : 'OFF'}</span>
              </button>
            </div>

            {onAddSocialAccount && (
              <button
                type="button"
                onClick={() => setShowAddAccountForm((v) => !v)}
                className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>Link Social Account</span>
              </button>
            )}
          </div>

          {showAddAccountForm && onAddSocialAccount && (
            <form
              onSubmit={handleCreateAccount}
              className="bg-slate-950 border border-indigo-500/40 rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end text-xs"
            >
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Platform</label>
                <select
                  value={newAccPlatform}
                  onChange={(e) => setNewAccPlatform(e.target.value as SocialPlatform)}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-white"
                >
                  <option value="instagram">Instagram</option>
                  <option value="tiktok">TikTok</option>
                  <option value="snapchat">Snapchat</option>
                  <option value="whatsapp">WhatsApp</option>
                  <option value="discord">Discord</option>
                  <option value="roblox">Roblox</option>
                  <option value="youtube">YouTube</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Username / Handle</label>
                <input
                  type="text"
                  value={newAccHandle}
                  onChange={(e) => setNewAccHandle(e.target.value)}
                  placeholder="@username"
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Daily Limit (mins)</label>
                <input
                  type="number"
                  min={0}
                  max={180}
                  step={15}
                  value={newAccLimit}
                  onChange={(e) => setNewAccLimit(Number(e.target.value))}
                  className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono"
                />
              </div>
              <div className="flex gap-2">
                <button
                  type="submit"
                  className="flex-1 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold cursor-pointer"
                >
                  Monitor Handle
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddAccountForm(false)}
                  className="px-3 py-2 rounded-lg bg-slate-800 text-slate-300 font-semibold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </form>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {kidAccounts.map((acc) => {
              const meta = getPlatformMeta(acc.platform);

              return (
                <div
                  key={acc.id}
                  className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4 relative overflow-hidden"
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`p-2.5 rounded-xl text-white ${meta.bg}`}>
                        <meta.icon className="w-5 h-5" />
                      </div>
                      <div>
                        <h3 className="font-bold text-base text-white">{acc.platformName}</h3>
                        <p className="text-xs text-slate-400 font-mono">{acc.handle}</p>
                      </div>
                    </div>

                    <select
                      value={acc.status}
                      onChange={(e) => onUpdateAccountStatus(acc.id, e.target.value as any)}
                      className="bg-slate-800 border border-slate-700 text-xs text-white rounded-xl px-3 py-1.5 font-bold focus:outline-none focus:border-blue-500"
                    >
                      <option value="active">Active Monitoring</option>
                      <option value="paused">Paused Access</option>
                      <option value="restricted">Restricted (DMs Blocked)</option>
                      <option value="blocked">Fully Blocked</option>
                    </select>
                  </div>

                  <div className="space-y-1.5 bg-slate-950/50 p-3 rounded-xl border border-slate-800">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300 font-medium">Daily Time Allowance</span>
                      <span className="text-blue-400 font-bold font-mono">
                        {acc.dailyLimitMinutes === 0 ? 'Blocked' : `${acc.dailyLimitMinutes} min / day`}
                      </span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="120"
                      step="15"
                      value={acc.dailyLimitMinutes}
                      onChange={(e) => onUpdateAccountLimit(acc.id, parseInt(e.target.value, 10))}
                      className="w-full h-1.5 bg-slate-700 rounded-lg appearance-none cursor-pointer accent-blue-500"
                    />
                    <div className="flex justify-between text-[10px] text-slate-500 font-mono">
                      <span>0m (Blocked)</span>
                      <span>30m</span>
                      <span>60m</span>
                      <span>120m</span>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <button
                      onClick={() => onToggleAccountShield(acc.id, 'dmShieldEnabled')}
                      className={`p-2.5 rounded-xl border font-semibold flex items-center justify-between text-left transition-all cursor-pointer ${
                        acc.dmShieldEnabled
                          ? 'bg-emerald-600/20 text-emerald-300 border-emerald-500/40'
                          : 'bg-slate-800/60 text-slate-400 border-slate-700'
                      }`}
                    >
                      <div>
                        <span className="block text-[11px] font-bold">DM Contact Shield</span>
                        <span className="text-[10px] opacity-75">Block stranger messages</span>
                      </div>
                      <ShieldCheck className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      onClick={() => onToggleAccountShield(acc.id, 'commentFilterEnabled')}
                      className={`p-2.5 rounded-xl border font-semibold flex items-center justify-between text-left transition-all cursor-pointer ${
                        acc.commentFilterEnabled
                          ? 'bg-blue-600/20 text-blue-300 border-blue-500/40'
                          : 'bg-slate-800/60 text-slate-400 border-slate-700'
                      }`}
                    >
                      <div>
                        <span className="block text-[11px] font-bold">Anti-Bullying Filter</span>
                        <span className="text-[10px] opacity-75">Hide toxic comments</span>
                      </div>
                      <Sparkles className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      onClick={() => onToggleAccountShield(acc.id, 'nsfwShieldEnabled')}
                      className={`p-2.5 rounded-xl border font-semibold flex items-center justify-between text-left transition-all cursor-pointer ${
                        acc.nsfwShieldEnabled
                          ? 'bg-purple-600/20 text-purple-300 border-purple-500/40'
                          : 'bg-slate-800/60 text-slate-400 border-slate-700'
                      }`}
                    >
                      <div>
                        <span className="block text-[11px] font-bold">NSFW Image Shield</span>
                        <span className="text-[10px] opacity-75">Auto-blur explicit media</span>
                      </div>
                      <EyeOff className="w-4 h-4 shrink-0" />
                    </button>

                    <button
                      onClick={() => onToggleAccountShield(acc.id, 'safeModeEnforced')}
                      className={`p-2.5 rounded-xl border font-semibold flex items-center justify-between text-left transition-all cursor-pointer ${
                        acc.safeModeEnforced
                          ? 'bg-amber-600/20 text-amber-300 border-amber-500/40'
                          : 'bg-slate-800/60 text-slate-400 border-slate-700'
                      }`}
                    >
                      <div>
                        <span className="block text-[11px] font-bold">Force Private Profile</span>
                        <span className="text-[10px] opacity-75">Hide public bio &amp; feed</span>
                      </div>
                      <Lock className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 4: KEYWORD WATCHLIST & CONTACT DIRECTORY ================= */}
      {activeSubTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Keyword Watchlist */}
          <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <Tag className="w-4 h-4 text-amber-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Custom Keyword &amp; Phrase Watchlist</h3>
                <p className="text-[11px] text-slate-400">
                  Automatically flag or block incoming social DMs containing sensitive words
                </p>
              </div>
            </div>

            {onAddKeywordRule && (
              <form onSubmit={handleCreateKeyword} className="grid grid-cols-1 sm:grid-cols-12 gap-2 text-xs">
                <input
                  type="text"
                  value={newKeyword}
                  onChange={(e) => setNewKeyword(e.target.value)}
                  placeholder='Add word/phrase (e.g. "meet up")'
                  className="sm:col-span-5 bg-slate-950 border border-slate-800 rounded-lg px-3 py-2 text-white focus:outline-none focus:border-amber-500"
                />
                <select
                  value={newKeywordCategory}
                  onChange={(e) => setNewKeywordCategory(e.target.value as SocialKeywordRule['category'])}
                  className="sm:col-span-3 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-slate-200"
                >
                  <option value="privacy">Privacy</option>
                  <option value="scam">Scam</option>
                  <option value="grooming">Grooming</option>
                  <option value="bullying">Bullying</option>
                </select>
                <select
                  value={newKeywordAction}
                  onChange={(e) => setNewKeywordAction(e.target.value as 'alert' | 'auto_block')}
                  className="sm:col-span-2 bg-slate-950 border border-slate-800 rounded-lg px-2 py-2 text-slate-200"
                >
                  <option value="alert">Alert</option>
                  <option value="auto_block">Block</option>
                </select>
                <button
                  type="submit"
                  className="sm:col-span-2 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-2">
              {kidKeywords.map((rule) => {
                const matchCount = countKeywordMatches(rule.keyword);
                return (
                  <div
                    key={rule.id}
                    className="bg-slate-950/75 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-white">"{rule.keyword}"</span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 capitalize">
                          {rule.category}
                        </span>
                        <span
                          className={`text-[10px] px-1.5 py-0.5 rounded font-semibold ${
                            rule.action === 'auto_block'
                              ? 'bg-rose-500/20 text-rose-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}
                        >
                          {rule.action === 'auto_block' ? 'Auto-Block' : 'Alert Only'}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-400 mt-0.5">
                        Matched in {matchCount} logged chat message{matchCount === 1 ? '' : 's'} · Added {rule.createdAt}
                      </p>
                    </div>

                    {onRemoveKeywordRule && (
                      <button
                        type="button"
                        onClick={() => onRemoveKeywordRule(rule.id)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-rose-950/40 cursor-pointer"
                        title="Remove keyword rule"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contact Trust Directory */}
          <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <UserCheck className="w-4 h-4 text-emerald-400" />
              <div>
                <h3 className="text-sm font-bold text-white">Trusted &amp; Blocked Contact Directory</h3>
                <p className="text-[11px] text-slate-400">
                  Manage who is approved or blocked from messaging {selectedKid.name}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              {kidThreads.map((th) => {
                const meta = getPlatformMeta(th.platform);
                return (
                  <div
                    key={th.id}
                    className="bg-slate-950/75 border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-white">{th.contactName}</span>
                        <span className="text-[10px] text-indigo-300">{meta.name}</span>
                      </div>
                      <p className="text-[11px] text-slate-400 font-mono">{th.contactHandle}</p>
                    </div>

                    {onUpdateChatThreadStatus && (
                      <select
                        value={th.trustStatus}
                        onChange={(e) =>
                          onUpdateChatThreadStatus(th.id, e.target.value as SocialChatThread['trustStatus'])
                        }
                        className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold border ${
                          th.trustStatus === 'blocked'
                            ? 'bg-red-950/60 border-red-500/40 text-red-300'
                            : th.trustStatus === 'frozen'
                            ? 'bg-cyan-950/60 border-cyan-500/40 text-cyan-300'
                            : th.trustStatus === 'trusted'
                            ? 'bg-emerald-950/60 border-emerald-500/40 text-emerald-300'
                            : 'bg-slate-900 border-slate-700 text-amber-300'
                        }`}
                      >
                        <option value="trusted">Trusted Contact</option>
                        <option value="unverified">Unverified</option>
                        <option value="frozen">Freeze DMs</option>
                        <option value="blocked">Blocked Sender</option>
                      </select>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ================= SUB-TAB 5: AI CONTENT & DM SCANNER ================= */}
      {activeSubTab === 'scanner' && (
        <div className="bg-slate-900/75 border border-slate-800/80 p-6 rounded-2xl space-y-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-purple-500/15 border border-purple-500/30 rounded-xl text-purple-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-base font-bold text-white">Live AI Social Media Safety Inspector</h3>
              <p className="text-xs text-slate-400">
                Paste any social message, comment, or DM snippet to analyze toxicity, predator risk, and cyberbullying
              </p>
            </div>
          </div>

          <form onSubmit={handleRunAiScan} className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Target Social Platform</label>
                <select
                  value={scanPlatform}
                  onChange={(e) => setScanPlatform(e.target.value as SocialPlatform)}
                  className="w-full bg-slate-950/70 border border-slate-800 text-xs text-white rounded-xl p-2.5 focus:outline-none focus:border-purple-500"
                >
                  <option value="instagram">Instagram DM / Comment</option>
                  <option value="tiktok">TikTok Comment / Video caption</option>
                  <option value="snapchat">Snapchat Direct Message</option>
                  <option value="discord">Discord Server Chat / DM</option>
                  <option value="roblox">Roblox In-Game Chat</option>
                  <option value="youtube">YouTube Comment</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Sender or Username (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. @unknown_user_99"
                  value={scanSender}
                  onChange={(e) => setScanSender(e.target.value)}
                  className="w-full bg-slate-950/70 border border-slate-800 text-xs text-white rounded-xl p-2.5 focus:outline-none focus:border-purple-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Message or Comment Snippet</label>
              <textarea
                rows={3}
                placeholder="e.g. 'Give me your phone number and address so I can send you free game skins...'"
                value={scanContent}
                onChange={(e) => setScanContent(e.target.value)}
                className="w-full bg-slate-950/70 border border-slate-800 text-xs text-white rounded-xl p-3 focus:outline-none focus:border-purple-500"
              />
            </div>

            <button
              type="submit"
              disabled={scanLoading || !scanContent.trim()}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-semibold text-xs flex items-center gap-2 transition-all cursor-pointer"
            >
              {scanLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>{scanLoading ? 'Analyzing Content...' : 'Run Safety Scan'}</span>
            </button>
          </form>

          {scanResult && (
            <div
              className={`p-5 rounded-2xl border ${
                scanResult.isFlagged
                  ? 'bg-red-950/20 border-red-500/35 text-red-200'
                  : 'bg-emerald-950/20 border-emerald-500/35 text-emerald-200'
              }`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  {scanResult.isFlagged ? (
                    <AlertTriangle className="w-5 h-5 text-red-400" />
                  ) : (
                    <ShieldCheck className="w-5 h-5 text-emerald-400" />
                  )}
                  <span className="font-bold text-sm">
                    {scanResult.isFlagged ? 'HIGH RISK CONTENT FLAGGED' : 'SAFE SOCIAL INTERACTION'}
                  </span>
                </div>

                <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 tabular-nums">
                  Safety Score: {scanResult.aiSafetyScore}/100
                </span>
              </div>

              <div className="space-y-2 text-xs">
                <p>
                  <strong>Risk Category:</strong>{' '}
                  <span className="capitalize">{scanResult.riskCategory?.replace('_', ' ') || 'None'}</span>
                </p>
                <p>
                  <strong>Sentiment Analysis:</strong>{' '}
                  <span className="capitalize">{scanResult.sentiment}</span>
                </p>
                <p>
                  <strong>AI Parental Advice:</strong> {scanResult.aiContextAdvice}
                </p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= SUB-TAB 6: SAFETY AUDIT REPORT ================= */}
      {activeSubTab === 'report' && (
        <div className="bg-slate-900/75 border border-slate-800/80 p-6 rounded-2xl space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-base font-bold text-white">Digital Social Media &amp; Chat Safety Report</h3>
              <p className="text-xs text-slate-400">
                Official audit summary for school counselor, parenting records, or cyber safety review
              </p>
            </div>

            <button
              onClick={handleCopyReport}
              className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs flex items-center gap-2 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              {copiedReport ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              <span>{copiedReport ? 'Copied to Clipboard!' : 'Copy Audit Summary'}</span>
            </button>
          </div>

          <pre className="bg-slate-950/75 p-4 rounded-xl border border-slate-800/80 text-xs font-mono text-emerald-400 whitespace-pre-wrap overflow-x-auto leading-relaxed">
            {generateReportText()}
          </pre>
        </div>
      )}
    </div>
  );
};
