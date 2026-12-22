import React, { useState, useEffect } from 'react';
import {
  AlertOctagon,
  Ambulance,
  Car,
  CloudLightning,
  Fingerprint,
  Lock,
  Unlock,
  Volume2,
  ShieldAlert,
  ShieldCheck,
  Radio,
  Wrench,
  Activity,
  PhoneCall,
  RefreshCw,
  Trash2,
  Camera,
  CheckCircle2,
  Plus,
  MapPin,
  HeartPulse,
  Siren,
} from 'lucide-react';
import {
  EmergencyDispatchRecord,
  EmergencyDispatchType,
  EmergencyProtectionState,
  IdentityMonitorItem,
  KidProfile,
  MedicalEmergencyProfile,
  StolenDeviceState,
} from '../types';
import { getDefaultMedicalProfile, getDefaultStolenState } from '../utils/emergencyEngine';

interface EmergencyProtectionPanelProps {
  selectedKid: KidProfile;
  state: EmergencyProtectionState;
  onDispatchEmergency: (input: {
    kidId: string;
    type: EmergencyDispatchType;
    subLabel: string;
    notes: string;
    soundAlarm?: boolean;
  }) => Promise<void>;
  onResolveDispatch: (dispatchId: string) => void;
  onUpdateMedicalProfile: (kidId: string, profile: MedicalEmergencyProfile) => void;
  onUpdateStolenState: (kidId: string, updates: Partial<StolenDeviceState>) => void;
  onTriggerStolenSiren: (kidId: string) => void;
  onUpdateCrashConfig: (updates: Partial<EmergencyProtectionState['crashRoadside']>) => void;
  onUpdateDisasterState: (updates: Partial<EmergencyProtectionState['disaster']>) => void;
  onToggleIdentityFreeze: () => void;
  onRunIdentityScan: () => Promise<string>;
  onResolveIdentityItem: (itemId: string) => void;
  onAddIdentityMonitor: (item: Omit<IdentityMonitorItem, 'id' | 'lastCheckedAt' | 'status'>) => void;
}

type SuiteFilter = 'all' | 'medical_disaster' | 'roadside_crash' | 'stolen_phone' | 'identity';

export const EmergencyProtectionPanel: React.FC<EmergencyProtectionPanelProps> = ({
  selectedKid,
  state,
  onDispatchEmergency,
  onResolveDispatch,
  onUpdateMedicalProfile,
  onUpdateStolenState,
  onTriggerStolenSiren,
  onUpdateCrashConfig,
  onUpdateDisasterState,
  onToggleIdentityFreeze,
  onRunIdentityScan,
  onResolveIdentityItem,
  onAddIdentityMonitor,
}) => {
  const [filter, setFilter] = useState<SuiteFilter>('all');
  const [panicCategory, setPanicCategory] = useState<EmergencyDispatchType>('panic');
  const [panicSending, setPanicSending] = useState(false);

  // Medical ID draft state synced with selected child
  const currentMedical = state.medicalByKid[selectedKid.id] || getDefaultMedicalProfile(selectedKid.name);
  const [medDraft, setMedDraft] = useState<MedicalEmergencyProfile>(currentMedical);
  const [medSavedNotice, setMedSavedNotice] = useState(false);

  // Stolen phone draft state synced with selected child
  const stolenState = state.stolenByKid[selectedKid.id] || getDefaultStolenState(selectedKid.name);
  const [lockMsgDraft, setLockMsgDraft] = useState(stolenState.lockMessage);
  const [callbackDraft, setCallbackDraft] = useState(stolenState.callbackNumber);
  const [confirmWipeStep, setConfirmWipeStep] = useState(false);

  // Crash Detection Impact Simulator countdown
  const [crashCountdown, setCrashCountdown] = useState<number | null>(null);

  // Identity Scan state
  const [isScanningId, setIsScanningId] = useState(false);
  const [idScanMessage, setIdScanMessage] = useState<string | null>(null);
  const [newIdLabel, setNewIdLabel] = useState('');
  const [newIdValue, setNewIdValue] = useState('');
  const [newIdType, setNewIdType] = useState<IdentityMonitorItem['type']>('email');

  useEffect(() => {
    setMedDraft(state.medicalByKid[selectedKid.id] || getDefaultMedicalProfile(selectedKid.name));
    setMedSavedNotice(false);
    const st = state.stolenByKid[selectedKid.id] || getDefaultStolenState(selectedKid.name);
    setLockMsgDraft(st.lockMessage);
    setCallbackDraft(st.callbackNumber);
    setConfirmWipeStep(false);
  }, [selectedKid.id, selectedKid.name, state.medicalByKid, state.stolenByKid]);

  useEffect(() => {
    if (crashCountdown === null) return;
    if (crashCountdown <= 0) {
      setCrashCountdown(null);
      onUpdateCrashConfig({
        lastImpactGForce: 4.6,
        lastTestedAt: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      });
      void onDispatchEmergency({
        kidId: selectedKid.id,
        type: 'crash',
        subLabel: 'Automatic Crash Detection (4.6G Impact)',
        notes: `High-G impact detected on ${selectedKid.name}'s device (${selectedKid.deviceModel}). Auto-dispatched EMS + Roadside.`,
        soundAlarm: true,
      });
      return;
    }
    const timer = setTimeout(() => {
      setCrashCountdown((prev) => (prev !== null ? prev - 1 : null));
    }, 1000);
    return () => clearTimeout(timer);
  }, [crashCountdown, onDispatchEmergency, onUpdateCrashConfig, selectedKid.deviceModel, selectedKid.id, selectedKid.name]);

  const handleSaveMedical = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMedicalProfile(selectedKid.id, medDraft);
    setMedSavedNotice(true);
    setTimeout(() => setMedSavedNotice(false), 2500);
  };

  const handleTriggerDedicatedPanic = async () => {
    setPanicSending(true);
    const labelMap: Record<EmergencyDispatchType, string> = {
      panic: 'Dedicated Panic Button SOS',
      medical: 'Emergency Medical Dispatch',
      disaster: 'Disaster Evacuation SOS',
      roadside: '24/7 Emergency Roadside Dispatch',
      crash: 'Collision & Crash SOS',
      stolen_lock: 'Stolen Device Instant Lockdown',
    };
    try {
      await onDispatchEmergency({
        kidId: selectedKid.id,
        type: panicCategory,
        subLabel: labelMap[panicCategory],
        notes: `Dedicated Panic Button triggered for ${selectedKid.name} at ${selectedKid.currentLocation.address}.`,
        soundAlarm: true,
      });
    } finally {
      setPanicSending(false);
    }
  };

  const handleRunScan = async () => {
    setIsScanningId(true);
    try {
      const msg = await onRunIdentityScan();
      setIdScanMessage(msg);
    } finally {
      setIsScanningId(false);
    }
  };

  const handleAddIdentityItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newIdLabel.trim() || !newIdValue.trim()) return;
    onAddIdentityMonitor({
      label: newIdLabel.trim(),
      maskedValue: newIdValue.trim(),
      type: newIdType,
    });
    setNewIdLabel('');
    setNewIdValue('');
  };

  const activeDispatches = state.dispatches.filter((d) => d.status !== 'resolved');
  const breachCount = state.identityItems.filter((i) => i.status === 'breach_detected').length;

  const showMedDisaster = filter === 'all' || filter === 'medical_disaster';
  const showRoadsideCrash = filter === 'all' || filter === 'roadside_crash';
  const showStolenPhone = filter === 'all' || filter === 'stolen_phone';
  const showIdentity = filter === 'all' || filter === 'identity';

  return (
    <div className="space-y-6">
      {/* 1. DEDICATED PANIC BUTTON COMMAND BAR */}
      <div className="bg-slate-900/90 border border-rose-500/45 rounded-2xl p-5 sm:p-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5 max-w-2xl">
            <div className="flex flex-wrap items-center gap-2 text-xs text-rose-300 font-semibold">
              <Siren className="w-4 h-4 text-rose-400 shrink-0" />
              <span>Dedicated Panic Button · Live Emergency Dispatch</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-slate-300">
                {activeDispatches.length} Active Ticket(s)
              </span>
            </div>
            <h3 className="font-display text-lg sm:text-xl font-bold text-white">
              One-Tap Emergency Escalation for {selectedKid.name} ({selectedKid.deviceModel})
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Instantly transmits live GPS ({selectedKid.currentLocation.lat.toFixed(4)},{' '}
              {selectedKid.currentLocation.lng.toFixed(4)}), Medical ID card, and vehicle/device telemetry to guardians and emergency responders.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 shrink-0">
            <select
              value={panicCategory}
              onChange={(e) => setPanicCategory(e.target.value as EmergencyDispatchType)}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2.5 text-xs font-semibold text-white outline-none focus:border-rose-500"
              aria-label="Panic Dispatch Category"
            >
              <option value="panic">General Panic SOS</option>
              <option value="medical">Medical Assistance (EMS)</option>
              <option value="crash">Crash Detection Response</option>
              <option value="roadside">24/7 Roadside Assistance</option>
              <option value="disaster">Disaster Response Check</option>
              <option value="stolen_lock">Stolen Phone Lockdown</option>
            </select>

            <button
              type="button"
              disabled={panicSending}
              onClick={() => void handleTriggerDedicatedPanic()}
              className="btn-3d-shimmer px-5 py-3 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
            >
              <AlertOctagon className="w-4 h-4 shrink-0" />
              <span>{panicSending ? 'DISPATCHING...' : 'DEDICATED PANIC SOS'}</span>
            </button>
          </div>
        </div>

        {/* Module Sub-Filter Tabs */}
        <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-1.5">
          {[
            { id: 'all' as const, label: 'All Protection Modules' },
            { id: 'medical_disaster' as const, label: 'Medical & Disaster' },
            { id: 'roadside_crash' as const, label: '24/7 Roadside & Crash' },
            { id: 'stolen_phone' as const, label: 'Stolen Phone Guard' },
            { id: 'identity' as const, label: 'Identity Theft Shield' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition ${
                filter === tab.id
                  ? 'bg-indigo-600 text-white'
                  : 'bg-slate-950/80 text-slate-300 hover:text-white border border-slate-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* 2. MEDICAL ASSISTANCE & DISASTER RESPONSE */}
      {showMedDisaster && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Medical Assistance */}
          <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-400 flex items-center justify-center shrink-0">
                  <HeartPulse className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-white">Medical Assistance &amp; EMS ID</h4>
                  <p className="text-xs text-slate-400">
                    Critical health card shared automatically on Medical SOS
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  void onDispatchEmergency({
                    kidId: selectedKid.id,
                    type: 'medical',
                    subLabel: `EMS Medical Dispatch (Blood ${medDraft.bloodType})`,
                    notes: `Blood Type: ${medDraft.bloodType} · Allergies: ${medDraft.allergies} · Physician: ${medDraft.physicianContact}`,
                    soundAlarm: true,
                  })
                }
                className="btn-3d-shimmer px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Ambulance className="w-3.5 h-3.5" />
                <span>Request EMS</span>
              </button>
            </div>

            <form onSubmit={handleSaveMedical} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Blood Type</label>
                  <select
                    value={medDraft.bloodType}
                    onChange={(e) => setMedDraft({ ...medDraft, bloodType: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-2.5 py-2 text-white outline-none focus:border-indigo-500"
                  >
                    {['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'].map((bt) => (
                      <option key={bt} value={bt}>{bt}</option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Known Allergies</label>
                  <input
                    type="text"
                    value={medDraft.allergies}
                    onChange={(e) => setMedDraft({ ...medDraft, allergies: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Daily Medications</label>
                  <input
                    type="text"
                    value={medDraft.medications}
                    onChange={(e) => setMedDraft({ ...medDraft, medications: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Conditions</label>
                  <input
                    type="text"
                    value={medDraft.conditions}
                    onChange={(e) => setMedDraft({ ...medDraft, conditions: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Physician / Clinic</label>
                  <input
                    type="text"
                    value={medDraft.physicianContact}
                    onChange={(e) => setMedDraft({ ...medDraft, physicianContact: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">Medical Insurance ID</label>
                  <input
                    type="text"
                    value={medDraft.insuranceProvider}
                    onChange={(e) => setMedDraft({ ...medDraft, insuranceProvider: e.target.value })}
                    className="w-full bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 pt-1">
                {medSavedNotice ? (
                  <span className="text-emerald-400 font-semibold flex items-center gap-1">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Medical ID Saved
                  </span>
                ) : (
                  <span className="text-slate-400">Encrypted on parent &amp; child lock screen</span>
                )}
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-semibold cursor-pointer"
                >
                  Save Medical ID
                </button>
              </div>
            </form>
          </section>

          {/* Disaster Response */}
          <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-400 flex items-center justify-center shrink-0">
                    <CloudLightning className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h4 className="font-display font-bold text-base text-white">Disaster Response &amp; Check-In</h4>
                    <p className="text-xs text-slate-400">
                      Regional weather/seismic advisories, safe check-ins &amp; shelter routing
                    </p>
                  </div>
                </div>
                <span className="text-xs font-mono uppercase text-amber-300 font-bold shrink-0">
                  {state.disaster.hazardLevel}
                </span>
              </div>

              <div className="bg-slate-950/80 border border-slate-800 rounded-xl p-3.5 space-y-2 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-white">Active Regional Monitor</span>
                  <span className="font-mono text-[11px] text-slate-400">GPS Geofence Synced</span>
                </div>
                <p className="text-amber-200">{state.disaster.activeRegionAlert}</p>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-400 pt-1">
                  <span className="flex items-center gap-1">
                    <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                    Nearest Shelter: <strong className="text-slate-200">{state.disaster.nearestShelterLabel}</strong>
                  </span>
                  {state.disaster.lastSafeCheckInAt && (
                    <span className="font-mono text-emerald-400">
                      Last Check-In: {state.disaster.lastSafeCheckInAt}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex items-center justify-between gap-3 bg-slate-950/60 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-white block">Offline Disaster Mesh Beacon</span>
                  <span className="text-[11px] text-slate-400">
                    Broadcasts encrypted BLE emergency pings when cell towers fail
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateDisasterState({ offlineBeaconEnabled: !state.disaster.offlineBeaconEnabled })
                  }
                  className={`px-3 py-1.5 rounded-lg font-mono text-xs font-bold cursor-pointer ${
                    state.disaster.offlineBeaconEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {state.disaster.offlineBeaconEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={() =>
                  onUpdateDisasterState({
                    pendingSafeCheckPrompt: true,
                    lastSafeCheckInAt: `Prompted at ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`,
                  })
                }
                className="px-3.5 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Radio className="w-3.5 h-3.5" />
                <span>Send &ldquo;Are You Safe?&rdquo; Check-In</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  void onDispatchEmergency({
                    kidId: selectedKid.id,
                    type: 'disaster',
                    subLabel: 'Disaster Evacuation & Shelter Route',
                    notes: `Disaster safety check & shelter route pushed (${state.disaster.nearestShelterLabel}) for ${selectedKid.name}.`,
                    soundAlarm: false,
                  })
                }
                className="px-3.5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Dispatch Disaster Response</span>
              </button>
            </div>
          </section>
        </div>
      )}

      {/* 3. 24/7 ROADSIDE ASSISTANCE & CRASH DETECTION */}
      {showRoadsideCrash && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Crash Detection */}
          <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/15 border border-indigo-500/30 text-indigo-400 flex items-center justify-center shrink-0">
                  <Activity className="w-4.5 h-4.5" />
                </div>
                <div>
                  <h4 className="font-display font-bold text-base text-white">Automatic Crash Detection</h4>
                  <p className="text-xs text-slate-400">
                    High-G accelerometer &amp; deceleration impact telemetry
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  onUpdateCrashConfig({
                    crashDetectionEnabled: !state.crashRoadside.crashDetectionEnabled,
                  })
                }
                className={`px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer ${
                  state.crashRoadside.crashDetectionEnabled
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {state.crashRoadside.crashDetectionEnabled ? 'Sensors Active' : 'Paused'}
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2.5 text-xs">
              <button
                type="button"
                onClick={() => onUpdateCrashConfig({ sensitivity: 'standard' })}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  state.crashRoadside.sensitivity === 'standard'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-bold">Standard (4.0G)</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Recommended for teen drivers</div>
              </button>
              <button
                type="button"
                onClick={() => onUpdateCrashConfig({ sensitivity: 'high' })}
                className={`p-3 rounded-xl border text-left cursor-pointer ${
                  state.crashRoadside.sensitivity === 'high'
                    ? 'bg-indigo-600/20 border-indigo-500 text-white'
                    : 'bg-slate-950/70 border-slate-800 text-slate-300'
                }`}
              >
                <div className="font-bold">High (2.8G)</div>
                <div className="text-[11px] text-slate-400 mt-0.5">Includes bike &amp; e-scooter falls</div>
              </button>
            </div>

            {state.crashRoadside.lastImpactGForce && (
              <div className="bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between text-xs">
                <span className="text-slate-300">Last Recorded Impact Peak</span>
                <span className="font-mono font-bold text-rose-300 tabular-nums">
                  {state.crashRoadside.lastImpactGForce.toFixed(1)}G · {state.crashRoadside.lastTestedAt}
                </span>
              </div>
            )}

            {crashCountdown !== null ? (
              <div className="bg-rose-950/60 border border-rose-500/50 rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="text-xs">
                  <span className="font-bold text-rose-200 block">
                    Impact Detected! Auto-Dispatch in {crashCountdown}s
                  </span>
                  <span className="text-rose-300/80">Preparing EMS + Guardian SOS unless canceled</span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setCrashCountdown(null)}
                    className="px-3 py-1.5 rounded-lg bg-slate-800 text-white text-xs font-semibold cursor-pointer"
                  >
                    False Alarm
                  </button>
                  <button
                    type="button"
                    onClick={() => setCrashCountdown(0)}
                    className="px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-bold cursor-pointer"
                  >
                    Send Now
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={!state.crashRoadside.crashDetectionEnabled}
                onClick={() => setCrashCountdown(8)}
                className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                <Activity className="w-4 h-4" />
                <span>Simulate 4.6G Crash Detection &amp; Auto-SOS</span>
              </button>
            )}
          </section>

          {/* 24/7 Roadside Assistance */}
          <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                    <Car className="w-4.5 h-4.5" />
                  </div>
                  <div>
                    <h4 className="font-display font-bold text-base text-white">24/7 Roadside Assistance</h4>
                    <p className="text-xs text-slate-400">
                      1-tap vehicle rescue pinned to {selectedKid.name}&apos;s live GPS
                    </p>
                  </div>
                </div>
                <span className="font-mono text-xs text-emerald-400 font-bold">
                  {state.crashRoadside.roadsidePlanCode}
                </span>
              </div>

              <div className="bg-slate-950/70 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs flex items-center justify-between gap-2">
                <span className="text-slate-400 truncate">
                  Dispatch Pin: <strong className="text-white">{selectedKid.currentLocation.address}</strong>
                </span>
                <span className="font-mono text-[11px] text-indigo-300 shrink-0 tabular-nums">
                  {selectedKid.currentLocation.lat.toFixed(4)}, {selectedKid.currentLocation.lng.toFixed(4)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                {[
                  { id: 'Tow Truck Dispatch', desc: 'Flatbed recovery up to 80 km' },
                  { id: 'Flat Tire Change', desc: 'Mobile tire swap & spare install' },
                  { id: 'Battery Jump-Start', desc: '12V booster & alternator check' },
                  { id: 'Lockout & Fuel Drop', desc: 'Door unlock or 10L fuel delivery' },
                ].map((svc) => (
                  <button
                    key={svc.id}
                    type="button"
                    onClick={() =>
                      void onDispatchEmergency({
                        kidId: selectedKid.id,
                        type: 'roadside',
                        subLabel: `24/7 Roadside · ${svc.id}`,
                        notes: `Requested ${svc.id} at ${selectedKid.currentLocation.address} (${selectedKid.currentLocation.lat.toFixed(4)}, ${selectedKid.currentLocation.lng.toFixed(4)}).`,
                        soundAlarm: false,
                      })
                    }
                    className="p-3 rounded-xl bg-slate-950/80 hover:bg-slate-800 border border-slate-800 hover:border-emerald-500/40 text-left cursor-pointer transition"
                  >
                    <div className="flex items-center gap-1.5 text-xs font-bold text-white">
                      <Wrench className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>{svc.id}</span>
                    </div>
                    <p className="text-[11px] text-slate-400 mt-1">{svc.desc}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* 4. STOLEN PHONE PROTECTION */}
      {showStolenPhone && (
        <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div
                className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${
                  stolenState.isStolenMode
                    ? 'bg-rose-600/20 border-rose-500/50 text-rose-400'
                    : 'bg-indigo-500/15 border-indigo-500/30 text-indigo-400'
                }`}
              >
                {stolenState.isStolenMode ? <Lock className="w-5 h-5" /> : <ShieldAlert className="w-5 h-5" />}
              </div>
              <div>
                <h4 className="font-display font-bold text-base text-white">
                  Stolen Phone Protection &amp; Anti-Theft Guard
                </h4>
                <p className="text-xs text-slate-400">
                  Remote lockdown, loud siren, SIM-swap shield, intruder capture &amp; wipe for {selectedKid.name}&apos;s {selectedKid.deviceModel}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => onTriggerStolenSiren(selectedKid.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  stolenState.sirenActive
                    ? 'bg-amber-500 text-slate-950'
                    : 'bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-300'
                }`}
              >
                <Volume2 className="w-3.5 h-3.5" />
                <span>{stolenState.sirenActive ? 'Stop Siren Alarm' : 'Sound Loud Siren'}</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const nextStolen = !stolenState.isStolenMode;
                  onUpdateStolenState(selectedKid.id, {
                    isStolenMode: nextStolen,
                    sirenActive: nextStolen ? stolenState.sirenActive : false,
                  });
                  if (nextStolen) {
                    void onDispatchEmergency({
                      kidId: selectedKid.id,
                      type: 'stolen_lock',
                      subLabel: 'Stolen Phone Anti-Theft Lock Activated',
                      notes: `Lost/Stolen lock screen pushed to ${selectedKid.deviceModel}. Callback: ${callbackDraft}`,
                      soundAlarm: false,
                    });
                  }
                }}
                className={`btn-3d-shimmer px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                  stolenState.isStolenMode
                    ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                    : 'bg-rose-600 hover:bg-rose-500 text-white'
                }`}
              >
                {stolenState.isStolenMode ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Recover &amp; Unlock Device</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Mark Phone Stolen &amp; Lock</span>
                  </>
                )}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Hardware Anti-Theft Toggles */}
            <div className="lg:col-span-5 space-y-2 text-xs">
              {[
                {
                  key: 'simSwapLock' as const,
                  label: 'SIM-Swap & eSIM Lock',
                  desc: 'Lock device automatically if carrier SIM is removed or swapped',
                  enabled: stolenState.simSwapLock,
                },
                {
                  key: 'powerOffGuard' as const,
                  label: 'Block Unauthorized Power-Off',
                  desc: 'Require parent PIN before thief can shut down or airplane-mode phone',
                  enabled: stolenState.powerOffGuard,
                },
                {
                  key: 'intruderSelfieEnabled' as const,
                  label: 'Intruder Selfie Capture',
                  desc: 'Snap front camera photo + GPS after 2 failed PIN unlocks',
                  enabled: stolenState.intruderSelfieEnabled,
                },
              ].map((item) => (
                <div
                  key={item.key}
                  className="bg-slate-950/75 border border-slate-800 rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-white">{item.label}</div>
                    <div className="text-[11px] text-slate-400">{item.desc}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStolenState(selectedKid.id, { [item.key]: !item.enabled })
                    }
                    className={`px-2.5 py-1 rounded-lg font-mono text-[11px] font-bold shrink-0 cursor-pointer ${
                      item.enabled ? 'bg-indigo-600 text-white' : 'bg-slate-800 text-slate-400'
                    }`}
                  >
                    {item.enabled ? 'ON' : 'OFF'}
                  </button>
                </div>
              ))}
            </div>

            {/* Custom Lost Screen Message & Remote Wipe */}
            <div className="lg:col-span-7 bg-slate-950/75 border border-slate-800 rounded-xl p-4 space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-2">
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">
                    Stolen Screen Owner Message
                  </label>
                  <input
                    type="text"
                    value={lockMsgDraft}
                    onChange={(e) => setLockMsgDraft(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-medium text-slate-400 block mb-1">
                    Return Callback Phone
                  </label>
                  <input
                    type="text"
                    value={callbackDraft}
                    onChange={(e) => setCallbackDraft(e.target.value)}
                    className="w-full bg-slate-900 border border-slate-700 rounded-xl px-3 py-2 text-white font-mono outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStolenState(selectedKid.id, {
                        lockMessage: lockMsgDraft,
                        callbackNumber: callbackDraft,
                      })
                    }
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold cursor-pointer"
                  >
                    Save Lock Screen Message
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateStolenState(selectedKid.id, {
                        lastIntruderAttemptAt: new Date().toLocaleTimeString([], {
                          hour: '2-digit',
                          minute: '2-digit',
                        }),
                      })
                    }
                    className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-indigo-300 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capture Intruder Snap</span>
                  </button>
                </div>

                {!confirmWipeStep ? (
                  <button
                    type="button"
                    onClick={() => setConfirmWipeStep(true)}
                    className="px-3 py-2 rounded-xl bg-rose-950/60 hover:bg-rose-900/70 border border-rose-500/40 text-rose-300 font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{stolenState.wipeRequested ? 'Remote Wipe Armed' : 'Remote Wipe Data'}</span>
                  </button>
                ) : (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateStolenState(selectedKid.id, {
                          wipeRequested: true,
                          isStolenMode: true,
                        });
                        setConfirmWipeStep(false);
                      }}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
                    >
                      Confirm Erase
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmWipeStep(false)}
                      className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-slate-300 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </div>

              {(stolenState.lastIntruderAttemptAt || stolenState.wipeRequested) && (
                <div className="text-[11px] text-amber-300 bg-amber-950/35 border border-amber-500/30 rounded-lg px-3 py-2 flex flex-wrap items-center justify-between gap-2">
                  {stolenState.lastIntruderAttemptAt && (
                    <span>
                      Intruder snapshot captured at {stolenState.lastIntruderAttemptAt} · GPS pinned
                    </span>
                  )}
                  {stolenState.wipeRequested && (
                    <span className="font-bold text-rose-300">
                      Remote factory wipe command queued for next network check-in
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* 5. IDENTITY THEFT PROTECTION */}
      {showIdentity && (
        <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 sm:p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0">
                <Fingerprint className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-display font-bold text-base text-white">
                  Identity Theft &amp; Dark-Web Protection
                </h4>
                <p className="text-xs text-slate-400">
                  Last scan: <span className="font-mono text-slate-200">{state.lastIdentityScanAt}</span> ·{' '}
                  {breachCount > 0 ? (
                    <span className="text-rose-400 font-semibold">{breachCount} Breach Alert Needs Action</span>
                  ) : (
                    <span className="text-emerald-400 font-semibold">All Monitored IDs Clear</span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={onToggleIdentityFreeze}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer ${
                  state.identityCreditFreeze
                    ? 'bg-emerald-600/20 border-emerald-500/50 text-emerald-300'
                    : 'bg-slate-800 border-slate-700 text-slate-300'
                }`}
              >
                {state.identityCreditFreeze ? 'Child Credit & ID Freeze: ON' : 'Enable Credit/ID Freeze'}
              </button>
              <button
                type="button"
                disabled={isScanningId}
                onClick={() => void handleRunScan()}
                className="btn-3d-shimmer px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${isScanningId ? 'animate-spin' : ''}`} />
                <span>{isScanningId ? 'Scanning Dark Web...' : 'Run Dark-Web Breach Scan'}</span>
              </button>
            </div>
          </div>

          {idScanMessage && (
            <div className="bg-indigo-950/40 border border-indigo-500/35 rounded-xl px-4 py-2.5 text-xs text-indigo-200">
              {idScanMessage}
            </div>
          )}

          <div className="divide-y divide-slate-800/80 bg-slate-950/60 border border-slate-800 rounded-xl px-4">
            {state.identityItems.map((item) => (
              <div key={item.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{item.label}</span>
                    <span className="font-mono text-slate-400">{item.maskedValue}</span>
                  </div>
                  {item.breachSource && item.status === 'breach_detected' && (
                    <p className="text-[11px] text-rose-300 mt-0.5">
                      Flagged Source: {item.breachSource}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {item.status === 'breach_detected' ? (
                    <button
                      type="button"
                      onClick={() => onResolveIdentityItem(item.id)}
                      className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold cursor-pointer"
                    >
                      Secure &amp; Rotate Credential
                    </button>
                  ) : (
                    <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                      <ShieldCheck className="w-3.5 h-3.5" />
                      {item.status === 'resolved' ? 'Secured' : 'Protected'}
                    </span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={handleAddIdentityItem} className="flex flex-col sm:flex-row gap-2 text-xs">
            <select
              value={newIdType}
              onChange={(e) => setNewIdType(e.target.value as IdentityMonitorItem['type'])}
              className="bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
            >
              <option value="email">Email Address</option>
              <option value="national_id">National / School ID</option>
              <option value="card">Bank Card / Wallet</option>
              <option value="social">Social Handle</option>
            </select>
            <input
              type="text"
              placeholder="Label (e.g., School Portal Account)"
              value={newIdLabel}
              onChange={(e) => setNewIdLabel(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
            <input
              type="text"
              placeholder="Masked ID, email, or last 4 digits"
              value={newIdValue}
              onChange={(e) => setNewIdValue(e.target.value)}
              className="flex-1 bg-slate-950 border border-slate-700 rounded-xl px-3 py-2 text-white outline-none focus:border-indigo-500"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Watchlist ID</span>
            </button>
          </form>
        </section>
      )}

      {/* 6. EMERGENCY DISPATCH & INCIDENT TICKET LOG */}
      <section className="bg-slate-900/75 border border-slate-800/80 rounded-2xl p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
            <PhoneCall className="w-4 h-4 text-indigo-400" />
            <span>Emergency Dispatch &amp; Response Tickets</span>
          </h4>
          <span className="text-xs font-mono text-slate-400 tabular-nums">
            {state.dispatches.length} total
          </span>
        </div>

        <div className="divide-y divide-slate-800/70">
          {state.dispatches.map((dsp: EmergencyDispatchRecord) => (
            <div key={dsp.id} className="py-3 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-indigo-300 tabular-nums">{dsp.ticketCode}</span>
                  <span className="font-bold text-white">{dsp.subLabel}</span>
                  <span className="text-slate-400">· {dsp.kidName}</span>
                  {dsp.etaMinutes && dsp.status !== 'resolved' && (
                    <span className="font-mono text-amber-300 tabular-nums">· ETA {dsp.etaMinutes} min</span>
                  )}
                </div>
                <p className="text-slate-300">{dsp.notes}</p>
                <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                  {dsp.address} ({dsp.lat.toFixed(4)}, {dsp.lng.toFixed(4)}) · {dsp.timestamp}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {dsp.status === 'resolved' ? (
                  <span className="text-emerald-400 font-semibold">Resolved</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => onResolveDispatch(dsp.id)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/40 text-emerald-300 font-semibold cursor-pointer"
                  >
                    Mark Safe / Resolve
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
};
