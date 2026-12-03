import {
  buildScheduleContextAndHourCriteria,
  ScheduledTaskSummary
} from '../jevScheduleHelper.js';
import {
  DAY_MS,
  DEFAULT_TZ_OFFSET_MINUTES,
  formatIsoWithOffset,
  formatRelativeDueLabel,
  getWallClockParts,
  normalizeTzOffsetMinutes,
  pad2,
  wallClockToEpochMs
} from '../../src/shared/time/index.js';
import { StructuredTemporalIntent } from './types.js';

export interface SolvedTemporalResult {
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
  freeWindowSummary?: string;
  urgencyScore: number;
}

function parseYmd(
  dateStr: string | undefined,
  nowMs: number,
  tzOffset: number
): { y: number; m: number; d: number } | null {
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
  let offsetDays: number | null = null;
  if (/^(今天|今日)$/.test(trimmed)) offsetDays = 0;
  else if (/^(明天|明日)$/.test(trimmed)) offsetDays = 1;
  else if (/^后天$/.test(trimmed)) offsetDays = 2;
  else if (/^大后天$/.test(trimmed)) offsetDays = 3;
  if (offsetDays !== null) {
    const nowParts = getWallClockParts(nowMs, tzOffset);
    const targetMs = wallClockToEpochMs(nowParts.year, nowParts.month, nowParts.day, 0, 0, 0, tzOffset) + offsetDays * DAY_MS;
    const tp = getWallClockParts(targetMs, tzOffset);
    return { y: tp.year, m: tp.month, d: tp.day };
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

function pickEndOfDayTime(nowMs: number, tzOffset: number, isToday: boolean): { h: number; min: number; sec: number } {
  if (!isToday) {
    return { h: 18, min: 0, sec: 0 };
  }
  const nowParts = getWallClockParts(nowMs, tzOffset);
  const nowMin = nowParts.hour * 60 + nowParts.minute;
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
  nowMs: number,
  tzOffset: number,
  isToday: boolean
): { h: number; min: number; sec: number } {
  if (preferredPeriod === 'end_of_day') {
    return pickEndOfDayTime(nowMs, tzOffset, isToday);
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
    const nowParts = getWallClockParts(nowMs, tzOffset);
    const minAllowedMs = nowMs + 30 * 60_000;
    const isSlotStrictlyAfterThreshold = (hour: number, min = 0): boolean => {
      const slotMs = wallClockToEpochMs(nowParts.year, nowParts.month, nowParts.day, hour, min, 0, tzOffset);
      return slotMs > minAllowedMs;
    };

    for (const hour of candidates) {
      if (!isSlotStrictlyAfterThreshold(hour, 0)) continue;
      const key = `${pad2(hour)}:00`;
      const desc = targetHourCriteria[key] || '';
      if (desc.includes('空闲') || desc.includes('强烈推荐')) {
        return { h: hour, min: 0, sec: 0 };
      }
    }

    for (const [key, desc] of Object.entries(targetHourCriteria)) {
      if (key.includes(':') && (desc.includes('空闲') || desc.includes('强烈推荐'))) {
        const parsed = parseHm(key);
        if (parsed && isSlotStrictlyAfterThreshold(parsed.h, parsed.min)) {
          return { h: parsed.h, min: parsed.min, sec: 0 };
        }
      }
    }

    if (isSlotStrictlyAfterThreshold(22, 0)) {
      return { h: 22, min: 0, sec: 0 };
    }
    return { h: 23, min: 59, sec: 59 };
  }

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
  nowMs: number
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
    const diffHours = (dueTimestamp - nowMs) / (1000 * 60 * 60);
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
 * Converts structured LLM temporal intent into concrete timestamps and non-conflicting slots
 * using the client's timezone offset (`tzOffsetMinutes`).
 */
export function solveTemporalAndSchedule(
  temporal: StructuredTemporalIntent | undefined,
  category: string,
  urgencyLevel: number,
  referenceDate: Date = new Date(),
  existingSchedule?: ScheduledTaskSummary[],
  rawText: string = '',
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): SolvedTemporalResult {
  const nowMs = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate.getTime()
    : Date.now();
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const nowParts = getWallClockParts(nowMs, tzOffset);

  let intent: StructuredTemporalIntent = temporal ? { ...temporal } : { mode: 'none' };

  // 1. Fuzzy long-term planning
  if (intent.mode === 'fuzzy_long_term') {
    return {
      dueDate: '长期规划',
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, undefined, nowMs)
    };
  }

  // 2. Relative offset in minutes (e.g. "半小时后", "2小时后")
  if (intent.mode === 'relative_offset' && typeof intent.offsetMinutes === 'number' && intent.offsetMinutes > 0) {
    const dueTimestamp = nowMs + intent.offsetMinutes * 60_000;
    return {
      dueDate: formatRelativeDueLabel(dueTimestamp, nowMs, tzOffset),
      dueDateIso: formatIsoWithOffset(dueTimestamp, tzOffset),
      dueTimestamp,
      durationMinutes: intent.estimatedMinutes,
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, dueTimestamp, nowMs)
    };
  }

  // 3. Exact date + time (or time range)
  if (intent.mode === 'exact_datetime') {
    const ymd = parseYmd(intent.date, nowMs, tzOffset) || {
      y: nowParts.year,
      m: nowParts.month,
      d: nowParts.day
    };
    const hmStart = parseHm(intent.startTime);
    if (hmStart) {
      let startTimestamp = wallClockToEpochMs(ymd.y, ymd.m, ymd.d, hmStart.h, hmStart.min, 0, tzOffset);

      // Guardrail: prevent LLM from copying current clock time or hallucinating a past clock time today when user gave no explicit clock time
      const isSameDay = ymd.y === nowParts.year && ymd.m === nowParts.month && ymd.d === nowParts.day;
      const isHallucinatedTodayTime =
        isSameDay &&
        (Math.abs(startTimestamp - nowMs) <= 5 * 60_000 || startTimestamp <= nowMs);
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
        if (!intent.date && startTimestamp < nowMs) {
          startTimestamp += DAY_MS;
        }

        let durationMinutes = intent.estimatedMinutes;
        let endTimestamp: number | undefined;

        const hmEnd = parseHm(intent.endTime);
        if (hmEnd) {
          const sp = getWallClockParts(startTimestamp, tzOffset);
          let endMs = wallClockToEpochMs(sp.year, sp.month, sp.day, hmEnd.h, hmEnd.min, 0, tzOffset);
          if (endMs <= startTimestamp) {
            endMs += DAY_MS;
          }
          endTimestamp = endMs;
          durationMinutes = Math.max(15, Math.round((endTimestamp - startTimestamp) / 60_000));
        }

        return {
          dueDate: formatRelativeDueLabel(startTimestamp, nowMs, tzOffset, endTimestamp),
          dueDateIso: formatIsoWithOffset(startTimestamp, tzOffset),
          dueTimestamp: startTimestamp,
          durationMinutes,
          urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, startTimestamp, nowMs)
        };
      }
    }
  }

  // 4. Exact date without clock time, OR immediate task needing a sensible today deadline
  const shouldAutoScheduleToday = intent.mode === 'none' && category === '即刻完成';
  if (intent.mode === 'exact_date_only' || shouldAutoScheduleToday) {
    const ymd = parseYmd(intent.date, nowMs, tzOffset) || {
      y: nowParts.year,
      m: nowParts.month,
      d: nowParts.day
    };
    const isToday = ymd.y === nowParts.year && ymd.m === nowParts.month && ymd.d === nowParts.day;

    const effectivePeriod: StructuredTemporalIntent['preferredPeriod'] = shouldAutoScheduleToday
      ? 'end_of_day'
      : intent.preferredPeriod;

    const scheduleRefMs = isToday
      ? nowMs
      : wallClockToEpochMs(ymd.y, ymd.m, ymd.d, 8, 0, 0, tzOffset);

    const { targetHourCriteria, freeWindowSummary } = buildScheduleContextAndHourCriteria(
      existingSchedule,
      '',
      new Date(scheduleRefMs),
      tzOffset
    );

    const chosen = pickConflictFreeHour(effectivePeriod, targetHourCriteria, nowMs, tzOffset, isToday);
    let dueTimestamp = wallClockToEpochMs(ymd.y, ymd.m, ymd.d, chosen.h, chosen.min, chosen.sec, tzOffset);

    if (isToday && dueTimestamp <= nowMs) {
      dueTimestamp = wallClockToEpochMs(ymd.y, ymd.m, ymd.d, 23, 59, 59, tzOffset);
    }

    return {
      dueDate: formatRelativeDueLabel(dueTimestamp, nowMs, tzOffset),
      dueDateIso: formatIsoWithOffset(dueTimestamp, tzOffset),
      dueTimestamp,
      durationMinutes: intent.estimatedMinutes,
      freeWindowSummary: isToday ? freeWindowSummary : undefined,
      urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, dueTimestamp, nowMs)
    };
  }

  // 5. No specific schedule (近期完成 / 规划待办 without date)
  return {
    urgencyScore: computeCalibratedUrgencyScore(urgencyLevel, category, undefined, nowMs)
  };
}
