import React, { useState, useEffect } from 'react';
import {
  X,
  User,
  Crown,
  Clock,
  Hourglass,
  ShieldAlert,
  Settings,
  CheckCircle2,
  ArrowRight,
  ShieldCheck,
  Camera,
  Mic,
  Pencil,
  Save,
  LogOut,
  Trash2,
  Bell,
  MapPin,
  Lock,
  Smartphone,
  RefreshCw,
  Download,
  UserPlus,
  Check,
  AlertTriangle,
  KeyRound,
  Copy,
} from 'lucide-react';
import {
  AccountModalTab,
  AppSettings,
  AuthMethod,
  ComplianceSection,
  DeviceRole,
  KidProfile,
  PaymentApprovalRequest,
  SubscriptionState,
  SubscriptionStatus,
  UserAccountProfile,
} from '../types';
import { TrialTimeRemaining } from '../hooks/useSubscription';
import {
  grantCameraAndMicrophoneAccess,
  subscribeMediaPermissions,
  MediaPermissionSnapshot,
} from '../utils/mediaPermissions';
import { BILLING_PLANS, PREMIUM_ADDONS } from '../utils/paymentGateway';

interface AccountSubscriptionModalProps {
  isOpen: boolean;
  initialTab?: AccountModalTab;
  onClose: () => void;
  userProfile: UserAccountProfile | null;
  status: SubscriptionStatus;
  subscription: SubscriptionState;
  trialTimeRemaining: TrialTimeRemaining;
  pendingRequest: PaymentApprovalRequest | null;
  pendingCount: number;
  appSettings: AppSettings;
  autoRecordGps: boolean;
  kids: KidProfile[];
  onUpdateProfile: (updated: UserAccountProfile) => void;
  onUpdateAppSettings: (updated: Partial<AppSettings>) => void;
  onToggleAutoRecordGps: () => void;
  onUpdateKidProfile: (
    kidId: string,
    updates: { name: string; age: number; avatar: string; dailyLimitMinutes: number }
  ) => void;
  onRemoveKidProfile: (kidId: string) => void;
  onAddChildClick: () => void;
  onRegenerateChildKey?: (kidId: string) => void;
  onExportFamilyData: () => void;
  onClearAllAlerts: () => void;
  onSignOut: () => void;
  onDeleteAccount: () => void;
  onUpgradeClick: () => void;
  onOpenCheckoutStatus: () => void;
  onOpenAdminQueue: () => void;
  onOpenDeviceSetup: () => void;
  onOpenCompliance?: (section: ComplianceSection) => void;
}

const AVATAR_OPTIONS = ['👦', '👧', '🧒', '🧑', '👶', '🎓'];

export const AccountSubscriptionModal: React.FC<AccountSubscriptionModalProps> = ({
  isOpen,
  initialTab = 'profile',
  onClose,
  userProfile,
  status,
  subscription,
  trialTimeRemaining,
  pendingRequest,
  pendingCount,
  appSettings,
  autoRecordGps,
  kids,
  onUpdateProfile,
  onUpdateAppSettings,
  onToggleAutoRecordGps,
  onUpdateKidProfile,
  onRemoveKidProfile,
  onAddChildClick,
  onRegenerateChildKey,
  onExportFamilyData,
  onClearAllAlerts,
  onSignOut,
  onDeleteAccount,
  onUpgradeClick,
  onOpenCheckoutStatus,
  onOpenAdminQueue,
  onOpenDeviceSetup,
  onOpenCompliance,
}) => {
  const [activeTab, setActiveTab] = useState<AccountModalTab>(initialTab);
  const [hwPerm, setHwPerm] = useState<MediaPermissionSnapshot>({
    camera: 'prompt',
    microphone: 'prompt',
    hardwareLocked: false,
  });
  const [permFeedback, setPermFeedback] = useState<string | null>(null);

  // Edit Profile form state
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [editName, setEditName] = useState('');
  const [editAuthMethod, setEditAuthMethod] = useState<AuthMethod>('email');
  const [editIdentifier, setEditIdentifier] = useState('');
  const [editEmergencyContact, setEditEmergencyContact] = useState('');
  const [editRole, setEditRole] = useState<DeviceRole>('parent');
  const [editPairingCode, setEditPairingCode] = useState('GP-84291');
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSavedToast, setProfileSavedToast] = useState(false);

  // Child edit state
  const [editingKidId, setEditingKidId] = useState<string | null>(null);
  const [kidNameDraft, setKidNameDraft] = useState('');
  const [kidAgeDraft, setKidAgeDraft] = useState(10);
  const [kidAvatarDraft, setKidAvatarDraft] = useState('👦');
  const [kidLimitDraft, setKidLimitDraft] = useState(180);

  // Settings feedback
  const [settingsToast, setSettingsToast] = useState<string | null>(null);

  // Sign out & Delete Account confirmations
  const [confirmSignOut, setConfirmSignOut] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setConfirmSignOut(false);
    setShowDeleteConfirm(false);
    setDeleteConfirmText('');
    setProfileError(null);
    setProfileSavedToast(false);
    setEditingKidId(null);
    return subscribeMediaPermissions(setHwPerm);
  }, [isOpen, initialTab]);

  useEffect(() => {
    if (!isOpen) return;
    setEditName(userProfile?.name || 'Family Guardian');
    setEditAuthMethod(userProfile?.authMethod || 'email');
    setEditIdentifier(userProfile?.identifier || 'gwodajo6@gmail.com');
    setEditEmergencyContact(userProfile?.emergencyContact || '');
    setEditRole(userProfile?.deviceRole || 'parent');
    setEditPairingCode(userProfile?.pairingCode || 'GP-84291');
  }, [isOpen, userProfile]);

  if (!isOpen) return null;

  const showQuickToast = (msg: string) => {
    setSettingsToast(msg);
    setTimeout(() => setSettingsToast(null), 3000);
  };

  const handleGrantHardwareAccess = async () => {
    const res = await grantCameraAndMicrophoneAccess();
    setPermFeedback(res.message);
  };

  const handleRegeneratePairingCode = () => {
    const randomCode = `GP-${Math.floor(10000 + Math.random() * 89999)}`;
    setEditPairingCode(randomCode);
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    setProfileError(null);

    if (!editName.trim()) {
      setProfileError('Please enter your account holder name.');
      return;
    }
    if (!editIdentifier.trim()) {
      setProfileError(
        editAuthMethod === 'email' ? 'Please enter a valid email address.' : 'Please enter a valid phone number.'
      );
      return;
    }
    if (editAuthMethod === 'email' && !editIdentifier.includes('@')) {
      setProfileError('Email address must contain "@".');
      return;
    }

    const updatedProfile: UserAccountProfile = {
      name: editName.trim(),
      authMethod: editAuthMethod,
      identifier: editIdentifier.trim(),
      countryCode: editAuthMethod === 'phone' ? userProfile?.countryCode || '+1' : undefined,
      emergencyContact: editEmergencyContact.trim() || undefined,
      deviceRole: editRole,
      pairingCode: editPairingCode.trim() || 'GP-84291',
      isVerified: userProfile?.isVerified ?? true,
      createdAt: userProfile?.createdAt || new Date().toISOString(),
      permissionsGranted: userProfile?.permissionsGranted || {
        location: 'granted',
        notifications: 'granted',
        microphone: 'granted',
        camera: 'granted',
        deviceAdmin: 'granted',
      },
      subscriptionStatus: userProfile?.subscriptionStatus,
    };

    onUpdateProfile(updatedProfile);
    setIsEditingProfile(false);
    setProfileSavedToast(true);
    setTimeout(() => setProfileSavedToast(false), 3000);
  };

  const startEditingKid = (kid: KidProfile) => {
    setEditingKidId(kid.id);
    setKidNameDraft(kid.name);
    setKidAgeDraft(kid.age);
    setKidAvatarDraft(kid.avatar);
    setKidLimitDraft(kid.screenTime.dailyLimitMinutes);
  };

  const handleSaveKidEdit = (kidId: string) => {
    if (!kidNameDraft.trim()) return;
    onUpdateKidProfile(kidId, {
      name: kidNameDraft.trim(),
      age: Math.min(18, Math.max(3, Number(kidAgeDraft) || 10)),
      avatar: kidAvatarDraft,
      dailyLimitMinutes: Math.min(720, Math.max(30, Number(kidLimitDraft) || 180)),
    });
    setEditingKidId(null);
    showQuickToast('Child device profile updated.');
  };

  const activePlanMeta = BILLING_PLANS[subscription.planId as keyof typeof BILLING_PLANS] || BILLING_PLANS.annual;

  const tabs: { id: AccountModalTab; label: string; icon: React.ReactNode }[] = [
    { id: 'profile', label: 'Profile & Plan', icon: <User className="w-3.5 h-3.5" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-3.5 h-3.5" /> },
    { id: 'devices', label: `Kids (${kids.length})`, icon: <Smartphone className="w-3.5 h-3.5" /> },
    { id: 'account', label: 'Sign Out & Delete', icon: <ShieldAlert className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden my-auto flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="relative px-10 py-4 border-b border-slate-800 flex flex-col items-center justify-center text-center gap-2 bg-slate-950/70 shrink-0">
          <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-indigo-600/20 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              {activeTab === 'settings' ? (
                <Settings className="w-5 h-5" />
              ) : activeTab === 'devices' ? (
                <Smartphone className="w-5 h-5" />
              ) : activeTab === 'account' ? (
                <ShieldAlert className="w-5 h-5 text-rose-400" />
              ) : (
                <User className="w-5 h-5" />
              )}
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-white">
                kidsGuardianPro · Account &amp; Settings
              </h2>
              <p className="text-[11px] text-slate-400">
                Edit profile, manage app preferences, child devices, sign out, or delete account
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close settings modal"
          >
            <X className="w-4 h-4" />
          </button>

          {/* Navigation Tabs */}
          <div className="flex flex-wrap items-center justify-center gap-1.5 mt-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    isActive
                      ? tab.id === 'account'
                        ? 'bg-rose-600 text-white'
                        : 'bg-indigo-600 text-white'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/70'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="p-5 sm:p-6 space-y-5 overflow-y-auto flex-1">
          {settingsToast && (
            <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-xl px-4 py-2.5 flex items-center gap-2 text-xs text-emerald-200">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{settingsToast}</span>
            </div>
          )}

          {/* ================= TAB 1: PROFILE & PLAN ================= */}
          {activeTab === 'profile' && (
            <div className="space-y-5">
              {/* Subscription Status Card */}
              {status === 'premium' && (
                <div className="bg-emerald-950/45 border border-emerald-500/40 rounded-xl p-4 flex items-start gap-3">
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 flex items-center justify-center shrink-0">
                    <Crown className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-emerald-300">
                        {subscription.grantedByAdmin
                          ? 'Admin-Granted Premium Access Active'
                          : 'Welcome to kidsGuardianPro Premium'}
                      </span>
                      <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      {activePlanMeta.name} (${activePlanMeta.priceUsd.toFixed(2)}
                      {activePlanMeta.intervalLabel}) ·{' '}
                      {activePlanMeta.includesAds ? 'Ad-Supported Mode' : 'Ad-Free'} · Covered by 30-day
                      money-back guarantee.
                    </p>
                    {subscription.addOnIds && subscription.addOnIds.length > 0 && (
                      <p className="text-[11px] text-indigo-300 font-medium">
                        Add-Ons:{' '}
                        {subscription.addOnIds.map((id) => PREMIUM_ADDONS[id]?.name || id).join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              )}

              {status === 'pending_approval' && (
                <div className="bg-indigo-950/50 border border-indigo-500/40 rounded-xl p-4 flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <Hourglass className="w-5 h-5 text-indigo-300 shrink-0 mt-0.5" />
                    <div>
                      <p className="text-xs font-bold text-white">Waiting for Admin Approval</p>
                      <p className="text-[11px] text-indigo-200/80 mt-0.5">
                        {pendingRequest
                          ? `Ref: ${pendingRequest.paymentReference} · $${pendingRequest.amountUsd.toFixed(2)}`
                          : 'Payment submitted and awaiting administrator confirmation.'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenCheckoutStatus();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    View
                  </button>
                </div>
              )}

              {status === 'trial' && (
                <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <Clock
                      className={`w-5 h-5 ${trialTimeRemaining.isUrgent ? 'text-amber-400' : 'text-blue-400'}`}
                    />
                    <div>
                      <p className="text-xs font-bold text-white">7-Day Free Trial Active</p>
                      <p className="text-[11px] text-slate-400 font-mono tabular-nums mt-0.5">
                        {trialTimeRemaining.formattedLong}
                      </p>
                      <p className="text-[10px] text-emerald-400 mt-0.5">
                        Includes 30-day money-back guarantee when upgrading
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onUpgradeClick();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Upgrade
                  </button>
                </div>
              )}

              {status === 'expired' && (
                <div className="bg-rose-950/40 border border-rose-500/40 rounded-xl p-4 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0" />
                    <div>
                      <p className="text-xs font-bold text-white">7-Day Free Trial Expired</p>
                      <p className="text-[11px] text-rose-200/80 mt-0.5">
                        Subscribe with our 30-day money-back guarantee to unlock all features.
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onUpgradeClick();
                    }}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Upgrade Now
                  </button>
                </div>
              )}

              {/* Profile Header & Edit Toggle */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-indigo-600 to-blue-600 flex items-center justify-center text-white font-bold text-sm shrink-0">
                      {(userProfile?.name || 'FG')
                        .split(' ')
                        .map((w) => w[0])
                        .slice(0, 2)
                        .join('')
                        .toUpperCase()}
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        {userProfile?.name || 'Family Guardian'}
                      </h3>
                      <p className="text-[11px] text-slate-400 font-mono">
                        {userProfile?.identifier || 'gwodajo6@gmail.com'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingProfile(!isEditingProfile);
                      setProfileError(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                      isEditingProfile
                        ? 'bg-slate-800 text-slate-300 border-slate-700'
                        : 'bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border-indigo-500/40'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{isEditingProfile ? 'Cancel Edit' : 'Edit Profile'}</span>
                  </button>
                </div>

                {profileSavedToast && (
                  <div className="bg-emerald-950/60 border border-emerald-500/40 rounded-lg px-3 py-2 flex items-center gap-2 text-emerald-300 text-xs">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Profile details updated and saved.</span>
                  </div>
                )}

                {!isEditingProfile ? (
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-slate-400">Account Holder</span>
                      <span className="font-semibold text-white">
                        {userProfile?.name || 'Family Guardian'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-slate-400">
                        {userProfile?.authMethod === 'phone' ? 'Phone Login' : 'Email Login'}
                      </span>
                      <span className="font-mono text-slate-200">
                        {userProfile?.identifier || 'gwodajo6@gmail.com'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-slate-400">Emergency Backup Contact</span>
                      <span className="font-mono text-slate-200">
                        {userProfile?.emergencyContact || 'Not configured'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
                      <span className="text-slate-400">Device Role</span>
                      <span className="text-indigo-300 font-semibold capitalize">
                        {userProfile?.deviceRole === 'child' ? 'Child Companion' : 'Parent Master Console'}
                      </span>
                    </div>
                    <div className="flex items-center justify-between">
                      <span className="text-slate-400">Family Link Code</span>
                      <span className="font-mono text-emerald-300 font-semibold">
                        {userProfile?.pairingCode || 'GP-84291'}
                      </span>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSaveProfile} className="space-y-3 pt-1">
                    {profileError && (
                      <div className="bg-rose-950/60 border border-rose-500/40 rounded-lg px-3 py-2 text-rose-200 text-[11px]">
                        {profileError}
                      </div>
                    )}

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          placeholder="Full Name"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Sign-In Method
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          <button
                            type="button"
                            onClick={() => setEditAuthMethod('email')}
                            className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                              editAuthMethod === 'email'
                                ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            Email
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditAuthMethod('phone')}
                            className={`py-2 rounded-lg border text-xs font-semibold cursor-pointer ${
                              editAuthMethod === 'phone'
                                ? 'bg-indigo-600/25 border-indigo-500 text-indigo-200'
                                : 'bg-slate-900 border-slate-700 text-slate-400'
                            }`}
                          >
                            Phone
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          {editAuthMethod === 'email' ? 'Email Address' : 'Phone Number'}
                        </label>
                        <input
                          type={editAuthMethod === 'email' ? 'email' : 'tel'}
                          value={editIdentifier}
                          onChange={(e) => setEditIdentifier(e.target.value)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Emergency Backup Phone (SOS)
                        </label>
                        <input
                          type="tel"
                          value={editEmergencyContact}
                          onChange={(e) => setEditEmergencyContact(e.target.value)}
                          placeholder="+1 555 019 2834"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-indigo-500"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Active Console Role
                        </label>
                        <select
                          value={editRole}
                          onChange={(e) => setEditRole(e.target.value as DeviceRole)}
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-indigo-500"
                        >
                          <option value="parent">Parent Master Console</option>
                          <option value="child">Child Companion Mode</option>
                        </select>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-400 mb-1">
                          Family Link Code
                        </label>
                        <div className="flex gap-1.5">
                          <input
                            type="text"
                            value={editPairingCode}
                            onChange={(e) => setEditPairingCode(e.target.value.toUpperCase())}
                            className="flex-1 bg-slate-900 border border-slate-700 rounded-lg px-3 py-2 text-xs text-emerald-300 font-mono focus:outline-none focus:border-indigo-500"
                          />
                          <button
                            type="button"
                            onClick={handleRegeneratePairingCode}
                            className="px-2.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 cursor-pointer"
                            title="Generate new pairing code"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setIsEditingProfile(false)}
                        className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Save className="w-3.5 h-3.5" />
                        <span>Save Changes</span>
                      </button>
                    </div>
                  </form>
                )}
              </div>

              {/* Quick Account Links */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenDeviceSetup();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
                >
                  <Settings className="w-4 h-4 text-slate-400" />
                  <span>Device &amp; Permissions Setup</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminQueue();
                  }}
                  className="py-2.5 px-4 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 border border-slate-700 transition cursor-pointer"
                >
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Admin Approvals{pendingCount > 0 ? ` (${pendingCount})` : ''}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}

          {/* ================= TAB 2: APP SETTINGS ================= */}
          {activeTab === 'settings' && (
            <div className="space-y-4">
              {/* Notification Preferences */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold text-white">
                  <Bell className="w-4 h-4 text-indigo-400" />
                  <span>Notifications &amp; Alert Preferences</span>
                </div>

                <div className="space-y-2.5 text-xs">
                  {[
                    {
                      key: 'sosSoundAlerts' as const,
                      label: 'SOS Emergency Siren & Push Alerts',
                      desc: 'Play urgent audio warning whenever an emergency SOS is triggered',
                    },
                    {
                      key: 'geofenceNotifications' as const,
                      label: 'Geofence Arrival & Departure Alerts',
                      desc: 'Notify when children enter or leave Home, School, or Safe Zones',
                    },
                    {
                      key: 'screenTimeWarnings' as const,
                      label: 'Screen Time Limit Warnings',
                      desc: 'Send alerts when daily limits reach 85% or new time requests arrive',
                    },
                    {
                      key: 'weeklyAiDigestEmail' as const,
                      label: 'Weekly AI Safety Digest Report',
                      desc: 'Receive weekly digital wellbeing summaries via verified contact',
                    },
                  ].map((item) => {
                    const checked = appSettings[item.key];
                    return (
                      <div
                        key={item.key}
                        className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/70 last:border-b-0"
                      >
                        <div>
                          <p className="font-semibold text-slate-200">{item.label}</p>
                          <p className="text-[11px] text-slate-400">{item.desc}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => onUpdateAppSettings({ [item.key]: !checked })}
                          className={`w-11 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                            checked ? 'bg-indigo-600' : 'bg-slate-700'
                          }`}
                          aria-pressed={checked}
                        >
                          <span
                            className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                              checked ? 'left-6' : 'left-1'
                            }`}
                          />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* GPS & Location Settings */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-white">
                  <MapPin className="w-4 h-4 text-emerald-400" />
                  <span>GPS Tracking, Stop Detection &amp; Regional</span>
                </div>

                <div className="flex items-center justify-between gap-3 py-1.5 border-b border-slate-800/70">
                  <div>
                    <p className="font-semibold text-slate-200">Auto-Record All Device GPS Activity</p>
                    <p className="text-[11px] text-slate-400">
                      Automatically log coordinates and flag stopping durations on the map
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={onToggleAutoRecordGps}
                    className={`w-11 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                      autoRecordGps ? 'bg-emerald-600' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                        autoRecordGps ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">GPS Sync Interval</label>
                    <select
                      value={appSettings.highAccuracyGpsIntervalSec}
                      onChange={(e) =>
                        onUpdateAppSettings({
                          highAccuracyGpsIntervalSec: Number(e.target.value) as 15 | 30 | 60,
                        })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      <option value={15}>Every 15s (High)</option>
                      <option value={30}>Every 30s (Balanced)</option>
                      <option value={60}>Every 60s (Battery Saver)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Distance Unit</label>
                    <select
                      value={appSettings.distanceUnit}
                      onChange={(e) =>
                        onUpdateAppSettings({ distanceUnit: e.target.value as 'km' | 'mi' })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      <option value="km">Kilometers (km/h)</option>
                      <option value="mi">Miles (mph)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Interface Language</label>
                    <select
                      value={appSettings.language}
                      onChange={(e) =>
                        onUpdateAppSettings({ language: e.target.value as 'en' | 'am' })
                      }
                      className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-2 text-xs text-white"
                    >
                      <option value="en">English (US)</option>
                      <option value="am">አማርኛ (Amharic)</option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Security & Parent PIN */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex items-center gap-2 font-bold text-white">
                  <Lock className="w-4 h-4 text-amber-400" />
                  <span>Parent Security &amp; Access PIN</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-200">Require Parent PIN for Critical Actions</p>
                    <p className="text-[11px] text-slate-400">
                      Protects Child Companion mode exit, uninstall, and filter overrides
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateAppSettings({ requireParentPin: !appSettings.requireParentPin })
                    }
                    className={`w-11 h-6 rounded-full transition relative shrink-0 cursor-pointer ${
                      appSettings.requireParentPin ? 'bg-amber-500' : 'bg-slate-700'
                    }`}
                  >
                    <span
                      className={`absolute top-1 w-4 h-4 rounded-full bg-white transition-all ${
                        appSettings.requireParentPin ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                {appSettings.requireParentPin && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">
                        4-Digit Parent Security PIN
                      </label>
                      <div className="relative">
                        <KeyRound className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-2.5" />
                        <input
                          type="password"
                          maxLength={4}
                          value={appSettings.parentPin}
                          onChange={(e) =>
                            onUpdateAppSettings({
                              parentPin: e.target.value.replace(/\D/g, '').slice(0, 4),
                            })
                          }
                          placeholder="1234"
                          className="w-full bg-slate-900 border border-slate-700 rounded-lg pl-8 pr-3 py-2 text-xs text-white font-mono tracking-widest"
                        />
                      </div>
                    </div>

                    <div className="flex items-center justify-between bg-slate-900/70 border border-slate-800 rounded-lg px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-200">Biometric Unlock</p>
                        <p className="text-[10px] text-slate-400">Face ID / Fingerprint</p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateAppSettings({
                            biometricQuickUnlock: !appSettings.biometricQuickUnlock,
                          })
                        }
                        className={`w-10 h-5 rounded-full transition relative cursor-pointer ${
                          appSettings.biometricQuickUnlock ? 'bg-indigo-600' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`absolute top-0.5 w-4 h-4 rounded-full bg-white transition-all ${
                            appSettings.biometricQuickUnlock ? 'left-5' : 'left-0.5'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Non-Blocking Camera & Microphone + Data Export */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Camera className="w-4 h-4 text-purple-400 shrink-0" />
                    <Mic className="w-4 h-4 text-indigo-400 shrink-0" />
                    <span>Camera &amp; Microphone Hardware Access</span>
                  </div>
                  <button
                    type="button"
                    onClick={handleGrantHardwareAccess}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-[11px] font-bold transition cursor-pointer"
                  >
                    {hwPerm.camera === 'granted' && hwPerm.microphone === 'granted'
                      ? 'Re-Verify (Non-Blocking)'
                      : 'Grant Camera & Mic'}
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                  <span
                    className={`px-2 py-0.5 rounded border font-medium ${
                      hwPerm.camera === 'granted'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : hwPerm.camera === 'denied'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    Camera: {hwPerm.camera}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded border font-medium ${
                      hwPerm.microphone === 'granted'
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : hwPerm.microphone === 'denied'
                        ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        : 'bg-slate-800 text-slate-300 border-slate-700'
                    }`}
                  >
                    Microphone: {hwPerm.microphone}
                  </span>
                  <span className="text-slate-400">
                    {hwPerm.hardwareLocked ? 'Stream active' : 'Hardware free'}
                  </span>
                </div>
                {permFeedback && <p className="text-[11px] text-slate-300">{permFeedback}</p>}

                <div className="pt-2 border-t border-slate-800 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onExportFamilyData();
                      showQuickToast('Family safety backup exported as JSON.');
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Export Safety Data Backup</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClearAllAlerts();
                      showQuickToast('All safety alerts marked as read.');
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Mark All Alerts Read</span>
                  </button>
                </div>
              </div>

              {/* Google Play Safety, Privacy & Compliance Center */}
              {onOpenCompliance && (
                <div className="bg-slate-950 border border-emerald-500/30 rounded-xl p-4 space-y-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-bold text-white">
                      <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Safety, Privacy &amp; Google Play Policies</span>
                    </div>
                    <span className="text-[10px] font-mono text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded">
                      Target SDK 35 · Verified
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Review our COPPA/GDPR-K Privacy Policy, CSAE/CSAM Zero-Tolerance Child Safety Standards &amp; Abuse Reporting, Data Safety disclosures, and Account Deletion policy.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {(
                      [
                        { id: 'privacy', label: 'Privacy Policy' },
                        { id: 'safety', label: 'Safety & CSAE Report' },
                        { id: 'data_safety', label: 'Data Safety Matrix' },
                        { id: 'terms', label: 'Terms & Billing' },
                        { id: 'deletion', label: 'Deletion Policy' },
                        { id: 'checklist', label: 'Play Store Checklist' },
                      ] as { id: ComplianceSection; label: string }[]
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onOpenCompliance(item.id)}
                        className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-[11px] font-semibold transition cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 3: CHILD DEVICES ================= */}
          {activeTab === 'devices' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-xs font-bold text-white">Managed Child Profiles &amp; Devices</h3>
                  <p className="text-[11px] text-slate-400">
                    Customize names, ages, avatars, and daily screen time allowances
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onAddChildClick();
                  }}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Add Child</span>
                </button>
              </div>

              <div className="space-y-2.5">
                {kids.map((kid) => {
                  const isEditing = editingKidId === kid.id;
                  return (
                    <div
                      key={kid.id}
                      className="bg-slate-950 border border-slate-800 rounded-xl p-3.5 text-xs space-y-3"
                    >
                      {!isEditing ? (
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-10 h-10 rounded-full bg-slate-900 border border-slate-700 flex items-center justify-center text-xl overflow-hidden shrink-0">
                              {kid.avatar.startsWith('http') || kid.avatar.startsWith('data:') ? (
                                <img src={kid.avatar} alt={kid.name} className="w-full h-full object-cover" />
                              ) : (
                                kid.avatar
                              )}
                            </span>
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-white">{kid.name}</span>
                                <span className="text-[11px] text-slate-400">
                                  Age {kid.age} · {kid.isOnline ? 'Online' : 'Offline Mesh'}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                                {kid.deviceModel} · Daily Limit:{' '}
                                <span className="text-indigo-300 font-semibold font-mono tabular-nums">
                                  {Math.round(kid.screenTime.dailyLimitMinutes / 60)}h{' '}
                                  {kid.screenTime.dailyLimitMinutes % 60}m
                                </span>
                              </p>
                              {(kid.contactValue || kid.pairingKey) && (
                                <p className="text-[11px] text-slate-400 mt-0.5 flex flex-wrap items-center gap-2">
                                  {kid.contactValue && (
                                    <span className="font-mono text-slate-300">{kid.contactValue}</span>
                                  )}
                                  {kid.pairingKey && (
                                    <span className="font-mono text-emerald-300">
                                      Key: {kid.pairingKey} ({kid.pairingStatus === 'connected' ? 'Connected' : 'Pending'})
                                    </span>
                                  )}
                                </p>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5">
                            {kid.pairingKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  navigator.clipboard.writeText(kid.pairingKey!).catch(() => {});
                                  showQuickToast(`Copied connection key ${kid.pairingKey}.`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-indigo-300 border border-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3" />
                                <span>Copy Key</span>
                              </button>
                            )}
                            {onRegenerateChildKey && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRegenerateChildKey(kid.id);
                                  showQuickToast(`Generated fresh connection key for ${kid.name}.`);
                                }}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-300 border border-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3 h-3" />
                                <span>{kid.pairingKey ? 'New Key' : 'Generate Key'}</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => startEditingKid(kid)}
                              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
                            >
                              <Pencil className="w-3 h-3" />
                              <span>Edit</span>
                            </button>
                            {kids.length > 1 && (
                              <button
                                type="button"
                                onClick={() => {
                                  onRemoveKidProfile(kid.id);
                                  showQuickToast(`${kid.name} removed from family devices.`);
                                }}
                                className="p-1.5 rounded-lg bg-rose-950/40 hover:bg-rose-900/60 text-rose-300 border border-rose-500/30 cursor-pointer"
                                title="Remove child profile"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-1">Child Name</label>
                              <input
                                type="text"
                                value={kidNameDraft}
                                onChange={(e) => setKidNameDraft(e.target.value)}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-1">Age</label>
                              <input
                                type="number"
                                min={3}
                                max={18}
                                value={kidAgeDraft}
                                onChange={(e) => setKidAgeDraft(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-1">
                                Daily Limit (mins)
                              </label>
                              <input
                                type="number"
                                min={30}
                                max={720}
                                step={15}
                                value={kidLimitDraft}
                                onChange={(e) => setKidLimitDraft(Number(e.target.value))}
                                className="w-full bg-slate-900 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                              />
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[11px] text-slate-400 mr-1">Avatar:</span>
                              {AVATAR_OPTIONS.map((emoji) => (
                                <button
                                  key={emoji}
                                  type="button"
                                  onClick={() => setKidAvatarDraft(emoji)}
                                  className={`w-7 h-7 rounded-lg border text-sm flex items-center justify-center cursor-pointer ${
                                    kidAvatarDraft === emoji
                                      ? 'bg-indigo-600/30 border-indigo-500'
                                      : 'bg-slate-900 border-slate-700'
                                  }`}
                                >
                                  {emoji}
                                </button>
                              ))}
                            </div>

                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingKidId(null)}
                                className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 font-semibold cursor-pointer"
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveKidEdit(kid.id)}
                                className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Save className="w-3 h-3" />
                                <span>Save</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================= TAB 4: SIGN OUT & DELETE ACCOUNT ================= */}
          {activeTab === 'account' && (
            <div className="space-y-4 text-xs">
              {/* Active Session Summary */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-2">
                <p className="font-bold text-white">Current Signed-In Session</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-slate-300">
                  <div>
                    <span className="text-slate-500">Account: </span>
                    <span className="font-semibold text-white">{userProfile?.name || 'Family Guardian'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Identifier: </span>
                    <span className="font-mono">{userProfile?.identifier || 'gwodajo6@gmail.com'}</span>
                  </div>
                  <div>
                    <span className="text-slate-500">Role: </span>
                    <span className="capitalize text-indigo-300 font-semibold">
                      {userProfile?.deviceRole || 'parent'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-500">Plan: </span>
                    <span className="capitalize font-semibold text-emerald-300">{status.replace('_', ' ')}</span>
                  </div>
                </div>
              </div>

              {/* Sign Out Section */}
              <div className="bg-slate-950 border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-amber-400" />
                      <span>Sign Out of kidsGuardianPro</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-1">
                      Ends your current parent/child session on this browser and returns to the sign-in screen. Your saved family rules and GPS history stay intact unless you delete the account.
                    </p>
                  </div>
                </div>

                {!confirmSignOut ? (
                  <button
                    type="button"
                    onClick={() => setConfirmSignOut(true)}
                    className="px-4 py-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/35 font-bold flex items-center gap-2 transition cursor-pointer"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <div className="bg-amber-950/35 border border-amber-500/40 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <span className="text-amber-200 font-medium">
                      Confirm signing out of this session?
                    </span>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setConfirmSignOut(false)}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={onSignOut}
                        className="px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold cursor-pointer"
                      >
                        Yes, Sign Out
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Danger Zone: Delete Account */}
              <div className="bg-rose-950/25 border border-rose-500/40 rounded-xl p-4 space-y-3">
                <div>
                  <h3 className="text-sm font-bold text-rose-300 flex items-center gap-2">
                    <Trash2 className="w-4 h-4 text-rose-400" />
                    <span>Delete Account Permanently</span>
                  </h3>
                  <p className="text-[11px] text-rose-200/80 mt-1 leading-relaxed">
                    Permanently deletes your kidsGuardianPro account profile, all child device settings, GPS route &amp; stop logs, camera/audio records, geofences, and local subscription data. This action cannot be undone.
                  </p>
                </div>

                {!showDeleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setShowDeleteConfirm(true)}
                    className="px-4 py-2.5 rounded-xl bg-rose-600/20 hover:bg-rose-600/35 text-rose-300 border border-rose-500/40 font-bold flex items-center gap-2 transition cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                    <span>Delete Account...</span>
                  </button>
                ) : (
                  <div className="bg-slate-950/90 border border-rose-500/50 rounded-xl p-3.5 space-y-3">
                    <div className="flex items-start gap-2 text-rose-200">
                      <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                      <p className="text-[11px]">
                        To confirm permanent account deletion, type{' '}
                        <span className="font-mono font-bold text-rose-300">DELETE</span> below:
                      </p>
                    </div>
                    <input
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="Type DELETE to confirm"
                      className="w-full bg-slate-900 border border-rose-500/40 rounded-lg px-3 py-2 text-xs text-white font-mono focus:outline-none focus:border-rose-400"
                    />
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowDeleteConfirm(false);
                          setDeleteConfirmText('');
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        disabled={deleteConfirmText.trim().toUpperCase() !== 'DELETE'}
                        onClick={onDeleteAccount}
                        className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold flex items-center gap-1.5 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Permanently Delete Account</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
