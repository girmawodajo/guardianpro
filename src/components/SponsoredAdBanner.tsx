import React, { useState, useEffect } from 'react';
import { Sparkles, ExternalLink, ShieldCheck, Crown } from 'lucide-react';

interface SponsoredAdBannerProps {
  onRemoveAdsClick: () => void;
  adPassExpiresAt?: number;
}

const SPONSOR_ITEMS = [
  {
    id: 'sponsor-edu',
    sponsor: 'Khan Kids Academy Plus',
    headline: 'Interactive Math & Reading Missions for Ages 4–12',
    cta: 'Explore Safe Learning',
    tag: 'Verified Family Partner',
  },
  {
    id: 'sponsor-gear',
    sponsor: 'SafeRide Smart Kids Helmet',
    headline: 'LED Fall-Detection Bike Helmet with Parent Crash Alerts',
    cta: 'See Family Gear',
    tag: 'Safety Hardware Partner',
  },
  {
    id: 'sponsor-books',
    sponsor: 'WonderBooks Kid-Safe Library',
    headline: 'Ad-free Audiobooks & Bedtime Stories for Screen-Free Evenings',
    cta: 'Try 30 Days Free',
    tag: 'Digital Wellness Partner',
  },
];

export const SponsoredAdBanner: React.FC<SponsoredAdBannerProps> = ({
  onRemoveAdsClick,
  adPassExpiresAt,
}) => {
  const [adIndex, setAdIndex] = useState(0);
  const [clickedSponsor, setClickedSponsor] = useState<string | null>(null);

  useEffect(() => {
    const timer = setInterval(() => {
      setAdIndex((prev) => (prev + 1) % SPONSOR_ITEMS.length);
    }, 12000);
    return () => clearInterval(timer);
  }, []);

  const current = SPONSOR_ITEMS[adIndex];
  const hoursLeft = adPassExpiresAt
    ? Math.max(1, Math.ceil((adPassExpiresAt - Date.now()) / (1000 * 60 * 60)))
    : null;

  return (
    <div className="bg-slate-900/70 border-b border-slate-800/80 px-4 sm:px-6 lg:px-8 py-2">
      <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-center justify-between gap-2 text-xs">
        <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 min-w-0">
          <span className="px-1.5 py-0.5 leading-none rounded bg-amber-500/15 text-amber-300 border border-amber-500/30 text-[10px] font-mono uppercase font-semibold shrink-0">
            Sponsored Ad
          </span>
          <span className="font-semibold text-white">{current.sponsor}</span>
          <span className="text-slate-400 hidden sm:inline">· {current.headline}</span>
          {hoursLeft && (
            <span className="text-[11px] font-mono tabular-nums text-emerald-400">
              ({hoursLeft}h ad-pass active)
            </span>
          )}
          <span className="hidden lg:inline-flex items-center px-1.5 py-0.5 leading-none rounded bg-slate-800/80 text-slate-400 border border-slate-700/70 text-[10px]">
            COPPA &amp; Play Families Safe · Contextual Ad · No Behavioral Profiling
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setClickedSponsor(current.sponsor)}
            className="px-2.5 py-1 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium flex items-center gap-1 transition whitespace-nowrap shrink-0"
          >
            <ShieldCheck className="w-3 h-3 text-emerald-400" />
            <span>{clickedSponsor === current.sponsor ? 'Partner Verified' : current.cta}</span>
            <ExternalLink className="w-3 h-3 text-slate-400" />
          </button>

          <button
            type="button"
            onClick={onRemoveAdsClick}
            className="px-2.5 py-1 rounded-lg bg-indigo-600/20 hover:bg-indigo-600/35 text-indigo-200 border border-indigo-500/40 text-[11px] font-semibold flex items-center gap-1 transition whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Crown className="w-3 h-3 text-amber-300" />
            <span>Go Ad-Free</span>
            <Sparkles className="w-3 h-3 text-indigo-300" />
          </button>
        </div>
      </div>
    </div>
  );
};
