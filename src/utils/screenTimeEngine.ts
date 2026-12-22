import { AppPermission, DowntimeSchedule, KidProfile } from '../types';

export const DAYS_OF_WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;
export type DayAbbrev = (typeof DAYS_OF_WEEK)[number];

export interface ScreenTimePreset {
  id: string;
  name: string;
  subtitle: string;
  weekdayLimitMinutes: number;
  weekendLimitMinutes: number;
  exemptEducationalFromTotal: boolean;
  windDownMinutesBeforeBed: 0 | 10 | 15 | 30;
  categoryLimits: Record<string, number>;
}

export const SCREEN_TIME_PRESETS: ScreenTimePreset[] = [
  {
    id: 'school_strict',
    name: 'School Night Strict',
    subtitle: '2h weekday · Edu exempt · 15m wind-down',
    weekdayLimitMinutes: 120,
    weekendLimitMinutes: 210,
    exemptEducationalFromTotal: true,
    windDownMinutesBeforeBed: 15,
    categoryLimits: {
      Educational: 180,
      Gaming: 30,
      'Video Streaming': 30,
      'Social & Chat': 15,
    },
  },
  {
    id: 'balanced_family',
    name: 'Balanced Family',
    subtitle: '3h weekday · 4h weekend · Smart mix',
    weekdayLimitMinutes: 180,
    weekendLimitMinutes: 240,
    exemptEducationalFromTotal: true,
    windDownMinutesBeforeBed: 15,
    categoryLimits: {
      Educational: 150,
      Gaming: 60,
      'Video Streaming': 60,
      'Social & Chat': 30,
    },
  },
  {
    id: 'weekend_flex',
    name: 'Weekend Flexible',
    subtitle: '3.5h weekday · 5h weekend · Extended play',
    weekdayLimitMinutes: 210,
    weekendLimitMinutes: 300,
    exemptEducationalFromTotal: true,
    windDownMinutesBeforeBed: 10,
    categoryLimits: {
      Educational: 150,
      Gaming: 120,
      'Video Streaming': 90,
      'Social & Chat': 45,
    },
  },
  {
    id: 'homework_focus',
    name: 'Exam & Homework Focus',
    subtitle: '90m weekday · Tight leisure caps',
    weekdayLimitMinutes: 90,
    weekendLimitMinutes: 165,
    exemptEducationalFromTotal: true,
    windDownMinutesBeforeBed: 30,
    categoryLimits: {
      Educational: 240,
      Gaming: 15,
      'Video Streaming': 30,
      'Social & Chat': 15,
    },
  },
];

export function timeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return Math.max(0, Math.min(1440, h * 60 + m));
}

export function formatMinutesLabel(minutes: number): string {
  const safe = Math.max(0, Math.round(minutes));
  const hrs = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hrs === 0) return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

export function getDayAbbrev(date: Date = new Date()): DayAbbrev {
  // JS getDay(): 0 = Sun, 1 = Mon ... 6 = Sat
  const map: DayAbbrev[] = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return map[date.getDay()] ?? 'Mon';
}

export function getPreviousDayAbbrev(day: DayAbbrev): DayAbbrev {
  const idx = DAYS_OF_WEEK.indexOf(day);
  return DAYS_OF_WEEK[(idx - 1 + 7) % 7];
}

export function isWeekendDay(day: DayAbbrev): boolean {
  return day === 'Sat' || day === 'Sun';
}

export function getWeekdayLimit(kid: KidProfile): number {
  return kid.screenTime.weekdayLimitMinutes ?? kid.screenTime.dailyLimitMinutes;
}

export function getWeekendLimit(kid: KidProfile): number {
  return kid.screenTime.weekendLimitMinutes ?? Math.min(480, kid.screenTime.dailyLimitMinutes + 60);
}

export function getEffectiveDailyLimit(kid: KidProfile, refDate: Date = new Date()): number {
  const day = getDayAbbrev(refDate);
  const baseLimit = isWeekendDay(day) ? getWeekendLimit(kid) : getWeekdayLimit(kid);
  const bonus = kid.screenTime.bonusMinutesToday ?? 0;
  return Math.max(0, baseLimit + bonus);
}

export function getEducationalUsedMinutes(kid: KidProfile): number {
  const eduCat = kid.screenTime.categories.find((c) =>
    c.category.toLowerCase().includes('education')
  );
  if (eduCat) return eduCat.usedMinutes;
  return kid.installedApps
    .filter((a) => a.category === 'education')
    .reduce((acc, a) => acc + a.usedMinutesToday, 0);
}

export function getEffectiveUsedMinutes(kid: KidProfile): number {
  const rawUsed = kid.screenTime.usedMinutes;
  if (!kid.screenTime.exemptEducationalFromTotal) return rawUsed;
  const eduUsed = getEducationalUsedMinutes(kid);
  return Math.max(0, rawUsed - eduUsed);
}

export function getDefaultWeeklyHistory(kid: KidProfile): number[] {
  if (kid.screenTime.dailyHistoryMinutes && kid.screenTime.dailyHistoryMinutes.length === 7) {
    return kid.screenTime.dailyHistoryMinutes;
  }
  const base = kid.screenTime.usedMinutes;
  return [
    Math.max(45, Math.round(base * 0.85)),
    Math.max(50, Math.round(base * 1.05)),
    Math.max(40, Math.round(base * 0.78)),
    Math.max(55, Math.round(base * 0.96)),
    base,
    Math.max(60, Math.round(base * 1.28)),
    Math.max(55, Math.round(base * 1.15)),
  ];
}

export function isScheduleActiveAt(
  schedule: DowntimeSchedule,
  day: DayAbbrev,
  minutesOfDay: number
): boolean {
  if (!schedule.isActive) return false;
  const start = timeToMinutes(schedule.startTime);
  const end = timeToMinutes(schedule.endTime);

  if (start === end) {
    return schedule.days.includes(day);
  }

  if (start < end) {
    return schedule.days.includes(day) && minutesOfDay >= start && minutesOfDay < end;
  }

  // Overnight window (e.g., 20:30 to 07:00)
  const inStartNight = schedule.days.includes(day) && minutesOfDay >= start;
  const prevDay = getPreviousDayAbbrev(day);
  const inNextMorning = schedule.days.includes(prevDay) && minutesOfDay < end;
  return inStartNight || inNextMorning;
}

export interface DeviceScreenTimeEvaluation {
  day: DayAbbrev;
  minutesOfDay: number;
  effectiveLimit: number;
  effectiveUsed: number;
  bonusMinutes: number;
  isWeekend: boolean;
  isTotalBudgetExceeded: boolean;
  activeFocusMode: {
    label: string;
    endsAtMs: number;
    allowEducationalOnly: boolean;
    remainingMinutes: number;
  } | null;
  activeSchedule: DowntimeSchedule | null;
  windDownMinutesRemaining: number | null;
  windDownScheduleName: string | null;
}

export function evaluateChildDeviceAccess(
  kid: KidProfile,
  refDate: Date = new Date()
): DeviceScreenTimeEvaluation {
  const day = getDayAbbrev(refDate);
  const minutesOfDay = refDate.getHours() * 60 + refDate.getMinutes();
  const effectiveLimit = getEffectiveDailyLimit(kid, refDate);
  const effectiveUsed = getEffectiveUsedMinutes(kid);
  const bonusMinutes = kid.screenTime.bonusMinutesToday ?? 0;

  const nowMs = Date.now();
  const rawFocus = kid.screenTime.activeFocusMode;
  const activeFocusMode =
    rawFocus && rawFocus.endsAtMs > nowMs
      ? {
          ...rawFocus,
          remainingMinutes: Math.max(1, Math.ceil((rawFocus.endsAtMs - nowMs) / 60000)),
        }
      : null;

  const activeSchedule =
    kid.schedules.find((sch) => isScheduleActiveAt(sch, day, minutesOfDay)) ?? null;

  // Check bedtime/downtime wind-down warning
  let windDownMinutesRemaining: number | null = null;
  let windDownScheduleName: string | null = null;
  const windDownThreshold = kid.screenTime.windDownMinutesBeforeBed ?? 15;
  if (!activeSchedule && windDownThreshold > 0) {
    for (const sch of kid.schedules) {
      if (!sch.isActive || !sch.days.includes(day)) continue;
      const startMin = timeToMinutes(sch.startTime);
      const diff = startMin - minutesOfDay;
      if (diff > 0 && diff <= windDownThreshold) {
        windDownMinutesRemaining = diff;
        windDownScheduleName = sch.name;
        break;
      }
    }
  }

  return {
    day,
    minutesOfDay,
    effectiveLimit,
    effectiveUsed,
    bonusMinutes,
    isWeekend: isWeekendDay(day),
    isTotalBudgetExceeded: effectiveUsed >= effectiveLimit,
    activeFocusMode,
    activeSchedule,
    windDownMinutesRemaining,
    windDownScheduleName,
  };
}

export interface AppLaunchCheck {
  allowed: boolean;
  reasonCode:
    | 'allowed'
    | 'blocked_by_parent'
    | 'app_quota_reached'
    | 'focus_mode'
    | 'downtime_schedule'
    | 'daily_budget_reached';
  title: string;
  message: string;
}

export function checkAppLaunchAllowed(
  kid: KidProfile,
  app: AppPermission,
  evalResult: DeviceScreenTimeEvaluation
): AppLaunchCheck {
  if (app.status === 'blocked') {
    return {
      allowed: false,
      reasonCode: 'blocked_by_parent',
      title: `${app.name} is Blocked`,
      message: 'This application is blocked by parent controls.',
    };
  }

  const isEducational = app.category === 'education';
  const isExempt = Boolean(app.alwaysAllow);

  if (app.dailyLimitMinutes && app.dailyLimitMinutes > 0 && app.usedMinutesToday >= app.dailyLimitMinutes) {
    return {
      allowed: false,
      reasonCode: 'app_quota_reached',
      title: 'App Daily Limit Reached',
      message: `All ${app.dailyLimitMinutes}m allowed today for ${app.name} have been used.`,
    };
  }

  if (evalResult.activeFocusMode && !isExempt) {
    if (!evalResult.activeFocusMode.allowEducationalOnly || !isEducational) {
      return {
        allowed: false,
        reasonCode: 'focus_mode',
        title: `${evalResult.activeFocusMode.label} Active`,
        message: evalResult.activeFocusMode.allowEducationalOnly
          ? `Only educational and always-allowed apps are accessible for the next ${evalResult.activeFocusMode.remainingMinutes}m.`
          : `All leisure apps are paused for the next ${evalResult.activeFocusMode.remainingMinutes}m.`,
      };
    }
  }

  if (evalResult.activeSchedule && !isExempt) {
    const allowEdu = evalResult.activeSchedule.allowEducationalOnly ?? false;
    if (!allowEdu || !isEducational) {
      return {
        allowed: false,
        reasonCode: 'downtime_schedule',
        title: `${evalResult.activeSchedule.name} Active`,
        message: `${app.name} is locked during ${evalResult.activeSchedule.startTime}–${evalResult.activeSchedule.endTime}.`,
      };
    }
  }

  if (
    evalResult.isTotalBudgetExceeded &&
    !isExempt &&
    !(kid.screenTime.exemptEducationalFromTotal && isEducational)
  ) {
    return {
      allowed: false,
      reasonCode: 'daily_budget_reached',
      title: 'Daily Screen Budget Reached',
      message: `${formatMinutesLabel(evalResult.effectiveUsed)} / ${formatMinutesLabel(evalResult.effectiveLimit)} daily limit reached.`,
    };
  }

  return {
    allowed: true,
    reasonCode: 'allowed',
    title: 'Approved Session',
    message: 'Safe child environment active.',
  };
}
