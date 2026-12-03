import { RecurrenceFrequency, RecurrenceRule, RecurrenceSetPos, TaskCategory, TaskItem } from '../../types.js';
import {
  cleanTaskTitle,
  parseChineseDateTime,
  parseChineseOrArabicNum,
  TemporalSpan
} from '../nlp/index.js';
import {
  calendarDayDiff,
  DAY_MS,
  formatIsoWithOffset,
  formatRelativeDueLabel,
  formatYmd,
  getDaysInMonth,
  getLocalTzOffsetMinutes,
  getStartOfDayMs,
  getWallClockParts,
  normalizeTzOffsetMinutes,
  pad2,
  wallClockToEpochMs
} from '../time/index.js';

export interface ParsedRecurrenceResult {
  rule: RecurrenceRule;
  matchedSpans: TemporalSpan[];
  hasExplicitTime: boolean;
  cleanTitle: string;
}

const WEEKDAY_CHAR_MAP: Record<string, number> = {
  '一': 1, '1': 1,
  '二': 2, '2': 2,
  '三': 3, '3': 3,
  '四': 4, '4': 4,
  '五': 5, '5': 5,
  '六': 6, '6': 6,
  '日': 7, '天': 7, '7': 7
};

const WEEKDAY_ZH_SHORT = ['', '一', '二', '三', '四', '五', '六', '日'];

function parseWeekdaysList(raw: string): number[] {
  const days = new Set<number>();
  for (const ch of raw) {
    if (WEEKDAY_CHAR_MAP[ch] !== undefined) {
      days.add(WEEKDAY_CHAR_MAP[ch]);
    }
  }
  return Array.from(days).sort((a, b) => a - b);
}

function parseHmStr(timeOfDay?: string): { h: number; m: number } {
  if (timeOfDay) {
    const m = /^(\d{1,2}):(\d{2})$/.exec(timeOfDay.trim());
    if (m) {
      const h = Math.max(0, Math.min(23, parseInt(m[1], 10)));
      const min = Math.max(0, Math.min(59, parseInt(m[2], 10)));
      return { h, m: min };
    }
  }
  return { h: 9, m: 0 };
}

export function formatRecurrenceLabel(rule: RecurrenceRule): string {
  const parts: string[] = [];
  const interval = Math.max(1, Math.trunc(rule.interval || 1));

  switch (rule.frequency) {
    case 'daily':
      parts.push(interval === 1 ? '每天' : interval === 2 ? '隔天' : `每${interval}天`);
      break;
    case 'workdays':
      parts.push('每个工作日');
      break;
    case 'weekends':
      parts.push('每周末');
      break;
    case 'weekly': {
      const prefix = interval === 1 ? '每周' : `每${interval}周`;
      if (rule.byWeekdays && rule.byWeekdays.length > 0) {
        parts.push(`${prefix}${rule.byWeekdays.map(d => WEEKDAY_ZH_SHORT[d] || '').join('、')}`);
      } else {
        parts.push(prefix);
      }
      break;
    }
    case 'monthly': {
      const prefix = interval === 1 ? '每月' : interval === 3 ? '每季度' : `每${interval}个月`;
      if (rule.bySetPos) {
        const nthLabel = rule.bySetPos.nth === -1 ? '最后一个' : `第${rule.bySetPos.nth}个`;
        parts.push(`${prefix}${nthLabel}周${WEEKDAY_ZH_SHORT[rule.bySetPos.weekday] || ''}`);
      } else if (rule.byMonthDay === -1) {
        parts.push(`${prefix}最后一天`);
      } else if (typeof rule.byMonthDay === 'number' && rule.byMonthDay >= 1) {
        parts.push(`${prefix}${rule.byMonthDay}日`);
      } else {
        parts.push(prefix);
      }
      break;
    }
    case 'yearly': {
      const prefix = interval === 1 ? '每年' : `每${interval}年`;
      if (rule.byMonth && rule.byMonthDay) {
        parts.push(`${prefix}${rule.byMonth}月${rule.byMonthDay}日`);
      } else {
        parts.push(prefix);
      }
      break;
    }
  }

  if (rule.timeOfDay) {
    parts.push(rule.timeOfDay);
  }
  if (rule.anchorMode === 'completion') {
    parts.push('(完成后)');
  }
  return parts.join(' ');
}

/**
 * Deterministic Chinese Recurring / Periodic Task Parser.
 * Recognizes daily, interval-day, workdays, weekends, weekly (multi-weekday),
 * monthly (day-of-month, end-of-month, nth-weekday), quarterly, yearly,
 * completion-anchored intervals, and end conditions (count / until).
 */
export function parseChineseRecurrence(
  rawText: string,
  referenceNowMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): ParsedRecurrenceResult | null {
  const input = rawText || '';
  if (!input.trim()) return null;

  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const nowParts = getWallClockParts(referenceNowMs, tzOffset);
  const matchedSpans: TemporalSpan[] = [];

  let frequency: RecurrenceFrequency | null = null;
  let interval = 1;
  let byWeekdays: number[] | undefined;
  let byMonthDay: number | undefined;
  let byMonth: number | undefined;
  let bySetPos: RecurrenceSetPos | undefined;
  let anchorMode: 'schedule' | 'completion' = 'schedule';
  let endType: 'never' | 'until' | 'count' = 'never';
  let untilDate: string | undefined;
  let maxCount: number | undefined;

  // 0. Completion-anchored cue
  const completionCueRegex = /(?:完成后|做完后|每次完成(?:后)?|每次做完(?:后)?)/g;
  const compMatch = completionCueRegex.exec(input);
  if (compMatch) {
    anchorMode = 'completion';
    matchedSpans.push({
      start: compMatch.index,
      end: compMatch.index + compMatch[0].length,
      kind: 'recurrence'
    });
  }

  // 1. Special monthly nth weekday: "每月第一个周一", "每月最后一个周五"
  const nthWeekdayRegex = /每月第([一二三四1-4]|最后|末)个?(?:周|星期|礼拜)([一二三四五六日天1-7])|每月(最后|末)一个?(?:周|星期|礼拜)([一二三四五六日天1-7])/;
  const nwMatch = nthWeekdayRegex.exec(input);
  if (nwMatch) {
    const nthToken = nwMatch[1] || nwMatch[3];
    const wdToken = nwMatch[2] || nwMatch[4];
    const weekday = WEEKDAY_CHAR_MAP[wdToken];
    let nth: 1 | 2 | 3 | 4 | -1 = 1;
    if (nthToken === '最后' || nthToken === '末') {
      nth = -1;
    } else {
      const parsedNth = parseChineseOrArabicNum(nthToken);
      if (parsedNth && parsedNth >= 1 && parsedNth <= 4) {
        nth = parsedNth as 1 | 2 | 3 | 4;
      }
    }
    if (weekday) {
      frequency = 'monthly';
      interval = 1;
      bySetPos = { nth, weekday };
      matchedSpans.push({
        start: nwMatch.index,
        end: nwMatch.index + nwMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 2. Quarterly / Multi-month / Monthly
  if (!frequency) {
    const quarterlyMatch = /每(?:个)?季度(?:第?(\d{1,2})[号日]|(初|末|底|最后一天))?/.exec(input);
    if (quarterlyMatch) {
      frequency = 'monthly';
      interval = 3;
      if (quarterlyMatch[1]) {
        const d = parseInt(quarterlyMatch[1], 10);
        if (d >= 1 && d <= 31) byMonthDay = d;
      } else if (quarterlyMatch[2] === '初') {
        byMonthDay = 1;
      } else if (quarterlyMatch[2]) {
        byMonthDay = -1;
      } else {
        byMonthDay = 1;
      }
      matchedSpans.push({
        start: quarterlyMatch.index,
        end: quarterlyMatch.index + quarterlyMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const monthEndMatch = /(?:每月(?:最后一天|底)|每月末)/.exec(input);
    if (monthEndMatch) {
      frequency = 'monthly';
      interval = 1;
      byMonthDay = -1;
      matchedSpans.push({
        start: monthEndMatch.index,
        end: monthEndMatch.index + monthEndMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const monthStartMatch = /每月初/.exec(input);
    if (monthStartMatch) {
      frequency = 'monthly';
      interval = 1;
      byMonthDay = 1;
      matchedSpans.push({
        start: monthStartMatch.index,
        end: monthStartMatch.index + monthStartMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const multiMonthMatch = /每隔?([两二三四五六\d]+)个?月(?:(\d{1,2})[号日])?/.exec(input);
    if (multiMonthMatch) {
      const n = parseChineseOrArabicNum(multiMonthMatch[1]);
      if (n && n >= 1) {
        frequency = 'monthly';
        interval = n;
        if (multiMonthMatch[2]) {
          const d = parseInt(multiMonthMatch[2], 10);
          if (d >= 1 && d <= 31) byMonthDay = d;
        } else {
          byMonthDay = nowParts.day;
        }
        matchedSpans.push({
          start: multiMonthMatch.index,
          end: multiMonthMatch.index + multiMonthMatch[0].length,
          kind: 'recurrence'
        });
      }
    }
  }

  if (!frequency) {
    const monthlyMatch = /每月(?:(\d{1,2})[号日])?/.exec(input);
    if (monthlyMatch) {
      frequency = 'monthly';
      interval = 1;
      if (monthlyMatch[1]) {
        const d = parseInt(monthlyMatch[1], 10);
        if (d >= 1 && d <= 31) byMonthDay = d;
      } else {
        byMonthDay = nowParts.day;
      }
      matchedSpans.push({
        start: monthlyMatch.index,
        end: monthlyMatch.index + monthlyMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 3. Yearly
  if (!frequency) {
    const yearlyMatch = /每年(?:(\d{1,2})月(\d{1,2})[号日]?)?/.exec(input);
    if (yearlyMatch) {
      frequency = 'yearly';
      interval = 1;
      if (yearlyMatch[1] && yearlyMatch[2]) {
        const m = parseInt(yearlyMatch[1], 10);
        const d = parseInt(yearlyMatch[2], 10);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
          byMonth = m;
          byMonthDay = d;
        }
      } else {
        byMonth = nowParts.month;
        byMonthDay = nowParts.day;
      }
      matchedSpans.push({
        start: yearlyMatch.index,
        end: yearlyMatch.index + yearlyMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 4. Workdays / Weekends
  if (!frequency) {
    const workdayMatch = /(?:每个?工作日|周一[到至]周五)/.exec(input);
    if (workdayMatch) {
      frequency = 'workdays';
      interval = 1;
      matchedSpans.push({
        start: workdayMatch.index,
        end: workdayMatch.index + workdayMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const weekendMatch = /(?:每个?周末|每逢周末|双休日)/.exec(input);
    if (weekendMatch) {
      frequency = 'weekends';
      interval = 1;
      matchedSpans.push({
        start: weekendMatch.index,
        end: weekendMatch.index + weekendMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 5. Multi-week / Weekly with single or multiple weekdays
  if (!frequency) {
    const multiWeekMatch = /(?:每隔?([两二三四\d]+)(?:周|星期|礼拜)|双周)(?:(?:周|星期|礼拜)?([一二三四五六日天1-7][、，,和与\s一二三四五六日天1-7]*))?/.exec(input);
    if (multiWeekMatch) {
      const n = multiWeekMatch[1] ? (parseChineseOrArabicNum(multiWeekMatch[1]) || 2) : 2;
      frequency = 'weekly';
      interval = Math.max(2, n);
      const wds = multiWeekMatch[2] ? parseWeekdaysList(multiWeekMatch[2]) : [];
      byWeekdays = wds.length > 0 ? wds : [nowParts.isoWeekday];
      matchedSpans.push({
        start: multiWeekMatch.index,
        end: multiWeekMatch.index + multiWeekMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const weeklyMatch = /每(?:周|星期|礼拜)([一二三四五六日天1-7](?:[、，,和与\s]*(?:周|星期|礼拜)?[一二三四五六日天1-7])*)?/.exec(input);
    if (weeklyMatch) {
      frequency = 'weekly';
      interval = 1;
      const wds = weeklyMatch[1] ? parseWeekdaysList(weeklyMatch[1]) : [];
      byWeekdays = wds.length > 0 ? wds : [nowParts.isoWeekday];
      matchedSpans.push({
        start: weeklyMatch.index,
        end: weeklyMatch.index + weeklyMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 6. Daily / Interval-day
  if (!frequency) {
    const intervalDayMatch = /(?:每隔([一二两三四五六七八九十\d]+)天|每([二两三四五六七八九十\d]+)天(?:一次)?|([二两三四五六七八九十\d]+)天一次|隔[天日])/.exec(input);
    if (intervalDayMatch) {
      frequency = 'daily';
      if (intervalDayMatch[1]) {
        interval = (parseChineseOrArabicNum(intervalDayMatch[1]) || 1) + 1;
      } else if (intervalDayMatch[2]) {
        interval = parseChineseOrArabicNum(intervalDayMatch[2]) || 2;
      } else if (intervalDayMatch[3]) {
        interval = parseChineseOrArabicNum(intervalDayMatch[3]) || 2;
      } else {
        interval = 2; // 隔天 / 隔日
      }
      matchedSpans.push({
        start: intervalDayMatch.index,
        end: intervalDayMatch.index + intervalDayMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    const dailyMatch = /(?:每天|每日|天天|每隔一天)/.exec(input);
    if (dailyMatch) {
      frequency = 'daily';
      interval = dailyMatch[0] === '每隔一天' ? 2 : 1;
      matchedSpans.push({
        start: dailyMatch.index,
        end: dailyMatch.index + dailyMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  if (!frequency) {
    return null;
  }

  // 7. End conditions: count or until
  const countMatch = /(?:共|连续)(\d+)\s*[次天]/.exec(input);
  if (countMatch) {
    const n = parseInt(countMatch[1], 10);
    if (n >= 1 && n <= 999) {
      endType = 'count';
      maxCount = n;
      matchedSpans.push({
        start: countMatch.index,
        end: countMatch.index + countMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  const untilMatch = /(?:直到|截至|截止到?)\s*(?:(\d{4})[-/.年])?(\d{1,2})[-/.月](\d{1,2})[日号]?/.exec(input);
  if (untilMatch) {
    const y = untilMatch[1] ? parseInt(untilMatch[1], 10) : nowParts.year;
    const m = parseInt(untilMatch[2], 10);
    const d = parseInt(untilMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      endType = 'until';
      untilDate = `${y}-${pad2(m)}-${pad2(d)}`;
      matchedSpans.push({
        start: untilMatch.index,
        end: untilMatch.index + untilMatch[0].length,
        kind: 'recurrence'
      });
    }
  }

  // 8. Extract time of day via shared deterministic temporal parser
  const parsedTemporal = parseChineseDateTime(input, new Date(referenceNowMs), tzOffset);
  let timeOfDay: string | undefined;
  if (parsedTemporal.hasExplicitTime && parsedTemporal.dueTimestamp) {
    const tp = getWallClockParts(parsedTemporal.dueTimestamp, tzOffset);
    timeOfDay = `${pad2(tp.hour)}:${pad2(tp.minute)}`;
  }

  // Combine recurrence spans + time spans (excluding date spans that overlapped recurrence)
  const combinedSpans: TemporalSpan[] = [...matchedSpans];
  for (const ts of parsedTemporal.matchedSpans) {
    if (ts.kind === 'time' || ts.kind === 'range') {
      const overlaps = combinedSpans.some(s => ts.start < s.end && ts.end > s.start);
      if (!overlaps) combinedSpans.push(ts);
    }
  }

  const cleanTitle = cleanTaskTitle(input, combinedSpans);

  const rule: RecurrenceRule = {
    frequency,
    interval,
    byWeekdays,
    byMonthDay,
    byMonth,
    bySetPos,
    timeOfDay,
    endType,
    untilDate,
    maxCount,
    completedCount: 0,
    anchorMode
  };
  rule.label = formatRecurrenceLabel(rule);

  return {
    rule,
    matchedSpans: combinedSpans,
    hasExplicitTime: parsedTemporal.hasExplicitTime,
    cleanTitle
  };
}

function findNthWeekdayInMonth(
  year: number,
  month: number, // 1..12
  nth: 1 | 2 | 3 | 4 | -1,
  targetIsoWeekday: number, // 1..7
  tzOffset: number
): number {
  const daysInMonth = getDaysInMonth(year, month);
  if (nth === -1) {
    for (let d = daysInMonth; d >= 1; d--) {
      const ms = wallClockToEpochMs(year, month, d, 12, 0, 0, tzOffset);
      if (getWallClockParts(ms, tzOffset).isoWeekday === targetIsoWeekday) {
        return d;
      }
    }
    return daysInMonth;
  }

  let count = 0;
  for (let d = 1; d <= daysInMonth; d++) {
    const ms = wallClockToEpochMs(year, month, d, 12, 0, 0, tzOffset);
    if (getWallClockParts(ms, tzOffset).isoWeekday === targetIsoWeekday) {
      count++;
      if (count === nth) return d;
    }
  }
  return daysInMonth;
}

function addMonthsClamped(year: number, month: number, deltaMonths: number): { year: number; month: number } {
  const zeroBased = (year * 12 + (month - 1)) + deltaMonths;
  const nextYear = Math.floor(zeroBased / 12);
  const nextMonth = (zeroBased % 12) + 1;
  return { year: nextYear, month: nextMonth };
}

function resolveDayInMonth(rule: RecurrenceRule, year: number, month: number, tzOffset: number): number {
  const maxDay = getDaysInMonth(year, month);
  if (rule.bySetPos) {
    return findNthWeekdayInMonth(year, month, rule.bySetPos.nth, rule.bySetPos.weekday, tzOffset);
  }
  if (rule.byMonthDay === -1) {
    return maxDay;
  }
  const desired = rule.byMonthDay && rule.byMonthDay >= 1 ? rule.byMonthDay : 1;
  return Math.min(desired, maxDay);
}

/**
 * Computes the next occurrence timestamp (epoch ms) for a recurrence rule.
 * - `inclusive: true`: allows returning an occurrence later today (e.g. when creating a new task).
 * - `inclusive: false`: strictly advances to the NEXT cycle after `fromEpochMs` (e.g. on completion).
 */
export function computeNextOccurrence(
  rule: RecurrenceRule,
  fromEpochMs: number,
  tzOffsetMinutes: number = getLocalTzOffsetMinutes(),
  opts: { inclusive?: boolean } = {}
): number | null {
  if (rule.endType === 'count' && typeof rule.maxCount === 'number') {
    const done = rule.completedCount ?? 0;
    if (done >= rule.maxCount) return null;
  }

  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const inclusive = Boolean(opts.inclusive);
  const { h, m } = parseHmStr(rule.timeOfDay);
  const interval = Math.max(1, Math.trunc(rule.interval || 1));
  const fromParts = getWallClockParts(fromEpochMs, tzOffset);
  const fromDayStart = getStartOfDayMs(fromEpochMs, tzOffset);

  let nextMs: number | null = null;

  if (rule.frequency === 'daily') {
    const todayTarget = wallClockToEpochMs(fromParts.year, fromParts.month, fromParts.day, h, m, 0, tzOffset);
    if (inclusive && todayTarget >= fromEpochMs) {
      nextMs = todayTarget;
    } else {
      const stepDays = inclusive ? 1 : interval;
      const targetDayStart = fromDayStart + stepDays * DAY_MS;
      const tp = getWallClockParts(targetDayStart, tzOffset);
      nextMs = wallClockToEpochMs(tp.year, tp.month, tp.day, h, m, 0, tzOffset);
    }
  } else if (rule.frequency === 'workdays' || rule.frequency === 'weekends') {
    const isMatchDay = (isoWd: number) =>
      rule.frequency === 'workdays' ? isoWd >= 1 && isoWd <= 5 : isoWd === 6 || isoWd === 7;
    const startOffset = inclusive ? 0 : 1;
    for (let offset = startOffset; offset <= 14; offset++) {
      const dayStart = fromDayStart + offset * DAY_MS;
      const dp = getWallClockParts(dayStart, tzOffset);
      if (!isMatchDay(dp.isoWeekday)) continue;
      const cand = wallClockToEpochMs(dp.year, dp.month, dp.day, h, m, 0, tzOffset);
      if (inclusive ? cand >= fromEpochMs : cand > fromEpochMs) {
        nextMs = cand;
        break;
      }
    }
  } else if (rule.frequency === 'weekly') {
    const weekdays = (rule.byWeekdays && rule.byWeekdays.length > 0
      ? [...rule.byWeekdays]
      : [fromParts.isoWeekday]
    ).sort((a, b) => a - b);

    // Anchor week starts on Monday
    const mondayOffset = fromParts.isoWeekday - 1;
    const currentWeekMondayStart = fromDayStart - mondayOffset * DAY_MS;

    // Try remaining matching days in current week first (if inclusive or later weekday in same week)
    for (const wd of weekdays) {
      const dayStart = currentWeekMondayStart + (wd - 1) * DAY_MS;
      const dp = getWallClockParts(dayStart, tzOffset);
      const cand = wallClockToEpochMs(dp.year, dp.month, dp.day, h, m, 0, tzOffset);
      if (inclusive ? cand >= fromEpochMs : (cand > fromEpochMs && wd > fromParts.isoWeekday)) {
        nextMs = cand;
        break;
      }
    }

    // Otherwise jump `interval` weeks forward to the first matching weekday
    if (nextMs === null) {
      const nextWeekMondayStart = currentWeekMondayStart + interval * 7 * DAY_MS;
      const firstWd = weekdays[0];
      const dayStart = nextWeekMondayStart + (firstWd - 1) * DAY_MS;
      const dp = getWallClockParts(dayStart, tzOffset);
      nextMs = wallClockToEpochMs(dp.year, dp.month, dp.day, h, m, 0, tzOffset);
    }
  } else if (rule.frequency === 'monthly') {
    const curDay = resolveDayInMonth(rule, fromParts.year, fromParts.month, tzOffset);
    const curCand = wallClockToEpochMs(fromParts.year, fromParts.month, curDay, h, m, 0, tzOffset);
    if (inclusive && curCand >= fromEpochMs) {
      nextMs = curCand;
    } else if (!inclusive && curCand > fromEpochMs && curDay > fromParts.day) {
      nextMs = curCand;
    } else {
      const nextYm = addMonthsClamped(fromParts.year, fromParts.month, interval);
      const nextDay = resolveDayInMonth(rule, nextYm.year, nextYm.month, tzOffset);
      nextMs = wallClockToEpochMs(nextYm.year, nextYm.month, nextDay, h, m, 0, tzOffset);
    }
  } else if (rule.frequency === 'yearly') {
    const targetMonth = rule.byMonth && rule.byMonth >= 1 && rule.byMonth <= 12 ? rule.byMonth : fromParts.month;
    const targetDayRaw = rule.byMonthDay && rule.byMonthDay >= 1 ? rule.byMonthDay : fromParts.day;
    const curDay = Math.min(targetDayRaw, getDaysInMonth(fromParts.year, targetMonth));
    const curCand = wallClockToEpochMs(fromParts.year, targetMonth, curDay, h, m, 0, tzOffset);
    if (inclusive ? curCand >= fromEpochMs : curCand > fromEpochMs) {
      nextMs = curCand;
    } else {
      const nextYear = fromParts.year + interval;
      const nextDay = Math.min(targetDayRaw, getDaysInMonth(nextYear, targetMonth));
      nextMs = wallClockToEpochMs(nextYear, targetMonth, nextDay, h, m, 0, tzOffset);
    }
  }

  if (nextMs !== null && rule.endType === 'until' && rule.untilDate) {
    const mUntil = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(rule.untilDate.trim());
    if (mUntil) {
      const untilEndMs = wallClockToEpochMs(
        parseInt(mUntil[1], 10),
        parseInt(mUntil[2], 10),
        parseInt(mUntil[3], 10),
        23,
        59,
        59,
        tzOffset
      );
      if (nextMs > untilEndMs) {
        return null;
      }
    }
  }

  return nextMs;
}

/**
 * Automatic Task Category Routing based on target dueTimestamp:
 * - Today or overdue (dayDiff <= 0) => '即刻完成'
 * - Within 1..7 days                => '近期完成'
 * - More than 7 days away           => '规划待办'
 */
export function computeCategoryForDueTimestamp(
  dueTimestamp: number,
  nowMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): TaskCategory {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const diff = calendarDayDiff(dueTimestamp, nowMs, tzOffset);
  if (diff <= 0) return '即刻完成';
  if (diff <= 7) return '近期完成';
  return '规划待办';
}

export function buildRecurrenceDueFields(
  rule: RecurrenceRule,
  targetEpochMs: number,
  nowMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): {
  dueDate: string;
  dueDateIso: string;
  dueTimestamp: number;
  category: TaskCategory;
  urgencyScore: number;
} {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const category = computeCategoryForDueTimestamp(targetEpochMs, nowMs, tzOffset);
  const diffDays = calendarDayDiff(targetEpochMs, nowMs, tzOffset);
  let urgencyScore = 0.45;
  if (category === '即刻完成') {
    urgencyScore = diffDays < 0 ? 0.92 : 0.84;
  } else if (category === '近期完成') {
    urgencyScore = diffDays <= 2 ? 0.72 : 0.6;
  } else {
    urgencyScore = 0.35;
  }

  return {
    dueDate: formatRelativeDueLabel(targetEpochMs, nowMs, tzOffset),
    dueDateIso: formatIsoWithOffset(targetEpochMs, tzOffset),
    dueTimestamp: targetEpochMs,
    category,
    urgencyScore
  };
}

/**
 * Advances a recurring task when the user marks it complete:
 * - Creates a completed history snapshot (`completedRecord`) for calendar/trajectory logs
 * - Computes the next cycle timestamp & automatically routes `nextActiveTask` into the right category
 */
export function advanceRecurringTaskOnComplete(
  task: TaskItem,
  completedAtMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): {
  completedRecord: TaskItem;
  nextActiveTask: TaskItem | null;
  seriesFinished: boolean;
} {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const seriesId = task.recurrenceSeriesId || `series_${task.id}`;
  const currentOcc = task.recurrenceOccurrence || 1;

  const completedRecord: TaskItem = {
    ...task,
    id: `${task.id}_occ_${currentOcc}_${completedAtMs}`,
    completed: true,
    completedAt: completedAtMs,
    updatedAt: completedAtMs,
    recurrence: undefined,
    recurrenceSeriesId: seriesId,
    recurrenceOccurrence: currentOcc,
    isRecurrenceHistory: true,
    recurrenceStatus: 'completed'
  };

  if (!task.recurrence || task.recurrence.paused) {
    return {
      completedRecord: { ...task, completed: true, completedAt: completedAtMs, updatedAt: completedAtMs },
      nextActiveTask: null,
      seriesFinished: false
    };
  }

  const nextCompletedCount = (task.recurrence.completedCount ?? 0) + 1;
  const updatedRule: RecurrenceRule = {
    ...task.recurrence,
    completedCount: nextCompletedCount,
    label: formatRecurrenceLabel(task.recurrence)
  };

  const baseMs = updatedRule.anchorMode === 'completion'
    ? completedAtMs
    : Math.max(task.dueTimestamp || completedAtMs, completedAtMs);

  const nextEpochMs = computeNextOccurrence(updatedRule, baseMs, tzOffset, { inclusive: false });
  if (nextEpochMs === null) {
    return {
      completedRecord: {
        ...task,
        completed: true,
        completedAt: completedAtMs,
        updatedAt: completedAtMs,
        recurrence: updatedRule,
        recurrenceSeriesId: seriesId,
        recurrenceOccurrence: currentOcc
      },
      nextActiveTask: null,
      seriesFinished: true
    };
  }

  const dueFields = buildRecurrenceDueFields(updatedRule, nextEpochMs, completedAtMs, tzOffset);

  const nextActiveTask: TaskItem = {
    ...task,
    completed: false,
    completedAt: undefined,
    updatedAt: completedAtMs,
    isStale: false,
    cleanupSuggested: false,
    cleanupReason: undefined,
    category: dueFields.category,
    urgencyScore: dueFields.urgencyScore,
    dueDate: dueFields.dueDate,
    dueDateIso: dueFields.dueDateIso,
    dueTimestamp: dueFields.dueTimestamp,
    recurrence: updatedRule,
    recurrenceSeriesId: seriesId,
    recurrenceOccurrence: currentOcc + 1,
    isRecurrenceHistory: false
  };

  return {
    completedRecord,
    nextActiveTask,
    seriesFinished: false
  };
}

/**
 * Manually skip the current occurrence of a recurring task:
 * - Creates a 'skipped' history record for calendar/trajectory visibility
 * - Advances the active recurring task to its next cycle & category
 */
export function skipRecurringOccurrence(
  task: TaskItem,
  nowMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): {
  skippedRecord: TaskItem;
  nextActiveTask: TaskItem | null;
  seriesFinished: boolean;
} {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const seriesId = task.recurrenceSeriesId || `series_${task.id}`;
  const currentOcc = task.recurrenceOccurrence || 1;
  const occTs = task.dueTimestamp || nowMs;

  const skippedRecord: TaskItem = {
    ...task,
    id: `${task.id}_skip_${currentOcc}_${nowMs}`,
    completed: false,
    completedAt: undefined,
    updatedAt: nowMs,
    dueDate: formatRelativeDueLabel(occTs, nowMs, tzOffset),
    dueDateIso: formatIsoWithOffset(occTs, tzOffset),
    dueTimestamp: occTs,
    recurrence: undefined,
    recurrenceSeriesId: seriesId,
    recurrenceOccurrence: currentOcc,
    isRecurrenceHistory: true,
    recurrenceStatus: 'skipped'
  };

  if (!task.recurrence || task.recurrence.paused) {
    return { skippedRecord, nextActiveTask: null, seriesFinished: false };
  }

  const baseMs = Math.max(occTs, nowMs);
  const nextEpochMs = computeNextOccurrence(task.recurrence, baseMs, tzOffset, { inclusive: false });
  if (nextEpochMs === null) {
    return { skippedRecord, nextActiveTask: null, seriesFinished: true };
  }

  const dueFields = buildRecurrenceDueFields(task.recurrence, nextEpochMs, nowMs, tzOffset);
  const nextActiveTask: TaskItem = {
    ...task,
    completed: false,
    completedAt: undefined,
    updatedAt: nowMs,
    isStale: false,
    cleanupSuggested: false,
    cleanupReason: undefined,
    category: dueFields.category,
    urgencyScore: dueFields.urgencyScore,
    dueDate: dueFields.dueDate,
    dueDateIso: dueFields.dueDateIso,
    dueTimestamp: dueFields.dueTimestamp,
    recurrenceSeriesId: seriesId,
    recurrenceOccurrence: currentOcc + 1,
    isRecurrenceHistory: false
  };

  return { skippedRecord, nextActiveTask, seriesFinished: false };
}

/**
 * Reconciles all active recurring tasks against `nowMs`:
 * 1. For schedule-anchored recurring tasks whose due date is before today (`dayDiff < 0`):
 *    - Generates 'missed' history records (up to 30 most recent missed occurrences, deduplicated by seriesId+YMD)
 *    - Carries forward the active task to today's/next valid occurrence and routes its category.
 *    (Completion-anchored tasks stay overdue in '即刻完成' until actually completed.)
 * 2. Automatically flows tasks across categories ('规划待办' -> '近期完成' -> '即刻完成')
 *    as their next occurrence enters the 7-day or today execution window.
 */
export function reconcileRecurringTasksFlow(
  tasks: TaskItem[],
  nowMs: number = Date.now(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): {
  tasks: TaskItem[];
  flowedTasks: Array<{ task: TaskItem; from: TaskCategory; to: TaskCategory }>;
  missedRecords: TaskItem[];
} {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const flowedTasks: Array<{ task: TaskItem; from: TaskCategory; to: TaskCategory }> = [];
  const missedRecords: TaskItem[] = [];
  const todayStartMs = getStartOfDayMs(nowMs, tzOffset);

  // Track existing history/completed dates per seriesId to prevent duplicates
  const existingSeriesDates = new Set<string>();
  for (const t of tasks) {
    if ((t.isRecurrenceHistory || t.completed) && t.recurrenceSeriesId && t.dueTimestamp) {
      existingSeriesDates.add(`${t.recurrenceSeriesId}::${formatYmd(t.dueTimestamp, tzOffset)}`);
    }
  }

  const nextTasks = tasks.map(task => {
    if (
      task.completed ||
      task.isRecurrenceHistory ||
      !task.recurrence ||
      task.recurrence.paused
    ) {
      return task;
    }

    let targetTs = task.dueTimestamp;
    if (typeof targetTs !== 'number' || !Number.isFinite(targetTs) || targetTs <= 0) {
      const computed = computeNextOccurrence(task.recurrence, nowMs, tzOffset, { inclusive: true });
      if (computed === null) return task;
      targetTs = computed;
    }

    const seriesId = task.recurrenceSeriesId || `series_${task.id}`;
    let currentOcc = task.recurrenceOccurrence || 1;
    const isScheduleAnchored = task.recurrence.anchorMode !== 'completion';

    // Handle missed past occurrences (dayDiff < 0) for schedule-anchored recurring tasks
    if (isScheduleAnchored && calendarDayDiff(targetTs, nowMs, tzOffset) < 0) {
      const missedTimestamps: number[] = [];
      let cursorTs: number | null = targetTs;
      let guard = 0;

      while (cursorTs !== null && calendarDayDiff(cursorTs, nowMs, tzOffset) < 0 && guard < 60) {
        missedTimestamps.push(cursorTs);
        cursorTs = computeNextOccurrence(task.recurrence, cursorTs, tzOffset, { inclusive: false });
        guard++;
      }

      // Cap recorded missed entries to most recent 30 to avoid flooding if unopened for months
      const recentMissed = missedTimestamps.slice(-30);
      for (const mTs of recentMissed) {
        const ymd = formatYmd(mTs, tzOffset);
        const dedupKey = `${seriesId}::${ymd}`;
        if (!existingSeriesDates.has(dedupKey)) {
          existingSeriesDates.add(dedupKey);
          missedRecords.push({
            ...task,
            id: `${task.id}_missed_${ymd}_${currentOcc}`,
            completed: false,
            completedAt: undefined,
            updatedAt: nowMs,
            dueDate: formatRelativeDueLabel(mTs, nowMs, tzOffset),
            dueDateIso: formatIsoWithOffset(mTs, tzOffset),
            dueTimestamp: mTs,
            recurrence: undefined,
            recurrenceSeriesId: seriesId,
            recurrenceOccurrence: currentOcc,
            isRecurrenceHistory: true,
            recurrenceStatus: 'missed'
          });
          currentOcc++;
        }
      }

      // Ensure active task lands on >= todayStartMs
      const nextValidTs = cursorTs !== null && cursorTs >= todayStartMs
        ? cursorTs
        : computeNextOccurrence(task.recurrence, todayStartMs, tzOffset, { inclusive: true });

      if (nextValidTs !== null) {
        const dueFields = buildRecurrenceDueFields(task.recurrence, nextValidTs, nowMs, tzOffset);
        const updated: TaskItem = {
          ...task,
          category: dueFields.category,
          urgencyScore: dueFields.urgencyScore,
          dueDate: dueFields.dueDate,
          dueDateIso: dueFields.dueDateIso,
          dueTimestamp: dueFields.dueTimestamp,
          recurrenceSeriesId: seriesId,
          recurrenceOccurrence: currentOcc,
          isStale: false,
          updatedAt: nowMs
        };
        if (dueFields.category !== task.category) {
          flowedTasks.push({ task: updated, from: task.category, to: dueFields.category });
        }
        return updated;
      }
    }

    const dueFields = buildRecurrenceDueFields(task.recurrence, targetTs, nowMs, tzOffset);
    if (dueFields.category !== task.category) {
      const updated: TaskItem = {
        ...task,
        category: dueFields.category,
        urgencyScore: dueFields.urgencyScore,
        dueDate: dueFields.dueDate,
        dueDateIso: dueFields.dueDateIso,
        dueTimestamp: dueFields.dueTimestamp,
        isStale: false,
        updatedAt: nowMs
      };
      flowedTasks.push({ task: updated, from: task.category, to: dueFields.category });
      return updated;
    }

    return task;
  });

  return { tasks: nextTasks, flowedTasks, missedRecords };
}

export interface ProjectedCalendarTask extends TaskItem {
  isProjectedRecurrence?: boolean;
}

/**
 * Projects future recurring occurrences within [rangeStartMs, rangeEndMs] for calendar display.
 * Skips any date that already has a concrete task/history record for the same `recurrenceSeriesId`.
 */
export function projectRecurrenceOccurrencesInRange(
  tasks: TaskItem[],
  rangeStartMs: number,
  rangeEndMs: number,
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): ProjectedCalendarTask[] {
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const projected: ProjectedCalendarTask[] = [];

  // Build lookup of existing concrete dates per series
  const seriesConcreteDates = new Map<string, Set<string>>();
  for (const t of tasks) {
    if (t.recurrenceSeriesId && t.dueTimestamp) {
      let set = seriesConcreteDates.get(t.recurrenceSeriesId);
      if (!set) {
        set = new Set<string>();
        seriesConcreteDates.set(t.recurrenceSeriesId, set);
      }
      set.add(formatYmd(t.dueTimestamp, tzOffset));
    }
  }

  for (const task of tasks) {
    if (
      task.completed ||
      task.isRecurrenceHistory ||
      !task.recurrence ||
      task.recurrence.paused
    ) {
      continue;
    }

    const seriesId = task.recurrenceSeriesId || `series_${task.id}`;
    const concreteDates = seriesConcreteDates.get(seriesId) || new Set<string>();
    const baseStart = Math.max(rangeStartMs, task.dueTimestamp || rangeStartMs);

    let cursorMs = computeNextOccurrence(task.recurrence, baseStart, tzOffset, { inclusive: true });
    let count = 0;
    const maxIterations = 90;

    while (cursorMs !== null && cursorMs <= rangeEndMs && count < maxIterations) {
      const ymd = formatYmd(cursorMs, tzOffset);
      if (!concreteDates.has(ymd)) {
        concreteDates.add(ymd);
        projected.push({
          ...task,
          id: `${task.id}_proj_${ymd}`,
          dueTimestamp: cursorMs,
          dueDateIso: formatIsoWithOffset(cursorMs, tzOffset),
          dueDate: formatRelativeDueLabel(cursorMs, Date.now(), tzOffset),
          isProjectedRecurrence: true
        });
      }
      cursorMs = computeNextOccurrence(task.recurrence, cursorMs, tzOffset, { inclusive: false });
      count++;
    }
  }

  return projected;
}
