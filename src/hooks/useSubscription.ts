import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  BillingPlanId,
  CustomerPremiumGrant,
  PaymentApprovalRequest,
  PaymentMethodType,
  PremiumAddOnId,
  SubscriptionState,
  SubscriptionStatus,
  UserAccountProfile,
} from '../types';
import {
  BILLING_PLANS,
  grantCustomerPremiumViaApi,
  normalizeContactIdentifier,
  revokeCustomerGrantViaApi,
  submitAdminPaymentReview,
  submitPaymentCheckout,
} from '../utils/paymentGateway';

export const TRIAL_DURATION_MS = 7 * 24 * 60 * 60 * 1000; // 168 hours (7 days)
export const AD_PASS_DURATION_MS = 24 * 60 * 60 * 1000; // 24 hours per sponsored ad unlock
const SUBSCRIPTION_STORAGE_KEY = 'kg_subscription_state';
const PAYMENT_REQUESTS_STORAGE_KEY = 'kg_payment_requests';
const CUSTOMER_GRANTS_STORAGE_KEY = 'kg_customer_grants';

export type SimulationMode =
  | 'none'
  | 'trial'
  | 'trial_urgent'
  | 'expired'
  | 'pending_approval'
  | 'ad_supported'
  | 'premium';

export interface TrialTimeRemaining {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isUrgent: boolean; // < 24 hours left
  isExpired: boolean;
  formattedLong: string; // e.g. "6 days, 14 hours left in your Free Trial"
  formattedCompact: string; // e.g. "6d 14h 12m"
}

const INITIAL_SEED_GRANTS: CustomerPremiumGrant[] = [
  {
    id: 'grant_seed_1',
    customerName: 'Elena Martinez',
    contactType: 'phone',
    contactValue: '+1 (555) 234-8890',
    normalizedContact: '15552348890',
    planId: 'annual',
    planName: 'Annual Plan',
    addOnIds: ['sos_concierge'],
    durationDays: 365,
    grantedBy: 'gwodajo6@gmail.com',
    grantedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
    expiresAt: new Date(Date.now() + 362 * 24 * 60 * 60 * 1000).toISOString(),
    status: 'active',
    note: 'VIP Annual Family Grant',
  },
];

function createDefaultSubscriptionState(): SubscriptionState {
  return {
    status: 'trial',
    trialStartTimestamp: Date.now(),
    simulationOverride: 'none',
    welcomeBannerDismissed: false,
  };
}

function loadSubscriptionState(): SubscriptionState {
  if (typeof window === 'undefined') return createDefaultSubscriptionState();
  try {
    const saved = localStorage.getItem(SUBSCRIPTION_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved) as SubscriptionState;
      if (parsed && typeof parsed.trialStartTimestamp === 'number' && parsed.status) {
        const safePlan =
          parsed.planId && parsed.planId in BILLING_PLANS ? parsed.planId : parsed.planId ? 'annual' : undefined;
        return { ...parsed, planId: safePlan };
      }
    }
  } catch {
    // ignore storage parse failure
  }
  const initial = createDefaultSubscriptionState();
  try {
    localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(initial));
  } catch {
    // ignore storage write failure
  }
  return initial;
}

function loadPaymentRequests(): PaymentApprovalRequest[] {
  if (typeof window === 'undefined') return [];
  try {
    const saved = localStorage.getItem(PAYMENT_REQUESTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

function loadCustomerGrants(): CustomerPremiumGrant[] {
  if (typeof window === 'undefined') return INITIAL_SEED_GRANTS;
  try {
    const saved = localStorage.getItem(CUSTOMER_GRANTS_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return INITIAL_SEED_GRANTS;
}

export function formatTrialRemaining(remainingMs: number): TrialTimeRemaining {
  const clamped = Math.max(0, remainingMs);
  const totalSeconds = Math.floor(clamped / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const isExpired = clamped <= 0;
  const isUrgent = !isExpired && clamped < 24 * 60 * 60 * 1000;

  let formattedLong = 'Your 7-day Free Trial has expired';
  if (!isExpired) {
    if (days > 0) {
      formattedLong = `${days} ${days === 1 ? 'day' : 'days'}, ${hours} ${hours === 1 ? 'hour' : 'hours'} left in your Free Trial`;
    } else if (hours > 0) {
      formattedLong = `${hours} ${hours === 1 ? 'hour' : 'hours'}, ${minutes} ${minutes === 1 ? 'minute' : 'minutes'} left in your Free Trial`;
    } else {
      formattedLong = `${Math.max(1, minutes)} ${minutes === 1 ? 'minute' : 'minutes'} left in your Free Trial`;
    }
  }

  const formattedCompact = isExpired
    ? '0d 00h 00m'
    : `${days}d ${String(hours).padStart(2, '0')}h ${String(minutes).padStart(2, '0')}m`;

  return {
    totalMs: clamped,
    days,
    hours,
    minutes,
    seconds,
    isUrgent,
    isExpired,
    formattedLong,
    formattedCompact,
  };
}

export function useSubscription(userProfile: UserAccountProfile | null) {
  const [subscription, setSubscription] = useState<SubscriptionState>(loadSubscriptionState);
  const [paymentRequests, setPaymentRequests] = useState<PaymentApprovalRequest[]>(loadPaymentRequests);
  const [customerGrants, setCustomerGrants] = useState<CustomerPremiumGrant[]>(loadCustomerGrants);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());
  const [isSubmittingPayment, setIsSubmittingPayment] = useState(false);

  // Sync to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(SUBSCRIPTION_STORAGE_KEY, JSON.stringify(subscription));
    } catch {
      // ignore
    }
  }, [subscription]);

  useEffect(() => {
    try {
      localStorage.setItem(PAYMENT_REQUESTS_STORAGE_KEY, JSON.stringify(paymentRequests));
    } catch {
      // ignore
    }
  }, [paymentRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOMER_GRANTS_STORAGE_KEY, JSON.stringify(customerGrants));
    } catch {
      // ignore
    }
  }, [customerGrants]);

  // Live countdown ticker (every 10 seconds + immediate tick on tab focus)
  useEffect(() => {
    const interval = setInterval(() => setNowMs(Date.now()), 10000);
    const onFocus = () => setNowMs(Date.now());
    window.addEventListener('focus', onFocus);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onFocus);
    };
  }, []);

  // Automatically check if current user's phone/email has an active Admin Customer Grant
  useEffect(() => {
    const currentIdentifier = userProfile?.identifier || 'gwodajo6@gmail.com';
    const { normalized } = normalizeContactIdentifier(currentIdentifier);
    const matchingGrant = customerGrants.find(
      (g) =>
        g.status === 'active' &&
        g.normalizedContact === normalized &&
        (!g.expiresAt || new Date(g.expiresAt).getTime() > nowMs)
    );

    if (
      matchingGrant &&
      (!subscription.simulationOverride || subscription.simulationOverride === 'none') &&
      (subscription.status !== 'premium' || subscription.activeGrantId !== matchingGrant.id)
    ) {
      setSubscription((prev) => ({
        ...prev,
        status: 'premium',
        planId: matchingGrant.planId,
        addOnIds: matchingGrant.addOnIds,
        adsEnabled: matchingGrant.planId === 'ad_supported',
        activeGrantId: matchingGrant.id,
        grantedByAdmin: true,
        grantedContact: matchingGrant.contactValue,
        approvedAt: matchingGrant.grantedAt,
        declineReason: undefined,
        welcomeBannerDismissed: false,
      }));
    }
  }, [
    customerGrants,
    userProfile?.identifier,
    nowMs,
    subscription.simulationOverride,
    subscription.status,
    subscription.activeGrantId,
  ]);

  // Automatically expire live trial once 7 days (168 hours) have passed (when not overridden by simulation)
  useEffect(() => {
    if (
      subscription.status === 'trial' &&
      (!subscription.simulationOverride || subscription.simulationOverride === 'none')
    ) {
      const elapsed = nowMs - subscription.trialStartTimestamp;
      if (elapsed >= TRIAL_DURATION_MS) {
        setSubscription((prev) => (prev.status === 'trial' ? { ...prev, status: 'expired' } : prev));
      }
    }
  }, [nowMs, subscription.status, subscription.trialStartTimestamp, subscription.simulationOverride]);

  const effectiveStatus: SubscriptionStatus = useMemo(() => {
    if (subscription.status === 'premium') return 'premium';
    if (subscription.status === 'pending_approval') return 'pending_approval';
    if (subscription.status === 'expired') return 'expired';
    const remaining = TRIAL_DURATION_MS - (nowMs - subscription.trialStartTimestamp);
    return remaining <= 0 ? 'expired' : 'trial';
  }, [subscription.status, subscription.trialStartTimestamp, nowMs]);

  const trialTimeRemaining = useMemo(() => {
    if (effectiveStatus === 'expired' || effectiveStatus === 'premium') {
      return formatTrialRemaining(0);
    }
    const remaining = TRIAL_DURATION_MS - (nowMs - subscription.trialStartTimestamp);
    return formatTrialRemaining(remaining);
  }, [effectiveStatus, subscription.trialStartTimestamp, nowMs]);

  const hasActiveAdPass = Boolean(subscription.adPassExpiresAt && subscription.adPassExpiresAt > nowMs);
  const isAdSupportedMode =
    (effectiveStatus === 'premium' && subscription.planId === 'ad_supported') ||
    (effectiveStatus !== 'premium' && hasActiveAdPass);

  // Core access unlocks during active trial, paid premium, OR Free (With Ads) / 24h Sponsor Ad Pass
  const hasPremiumAccess =
    effectiveStatus === 'premium' ||
    (effectiveStatus === 'trial' && !trialTimeRemaining.isExpired) ||
    hasActiveAdPass;

  // Full Ad-Free Pro access (Social Chat Shield, File Vault, AI Coach/Digest, Multi-Device)
  const hasFullPremiumAccess =
    (effectiveStatus === 'trial' && !trialTimeRemaining.isExpired) ||
    (effectiveStatus === 'premium' && !isAdSupportedMode);

  const pendingApprovalRequest = useMemo(() => {
    if (subscription.pendingRequestId) {
      const found = paymentRequests.find((r) => r.id === subscription.pendingRequestId);
      if (found) return found;
    }
    return paymentRequests.find((r) => r.status === 'pending') || null;
  }, [paymentRequests, subscription.pendingRequestId]);

  const pendingRequestsCount = useMemo(
    () => paymentRequests.filter((r) => r.status === 'pending').length,
    [paymentRequests]
  );

  // Called when registration/onboarding completes to ensure clean 7-day start for new account
  const ensureTrialStartedForNewUser = useCallback(() => {
    setSubscription((prev) => {
      if (prev.trialStartTimestamp) return prev;
      return {
        ...prev,
        status: 'trial',
        trialStartTimestamp: Date.now(),
        simulationOverride: 'none',
      };
    });
  }, []);

  // Developer / testing state simulator
  const simulateState = useCallback(
    (mode: Exclude<SimulationMode, 'none'>) => {
      const now = Date.now();
      setNowMs(now);

      if (mode === 'trial') {
        const tenHoursMs = 10 * 60 * 60 * 1000;
        setSubscription({
          status: 'trial',
          trialStartTimestamp: now - tenHoursMs,
          simulationOverride: 'trial',
          welcomeBannerDismissed: false,
        });
        return;
      }

      if (mode === 'trial_urgent') {
        const fourteenHoursRemainingOffset = TRIAL_DURATION_MS - 14 * 60 * 60 * 1000;
        setSubscription({
          status: 'trial',
          trialStartTimestamp: now - fourteenHoursRemainingOffset,
          simulationOverride: 'trial_urgent',
          welcomeBannerDismissed: false,
        });
        return;
      }

      if (mode === 'expired') {
        setSubscription({
          status: 'expired',
          trialStartTimestamp: now - TRIAL_DURATION_MS - 60000,
          simulationOverride: 'expired',
          welcomeBannerDismissed: false,
        });
        return;
      }

      if (mode === 'pending_approval') {
        const simId = `pay_sim_${now}`;
        const existingPending = paymentRequests.find((r) => r.status === 'pending');
        if (!existingPending) {
          const simReq: PaymentApprovalRequest = {
            id: simId,
            userName: userProfile?.name || 'Family Guardian',
            userIdentifier: userProfile?.identifier || 'gwodajo6@gmail.com',
            planId: 'annual',
            planName: 'Kids Guardian · Annual Plan',
            amountUsd: BILLING_PLANS.annual.priceUsd,
            paymentMethod: 'card',
            paymentReference: `KG-${String(now).slice(-6)}`,
            cardLast4: '4242',
            submittedAt: new Date(now).toISOString(),
            status: 'pending',
          };
          setPaymentRequests((prev) => [simReq, ...prev]);
          setSubscription((prev) => ({
            ...prev,
            status: 'pending_approval',
            planId: 'annual',
            pendingRequestId: simId,
            subscribedAt: new Date(now).toISOString(),
            simulationOverride: 'pending_approval',
          }));
        } else {
          setSubscription((prev) => ({
            ...prev,
            status: 'pending_approval',
            planId: existingPending.planId,
            pendingRequestId: existingPending.id,
            subscribedAt: existingPending.submittedAt,
            simulationOverride: 'pending_approval',
          }));
        }
        return;
      }

      if (mode === 'ad_supported') {
        setSubscription((prev) => ({
          ...prev,
          status: 'premium',
          planId: 'ad_supported',
          adsEnabled: true,
          adPassExpiresAt: now + AD_PASS_DURATION_MS,
          approvedAt: new Date(now).toISOString(),
          subscribedAt: prev.subscribedAt || new Date(now).toISOString(),
          declineReason: undefined,
          simulationOverride: 'ad_supported',
          welcomeBannerDismissed: false,
        }));
        return;
      }

      if (mode === 'premium') {
        setSubscription((prev) => ({
          ...prev,
          status: 'premium',
          planId: prev.planId && prev.planId !== 'ad_supported' ? prev.planId : 'annual',
          adsEnabled: false,
          adPassExpiresAt: undefined,
          approvedAt: new Date(now).toISOString(),
          subscribedAt: prev.subscribedAt || new Date(now).toISOString(),
          declineReason: undefined,
          simulationOverride: 'premium',
          welcomeBannerDismissed: false,
        }));
      }
    },
    [paymentRequests, userProfile?.identifier, userProfile?.name]
  );

  // Submit checkout payment -> enters `pending_approval` waiting for admin approval
  const submitPaymentForApproval = useCallback(
    async (input: {
      planId: BillingPlanId;
      addOnIds?: PremiumAddOnId[];
      paymentMethod: PaymentMethodType;
      paymentReference: string;
      cardLast4?: string;
    }): Promise<PaymentApprovalRequest> => {
      setIsSubmittingPayment(true);
      try {
        const result = await submitPaymentCheckout({
          userName: userProfile?.name || 'Family Guardian',
          userIdentifier: userProfile?.identifier || 'gwodajo6@gmail.com',
          planId: input.planId,
          addOnIds: input.addOnIds,
          paymentMethod: input.paymentMethod,
          paymentReference: input.paymentReference,
          cardLast4: input.cardLast4,
        });

        const req = result.paymentRequest;
        setPaymentRequests((prev) => [req, ...prev.filter((r) => r.id !== req.id)]);
        setSubscription((prev) => ({
          ...prev,
          status: 'pending_approval',
          planId: input.planId,
          addOnIds: input.addOnIds || [],
          pendingRequestId: req.id,
          subscribedAt: req.submittedAt,
          declineReason: undefined,
          simulationOverride: 'none',
        }));

        return req;
      } finally {
        setIsSubmittingPayment(false);
      }
    },
    [userProfile?.identifier, userProfile?.name]
  );

  // Admin approves a pending payment -> immediately activates `premium` & unlocks features
  const approvePaymentRequest = useCallback(async (requestId: string, adminNote?: string) => {
    await submitAdminPaymentReview(requestId, 'approved', adminNote);
    const nowIso = new Date().toISOString();

    let approvedPlan: BillingPlanId = 'annual';
    let approvedAddOns: PremiumAddOnId[] = [];
    setPaymentRequests((prev) =>
      prev.map((req) => {
        if (req.id !== requestId) return req;
        approvedPlan = req.planId;
        approvedAddOns = req.addOnIds || [];
        return {
          ...req,
          status: 'approved',
          reviewedAt: nowIso,
          adminNote: adminNote || 'Payment verified & approved by admin.',
        };
      })
    );

    setSubscription((prev) => ({
      ...prev,
      status: 'premium',
      planId: approvedPlan,
      addOnIds: approvedAddOns,
      adsEnabled: approvedPlan === 'ad_supported',
      adPassExpiresAt: undefined,
      approvedAt: nowIso,
      declineReason: undefined,
      simulationOverride: 'none',
      welcomeBannerDismissed: false,
    }));
  }, []);

  // Admin declines a pending payment -> reverts to expired (or trial if time left) with decline reason
  const declinePaymentRequest = useCallback(async (requestId: string, reason?: string) => {
    await submitAdminPaymentReview(requestId, 'declined', reason);
    const nowIso = new Date().toISOString();
    const note = reason?.trim() || 'Transaction reference could not be verified. Please re-submit.';

    setPaymentRequests((prev) =>
      prev.map((req) =>
        req.id === requestId
          ? {
              ...req,
              status: 'declined',
              reviewedAt: nowIso,
              adminNote: note,
            }
          : req
      )
    );

    setSubscription((prev) => {
      const remaining = TRIAL_DURATION_MS - (Date.now() - prev.trialStartTimestamp);
      return {
        ...prev,
        status: remaining > 0 ? 'trial' : 'expired',
        declineReason: note,
        pendingRequestId: undefined,
        simulationOverride: 'none',
      };
    });
  }, []);

  // Admin Privilege: Grant Premium Access directly to any customer by Phone Number or Email
  const grantCustomerPremium = useCallback(
    async (input: {
      contact: string;
      customerName?: string;
      planId: BillingPlanId;
      addOnIds?: PremiumAddOnId[];
      durationDays: number;
      note?: string;
      applyToCurrentSession?: boolean;
    }): Promise<CustomerPremiumGrant> => {
      const { contactType, normalized, display } = normalizeContactIdentifier(input.contact);
      const now = Date.now();
      const nowIso = new Date(now).toISOString();
      const plan = BILLING_PLANS[input.planId];
      const expiresAt =
        input.durationDays > 0
          ? new Date(now + input.durationDays * 24 * 60 * 60 * 1000).toISOString()
          : undefined;

      const grant: CustomerPremiumGrant = {
        id: `grant_${now}_${Math.random().toString(36).slice(2, 6)}`,
        customerName: input.customerName?.trim() || (contactType === 'email' ? display.split('@')[0] : 'Family Customer'),
        contactType,
        contactValue: display,
        normalizedContact: normalized,
        planId: input.planId,
        planName: plan.name,
        addOnIds: input.addOnIds || [],
        durationDays: input.durationDays,
        grantedBy: userProfile?.identifier || 'gwodajo6@gmail.com',
        grantedAt: nowIso,
        expiresAt,
        status: 'active',
        note: input.note?.trim() || 'Privileged access granted by administrator',
      };

      await grantCustomerPremiumViaApi(grant);

      setCustomerGrants((prev) => [
        grant,
        ...prev.filter((g) => !(g.normalizedContact === normalized && g.status === 'active')),
      ]);

      const activeId = normalizeContactIdentifier(userProfile?.identifier || 'gwodajo6@gmail.com').normalized;
      if (input.applyToCurrentSession || normalized === activeId) {
        setSubscription((prev) => ({
          ...prev,
          status: 'premium',
          planId: grant.planId,
          addOnIds: grant.addOnIds,
          adsEnabled: grant.planId === 'ad_supported',
          adPassExpiresAt: undefined,
          activeGrantId: grant.id,
          grantedByAdmin: true,
          grantedContact: grant.contactValue,
          approvedAt: nowIso,
          declineReason: undefined,
          simulationOverride: 'none',
          welcomeBannerDismissed: false,
        }));
      }

      return grant;
    },
    [userProfile?.identifier]
  );

  const revokeCustomerGrant = useCallback(async (grantId: string) => {
    await revokeCustomerGrantViaApi(grantId);
    setCustomerGrants((prev) =>
      prev.map((g) => (g.id === grantId ? { ...g, status: 'revoked' } : g))
    );
    setSubscription((prev) => {
      if (prev.activeGrantId !== grantId) return prev;
      const remaining = TRIAL_DURATION_MS - (Date.now() - prev.trialStartTimestamp);
      return {
        ...prev,
        status: remaining > 0 ? 'trial' : 'expired',
        activeGrantId: undefined,
        grantedByAdmin: false,
        grantedContact: undefined,
        adsEnabled: false,
        simulationOverride: 'none',
      };
    });
  }, []);

  const reactivateCustomerGrant = useCallback(
    async (grantId: string) => {
      const target = customerGrants.find((g) => g.id === grantId);
      if (!target) return;
      const updated: CustomerPremiumGrant = { ...target, status: 'active', grantedAt: new Date().toISOString() };
      await grantCustomerPremiumViaApi(updated);
      setCustomerGrants((prev) => prev.map((g) => (g.id === grantId ? updated : g)));
    },
    [customerGrants]
  );

  // Activate Free (With Ads) $0.00 tier directly without card checkout
  const activateFreeAdSupportedPlan = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSubscription((prev) => ({
      ...prev,
      status: 'premium',
      planId: 'ad_supported',
      addOnIds: [],
      adsEnabled: true,
      adPassExpiresAt: undefined,
      approvedAt: new Date(now).toISOString(),
      declineReason: undefined,
      simulationOverride: 'none',
      welcomeBannerDismissed: false,
    }));
  }, []);

  // Activate 24h Ad-Supported Pass after viewing sponsor ad
  const activateAdSupportedPass = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSubscription((prev) => ({
      ...prev,
      adsEnabled: true,
      adPassExpiresAt: now + AD_PASS_DURATION_MS,
    }));
  }, []);

  const dismissWelcomeBanner = useCallback(() => {
    setSubscription((prev) => ({ ...prev, welcomeBannerDismissed: true }));
  }, []);

  const resetTrial = useCallback(() => {
    const now = Date.now();
    setNowMs(now);
    setSubscription({
      status: 'trial',
      trialStartTimestamp: now,
      simulationOverride: 'none',
      welcomeBannerDismissed: false,
      declineReason: undefined,
      grantedByAdmin: false,
      activeGrantId: undefined,
      adPassExpiresAt: undefined,
      adsEnabled: false,
    });
  }, []);

  return {
    subscription,
    effectiveStatus,
    trialTimeRemaining,
    hasPremiumAccess,
    hasFullPremiumAccess,
    isAdSupportedMode,
    hasActiveAdPass,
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
  };
}
