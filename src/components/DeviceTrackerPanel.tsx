import React, { useState } from 'react';
import { KidProfile, OfflineTrackingConfig } from '../types';
import {
  Wifi,
  WifiOff,
  Bluetooth,
  Radio,
  Compass,
  EyeOff,
  Eye,
  ShieldCheck,
  BatteryCharging,
  RefreshCw,
  HardDrive,
  CheckCircle2,
  Signal,
  Navigation,
  Activity,
} from 'lucide-react';

interface DeviceTrackerPanelProps {
  kid: KidProfile;
  onToggleKidOnline: (kidId: string) => void;
  onToggleStealthMode?: (
    kidId: string,
    enabled?: boolean,
    appName?: KidProfile['stealthAppName']
  ) => void;
  onUpdateOfflineTracking: (kidId: string, updates: Partial<OfflineTrackingConfig>) => void;
  onRunOfflinePing: (kidId: string) => Promise<{
    source: string;
    accuracyMeters: number;
    lat: number;
    lng: number;
    message: string;
  }>;
}

const DEFAULT_OFFLINE_CONFIG: OfflineTrackingConfig = {
  bleMeshEnabled: true,
  wifiBssidCache: true,
  deadReckoningEnabled: true,
  lowBatteryReserve: true,
  silentHeartbeatMinutes: 5,
  signalSource: 'Live GPS',
  accuracyMeters: 8,
  lastSyncAt: 'Just now',
  cachedBreadcrumbsCount: 14,
};

export const DeviceTrackerPanel: React.FC<DeviceTrackerPanelProps> = ({
  kid,
  onToggleKidOnline,
  onToggleStealthMode,
  onUpdateOfflineTracking,
  onRunOfflinePing,
}) => {
  const [isScanning, setIsScanning] = useState(false);
  const [pingResult, setPingResult] = useState<{
    source: string;
    accuracyMeters: number;
    lat: number;
    lng: number;
    message: string;
  } | null>(null);

  const cfg: OfflineTrackingConfig = {
    ...DEFAULT_OFFLINE_CONFIG,
    ...(kid.offlineTracking || {}),
    signalSource: kid.isOnline
      ? kid.offlineTracking?.signalSource || 'Live GPS'
      : kid.offlineTracking?.signalSource === 'Live GPS' || !kid.offlineTracking?.signalSource
      ? 'BLE Crowd Mesh'
      : kid.offlineTracking.signalSource,
  };

  const isStealthEnabled = kid.isStealthModeEnabled ?? true;
  const legacyToCompliantLabel = (val?: string): 'kidsGuardianPro Guard' | 'Family Safety Service' | 'Child Guardian Monitor' => {
    if (val === 'Family Safety Service' || val === 'Battery Optimizer') return 'Family Safety Service';
    if (val === 'Child Guardian Monitor' || val === 'System Settings') return 'Child Guardian Monitor';
    return 'kidsGuardianPro Guard';
  };
  const stealthLabel = legacyToCompliantLabel(kid.stealthAppName);

  const handleRunPing = async () => {
    setIsScanning(true);
    try {
      const res = await onRunOfflinePing(kid.id);
      setPingResult(res);
    } finally {
      setIsScanning(false);
    }
  };

  const layers = [
    {
      key: 'bleMeshEnabled' as const,
      title: 'BLE Crowd-Mesh Relay',
      subtitle: 'Encrypted Find-My proximity beacons via nearby devices',
      icon: Bluetooth,
      enabled: cfg.bleMeshEnabled,
      accent: 'text-cyan-400',
    },
    {
      key: 'wifiBssidCache' as const,
      title: 'Wi-Fi & Cell Triangulation',
      subtitle: 'Local tower & BSSID fingerprint cache when data drops',
      icon: Radio,
      enabled: cfg.wifiBssidCache,
      accent: 'text-indigo-400',
    },
    {
      key: 'deadReckoningEnabled' as const,
      title: 'Dead-Reckoning Buffer',
      subtitle: 'Inertial step/heading estimation & queued breadcrumb sync',
      icon: Compass,
      enabled: cfg.deadReckoningEnabled,
      accent: 'text-amber-400',
    },
    {
      key: 'lowBatteryReserve' as const,
      title: 'Low-Power Beacon Reserve',
      subtitle: 'Retains 4% emergency reserve for Find-My recovery pings',
      icon: BatteryCharging,
      enabled: cfg.lowBatteryReserve,
      accent: 'text-emerald-400',
    },
  ];

  return (
    <div className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-5">
      {/* Header & Network Continuity Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <Navigation className="w-4 h-4 text-indigo-400 shrink-0" />
            <h4 className="font-display font-bold text-base text-white">
              Offline-Resilient Device Locator &amp; Recovery Engine
            </h4>
            <span
              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[10px] font-mono font-semibold border ${
                kid.isOnline
                  ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                  : 'bg-amber-500/15 text-amber-300 border-amber-500/35'
              }`}
            >
              {kid.isOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
              <span>{kid.isOnline ? 'Online · Live GPS Lock' : `Offline · ${cfg.signalSource}`}</span>
            </span>
          </div>
          <p className="text-xs text-slate-400">
            Continuously locates {kid.name}&apos;s registered {kid.deviceModel} even when offline using BLE crowd-mesh relays, tower triangulation, and cached route breadcrumbs.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onToggleKidOnline(kid.id)}
            className={`px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap ${
              kid.isOnline
                ? 'bg-slate-950 hover:bg-slate-800 text-amber-300 border-amber-500/35'
                : 'bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-200 border-emerald-500/40'
            }`}
          >
            {kid.isOnline ? <WifiOff className="w-3.5 h-3.5" /> : <Wifi className="w-3.5 h-3.5" />}
            <span>{kid.isOnline ? 'Simulate Device Offline' : 'Restore Device Online'}</span>
          </button>

          <button
            type="button"
            disabled={isScanning}
            onClick={handleRunPing}
            className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
            <span>{isScanning ? 'Triangulating...' : 'Run Offline Mesh Ping'}</span>
          </button>
        </div>
      </div>

      {/* Live Multi-Metric Telemetry Readout */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Active Signal Source</span>
            <Signal className="w-3.5 h-3.5 text-cyan-400" />
          </div>
          <p className="text-xs font-bold text-white truncate">{cfg.signalSource}</p>
          <p className="text-[11px] text-slate-400 font-mono mt-0.5">{cfg.lastSyncAt}</p>
        </div>

        <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Location Precision</span>
            <Activity className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-xs font-bold text-white font-mono tabular-nums">
            ±{kid.isOnline ? Math.min(cfg.accuracyMeters, 10) : cfg.accuracyMeters} meters
          </p>
          <p className="text-[11px] text-emerald-400 mt-0.5">
            {kid.isOnline ? 'Direct GNSS Fix' : 'Triangulated Lock'}
          </p>
        </div>

        <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Offline Vault Cache</span>
            <HardDrive className="w-3.5 h-3.5 text-indigo-400" />
          </div>
          <p className="text-xs font-bold text-white font-mono tabular-nums">
            {cfg.cachedBreadcrumbsCount} Breadcrumbs
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">Auto-syncs on reconnect</p>
        </div>

        <div className="bg-slate-950/75 border border-slate-800/80 rounded-xl p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400 mb-1">
            <span>Companion Notice</span>
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          </div>
          <p className="text-xs font-bold text-white truncate">
            {isStealthEnabled ? `Visible (${stealthLabel})` : 'Standard Persistent Banner'}
          </p>
          <p className="text-[11px] text-slate-400 font-mono mt-0.5">
            Play Policy Transparent · {cfg.silentHeartbeatMinutes}m sync
          </p>
        </div>
      </div>

      {/* Ping Feedback Toast */}
      {pingResult && (
        <div className="bg-emerald-950/35 border border-emerald-500/35 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-start sm:items-center gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5 sm:mt-0" />
            <div>
              <span className="font-semibold text-emerald-300">{pingResult.source}</span>
              <span className="text-slate-300"> — {pingResult.message}</span>
            </div>
          </div>
          <span className="font-mono text-[11px] text-emerald-200 tabular-nums shrink-0">
            {pingResult.lat.toFixed(4)}° N, {Math.abs(pingResult.lng).toFixed(4)}° W (±{pingResult.accuracyMeters}m)
          </span>
        </div>
      )}

      {/* Multi-Layer Offline Positioning Stack & Discreet Background Service */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Positioning Layers */}
        <div className="xl:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {layers.map((layer) => {
            const Icon = layer.icon;
            return (
              <button
                key={layer.key}
                type="button"
                onClick={() => onUpdateOfflineTracking(kid.id, { [layer.key]: !layer.enabled })}
                className={`text-left p-3.5 rounded-xl border transition cursor-pointer flex items-start justify-between gap-3 ${
                  layer.enabled
                    ? 'bg-slate-950/80 border-indigo-500/40'
                    : 'bg-slate-950/40 border-slate-800/80 opacity-75'
                }`}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                    <Icon className={`w-4 h-4 ${layer.accent}`} />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-white truncate">{layer.title}</p>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{layer.subtitle}</p>
                  </div>
                </div>
                <span
                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                    layer.enabled
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-slate-800 text-slate-400 border border-slate-700'
                  }`}
                >
                  {layer.enabled ? 'On' : 'Off'}
                </span>
              </button>
            );
          })}
        </div>

        {/* Google Play Compliant Persistent Companion Notification */}
        <div className="xl:col-span-5 bg-slate-950/75 border border-slate-800/80 rounded-xl p-4 space-y-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <div>
                <h5 className="text-xs font-bold text-white">Persistent Protection Indicator</h5>
                <p className="text-[11px] text-slate-400">
                  Play Store Anti-Stalkerware Compliant · Always Visible
                </p>
              </div>
            </div>
            {onToggleStealthMode && (
              <button
                type="button"
                onClick={() => onToggleStealthMode(kid.id, !isStealthEnabled, stealthLabel)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer shrink-0 flex items-center gap-1.5 ${
                  isStealthEnabled
                    ? 'bg-emerald-600/20 text-emerald-200 border-emerald-500/40'
                    : 'bg-slate-900 text-slate-300 border-slate-700'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>{isStealthEnabled ? 'Compact Shield Banner' : 'Expanded Banner'}</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Visible Notification Label
              </label>
              <select
                value={stealthLabel}
                onChange={(e) =>
                  onToggleStealthMode?.(
                    kid.id,
                    isStealthEnabled,
                    e.target.value as KidProfile['stealthAppName']
                  )
                }
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              >
                <option value="kidsGuardianPro Guard">kidsGuardianPro Guard</option>
                <option value="Family Safety Service">Family Safety Service</option>
                <option value="Child Guardian Monitor">Child Guardian Monitor</option>
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-1">
                Recovery Sync Cadence
              </label>
              <select
                value={cfg.silentHeartbeatMinutes}
                onChange={(e) =>
                  onUpdateOfflineTracking(kid.id, {
                    silentHeartbeatMinutes: Number(e.target.value) as 1 | 5 | 15,
                  })
                }
                className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-2.5 py-1.5 text-xs text-white outline-none focus:border-emerald-500"
              >
                <option value={1}>Every 1 min (High Precision)</option>
                <option value={5}>Every 5 mins (Balanced)</option>
                <option value={15}>Every 15 mins (Battery Saver)</option>
              </select>
            </div>
          </div>

          <p className="text-[11px] text-slate-400 leading-relaxed">
            Per Google Play Parental Control policy, kidsGuardianPro always keeps a clear, persistent status notification visible on the child&apos;s device and never impersonates OS system settings.
          </p>
        </div>
      </div>
    </div>
  );
};
