import React from 'react';
import { Clock, AlertTriangle, Hourglass, ArrowRight, ShieldAlert, CheckCircle2 } from 'lucide-react';
import { PaymentApprovalRequest, SubscriptionStatus } from '../types';
import { TrialTimeRemaining } from '../hooks/useSubscription';

interface TrialStatusBannerProps {
  status: SubscriptionStatus;
  trialTimeRemaining: TrialTimeRemaining;
  pendingApprovalRequest: PaymentApprovalRequest | null;
  declineReason?: string;
  onUpgradeClick: () => void;
  onViewPendingClick: () => void;
  onOpenAdminQueue: () => void;
}

export const TrialStatusBanner: React.FC<TrialStatusBannerProps> = ({
  status,
  trialTimeRemaining,
  pendingApprovalRequest,
  declineReason,
  onUpgradeClick,
  onViewPendingClick,
  onOpenAdminQueue,
}) => {
  if (status === 'premium') {
    return null;
  }

  if (status === 'pending_approval') {
    return (
      <div className="bg-indigo-950/60 border-b border-indigo-500/25 text-slate-100 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 text-center sm:text-left">
            <Hourglass className="w-3.5 h-3.5 text-indigo-300 shrink-0" />
            <span className="font-semibold text-white">Payment Pending Admin Approval</span>
            {pendingApprovalRequest && (
              <span className="text-indigo-200/80 font-mono tabular-nums hidden md:inline">
                · {pendingApprovalRequest.planName} (${pendingApprovalRequest.amountUsd.toFixed(2)}) · {pendingApprovalRequest.paymentReference}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onViewPendingClick}
              className="px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 text-indigo-200 border border-indigo-500/35 text-xs font-semibold transition whitespace-nowrap cursor-pointer"
            >
              Payment Status
            </button>
            <button
              type="button"
              onClick={onOpenAdminQueue}
              className="px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1 transition whitespace-nowrap cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              <span>Admin Review</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (status === 'expired') {
    return (
      <div className="bg-rose-950/70 border-b border-rose-500/30 text-rose-50 px-4 sm:px-6 lg:px-8 py-2">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
            <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0" />
            <span className="font-semibold text-white">
              7-Day Free Trial Expired — Advanced safety features locked
            </span>
            <span className="text-rose-200/80 hidden md:inline">· 30-Day Money-Back Guarantee</span>
            {declineReason && (
              <span className="text-rose-200/90 hidden sm:inline">· {declineReason}</span>
            )}
          </div>

          <button
            type="button"
            onClick={onUpgradeClick}
            className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Upgrade Now</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    );
  }

  const isUrgent = trialTimeRemaining.isUrgent;

  return (
    <div
      className={`border-b px-4 sm:px-6 lg:px-8 py-2 transition-colors ${
        isUrgent
          ? 'bg-amber-950/65 border-amber-500/30 text-amber-50'
          : 'bg-slate-900/55 border-slate-800/70 text-slate-200'
      }`}
    >
      <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          {isUrgent ? (
            <AlertTriangle className="w-3.5 h-3.5 text-amber-300 shrink-0" />
          ) : (
            <Clock className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
          )}
          <span className="font-semibold text-white tabular-nums">
            7-Day Free Trial: {trialTimeRemaining.formattedLong}
          </span>
          <span className={`font-mono tabular-nums text-[11px] ${isUrgent ? 'text-amber-300' : 'text-slate-400'}`}>
            · {trialTimeRemaining.formattedCompact} left
          </span>
          <span className="text-emerald-400 font-medium hidden md:inline">
            · 30-Day Money-Back Guarantee
          </span>
          {declineReason && (
            <span className="text-rose-300 font-medium">· {declineReason}</span>
          )}
        </div>

        <button
          type="button"
          onClick={onUpgradeClick}
          className={`px-3 py-1 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap shrink-0 cursor-pointer ${
            isUrgent
              ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
              : 'bg-indigo-600 hover:bg-indigo-500 text-white'
          }`}
        >
          <span>Upgrade Now</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
