import React, { useState, useEffect } from 'react';
import {
  AlertOctagon,
  Ambulance,
  Car,
  CloudLightning,
  Lock,
  MapPin,
  ShieldAlert,
  Volume2,
  X,
  CheckCircle2,
  ArrowRight,
} from 'lucide-react';
import { EmergencyDispatchType, KidProfile } from '../types';

interface PanicButtonModalProps {
  isOpen: boolean;
  onClose: () => void;
  kids: KidProfile[];
  selectedKidId: string;
  onTriggerPanic: (input: {
    kidId: string;
    type: EmergencyDispatchType;
    subLabel: string;
    notes: string;
    soundAlarm: boolean;
  }) => Promise<void>;
  onOpenFullEmergencySuite: () => void;
}

const PANIC_OPTIONS: {
  type: EmergencyDispatchType;
  label: string;
  sub: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  {
    type: 'panic',
    label: 'Immediate Panic SOS',
    sub: 'Alert all guardians, pinpoint live GPS & lock emergency feed',
    icon: AlertOctagon,
  },
  {
    type: 'medical',
    label: 'Medical Assistance (EMS)',
    sub: 'Transmit Medical ID, blood type & GPS to ambulance dispatch',
    icon: Ambulance,
  },
  {
    type: 'crash',
    label: 'Crash / 24/7 Roadside Help',
    sub: 'Dispatch impact response, tow truck & roadside support',
    icon: Car,
  },
  {
    type: 'disaster',
    label: 'Disaster Response Check',
    sub: 'Send evacuation beacon & safe-zone shelter routing',
    icon: CloudLightning,
  },
  {
    type: 'stolen_lock',
    label: 'Stolen Phone Lockdown',
    sub: 'Lock device immediately, trigger siren & protect SIM/data',
    icon: Lock,
  },
];

export const PanicButtonModal: React.FC<PanicButtonModalProps> = ({
  isOpen,
  onClose,
  kids,
  selectedKidId,
  onTriggerPanic,
  onOpenFullEmergencySuite,
}) => {
  const [targetKidId, setTargetKidId] = useState(selectedKidId || kids[0]?.id || 'leo');
  const [selectedType, setSelectedType] = useState<EmergencyDispatchType>('panic');
  const [customNote, setCustomNote] = useState('');
  const [soundAlarm, setSoundAlarm] = useState(true);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [isSending, setIsSending] = useState(false);
  const [sentDone, setSentDone] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTargetKidId(selectedKidId || kids[0]?.id || 'leo');
      setSentDone(false);
      setCountdown(null);
      setIsSending(false);
    }
  }, [isOpen, selectedKidId, kids]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      void executeDispatch();
      return;
    }
    const t = setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  if (!isOpen) return null;

  const targetKid = kids.find((k) => k.id === targetKidId) || kids[0];
  const activeOption = PANIC_OPTIONS.find((o) => o.type === selectedType) || PANIC_OPTIONS[0];

  const executeDispatch = async () => {
    if (!targetKid) return;
    setIsSending(true);
    try {
      await onTriggerPanic({
        kidId: targetKid.id,
        type: selectedType,
        subLabel: activeOption.label,
        notes:
          customNote.trim() ||
          `${activeOption.label} triggered via Dedicated Panic Button for ${targetKid.name}.`,
        soundAlarm,
      });
      setSentDone(true);
      setCustomNote('');
    } finally {
      setIsSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] bg-slate-950/85 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="relative w-full max-w-lg bg-slate-900 border border-rose-500/45 rounded-2xl overflow-hidden shadow-2xl my-auto">
        <div className="px-6 py-4 bg-rose-950/50 border-b border-rose-500/30 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-rose-600 text-white flex items-center justify-center shrink-0">
              <AlertOctagon className="w-5 h-5" />
            </div>
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-wider text-rose-300 block">
                Dedicated Panic Button
              </span>
              <h2 className="font-display text-lg font-bold text-white leading-tight">
                Instant Family Emergency Dispatch
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="absolute right-3 top-3 p-2 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 cursor-pointer"
            aria-label="Close Panic Modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-4">
          {sentDone ? (
            <div className="bg-emerald-950/35 border border-emerald-500/40 rounded-2xl p-5 text-center space-y-3">
              <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
              <div className="space-y-1">
                <h3 className="font-display text-base font-bold text-white">
                  {activeOption.label} Dispatched!
                </h3>
                <p className="text-xs text-slate-300">
                  Live coordinates ({targetKid?.currentLocation.lat.toFixed(4)},{' '}
                  {targetKid?.currentLocation.lng.toFixed(4)}) and device alert packet sent for{' '}
                  <strong>{targetKid?.name}</strong>.
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullEmergencySuite();
                  }}
                  className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <span>Open Emergency Suite</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Select Child / Device */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                  Target Device &amp; Live GPS Pin
                </span>
                <div className="flex flex-wrap gap-2">
                  {kids.map((k) => {
                    const active = k.id === targetKidId;
                    return (
                      <button
                        key={k.id}
                        type="button"
                        onClick={() => setTargetKidId(k.id)}
                        className={`px-3 py-1.5 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer ${
                          active
                            ? 'bg-rose-600/25 border-rose-500 text-white'
                            : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <span>{k.name}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {k.deviceModel}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {targetKid && (
                  <p className="text-[11px] text-slate-400 flex items-center gap-1.5 pt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    <span className="truncate">{targetKid.currentLocation.address}</span>
                    <span className="font-mono text-slate-500 shrink-0 tabular-nums">
                      ({targetKid.currentLocation.lat.toFixed(4)}, {targetKid.currentLocation.lng.toFixed(4)})
                    </span>
                  </p>
                )}
              </div>

              {/* Select Dispatch Type */}
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block">
                  Select Emergency Action
                </span>
                <div className="grid grid-cols-1 gap-2">
                  {PANIC_OPTIONS.map((opt) => {
                    const Icon = opt.icon;
                    const active = selectedType === opt.type;
                    return (
                      <button
                        key={opt.type}
                        type="button"
                        onClick={() => setSelectedType(opt.type)}
                        className={`p-3 rounded-xl border text-left flex items-start gap-3 cursor-pointer transition ${
                          active
                            ? 'bg-rose-600/20 border-rose-500 text-white'
                            : 'bg-slate-950/75 border-slate-800 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <Icon
                          className={`w-4 h-4 shrink-0 mt-0.5 ${
                            active ? 'text-rose-400' : 'text-slate-400'
                          }`}
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white">{opt.label}</div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{opt.sub}</div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Optional Emergency Note & Audible Siren Toggle */}
              <div className="space-y-2">
                <input
                  type="text"
                  value={customNote}
                  onChange={(e) => setCustomNote(e.target.value)}
                  placeholder="Optional details for responders (e.g., allergic reaction, flat tire, stolen at mall)"
                  className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2 text-xs text-white outline-none focus:border-rose-500"
                />

                <button
                  type="button"
                  onClick={() => setSoundAlarm((s) => !s)}
                  className={`w-full px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between cursor-pointer ${
                    soundAlarm
                      ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <span className="flex items-center gap-2">
                    <Volume2 className="w-3.5 h-3.5" />
                    <span>Sound Audible Alert Tone &amp; Device Alarm</span>
                  </span>
                  <span className="font-mono text-[10px] uppercase">{soundAlarm ? 'ON' : 'OFF'}</span>
                </button>
              </div>

              {/* Action Buttons */}
              {countdown !== null ? (
                <div className="bg-rose-950/60 border border-rose-500/50 rounded-2xl p-4 text-center space-y-3">
                  <div className="font-mono text-2xl font-bold text-rose-300 tabular-nums">
                    Sending in {countdown}s...
                  </div>
                  <div className="flex items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCountdown(null)}
                      className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCountdown(null);
                        void executeDispatch();
                      }}
                      className="btn-3d-shimmer px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold cursor-pointer"
                    >
                      Send Immediately
                    </button>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={isSending}
                    onClick={() => void executeDispatch()}
                    className="btn-3d-shimmer flex-1 py-3 px-4 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" />
                    <span>{isSending ? 'Dispatching...' : `TRIGGER ${activeOption.label.toUpperCase()}`}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setCountdown(5)}
                    className="px-3.5 py-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer"
                    title="Start 5-second hands-free panic countdown"
                  >
                    5s Countdown
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-[11px]">
                <span className="text-slate-400">Need Medical ID, Crash Test or Stolen Wipe?</span>
                <button
                  type="button"
                  data-flat="true"
                  onClick={() => {
                    onClose();
                    onOpenFullEmergencySuite();
                  }}
                  className="text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
                >
                  Open Full Protection Suite →
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
