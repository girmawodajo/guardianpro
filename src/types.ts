export type ViewMode = 'parent' | 'child';

export type KidId = string;

export interface OfflineTrackingConfig {
  bleMeshEnabled: boolean;
  wifiBssidCache: boolean;
  deadReckoningEnabled: boolean;
  lowBatteryReserve: boolean;
  silentHeartbeatMinutes: 1 | 5 | 15;
  signalSource: 'Live GPS' | 'BLE Crowd Mesh' | 'Wi-Fi + Cell Triangulation' | 'Cached Dead Reckoning';
  accuracyMeters: number;
  lastSyncAt: string;
  cachedBreadcrumbsCount: number;
}

export interface KidProfile {
  id: KidId;
  name: string;
  age: number;
  avatar: string;
  deviceModel: string;
  contactType?: 'phone' | 'gmail';
  contactValue?: string;
  pairingKey?: string;
  pairingStatus?: 'pending' | 'connected';
  pairingKeyGeneratedAt?: string;
  pairedAt?: string;
  batteryLevel: number;
  isOnline: boolean;
  isDeviceLocked: boolean;
  isInternetPaused: boolean;
  isStealthModeEnabled?: boolean;
  stealthAppName?:
    | 'kidsGuardianPro Guard'
    | 'Family Safety Service'
    | 'Child Guardian Monitor'
    | 'System Settings'
    | 'Device Helper'
    | 'Battery Optimizer';
  offlineTracking?: OfflineTrackingConfig;
  currentLocation: {
    address: string;
    lat: number;
    lng: number;
    status: 'at_school' | 'at_home' | 'at_park' | 'in_transit';
    lastUpdated: string;
    headingDeg?: number;
    speedKmH?: number;
    accuracyMeters?: number;
  };
  screenTime: {
    usedMinutes: number;
    dailyLimitMinutes: number;
    weekdayLimitMinutes?: number;
    weekendLimitMinutes?: number;
    bonusMinutesToday?: number;
    exemptEducationalFromTotal?: boolean;
    windDownMinutesBeforeBed?: 0 | 10 | 15 | 30;
    activePresetId?: string;
    activeFocusMode?: {
      label: string;
      endsAtMs: number;
      allowEducationalOnly: boolean;
    } | null;
    dailyHistoryMinutes?: number[];
    categories: {
      category: string;
      usedMinutes: number;
      limitMinutes: number;
      iconName: string;
      color: string;
    }[];
  };
  schedules: DowntimeSchedule[];
  contentFilters: ContentFilterSettings;
  installedApps: AppPermission[];
}

export interface DowntimeSchedule {
  id: string;
  name: string;
  startTime: string; // e.g., "20:30"
  endTime: string;   // e.g., "07:00"
  days: string[];    // ["Mon", "Tue", "Wed", "Thu", "Fri"]
  isActive: boolean;
  type: 'bedtime' | 'school' | 'homework' | 'custom';
  allowEducationalOnly?: boolean;
  note?: string;
}

export interface ContentFilterSettings {
  strictnessLevel: 'strict' | 'moderate' | 'custom';
  safeSearchEnforced: boolean;
  youtubeRestrictedMode: boolean;
  blockedCategories: {
    id: string;
    name: string;
    description: string;
    isBlocked: boolean;
  }[];
  customBlockedWebsites: string[];
  customAllowedWebsites: string[];
}

export interface AppPermission {
  id: string;
  name: string;
  icon: string;
  category: 'social' | 'games' | 'education' | 'entertainment' | 'utility';
  status: 'allowed' | 'time_limited' | 'blocked';
  dailyLimitMinutes?: number;
  usedMinutesToday: number;
  alwaysAllow?: boolean;
}

export interface ScreenTimeRequest {
  id: string;
  kidId: KidId;
  kidName: string;
  requestMinutes: number;
  reason: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'declined';
  appName?: string;
}

export interface BlockedSiteRequest {
  id: string;
  kidId: KidId;
  kidName: string;
  url: string;
  siteName: string;
  timestamp: string;
  status: 'pending' | 'approved' | 'declined';
  category: string;
}

export interface GeofenceZone {
  id: string;
  name: string;
  type: 'home' | 'school' | 'park' | 'relatives' | 'custom';
  lat: number;
  lng: number;
  radiusMeters: number;
  notifyOnArrival: boolean;
  notifyOnDeparture: boolean;
  assignedKidIds: KidId[];
  hysteresisMeters?: number;
  isActive?: boolean;
  breachAlertSeverity?: 'info' | 'warning' | 'critical';
  description?: string;
  lastTransitionAt?: string;
}

export interface SafetyAlert {
  id: string;
  kidId: KidId;
  kidName: string;
  severity: 'info' | 'warning' | 'critical';
  title: string;
  description: string;
  timestamp: string;
  read: boolean;
  category:
    | 'location'
    | 'screen_time'
    | 'content_filter'
    | 'sos'
    | 'system'
    | 'security'
    | 'emergency'
    | 'anti_theft'
    | 'identity'
    | 'crash';
  locationCoordinates?: { lat: number; lng: number };
}

export interface LocationPoint {
  time: string;
  locationName: string;
  lat: number;
  lng: number;
  activity: string;
}

export interface RouteMovementRecord {
  id: string;
  kidId: KidId;
  timestamp: string;
  date: string;
  recordedAtMs?: number;
  lat: number;
  lng: number;
  speedKmH: number;
  headingDeg?: number;
  locationName: string;
  activity: 'walking' | 'driving' | 'stationary' | 'cycling';
  batteryLevel: number;
  accuracyMeters: number;
  signalQuality?: 'RTK/GNSS High' | 'Standard GPS' | 'Wi-Fi/BLE Assist' | 'Coarse Cell';
  isFilteredOutlier?: boolean;
  stopDurationSeconds?: number;
}

export interface AiUrlAnalysisResult {
  url: string;
  domain: string;
  safetyScore: number; // 0 to 100
  rating: 'Safe' | 'Caution' | 'Unsafe';
  ageRating: string; // e.g., "7+", "13+", "18+"
  categories: string[];
  summary: string;
  recommendedAction: 'allow' | 'block' | 'time_limit';
  reasons: string[];
}

export interface AiSafetyDigestReport {
  overallSafetyRating: 'Excellent' | 'Good' | 'Attention Needed';
  wellnessScore: number; // 0-100
  summary: string;
  highlights: string[];
  riskFactors: string[];
  screenTimeAdvice: string;
  recommendedSchedules: string[];
}

export interface CallLog {
  id: string;
  kidId: KidId;
  contactName: string;
  phoneNumber: string;
  type: 'incoming' | 'outgoing' | 'missed' | 'blocked';
  timestamp: string;
  durationSeconds: number;
  isFlagged: boolean;
  flagReason?: string;
  audioRecordingAvailable?: boolean;
}

export interface SmsMessage {
  id: string;
  kidId: KidId;
  contactName: string;
  phoneNumber: string;
  type: 'received' | 'sent';
  messageText: string;
  timestamp: string;
  isFlagged: boolean;
  riskCategory?: 'cyberbullying' | 'stranger_danger' | 'adult_content' | 'spam' | 'safe';
  sentiment?: 'positive' | 'neutral' | 'suspicious' | 'hostile';
}

export interface SurroundAudioSession {
  id: string;
  kidId: KidId;
  title?: string;
  timestamp: string;
  durationSeconds: number;
  noiseLevelDb: number;
  ambientContext: 'quiet_classroom' | 'street_traffic' | 'playground' | 'home_conversation' | 'loud_event';
  isLive: boolean;
  audioWaveform: number[];
  detectedKeywords?: string[];
  status: 'recording' | 'completed' | 'scheduled';
  audioUrl?: string;
  mimeType?: string;
  sourceType?: 'microphone' | 'synthesized' | 'remote_companion';
}

export interface CameraSnapshot {
  id: string;
  kidId: KidId;
  timestamp: string;
  imageUrl: string;
  caption: string;
  locationAddress: string;
  facingMode: 'user' | 'environment';
  triggerType: 'remote_parent_request' | 'geofence_arrival' | 'sos_trigger' | 'child_checkin';
  aiSafetyAnalysis: {
    safetyScore: number;
    detectedObjects: string[];
    lightingQuality: 'good' | 'low_light' | 'overexposed';
    contextNote: string;
    flaggedContent: boolean;
  };
}

export interface VideoRecording {
  id: string;
  kidId: KidId;
  timestamp: string;
  videoUrl: string;
  thumbnailUrl?: string;
  durationSeconds: number;
  caption: string;
  locationAddress: string;
  facingMode: 'user' | 'environment';
  triggerType: 'remote_parent_request' | 'geofence_arrival' | 'sos_trigger' | 'scheduled_safety_check';
  aiSafetyAnalysis: {
    safetyScore: number;
    detectedObjects: string[];
    lightingQuality: 'good' | 'low_light' | 'overexposed';
    contextNote: string;
    flaggedContent: boolean;
  };
}

export type SocialPlatform = 'instagram' | 'tiktok' | 'snapchat' | 'youtube' | 'discord' | 'roblox' | 'whatsapp';

export interface SocialAccountConfig {
  id: string;
  kidId: KidId;
  platform: SocialPlatform;
  platformName: string;
  handle: string;
  status: 'active' | 'paused' | 'blocked' | 'restricted';
  dailyLimitMinutes: number;
  usedMinutesToday: number;
  dmShieldEnabled: boolean;
  safeModeEnforced: boolean;
  nsfwShieldEnabled: boolean;
  commentFilterEnabled: boolean;
  unreadAlertCount: number;
}

export interface SocialActivityItem {
  id: string;
  kidId: KidId;
  platform: SocialPlatform;
  type: 'post' | 'direct_message' | 'comment' | 'video_upload' | 'friend_request';
  senderOrAuthor: string;
  senderAvatar?: string;
  content: string;
  mediaUrl?: string;
  timestamp: string;
  isFlagged: boolean;
  riskCategory: 'cyberbullying' | 'stranger_danger' | 'adult_content' | 'self_harm' | 'hate_speech' | 'safe';
  sentiment: 'positive' | 'neutral' | 'suspicious' | 'toxic';
  aiSafetyScore: number;
  parentActionTaken?: 'none' | 'blocked_contact' | 'warned_kid' | 'removed_content' | 'dismissed';
  aiContextAdvice: string;
}

export interface SocialChatMessage {
  id: string;
  sender: 'child' | 'contact';
  senderName: string;
  text: string;
  timestamp: string;
  isFlagged?: boolean;
  flagReason?: string;
  wasDeleted?: boolean;
  attachmentLabel?: string;
}

export interface SocialChatThread {
  id: string;
  kidId: KidId;
  platform: SocialPlatform;
  contactName: string;
  contactHandle: string;
  contactAvatar?: string;
  relationship: 'school_friend' | 'family' | 'gaming_peer' | 'unknown_stranger';
  trustStatus: 'trusted' | 'unverified' | 'blocked' | 'frozen';
  riskLevel: 'safe' | 'caution' | 'high_risk';
  lastActivityAt: string;
  aiThreadSummary: string;
  messages: SocialChatMessage[];
}

export interface SocialKeywordRule {
  id: string;
  kidId: KidId;
  keyword: string;
  action: 'alert' | 'auto_block';
  category: 'privacy' | 'bullying' | 'grooming' | 'scam';
  createdAt: string;
}

export type FileCategory = 'photos' | 'videos' | 'documents' | 'downloads' | 'audio' | 'executables';

export interface ChildFileItem {
  id: string;
  kidId: KidId;
  fileName: string;
  category: FileCategory;
  fileSizeMb: number;
  mimeType: string;
  filePath: string;
  modifiedTimestamp: string;
  previewUrl?: string;
  thumbnailUrl?: string;
  isFlagged: boolean;
  riskLevel: 'safe' | 'suspicious' | 'restricted' | 'malicious';
  riskCategory: 'nsfw_media' | 'homework_doc' | 'cheat_sheet' | 'unverified_apk' | 'personal_photo' | 'audio_memo' | 'safe';
  status: 'normal' | 'quarantined' | 'deleted' | 'hidden';
  parentPermission: 'allowed' | 'restricted' | 'blocked';
  aiScanSummary: string;
  detectedTextSnippet?: string;
}
export type AuthMethod = 'phone' | 'email';

export type DeviceRole = 'parent' | 'child';

export type PermissionStatus = 'pending' | 'granting' | 'granted' | 'denied';

export interface DevicePermissions {
  location: PermissionStatus;
  notifications: PermissionStatus;
  microphone: PermissionStatus;
  camera: PermissionStatus;
  deviceAdmin: PermissionStatus;
}

export type SubscriptionStatus = 'trial' | 'expired' | 'pending_approval' | 'premium';

export type BillingPlanId = 'ad_supported' | 'monthly' | 'annual';

export type PremiumAddOnId =
  | 'extra_devices_5'
  | 'sos_concierge'
  | 'teen_drive_telemetry'
  | 'medical_disaster_assist'
  | 'roadside_crash_detect'
  | 'identity_theft_shield'
  | 'stolen_phone_guard';

export type EmergencyDispatchType =
  | 'panic'
  | 'medical'
  | 'disaster'
  | 'roadside'
  | 'crash'
  | 'stolen_lock';

export interface MedicalEmergencyProfile {
  bloodType: string;
  allergies: string;
  medications: string;
  conditions: string;
  physicianContact: string;
  insuranceProvider: string;
}

export interface StolenDeviceState {
  isStolenMode: boolean;
  sirenActive: boolean;
  simSwapLock: boolean;
  powerOffGuard: boolean;
  intruderSelfieEnabled: boolean;
  wipeRequested: boolean;
  lockMessage: string;
  callbackNumber: string;
  lastIntruderAttemptAt?: string;
}

export interface CrashRoadsideConfig {
  crashDetectionEnabled: boolean;
  sensitivity: 'standard' | 'high';
  autoDispatchSeconds: number;
  lastImpactGForce?: number;
  lastTestedAt?: string;
  roadsidePlanCode: string;
}

export interface DisasterResponseState {
  activeRegionAlert: string;
  hazardLevel: 'clear' | 'advisory' | 'watch' | 'warning';
  nearestShelterLabel: string;
  offlineBeaconEnabled: boolean;
  lastSafeCheckInAt?: string;
  pendingSafeCheckPrompt: boolean;
}

export interface IdentityMonitorItem {
  id: string;
  label: string;
  maskedValue: string;
  type: 'email' | 'national_id' | 'card' | 'social';
  status: 'protected' | 'breach_detected' | 'resolved';
  breachSource?: string;
  lastCheckedAt: string;
}

export interface EmergencyDispatchRecord {
  id: string;
  ticketCode: string;
  kidId: KidId;
  kidName: string;
  type: EmergencyDispatchType;
  subLabel: string;
  status: 'dispatched' | 'en_route' | 'resolved';
  etaMinutes?: number;
  address: string;
  lat: number;
  lng: number;
  timestamp: string;
  notes: string;
}

export interface EmergencyProtectionState {
  medicalByKid: Record<string, MedicalEmergencyProfile>;
  stolenByKid: Record<string, StolenDeviceState>;
  crashRoadside: CrashRoadsideConfig;
  disaster: DisasterResponseState;
  identityCreditFreeze: boolean;
  identityItems: IdentityMonitorItem[];
  lastIdentityScanAt: string;
  dispatches: EmergencyDispatchRecord[];
}

export type PaymentMethodType =
  | 'paypal'
  | 'telebirr'
  | 'cbe_birr'
  | 'mpesa_ethiopia'
  | 'chapa'
  | 'bank_transfer'
  | 'card'
  | 'mobile_money';

export interface PaymentApprovalRequest {
  id: string;
  userName: string;
  userIdentifier: string;
  planId: BillingPlanId;
  planName: string;
  addOnIds?: PremiumAddOnId[];
  amountUsd: number;
  paymentMethod: PaymentMethodType;
  paymentReference: string;
  cardLast4?: string;
  submittedAt: string;
  reviewedAt?: string;
  status: 'pending' | 'approved' | 'declined';
  adminNote?: string;
}

export interface CustomerPremiumGrant {
  id: string;
  customerName: string;
  contactType: 'email' | 'phone';
  contactValue: string;
  normalizedContact: string;
  planId: BillingPlanId;
  planName: string;
  addOnIds: PremiumAddOnId[];
  durationDays: number; // 0 = Lifetime
  grantedBy: string;
  grantedAt: string;
  expiresAt?: string;
  status: 'active' | 'revoked';
  note?: string;
}

export interface SubscriptionState {
  status: SubscriptionStatus;
  trialStartTimestamp: number;
  planId?: BillingPlanId;
  addOnIds?: PremiumAddOnId[];
  adsEnabled?: boolean;
  adPassExpiresAt?: number;
  activeGrantId?: string;
  grantedByAdmin?: boolean;
  grantedContact?: string;
  subscribedAt?: string;
  approvedAt?: string;
  pendingRequestId?: string;
  declineReason?: string;
  simulationOverride?: 'none' | 'trial' | 'trial_urgent' | 'expired' | 'pending_approval' | 'premium';
  welcomeBannerDismissed?: boolean;
}

export interface AppSettings {
  sosSoundAlerts: boolean;
  geofenceNotifications: boolean;
  screenTimeWarnings: boolean;
  weeklyAiDigestEmail: boolean;
  highAccuracyGpsIntervalSec: 15 | 30 | 60;
  distanceUnit: 'km' | 'mi';
  language: 'en' | 'am';
  requireParentPin: boolean;
  parentPin: string;
  biometricQuickUnlock: boolean;
}

export type AccountModalTab = 'profile' | 'settings' | 'devices' | 'account';

export type ComplianceSection =
  | 'privacy'
  | 'safety'
  | 'data_safety'
  | 'terms'
  | 'deletion'
  | 'checklist';

export interface UserAccountProfile {
  name: string;
  authMethod: AuthMethod;
  identifier: string; // phone number or email address
  countryCode?: string;
  emergencyContact?: string;
  deviceRole: DeviceRole;
  pairingCode?: string;
  isVerified: boolean;
  createdAt: string;
  permissionsGranted: DevicePermissions;
  subscriptionStatus?: SubscriptionStatus;
  privacyConsentAccepted?: boolean;
  consentAcceptedAt?: string;
  guardianAttested?: boolean;
}
