/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import {
  KidProfile,
  GeofenceZone,
  SafetyAlert,
  ScreenTimeRequest,
  BlockedSiteRequest,
  LocationPoint,
  ViewMode,
  RouteMovementRecord,
  CallLog,
  SmsMessage,
  SurroundAudioSession,
  CameraSnapshot,
  VideoRecording,
  SocialAccountConfig,
  SocialActivityItem,
  ChildFileItem,
  UserAccountProfile,
  BillingPlanId,
  ComplianceSection,
  PremiumAddOnId,
  OfflineTrackingConfig,
  AppSettings,
  AccountModalTab,
  SocialChatThread,
  SocialKeywordRule,
  DowntimeSchedule,
  AppPermission,
  EmergencyProtectionState,
  EmergencyDispatchType,
  MedicalEmergencyProfile,
  StolenDeviceState,
  IdentityMonitorItem,
} from './types';
import {
  INITIAL_EMERGENCY_PROTECTION_STATE,
  dispatchEmergencyOnServer,
  getDefaultStolenState,
  playPanicChime,
  runIdentityBreachScanOnServer,
} from './utils/emergencyEngine';
import { ScreenTimePolicyUpdates } from './components/AdvancedScreenTimePanel';
import {
  ScreenTimePreset,
  getDayAbbrev,
  isWeekendDay,
} from './utils/screenTimeEngine';
import {
  INITIAL_KIDS,
  INITIAL_GEOFENCES,
  INITIAL_SCREEN_TIME_REQUESTS,
  INITIAL_BLOCKED_SITE_REQUESTS,
  INITIAL_ALERTS,
  LEO_LOCATION_HISTORY,
  INITIAL_ROUTE_MOVEMENT_RECORDS,
  INITIAL_CALL_LOGS,
  INITIAL_SMS_MESSAGES,
  INITIAL_SURROUND_AUDIO_SESSIONS,
  INITIAL_CAMERA_SNAPSHOTS,
  INITIAL_VIDEO_RECORDINGS,
  INITIAL_SOCIAL_ACCOUNTS,
  INITIAL_SOCIAL_ACTIVITIES,
  INITIAL_SOCIAL_CHAT_THREADS,
  INITIAL_SOCIAL_KEYWORD_RULES,
  INITIAL_CHILD_FILES,
} from './data/mockData';
import { HeaderNavbar } from './components/HeaderNavbar';
import { ParentDashboard } from './components/ParentDashboard';
import { ChildDeviceSimulator } from './components/ChildDeviceSimulator';
import { AiUrlScannerModal } from './components/AiUrlScannerModal';
import { AiScreenTimeCoachModal } from './components/AiScreenTimeCoachModal';
import { AiDigestModal } from './components/AiDigestModal';
import { AddGeofenceModal } from './components/AddGeofenceModal';
import { AddChildModal } from './components/AddChildModal';
import { CameraAccessModal } from './components/CameraAccessModal';
import { ApkDownloadModal } from './components/ApkDownloadModal';
import { OnboardingFlow } from './components/OnboardingFlow';
import { PWAInstallBanner } from './components/PWAInstallBanner';
import { TrialStatusBanner } from './components/TrialStatusBanner';
import { SubscriptionPaywallModal } from './components/SubscriptionPaywallModal';
import { PaymentCheckoutModal } from './components/PaymentCheckoutModal';
import { AdminApprovalModal } from './components/AdminApprovalModal';
import { AccountSubscriptionModal } from './components/AccountSubscriptionModal';
import { SponsoredAdBanner } from './components/SponsoredAdBanner';
import { SponsoredAdGateModal, AdGateFeatureTarget } from './components/SponsoredAdGateModal';
import { PlayStoreComplianceModal } from './components/PlayStoreComplianceModal';
import { PublicLandingPage } from './components/PublicLandingPage';
import { PanicButtonModal } from './components/PanicButtonModal';
import { useSubscription } from './hooks/useSubscription';
import {
  filterGpsFix,
  GpsKalmanState,
  evaluateKidGeofences,
} from './utils/gpsRadarEngine';
import {
  connectDeviceWithKeyOnServer,
  generateDeviceConnectionKey,
  normalizePairingKey,
  regeneratePairingOnServer,
} from './utils/devicePairing';
import { Crown, ShieldCheck, X } from 'lucide-react';

const DEFAULT_APP_SETTINGS: AppSettings = {
  sosSoundAlerts: true,
  geofenceNotifications: true,
  screenTimeWarnings: true,
  weeklyAiDigestEmail: true,
  highAccuracyGpsIntervalSec: 15,
  distanceUnit: 'km',
  language: 'en',
  requireParentPin: false,
  parentPin: '1234',
  biometricQuickUnlock: true,
};

export default function App() {
  // Load state from localStorage or initial mock data
  const [kids, setKids] = useState<KidProfile[]>(() => {
    const saved = localStorage.getItem('kg_kids');
    return saved ? JSON.parse(saved) : INITIAL_KIDS;
  });

  const [geofences, setGeofences] = useState<GeofenceZone[]>(() => {
    const saved = localStorage.getItem('kg_geofences');
    return saved ? JSON.parse(saved) : INITIAL_GEOFENCES;
  });

  const [alerts, setAlerts] = useState<SafetyAlert[]>(() => {
    const saved = localStorage.getItem('kg_alerts');
    return saved ? JSON.parse(saved) : INITIAL_ALERTS;
  });

  const [pendingRequests, setPendingRequests] = useState<ScreenTimeRequest[]>(() => {
    const saved = localStorage.getItem('kg_pending_requests');
    return saved ? JSON.parse(saved) : INITIAL_SCREEN_TIME_REQUESTS;
  });

  const [pendingSiteRequests, setPendingSiteRequests] = useState<BlockedSiteRequest[]>(() => {
    const saved = localStorage.getItem('kg_pending_site_requests');
    return saved ? JSON.parse(saved) : INITIAL_BLOCKED_SITE_REQUESTS;
  });

  const [locationHistory, setLocationHistory] = useState<LocationPoint[]>(LEO_LOCATION_HISTORY);

  const [routeHistoryRecords, setRouteHistoryRecords] = useState<RouteMovementRecord[]>(() => {
    const saved = localStorage.getItem('kg_route_history');
    return saved ? JSON.parse(saved) : INITIAL_ROUTE_MOVEMENT_RECORDS;
  });

  const [callLogs, setCallLogs] = useState<CallLog[]>(() => {
    const saved = localStorage.getItem('kg_call_logs');
    return saved ? JSON.parse(saved) : INITIAL_CALL_LOGS;
  });

  const [smsMessages, setSmsMessages] = useState<SmsMessage[]>(() => {
    const saved = localStorage.getItem('kg_sms_messages');
    return saved ? JSON.parse(saved) : INITIAL_SMS_MESSAGES;
  });

  const [audioSessions, setAudioSessions] = useState<SurroundAudioSession[]>(() => {
    const saved = localStorage.getItem('kg_audio_sessions');
    return saved ? JSON.parse(saved) : INITIAL_SURROUND_AUDIO_SESSIONS;
  });

  const [snapshots, setSnapshots] = useState<CameraSnapshot[]>(() => {
    const saved = localStorage.getItem('kg_camera_snapshots');
    return saved ? JSON.parse(saved) : INITIAL_CAMERA_SNAPSHOTS;
  });

  const [videoRecordings, setVideoRecordings] = useState<VideoRecording[]>(() => {
    const saved = localStorage.getItem('kg_video_recordings');
    return saved ? JSON.parse(saved) : INITIAL_VIDEO_RECORDINGS;
  });

  const [socialAccounts, setSocialAccounts] = useState<SocialAccountConfig[]>(() => {
    const saved = localStorage.getItem('kg_social_accounts');
    return saved ? JSON.parse(saved) : INITIAL_SOCIAL_ACCOUNTS;
  });

  const [socialActivities, setSocialActivities] = useState<SocialActivityItem[]>(() => {
    const saved = localStorage.getItem('kg_social_activities');
    return saved ? JSON.parse(saved) : INITIAL_SOCIAL_ACTIVITIES;
  });

  const [socialChatThreads, setSocialChatThreads] = useState<SocialChatThread[]>(() => {
    const saved = localStorage.getItem('kg_social_chat_threads');
    return saved ? JSON.parse(saved) : INITIAL_SOCIAL_CHAT_THREADS;
  });

  const [socialKeywordRules, setSocialKeywordRules] = useState<SocialKeywordRule[]>(() => {
    const saved = localStorage.getItem('kg_social_keyword_rules');
    return saved ? JSON.parse(saved) : INITIAL_SOCIAL_KEYWORD_RULES;
  });

  const [childFiles, setChildFiles] = useState<ChildFileItem[]>(() => {
    const saved = localStorage.getItem('kg_child_files');
    return saved ? JSON.parse(saved) : INITIAL_CHILD_FILES;
  });

  const [userProfile, setUserProfile] = useState<UserAccountProfile | null>(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('kg_user_profile');
      return saved ? JSON.parse(saved) : null;
    }
    return null;
  });

  const [appSettings, setAppSettings] = useState<AppSettings>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('kg_app_settings');
        if (saved) return { ...DEFAULT_APP_SETTINGS, ...JSON.parse(saved) };
      } catch {
        // fallback to default
      }
    }
    return DEFAULT_APP_SETTINGS;
  });

  const [showPublicSite, setShowPublicSite] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (
        params.has('setup') ||
        params.has('onboarding') ||
        params.has('install') ||
        params.has('apk') ||
        params.has('download') ||
        params.has('role') ||
        params.has('pair') ||
        params.has('console')
      ) {
        return false;
      }
      return localStorage.getItem('kg_onboarding_completed') !== 'true';
    }
    return true;
  });

  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('setup') || params.has('onboarding')) return true;
    }
    return false;
  });

  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      if (params.has('pair')) return 'child';
      const urlRole = params.get('role');
      if (urlRole === 'child' || urlRole === 'parent') return urlRole;
      const savedRole = localStorage.getItem('kg_device_role') as ViewMode | null;
      if (savedRole === 'child' || savedRole === 'parent') return savedRole;
    }
    return 'parent';
  });

  const [dashboardTab, setDashboardTab] = useState<
    | 'overview'
    | 'screentime'
    | 'content'
    | 'location'
    | 'insights'
    | 'surround_comms'
    | 'social_media'
    | 'files'
    | 'emergency_shield'
  >('overview');

  const [selectedKidId, setSelectedKidId] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlKid = params.get('kid');
      if (urlKid) return urlKid;
    }
    return 'leo';
  });

  // Simulation & GPS Activity Recording State
  const [isSimulating, setIsSimulating] = useState(false);
  const [usingRealLocation, setUsingRealLocation] = useState(false);
  const [autoRecordGps, setAutoRecordGps] = useState(true);
  const [activeSosAlert, setActiveSosAlert] = useState<SafetyAlert | null>(null);
  const kidsRef = useRef<KidProfile[]>(kids);
  const geofencesRef = useRef<GeofenceZone[]>(geofences);
  const geoWatchIdRef = useRef<number | null>(null);
  const gpsFilterStateRef = useRef<Record<string, GpsKalmanState>>({});
  const simHeadingRef = useRef<Record<string, number>>({});
  const geofenceOccupancyRef = useRef<Map<string, 'inside' | 'outside'>>(new Map());
  const [gmpQuotaExceeded, setGmpQuotaExceeded] = useState(false);

  useEffect(() => {
    const onQuotaExceeded = () => setGmpQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuotaExceeded);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuotaExceeded);
  }, []);

  useEffect(() => {
    kidsRef.current = kids;
  }, [kids]);

  useEffect(() => {
    geofencesRef.current = geofences;
  }, [geofences]);

  // Modals
  const [isAiScannerOpen, setIsAiScannerOpen] = useState(false);
  const [isAiCoachOpen, setIsAiCoachOpen] = useState(false);
  const [isAiDigestOpen, setIsAiDigestOpen] = useState(false);
  const [isAddGeofenceOpen, setIsAddGeofenceOpen] = useState(false);
  const [editingGeofence, setEditingGeofence] = useState<GeofenceZone | null>(null);
  const [pickedGeofenceCoords, setPickedGeofenceCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [isPickingGeofenceOnMap, setIsPickingGeofenceOnMap] = useState(false);
  const [isAddChildOpen, setIsAddChildOpen] = useState(false);
  const [pendingChildPairKey, setPendingChildPairKey] = useState<string>(() => {
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('pair') || '';
    }
    return '';
  });
  const [isCameraModalOpen, setIsCameraModalOpen] = useState(false);
  const [isApkModalOpen, setIsApkModalOpen] = useState(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.has('install') || params.has('apk') || params.has('download');
    }
    return false;
  });

  // Subscription, 7-Day Trial, Ad-Supported Pass & Admin Payment/Grant State
  const {
    subscription,
    effectiveStatus,
    trialTimeRemaining,
    hasPremiumAccess,
    hasFullPremiumAccess,
    isAdSupportedMode,
    isSubmittingPayment,
    paymentRequests,
    pendingApprovalRequest,
    pendingRequestsCount,
    customerGrants,
    ensureTrialStartedForNewUser,
    simulateState,
    submitPaymentForApproval,
    approvePaymentRequest,
    declinePaymentRequest,
    grantCustomerPremium,
    revokeCustomerGrant,
    reactivateCustomerGrant,
    activateFreeAdSupportedPlan,
    activateAdSupportedPass,
    dismissWelcomeBanner,
    resetTrial,
  } = useSubscription(userProfile);

  const [isPaywallOpen, setIsPaywallOpen] = useState(false);
  const [paywallFeatureContext, setPaywallFeatureContext] = useState<string | null>(null);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [checkoutPlanId, setCheckoutPlanId] = useState<BillingPlanId>('annual');
  const [checkoutAddOns, setCheckoutAddOns] = useState<PremiumAddOnId[]>([]);
  const [isAdminApprovalOpen, setIsAdminApprovalOpen] = useState(false);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [profileModalTab, setProfileModalTab] = useState<AccountModalTab>('profile');
  const [adGateTarget, setAdGateTarget] = useState<AdGateFeatureTarget | null>(null);
  const [isPanicModalOpen, setIsPanicModalOpen] = useState(false);
  const [emergencyState, setEmergencyState] = useState<EmergencyProtectionState>(() => {
    if (typeof window !== 'undefined') {
      try {
        const saved = localStorage.getItem('kg_emergency_protection');
        if (saved) return JSON.parse(saved) as EmergencyProtectionState;
      } catch {
        // fallback to default
      }
    }
    return INITIAL_EMERGENCY_PROTECTION_STATE;
  });
  const [complianceSection, setComplianceSection] = useState<ComplianceSection | null>(() => {
    if (typeof window !== 'undefined') {
      const legal = new URLSearchParams(window.location.search).get('legal');
      if (
        legal === 'privacy' ||
        legal === 'safety' ||
        legal === 'data_safety' ||
        legal === 'terms' ||
        legal === 'deletion' ||
        legal === 'checklist'
      ) {
        return legal;
      }
    }
    return null;
  });

  const handleOpenUpgradeModal = (featureName?: string) => {
    if (effectiveStatus === 'pending_approval') {
      setIsCheckoutOpen(true);
      return;
    }
    setPaywallFeatureContext(featureName || null);
    setIsPaywallOpen(true);
  };

  const handleSubscribePlan = (planId: BillingPlanId, addOnIds: PremiumAddOnId[] = []) => {
    setCheckoutPlanId(planId);
    setCheckoutAddOns(addOnIds);
    setIsPaywallOpen(false);
    setIsCheckoutOpen(true);
  };

  // Camera is Pro/Trial only (removed from Free With Ads tier)
  const handleRequestCameraAccess = () => {
    const isProOrTrial =
      effectiveStatus === 'trial' || (effectiveStatus === 'premium' && !isAdSupportedMode);
    if (isProOrTrial) {
      setIsCameraModalOpen(true);
      return;
    }
    handleOpenUpgradeModal('Live Camera & Video Check-In (Pro Plan)');
  };

  // Provoke Surrounding Sounds with Sponsor Ads when expired or in Ad-Supported mode; instant open on trial/ad-free premium
  const handleRequestSurroundSoundAccess = () => {
    const isAdFreeOrTrial =
      effectiveStatus === 'trial' || (effectiveStatus === 'premium' && !isAdSupportedMode);
    if (isAdFreeOrTrial) {
      setViewMode('parent');
      setDashboardTab('surround_comms');
      return;
    }
    setAdGateTarget('surround_sound');
  };

  const handleAdGateCompleted = (_target: AdGateFeatureTarget) => {
    activateAdSupportedPass();
    setAdGateTarget(null);
    setViewMode('parent');
    setDashboardTab('surround_comms');
  };

  // Save changes to localStorage
  useEffect(() => {
    localStorage.setItem('kg_kids', JSON.stringify(kids));
  }, [kids]);

  useEffect(() => {
    localStorage.setItem('kg_geofences', JSON.stringify(geofences));
  }, [geofences]);

  useEffect(() => {
    try {
      localStorage.setItem('kg_emergency_protection', JSON.stringify(emergencyState));
    } catch {
      // ignore storage errors
    }
  }, [emergencyState]);

  useEffect(() => {
    localStorage.setItem('kg_alerts', JSON.stringify(alerts));
  }, [alerts]);

  useEffect(() => {
    localStorage.setItem('kg_pending_requests', JSON.stringify(pendingRequests));
  }, [pendingRequests]);

  useEffect(() => {
    localStorage.setItem('kg_pending_site_requests', JSON.stringify(pendingSiteRequests));
  }, [pendingSiteRequests]);

  useEffect(() => {
    localStorage.setItem('kg_route_history', JSON.stringify(routeHistoryRecords));
  }, [routeHistoryRecords]);

  useEffect(() => {
    localStorage.setItem('kg_call_logs', JSON.stringify(callLogs));
  }, [callLogs]);

  useEffect(() => {
    localStorage.setItem('kg_sms_messages', JSON.stringify(smsMessages));
  }, [smsMessages]);

  useEffect(() => {
    try {
      localStorage.setItem('kg_audio_sessions', JSON.stringify(audioSessions));
    } catch {
      // Fallback: strip large inline audio data URLs if browser quota is exceeded
      try {
        const compact = audioSessions.map(({ audioUrl: _omit, ...rest }) => rest);
        localStorage.setItem('kg_audio_sessions', JSON.stringify(compact));
      } catch {
        // Ignore storage errors silently
      }
    }
  }, [audioSessions]);

  useEffect(() => {
    localStorage.setItem('kg_social_accounts', JSON.stringify(socialAccounts));
  }, [socialAccounts]);

  useEffect(() => {
    localStorage.setItem('kg_social_activities', JSON.stringify(socialActivities));
  }, [socialActivities]);

  useEffect(() => {
    localStorage.setItem('kg_social_chat_threads', JSON.stringify(socialChatThreads));
  }, [socialChatThreads]);

  useEffect(() => {
    localStorage.setItem('kg_social_keyword_rules', JSON.stringify(socialKeywordRules));
  }, [socialKeywordRules]);

  useEffect(() => {
    localStorage.setItem('kg_child_files', JSON.stringify(childFiles));
  }, [childFiles]);

  useEffect(() => {
    localStorage.setItem('kg_camera_snapshots', JSON.stringify(snapshots));
  }, [snapshots]);

  useEffect(() => {
    localStorage.setItem('kg_video_recordings', JSON.stringify(videoRecordings));
  }, [videoRecordings]);

  useEffect(() => {
    localStorage.setItem('kg_app_settings', JSON.stringify(appSettings));
  }, [appSettings]);

  const handleUpdateProfile = (updated: UserAccountProfile) => {
    setUserProfile(updated);
    localStorage.setItem('kg_user_profile', JSON.stringify(updated));
    localStorage.setItem('kg_device_role', updated.deviceRole);
    setViewMode(updated.deviceRole);
  };

  const handleUpdateAppSettings = (partial: Partial<AppSettings>) => {
    setAppSettings((prev) => ({ ...prev, ...partial }));
  };

  const handleUpdateKidProfile = (
    kidId: string,
    updates: { name: string; age: number; avatar: string; dailyLimitMinutes: number }
  ) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              name: updates.name,
              age: updates.age,
              avatar: updates.avatar,
              screenTime: {
                ...k.screenTime,
                dailyLimitMinutes: updates.dailyLimitMinutes,
              },
            }
          : k
      )
    );
  };

  const handleRemoveKidProfile = (kidId: string) => {
    setKids((prev) => {
      if (prev.length <= 1) return prev;
      const filtered = prev.filter((k) => k.id !== kidId);
      if (selectedKidId === kidId && filtered.length > 0) {
        setSelectedKidId(filtered[0].id);
      }
      return filtered;
    });
  };

  const handleExportFamilyData = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      appName: 'kidsGuardianPro',
      userProfile,
      appSettings,
      kids,
      geofences,
      routeHistoryRecords,
      alerts,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `kidsGuardianPro-backup-${new Date().toISOString().split('T')[0]}.json`;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => {
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }, 500);
  };

  const handleClearAllAlerts = () => {
    setAlerts((prev) => prev.map((a) => ({ ...a, read: true })));
    setActiveSosAlert(null);
  };

  const handleSignOut = () => {
    localStorage.setItem('kg_onboarding_completed', 'false');
    localStorage.removeItem('kg_user_profile');
    setIsProfileModalOpen(false);
    setIsPaywallOpen(false);
    setIsCheckoutOpen(false);
    setIsAdminApprovalOpen(false);
    setIsCameraModalOpen(false);
    setIsApkModalOpen(false);
    setUserProfile(null);
    setIsOnboardingOpen(false);
    setShowPublicSite(true);
  };

  const handleDeleteAccount = () => {
    const currentIdentifier = userProfile?.identifier;
    if (currentIdentifier) {
      fetch('/api/account/delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ identifier: currentIdentifier }),
      }).catch(() => {});
    }
    const keysToRemove = [
      'kg_kids',
      'kg_geofences',
      'kg_alerts',
      'kg_pending_requests',
      'kg_pending_site_requests',
      'kg_route_history',
      'kg_call_logs',
      'kg_sms_messages',
      'kg_audio_sessions',
      'kg_camera_snapshots',
      'kg_video_recordings',
      'kg_social_accounts',
      'kg_social_activities',
      'kg_social_chat_threads',
      'kg_social_keyword_rules',
      'kg_child_files',
      'kg_user_profile',
      'kg_onboarding_completed',
      'kg_device_role',
      'kg_app_settings',
      'kg_subscription_state',
      'kg_payment_requests',
      'kg_customer_grants',
    ];
    keysToRemove.forEach((k) => localStorage.removeItem(k));

    setKids(INITIAL_KIDS);
    setGeofences(INITIAL_GEOFENCES);
    setAlerts(INITIAL_ALERTS);
    setPendingRequests(INITIAL_SCREEN_TIME_REQUESTS);
    setPendingSiteRequests(INITIAL_BLOCKED_SITE_REQUESTS);
    setLocationHistory(LEO_LOCATION_HISTORY);
    setRouteHistoryRecords(INITIAL_ROUTE_MOVEMENT_RECORDS);
    setCallLogs(INITIAL_CALL_LOGS);
    setSmsMessages(INITIAL_SMS_MESSAGES);
    setAudioSessions(INITIAL_SURROUND_AUDIO_SESSIONS);
    setSnapshots(INITIAL_CAMERA_SNAPSHOTS);
    setVideoRecordings(INITIAL_VIDEO_RECORDINGS);
    setSocialAccounts(INITIAL_SOCIAL_ACCOUNTS);
    setSocialActivities(INITIAL_SOCIAL_ACTIVITIES);
    setSocialChatThreads(INITIAL_SOCIAL_CHAT_THREADS);
    setSocialKeywordRules(INITIAL_SOCIAL_KEYWORD_RULES);
    setChildFiles(INITIAL_CHILD_FILES);
    setAppSettings(DEFAULT_APP_SETTINGS);
    setSelectedKidId('leo');
    setActiveSosAlert(null);
    resetTrial();

    setIsProfileModalOpen(false);
    setIsPaywallOpen(false);
    setIsCheckoutOpen(false);
    setIsAdminApprovalOpen(false);
    setIsCameraModalOpen(false);
    setIsApkModalOpen(false);
    setUserProfile(null);
    setViewMode('parent');
    setIsOnboardingOpen(false);
    setShowPublicSite(true);
  };

  const handleTakeSnapshot = (newSnapshot: CameraSnapshot) => {
    setSnapshots((prev) => [newSnapshot, ...prev]);
    // Also create safety alert for parent
    const newAlert: SafetyAlert = {
      id: `alert-cam-${Date.now()}`,
      kidId: newSnapshot.kidId,
      kidName: kids.find((k) => k.id === newSnapshot.kidId)?.name || 'Child',
      severity: 'info',
      title: 'New Remote Camera Snapshot Recorded',
      description: `Camera snapshot captured: "${newSnapshot.caption}" at ${newSnapshot.locationAddress}. AI Safety Index: ${newSnapshot.aiSafetyAnalysis.safetyScore}%`,
      timestamp: 'Just now',
      read: false,
      category: 'system',
    };
    setAlerts((prev) => [newAlert, ...prev]);
  };

  const handleDeleteSnapshot = (id: string) => {
    setSnapshots((prev) => prev.filter((s) => s.id !== id));
  };

  const handleSaveVideoRecording = (newRecording: VideoRecording) => {
    setVideoRecordings((prev) => [newRecording, ...prev]);
    const newAlert: SafetyAlert = {
      id: `alert-vid-${Date.now()}`,
      kidId: newRecording.kidId,
      kidName: kids.find((k) => k.id === newRecording.kidId)?.name || 'Child',
      severity: 'info',
      title: 'New Video Clip Recorded',
      description: `Video recording saved (${newRecording.durationSeconds}s): "${newRecording.caption}" at ${newRecording.locationAddress}. AI Safety Index: ${newRecording.aiSafetyAnalysis.safetyScore}%`,
      timestamp: 'Just now',
      read: false,
      category: 'system',
    };
    setAlerts((prev) => [newAlert, ...prev]);
  };

  const handleDeleteVideoRecording = (id: string) => {
    setVideoRecordings((prev) => prev.filter((v) => v.id !== id));
  };

  // Seed initial geofence occupancy once & evaluate on geofence edits
  useEffect(() => {
    const evalOut = evaluateKidGeofences(
      kidsRef.current,
      geofences,
      geofenceOccupancyRef.current,
      false
    );
    const hasStatusDiff = evalOut.updatedKids.some(
      (uk, i) => uk.currentLocation.status !== kidsRef.current[i]?.currentLocation.status
    );
    if (hasStatusDiff) {
      setKids(evalOut.updatedKids);
    }
  }, [geofences]);

  // GPS Movement Simulator & Kalman-Filtered Auto-Recorder across ALL family devices
  useEffect(() => {
    if (!isSimulating && !autoRecordGps) return;
    const intervalMs = isSimulating
      ? 2500
      : Math.max(5000, (appSettings.highAccuracyGpsIntervalSec || 15) * 1000);

    const interval = setInterval(() => {
      const nowMs = Date.now();
      const nowStr = new Date(nowMs).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      });
      const todayStr = new Date(nowMs).toISOString().split('T')[0];
      const currentKids = kidsRef.current;
      const newRecords: RouteMovementRecord[] = [];
      let selectedLocationEntry: LocationPoint | null = null;

      const movedKids = currentKids.map((k) => {
        // Keep real hardware GPS coordinates intact while watchPosition is active for the selected device
        if (usingRealLocation && k.id === selectedKidId && !isSimulating) {
          const snapshotRec: RouteMovementRecord = {
            id: `mov-${nowMs}-${k.id}-${Math.random().toString(36).substring(2, 6)}`,
            kidId: k.id,
            timestamp: nowStr,
            date: todayStr,
            recordedAtMs: nowMs,
            lat: k.currentLocation.lat,
            lng: k.currentLocation.lng,
            speedKmH: k.currentLocation.speedKmH ?? 0,
            headingDeg: k.currentLocation.headingDeg,
            locationName: `${k.currentLocation.address.split(',')[0]} (Live GPS Lock)`,
            activity: (k.currentLocation.speedKmH ?? 0) > 1.2 ? 'walking' : 'stationary',
            batteryLevel: k.batteryLevel,
            accuracyMeters: k.currentLocation.accuracyMeters ?? 6,
            signalQuality: 'RTK/GNSS High',
          };
          newRecords.push(snapshotRec);
          return k;
        }

        const stepMeters = isSimulating ? 26 : k.isOnline ? 7 : 2;
        const prevHdg =
          simHeadingRef.current[k.id] ??
          k.currentLocation.headingDeg ??
          (k.id === 'leo' ? 38 : k.id === 'maya' ? 134 : 75);
        // Smooth gentle course turn (-14° to +14°) so device trails show clear direction of travel
        const nextHdg = ((prevHdg + (Math.random() - 0.5) * 28) % 360 + 360) % 360;
        simHeadingRef.current[k.id] = nextHdg;
        const hdgRad = (nextHdg * Math.PI) / 180;
        const latMetersPerDeg = 111320;
        const lngMetersPerDeg = Math.max(20000, 111320 * Math.cos((k.currentLocation.lat * Math.PI) / 180));
        const rawLat = k.currentLocation.lat + (Math.cos(hdgRad) * stepMeters) / latMetersPerDeg;
        const rawLng = k.currentLocation.lng + (Math.sin(hdgRad) * stepMeters) / lngMetersPerDeg;
        const rawAcc = k.isOnline ? Math.floor(4 + Math.random() * 5) : k.offlineTracking?.accuracyMeters || 22;

        const filtered = filterGpsFix(
          gpsFilterStateRef.current[k.id],
          rawLat,
          rawLng,
          rawAcc,
          nowMs,
          k.isOnline,
          isSimulating ? stepMeters / Math.max(1, intervalMs / 1000) : undefined,
          nextHdg
        );
        gpsFilterStateRef.current[k.id] = filtered.nextState;

        const speed = k.isOnline || isSimulating ? filtered.speedKmH : 0;
        const activity: RouteMovementRecord['activity'] =
          speed > 18 ? 'driving' : speed > 10 ? 'cycling' : speed > 1.2 ? 'walking' : 'stationary';

        const sourceTag = k.isOnline
          ? isSimulating
            ? 'Kalman Sim GPS'
            : 'Auto-Recorded GPS'
          : k.offlineTracking?.signalSource || 'Offline BLE Mesh';

        const newRecord: RouteMovementRecord = {
          id: `mov-${nowMs}-${k.id}-${Math.random().toString(36).substring(2, 6)}`,
          kidId: k.id,
          timestamp: nowStr,
          date: todayStr,
          recordedAtMs: nowMs,
          lat: filtered.lat,
          lng: filtered.lng,
          speedKmH: speed,
          headingDeg: filtered.headingDeg,
          locationName: `${k.currentLocation.address.split(',')[0]} (${sourceTag})`,
          activity,
          batteryLevel: k.batteryLevel,
          accuracyMeters: filtered.accuracyMeters,
          signalQuality: filtered.signalQuality,
          isFilteredOutlier: filtered.isFilteredOutlier,
        };
        newRecords.push(newRecord);

        if (k.id === selectedKidId) {
          selectedLocationEntry = {
            time: nowStr,
            locationName: `En Route near ${k.currentLocation.address.split(',')[0]}`,
            lat: filtered.lat,
            lng: filtered.lng,
            activity: `Recorded ${activity} at ${speed} km/h (${sourceTag}, ±${filtered.accuracyMeters}m)`,
          };
        }

        return {
          ...k,
          currentLocation: {
            ...k.currentLocation,
            lat: filtered.lat,
            lng: filtered.lng,
            speedKmH: speed,
            headingDeg: filtered.headingDeg ?? k.currentLocation.headingDeg,
            accuracyMeters: filtered.accuracyMeters,
            lastUpdated: k.isOnline ? `GPS Logged (${nowStr})` : `Mesh Logged (${nowStr})`,
          },
        };
      });

      const evalOut = evaluateKidGeofences(
        movedKids,
        geofencesRef.current,
        geofenceOccupancyRef.current,
        appSettings.geofenceNotifications
      );

      setKids(evalOut.updatedKids);
      if (evalOut.triggeredAlerts.length > 0) {
        setAlerts((prevAlerts) => [...evalOut.triggeredAlerts, ...prevAlerts].slice(0, 100));
      }
      if (newRecords.length > 0) {
        setRouteHistoryRecords((prevRecs) => [...newRecords, ...prevRecs].slice(0, 200));
      }
      if (selectedLocationEntry) {
        setLocationHistory((prevLocs) => [selectedLocationEntry!, ...prevLocs].slice(0, 15));
      }
    }, intervalMs);

    return () => clearInterval(interval);
  }, [
    isSimulating,
    autoRecordGps,
    usingRealLocation,
    selectedKidId,
    appSettings.highAccuracyGpsIntervalSec,
    appSettings.geofenceNotifications,
  ]);

  // Clean up real geolocation watcher on unmount
  useEffect(() => {
    return () => {
      if (geoWatchIdRef.current !== null && navigator.geolocation) {
        navigator.geolocation.clearWatch(geoWatchIdRef.current);
      }
    };
  }, []);

  // Capture & log a GPS waypoint snapshot across every registered device onto the map
  const handleCaptureAllDevicesGps = () => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const todayStr = new Date().toISOString().split('T')[0];
    const snapshotRecords: RouteMovementRecord[] = kids.map((k) => ({
      id: `cap-${Date.now()}-${k.id}-${Math.random().toString(36).substring(2, 5)}`,
      kidId: k.id,
      timestamp: nowStr,
      date: todayStr,
      recordedAtMs: Date.now(),
      lat: k.currentLocation.lat,
      lng: k.currentLocation.lng,
      speedKmH: 0,
      locationName: `${k.currentLocation.address.split(',')[0]} (${k.isOnline ? 'Manual GPS Pin' : 'Offline Mesh Pin'})`,
      activity: 'stationary',
      batteryLevel: k.batteryLevel,
      accuracyMeters: k.isOnline ? 5 : k.offlineTracking?.accuracyMeters || 20,
    }));
    setRouteHistoryRecords((prev) => [...snapshotRecords, ...prev].slice(0, 200));
    setKids((prev) =>
      prev.map((k) => ({
        ...k,
        currentLocation: {
          ...k.currentLocation,
          lastUpdated: `Pinned at ${nowStr}`,
        },
      }))
    );
  };

  const handleClearGpsHistory = (kidId?: string) => {
    if (!kidId) {
      setRouteHistoryRecords([]);
      return;
    }
    setRouteHistoryRecords((prev) => prev.filter((r) => r.kidId !== kidId));
  };

  // Real Browser Geolocation helper (pins & records ongoing GPS activity onto the map)
  const handleUseRealLocation = () => {
    if (!navigator.geolocation) {
      setAlerts((prev) => [
        {
          id: `alert-gps-${Date.now()}`,
          kidId: selectedKidId as any,
          kidName: kids.find((k) => k.id === selectedKidId)?.name || 'Device',
          severity: 'info',
          title: 'GPS Sensor Unavailable',
          description: 'Geolocation is not supported in this browser or WebView context.',
          timestamp: 'Just now',
          read: false,
          category: 'system',
        },
        ...prev,
      ]);
      return;
    }

    if (usingRealLocation && geoWatchIdRef.current !== null) {
      navigator.geolocation.clearWatch(geoWatchIdRef.current);
      geoWatchIdRef.current = null;
      setUsingRealLocation(false);
      return;
    }

    const recordHardwareFix = (pos: GeolocationPosition) => {
      const { latitude, longitude, accuracy, speed, heading } = pos.coords;
      const nowMs = Date.now();
      const nowStr = new Date(nowMs).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const todayStr = new Date(nowMs).toISOString().split('T')[0];

      const filtered = filterGpsFix(
        gpsFilterStateRef.current[selectedKidId],
        latitude,
        longitude,
        accuracy || 8,
        nowMs,
        true,
        speed,
        heading
      );
      gpsFilterStateRef.current[selectedKidId] = filtered.nextState;

      const activity: RouteMovementRecord['activity'] =
        filtered.speedKmH > 18
          ? 'driving'
          : filtered.speedKmH > 10
          ? 'cycling'
          : filtered.speedKmH > 1.2
          ? 'walking'
          : 'stationary';

      setUsingRealLocation(true);
      setKids((prevKids) => {
        const updated = prevKids.map((k) =>
          k.id === selectedKidId
            ? {
                ...k,
                currentLocation: {
                  ...k.currentLocation,
                  lat: filtered.lat,
                  lng: filtered.lng,
                  speedKmH: filtered.speedKmH,
                  headingDeg: filtered.headingDeg ?? k.currentLocation.headingDeg,
                  accuracyMeters: filtered.accuracyMeters,
                  address: `Live Device GPS (${filtered.lat.toFixed(5)}, ${filtered.lng.toFixed(5)})`,
                  lastUpdated: `Live GPS (${nowStr})`,
                },
              }
            : k
        );
        const evalOut = evaluateKidGeofences(
          updated,
          geofencesRef.current,
          geofenceOccupancyRef.current,
          appSettings.geofenceNotifications
        );
        if (evalOut.triggeredAlerts.length > 0) {
          setAlerts((prevAlerts) => [...evalOut.triggeredAlerts, ...prevAlerts].slice(0, 100));
        }
        return evalOut.updatedKids;
      });

      const targetKid = kidsRef.current.find((k) => k.id === selectedKidId) || kidsRef.current[0];
      const hwRecord: RouteMovementRecord = {
        id: `gps-${nowMs}-${Math.random().toString(36).substring(2, 6)}`,
        kidId: selectedKidId as any,
        timestamp: nowStr,
        date: todayStr,
        recordedAtMs: nowMs,
        lat: filtered.lat,
        lng: filtered.lng,
        speedKmH: filtered.speedKmH,
        headingDeg: filtered.headingDeg,
        locationName: `Hardware GPS Fix (${filtered.lat.toFixed(4)}, ${filtered.lng.toFixed(4)})`,
        activity,
        batteryLevel: targetKid?.batteryLevel ?? 100,
        accuracyMeters: filtered.accuracyMeters,
        signalQuality: filtered.signalQuality,
        isFilteredOutlier: filtered.isFilteredOutlier,
      };
      setRouteHistoryRecords((prev) => [hwRecord, ...prev].slice(0, 200));
    };

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        recordHardwareFix(pos);
        if (geoWatchIdRef.current === null) {
          geoWatchIdRef.current = navigator.geolocation.watchPosition(
            (watchPos) => recordHardwareFix(watchPos),
            (watchErr) => console.warn('Geolocation watch error:', watchErr),
            { enableHighAccuracy: true, maximumAge: 5000, timeout: 15000 }
          );
        }
      },
      (err) => {
        console.warn('Geolocation error:', err);
        setAlerts((prev) => [
          {
            id: `alert-gps-${Date.now()}`,
            kidId: selectedKidId as any,
            kidName: kids.find((k) => k.id === selectedKidId)?.name || 'Device',
            severity: 'warning',
            title: 'Location Permission Prompted',
            description: 'Could not access hardware GPS. Please allow Location permission in Android Settings → App Permissions.',
            timestamp: 'Just now',
            read: false,
            category: 'system',
          },
          ...prev,
        ]);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  // Quick Action Toggles
  const selectedKid = kids.find((k) => k.id === selectedKidId) || kids[0];

  const handleToggleKidLock = (kidId: string) => {
    setKids((prev) =>
      prev.map((k) => (k.id === kidId ? { ...k, isDeviceLocked: !k.isDeviceLocked } : k))
    );
  };

  const handleToggleKidInternet = (kidId: string) => {
    setKids((prev) =>
      prev.map((k) => (k.id === kidId ? { ...k, isInternetPaused: !k.isInternetPaused } : k))
    );
  };

  const allLocked = kids.every((k) => k.isDeviceLocked);
  const allPaused = kids.every((k) => k.isInternetPaused);

  const handleToggleAllLock = () => {
    const nextState = !allLocked;
    setKids((prev) => prev.map((k) => ({ ...k, isDeviceLocked: nextState })));
  };

  const handleToggleAllInternet = () => {
    const nextState = !allPaused;
    setKids((prev) => prev.map((k) => ({ ...k, isInternetPaused: nextState })));
  };

  const handleUpdateCategoryLimit = (kidId: string, category: string, newLimitMinutes: number) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const updatedCats = k.screenTime.categories.map((c) =>
          c.category === category ? { ...c, limitMinutes: newLimitMinutes } : c
        );
        const newTotalLimit = updatedCats.reduce((acc, c) => acc + c.limitMinutes, 0);
        return {
          ...k,
          screenTime: {
            ...k.screenTime,
            dailyLimitMinutes: newTotalLimit,
            categories: updatedCats,
          },
        };
      })
    );
  };

  const handleApplyRecommendedLimits = (kidId: string, totalLimitMinutes: number, categoryBreakdown: any[]) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const updatedCats = k.screenTime.categories.map((c) => {
          const match = categoryBreakdown.find((b: any) => b.category.toLowerCase().includes(c.category.toLowerCase()));
          return match ? { ...c, limitMinutes: match.limitMinutes } : c;
        });
        return {
          ...k,
          screenTime: {
            ...k.screenTime,
            dailyLimitMinutes: totalLimitMinutes,
            categories: updatedCats,
          },
        };
      })
    );
  };

  const handleUpdateScreenTimePolicy = (kidId: string, updates: ScreenTimePolicyUpdates) => {
    const todayIsWeekend = isWeekendDay(getDayAbbrev(new Date()));
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const nextWeekday = updates.weekdayLimitMinutes ?? k.screenTime.weekdayLimitMinutes ?? k.screenTime.dailyLimitMinutes;
        const nextWeekend = updates.weekendLimitMinutes ?? k.screenTime.weekendLimitMinutes ?? Math.min(480, k.screenTime.dailyLimitMinutes + 60);
        const syncedDaily = todayIsWeekend ? nextWeekend : nextWeekday;
        return {
          ...k,
          screenTime: {
            ...k.screenTime,
            ...updates,
            dailyLimitMinutes: syncedDaily,
          },
        };
      })
    );
  };

  const handleApplyScreenTimePreset = (kidId: string, preset: ScreenTimePreset) => {
    const todayIsWeekend = isWeekendDay(getDayAbbrev(new Date()));
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const updatedCats = k.screenTime.categories.map((c) => {
          const matchedLimit = preset.categoryLimits[c.category];
          return matchedLimit !== undefined ? { ...c, limitMinutes: matchedLimit } : c;
        });
        return {
          ...k,
          screenTime: {
            ...k.screenTime,
            dailyLimitMinutes: todayIsWeekend ? preset.weekendLimitMinutes : preset.weekdayLimitMinutes,
            weekdayLimitMinutes: preset.weekdayLimitMinutes,
            weekendLimitMinutes: preset.weekendLimitMinutes,
            exemptEducationalFromTotal: preset.exemptEducationalFromTotal,
            windDownMinutesBeforeBed: preset.windDownMinutesBeforeBed,
            activePresetId: preset.id,
            categories: updatedCats,
          },
        };
      })
    );
  };

  const handleUpsertSchedule = (kidId: string, schedule: DowntimeSchedule) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const exists = k.schedules.some((s) => s.id === schedule.id);
        const updatedSchedules = exists
          ? k.schedules.map((s) => (s.id === schedule.id ? schedule : s))
          : [...k.schedules, schedule];
        return {
          ...k,
          schedules: updatedSchedules,
        };
      })
    );
  };

  const handleDeleteSchedule = (kidId: string, scheduleId: string) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? { ...k, schedules: k.schedules.filter((s) => s.id !== scheduleId) }
          : k
      )
    );
  };

  const handleToggleScheduleActive = (kidId: string, scheduleId: string) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              schedules: k.schedules.map((s) =>
                s.id === scheduleId ? { ...s, isActive: !s.isActive } : s
              ),
            }
          : k
      )
    );
  };

  const handleUpdateAppRule = (kidId: string, appId: string, updates: Partial<AppPermission>) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              installedApps: k.installedApps.map((a) =>
                a.id === appId ? { ...a, ...updates } : a
              ),
            }
          : k
      )
    );
  };

  const handleToggleContentFilter = (kidId: string, filterId: string) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const updatedCats = k.contentFilters.blockedCategories.map((c) =>
          c.id === filterId ? { ...c, isBlocked: !c.isBlocked } : c
        );
        return {
          ...k,
          contentFilters: {
            ...k.contentFilters,
            blockedCategories: updatedCats,
          },
        };
      })
    );
  };

  const handleToggleAppStatus = (kidId: string, appId: string, newStatus: 'allowed' | 'time_limited' | 'blocked') => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const updatedApps = k.installedApps.map((a) => (a.id === appId ? { ...a, status: newStatus } : a));
        return {
          ...k,
          installedApps: updatedApps,
        };
      })
    );
  };

  // Screen time & site request handlers
  const handleRequestExtraTime = (request: Omit<ScreenTimeRequest, 'id' | 'timestamp' | 'status'>) => {
    const newReq: ScreenTimeRequest = {
      ...request,
      id: 'req-' + Date.now(),
      timestamp: 'Just now',
      status: 'pending',
    };
    setPendingRequests((prev) => [newReq, ...prev]);
  };

  const handleRequestBlockedSite = (request: Omit<BlockedSiteRequest, 'id' | 'timestamp' | 'status'>) => {
    const newReq: BlockedSiteRequest = {
      ...request,
      id: 'site-req-' + Date.now(),
      timestamp: 'Just now',
      status: 'pending',
    };
    setPendingSiteRequests((prev) => [newReq, ...prev]);
  };

  const handleApproveScreenTimeRequest = (requestId: string, approvedMinutes: number) => {
    const req = pendingRequests.find((r) => r.id === requestId);
    if (req) {
      setKids((prev) =>
        prev.map((k) => {
          if (k.id !== req.kidId) return k;
          const updatedApps = req.appName
            ? k.installedApps.map((a) =>
                a.name.toLowerCase() === req.appName?.toLowerCase() && a.dailyLimitMinutes
                  ? { ...a, dailyLimitMinutes: a.dailyLimitMinutes + approvedMinutes }
                  : a
              )
            : k.installedApps;
          return {
            ...k,
            installedApps: updatedApps,
            screenTime: {
              ...k.screenTime,
              bonusMinutesToday: (k.screenTime.bonusMinutesToday ?? 0) + approvedMinutes,
              dailyLimitMinutes: k.screenTime.dailyLimitMinutes + approvedMinutes,
            },
          };
        })
      );
      setAlerts((prev) => [
        {
          id: `alert-st-${Date.now()}`,
          kidId: req.kidId,
          kidName: req.kidName,
          severity: 'info',
          title: `Screen Time Bonus Granted (+${approvedMinutes}m)`,
          description: `Approved extra ${approvedMinutes}m request${req.appName ? ` for ${req.appName}` : ''}.`,
          timestamp: 'Just now',
          read: false,
          category: 'screen_time',
        },
        ...prev,
      ]);
    }
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleDeclineScreenTimeRequest = (requestId: string) => {
    setPendingRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleApproveSiteRequest = (requestId: string) => {
    const req = pendingSiteRequests.find((r) => r.id === requestId);
    if (req) {
      const domain = req.url.replace(/https?:\/\//, '').split('/')[0];
      setKids((prev) =>
        prev.map((k) =>
          k.id === req.kidId
            ? {
                ...k,
                contentFilters: {
                  ...k.contentFilters,
                  customAllowedWebsites: [...k.contentFilters.customAllowedWebsites, domain],
                  customBlockedWebsites: k.contentFilters.customBlockedWebsites.filter((d) => !domain.includes(d)),
                },
              }
            : k
        )
      );
    }
    setPendingSiteRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleToggleStealthMode = (
    kidId: string,
    enabled?: boolean,
    appName?: KidProfile['stealthAppName']
  ) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const nextEnabled = enabled !== undefined ? enabled : !(k.isStealthModeEnabled ?? true);
        const nextName = appName || k.stealthAppName || 'kidsGuardianPro Guard';
        return {
          ...k,
          isStealthModeEnabled: nextEnabled,
          stealthAppName: nextName,
        };
      })
    );
  };

  const handleToggleKidOnline = (kidId: string) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const nextOnline = !k.isOnline;
        const baseCfg: OfflineTrackingConfig = k.offlineTracking || {
          bleMeshEnabled: true,
          wifiBssidCache: true,
          deadReckoningEnabled: true,
          lowBatteryReserve: true,
          silentHeartbeatMinutes: 5,
          signalSource: nextOnline ? 'Live GPS' : 'BLE Crowd Mesh',
          accuracyMeters: nextOnline ? 6 : 24,
          lastSyncAt: 'Just now',
          cachedBreadcrumbsCount: 14,
        };
        return {
          ...k,
          isOnline: nextOnline,
          offlineTracking: {
            ...baseCfg,
            signalSource: nextOnline ? 'Live GPS' : baseCfg.bleMeshEnabled ? 'BLE Crowd Mesh' : 'Wi-Fi + Cell Triangulation',
            accuracyMeters: nextOnline ? 6 : baseCfg.bleMeshEnabled ? 22 : 45,
            lastSyncAt: nextOnline ? 'Online · Just now' : 'Offline Fallback Active',
          },
          currentLocation: {
            ...k.currentLocation,
            lastUpdated: nextOnline ? 'Just now (GPS)' : 'Mesh Fix · 1m ago',
          },
        };
      })
    );
  };

  const handleUpdateOfflineTracking = (kidId: string, updates: Partial<OfflineTrackingConfig>) => {
    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== kidId) return k;
        const currentCfg: OfflineTrackingConfig = k.offlineTracking || {
          bleMeshEnabled: true,
          wifiBssidCache: true,
          deadReckoningEnabled: true,
          lowBatteryReserve: true,
          silentHeartbeatMinutes: 5,
          signalSource: k.isOnline ? 'Live GPS' : 'BLE Crowd Mesh',
          accuracyMeters: k.isOnline ? 8 : 24,
          lastSyncAt: 'Just now',
          cachedBreadcrumbsCount: 14,
        };
        return {
          ...k,
          offlineTracking: {
            ...currentCfg,
            ...updates,
          },
        };
      })
    );
  };

  const handleRunOfflinePing = async (kidId: string) => {
    const kid = kids.find((k) => k.id === kidId) || kids[0];
    const cfg = kid.offlineTracking || {
      bleMeshEnabled: true,
      wifiBssidCache: true,
      deadReckoningEnabled: true,
      lowBatteryReserve: true,
      silentHeartbeatMinutes: 5 as const,
      signalSource: 'BLE Crowd Mesh' as const,
      accuracyMeters: 24,
      lastSyncAt: 'Just now',
      cachedBreadcrumbsCount: 14,
    };

    const source: OfflineTrackingConfig['signalSource'] = kid.isOnline
      ? 'Live GPS'
      : cfg.bleMeshEnabled
      ? 'BLE Crowd Mesh'
      : cfg.wifiBssidCache
      ? 'Wi-Fi + Cell Triangulation'
      : 'Cached Dead Reckoning';

    const accuracyMeters = kid.isOnline
      ? 5
      : source === 'BLE Crowd Mesh'
      ? 16
      : source === 'Wi-Fi + Cell Triangulation'
      ? 34
      : 52;

    const rawLat = kid.currentLocation.lat + (Math.random() - 0.5) * 0.0005;
    const rawLng = kid.currentLocation.lng + (Math.random() - 0.5) * 0.0005;
    const nowMs = Date.now();
    const nowTime = new Date(nowMs).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });

    const filtered = filterGpsFix(
      gpsFilterStateRef.current[kid.id],
      rawLat,
      rawLng,
      accuracyMeters,
      nowMs,
      kid.isOnline
    );
    gpsFilterStateRef.current[kid.id] = filtered.nextState;

    setKids((prev) => {
      const updated = prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              offlineTracking: {
                ...cfg,
                signalSource: source,
                accuracyMeters: filtered.accuracyMeters,
                lastSyncAt: `Fixed at ${nowTime}`,
                cachedBreadcrumbsCount: cfg.cachedBreadcrumbsCount + (k.isOnline ? 0 : 1),
              },
              currentLocation: {
                ...k.currentLocation,
                lat: filtered.lat,
                lng: filtered.lng,
                speedKmH: filtered.speedKmH,
                headingDeg: filtered.headingDeg ?? k.currentLocation.headingDeg,
                accuracyMeters: filtered.accuracyMeters,
                lastUpdated: k.isOnline ? `GPS Ping (${nowTime})` : `${source} (${nowTime})`,
              },
            }
          : k
      );
      const evalOut = evaluateKidGeofences(
        updated,
        geofencesRef.current,
        geofenceOccupancyRef.current,
        appSettings.geofenceNotifications
      );
      if (evalOut.triggeredAlerts.length > 0) {
        setAlerts((prevAlerts) => [...evalOut.triggeredAlerts, ...prevAlerts].slice(0, 100));
      }
      return evalOut.updatedKids;
    });

    const newRecord: RouteMovementRecord = {
      id: `route-ping-${nowMs}`,
      kidId: kid.id,
      timestamp: nowTime,
      date: new Date(nowMs).toISOString().split('T')[0],
      recordedAtMs: nowMs,
      lat: filtered.lat,
      lng: filtered.lng,
      speedKmH: kid.isOnline ? filtered.speedKmH : 0,
      headingDeg: filtered.headingDeg,
      locationName: `${kid.currentLocation.address.split(',')[0]} (${source})`,
      activity: 'stationary',
      batteryLevel: kid.batteryLevel,
      accuracyMeters: filtered.accuracyMeters,
      signalQuality: filtered.signalQuality,
    };
    setRouteHistoryRecords((prev) => [newRecord, ...prev].slice(0, 200));

    return {
      source,
      accuracyMeters: filtered.accuracyMeters,
      lat: filtered.lat,
      lng: filtered.lng,
      message: kid.isOnline
        ? 'Direct GNSS lock refreshed for device.'
        : `Offline device located via ${source} & local breadcrumb buffer.`,
    };
  };

  const handleSimulateCall = (
    kidId: string,
    contactName: string,
    phoneNumber: string,
    type: 'incoming' | 'outgoing' | 'blocked'
  ) => {
    const kid = kids.find((k) => k.id === kidId);
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const isFlagged = type === 'blocked' || contactName.toLowerCase().includes('unknown');
    const newCall: CallLog = {
      id: `call-${Date.now()}`,
      kidId: kidId as any,
      contactName,
      phoneNumber,
      type,
      timestamp: nowStr,
      durationSeconds: type === 'blocked' ? 0 : Math.floor(15 + Math.random() * 120),
      isFlagged,
      flagReason: isFlagged ? 'Unregistered contact or suspicious telemarketer' : undefined,
      audioRecordingAvailable: type !== 'blocked',
    };
    setCallLogs((prev) => [newCall, ...prev]);

    if (isFlagged) {
      const newAlert: SafetyAlert = {
        id: `alert-call-${Date.now()}`,
        kidId: kidId as any,
        kidName: kid ? kid.name : 'Child',
        severity: 'warning',
        title: `Suspicious ${type.toUpperCase()} Call Alert`,
        description: `Call detected from ${contactName} (${phoneNumber}). Flagged for parent review.`,
        timestamp: nowStr,
        read: false,
        category: 'system',
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleSimulateSms = (
    kidId: string,
    contactName: string,
    phoneNumber: string,
    messageText: string,
    riskCategory: any
  ) => {
    const kid = kids.find((k) => k.id === kidId);
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const isFlagged = riskCategory !== 'safe';
    const newSms: SmsMessage = {
      id: `sms-${Date.now()}`,
      kidId: kidId as any,
      contactName,
      phoneNumber,
      type: 'received',
      messageText,
      timestamp: nowStr,
      isFlagged,
      riskCategory,
      sentiment: isFlagged ? 'hostile' : 'positive',
    };
    setSmsMessages((prev) => [newSms, ...prev]);

    if (isFlagged) {
      const newAlert: SafetyAlert = {
        id: `alert-sms-${Date.now()}`,
        kidId: kidId as any,
        kidName: kid ? kid.name : 'Child',
        severity: 'critical',
        title: `Flagged SMS Content: ${String(riskCategory).toUpperCase()}`,
        description: `Incoming message from ${contactName}: "${messageText}"`,
        timestamp: nowStr,
        read: false,
        category: 'content_filter',
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleStartSurroundAudio = (kidId: string) => {
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const contexts = ['quiet_classroom', 'street_traffic', 'playground', 'home_conversation'] as const;
    const chosenContext = contexts[Math.floor(Math.random() * contexts.length)];
    const newAudio: SurroundAudioSession = {
      id: `audio-${Date.now()}`,
      kidId: kidId as any,
      timestamp: nowStr,
      durationSeconds: 30,
      noiseLevelDb: Math.floor(40 + Math.random() * 35),
      ambientContext: chosenContext,
      isLive: false,
      audioWaveform: [25, 40, 65, 80, 45, 90, 70, 50, 30, 85, 40, 20, 30, 40, 15],
      detectedKeywords: ['ambient recording', chosenContext.replace('_', ' ')],
      status: 'completed',
    };
    setAudioSessions((prev) => [newAudio, ...prev]);
  };

  const handleSaveAudioRecording = (session: SurroundAudioSession) => {
    setAudioSessions((prev) => [session, ...prev]);
  };

  const handleDeleteAudioRecording = (sessionId: string) => {
    setAudioSessions((prev) => prev.filter((s) => s.id !== sessionId));
  };

  const handleUpdateSocialAccountStatus = (accountId: string, newStatus: SocialAccountConfig['status']) => {
    setSocialAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, status: newStatus } : acc))
    );
  };

  const handleUpdateSocialAccountLimit = (accountId: string, newLimitMinutes: number) => {
    setSocialAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, dailyLimitMinutes: newLimitMinutes } : acc))
    );
  };

  const handleToggleSocialAccountShield = (
    accountId: string,
    field: 'dmShieldEnabled' | 'safeModeEnforced' | 'nsfwShieldEnabled' | 'commentFilterEnabled'
  ) => {
    setSocialAccounts((prev) =>
      prev.map((acc) => (acc.id === accountId ? { ...acc, [field]: !acc[field] } : acc))
    );
  };

  const handlePauseAllSocial = (kidId: string) => {
    setSocialAccounts((prev) =>
      prev.map((acc) => (acc.kidId === kidId ? { ...acc, status: 'paused' } : acc))
    );
    const kid = kids.find((k) => k.id === kidId);
    const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const newAlert: SafetyAlert = {
      id: `alert-social-pause-${Date.now()}`,
      kidId: kidId as any,
      kidName: kid ? kid.name : 'Child',
      severity: 'warning',
      title: 'Social Media Access Paused',
      description: 'Parent applied instant pause to all social networks for this device.',
      timestamp: nowStr,
      read: false,
      category: 'system',
    };
    setAlerts((prev) => [newAlert, ...prev]);
  };

  const handleTakeSocialParentAction = (
    activityId: string,
    action: 'blocked_contact' | 'warned_kid' | 'removed_content' | 'dismissed'
  ) => {
    setSocialActivities((prev) =>
      prev.map((act) => (act.id === activityId ? { ...act, parentActionTaken: action } : act))
    );
  };

  const handleAddSimulatedSocialActivity = (activity: Omit<SocialActivityItem, 'id'>) => {
    const newAct: SocialActivityItem = {
      ...activity,
      id: `act-${Date.now()}`,
    };
    setSocialActivities((prev) => [newAct, ...prev]);

    if (activity.isFlagged) {
      const kid = kids.find((k) => k.id === activity.kidId);
      const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const newAlert: SafetyAlert = {
        id: `alert-social-flag-${Date.now()}`,
        kidId: activity.kidId,
        kidName: kid ? kid.name : 'Child',
        severity: 'critical',
        title: `Flagged ${activity.platform.toUpperCase()} Risk: ${activity.riskCategory.replace('_', ' ').toUpperCase()}`,
        description: `Content from ${activity.senderOrAuthor}: "${activity.content.slice(0, 60)}..."`,
        timestamp: nowStr,
        read: false,
        category: 'content_filter',
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleAddSocialAccount = (account: Omit<SocialAccountConfig, 'id'>) => {
    const newAcc: SocialAccountConfig = {
      ...account,
      id: `soc-${Date.now()}`,
    };
    setSocialAccounts((prev) => [newAcc, ...prev]);
  };

  const handleUpdateChatThreadStatus = (
    threadId: string,
    trustStatus: SocialChatThread['trustStatus']
  ) => {
    setSocialChatThreads((prev) =>
      prev.map((th) => (th.id === threadId ? { ...th, trustStatus } : th))
    );
  };

  const handleAppendChatMessage = (
    threadId: string,
    messageText: string,
    sender: 'contact' | 'child',
    isFlagged?: boolean,
    flagReason?: string
  ) => {
    const nowTime = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const targetThread = socialChatThreads.find((t) => t.id === threadId);
    const senderName =
      sender === 'child'
        ? kids.find((k) => k.id === targetThread?.kidId)?.name.split(' ')[0] || 'Child'
        : targetThread?.contactName || 'Contact';

    setSocialChatThreads((prev) =>
      prev.map((th) => {
        if (th.id !== threadId) return th;
        return {
          ...th,
          lastActivityAt: 'Just now',
          riskLevel: isFlagged ? 'high_risk' : th.riskLevel,
          messages: [
            ...th.messages,
            {
              id: `msg-${Date.now()}`,
              sender,
              senderName,
              text: messageText,
              timestamp: nowTime,
              isFlagged,
              flagReason,
            },
          ],
        };
      })
    );

    if (isFlagged && targetThread) {
      const kid = kids.find((k) => k.id === targetThread.kidId);
      const newAlert: SafetyAlert = {
        id: `alert-chat-${Date.now()}`,
        kidId: targetThread.kidId,
        kidName: kid?.name || 'Child',
        severity: 'critical',
        title: `Chat Watchlist Trigger (${targetThread.platform.toUpperCase()})`,
        description: `${flagReason || 'Risky message'} from ${targetThread.contactName}: "${messageText.slice(0, 70)}"`,
        timestamp: nowTime,
        read: false,
        category: 'content_filter',
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleAddKeywordRule = (rule: Omit<SocialKeywordRule, 'id' | 'createdAt'>) => {
    const newRule: SocialKeywordRule = {
      ...rule,
      id: `kw-${Date.now()}`,
      createdAt: 'Just now',
    };
    setSocialKeywordRules((prev) => [newRule, ...prev]);
  };

  const handleRemoveKeywordRule = (ruleId: string) => {
    setSocialKeywordRules((prev) => prev.filter((r) => r.id !== ruleId));
  };

  const handleUpdateFileStatus = (fileId: string, status: ChildFileItem['status']) => {
    setChildFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, status } : f))
    );
  };

  const handleUpdateFilePermission = (fileId: string, permission: ChildFileItem['parentPermission']) => {
    setChildFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, parentPermission: permission } : f))
    );
  };

  const handleDeleteFile = (fileId: string) => {
    setChildFiles((prev) =>
      prev.map((f) => (f.id === fileId ? { ...f, status: 'deleted' } : f))
    );
  };

  const handleAddSimulatedFile = (file: Omit<ChildFileItem, 'id'>) => {
    const newFile: ChildFileItem = {
      ...file,
      id: `file-${Date.now()}`,
    };
    setChildFiles((prev) => [newFile, ...prev]);

    if (file.isFlagged) {
      const kid = kids.find((k) => k.id === file.kidId);
      const nowStr = new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
      const newAlert: SafetyAlert = {
        id: `alert-file-flag-${Date.now()}`,
        kidId: file.kidId,
        kidName: kid ? kid.name : 'Child',
        severity: file.riskLevel === 'malicious' ? 'critical' : 'warning',
        title: `Flagged File Detected: ${file.fileName}`,
        description: `AI File Shield flagged file as ${file.riskLevel.toUpperCase()} (${file.riskCategory}). ${file.aiScanSummary}`,
        timestamp: nowStr,
        read: false,
        category: 'security',
      };
      setAlerts((prev) => [newAlert, ...prev]);
    }
  };

  const handleDeclineSiteRequest = (requestId: string) => {
    setPendingSiteRequests((prev) => prev.filter((r) => r.id !== requestId));
  };

  const handleAddCustomBlockedWebsite = (kidId: string, domain: string) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              contentFilters: {
                ...k.contentFilters,
                customBlockedWebsites: [...k.contentFilters.customBlockedWebsites, domain],
              },
            }
          : k
      )
    );
  };

  const handleRemoveCustomBlockedWebsite = (kidId: string, domain: string) => {
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              contentFilters: {
                ...k.contentFilters,
                customBlockedWebsites: k.contentFilters.customBlockedWebsites.filter((d) => d !== domain),
              },
            }
          : k
      )
    );
  };

  const handleAddGeofence = (geofence: GeofenceZone) => {
    setGeofences((prev) => [...prev, geofence]);
    setPickedGeofenceCoords(null);
  };

  const handleUpdateGeofence = (updatedZone: GeofenceZone) => {
    setGeofences((prev) => prev.map((g) => (g.id === updatedZone.id ? updatedZone : g)));
    setEditingGeofence(null);
  };

  const handleDeleteGeofence = (geofenceId: string) => {
    setGeofences((prev) => prev.filter((g) => g.id !== geofenceId));
  };

  const handleToggleGeofenceActive = (geofenceId: string) => {
    setGeofences((prev) =>
      prev.map((g) => (g.id === geofenceId ? { ...g, isActive: g.isActive === false } : g))
    );
  };

  const handlePickGeofenceLocation = (lat: number, lng: number) => {
    setIsPickingGeofenceOnMap(false);
    if (!hasPremiumAccess) {
      handleOpenUpgradeModal('Safe Geofence Zones');
      return;
    }
    setEditingGeofence(null);
    setPickedGeofenceCoords({ lat, lng });
    setIsAddGeofenceOpen(true);
  };

  const handleAddChild = (kid: KidProfile) => {
    setKids((prev) => [...prev, kid]);
    setSelectedKidId(kid.id);
    const contactDetail = kid.contactValue ? ` (${kid.contactValue})` : '';
    const keyDetail = kid.pairingKey ? ` Key: ${kid.pairingKey}.` : '';
    setAlerts((prev) => [
      {
        id: `alert-child-add-${Date.now()}`,
        kidId: kid.id,
        kidName: kid.name,
        severity: 'info',
        title: `New Child Profile & Key Created`,
        description: `Added ${kid.name}${contactDetail} for ${kid.deviceModel}.${keyDetail}`,
        timestamp: 'Just now',
        read: false,
        category: 'system',
      },
      ...prev,
    ]);
  };

  const handleRegenerateChildKey = async (kidId: string, explicitKey?: string) => {
    const newKey = explicitKey || generateDeviceConnectionKey();
    const target = kidsRef.current.find((k) => k.id === kidId);
    if (target) {
      await regeneratePairingOnServer({
        kidId: target.id,
        kidName: target.name,
        contactType: target.contactType || 'phone',
        contactValue: target.contactValue || userProfile?.identifier || '',
        deviceModel: target.deviceModel,
        pairingKey: newKey,
      });
    }
    setKids((prev) =>
      prev.map((k) =>
        k.id === kidId
          ? {
              ...k,
              pairingKey: newKey,
              pairingStatus: 'pending',
              pairingKeyGeneratedAt: new Date().toISOString(),
            }
          : k
      )
    );
  };

  const handleConnectDeviceWithKey = async (
    rawKey: string,
    deviceModel?: string
  ): Promise<{ success: boolean; kid?: KidProfile; message: string }> => {
    const normInput = normalizePairingKey(rawKey);
    if (!normInput) {
      return { success: false, message: 'Please enter a valid connection key.' };
    }

    const matched = kidsRef.current.find(
      (k) => k.pairingKey && normalizePairingKey(k.pairingKey) === normInput
    );

    const serverRes = await connectDeviceWithKeyOnServer(rawKey, deviceModel);

    if (!matched && !serverRes.connected) {
      return {
        success: false,
        message: `No child profile matches key "${rawKey}". Check the key or generate a new one from Add New Child.`,
      };
    }

    const targetId = matched?.id || serverRes.pairing?.kidId || selectedKidId;
    const nowIso = new Date().toISOString();
    let updatedKid: KidProfile | undefined;

    setKids((prev) =>
      prev.map((k) => {
        if (k.id !== targetId) return k;
        updatedKid = {
          ...k,
          deviceModel: deviceModel || k.deviceModel,
          isOnline: true,
          pairingStatus: 'connected',
          pairedAt: nowIso,
          currentLocation: {
            ...k.currentLocation,
            lastUpdated: 'Connected · Just now',
          },
        };
        return updatedKid;
      })
    );

    if (targetId) {
      setSelectedKidId(targetId);
    }

    const kidName = matched?.name || serverRes.pairing?.kidName || 'Child Device';
    setAlerts((prev) => [
      {
        id: `alert-pair-${Date.now()}`,
        kidId: targetId,
        kidName,
        severity: 'info',
        title: 'Child Device Connected via Key',
        description: `${kidName} (${deviceModel || matched?.deviceModel || 'Child Device'}) connected securely using key ${matched?.pairingKey || rawKey.toUpperCase()}.`,
        timestamp: 'Just now',
        read: false,
        category: 'system',
      },
      ...prev,
    ]);

    return {
      success: true,
      kid: updatedKid,
      message: `Connected! This device is now linked to ${kidName} (${matched?.contactValue || 'Active'}).`,
    };
  };

  const handleTriggerSos = (kidId: string, kidName: string) => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetKid = kids.find((k) => k.id === kidId);
    const newAlert: SafetyAlert = {
      id: 'sos-' + Date.now(),
      kidId: kidId as any,
      kidName,
      severity: 'critical',
      title: 'EMERGENCY SOS BUTTON PRESSED',
      description: `${kidName} pressed the emergency SOS button on their companion device!`,
      timestamp: nowTime,
      read: false,
      category: 'sos',
      locationCoordinates: targetKid
        ? { lat: targetKid.currentLocation.lat, lng: targetKid.currentLocation.lng }
        : undefined,
    };

    if (targetKid) {
      const sosRecord: RouteMovementRecord = {
        id: `sos-gps-${Date.now()}`,
        kidId: targetKid.id,
        timestamp: nowTime,
        date: new Date().toISOString().split('T')[0],
        recordedAtMs: Date.now(),
        lat: targetKid.currentLocation.lat,
        lng: targetKid.currentLocation.lng,
        speedKmH: 0,
        locationName: `SOS Emergency Pin (${targetKid.currentLocation.address.split(',')[0]})`,
        activity: 'stationary',
        batteryLevel: targetKid.batteryLevel,
        accuracyMeters: targetKid.isOnline ? 5 : targetKid.offlineTracking?.accuracyMeters || 18,
      };
      setRouteHistoryRecords((prev) => [sosRecord, ...prev].slice(0, 200));
    }

    setAlerts((prev) => [newAlert, ...prev]);
    setActiveSosAlert(newAlert);
  };

  const handleDispatchEmergency = async (input: {
    kidId: string;
    type: EmergencyDispatchType;
    subLabel: string;
    notes: string;
    soundAlarm?: boolean;
  }) => {
    const targetKid = kids.find((k) => k.id === input.kidId) || kids[0];
    if (!targetKid) return;
    if (input.soundAlarm) {
      playPanicChime(input.type === 'stolen_lock' ? 'siren' : 'panic');
    }
    const dispatch = await dispatchEmergencyOnServer({
      kid: targetKid,
      type: input.type,
      subLabel: input.subLabel,
      notes: input.notes,
    });

    setEmergencyState((prev) => ({
      ...prev,
      dispatches: [dispatch, ...prev.dispatches].slice(0, 50),
      stolenByKid:
        input.type === 'stolen_lock'
          ? {
              ...prev.stolenByKid,
              [targetKid.id]: {
                ...(prev.stolenByKid[targetKid.id] || getDefaultStolenState(targetKid.name)),
                isStolenMode: true,
                sirenActive: Boolean(input.soundAlarm),
              },
            }
          : prev.stolenByKid,
    }));

    const categoryMap: Record<EmergencyDispatchType, SafetyAlert['category']> = {
      panic: 'sos',
      medical: 'emergency',
      disaster: 'emergency',
      roadside: 'emergency',
      crash: 'crash',
      stolen_lock: 'anti_theft',
    };

    const newAlert: SafetyAlert = {
      id: `emg-${Date.now()}`,
      kidId: targetKid.id,
      kidName: targetKid.name,
      severity: input.type === 'roadside' ? 'warning' : 'critical',
      title: `${dispatch.ticketCode} · ${input.subLabel}`,
      description: input.notes,
      timestamp: dispatch.timestamp,
      read: false,
      category: categoryMap[input.type],
      locationCoordinates: { lat: targetKid.currentLocation.lat, lng: targetKid.currentLocation.lng },
    };
    setAlerts((prev) => [newAlert, ...prev]);
    if (input.type === 'panic' || input.type === 'crash' || input.type === 'medical') {
      setActiveSosAlert(newAlert);
    }
  };

  const handleResolveDispatch = (dispatchId: string) => {
    setEmergencyState((prev) => ({
      ...prev,
      dispatches: prev.dispatches.map((d) =>
        d.id === dispatchId ? { ...d, status: 'resolved' } : d
      ),
    }));
  };

  const handleUpdateMedicalProfile = (kidId: string, profile: MedicalEmergencyProfile) => {
    setEmergencyState((prev) => ({
      ...prev,
      medicalByKid: { ...prev.medicalByKid, [kidId]: profile },
    }));
  };

  const handleUpdateStolenState = (kidId: string, updates: Partial<StolenDeviceState>) => {
    const kidName = kids.find((k) => k.id === kidId)?.name;
    setEmergencyState((prev) => ({
      ...prev,
      stolenByKid: {
        ...prev.stolenByKid,
        [kidId]: {
          ...(prev.stolenByKid[kidId] || getDefaultStolenState(kidName)),
          ...updates,
        },
      },
    }));
  };

  const handleTriggerStolenSiren = (kidId: string) => {
    const kidName = kids.find((k) => k.id === kidId)?.name;
    const current = emergencyState.stolenByKid[kidId] || getDefaultStolenState(kidName);
    const nextSiren = !current.sirenActive;
    if (nextSiren) playPanicChime('siren');
    handleUpdateStolenState(kidId, { sirenActive: nextSiren });
  };

  const handleUpdateCrashConfig = (updates: Partial<EmergencyProtectionState['crashRoadside']>) => {
    setEmergencyState((prev) => ({
      ...prev,
      crashRoadside: { ...prev.crashRoadside, ...updates },
    }));
  };

  const handleUpdateDisasterState = (updates: Partial<EmergencyProtectionState['disaster']>) => {
    setEmergencyState((prev) => ({
      ...prev,
      disaster: { ...prev.disaster, ...updates },
    }));
  };

  const handleToggleIdentityFreeze = () => {
    setEmergencyState((prev) => ({
      ...prev,
      identityCreditFreeze: !prev.identityCreditFreeze,
    }));
  };

  const handleRunIdentityScan = async (): Promise<string> => {
    const res = await runIdentityBreachScanOnServer(emergencyState.identityItems);
    setEmergencyState((prev) => ({
      ...prev,
      lastIdentityScanAt: res.scannedAt,
      identityItems: prev.identityItems.map((i) => ({ ...i, lastCheckedAt: res.scannedAt })),
    }));
    return res.summary;
  };

  const handleResolveIdentityItem = (itemId: string) => {
    setEmergencyState((prev) => ({
      ...prev,
      identityItems: prev.identityItems.map((i) =>
        i.id === itemId ? { ...i, status: 'resolved', lastCheckedAt: 'Just now' } : i
      ),
    }));
  };

  const handleAddIdentityMonitor = (
    item: Omit<IdentityMonitorItem, 'id' | 'lastCheckedAt' | 'status'>
  ) => {
    const newItem: IdentityMonitorItem = {
      ...item,
      id: `id_${Date.now()}`,
      status: 'protected',
      lastCheckedAt: 'Just now',
    };
    setEmergencyState((prev) => ({
      ...prev,
      identityItems: [newItem, ...prev.identityItems],
    }));
  };

  const handleConfirmDisasterSafe = () => {
    const nowTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    setEmergencyState((prev) => ({
      ...prev,
      disaster: {
        ...prev.disaster,
        pendingSafeCheckPrompt: false,
        lastSafeCheckInAt: `Confirmed Safe at ${nowTime}`,
      },
    }));
    setAlerts((prev) => [
      {
        id: `safe-${Date.now()}`,
        kidId: selectedKid.id,
        kidName: selectedKid.name,
        severity: 'info',
        title: `${selectedKid.name} Confirmed Safe`,
        description: `Disaster check-in confirmed at ${selectedKid.currentLocation.address}.`,
        timestamp: nowTime,
        read: false,
        category: 'emergency',
      },
      ...prev,
    ]);
  };

  return (
    <div className="min-h-screen bg-transparent text-slate-100 font-sans selection:bg-indigo-600 selection:text-white flex flex-col">
      {gmpQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}
      {showPublicSite ? (
        <PublicLandingPage
          userProfile={userProfile}
          onEnterConsole={(initialTab) => {
            if (initialTab) setDashboardTab(initialTab);
            setViewMode('parent');
            setShowPublicSite(false);
          }}
          onOpenOnboarding={() => setIsOnboardingOpen(true)}
          onOpenApkDownload={() => setIsApkModalOpen(true)}
          onSelectPlan={(planId) => {
            if (planId === 'ad_supported') {
              activateFreeAdSupportedPlan();
              setDashboardTab('overview');
              setViewMode('parent');
              setShowPublicSite(false);
              return;
            }
            handleSubscribePlan(planId, []);
          }}
          onOpenCompliance={(sec) => setComplianceSection(sec)}
        />
      ) : (
        <>
      {/* Header Bar */}
      <HeaderNavbar
        viewMode={viewMode}
        onSetViewMode={setViewMode}
        kids={kids}
        alerts={alerts}
        userProfile={userProfile}
        subscriptionStatus={effectiveStatus}
        hasPremiumAccess={hasPremiumAccess}
        isAdSupportedMode={isAdSupportedMode}
        onOpenUpgradeModal={handleOpenUpgradeModal}
        onOpenProfileModal={() => {
          setProfileModalTab('profile');
          setIsProfileModalOpen(true);
        }}
        onOpenSettingsModal={() => {
          setProfileModalTab('settings');
          setIsProfileModalOpen(true);
        }}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenAiDigest={() => setIsAiDigestOpen(true)}
        onOpenAiCoach={() => setIsAiCoachOpen(true)}
        onOpenLiveCamera={isAdSupportedMode ? undefined : handleRequestCameraAccess}
        onOpenApkDownload={() => setIsApkModalOpen(true)}
        onOpenAlerts={() => {
          setViewMode('parent');
          setDashboardTab('insights');
        }}
        onToggleAllLock={handleToggleAllLock}
        onToggleAllInternet={handleToggleAllInternet}
        allLocked={allLocked}
        allPaused={allPaused}
        activeSosAlert={activeSosAlert}
        onDismissSos={() => setActiveSosAlert(null)}
        onOpenPanicModal={() => setIsPanicModalOpen(true)}
        onGoHome={() => setShowPublicSite(true)}
      />

      {/* 7-Day Free Trial / Expired / Pending Admin Approval Top Banner (Removed on Premium) */}
      <TrialStatusBanner
        status={effectiveStatus}
        trialTimeRemaining={trialTimeRemaining}
        pendingApprovalRequest={pendingApprovalRequest}
        declineReason={subscription.declineReason}
        onUpgradeClick={() => handleOpenUpgradeModal()}
        onViewPendingClick={() => setIsCheckoutOpen(true)}
        onOpenAdminQueue={() => setIsAdminApprovalOpen(true)}
      />

      {/* Sponsored Ad Banner (Shown only in Ad-Supported plan or 24h Sponsor Ad Pass) */}
      {isAdSupportedMode && (
        <SponsoredAdBanner
          adPassExpiresAt={subscription.adPassExpiresAt}
          onRemoveAdsClick={() => handleOpenUpgradeModal('Ad-Free Premium Experience')}
        />
      )}

      {/* 1-Tap Android WebAPK Installation Banner (Fixes Parsing Problem) */}
      <PWAInstallBanner onOpenApkModal={() => setIsApkModalOpen(true)} />

      {/* Main Container */}
      <main className="w-full max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-6 flex-1">
        {/* Welcome to Kids Guardian Premium Confirmation Card */}
        {effectiveStatus === 'premium' && !subscription.welcomeBannerDismissed && (
          <div className="relative mb-5 bg-emerald-950/30 border border-emerald-500/30 rounded-2xl px-4 sm:px-5 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center justify-center shrink-0">
                <Crown className="w-4 h-4" />
              </div>
              <div className="text-xs min-w-0">
                <p className="font-semibold text-emerald-300">
                  {subscription.grantedByAdmin
                    ? 'Admin-Granted Premium Access Active'
                    : 'Welcome to Kids Guardian Premium'}
                </p>
                <p className="text-slate-300 truncate sm:whitespace-normal">
                  {subscription.grantedByAdmin
                    ? `Direct administrator privilege active${subscription.grantedContact ? ` for ${subscription.grantedContact}` : ''} · All GPS tracking, geofencing, app blocking, and AI safety features unlocked.`
                    : 'Admin approval confirmed · All GPS tracking, geofencing, app blocking, and AI safety features unlocked · 30-day money-back guarantee.'}
                </p>
              </div>
            </div>
            <button
              onClick={dismissWelcomeBanner}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 transition shrink-0"
              aria-label="Dismiss welcome banner"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* VIEW 1: PARENT DASHBOARD */}
        {viewMode === 'parent' ? (
          <ParentDashboard
            kids={kids}
            selectedKidId={selectedKidId}
            onSelectKid={setSelectedKidId}
            activeTab={dashboardTab}
            onTabChange={setDashboardTab}
            geofences={geofences}
            alerts={alerts}
            pendingRequests={pendingRequests}
            pendingSiteRequests={pendingSiteRequests}
            locationHistory={locationHistory}
            onToggleKidLock={handleToggleKidLock}
            onToggleKidInternet={handleToggleKidInternet}
            onUpdateCategoryLimit={handleUpdateCategoryLimit}
            onUpdateScreenTimePolicy={handleUpdateScreenTimePolicy}
            onApplyScreenTimePreset={handleApplyScreenTimePreset}
            onUpsertSchedule={handleUpsertSchedule}
            onDeleteSchedule={handleDeleteSchedule}
            onToggleScheduleActive={handleToggleScheduleActive}
            onUpdateAppRule={handleUpdateAppRule}
            onToggleContentFilter={handleToggleContentFilter}
            onToggleAppStatus={handleToggleAppStatus}
            onApproveScreenTimeRequest={handleApproveScreenTimeRequest}
            onDeclineScreenTimeRequest={handleDeclineScreenTimeRequest}
            onApproveSiteRequest={handleApproveSiteRequest}
            onDeclineSiteRequest={handleDeclineSiteRequest}
            onAddCustomBlockedWebsite={handleAddCustomBlockedWebsite}
            onRemoveCustomBlockedWebsite={handleRemoveCustomBlockedWebsite}
            onAddGeofenceClick={() => {
              if (!hasPremiumAccess) {
                handleOpenUpgradeModal('Safe Geofence Zones');
                return;
              }
              setEditingGeofence(null);
              setPickedGeofenceCoords(null);
              setIsAddGeofenceOpen(true);
            }}
            onUpdateGeofence={handleUpdateGeofence}
            onDeleteGeofence={handleDeleteGeofence}
            onToggleGeofenceActive={handleToggleGeofenceActive}
            onEditGeofenceClick={(gf) => {
              if (!hasPremiumAccess) {
                handleOpenUpgradeModal('Safe Geofence Zones');
                return;
              }
              setPickedGeofenceCoords(null);
              setEditingGeofence(gf);
              setIsAddGeofenceOpen(true);
            }}
            onPickGeofenceLocation={handlePickGeofenceLocation}
            isPickingGeofence={isPickingGeofenceOnMap}
            onTogglePickGeofence={(active) => setIsPickingGeofenceOnMap(active)}
            onAddChildClick={() => setIsAddChildOpen(true)}
            onRegenerateChildKey={(kidId) => {
              void handleRegenerateChildKey(kidId);
            }}
            onOpenAiScanner={() =>
              hasFullPremiumAccess ? setIsAiScannerOpen(true) : handleOpenUpgradeModal('AI URL Safety Inspector')
            }
            onOpenAiCoach={() =>
              hasFullPremiumAccess ? setIsAiCoachOpen(true) : handleOpenUpgradeModal('AI Screen Time Coach')
            }
            onOpenAiDigest={() =>
              hasFullPremiumAccess ? setIsAiDigestOpen(true) : handleOpenUpgradeModal('AI Safety Digest Reports')
            }
            onOpenLiveCamera={isAdSupportedMode ? undefined : handleRequestCameraAccess}
            isSimulating={isSimulating}
            onToggleSimulation={() => setIsSimulating(!isSimulating)}
            onUseRealLocation={handleUseRealLocation}
            usingRealLocation={usingRealLocation}
            routeMovementRecords={routeHistoryRecords}
            onToggleStealthMode={handleToggleStealthMode}
            callLogs={callLogs}
            smsMessages={smsMessages}
            audioSessions={audioSessions}
            cameraSnapshots={snapshots}
            videoRecordings={videoRecordings}
            onSimulateCall={handleSimulateCall}
            onSimulateSms={handleSimulateSms}
            onStartSurroundAudio={handleStartSurroundAudio}
            onSaveAudioRecording={handleSaveAudioRecording}
            onDeleteAudioRecording={handleDeleteAudioRecording}
            socialAccounts={socialAccounts}
            socialActivities={socialActivities}
            socialChatThreads={socialChatThreads}
            socialKeywordRules={socialKeywordRules}
            onUpdateSocialAccountStatus={handleUpdateSocialAccountStatus}
            onUpdateSocialAccountLimit={handleUpdateSocialAccountLimit}
            onToggleSocialAccountShield={handleToggleSocialAccountShield}
            onPauseAllSocial={handlePauseAllSocial}
            onTakeSocialParentAction={handleTakeSocialParentAction}
            onAddSimulatedSocialActivity={handleAddSimulatedSocialActivity}
            onAddSocialAccount={handleAddSocialAccount}
            onUpdateChatThreadStatus={handleUpdateChatThreadStatus}
            onAppendChatMessage={handleAppendChatMessage}
            onAddKeywordRule={handleAddKeywordRule}
            onRemoveKeywordRule={handleRemoveKeywordRule}
            files={childFiles}
            onUpdateFileStatus={handleUpdateFileStatus}
            onUpdateFilePermission={handleUpdateFilePermission}
            onDeleteFile={handleDeleteFile}
            onAddSimulatedFile={handleAddSimulatedFile}
            onOpenApkDownload={() => setIsApkModalOpen(true)}
            hasPremiumAccess={hasPremiumAccess}
            hasFullPremiumAccess={hasFullPremiumAccess}
            isAdSupportedMode={isAdSupportedMode}
            subscriptionStatus={effectiveStatus}
            onOpenUpgradeModal={handleOpenUpgradeModal}
            onProvokeSurroundSoundWithAd={handleRequestSurroundSoundAccess}
            onToggleKidOnline={handleToggleKidOnline}
            onUpdateOfflineTracking={handleUpdateOfflineTracking}
            onRunOfflinePing={handleRunOfflinePing}
            autoRecordGps={autoRecordGps}
            onToggleAutoRecordGps={() => setAutoRecordGps((prev) => !prev)}
            onCaptureAllDevicesGps={handleCaptureAllDevicesGps}
            onClearGpsHistory={handleClearGpsHistory}
            emergencyState={emergencyState}
            onOpenPanicModal={() => setIsPanicModalOpen(true)}
            onDispatchEmergency={handleDispatchEmergency}
            onResolveDispatch={handleResolveDispatch}
            onUpdateMedicalProfile={handleUpdateMedicalProfile}
            onUpdateStolenState={handleUpdateStolenState}
            onTriggerStolenSiren={handleTriggerStolenSiren}
            onUpdateCrashConfig={handleUpdateCrashConfig}
            onUpdateDisasterState={handleUpdateDisasterState}
            onToggleIdentityFreeze={handleToggleIdentityFreeze}
            onRunIdentityScan={handleRunIdentityScan}
            onResolveIdentityItem={handleResolveIdentityItem}
            onAddIdentityMonitor={handleAddIdentityMonitor}
          />
        ) : (
          /* VIEW 2: CHILD DEVICE COMPANION SIMULATOR */
          <div>
            <div className="mb-6 text-center">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400">Companion Simulator</p>
              <h2 className="font-display text-2xl font-bold text-white tracking-tight mt-0.5">
                Child Companion Device View
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto mt-1">
                Test screen limits, blocked websites, app restrictions, and extra time requests in real time
              </p>
            </div>

            <ChildDeviceSimulator
              kids={kids}
              selectedKidId={selectedKidId}
              onSelectKid={setSelectedKidId}
              onRequestExtraTime={handleRequestExtraTime}
              onRequestBlockedSite={handleRequestBlockedSite}
              onTriggerSos={handleTriggerSos}
              pendingRequests={pendingRequests}
              pendingSiteRequests={pendingSiteRequests}
              onToggleStealthMode={handleToggleStealthMode}
              onOpenLiveCamera={isAdSupportedMode ? undefined : handleRequestCameraAccess}
              onOpenApkDownload={() => setIsApkModalOpen(true)}
              files={childFiles}
              initialPairingKey={pendingChildPairKey}
              onConnectDeviceWithKey={handleConnectDeviceWithKey}
              stolenState={
                emergencyState.stolenByKid[selectedKid.id] || getDefaultStolenState(selectedKid.name)
              }
              disasterCheckPending={emergencyState.disaster.pendingSafeCheckPrompt}
              onConfirmDisasterSafe={handleConfirmDisasterSafe}
              onTriggerPanicCategory={(type, subLabel) => {
                void handleDispatchEmergency({
                  kidId: selectedKid.id,
                  type,
                  subLabel,
                  notes: `${subLabel} triggered directly from ${selectedKid.name}'s child device.`,
                  soundAlarm: true,
                });
              }}
            />
          </div>
        )}
      </main>
        </>
      )}

      {/* MODALS */}
      <CameraAccessModal
        isOpen={isCameraModalOpen}
        onClose={() => setIsCameraModalOpen(false)}
        kids={kids}
        selectedKidId={selectedKidId}
        onSelectKid={setSelectedKidId}
        snapshots={snapshots}
        onTakeSnapshot={handleTakeSnapshot}
        onDeleteSnapshot={handleDeleteSnapshot}
        videoRecordings={videoRecordings}
        onSaveVideoRecording={handleSaveVideoRecording}
        onDeleteVideoRecording={handleDeleteVideoRecording}
        isAdSupportedMode={isAdSupportedMode}
        onUpgradeAdFree={() => {
          setIsCameraModalOpen(false);
          handleOpenUpgradeModal('Ad-Free Live Camera');
        }}
      />

      <SponsoredAdGateModal
        isOpen={adGateTarget !== null}
        targetFeature={adGateTarget}
        onClose={() => setAdGateTarget(null)}
        onAdCompleted={handleAdGateCompleted}
        onUpgradeAdFree={() => {
          setAdGateTarget(null);
          handleOpenUpgradeModal('Ad-Free Surrounding Sound');
        }}
      />
      <AiUrlScannerModal
        isOpen={isAiScannerOpen}
        onClose={() => setIsAiScannerOpen(false)}
        kidAge={selectedKid.age}
        onAddCustomBlockRule={(domain) => handleAddCustomBlockedWebsite(selectedKid.id, domain)}
        onAddCustomAllowRule={(domain) => {
          setKids((prev) =>
            prev.map((k) =>
              k.id === selectedKid.id
                ? {
                    ...k,
                    contentFilters: {
                      ...k.contentFilters,
                      customAllowedWebsites: [...k.contentFilters.customAllowedWebsites, domain],
                    },
                  }
                : k
            )
          );
        }}
      />

      <AiScreenTimeCoachModal
        isOpen={isAiCoachOpen}
        onClose={() => setIsAiCoachOpen(false)}
        kid={selectedKid}
        onApplyRecommendedLimits={handleApplyRecommendedLimits}
      />

      <AiDigestModal
        isOpen={isAiDigestOpen}
        onClose={() => setIsAiDigestOpen(false)}
        kid={selectedKid}
        alerts={alerts}
      />

      <AddGeofenceModal
        isOpen={isAddGeofenceOpen}
        onClose={() => {
          setIsAddGeofenceOpen(false);
          setEditingGeofence(null);
          setPickedGeofenceCoords(null);
        }}
        onAddGeofence={handleAddGeofence}
        onUpdateGeofence={handleUpdateGeofence}
        kids={kids}
        selectedKidId={selectedKidId}
        editingGeofence={editingGeofence}
        initialCoords={pickedGeofenceCoords}
        onRequestPickOnMap={() => {
          setViewMode('parent');
          setDashboardTab('location');
          setIsPickingGeofenceOnMap(true);
        }}
      />

      <AddChildModal
        isOpen={isAddChildOpen}
        onClose={() => setIsAddChildOpen(false)}
        onAddChild={handleAddChild}
        onRegenerateKey={(kidId, newKey) => {
          void handleRegenerateChildKey(kidId, newKey);
        }}
        onOpenChildPairing={(key) => {
          setPendingChildPairKey(key);
          setViewMode('child');
        }}
      />

      <ApkDownloadModal
        isOpen={isApkModalOpen}
        onClose={() => setIsApkModalOpen(false)}
        kids={kids}
        selectedKidId={selectedKidId}
      />

      {/* Subscription Paywall, Checkout, Admin Approval & Account Profile Modals */}
      <SubscriptionPaywallModal
        isOpen={isPaywallOpen}
        onClose={() => setIsPaywallOpen(false)}
        status={effectiveStatus}
        lockedFeatureContext={paywallFeatureContext}
        remainingText={trialTimeRemaining.formattedLong}
        onSubscribe={handleSubscribePlan}
        onViewPendingStatus={() => setIsCheckoutOpen(true)}
        onActivateAdPass={activateAdSupportedPass}
        onActivateFreeAdPlan={activateFreeAdSupportedPlan}
        onOpenCompliance={(sec) => setComplianceSection(sec)}
      />

      <PaymentCheckoutModal
        isOpen={isCheckoutOpen}
        onClose={() => setIsCheckoutOpen(false)}
        initialPlanId={checkoutPlanId}
        initialAddOns={checkoutAddOns}
        status={effectiveStatus}
        pendingRequest={pendingApprovalRequest}
        isSubmitting={isSubmittingPayment}
        userName={userProfile?.name}
        userIdentifier={userProfile?.identifier}
        onBackToPlans={() => {
          setIsCheckoutOpen(false);
          setIsPaywallOpen(true);
        }}
        onSubmitPayment={submitPaymentForApproval}
        onOpenAdminQueue={() => setIsAdminApprovalOpen(true)}
      />

      <AdminApprovalModal
        isOpen={isAdminApprovalOpen}
        onClose={() => setIsAdminApprovalOpen(false)}
        paymentRequests={paymentRequests}
        customerGrants={customerGrants}
        currentUserIdentifier={userProfile?.identifier || 'gwodajo6@gmail.com'}
        onApprove={approvePaymentRequest}
        onDecline={declinePaymentRequest}
        onGrantCustomerPremium={grantCustomerPremium}
        onRevokeGrant={revokeCustomerGrant}
        onReactivateGrant={reactivateCustomerGrant}
      />

      <AccountSubscriptionModal
        isOpen={isProfileModalOpen}
        initialTab={profileModalTab}
        onClose={() => setIsProfileModalOpen(false)}
        userProfile={userProfile}
        status={effectiveStatus}
        subscription={subscription}
        trialTimeRemaining={trialTimeRemaining}
        pendingRequest={pendingApprovalRequest}
        pendingCount={pendingRequestsCount}
        appSettings={appSettings}
        autoRecordGps={autoRecordGps}
        kids={kids}
        onUpdateProfile={handleUpdateProfile}
        onUpdateAppSettings={handleUpdateAppSettings}
        onToggleAutoRecordGps={() => setAutoRecordGps((prev) => !prev)}
        onUpdateKidProfile={handleUpdateKidProfile}
        onRemoveKidProfile={handleRemoveKidProfile}
        onAddChildClick={() => setIsAddChildOpen(true)}
        onRegenerateChildKey={(kidId) => {
          void handleRegenerateChildKey(kidId);
        }}
        onExportFamilyData={handleExportFamilyData}
        onClearAllAlerts={handleClearAllAlerts}
        onSignOut={handleSignOut}
        onDeleteAccount={handleDeleteAccount}
        onUpgradeClick={() => handleOpenUpgradeModal()}
        onOpenCheckoutStatus={() => setIsCheckoutOpen(true)}
        onOpenAdminQueue={() => setIsAdminApprovalOpen(true)}
        onOpenDeviceSetup={() => setIsOnboardingOpen(true)}
        onOpenCompliance={(sec) => setComplianceSection(sec)}
      />

      <PlayStoreComplianceModal
        isOpen={complianceSection !== null}
        initialSection={complianceSection || 'privacy'}
        onClose={() => setComplianceSection(null)}
        onOpenAccountDeletion={() => {
          setComplianceSection(null);
          setProfileModalTab('account');
          setIsProfileModalOpen(true);
        }}
      />

      <PanicButtonModal
        isOpen={isPanicModalOpen}
        onClose={() => setIsPanicModalOpen(false)}
        kids={kids}
        selectedKidId={selectedKidId}
        onTriggerPanic={handleDispatchEmergency}
        onOpenFullEmergencySuite={() => {
          setViewMode('parent');
          setDashboardTab('emergency_shield');
        }}
      />

      {/* First-Run Onboarding & Access Grant Flow */}
      {isOnboardingOpen && (
        <OnboardingFlow
          onComplete={(profile) => {
            ensureTrialStartedForNewUser();
            setUserProfile(profile);
            setIsOnboardingOpen(false);
            setShowPublicSite(false);
            setViewMode(profile.deviceRole);
          }}
          onCancel={() => setIsOnboardingOpen(false)}
          onOpenCompliance={(sec) => setComplianceSection(sec)}
          initialRole={
            (() => {
              const r = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('role') : null;
              return r === 'child' || r === 'parent' ? r : userProfile?.deviceRole || viewMode;
            })()
          }
        />
      )}

      {!showPublicSite && (
        <>
          {/* Subtle Developer Simulation & Admin Review Footer */}
          <footer className="border-t border-slate-800/80 bg-slate-950/75 px-4 sm:px-6 lg:px-8 py-4 mt-8">
            <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
              <div className="flex flex-wrap items-center justify-center md:justify-start gap-1.5">
                <span className="text-[11px] font-medium text-slate-400 mr-1">Simulate State:</span>
                {[
                  { id: 'trial' as const, label: 'Active Trial', active: effectiveStatus === 'trial' && !trialTimeRemaining.isUrgent },
                  { id: 'trial_urgent' as const, label: '<24h Trial', active: effectiveStatus === 'trial' && trialTimeRemaining.isUrgent },
                  { id: 'expired' as const, label: 'Trial Expired', active: effectiveStatus === 'expired' && !isAdSupportedMode },
                  { id: 'pending_approval' as const, label: 'Pending Approval', active: effectiveStatus === 'pending_approval' },
                  { id: 'ad_supported' as const, label: 'With Ads', active: effectiveStatus === 'premium' && isAdSupportedMode },
                  { id: 'premium' as const, label: 'Premium Active', active: effectiveStatus === 'premium' && !isAdSupportedMode },
                ].map((sim) => (
                  <button
                    key={sim.id}
                    type="button"
                    onClick={() => simulateState(sim.id)}
                    className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                      sim.active
                        ? 'bg-indigo-600/20 text-indigo-200 border-indigo-500/50'
                        : 'bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border-slate-800'
                    }`}
                  >
                    {sim.label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={resetTrial}
                  className="px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 text-[11px] font-medium transition whitespace-nowrap shrink-0"
                >
                  Reset 7d
                </button>
              </div>

              <div className="flex items-center justify-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setIsAdminApprovalOpen(true)}
                  className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-700/80 text-[11px] font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Admin Grants &amp; Approvals</span>
                  {pendingRequestsCount > 0 && (
                    <span className="px-1.5 py-0.5 leading-none rounded bg-indigo-600 text-white text-[10px] font-mono tabular-nums">
                      {pendingRequestsCount}
                    </span>
                  )}
                </button>
              </div>
            </div>

            {/* Google Play Store Compliance, Privacy, Child Safety & Deletion Links */}
            <div className="max-w-[1440px] mx-auto mt-3 pt-3 border-t border-slate-800/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-400">
              <div className="flex flex-wrap items-center justify-center sm:justify-start gap-x-4 gap-y-1.5">
                <span className="font-semibold text-slate-300">kidsGuardianPro · Google Play Trust &amp; Safety:</span>
                <button
                  type="button"
                  onClick={() => setComplianceSection('privacy')}
                  className="hover:text-white underline cursor-pointer"
                >
                  Privacy Policy
                </button>
                <button
                  type="button"
                  onClick={() => setComplianceSection('safety')}
                  className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
                >
                  Child Safety &amp; CSAE
                </button>
                <button
                  type="button"
                  onClick={() => setComplianceSection('data_safety')}
                  className="hover:text-white underline cursor-pointer"
                >
                  Data Safety
                </button>
                <button
                  type="button"
                  onClick={() => setComplianceSection('terms')}
                  className="hover:text-white underline cursor-pointer"
                >
                  Terms &amp; Billing
                </button>
                <button
                  type="button"
                  onClick={() => setComplianceSection('deletion')}
                  className="text-rose-300 hover:text-rose-200 underline cursor-pointer"
                >
                  Account Deletion
                </button>
                <button
                  type="button"
                  onClick={() => setComplianceSection('checklist')}
                  className="text-indigo-300 hover:text-indigo-200 underline cursor-pointer"
                >
                  Play Store Readiness
                </button>
              </div>
              <span className="font-mono text-[10px] text-slate-500">
                Contact: gwodajo6@gmail.com · API 35
              </span>
            </div>
          </footer>
        </>
      )}
    </div>
  );
}
