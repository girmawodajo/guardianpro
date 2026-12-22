import React, { useState, useEffect } from 'react';
import {
  X,
  Shield,
  ShieldCheck,
  Check,
  Lock,
  Sparkles,
  ArrowRight,
  Clock,
  Hourglass,
  PlayCircle,
  Plus,
  Tv,
} from 'lucide-react';
import { BillingPlanId, ComplianceSection, PremiumAddOnId, SubscriptionStatus } from '../types';
import { BILLING_PLANS, PREMIUM_ADDONS, calculatePlanTotalUsd } from '../utils/paymentGateway';

interface SubscriptionPaywallModalProps {
  isOpen: boolean;
  onClose: () => void;
  status: SubscriptionStatus;
  lockedFeatureContext?: string | null;
  remainingText: string;
  onSubscribe: (planId: BillingPlanId, addOnIds: PremiumAddOnId[]) => void;
  onViewPendingStatus?: () => void;
  onActivateAdPass?: () => void;
  onActivateFreeAdPlan?: () => void;
  onOpenCompliance?: (section: ComplianceSection) => void;
}

const FEATURE_COMPARISON = [
  { label: 'Overview, Battery & Dedicated Panic Button SOS', free: true, withAds: true, premium: true },
  { label: 'Live GPS Radar, Safe Geofences & Stolen Phone Lock', free: false, withAds: true, premium: true },
  { label: 'Screen Time Limits, Schedules & Web Filters', free: false, withAds: true, premium: true },
  { label: 'Surround Sound Monitoring (Ad-Unlocked / Instant)', free: false, withAds: true, premium: true },
  { label: 'Live Camera Stream & Remote Video Check-In', free: false, withAds: false, premium: true },
  { label: 'Medical EMS ID, Disaster Check-In, Crash & Roadside', free: false, withAds: false, premium: true },
  { label: 'Social Chat Shield, File Vault & Identity Theft Protection', free: false, withAds: false, premium: true },
];

export const SubscriptionPaywallModal: React.FC<SubscriptionPaywallModalProps> = ({
  isOpen,
  onClose,
  status,
  lockedFeatureContext,
  remainingText,
  onSubscribe,
  onViewPendingStatus,
  onActivateAdPass,
  onActivateFreeAdPlan,
  onOpenCompliance,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<BillingPlanId>('annual');
  const [selectedAddOns, setSelectedAddOns] = useState<PremiumAddOnId[]>([]);
  const [adPreviewSecondsLeft, setAdPreviewSecondsLeft] = useState<number | null>(null);

  useEffect(() => {
    if (adPreviewSecondsLeft === null) return;
    if (adPreviewSecondsLeft <= 0) {
      setAdPreviewSecondsLeft(null);
      if (onActivateAdPass) {
        onActivateAdPass();
      }
      onClose();
      return;
    }
    const timer = setTimeout(() => {
      setAdPreviewSecondsLeft((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [adPreviewSecondsLeft, onActivateAdPass, onClose]);

  useEffect(() => {
    if (!isOpen) {
      setAdPreviewSecondsLeft(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleAddOn = (id: PremiumAddOnId) => {
    setSelectedAddOns((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const totalPrice = calculatePlanTotalUsd(selectedPlan, selectedAddOns);
  const activePlan = BILLING_PLANS[selectedPlan];

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6 overflow-y-auto">
      <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden my-auto max-h-[94vh] flex flex-col">
        {/* Top Modal Header */}
        <div className="relative px-10 py-4 border-b border-slate-800 flex items-center justify-between gap-2 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 flex items-center justify-center text-indigo-400 shrink-0">
              <Shield className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-400 block">
                Kids Guardian Plans &amp; Add-Ons
              </span>
              <h2 className="font-display text-lg sm:text-xl font-bold text-white leading-tight">
                Keep Your Kids Safe Without Interruption
              </h2>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition shrink-0"
            aria-label="Close upgrade modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 overflow-y-auto space-y-5">
          {/* Rewarded Sponsor Ad Countdown Overlay */}
          {adPreviewSecondsLeft !== null && (
            <div className="bg-slate-950 border border-amber-500/40 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Tv className="w-5 h-5 text-amber-400 shrink-0" />
                  <div>
                    <span className="text-[10px] font-mono uppercase text-amber-300 block">
                      Family Partner Sponsor Preview
                    </span>
                    <h4 className="font-display font-bold text-sm text-white">
                      Khan Kids Academy Plus — Safe Learning Missions
                    </h4>
                  </div>
                </div>
                <span className="px-3 py-1 rounded-lg bg-amber-500/15 border border-amber-500/35 text-amber-300 font-mono font-bold text-xs tabular-nums">
                  {adPreviewSecondsLeft}s left
                </span>
              </div>
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-amber-400 transition-all duration-1000"
                  style={{ width: `${((8 - adPreviewSecondsLeft) / 8) * 100}%` }}
                />
              </div>
              <p className="text-xs text-slate-400">
                Unlocking 24-hour Ad-Supported access to GPS radar, geofencing, and screen limits as soon as this preview finishes.
              </p>
            </div>
          )}

          {/* Context Banner if opened from a locked feature */}
          {lockedFeatureContext && (
            <div className="bg-amber-950/40 border border-amber-500/35 rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-xs">
              <div className="flex items-center gap-2.5 text-amber-200">
                <Lock className="w-4 h-4 text-amber-400 shrink-0" />
                <span>
                  <strong className="text-white">{lockedFeatureContext}</strong> requires an active Kids Guardian plan or ad-supported pass.
                </span>
              </div>
              <span className="font-mono text-[11px] text-amber-300 shrink-0 hidden sm:inline tabular-nums">
                {status === 'expired' ? 'Trial Expired' : remainingText}
              </span>
            </div>
          )}

          {status === 'pending_approval' && onViewPendingStatus && (
            <div className="bg-indigo-950/60 border border-indigo-500/35 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 text-xs">
                <Hourglass className="w-4 h-4 text-indigo-300 mt-0.5 shrink-0" />
                <div>
                  <p className="font-semibold text-white">Payment Pending Admin Approval</p>
                  <p className="text-indigo-200/80">
                    Your checkout request is awaiting administrator verification.
                  </p>
                </div>
              </div>
              <button
                onClick={() => {
                  onClose();
                  onViewPendingStatus();
                }}
                className="px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold whitespace-nowrap shrink-0"
              >
                View Payment Status
              </button>
            </div>
          )}

          {/* 7-Day Free Trial + 30-Day Money-Back Guarantee + Free Watch-Ad Option */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-7 bg-emerald-950/30 border border-emerald-500/30 rounded-xl px-4 py-3 flex items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 text-emerald-300 font-semibold">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>7-Day Free Trial + 30-Day Money-Back Guarantee</span>
              </div>
            </div>

            {onActivateAdPass && adPreviewSecondsLeft === null && (
              <div className="lg:col-span-5 bg-amber-950/25 border border-amber-500/30 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2 text-xs">
                <span className="text-amber-200 font-medium truncate">Try Free with Ads (24h)</span>
                <button
                  type="button"
                  onClick={() => setAdPreviewSecondsLeft(8)}
                  className="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-[11px] flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <PlayCircle className="w-3.5 h-3.5" />
                  <span>Watch Sponsor Ad</span>
                </button>
              </div>
            )}
          </div>

          {/* 3 Plan Options Grid: Free (With Ads), Annual ($60/yr), Monthly ($7.99/mo) */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {(['ad_supported', 'annual', 'monthly'] as BillingPlanId[]).map((planId) => {
              const plan = BILLING_PLANS[planId];
              const isSelected = selectedPlan === planId;
              const isAnnual = planId === 'annual';

              return (
                <button
                  key={planId}
                  type="button"
                  onClick={() => setSelectedPlan(planId)}
                  className={`relative text-left p-4 rounded-2xl border transition-all flex flex-col justify-between ${
                    isSelected
                      ? 'bg-indigo-950/45 border-indigo-500 ring-1 ring-indigo-500/50'
                      : 'bg-slate-950/70 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  {plan.badge && (
                    <span
                      className={`absolute -top-2.5 right-3 px-2 py-0.5 leading-none rounded text-[10px] font-bold uppercase tracking-wide ${
                        plan.includesAds
                          ? 'bg-amber-500 text-slate-950'
                          : isAnnual
                          ? 'bg-emerald-500 text-slate-950'
                          : 'bg-indigo-500 text-white'
                      }`}
                    >
                      {plan.badge}
                    </span>
                  )}

                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-sm font-bold text-white">{plan.name}</span>
                      <span
                        className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 ${
                          isSelected ? 'border-indigo-400 bg-indigo-500' : 'border-slate-600'
                        }`}
                      >
                        {isSelected && <Check className="w-2.5 h-2.5 text-white" />}
                      </span>
                    </div>

                    <div className="flex items-baseline gap-1 mt-1">
                      <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
                        ${plan.priceUsd.toFixed(2)}
                      </span>
                      <span className="text-xs text-slate-400 font-medium">{plan.intervalLabel}</span>
                    </div>

                    <p
                      className={`text-[11px] font-mono mt-1 ${
                        plan.includesAds ? 'text-amber-300' : isAnnual ? 'text-emerald-400' : 'text-slate-400'
                      }`}
                    >
                      {plan.perMonthEquivalent}
                    </p>

                    <p className="text-[11px] text-slate-300 mt-2 leading-relaxed">
                      {plan.description}
                    </p>
                  </div>

                  <ul className="mt-3 pt-2.5 border-t border-slate-800/80 space-y-1">
                    {plan.highlights.map((h) => (
                      <li key={h} className="text-[11px] text-slate-300 flex items-center gap-1.5">
                        <Check
                          className={`w-3 h-3 shrink-0 ${
                            plan.includesAds && h.includes('Ads') ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </button>
              );
            })}
          </div>

          {/* Optional Power Add-Ons */}
          <div className="bg-slate-950/60 border border-slate-800/80 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Plus className="w-4 h-4 text-indigo-400" />
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-200">
                  Optional Premium Add-Ons
                </h3>
              </div>
              <span className="text-[11px] font-mono text-slate-400 tabular-nums">
                {selectedAddOns.length} selected
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
              {(Object.keys(PREMIUM_ADDONS) as PremiumAddOnId[]).map((addOnId) => {
                const addOn = PREMIUM_ADDONS[addOnId];
                const checked = selectedAddOns.includes(addOnId);

                return (
                  <button
                    key={addOnId}
                    type="button"
                    onClick={() => toggleAddOn(addOnId)}
                    className={`p-3 rounded-xl border text-left transition flex items-start justify-between gap-2 ${
                      checked
                        ? 'bg-indigo-600/15 border-indigo-500/50 text-white'
                        : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-white">{addOn.name}</p>
                      <p className="text-[10px] text-slate-400 mt-0.5 leading-snug">{addOn.description}</p>
                      <span className="inline-block text-[11px] font-mono font-bold text-emerald-400 mt-1 tabular-nums">
                        +${addOn.priceUsd.toFixed(2)} {addOn.intervalLabel}
                      </span>
                    </div>
                    <span
                      className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 mt-0.5 ${
                        checked ? 'bg-indigo-600 border-indigo-400 text-white' : 'border-slate-600'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3" />}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Comparison Checklist */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-2xl overflow-hidden">
            <div className="grid grid-cols-12 px-4 py-2.5 border-b border-slate-800 text-[11px] font-bold uppercase tracking-wider text-slate-400 bg-slate-900/60">
              <div className="col-span-6">Safety Feature</div>
              <div className="col-span-2 text-center">Free</div>
              <div className="col-span-2 text-center text-amber-300">With Ads</div>
              <div className="col-span-2 text-center text-indigo-400">Premium</div>
            </div>

            <div className="divide-y divide-slate-800/70">
              {FEATURE_COMPARISON.map((row) => (
                <div key={row.label} className="grid grid-cols-12 items-center px-4 py-2 text-xs">
                  <div className="col-span-6 text-slate-200 font-medium pr-2">{row.label}</div>
                  <div className="col-span-2 flex justify-center">
                    {row.free ? <Check className="w-4 h-4 text-emerald-400" /> : <Lock className="w-3.5 h-3.5 text-slate-600" />}
                  </div>
                  <div className="col-span-2 flex justify-center">
                    {row.withAds ? <Check className="w-4 h-4 text-amber-400" /> : <Lock className="w-3.5 h-3.5 text-slate-600" />}
                  </div>
                  <div className="col-span-2 flex justify-center">
                    <Check className="w-4 h-4 text-indigo-400" />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Google Play Billing Auto-Renewal & Cancellation Disclosure */}
          <div className="bg-slate-950/70 border border-slate-800/80 rounded-xl px-4 py-3 text-[11px] text-slate-400 space-y-1.5 leading-relaxed">
            <p>
              <strong className="text-slate-200">Subscription Terms &amp; Cancellation:</strong>{' '}
              Plans include a 7-day free trial for eligible new families and a 30-day money-back guarantee. Subscriptions renew automatically unless canceled at least 24 hours before the end of the current billing period via Google Play Subscriptions or Account Settings. Ad-supported spots follow Google Play Families &amp; COPPA non-personalized contextual standards.
            </p>
            <div className="flex flex-wrap items-center gap-3 text-[11px]">
              <button
                type="button"
                onClick={() => onOpenCompliance?.('terms')}
                className="text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
              >
                Terms &amp; Billing Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenCompliance?.('privacy')}
                className="text-indigo-400 hover:text-indigo-300 underline cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenCompliance?.('safety')}
                className="text-emerald-400 hover:text-emerald-300 underline cursor-pointer"
              >
                Child Safety Standards
              </button>
            </div>
          </div>

          {/* Footer CTA */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-1">
            <div className="flex items-start gap-2 text-[11px] text-slate-400">
              <Clock className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
              <span>
                Selected: <strong className="text-white">{activePlan.name}</strong>
                {selectedAddOns.length > 0 ? ` + ${selectedAddOns.length} add-on(s)` : ''} · Total{' '}
                <strong className="text-emerald-300 font-mono tabular-nums">${totalPrice.toFixed(2)}</strong>
              </span>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition"
              >
                Maybe Later
              </button>
              <button
                type="button"
                onClick={() => {
                  if (selectedPlan === 'ad_supported' && selectedAddOns.length === 0 && onActivateFreeAdPlan) {
                    onActivateFreeAdPlan();
                    onClose();
                    return;
                  }
                  onSubscribe(selectedPlan, selectedAddOns);
                }}
                className="btn-3d-shimmer px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-bold flex items-center gap-2 transition whitespace-nowrap cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>
                  {selectedPlan === 'ad_supported' && selectedAddOns.length === 0
                    ? 'Activate Free (With Ads) · $0.00'
                    : `Subscribe · $${totalPrice.toFixed(2)}`}
                </span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
