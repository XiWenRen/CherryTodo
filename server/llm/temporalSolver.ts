import {
  buildScheduleContextAndHourCriteria,
  ScheduledTaskSummary
} from '../jevScheduleHelper.js';
import { StructuredTemporalIntent } from './types.js';

export interface SolvedTemporalResult {
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
  freeWindowSummary?: string;
  urgencyScore: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function formatDayLabel(target: Date, now: Date): string {
  const targetDayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const nowDayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayDiff = Math.round((targetDayStart - nowDayStart) / (24 * 3600 * 1000));

  if (dayDiff === 0) return '今天';
  if (dayDiff === 1) return '明天';
  if (dayDiff === 2) return '后天';
  if (dayDiff === -1) return '昨天';
  if (dayDiff === -2) return '前天';
  if (target.getFullYear() === now.getFullYear()) {
    return `${pad2(target.getMonth() + 1)}-${pad2(target.getDate())}`;
  }
  return `${target.getFullYear()}-${pad2(target.getMonth() + 1)}-${pad2(target.getDate())}`;
}

function parseYmd(dateStr?: string, now?: Date): { y: number; m: number; d: number } | null {
  if (!dateStr) return null;
  const trimmed = dateStr.trim();
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(trimmed);
  if (match) {
    const y = parseInt(match[1], 10);
    const m = parseInt(match[2], 10);
    const d = parseInt(match[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) return { y, m, d };
    return null;
  }
  // Defensive fallback if an LLM outputs Chinese relative day tokens in `date`
  if (now) {
    let offsetDays: number | null = null;
    if (/^(今天|今日)$/.test(trimmed)) offsetDays = 0;
    else if (/^(明天|明日)$/.test(trimmed)) offsetDays = 1;
    else if (/^后天$/.test(trimmed)) offsetDays = 2;
    else if (/^大后天$/.test(trimmed)) offsetDays = 3;
    if (offsetDays !== null) {
      const target = new Date(now.getFullYear(), now.getMonth(), now.getDate() + offsetDays);
      return { y: target.getFullYear(), m: target.getMonth() + 1, d: target.getDate() };
    }
  }
  return null;
}

function parseHm(timeStr?: string): { h: number; min: number } | null {
  if (!timeStr) return null;
  const match = /^(\d{1,2}):(\d{2})$/.exec(timeStr.trim());
  if (!match) return null;
  const h = parseInt(match[1], 10);
  const min = parseInt(match[2], 10);
  if (h < 0 || h > 23 || min < 0 || min > 59) return null;
  return { h, min };
}

const EXPLICIT_CLOCK_TIME_REGEX = /(\d{1,2}[:：]\d{2}|\d{1,2}\s*点|[一二两三四五六七八九十]+点)/;

function isSameCalendarDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function pickEndOfDayTime(now: Date, isToday: boolean): { h: number; min: number; sec: number } {
  if (!isToday) {
    return { h: 18, min: 0, sec: 0 };
  }
  const nowMin = now.getHours() * 60 + now.getMinutes();
  if (nowMin < 17 * 60 + 30) {
    return { h: 18, min: 0, sec: 0 };
  }
  if (nowMin < 21 * 60 + 30) {
    return { h: 22, min: 0, sec: 0 };
  }
  return { h: 23, min: 59, sec: 59 };
}

function pickConflictFreeHour(
  preferredPeriod: StructuredTemporalIntent['preferredPeriod'],
  targetHourCriteria: Record<string, string>,
  referenceDate: Date,
  isToday: boolean
): { h: number; min: number; sec: number } {
  if (preferredPeriod === 'end_of_day') {
    return pickEndOfDayTime(referenceDate, isToday);
  }

  const periodRanges: Record<'morning' | 'noon' | 'afternoon' | 'evening' | 'any', number[]> = {
    morning: [9, 10, 11, 8],
    noon: [12, 13],
    afternoon: [14, 15, 16, 17],
    evening: [19, 20, 21, 18],
    any: [10, 14, 15, 16, 11, 9, 17, 19, 20, 21]
  };

  const periodKey: 'morning' | 'noon' | 'afternoon' | 'evening' | 'any' =
    preferredPeriod && preferredPeriod in periodRanges
      ? (preferredPeriod as 'morning' | 'noon' | 'afternoon' | 'evening' | 'any')
      : 'any';
  const candidates = periodRanges[periodKey];

  if (isToday) {
    const minAllowedMs = referenceDate.getTime() + 30 * 60_000;
    const isSlotStrictlyAfterThreshold = (hour: number, min = 0): boolean => {
      const slot = new Date(
        referenceDate.getFullYear(),
        referenceDate.getMonth(),
        referenceDate.getDate(),
        hour,
        min,
        0,
        0
      );
      return slot.getTime() > minAllowedMs;
    };

    // 1. Prefer an explicit free window matching the preferred period and strictly > now + 30min
    for (const hour of candidates) {
      if (!isSlotStrictlyAfterThreshold(hour, 0)) continue;
      const key = `${pad2(hour)}:00`;
      const desc = targetHourCriteria[key] || '';
      if (desc.includes('空闲') || desc.includes('强烈推荐')) {
        return { h: hour, min: 0, sec: 0 };
      }
    }

    // 2. Roll forward to any subsequent free window today strictly > now + 30min
    for (const [key, desc] of Object.entries(targetHourCriteria)) {
      if (key.includes(':') && (desc.includes('空闲') || desc.includes('强烈推荐'))) {
        const parsed = parseHm(key);
        if (parsed && isSlotStrictlyAfterThreshold(parsed.h, parsed.min)) {
          return { h: parsed.h, min: parsed.min, sec: 0 };
        }
      }
    }

    // 3. Fallback to 22:00 if still > now + 30min, otherwise 23:59
    if (isSlotStrictlyAfterThreshold(22, 0)) {
      return { h: 22, min: 0, sec: 0 };
    }
    return { h: 23, min: 59, sec: 59 };
  }

  // Future day: prefer a conflict-free slot on that day within preferredPeriod
  for (const hour of candidates) {
    const key = `${pad2(hour)}:00`;
    const desc = targetHourCriteria[key] || '';
    if (desc.includes('空闲') || desc.includes('强烈推荐')) {
      return { h: hour, min: 0, sec: 0 };
    }
  }
  for (const [key, desc] of Object.entries(targetHourCriteria)) {
    if (key.includes(':') && (desc.includes('空闲') || desc.includes('强烈推荐'))) {
      const parsed = parseHm(key);
      if (parsed) return { h: parsed.h, min: parsed.min, sec: 0 };
    }
  }

  // Canonical start hour fallback for future day
  if (preferredPeriod === 'morning') return { h: 9, min: 30, sec: 0 };
  if (preferredPeriod === 'noon') return { h: 12, min: 0, sec: 0 };
  if (preferredPeriod === 'afternoon') return { h: 14, min: 0, sec: 0 };
  if (preferredPeriod === 'evening') return { h: 19, min: 30, sec: 0 };
  return { h: 10, min: 0, sec: 0 };
}

function computeCalibratedUrgencyScore(
  urgencyLevel: number,
  category: string,
  dueTimestamp: number | undefined,
  referenceDate: Date
): number {
  const clampedLevel = Math.max(1, Math.min(5, Math.round(urgencyLevel || 3)));
  const baseByLevel: Record<number, number> = {
    1: 0.22,
    2: 0.42,
    3: 0.62,
    4: 0.82,
    5: 0.94
  };
  let score = baseByLevel[clampedLevel] ?? 0.62;

  if (category === '规划待办') {
    score = Math.min(score, 0.45);
  } else if (category === '即刻完成') {
    score = Math.max(score, 0.72);
  }

  if (typeof dueTimestamp === 'number' && !isNaN(dueTimestamp)) {
    const diffHours = (dueTimestamp - referenceDate.getTime()) / (1000 * 60 * 60);
    if (diffHours <= 2) {
      score = Math.max(score, 0.92);
    } else if (diffHours <= 8) {
      score = Math.max(score, 0.82);
    } else if (diffHours <= 24) {
      score = Math.max(score, 0.72);
    }
  }

  return Number(Math.max(0.15, Math.min(0.98, score)).toFixed(2));
}

/**
 * Deterministic Calendar & Conflict-Free Schedule Solver.
 * Converts structured LLM temporal intent into concrete timestamps and non-conflicting slots.
 */
export function solveTemporalAndSchedule(
  temporal: StructuredTemporalIntent | undefined,
  category: string,
  urgencyLevel: number,
  referenceDate: Date = new Date(),
  existingSchedule?: ScheduledTaskSummary[],
  rawText: string = ''
): SolvedTemporalResult {
  const now = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? new Date(referenceDate.getTime())
    : new Date();

  let intent: StructuredTemporalIntent = temporal ? { ...temporal } : { mode: 'none' };

  // 1. Fuzzy long-term planning
  if (intent.mode === 'fuzzy_long_term') {
    return {
      dueDate: '长期规划',
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, undefined, now)
    };
  }

  // 2. Relative offset in minutes (e.g. "半小时后", "2小时后")
  if (intent.mode === 'relative_offset' && typeof intent.offsetMinutes === 'number' && intent.offsetMinutes > 0) {
    const target = new Date(now.getTime() + intent.offsetMinutes * 60_000);
    const y = target.getFullYear();
    const m = pad2(target.getMonth() + 1);
    const d = pad2(target.getDate());
    const hh = pad2(target.getHours());
    const mm = pad2(target.getMinutes());
    const dueTimestamp = target.getTime();
    return {
      dueDate: `${formatDayLabel(target, now)} ${hh}:${mm}`,
      dueDateIso: `${y}-${m}-${d}T${hh}:${mm}:00`,
      dueTimestamp,
      durationMinutes: intent.estimatedMinutes,
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, dueTimestamp, now)
    };
  }

  // 3. Exact date + time (or time range)
  if (intent.mode === 'exact_datetime') {
    const ymd = parseYmd(intent.date, now) || {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate()
    };
    const hmStart = parseHm(intent.startTime);
    if (hmStart) {
      const startDate = new Date(ymd.y, ymd.m - 1, ymd.d, hmStart.h, hmStart.min, 0, 0);

      // Guardrail: prevent LLM from copying current clock time or hallucinating a past clock time today when user gave no explicit clock time
      const isHallucinatedTodayTime =
        isSameCalendarDay(startDate, now) &&
        (Math.abs(startDate.getTime() - now.getTime()) <= 5 * 60_000 || startDate.getTime() <= now.getTime());
      const hasExplicitClockInText = rawText ? EXPLICIT_CLOCK_TIME_REGEX.test(rawText) : false;

      if (isHallucinatedTodayTime && !hasExplicitClockInText) {
        intent = {
          ...intent,
          mode: 'exact_date_only',
          date: `${ymd.y}-${pad2(ymd.m)}-${pad2(ymd.d)}`,
          startTime: undefined,
          endTime: undefined,
          preferredPeriod: 'end_of_day'
        };
      } else {
        // If no explicit date was supplied and the time today has already passed, roll to tomorrow
        if (!intent.date && startDate.getTime() < now.getTime()) {
          startDate.setDate(startDate.getDate() + 1);
        }

        let durationMinutes = intent.estimatedMinutes;
        let timeLabel = `${pad2(startDate.getHours())}:${pad2(startDate.getMinutes())}`;

        const hmEnd = parseHm(intent.endTime);
        if (hmEnd) {
          const endDate = new Date(
            startDate.getFullYear(),
            startDate.getMonth(),
            startDate.getDate(),
            hmEnd.h,
            hmEnd.min,
            0,
            0
          );
          if (endDate.getTime() <= startDate.getTime()) {
            endDate.setDate(endDate.getDate() + 1);
          }
          durationMinutes = Math.max(15, Math.round((endDate.getTime() - startDate.getTime()) / 60_000));
          timeLabel = `${timeLabel}-${pad2(endDate.getHours())}:${pad2(endDate.getMinutes())}`;
        }

        const y = startDate.getFullYear();
        const m = pad2(startDate.getMonth() + 1);
        const d = pad2(startDate.getDate());
        const hh = pad2(startDate.getHours());
        const mm = pad2(startDate.getMinutes());
        const dueTimestamp = startDate.getTime();

        return {
          dueDate: `${formatDayLabel(startDate, now)} ${timeLabel}`,
          dueDateIso: `${y}-${m}-${d}T${hh}:${mm}:00`,
          dueTimestamp,
          durationMinutes,
          urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, dueTimestamp, now)
        };
      }
    }
  }

  // 4. Exact date without clock time, OR immediate task needing a sensible today deadline
  const shouldAutoScheduleToday = intent.mode === 'none' && category === '即刻完成';
  if (intent.mode === 'exact_date_only' || shouldAutoScheduleToday) {
    const ymd = parseYmd(intent.date, now) || {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate()
    };
    const targetDay = new Date(ymd.y, ymd.m - 1, ymd.d, 0, 0, 0, 0);
    const isToday = isSameCalendarDay(targetDay, now);

    // Immediate task with no explicit time uses sensible end-of-day deadline (18:00 / 22:00 / 23:59)
    const effectivePeriod: StructuredTemporalIntent['preferredPeriod'] = shouldAutoScheduleToday
      ? 'end_of_day'
      : intent.preferredPeriod;

    const scheduleRefDate = isToday
      ? now
      : new Date(ymd.y, ymd.m - 1, ymd.d, 8, 0, 0, 0);

    const { targetHourCriteria, freeWindowSummary } = buildScheduleContextAndHourCriteria(
      existingSchedule,
      '',
      scheduleRefDate
    );

    const chosen = pickConflictFreeHour(effectivePeriod, targetHourCriteria, now, isToday);
    targetDay.setHours(chosen.h, chosen.min, chosen.sec, 0);

    // Extra guarantee: if scheduled for today, ensure timestamp is strictly > now
    if (isToday && targetDay.getTime() <= now.getTime()) {
      targetDay.setHours(23, 59, 59, 0);
    }

    const y = targetDay.getFullYear();
    const m = pad2(targetDay.getMonth() + 1);
    const d = pad2(targetDay.getDate());
    const hh = pad2(targetDay.getHours());
    const mm = pad2(targetDay.getMinutes());
    const dueTimestamp = targetDay.getTime();

    return {
      dueDate: `${formatDayLabel(targetDay, now)} ${hh}:${mm}`,
      dueDateIso: `${y}-${m}-${d}T${hh}:${mm}:00`,
      dueTimestamp,
      durationMinutes: intent.estimatedMinutes,
      freeWindowSummary: isToday ? freeWindowSummary : undefined,
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, dueTimestamp, now)
    };
  }

  // 5. No specific schedule (近期完成 / 规划待办 without date)
  return {
    urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, undefined, now)
  };
}
