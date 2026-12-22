import {
  BillingPlanId,
  CustomerPremiumGrant,
  PaymentApprovalRequest,
  PaymentMethodType,
  PremiumAddOnId,
} from '../types';

export interface BillingPlanOption {
  id: BillingPlanId;
  name: string;
  priceUsd: number;
  intervalLabel: string;
  perMonthEquivalent: string;
  includesAds: boolean;
  badge?: string;
  description: string;
  highlights: string[];
}

export interface PremiumAddOnOption {
  id: PremiumAddOnId;
  name: string;
  priceUsd: number;
  intervalLabel: string;
  description: string;
}

export const BILLING_PLANS: Record<BillingPlanId, BillingPlanOption> = {
  ad_supported: {
    id: 'ad_supported',
    name: 'Free (With Ads)',
    priceUsd: 0,
    intervalLabel: '/mo',
    perMonthEquivalent: '$0.00 · Ads-Only Core Access',
    includesAds: true,
    badge: 'Ads Only · $0',
    description:
      'Supported exclusively by family-safe sponsor ads. Unlocks core GPS radar, screen time limits, web filters, and ad-unlocked surround audio. Live Camera requires Pro.',
    highlights: [
      'Live GPS Radar & Safe Geofences',
      'Screen Time Limits & Web Filters',
      'Surround Sound Audio (Via Sponsor Ads)',
      'Zero Subscription Fee ($0.00 · No Camera)',
    ],
  },
  monthly: {
    id: 'monthly',
    name: 'Monthly Pro',
    priceUsd: 7.99,
    intervalLabel: '/mo',
    perMonthEquivalent: '$7.99 billed monthly · 100% Ad-Free',
    includesAds: false,
    badge: 'Flexible Monthly',
    description:
      'Zero ads and full access to Social Chat Shield, File Vault, AI Safety Coach, and instant camera & audio.',
    highlights: [
      '100% Ad-Free · All Features Unlocked',
      'Social Chat Shield, File Vault & AI Digest',
      'Up to 5 Family Devices & Priority SOS',
    ],
  },
  annual: {
    id: 'annual',
    name: 'Annual Family Pro',
    priceUsd: 60,
    intervalLabel: '/yr',
    perMonthEquivalent: '$5.00 / mo effective · Save 37%',
    includesAds: false,
    badge: 'Best Value · $60/yr',
    description:
      'Complete 100% ad-free family protection suite for up to 5 devices with every monitoring, safety, and AI feature unlocked.',
    highlights: [
      '100% Ad-Free Console ($60.00/yr · $5/mo)',
      '1. Live GPS Radar & Route History Playback',
      '2. Unlimited Safe Geofences & Hysteresis Buffer',
      '3. Offline BLE Crowd Mesh & Dead-Reckoning Ping',
      '4. Advanced Screen Time, Focus Locks & 24h Schedules',
      '5. App Blocker, Per-App Quotas & SafeSearch Filter',
      '6. Ad-Free Live Camera Stream & Video Check-In',
      '7. Ad-Free Surround Sound Mic & Call/SMS Logs',
      '8. Social Media DM Shield & Full Chat History',
      '9. Remote File Vault & Malicious APK Quarantine',
      '10. AI Safety Coach, Daily Digest & One-Tap SOS (5 Devices)',
    ],
  },
};

export function getBillingPlan(planId?: string): BillingPlanOption {
  if (planId && planId in BILLING_PLANS) {
    return BILLING_PLANS[planId as BillingPlanId];
  }
  return BILLING_PLANS.annual;
}

export const PREMIUM_ADDONS: Record<PremiumAddOnId, PremiumAddOnOption> = {
  extra_devices_5: {
    id: 'extra_devices_5',
    name: '+5 Extra Child Device Slots',
    priceUsd: 2.99,
    intervalLabel: '/mo',
    description: 'Expand family protection across phones, tablets, and Chromebooks.',
  },
  sos_concierge: {
    id: 'sos_concierge',
    name: '24/7 SOS Panic & Concierge Dispatch',
    priceUsd: 3.99,
    intervalLabel: '/mo',
    description: 'Dedicated panic button with instant multi-guardian SMS and priority dispatch.',
  },
  teen_drive_telemetry: {
    id: 'teen_drive_telemetry',
    name: 'Teen Drive Speed & Route Analytics',
    priceUsd: 2.49,
    intervalLabel: '/mo',
    description: 'Real-time overspeed alerts, trip logs, and 30-day route history export.',
  },
  medical_disaster_assist: {
    id: 'medical_disaster_assist',
    name: 'Medical Assistance & Disaster Response',
    priceUsd: 3.49,
    intervalLabel: '/mo',
    description: 'One-tap EMS dispatch with Medical ID card, regional hazard alerts, and shelter routing.',
  },
  roadside_crash_detect: {
    id: 'roadside_crash_detect',
    name: '24/7 Roadside Assistance & Crash Detection',
    priceUsd: 3.99,
    intervalLabel: '/mo',
    description: 'Automatic G-force impact SOS countdown plus 24/7 towing, tire, jump-start, and lockout help.',
  },
  identity_theft_shield: {
    id: 'identity_theft_shield',
    name: 'Identity Theft & Dark-Web Protection',
    priceUsd: 2.99,
    intervalLabel: '/mo',
    description: 'Continuous breach scanning for emails, national/school IDs, cards, and instant ID freeze.',
  },
  stolen_phone_guard: {
    id: 'stolen_phone_guard',
    name: 'Stolen Phone & Anti-Theft Protection',
    priceUsd: 1.99,
    intervalLabel: '/mo',
    description: 'Remote anti-theft lock screen, loud siren alarm, SIM-swap block, intruder selfie, and wipe.',
  },
};

export function calculatePlanTotalUsd(planId: BillingPlanId, addOnIds: PremiumAddOnId[] = []): number {
  const base = getBillingPlan(planId).priceUsd;
  const addOnsTotal = addOnIds.reduce((sum, id) => sum + (PREMIUM_ADDONS[id]?.priceUsd ?? 0), 0);
  return Number((base + addOnsTotal).toFixed(2));
}

export function normalizeContactIdentifier(raw: string): {
  contactType: 'email' | 'phone';
  normalized: string;
  display: string;
} {
  const trimmed = raw.trim();
  const isEmail = trimmed.includes('@');
  if (isEmail) {
    return {
      contactType: 'email',
      normalized: trimmed.toLowerCase(),
      display: trimmed,
    };
  }
  const digits = trimmed.replace(/\D/g, '');
  return {
    contactType: 'phone',
    normalized: digits.length >= 6 ? digits : trimmed.toLowerCase(),
    display: trimmed,
  };
}

export interface CheckoutSubmissionPayload {
  userName: string;
  userIdentifier: string;
  planId: BillingPlanId;
  addOnIds?: PremiumAddOnId[];
  paymentMethod: PaymentMethodType;
  paymentReference: string;
  cardLast4?: string;
}

export interface CheckoutGatewayResponse {
  checkoutSessionId: string;
  subscriptionStatus: 'pending_approval';
  requiresAdminApproval: boolean;
  paymentRequest: PaymentApprovalRequest;
}

/**
 * Modular payment gateway client structured for Stripe Checkout / mobile money webhook flows.
 * Note: All completed payments transition the account into `pending_approval` until an administrator approves.
 */
export async function submitPaymentCheckout(
  payload: CheckoutSubmissionPayload
): Promise<CheckoutGatewayResponse> {
  const plan = BILLING_PLANS[payload.planId];
  const addOnIds = payload.addOnIds || [];
  const totalUsd = calculatePlanTotalUsd(payload.planId, addOnIds);
  const fallbackRequest: PaymentApprovalRequest = {
    id: `pay_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    userName: payload.userName || 'Family Guardian',
    userIdentifier: payload.userIdentifier || 'gwodajo6@gmail.com',
    planId: payload.planId,
    planName: `Kids Guardian · ${plan.name}`,
    addOnIds,
    amountUsd: totalUsd,
    paymentMethod: payload.paymentMethod,
    paymentReference: payload.paymentReference,
    cardLast4: payload.cardLast4,
    submittedAt: new Date().toISOString(),
    status: 'pending',
  };

  try {
    const response = await fetch('/api/subscription/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`);
    }
    return (await response.json()) as CheckoutGatewayResponse;
  } catch {
    return {
      checkoutSessionId: `cs_local_${fallbackRequest.id}`,
      subscriptionStatus: 'pending_approval',
      requiresAdminApproval: true,
      paymentRequest: fallbackRequest,
    };
  }
}

export async function submitAdminPaymentReview(
  requestId: string,
  decision: 'approved' | 'declined',
  adminNote?: string
): Promise<{ ok: boolean }> {
  try {
    const response = await fetch('/api/subscription/admin/review', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ requestId, decision, adminNote }),
    });
    return { ok: response.ok };
  } catch {
    return { ok: true };
  }
}

export async function grantCustomerPremiumViaApi(
  grant: CustomerPremiumGrant
): Promise<{ ok: boolean; grant?: CustomerPremiumGrant }> {
  try {
    const response = await fetch('/api/subscription/admin/grant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(grant),
    });
    if (!response.ok) return { ok: false };
    return (await response.json()) as { ok: boolean; grant?: CustomerPremiumGrant };
  } catch {
    return { ok: true, grant };
  }
}

export async function revokeCustomerGrantViaApi(grantId: string): Promise<{ ok: boolean }> {
  try {
    const response = await fetch('/api/subscription/admin/revoke', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ grantId }),
    });
    return { ok: response.ok };
  } catch {
    return { ok: true };
  }
}
