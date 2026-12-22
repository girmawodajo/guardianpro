import React, { useState } from 'react';
import heroConsoleImg from '../assets/images/hero_guardian_console_1795804548870.jpg';
import radarPreviewImg from '../assets/images/radar_geofence_feature_1795804549311.jpg';
import { BillingPlanId, ComplianceSection, UserAccountProfile } from '../types';
import {
  ArrowRight,
  Download,
  Shield,
  MapPin,
  Smartphone,
  Check,
  Radio,
} from 'lucide-react';

interface PublicLandingPageProps {
  userProfile: UserAccountProfile | null;
  onEnterConsole: (initialTab?: 'overview' | 'location') => void;
  onOpenOnboarding: () => void;
  onOpenApkDownload: () => void;
  onSelectPlan: (planId: BillingPlanId) => void;
  onOpenCompliance: (section: ComplianceSection) => void;
}

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  userProfile,
  onEnterConsole,
  onOpenOnboarding,
  onOpenApkDownload,
  onSelectPlan,
  onOpenCompliance,
}) => {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [radarImgFailed, setRadarImgFailed] = useState(false);
  const [selectedSetupStep, setSelectedSetupStep] = useState<number>(0);

  const setupSteps = [
    {
      index: '01.',
      title: 'Open Parent Console',
      detail:
        'Start your 7-day trial or sign in to the web console from any desktop, tablet, or phone browser.',
    },
    {
      index: '02.',
      title: 'Pair Child Android Device',
      detail:
        'Install the companion WebAPK or scan the 6-digit family pairing link after reviewing the prominent permission disclosures.',
    },
    {
      index: '03.',
      title: 'Configure Safe Zones & Limits',
      detail:
        'Draw Web Mercator geofence perimeters, set school/bedtime schedules, and enable instant arrival and exit alerts.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      {/* Top Navigation Bar — Strictly 3 Zones */}
      <header className="sticky top-0 z-40 w-full bg-slate-950/90 backdrop-blur-md border-b border-slate-800/80">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            kidsGuardianPro
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#capabilities"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Capabilities
            </a>
            <a
              href="#gps-radar"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              GPS Radar
            </a>
            <a
              href="#pricing"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Pricing
            </a>
            <a
              href="#trust-safety"
              className="hover:text-white hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Privacy &amp; Safety
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onEnterConsole('overview')}
              className="btn-3d-shimmer px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-white text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {userProfile ? 'Open Console' : 'Parent Console'}
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* 1. Hero Proposition */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-12 lg:pt-16 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
                <span>Family Safety Platform</span>
                <span aria-hidden="true">·</span>
                <span>Android &amp; Web Console</span>
                <span aria-hidden="true">·</span>
                <span>7-Day Free Trial</span>
              </div>

              <h1
                className="font-display font-bold text-white tracking-tight leading-[1.08]"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.6rem)', textWrap: 'balance' }}
              >
                Real-time GPS radar and digital boundaries built for families.
              </h1>

              <p className="text-base text-slate-300 leading-relaxed max-w-xl">
                Monitor live device routes, enforce precision school and home geofences, manage daily app limits, and review flagged chat activity from one unified parent console.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-1">
                <button
                  type="button"
                  onClick={() => onEnterConsole('overview')}
                  className="btn-3d-shimmer px-5 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-semibold flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <span>{userProfile ? 'Enter Parent Console' : 'Launch Live Console'}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>

                <button
                  type="button"
                  onClick={onOpenApkDownload}
                  className="px-4 py-3 rounded-xl border border-slate-700 hover:border-slate-500 text-slate-200 hover:text-white text-sm font-medium flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Download className="w-4 h-4 shrink-0" />
                  <span>Download Android App</span>
                </button>

                {!userProfile && (
                  <button
                    type="button"
                    onClick={onOpenOnboarding}
                    className="text-sm font-medium text-indigo-300 hover:text-indigo-200 underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Pair a Child Device
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[260px] lg:min-h-[380px] rounded-2xl overflow-hidden border border-slate-800 bg-slate-900">
                {!heroImgFailed ? (
                  <img
                    src={heroConsoleImg}
                    alt="Parent viewing live geofence map on tablet inside kidsGuardianPro console"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-gradient-to-br from-slate-900 to-slate-950">
                    <Shield className="w-10 h-10 text-indigo-400 mb-3" />
                    <p className="font-display font-bold text-white text-lg">kidsGuardianPro Console</p>
                    <p className="text-xs text-slate-400 mt-1 max-w-xs">
                      Live Web Mercator GPS Radar, Geofence Containment &amp; Screen Time Governance
                    </p>
                  </div>
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-transparent to-transparent pointer-events-none" />
              </div>
            </div>
          </div>

          {/* Quantified Technical Proof Strip */}
          <div className="mt-10 grid grid-cols-2 lg:grid-cols-4 border border-slate-800 rounded-2xl bg-slate-900/50 divide-y lg:divide-y-0 lg:divide-x divide-slate-800">
            <div className="p-5">
              <p className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">±5 m</p>
              <p className="text-xs text-slate-400 mt-1">Kalman-filtered GNSS lock accuracy with outlier spike filtering</p>
            </div>
            <div className="p-5">
              <p className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">10–35 m</p>
              <p className="text-xs text-slate-400 mt-1">Configurable geofence hysteresis buffer to prevent false alerts</p>
            </div>
            <div className="p-5">
              <p className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">API 35</p>
              <p className="text-xs text-slate-400 mt-1">Android 15 target SDK readiness with prominent consent notices</p>
            </div>
            <div className="p-5">
              <p className="font-mono text-xl sm:text-2xl font-bold text-white tabular-nums">7 Days</p>
              <p className="text-xs text-slate-400 mt-1">Full-feature trial plus 30-day refund guarantee on paid plans</p>
            </div>
          </div>
        </section>

        {/* 2. Asymmetric Bento Grid Capabilities */}
        <section id="capabilities" className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-indigo-400 mb-2">Core Capabilities</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight" style={{ textWrap: 'balance' }}>
              Everything parents need across location, apps, and messaging.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* Marquee Card: GPS Radar */}
            <div
              id="gps-radar"
              className="lg:col-span-2 bg-slate-900/60 border border-slate-800 rounded-2xl p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center"
            >
              <div className="md:col-span-6 space-y-4">
                <span className="text-xs font-mono text-indigo-400">01. Geospatial Tracking</span>
                <h3 className="font-display text-xl font-bold text-white">
                  Precision Web Mercator GPS Radar &amp; Safe Zones
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Zoom and pan across street and satellite layers, inspect real-meter geofence perimeters, flag stopping points with dwell timers, and drop new zones directly on the map.
                </p>
                <div className="flex items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                  <span>Haversine distance</span>
                  <span aria-hidden="true">·</span>
                  <span>Bearing vectors</span>
                  <span aria-hidden="true">·</span>
                  <span>Stop dwell flags</span>
                </div>
                <button
                  type="button"
                  onClick={() => onEnterConsole('location')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Radio className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                  <span>Open Live GPS Radar</span>
                </button>
              </div>

              <div className="md:col-span-6">
                <div className="aspect-[4/3] rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
                  {!radarImgFailed ? (
                    <img
                      src={radarPreviewImg}
                      alt="Precision circular radar screen displaying geofence zones"
                      referrerPolicy="no-referrer"
                      onError={() => setRadarImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
                      <MapPin className="w-8 h-8 text-emerald-400 mb-2" />
                      <span className="text-xs font-mono text-slate-300">Web Mercator Radar Engine</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Card 02 */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-xs font-mono text-indigo-400">02. Offline Continuity</span>
                <h3 className="font-display text-lg font-bold text-white">
                  BLE Crowd Mesh &amp; Offline Recovery
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Locate paired devices even when cellular data drops using cached Wi-Fi BSSID history, BLE proximity beacons, and local breadcrumb buffers.
                </p>
              </div>
              <p className="text-xs text-slate-400 font-mono pt-3 border-t border-slate-800/80">
                16–45m mesh estimation · Low-battery reserve
              </p>
            </div>

            {/* Card 03 */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-xs font-mono text-indigo-400">03. Digital Habits</span>
                <h3 className="font-display text-lg font-bold text-white">
                  Screen Time Schedules &amp; App Controls
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Enforce school-hours lockouts, bedtime curfews, per-category budgets, and safe web filtering with instant one-tap extra-time approvals.
                </p>
              </div>
              <p className="text-xs text-slate-400 font-mono pt-3 border-t border-slate-800/80">
                Bedtime lock · SafeSearch · App quotas
              </p>
            </div>

            {/* Card 04 */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-xs font-mono text-indigo-400">04. Messaging &amp; Media</span>
                <h3 className="font-display text-lg font-bold text-white">
                  Social Watchlist, Chat History &amp; File Shield
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Screen social DMs, suspicious contact requests, custom keyword alerts, and downloaded APK or document files before harm occurs.
                </p>
              </div>
              <p className="text-xs text-slate-400 font-mono pt-3 border-t border-slate-800/80">
                Keyword rules · Contact trust quarantine
              </p>
            </div>

            {/* Card 05 */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="text-xs font-mono text-indigo-400">05. Emergency &amp; Anti-Theft</span>
                <h3 className="font-display text-lg font-bold text-white">
                  Dedicated Panic Button, Stolen Phone &amp; Crash SOS
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  One-tap Panic SOS, Medical ID dispatch, Disaster check-ins, 24/7 Roadside &amp; Crash Detection, Identity Theft scans, plus remote stolen phone lockdown and siren.
                </p>
              </div>
              <p className="text-xs text-slate-400 font-mono pt-3 border-t border-slate-800/80">
                Dedicated Panic · Stolen Lock · EMS &amp; Roadside
              </p>
            </div>
          </div>
        </section>

        {/* 3. Interactive 3-Step Setup Workflow */}
        <section className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 space-y-3">
              <p className="text-xs font-medium text-indigo-400">Deployment Flow</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
                Up and protecting in three clear steps.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Install on your child&apos;s Android phone or test everything directly inside the browser-based companion simulator.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenOnboarding}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Smartphone className="w-4 h-4 text-indigo-400 shrink-0" />
                  <span>Start Guided Device Setup</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-3">
              {setupSteps.map((step, idx) => {
                const isSelected = selectedSetupStep === idx;
                return (
                  <button
                    key={step.index}
                    type="button"
                    onClick={() => setSelectedSetupStep(idx)}
                    className={`w-full text-left p-5 rounded-2xl border transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-slate-900 border-indigo-500/60'
                        : 'bg-slate-900/40 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-baseline gap-3">
                      <span className="font-mono text-sm font-bold text-indigo-400 tabular-nums shrink-0">
                        {step.index}
                      </span>
                      <div className="space-y-1">
                        <h3 className="font-display font-bold text-base text-white">{step.title}</h3>
                        <p className="text-sm text-slate-300 leading-relaxed">{step.detail}</p>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </section>

        {/* 4. Transparent Pricing Plans */}
        <section id="pricing" className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="max-w-2xl mb-10">
            <p className="text-xs font-medium text-indigo-400 mb-2">Plans &amp; Trial</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-white tracking-tight">
              Free with family-safe ads, or $60/yr for full ad-free protection.
            </h2>
            <p className="text-sm text-slate-400 mt-2">
              Start with core monitoring supported only by sponsor ads ($0/mo), or upgrade for AI Safety Digest, Social Chat Shield, File Vault &amp; zero ads.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Plan 1: Free (With Ads) */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-white">Free (With Ads)</h3>
                    <span className="text-xs font-mono text-amber-300">Ads Only</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">Selected core tools funded by sponsor ads</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold text-white tabular-nums">$0</span>
                  <span className="text-xs text-slate-400">/ month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Live GPS Radar &amp; Safe Geofences</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Screen Time Limits &amp; Web Filters</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-amber-400 shrink-0" />
                    <span>Surround Audio Monitoring (Via Sponsor Ads)</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onSelectPlan('ad_supported')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Use Free with Ads
              </button>
            </div>

            {/* Plan 2 — Featured Annual $60 */}
            <div className="bg-slate-900 border border-indigo-500/70 rounded-2xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="font-display text-lg font-bold text-white">Annual Family Pro</h3>
                    <span className="text-xs font-mono text-emerald-400">Best Value · Save 37%</span>
                  </div>
                  <p className="text-xs text-slate-400 mt-1">All 10 family safety services · 100% ad-free for up to 5 devices ($5/mo)</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold text-white tabular-nums">$60</span>
                  <span className="text-xs text-slate-400">/ year</span>
                </div>
                <ul className="space-y-2 text-xs text-slate-200">
                  {[
                    'Live GPS Radar & Full Route Playback',
                    'Unlimited Safe Geofences & Hysteresis Buffer',
                    'Offline BLE Crowd Mesh & Dead-Reckoning Ping',
                    'Advanced Screen Time, Focus Locks & 24h Schedules',
                    'App Blocker, Per-App Quotas & SafeSearch Filter',
                    'Ad-Free Live Camera Stream & Video Check-In',
                    'Ad-Free Surround Sound Mic & Call/SMS Logs',
                    'Social Media DM Shield & Full Chat History',
                    'Remote File Vault & Malicious APK Quarantine',
                    'AI Safety Coach, Daily Digest & One-Tap SOS',
                  ].map((service, idx) => (
                    <li key={service} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-mono text-[10px] text-indigo-300 mr-1.5">
                          {String(idx + 1).padStart(2, '0')}.
                        </span>
                        {service}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onSelectPlan('annual')}
                className="btn-3d-shimmer w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Choose Annual Family Pro · $60/yr
              </button>
            </div>

            {/* Plan 3: Monthly Pro */}
            <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-6">
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-lg font-bold text-white">Monthly Pro</h3>
                  <p className="text-xs text-slate-400 mt-1">Full ad-free suite, billed month-to-month</p>
                </div>
                <div className="flex items-baseline gap-1">
                  <span className="font-display text-3xl font-bold text-white tabular-nums">$7.99</span>
                  <span className="text-xs text-slate-400">/ month</span>
                </div>
                <ul className="space-y-2.5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>All geofence, BLE mesh &amp; Social Chat tools</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Ad-free live camera, audio &amp; File Vault</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>7-day free trial + 30-day refund guarantee</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={() => onSelectPlan('monthly')}
                className="w-full py-2.5 px-4 rounded-xl border border-slate-700 hover:bg-slate-800 text-white text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Choose Monthly · $7.99
              </button>
            </div>
          </div>

          {/* Accepted Ethiopia & Global Payment Systems */}
          <div className="mt-6 bg-slate-900/50 border border-slate-800/80 rounded-2xl px-5 py-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-bold text-white">
                Ethiopia &amp; Global Payments Supported
              </p>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Pay seamlessly in ETB or USD via local Ethiopian gateways and international wallets
              </p>
            </div>
            <div className="text-[11px] font-mono text-indigo-300 flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <span>PayPal</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Telebirr</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>CBE Birr</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>M-Pesa Ethiopia</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Chapa / SantimPay / ArifPay</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>CBE / Awash / Dashen / BOA Banks</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>Visa &amp; Mastercard</span>
            </div>
          </div>

          {/* Optional Modular Add-Ons Strip */}
          <div className="mt-8 bg-slate-900/50 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold text-white">
                  Optional Emergency, Anti-Theft &amp; Family Power Add-Ons
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Add Medical &amp; Disaster response, 24/7 Roadside &amp; Crash Detection, Identity Theft Protection, Stolen Phone Lock, or extra device slots.
                </p>
              </div>
              <span className="text-[11px] font-mono text-indigo-300 shrink-0">Mix &amp; Match at Checkout</span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {[
                {
                  name: 'Medical Assistance & Disaster Response',
                  price: '+$3.49/mo',
                  desc: '1-tap EMS Medical ID dispatch, regional hazard alerts & shelter routing',
                },
                {
                  name: '24/7 Roadside & Crash Detection',
                  price: '+$3.99/mo',
                  desc: 'Auto G-force crash countdown + 24/7 towing, tire, jump-start & lockout',
                },
                {
                  name: 'Identity Theft Protection',
                  price: '+$2.99/mo',
                  desc: 'Dark-web breach scanning for emails, national/school IDs, cards & ID freeze',
                },
                {
                  name: 'Stolen Phone Protection',
                  price: '+$1.99/mo',
                  desc: 'Anti-theft lock screen, loud siren alarm, SIM-swap block & remote wipe',
                },
                {
                  name: '24/7 Dedicated Panic Concierge',
                  price: '+$3.99/mo',
                  desc: 'Dedicated Panic Button with multi-guardian SMS & priority dispatch',
                },
                {
                  name: '+5 Extra Device Slots & Drive Analytics',
                  price: '+$2.49–$2.99/mo',
                  desc: 'Cover more devices or add teen speed & trip route telemetry',
                },
              ].map((addon) => (
                <div key={addon.name} className="bg-slate-950/70 border border-slate-800/80 rounded-xl p-3.5 space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white">{addon.name}</span>
                  </div>
                  <p className="text-[11px] text-slate-400">{addon.desc}</p>
                  <p className="text-xs font-mono font-bold text-emerald-400 tabular-nums pt-0.5">{addon.price}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* 5. Trust, Privacy & Google Play Compliance Proof */}
        <section id="trust-safety" className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-14 border-t border-slate-800/70">
          <div className="bg-slate-900/60 border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <p className="text-xs font-medium text-emerald-400">Google Play Trust &amp; Families Compliance</p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-white">
                Transparent permissions, zero hidden tracking, and instant data deletion.
              </h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                kidsGuardianPro requires explicit parental authorization, presents persistent foreground monitoring notices on paired child devices, and enforces zero third-party data brokering.
              </p>
            </div>

            <div className="flex flex-wrap gap-3 shrink-0">
              <button
                type="button"
                onClick={() => onOpenCompliance('privacy')}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:border-slate-500 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
              >
                Privacy Policy
              </button>
              <button
                type="button"
                onClick={() => onOpenCompliance('safety')}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:border-slate-500 text-xs font-medium text-emerald-300 transition-colors cursor-pointer"
              >
                Child Safety Standards
              </button>
              <button
                type="button"
                onClick={() => onOpenCompliance('deletion')}
                className="px-4 py-2 rounded-xl border border-slate-700 hover:border-slate-500 text-xs font-medium text-rose-300 transition-colors cursor-pointer"
              >
                Account Deletion
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-400">
          <div className="flex items-center gap-3">
            <span className="font-display font-bold text-white">kidsGuardianPro</span>
            <span aria-hidden="true">·</span>
            <span>gwodajo6@gmail.com</span>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              data-flat="true"
              onClick={() => onOpenCompliance('privacy')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Privacy
            </button>
            <button
              type="button"
              data-flat="true"
              onClick={() => onOpenCompliance('data_safety')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Data Safety
            </button>
            <button
              type="button"
              data-flat="true"
              onClick={() => onOpenCompliance('terms')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Terms
            </button>
            <button
              type="button"
              data-flat="true"
              onClick={() => onOpenCompliance('safety')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Safety Standards
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};
