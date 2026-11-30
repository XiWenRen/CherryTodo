import { ParsedTemporalResult, parseChineseDateTime } from '../src/shared/nlp/index.js';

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
  deterministicParsed?: ParsedTemporalResult
): {
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
} {
  const now = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate
    : new Date();

  const parsed = deterministicParsed || (rawText ? parseChineseDateTime(rawText, now) : undefined);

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

  const target = parsed?.hasDate && parsed.dueTimestamp
    ? new Date(parsed.dueTimestamp)
    : new Date(now.getTime());

  if (!parsed?.hasDate) {
    if (timeScope === '今天') {
      // keep today
    } else if (timeScope === '明天') {
      target.setDate(target.getDate() + 1);
    } else if (timeScope === '后天') {
      target.setDate(target.getDate() + 2);
    } else if (timeScope === '本周内') {
      const curDay = target.getDay();
      const distToFriday = 5 - (curDay === 0 ? 7 : curDay);
      target.setDate(target.getDate() + (distToFriday > 0 ? distToFriday : 1));
    } else if (timeScope === '下周') {
      const curDay = target.getDay();
      const daysUntilNextMon = ((8 - curDay) % 7) || 7;
      target.setDate(target.getDate() + daysUntilNextMon);
    }
  }

  // Resolve hour & minute (prefer deterministic explicit time if present, else Jev target_hour / time_slot)
  let h = target.getHours();
  let m = target.getMinutes();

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

  target.setHours(h, m, 0, 0);

  const pad = (n: number) => n.toString().padStart(2, '0');
  const y = target.getFullYear();
  const month = pad(target.getMonth() + 1);
  const d = pad(target.getDate());
  const hh = pad(h);
  const mm = pad(m);

  const targetDayStart = new Date(target.getFullYear(), target.getMonth(), target.getDate()).getTime();
  const nowDayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const dayDiff = Math.round((targetDayStart - nowDayStart) / (24 * 3600 * 1000));

  let human = '';
  if (dayDiff === 0) human = `今天 ${hh}:${mm}`;
  else if (dayDiff === 1) human = `明天 ${hh}:${mm}`;
  else if (dayDiff === 2) human = `后天 ${hh}:${mm}`;
  else if (dayDiff === -1) human = `昨天 ${hh}:${mm}`;
  else if (dayDiff === -2) human = `前天 ${hh}:${mm}`;
  else human = `${month}-${d} ${hh}:${mm}`;

  return {
    dueDate: human,
    dueDateIso: `${y}-${month}-${d}T${hh}:${mm}:00`,
    dueTimestamp: target.getTime(),
    durationMinutes: parsed?.durationMinutes
  };
}
