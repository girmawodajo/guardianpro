import React from 'react';
import { Lock, Hourglass, ArrowRight } from 'lucide-react';
import { SubscriptionStatus } from '../types';

interface LockedFeatureOverlayProps {
  isLocked: boolean;
  status: SubscriptionStatus;
  featureName: string;
  description: string;
  onUnlockClick: (featureName: string) => void;
  children: React.ReactNode;
  minHeightClass?: string;
}

export const LockedFeatureOverlay: React.FC<LockedFeatureOverlayProps> = ({
  isLocked,
  status,
  featureName,
  description,
  onUnlockClick,
  children,
  minHeightClass = 'min-h-[260px]',
}) => {
  if (!isLocked) {
    return <>{children}</>;
  }

  const isPending = status === 'pending_approval';

  return (
    <div
      onClick={() => onUnlockClick(featureName)}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onUnlockClick(featureName);
        }
      }}
      className={`relative rounded-2xl border border-slate-800 overflow-hidden cursor-pointer group focus:outline-none focus:ring-2 focus:ring-indigo-500 ${minHeightClass}`}
    >
      {/* Dimmed non-interactive preview */}
      <div className="pointer-events-none select-none opacity-25 blur-[3px] transition-opacity group-hover:opacity-20">
        {children}
      </div>

      {/* Crisp centered Lock Gate Card */}
      <div className="absolute inset-0 bg-slate-950/65 backdrop-blur-[2px] flex items-center justify-center p-5">
        <div className="max-w-md w-full bg-slate-900/95 border border-slate-700/80 rounded-2xl p-6 text-center shadow-2xl space-y-3.5">
          <div
            className={`w-12 h-12 rounded-xl mx-auto flex items-center justify-center border ${
              isPending
                ? 'bg-indigo-500/15 border-indigo-500/40 text-indigo-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300'
            }`}
          >
            {isPending ? <Hourglass className="w-5 h-5" /> : <Lock className="w-5 h-5" />}
          </div>

          <div className="space-y-1">
            <h4 className="text-sm font-bold text-white">
              {featureName}
            </h4>
            <p className="text-xs text-slate-400 leading-relaxed">
              {isPending
                ? 'Your payment has been submitted and is waiting for administrator approval. Features unlock automatically once verified.'
                : description}
            </p>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onUnlockClick(featureName);
            }}
            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition ${
              isPending
                ? 'bg-indigo-600 hover:bg-indigo-500 text-white'
                : 'bg-amber-500 hover:bg-amber-400 text-slate-950'
            }`}
          >
            <span>{isPending ? 'View Admin Approval Status' : 'Unlock with Premium'}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
