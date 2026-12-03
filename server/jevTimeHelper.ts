import { ParsedTemporalResult, parseChineseDateTime } from '../src/shared/nlp/index.js';
import {
  DAY_MS,
  DEFAULT_TZ_OFFSET_MINUTES,
  formatIsoWithOffset,
  formatRelativeDueLabel,
  getWallClockParts,
  normalizeTzOffsetMinutes,
  wallClockToEpochMs
} from '../src/shared/time/index.js';

/**
 * Converts deterministic Chinese NLP time + Jev System One time answers (time_scope, time_slot, target_hour)
 * into concrete dueDate, dueDateIso, dueTimestamp, and durationMinutes.
 *
 * Priority rule:
 * 1. If user explicitly gave both date and time/range (e.g. "今天下午1-2点", "下周三下午3点半"),
 *    ALWAYS honor the deterministic exact date/time/range.
 * 2. If user gave an explicit date without clock time (e.g. "下周三去医院"),
 *    keep the deterministic date and use Jev's target_hour / time_slot (avoiding schedule conflicts).
 * 3. If neither date nor time is explicit (fuzzy intent), use Jev's time_scope + time_slot + target_hour.
 */
export function resolveJevDateTime(
  timeScope?: string,
  timeSlot?: string,
  targetHour?: string,
  rawText: string = '',
  referenceDate: Date = new Date(),
  deterministicParsed?: ParsedTemporalResult,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): {
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
} {
  const nowMs = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate.getTime()
    : Date.now();
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const nowParts = getWallClockParts(nowMs, tzOffset);

  const parsed = deterministicParsed || (rawText ? parseChineseDateTime(rawText, new Date(nowMs), tzOffset) : undefined);

  // Case 1: Explicit date AND explicit time/range -> deterministic engine is 100% authoritative
  if (parsed && parsed.hasDate && parsed.hasExplicitTime && parsed.dueTimestamp) {
    return {
      dueDate: parsed.dueDate,
      dueDateIso: parsed.dueDateIso,
      dueTimestamp: parsed.dueTimestamp,
      durationMinutes: parsed.durationMinutes
    };
  }

  // Case 2: Fuzzy long term planning
  if (!parsed?.hasDate && (!timeScope || timeScope === '随时待办')) {
    if (parsed?.dueDate === '长期规划') {
      return { dueDate: '长期规划' };
    }
    return {};
  }

  if (!parsed?.hasDate && timeScope === '长期规划') {
    return { dueDate: '长期规划' };
  }

  let targetMs = parsed?.hasDate && parsed.dueTimestamp
    ? parsed.dueTimestamp
    : nowMs;

  if (!parsed?.hasDate) {
    if (timeScope === '今天') {
      // keep today
    } else if (timeScope === '明天') {
      targetMs += DAY_MS;
    } else if (timeScope === '后天') {
      targetMs += 2 * DAY_MS;
    } else if (timeScope === '本周内') {
      const curDay = nowParts.isoWeekday;
      const distToFriday = 5 - curDay;
      targetMs += (distToFriday > 0 ? distToFriday : 1) * DAY_MS;
    } else if (timeScope === '下周') {
      const curDay = nowParts.weekday; // 0..6
      const daysUntilNextMon = ((8 - curDay) % 7) || 7;
      targetMs += daysUntilNextMon * DAY_MS;
    }
  }

  const targetParts = getWallClockParts(targetMs, tzOffset);

  // Resolve hour & minute (prefer deterministic explicit time if present, else Jev target_hour / time_slot)
  let h = targetParts.hour;
  let m = targetParts.minute;

  if (!parsed?.hasExplicitTime) {
    h = 18;
    m = 0;
    if (targetHour && targetHour.includes(':')) {
      const parts = targetHour.split(':');
      h = parseInt(parts[0], 10);
      m = parseInt(parts[1], 10);
    } else if (timeSlot === '上午') {
      h = 10;
    } else if (timeSlot === '中午') {
      h = 12;
    } else if (timeSlot === '下午') {
      h = 15;
    } else if (timeSlot === '晚上') {
      h = 20;
    }
  }

  const finalMs = wallClockToEpochMs(targetParts.year, targetParts.month, targetParts.day, h, m, 0, tzOffset);

  return {
    dueDate: formatRelativeDueLabel(finalMs, nowMs, tzOffset),
    dueDateIso: formatIsoWithOffset(finalMs, tzOffset),
    dueTimestamp: finalMs,
    durationMinutes: parsed?.durationMinutes
  };
}
