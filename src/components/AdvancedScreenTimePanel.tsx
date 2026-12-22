import React, { useMemo, useState } from 'react';
import {
  AppPermission,
  DowntimeSchedule,
  KidProfile,
} from '../types';
import {
  DAYS_OF_WEEK,
  DayAbbrev,
  SCREEN_TIME_PRESETS,
  ScreenTimePreset,
  evaluateChildDeviceAccess,
  formatMinutesLabel,
  getDayAbbrev,
  getDefaultWeeklyHistory,
  getEffectiveDailyLimit,
  getEffectiveUsedMinutes,
  getPreviousDayAbbrev,
  getWeekdayLimit,
  getWeekendLimit,
  timeToMinutes,
} from '../utils/screenTimeEngine';
import {
  Award,
  BookOpen,
  Calendar,
  Check,
  Clock,
  Lock,
  Moon,
  Pencil,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sliders,
  Sparkles,
  Timer,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';

export interface ScreenTimePolicyUpdates {
  weekdayLimitMinutes?: number;
  weekendLimitMinutes?: number;
  bonusMinutesToday?: number;
  exemptEducationalFromTotal?: boolean;
  windDownMinutesBeforeBed?: 0 | 10 | 15 | 30;
  activePresetId?: string;
  activeFocusMode?: {
    label: string;
    endsAtMs: number;
    allowEducationalOnly: boolean;
  } | null;
}

interface AdvancedScreenTimePanelProps {
  selectedKid: KidProfile;
  onUpdateCategoryLimit: (kidId: string, category: string, newLimitMinutes: number) => void;
  onUpdateScreenTimePolicy: (kidId: string, updates: ScreenTimePolicyUpdates) => void;
  onApplyPreset: (kidId: string, preset: ScreenTimePreset) => void;
  onUpsertSchedule: (kidId: string, schedule: DowntimeSchedule) => void;
  onDeleteSchedule: (kidId: string, scheduleId: string) => void;
  onToggleScheduleActive: (kidId: string, scheduleId: string) => void;
  onUpdateAppRule: (kidId: string, appId: string, updates: Partial<AppPermission>) => void;
  onOpenAiCoach: () => void;
}

interface TimelineSegment {
  id: string;
  name: string;
  type: DowntimeSchedule['type'];
  allowEducationalOnly: boolean;
  leftPct: number;
  widthPct: number;
  label: string;
}

export const AdvancedScreenTimePanel: React.FC<AdvancedScreenTimePanelProps> = ({
  selectedKid,
  onUpdateCategoryLimit,
  onUpdateScreenTimePolicy,
  onApplyPreset,
  onUpsertSchedule,
  onDeleteSchedule,
  onToggleScheduleActive,
  onUpdateAppRule,
  onOpenAiCoach,
}) => {
  const [timelineDay, setTimelineDay] = useState<DayAbbrev>(() => getDayAbbrev(new Date()));
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [isScheduleFormOpen, setIsScheduleFormOpen] = useState(false);

  // Schedule builder form state
  const [schName, setSchName] = useState('');
  const [schType, setSchType] = useState<DowntimeSchedule['type']>('homework');
  const [schStart, setSchStart] = useState('16:00');
  const [schEnd, setSchEnd] = useState('18:00');
  const [schDays, setSchDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  const [schAllowEdu, setSchAllowEdu] = useState(true);
  const [formError, setFormError] = useState<string | null>(null);

  const evalState = useMemo(() => evaluateChildDeviceAccess(selectedKid), [selectedKid]);
  const weekdayLimit = getWeekdayLimit(selectedKid);
  const weekendLimit = getWeekendLimit(selectedKid);
  const bonusMinutes = selectedKid.screenTime.bonusMinutesToday ?? 0;
  const exemptEdu = selectedKid.screenTime.exemptEducationalFromTotal ?? false;
  const windDownMins = selectedKid.screenTime.windDownMinutesBeforeBed ?? 15;
  const effectiveLimit = getEffectiveDailyLimit(selectedKid);
  const effectiveUsed = getEffectiveUsedMinutes(selectedKid);
  const weeklyHistory = getDefaultWeeklyHistory(selectedKid);
  const maxWeeklyBar = Math.max(effectiveLimit, weekendLimit, ...weeklyHistory, 120);

  const openNewScheduleForm = () => {
    setEditingScheduleId(null);
    setSchName('');
    setSchType('homework');
    setSchStart('16:00');
    setSchEnd('18:00');
    setSchDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
    setSchAllowEdu(true);
    setFormError(null);
    setIsScheduleFormOpen(true);
  };

  const openEditScheduleForm = (sch: DowntimeSchedule) => {
    setEditingScheduleId(sch.id);
    setSchName(sch.name);
    setSchType(sch.type);
    setSchStart(sch.startTime);
    setSchEnd(sch.endTime);
    setSchDays([...sch.days]);
    setSchAllowEdu(Boolean(sch.allowEducationalOnly));
    setFormError(null);
    setIsScheduleFormOpen(true);
  };

  const toggleFormDay = (day: string) => {
    setSchDays((prev) => (prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]));
  };

  const handleSaveSchedule = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = schName.trim();
    if (!trimmed) {
      setFormError('Enter a schedule name.');
      return;
    }
    if (schDays.length === 0) {
      setFormError('Select at least one day of the week.');
      return;
    }
    if (schStart === schEnd) {
      setFormError('Start and end time must be different.');
      return;
    }

    const existing = editingScheduleId
      ? selectedKid.schedules.find((s) => s.id === editingScheduleId)
      : undefined;

    const payload: DowntimeSchedule = {
      id: editingScheduleId || `sch-${Date.now()}`,
      name: trimmed,
      type: schType,
      startTime: schStart,
      endTime: schEnd,
      days: DAYS_OF_WEEK.filter((d) => schDays.includes(d)),
      isActive: existing ? existing.isActive : true,
      allowEducationalOnly: schAllowEdu,
    };

    onUpsertSchedule(selectedKid.id, payload);
    setIsScheduleFormOpen(false);
    setEditingScheduleId(null);
    setFormError(null);
  };

  const startFocusMode = (label: string, durationMinutes: number, allowEducationalOnly: boolean) => {
    onUpdateScreenTimePolicy(selectedKid.id, {
      activeFocusMode: {
        label,
        endsAtMs: Date.now() + durationMinutes * 60_000,
        allowEducationalOnly,
      },
    });
  };

  const adjustBonus = (delta: number) => {
    const next = Math.max(-120, Math.min(240, bonusMinutes + delta));
    onUpdateScreenTimePolicy(selectedKid.id, { bonusMinutesToday: next });
  };

  // Compute 24-hour visual timeline segments for the selected timelineDay
  const timelineSegments = useMemo<TimelineSegment[]>(() => {
    const segs: TimelineSegment[] = [];
    const prevDay = getPreviousDayAbbrev(timelineDay);

    for (const sch of selectedKid.schedules) {
      if (!sch.isActive) continue;
      const start = timeToMinutes(sch.startTime);
      const end = timeToMinutes(sch.endTime);

      if (start < end) {
        if (sch.days.includes(timelineDay)) {
          segs.push({
            id: `${sch.id}-day`,
            name: sch.name,
            type: sch.type,
            allowEducationalOnly: Boolean(sch.allowEducationalOnly),
            leftPct: (start / 1440) * 100,
            widthPct: ((end - start) / 1440) * 100,
            label: `${sch.name} (${sch.startTime}–${sch.endTime})`,
          });
        }
      } else if (start > end) {
        // Morning carry-over from previous day
        if (sch.days.includes(prevDay) && end > 0) {
          segs.push({
            id: `${sch.id}-am`,
            name: sch.name,
            type: sch.type,
            allowEducationalOnly: Boolean(sch.allowEducationalOnly),
            leftPct: 0,
            widthPct: (end / 1440) * 100,
            label: `${sch.name} (00:00–${sch.endTime})`,
          });
        }
        // Evening start on selected day
        if (sch.days.includes(timelineDay)) {
          segs.push({
            id: `${sch.id}-pm`,
            name: sch.name,
            type: sch.type,
            allowEducationalOnly: Boolean(sch.allowEducationalOnly),
            leftPct: (start / 1440) * 100,
            widthPct: ((1440 - start) / 1440) * 100,
            label: `${sch.name} (${sch.startTime}–24:00)`,
          });
        }
      }
    }
    return segs;
  }, [selectedKid.schedules, timelineDay]);

  const getScheduleBlockStyle = (type: DowntimeSchedule['type']) => {
    switch (type) {
      case 'bedtime':
        return 'bg-indigo-500/75 border-indigo-400/70';
      case 'school':
        return 'bg-amber-500/70 border-amber-400/70';
      case 'homework':
        return 'bg-emerald-500/70 border-emerald-400/70';
      default:
        return 'bg-rose-500/70 border-rose-400/70';
    }
  };

  const getScheduleBadgeColor = (type: DowntimeSchedule['type']) => {
    switch (type) {
      case 'bedtime':
        return 'text-indigo-300';
      case 'school':
        return 'text-amber-300';
      case 'homework':
        return 'text-emerald-300';
      default:
        return 'text-rose-300';
    }
  };

  const nowMinutesPct = ((new Date().getHours() * 60 + new Date().getMinutes()) / 1440) * 100;
  const isTodaySelected = timelineDay === getDayAbbrev(new Date());
  const usagePct = effectiveLimit > 0 ? Math.min(100, Math.round((effectiveUsed / effectiveLimit) * 100)) : 100;

  return (
    <div className="space-y-5">
      {/* 1. HEADER, RULE PRESETS & INSTANT FOCUS CONTROL */}
      <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h3 className="font-display font-bold text-base text-white">
                Screen Time Governance · {selectedKid.name}
              </h3>
              <span className="text-xs font-mono tabular-nums text-indigo-300">
                {formatMinutesLabel(effectiveUsed)} / {formatMinutesLabel(effectiveLimit)} today ({usagePct}%)
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">
              Weekday &amp; weekend daily budgets, live focus locks, custom 24-hour downtime windows, and per-app quotas
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onOpenAiCoach}
              className="bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              <span>Smart Screen Coach</span>
            </button>
          </div>
        </div>

        {/* Preset Rule Templates */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400 font-semibold">
            <span>Quick Rule Profiles</span>
            <span className="font-mono normal-case text-slate-500">
              {selectedKid.screenTime.activePresetId
                ? `Active: ${
                    SCREEN_TIME_PRESETS.find((p) => p.id === selectedKid.screenTime.activePresetId)?.name || 'Custom'
                  }`
                : 'Custom configuration'}
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
            {SCREEN_TIME_PRESETS.map((preset) => {
              const isSelected = selectedKid.screenTime.activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onApplyPreset(selectedKid.id, preset)}
                  className={`text-left p-3 rounded-xl border transition cursor-pointer ${
                    isSelected
                      ? 'bg-indigo-500/15 border-indigo-500/60 text-white'
                      : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700 hover:bg-slate-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-white truncate">{preset.name}</span>
                    {isSelected && <Check className="w-3.5 h-3.5 text-indigo-400 shrink-0" />}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 font-mono tabular-nums">{preset.subtitle}</p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Instant Focus / Wind-Down Override Bar */}
        <div className="pt-4 border-t border-slate-800/80 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Timer className="w-4 h-4 text-emerald-400 shrink-0" />
            <div>
              <span className="text-xs font-semibold text-white block">
                {evalState.activeFocusMode
                  ? `${evalState.activeFocusMode.label} Active · ${evalState.activeFocusMode.remainingMinutes}m left`
                  : 'Instant Focus & Wind-Down Lock'}
              </span>
              <span className="text-[11px] text-slate-400">
                {evalState.activeFocusMode
                  ? evalState.activeFocusMode.allowEducationalOnly
                    ? 'Educational and Always-Allowed apps stay open; leisure apps are locked.'
                    : 'All non-exempt apps are immediately paused on the child device.'
                  : 'Immediately lock games and entertainment on demand without editing schedules.'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {evalState.activeFocusMode ? (
              <button
                type="button"
                onClick={() => onUpdateScreenTimePolicy(selectedKid.id, { activeFocusMode: null })}
                className="px-3.5 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
              >
                <Unlock className="w-3.5 h-3.5" />
                <span>End Focus Lock</span>
              </button>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => startFocusMode('30m Homework Focus', 30, true)}
                  className="px-3 py-1.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>30m Study Lock</span>
                </button>
                <button
                  type="button"
                  onClick={() => startFocusMode('60m Homework Focus', 60, true)}
                  className="px-3 py-1.5 rounded-xl bg-indigo-500/15 hover:bg-indigo-500/25 border border-indigo-500/35 text-indigo-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>60m Edu Only</span>
                </button>
                <button
                  type="button"
                  onClick={() => startFocusMode('45m Screen Break', 45, false)}
                  className="px-3 py-1.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/35 text-amber-300 text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>45m Full Break</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* 2. WEEKDAY / WEEKEND BUDGETS, BONUS BANK & 7-DAY TREND */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-7 bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <Sliders className="w-4 h-4 text-indigo-400" />
                <span>Weekday &amp; Weekend Daily Budgets</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Today ({evalState.day}) uses the {evalState.isWeekend ? 'Weekend' : 'Weekday'} allowance
              </p>
            </div>
            <div className="text-right font-mono tabular-nums">
              <span className="text-xs text-slate-400 block">Effective Today</span>
              <span className="text-sm font-bold text-white">{formatMinutesLabel(effectiveLimit)}</span>
            </div>
          </div>

          {/* Weekday & Weekend Sliders */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Weekday Cap (Mon–Fri)</span>
                <span className="font-mono tabular-nums font-bold text-indigo-300">
                  {formatMinutesLabel(weekdayLimit)}
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={480}
                step={15}
                value={weekdayLimit}
                onChange={(e) =>
                  onUpdateScreenTimePolicy(selectedKid.id, {
                    weekdayLimitMinutes: Number(e.target.value),
                    activePresetId: undefined,
                  })
                }
                className="w-full accent-indigo-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                <span>30m</span>
                <span>2h</span>
                <span>4h</span>
                <span>8h</span>
              </div>
            </div>

            <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 space-y-2.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-slate-200">Weekend Cap (Sat–Sun)</span>
                <span className="font-mono tabular-nums font-bold text-emerald-300">
                  {formatMinutesLabel(weekendLimit)}
                </span>
              </div>
              <input
                type="range"
                min={30}
                max={480}
                step={15}
                value={weekendLimit}
                onChange={(e) =>
                  onUpdateScreenTimePolicy(selectedKid.id, {
                    weekendLimitMinutes: Number(e.target.value),
                    activePresetId: undefined,
                  })
                }
                className="w-full accent-emerald-500 cursor-pointer"
              />
              <div className="flex justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                <span>30m</span>
                <span>3h</span>
                <span>5h</span>
                <span>8h</span>
              </div>
            </div>
          </div>

          {/* Bonus / Deduction Time Bank */}
          <div className="bg-slate-950/60 p-4 rounded-xl border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-white">
                <Award className="w-4 h-4 text-amber-400" />
                <span>Today&apos;s Time Reward / Deduction Bank</span>
              </div>
              <p className="text-[11px] text-slate-400 mt-0.5 font-mono tabular-nums">
                Adjustment today:{' '}
                <strong
                  className={
                    bonusMinutes > 0
                      ? 'text-emerald-400'
                      : bonusMinutes < 0
                      ? 'text-rose-400'
                      : 'text-slate-300'
                  }
                >
                  {bonusMinutes > 0 ? `+${bonusMinutes}m` : `${bonusMinutes}m`}
                </strong>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => adjustBonus(-15)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/40 text-xs font-mono font-semibold text-rose-300 cursor-pointer transition"
              >
                -15m
              </button>
              <button
                type="button"
                onClick={() => adjustBonus(15)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-500/15 border border-slate-800 hover:border-emerald-500/40 text-xs font-mono font-semibold text-emerald-300 cursor-pointer transition"
              >
                +15m
              </button>
              <button
                type="button"
                onClick={() => adjustBonus(30)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-emerald-500/15 border border-slate-800 hover:border-emerald-500/40 text-xs font-mono font-semibold text-emerald-300 cursor-pointer transition"
              >
                +30m
              </button>
              {bonusMinutes !== 0 && (
                <button
                  type="button"
                  onClick={() => onUpdateScreenTimePolicy(selectedKid.id, { bonusMinutesToday: 0 })}
                  className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-400 hover:text-white flex items-center gap-1 cursor-pointer transition"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>

          {/* Governance Toggles */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              onClick={() =>
                onUpdateScreenTimePolicy(selectedKid.id, {
                  exemptEducationalFromTotal: !exemptEdu,
                })
              }
              className={`p-3.5 rounded-xl border text-left transition cursor-pointer flex items-center justify-between gap-3 ${
                exemptEdu
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-white'
                  : 'bg-slate-950/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
              }`}
            >
              <div>
                <span className="text-xs font-semibold block">Exempt Educational Apps</span>
                <span className="text-[11px] text-slate-400">
                  Learning apps don&apos;t burn daily leisure cap
                </span>
              </div>
              <span
                className={`text-[11px] font-mono font-bold shrink-0 ${
                  exemptEdu ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {exemptEdu ? 'ON' : 'OFF'}
              </span>
            </button>

            <div className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <Moon className="w-3.5 h-3.5 text-indigo-400" />
                  <span>Bedtime Wind-Down Alert</span>
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {([0, 10, 15, 30] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() =>
                      onUpdateScreenTimePolicy(selectedKid.id, { windDownMinutesBeforeBed: mins })
                    }
                    className={`py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer transition border ${
                      windDownMins === mins
                        ? 'bg-indigo-600 border-indigo-500 text-white'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {mins === 0 ? 'Off' : `${mins}m`}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* 7-Day Usage vs. Cap Strip */}
        <div className="xl:col-span-5 bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 flex flex-col justify-between space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h4 className="font-display font-bold text-sm text-white">7-Day Usage vs. Budget</h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Daily screen minutes compared against weekday/weekend limits
              </p>
            </div>
            <span className="text-xs font-mono tabular-nums text-slate-400">
              Avg {formatMinutesLabel(weeklyHistory.reduce((a, b) => a + b, 0) / 7)}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-2 items-end h-44 pt-4 border-b border-slate-800/80 pb-3">
            {DAYS_OF_WEEK.map((day, idx) => {
              const mins = weeklyHistory[idx] ?? 0;
              const target = day === 'Sat' || day === 'Sun' ? weekendLimit : weekdayLimit;
              const isOver = mins > target;
              const isToday = day === evalState.day;
              const heightPct = Math.max(8, Math.round((mins / maxWeeklyBar) * 100));
              const targetLinePct = Math.min(98, Math.round((target / maxWeeklyBar) * 100));

              return (
                <div key={day} className="flex flex-col items-center h-full justify-end gap-1.5 relative group">
                  <span className="text-[10px] font-mono tabular-nums text-slate-400">
                    {formatMinutesLabel(mins)}
                  </span>
                  <div className="w-full max-w-[34px] flex-1 bg-slate-950/70 rounded-lg relative flex items-end overflow-hidden border border-slate-800/70">
                    <div
                      className="absolute left-0 right-0 border-t border-dashed border-slate-400/50 z-10 pointer-events-none"
                      style={{ bottom: `${targetLinePct}%` }}
                      title={`Daily cap: ${formatMinutesLabel(target)}`}
                    />
                    <div
                      className={`w-full rounded-t-md transition-all ${
                        isOver
                          ? 'bg-rose-500/85'
                          : isToday
                          ? 'bg-indigo-500'
                          : 'bg-slate-600/80 group-hover:bg-indigo-400/80'
                      }`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span
                    className={`text-[11px] font-mono ${
                      isToday ? 'text-indigo-400 font-bold' : 'text-slate-400'
                    }`}
                  >
                    {day}
                  </span>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-indigo-500 inline-block" />
              Within budget
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-rose-500/85 inline-block" />
              Over daily cap
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-3 border-t border-dashed border-slate-400 inline-block" />
              Cap line
            </span>
          </div>
        </div>
      </div>

      {/* 3. INTERACTIVE 24-HOUR TIMELINE & CUSTOM DOWNTIME SCHEDULES */}
      <div className="bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
              <Calendar className="w-4 h-4 text-indigo-400" />
              <span>24-Hour Downtime &amp; Focus Schedule Builder</span>
            </h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Inspect active restriction windows by day, toggle educational-only exceptions, or create custom rules
            </p>
          </div>
          <button
            type="button"
            onClick={openNewScheduleForm}
            className="bg-indigo-600 hover:bg-indigo-500 text-white px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer shrink-0 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Custom Schedule</span>
          </button>
        </div>

        {/* Visual 24-Hour Timeline Strip */}
        <div className="bg-slate-950/70 p-4 rounded-xl border border-slate-800/80 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-200">
              Timeline Preview · {timelineDay}
            </span>
            <div className="flex flex-wrap gap-1">
              {DAYS_OF_WEEK.map((day) => (
                <button
                  key={day}
                  type="button"
                  onClick={() => setTimelineDay(day)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-mono font-semibold cursor-pointer transition ${
                    timelineDay === day
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-900 text-slate-400 hover:text-white border border-slate-800'
                  }`}
                >
                  {day}
                </button>
              ))}
            </div>
          </div>

          <div className="relative h-9 bg-slate-900 rounded-lg border border-slate-800 overflow-hidden">
            {/* Hour Grid Guides */}
            {[6, 12, 18].map((hr) => (
              <div
                key={hr}
                className="absolute top-0 bottom-0 border-l border-slate-800/90 pointer-events-none"
                style={{ left: `${(hr / 24) * 100}%` }}
              />
            ))}

            {/* Schedule Segments */}
            {timelineSegments.map((seg) => (
              <div
                key={seg.id}
                title={seg.label}
                className={`absolute top-1 bottom-1 rounded border px-1.5 flex items-center overflow-hidden ${getScheduleBlockStyle(
                  seg.type
                )}`}
                style={{
                  left: `${seg.leftPct}%`,
                  width: `${Math.max(2, seg.widthPct)}%`,
                }}
              >
                <span className="text-[10px] font-semibold text-white truncate">
                  {seg.name}
                  {seg.allowEducationalOnly ? ' · Edu OK' : ''}
                </span>
              </div>
            ))}

            {/* Current Time Marker */}
            {isTodaySelected && (
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-white z-20 pointer-events-none"
                style={{ left: `${nowMinutesPct}%` }}
                title="Current time"
              />
            )}
          </div>

          <div className="flex justify-between text-[10px] font-mono tabular-nums text-slate-500">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>
        </div>

        {/* Inline Schedule Create / Edit Builder */}
        {isScheduleFormOpen && (
          <form
            onSubmit={handleSaveSchedule}
            className="bg-slate-950/90 p-4 sm:p-5 rounded-xl border border-indigo-500/40 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h5 className="text-xs font-bold text-white uppercase tracking-wider">
                {editingScheduleId ? 'Edit Downtime Schedule' : 'Create Custom Downtime Schedule'}
              </h5>
              <button
                type="button"
                onClick={() => setIsScheduleFormOpen(false)}
                className="text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {formError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/30 px-3 py-2 rounded-lg">
                {formError}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Schedule Name
                </label>
                <input
                  type="text"
                  value={schName}
                  onChange={(e) => setSchName(e.target.value)}
                  placeholder="e.g. Afternoon Homework Lock"
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Rule Type
                </label>
                <select
                  value={schType}
                  onChange={(e) => setSchType(e.target.value as DowntimeSchedule['type'])}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs text-white outline-none focus:border-indigo-500 cursor-pointer"
                >
                  <option value="bedtime">Bedtime Downtime</option>
                  <option value="school">School Hours Lock</option>
                  <option value="homework">Homework Focus</option>
                  <option value="custom">Custom Window</option>
                </select>
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                  Start Time
                </label>
                <input
                  type="time"
                  value={schStart}
                  onChange={(e) => setSchStart(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-white outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                  End Time
                </label>
                <input
                  type="time"
                  value={schEnd}
                  onChange={(e) => setSchEnd(e.target.value)}
                  className="w-full bg-slate-900 border border-slate-700/80 rounded-lg px-3 py-2 text-xs font-mono text-white outline-none focus:border-indigo-500"
                />
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
              <div className="space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-400 block">Active Days</span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {DAYS_OF_WEEK.map((day) => {
                    const active = schDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleFormDay(day)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-mono font-semibold border cursor-pointer transition ${
                          active
                            ? 'bg-indigo-600 border-indigo-500 text-white'
                            : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                  <button
                    type="button"
                    onClick={() => setSchDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri'])}
                    className="px-2 py-1 text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    Weekdays
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchDays(['Sat', 'Sun'])}
                    className="px-2 py-1 text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    Weekends
                  </button>
                  <button
                    type="button"
                    onClick={() => setSchDays([...DAYS_OF_WEEK])}
                    className="px-2 py-1 text-[11px] text-slate-400 hover:text-white underline cursor-pointer"
                  >
                    Daily
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setSchAllowEdu((prev) => !prev)}
                className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 cursor-pointer transition shrink-0 ${
                  schAllowEdu
                    ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>
                  {schAllowEdu
                    ? 'Educational Apps Stay Open'
                    : 'Lock All Non-Exempt Apps'}
                </span>
              </button>
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsScheduleFormOpen(false)}
                className="px-3.5 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {editingScheduleId ? 'Save Changes' : 'Save Schedule'}
              </button>
            </div>
          </form>
        )}

        {/* Schedule Cards Grid */}
        <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-xl bg-slate-950/60 overflow-hidden">
          {selectedKid.schedules.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No downtime schedules configured yet. Click &ldquo;Add Custom Schedule&rdquo; to create bedtime, school, or homework windows.
            </div>
          ) : (
            selectedKid.schedules.map((sch) => (
              <div
                key={sch.id}
                className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center flex-wrap gap-2">
                    <h5 className="font-bold text-xs text-white">{sch.name}</h5>
                    <span className={`text-[11px] font-semibold capitalize ${getScheduleBadgeColor(sch.type)}`}>
                      · {sch.type}
                    </span>
                    <span className="text-[11px] text-slate-400">
                      · {sch.allowEducationalOnly ? 'Educational Apps Allowed' : 'Full Restriction'}
                    </span>
                  </div>
                  <div className="flex items-center flex-wrap gap-3 text-xs">
                    <span className="text-indigo-300 font-mono tabular-nums font-semibold flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-indigo-400" />
                      {sch.startTime} – {sch.endTime}
                    </span>
                    <div className="flex items-center gap-1">
                      {DAYS_OF_WEEK.map((d) => {
                        const included = sch.days.includes(d);
                        return (
                          <span
                            key={d}
                            className={`text-[10px] font-mono w-5 h-5 rounded flex items-center justify-center ${
                              included
                                ? 'bg-indigo-500/20 text-indigo-300 font-bold'
                                : 'text-slate-600'
                            }`}
                          >
                            {d[0]}
                          </span>
                        );
                      })}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => onToggleScheduleActive(selectedKid.id, sch.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition ${
                      sch.isActive
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    {sch.isActive ? 'Active' : 'Paused'}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditScheduleForm(sch)}
                    className="p-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white cursor-pointer transition"
                    title="Edit schedule"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onDeleteSchedule(selectedKid.id, sch.id)}
                    className="p-2 rounded-lg bg-slate-900 hover:bg-rose-500/15 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 cursor-pointer transition"
                    title="Delete schedule"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* 4. CATEGORY ALLOWANCES & PER-APP GRANULAR QUOTAS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-4">
          <div>
            <h4 className="font-display font-bold text-sm text-white">Category Allowances</h4>
            <p className="text-xs text-slate-400 mt-0.5">
              Adjust daily minute caps by app category
            </p>
          </div>

          <div className="space-y-3">
            {selectedKid.screenTime.categories.map((cat, idx) => (
              <div key={idx} className="bg-slate-950/60 p-3.5 rounded-xl border border-slate-800/80 space-y-2">
                <div className="flex justify-between items-center text-xs">
                  <span className="font-semibold text-white flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: cat.color }} />
                    <span>{cat.category}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-300">
                    <strong className="text-white">{cat.usedMinutes}m</strong> / {cat.limitMinutes}m
                  </span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={300}
                  step={15}
                  value={cat.limitMinutes}
                  onChange={(e) => onUpdateCategoryLimit(selectedKid.id, cat.category, Number(e.target.value))}
                  className="w-full accent-indigo-500 cursor-pointer"
                />
              </div>
            ))}
          </div>
        </div>

        {/* Per-App Granular Quotas & Always-Allow Exceptions */}
        <div className="xl:col-span-7 bg-slate-900/75 p-5 sm:p-6 rounded-2xl border border-slate-800/80 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h4 className="font-display font-bold text-sm text-white flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>Per-App Quotas &amp; Always-Allow Rules</span>
              </h4>
              <p className="text-xs text-slate-400 mt-0.5">
                Set per-app daily minute caps and mark trusted learning tools as downtime-exempt
              </p>
            </div>
          </div>

          <div className="divide-y divide-slate-800/80 border border-slate-800/80 rounded-xl bg-slate-950/60 overflow-hidden">
            {selectedKid.installedApps.map((app) => {
              const quota = app.dailyLimitMinutes ?? 0;
              const pct = quota > 0 ? Math.min(100, Math.round((app.usedMinutesToday / quota) * 100)) : 0;

              return (
                <div
                  key={app.id}
                  className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs font-bold text-white truncate">{app.name}</span>
                        <span className="text-[11px] text-slate-400 capitalize">· {app.category}</span>
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-slate-300 shrink-0">
                        {app.usedMinutesToday}m used{quota > 0 ? ` / ${quota}m cap` : ' · No app cap'}
                      </span>
                    </div>

                    {quota > 0 && (
                      <div className="w-full h-1.5 bg-slate-900 rounded-full overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            pct >= 100 ? 'bg-rose-500' : pct >= 80 ? 'bg-amber-500' : 'bg-indigo-500'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    {/* Per-App Quota Selector */}
                    <select
                      aria-label={`${app.name} daily quota`}
                      value={quota}
                      onChange={(e) => {
                        const nextQuota = Number(e.target.value);
                        onUpdateAppRule(selectedKid.id, app.id, {
                          dailyLimitMinutes: nextQuota === 0 ? undefined : nextQuota,
                          status:
                            nextQuota > 0 && app.status === 'allowed'
                              ? 'time_limited'
                              : app.status,
                        });
                      }}
                      className="bg-slate-900 border border-slate-700/80 text-xs font-mono text-white px-2.5 py-1.5 rounded-lg outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      <option value={0}>No App Cap</option>
                      <option value={15}>15m / day</option>
                      <option value={30}>30m / day</option>
                      <option value={45}>45m / day</option>
                      <option value={60}>60m / day</option>
                      <option value={90}>90m / day</option>
                      <option value={120}>2h / day</option>
                      <option value={180}>3h / day</option>
                    </select>

                    {/* Status Selector */}
                    <select
                      aria-label={`${app.name} access status`}
                      value={app.status}
                      onChange={(e) =>
                        onUpdateAppRule(selectedKid.id, app.id, {
                          status: e.target.value as AppPermission['status'],
                        })
                      }
                      className="bg-slate-900 border border-slate-700/80 text-xs text-white px-2.5 py-1.5 rounded-lg outline-none focus:border-indigo-500 cursor-pointer"
                    >
                      <option value="allowed">Allowed</option>
                      <option value="time_limited">Time Limited</option>
                      <option value="blocked">Blocked</option>
                    </select>

                    {/* Always Allow Exemption Toggle */}
                    <button
                      type="button"
                      disabled={app.status === 'blocked'}
                      onClick={() =>
                        onUpdateAppRule(selectedKid.id, app.id, {
                          alwaysAllow: !app.alwaysAllow,
                        })
                      }
                      className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition disabled:opacity-40 disabled:cursor-not-allowed ${
                        app.alwaysAllow
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                      title="Keep app accessible during Downtime and Focus locks"
                    >
                      {app.alwaysAllow ? 'Always Allow' : 'Exempt?'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
