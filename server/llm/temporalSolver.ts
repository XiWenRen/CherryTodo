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

function parseYmd(dateStr?: string): { y: number; m: number; d: number } | null {
  if (!dateStr) return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return { y, m, d };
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

function pickConflictFreeHour(
  preferredPeriod: StructuredTemporalIntent['preferredPeriod'],
  targetHourCriteria: Record<string, string>,
  referenceDate: Date,
  isToday: boolean
): { h: number; min: number } {
  const periodRanges: Record<NonNullable<StructuredTemporalIntent['preferredPeriod']>, number[]> = {
    morning: [9, 10, 11, 8],
    noon: [12, 13],
    afternoon: [14, 15, 16, 17],
    evening: [19, 20, 21, 18],
    any: [10, 14, 15, 16, 11, 9, 17, 19, 20, 21]
  };

  const candidates = periodRanges[preferredPeriod || 'any'] || periodRanges.any;

  if (isToday) {
    // 1. Prefer an explicit free window matching the preferred period
    for (const hour of candidates) {
      const key = `${pad2(hour)}:00`;
      const desc = targetHourCriteria[key] || '';
      if (desc.includes('空闲') || desc.includes('强烈推荐')) {
        return { h: hour, min: 0 };
      }
    }
    // 2. Fallback to any free window later today
    for (const [key, desc] of Object.entries(targetHourCriteria)) {
      if (key.includes(':') && (desc.includes('空闲') || desc.includes('强烈推荐'))) {
        const parsed = parseHm(key);
        if (parsed) return parsed;
      }
    }
    // 3. Fallback to next hour if today is packed
    const nextH = Math.min(22, referenceDate.getHours() + 1);
    return { h: nextH, min: 0 };
  }

  // Future day: use canonical start hour for the preferred period
  if (preferredPeriod === 'morning') return { h: 9, min: 30 };
  if (preferredPeriod === 'noon') return { h: 12, min: 0 };
  if (preferredPeriod === 'afternoon') return { h: 14, min: 0 };
  if (preferredPeriod === 'evening') return { h: 19, min: 30 };
  return { h: 10, min: 0 };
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
  existingSchedule?: ScheduledTaskSummary[]
): SolvedTemporalResult {
  const now = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? new Date(referenceDate.getTime())
    : new Date();

  const intent: StructuredTemporalIntent = temporal || { mode: 'none' };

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
    const ymd = parseYmd(intent.date) || {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate()
    };
    const hmStart = parseHm(intent.startTime);
    if (hmStart) {
      const startDate = new Date(ymd.y, ymd.m - 1, ymd.d, hmStart.h, hmStart.min, 0, 0);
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

  // 4. Exact date without clock time, OR immediate task needing conflict-free slot today
  const shouldAutoScheduleToday = intent.mode === 'none' && category === '即刻完成';
  if (intent.mode === 'exact_date_only' || shouldAutoScheduleToday) {
    const ymd = parseYmd(intent.date) || {
      y: now.getFullYear(),
      m: now.getMonth() + 1,
      d: now.getDate()
    };
    const targetDay = new Date(ymd.y, ymd.m - 1, ymd.d, 0, 0, 0, 0);
    const isToday =
      targetDay.getFullYear() === now.getFullYear() &&
      targetDay.getMonth() === now.getMonth() &&
      targetDay.getDate() === now.getDate();

    const { targetHourCriteria, freeWindowSummary } = buildScheduleContextAndHourCriteria(
      existingSchedule,
      '',
      now
    );

    const chosen = pickConflictFreeHour(intent.preferredPeriod, targetHourCriteria, now, isToday);
    targetDay.setHours(chosen.h, chosen.min, 0, 0);

    const y = targetDay.getFullYear();
    const m = pad2(targetDay.getMonth() + 1);
    const d = pad2(targetDay.getDate());
    const hh = pad2(chosen.h);
    const mm = pad2(chosen.min);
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
