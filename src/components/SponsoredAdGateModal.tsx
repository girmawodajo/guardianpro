import React, { useState, useEffect } from 'react';
import {
  Radio,
  Tv,
  Crown,
  Sparkles,
  CheckCircle2,
  X,
  ShieldCheck,
  ArrowRight,
  Clock,
} from 'lucide-react';

export type AdGateFeatureTarget = 'surround_sound';

interface SponsoredAdGateModalProps {
  isOpen: boolean;
  targetFeature: AdGateFeatureTarget | null;
  onClose: () => void;
  onAdCompleted: (target: AdGateFeatureTarget) => void;
  onUpgradeAdFree: () => void;
}

const CAMERA_SOUND_SPONSORS = [
  {
    brand: 'SafeRide Smart Kids Helmet',
    tagline: 'LED fall-detection protection with real-time parent safety ping',
    highlight: 'Family Hardware Partner · 15% Off with Code GUARDIAN',
  },
  {
    brand: 'Khan Kids Academy Plus',
    tagline: 'Interactive STEM, reading & logic missions built for ages 4–12',
    highlight: 'COPPA-Certified Kid-Safe Learning Sponsor',
  },
  {
    brand: 'WonderBooks Family Audio',
    tagline: 'Calming bedtime stories & screen-free audiobooks for kids',
    highlight: 'Sponsored Family Wellness Break',
  },
];

export const SponsoredAdGateModal: React.FC<SponsoredAdGateModalProps> = ({
  isOpen,
  targetFeature,
  onClose,
  onAdCompleted,
  onUpgradeAdFree,
}) => {
  const AD_DURATION_SECONDS = 5;
  const [secondsLeft, setSecondsLeft] = useState(AD_DURATION_SECONDS);
  const [sponsorIndex, setSponsorIndex] = useState(0);

  useEffect(() => {
    if (!isOpen || !targetFeature) return;
    setSecondsLeft(AD_DURATION_SECONDS);
    setSponsorIndex((prev) => (prev + 1) % CAMERA_SOUND_SPONSORS.length);
  }, [isOpen, targetFeature]);

  useEffect(() => {
    if (!isOpen || !targetFeature || secondsLeft <= 0) return;
    const timer = setTimeout(() => {
      setSecondsLeft((prev) => Math.max(0, prev - 1));
    }, 1000);
    return () => clearTimeout(timer);
  }, [isOpen, targetFeature, secondsLeft]);

  if (!isOpen || !targetFeature) return null;

  const sponsor = CAMERA_SOUND_SPONSORS[sponsorIndex];
  const progressPercent = Math.round(((AD_DURATION_SECONDS - secondsLeft) / AD_DURATION_SECONDS) * 100);
  const isReady = secondsLeft === 0;

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Centered Header */}
        <div className="relative px-10 py-4 border-b border-slate-800 bg-slate-950/70 flex flex-col items-center text-center gap-1.5">
          <div className="w-10 h-10 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 flex items-center justify-center">
            <Radio className="w-5 h-5" />
          </div>
          <h2 className="font-display text-base font-bold text-white">
            Sponsored Ad · Unlock Surrounding Sound
          </h2>
          <p className="text-[11px] text-slate-400">
            Ambient Microphone &amp; Surround Sound Recorder is supported by sponsor ads
          </p>
          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition cursor-pointer"
            aria-label="Close ad preview"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sponsor Creative Body */}
        <div className="p-5 sm:p-6 space-y-4">
          <div className="bg-slate-950/80 border border-amber-500/30 rounded-2xl p-4 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-amber-300 text-[10px] font-mono font-bold uppercase">
                <Tv className="w-3 h-3" />
                <span>Family Sponsor Spot</span>
              </span>
              <span className="text-[11px] font-mono tabular-nums text-slate-300 flex items-center gap-1">
                {isReady ? (
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" /> Ready
                  </span>
                ) : (
                  <>
                    <Clock className="w-3 h-3 text-amber-400" />
                    <span>{secondsLeft}s remaining</span>
                  </>
                )}
              </span>
            </div>

            <div className="space-y-1">
              <p className="text-sm font-bold text-white">{sponsor.brand}</p>
              <p className="text-xs text-slate-300 leading-relaxed">{sponsor.tagline}</p>
              <p className="text-[11px] text-emerald-400 font-medium flex items-center gap-1 pt-0.5">
                <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                <span>{sponsor.highlight}</span>
              </p>
            </div>

            {/* Smooth countdown progress bar */}
            <div className="w-full h-1.5 rounded-full bg-slate-800 overflow-hidden">
              <div
                className={`h-full transition-all duration-700 ${
                  isReady ? 'bg-emerald-500' : 'bg-amber-400'
                }`}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5">
            <button
              type="button"
              disabled={!isReady}
              onClick={() => onAdCompleted(targetFeature)}
              className={`flex-1 py-2.5 px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                isReady
                  ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                  : 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
              }`}
            >
              <Radio className="w-4 h-4 shrink-0" />
              <span>
                {isReady
                  ? 'Open Surrounding Sound Now'
                  : `Unlocking in ${secondsLeft}s...`}
              </span>
              {isReady && <ArrowRight className="w-3.5 h-3.5 shrink-0" />}
            </button>

            <button
              type="button"
              onClick={onUpgradeAdFree}
              className="py-2.5 px-4 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/40 text-xs font-semibold flex items-center justify-center gap-1.5 transition whitespace-nowrap cursor-pointer"
            >
              <Crown className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Go Ad-Free</span>
              <Sparkles className="w-3 h-3 text-indigo-300 shrink-0" />
            </button>
          </div>

          <p className="text-[10px] text-slate-400 text-center leading-relaxed pt-1 border-t border-slate-800/80">
            COPPA &amp; Google Play Families Policy Compliant · Family-appropriate contextual sponsor only · No cross-app tracking or interest-based ad profiling for children.
          </p>
        </div>
      </div>
    </div>
  );
};
