/**
 * Shared NLP & Domain Intelligence Utilities
 * Single Source of Truth for Deterministic Chinese Date/Time/Range Parsing,
 * Clean Task Title Extraction, Entity Extraction, and Domain Keyword Matching.
 * Shared between Server (server.ts, API routes) and Client (src/utils/jev.ts).
 */

import {
  DAY_MS,
  formatIsoWithOffset,
  formatRelativeDueLabel,
  getLocalTzOffsetMinutes,
  getWallClockParts,
  normalizeTzOffsetMinutes,
  wallClockToEpochMs
} from '../time/index.js';

export interface TemporalSpan {
  start: number;
  end: number;
  kind: 'range' | 'date' | 'day' | 'weekday' | 'time' | 'offset' | 'recurrence';
}

export interface ParsedTemporalResult {
  hasDate: boolean;
  hasExplicitTime: boolean;
  hasTimeRange: boolean;
  startTimestamp?: number;
  endTimestamp?: number;
  durationMinutes?: number;
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  matchedSpans: TemporalSpan[];
  cleanTitle: string;
}

const CHINESE_NUM_MAP: Record<string, number> = {
  '零': 0, '〇': 0, '一': 1, '二': 2, '两': 2, '三': 3, '四': 4,
  '五': 5, '六': 6, '七': 7, '八': 8, '九': 9, '十': 10,
  '十一': 11, '十二': 12
};

export function parseChineseOrArabicNum(str: string): number | null {
  if (!str) return null;
  const trimmed = str.trim();
  if (/^\d+$/.test(trimmed)) {
    return parseInt(trimmed, 10);
  }
  if (CHINESE_NUM_MAP[trimmed] !== undefined) {
    return CHINESE_NUM_MAP[trimmed];
  }
  return null;
}

function parseMinuteToken(token?: string): number {
  if (!token) return 0;
  const t = token.replace(/分$/, '').trim();
  if (t === '半') return 30;
  if (t === '一刻') return 15;
  if (t === '三刻') return 45;
  const n = parseInt(t, 10);
  return isNaN(n) ? 0 : Math.max(0, Math.min(59, n));
}

function applyPeriodOffset(hour: number, period?: string): number {
  if (!period) return hour;
  if (/(下午|晚上|夜里|傍晚|昨晚|今晚|明晚|pm)/i.test(period)) {
    if (hour >= 1 && hour <= 11) return hour + 12;
    return hour;
  }
  if (/(上午|早晨|早上|清晨|昨早|今早|明早|am)/i.test(period)) {
    if (hour === 12) return 0;
    return hour;
  }
  if (/中午/.test(period)) {
    if (hour >= 1 && hour <= 3) return hour + 12;
    return hour;
  }
  if (/(凌晨|半夜)/.test(period)) {
    if (hour === 12) return 0;
    return hour;
  }
  return hour;
}

function overlapsAny(spans: TemporalSpan[], start: number, end: number): boolean {
  return spans.some(s => start < s.end && end > s.start);
}

/**
 * Deterministic Chinese Date, Time & Time-Range Parser.
 * Parses time ranges (e.g. "下午1-2点", "13:00-14:00", "9点半到11点") BEFORE calendar dates
 * so "1-2点" is NEVER misclassified as January 2nd.
 */
export function parseChineseDateTime(
  rawText: string,
  referenceDate: Date = new Date(),
  tzOffsetMinutes: number = getLocalTzOffsetMinutes()
): ParsedTemporalResult {
  const input = rawText || '';
  const nowMs = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate.getTime()
    : Date.now();
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, getLocalTzOffsetMinutes());
  const nowParts = getWallClockParts(nowMs, tzOffset);
  const matchedSpans: TemporalSpan[] = [];

  let hasDate = false;
  let hasExplicitTime = false;
  let hasTimeRange = false;
  let isFuzzyLongTerm = false;

  let targetYear = nowParts.year;
  let targetMonth = nowParts.month; // 1..12
  let targetDay = nowParts.day; // 1..31

  let startHour = 18;
  let startMinute = 0;
  let endHour: number | null = null;
  let endMinute: number | null = null;
  let durationMinutes: number | undefined = undefined;

  // ------------------------------------------------------------------
  // 1. TIME RANGES FIRST (Prevents "1-2点" from matching M-D date!)
  // ------------------------------------------------------------------
  const periodPat = '(上午|早晨|早上|清晨|中午|下午|傍晚|晚上|夜里|半夜|凌晨|昨晚|今晚|明晚|昨早|今早|明早)';
  const hourPat = '(\\d{1,2}|十一|十二|[一二两三四五六七八九十])';
  const minPat = '(\\d{1,2}|半|一刻|三刻)';

  // Pattern A: e.g. "下午1-2点", "上午9点半到11点", "晚上7点至8点半", "1点-2点半"
  const cnRangeRegex = new RegExp(
    `(?:${periodPat}\\s*)?${hourPat}(?:\\s*(?:点|:|：)\\s*${minPat}?(?:分)?)?\\s*(?:-|~|～|到|至)\\s*(?:${periodPat}\\s*)?${hourPat}\\s*(?:点|:|：)\\s*${minPat}?(?:分)?`,
    'g'
  );
  const cnRangeMatch = cnRangeRegex.exec(input);
  if (cnRangeMatch) {
    const [full, p1, h1Str, m1Str, p2, h2Str, m2Str] = cnRangeMatch;
    const h1Raw = parseChineseOrArabicNum(h1Str);
    const h2Raw = parseChineseOrArabicNum(h2Str);
    if (h1Raw !== null && h2Raw !== null && h1Raw <= 23 && h2Raw <= 23) {
      const effP1 = p1 || (p2 && !/凌晨/.test(p2) ? p2 : undefined);
      let sH = applyPeriodOffset(h1Raw, effP1);
      let eH = applyPeriodOffset(h2Raw, p2 || p1);
      // If eH < sH (e.g. "下午11点到2点" or "1点-2点" where 2 was not offset), adjust eH if <= 12
      if (eH < sH && eH + 12 <= 23) {
        eH += 12;
      }
      startHour = sH;
      startMinute = parseMinuteToken(m1Str);
      endHour = eH;
      endMinute = parseMinuteToken(m2Str);
      hasExplicitTime = true;
      hasTimeRange = true;
      matchedSpans.push({
        start: cnRangeMatch.index,
        end: cnRangeMatch.index + full.length,
        kind: 'range'
      });
    }
  }

  // Pattern B: Standard colon time range e.g. "13:00-14:00", "9:30~11:00"
  if (!hasTimeRange) {
    const colonRangeRegex = /(\d{1,2})[:：](\d{2})\s*(?:-|~|～|到|至)\s*(\d{1,2})[:：](\d{2})/g;
    const crMatch = colonRangeRegex.exec(input);
    if (crMatch) {
      const h1 = parseInt(crMatch[1], 10);
      const m1 = parseInt(crMatch[2], 10);
      const h2 = parseInt(crMatch[3], 10);
      const m2 = parseInt(crMatch[4], 10);
      if (h1 <= 23 && h2 <= 23 && m1 <= 59 && m2 <= 59) {
        startHour = h1;
        startMinute = m1;
        endHour = h2;
        endMinute = m2;
        hasExplicitTime = true;
        hasTimeRange = true;
        matchedSpans.push({
          start: crMatch.index,
          end: crMatch.index + crMatch[0].length,
          kind: 'range'
        });
      }
    }
  }

  // ------------------------------------------------------------------
  // 2. EXPLICIT CALENDAR DATES (Safe against time-range overlap)
  // ------------------------------------------------------------------
  const fullDateRegex = /(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})[日号]?/g;
  let fdMatch: RegExpExecArray | null;
  while ((fdMatch = fullDateRegex.exec(input)) !== null) {
    if (overlapsAny(matchedSpans, fdMatch.index, fdMatch.index + fdMatch[0].length)) continue;
    const y = parseInt(fdMatch[1], 10);
    const m = parseInt(fdMatch[2], 10);
    const d = parseInt(fdMatch[3], 10);
    if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
      hasDate = true;
      targetYear = y;
      targetMonth = m;
      targetDay = d;
      matchedSpans.push({ start: fdMatch.index, end: fdMatch.index + fdMatch[0].length, kind: 'date' });
      break;
    }
  }

  if (!hasDate) {
    // Month-day with Chinese 月/日/号 (always a date)
    const cnDateRegex = /(\d{1,2})月(\d{1,2})[日号]?/g;
    let cdMatch: RegExpExecArray | null;
    while ((cdMatch = cnDateRegex.exec(input)) !== null) {
      if (overlapsAny(matchedSpans, cdMatch.index, cdMatch.index + cdMatch[0].length)) continue;
      const m = parseInt(cdMatch[1], 10);
      const d = parseInt(cdMatch[2], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        hasDate = true;
        targetMonth = m;
        targetDay = d;
        matchedSpans.push({ start: cdMatch.index, end: cdMatch.index + cdMatch[0].length, kind: 'date' });
        break;
      }
    }
  }

  if (!hasDate) {
    // Numeric M/D or M-D ONLY when not followed by time/unit words
    const numDateRegex = /(\d{1,2})[-/.](\d{1,2})(?!\s*(?:点|时|小时|分钟|分|天|周|个月|年|个|次|项|人|%|折))/g;
    let ndMatch: RegExpExecArray | null;
    while ((ndMatch = numDateRegex.exec(input)) !== null) {
      if (overlapsAny(matchedSpans, ndMatch.index, ndMatch.index + ndMatch[0].length)) continue;
      const m = parseInt(ndMatch[1], 10);
      const d = parseInt(ndMatch[2], 10);
      if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
        hasDate = true;
        targetMonth = m;
        targetDay = d;
        matchedSpans.push({ start: ndMatch.index, end: ndMatch.index + ndMatch[0].length, kind: 'date' });
        break;
      }
    }
  }

  // ------------------------------------------------------------------
  // 3. RELATIVE DAYS & EXACT WEEKDAYS
  // ------------------------------------------------------------------
  const weekdayMap: Record<string, number> = {
    '一': 1, '1': 1, '二': 2, '2': 2, '三': 3, '3': 3,
    '四': 4, '4': 4, '五': 5, '5': 5, '六': 6, '6': 6,
    '日': 7, '天': 7, '7': 7
  };

  if (!hasDate) {
    const relDayMatch = /(大前天|前天|前日|前晚|昨天|昨日|昨晚|昨早|今天|今日|今晚|今早|明天|明日|明早|明晚|大后天|后天)/.exec(input);
    if (relDayMatch) {
      hasDate = true;
      const word = relDayMatch[1];
      let dayOffset = 0;
      if (word === '大前天') dayOffset = -3;
      else if (/^(前天|前日|前晚)$/.test(word)) dayOffset = -2;
      else if (/^(昨天|昨日|昨晚|昨早)$/.test(word)) dayOffset = -1;
      else if (/^(明天|明日|明早|明晚)$/.test(word)) dayOffset = 1;
      else if (word === '后天') dayOffset = 2;
      else if (word === '大后天') dayOffset = 3;

      const baseStart = wallClockToEpochMs(nowParts.year, nowParts.month, nowParts.day, 0, 0, 0, tzOffset) + dayOffset * DAY_MS;
      const baseParts = getWallClockParts(baseStart, tzOffset);
      targetYear = baseParts.year;
      targetMonth = baseParts.month;
      targetDay = baseParts.day;

      if (!hasExplicitTime) {
        if (/明/.test(word)) startHour = 10;
        if (/(晚|夜)/.test(word)) startHour = 20;
        if (/早/.test(word)) startHour = 9;
      }
      matchedSpans.push({ start: relDayMatch.index, end: relDayMatch.index + word.length, kind: 'day' });
    }
  }

  if (!hasDate) {
    // 上周X / 下周X / 这周X / 周X / 星期X
    const wdRegex = /(上周|上星期|上礼拜|下周|下星期|下礼拜|这周|本周|这星期|本星期|周|星期|礼拜)([一二三四五六日天1-7])/;
    const wdMatch = wdRegex.exec(input);
    if (wdMatch && weekdayMap[wdMatch[2]] !== undefined) {
      hasDate = true;
      const prefix = wdMatch[1];
      const targetIsoDay = weekdayMap[wdMatch[2]]; // 1..7 (Mon..Sun)
      const curIsoDay = nowParts.isoWeekday;
      let dayDelta = 0;

      if (/^上/.test(prefix)) {
        dayDelta = -(curIsoDay - targetIsoDay + 7);
      } else if (/^下/.test(prefix)) {
        const daysToNextMonday = 8 - curIsoDay;
        dayDelta = daysToNextMonday + (targetIsoDay - 1);
      } else {
        let diff = targetIsoDay - curIsoDay;
        if (diff < 0) diff += 7;
        dayDelta = diff;
      }

      const baseStart = wallClockToEpochMs(nowParts.year, nowParts.month, nowParts.day, 0, 0, 0, tzOffset) + dayDelta * DAY_MS;
      const baseParts = getWallClockParts(baseStart, tzOffset);
      targetYear = baseParts.year;
      targetMonth = baseParts.month;
      targetDay = baseParts.day;
      matchedSpans.push({ start: wdMatch.index, end: wdMatch.index + wdMatch[0].length, kind: 'weekday' });
    }
  }

  if (!hasDate) {
    const hoursAfterMatch = /(\d+)小时后/.exec(input);
    const daysAfterMatch = /(\d+)天后/.exec(input);
    if (hoursAfterMatch) {
      hasDate = true;
      hasExplicitTime = true;
      const hrs = parseInt(hoursAfterMatch[1], 10);
      const futureMs = nowMs + hrs * 3600 * 1000;
      const futureParts = getWallClockParts(futureMs, tzOffset);
      targetYear = futureParts.year;
      targetMonth = futureParts.month;
      targetDay = futureParts.day;
      startHour = futureParts.hour;
      startMinute = futureParts.minute;
      matchedSpans.push({ start: hoursAfterMatch.index, end: hoursAfterMatch.index + hoursAfterMatch[0].length, kind: 'offset' });
    } else if (daysAfterMatch) {
      hasDate = true;
      const days = parseInt(daysAfterMatch[1], 10);
      const baseStart = wallClockToEpochMs(nowParts.year, nowParts.month, nowParts.day, 0, 0, 0, tzOffset) + days * DAY_MS;
      const baseParts = getWallClockParts(baseStart, tzOffset);
      targetYear = baseParts.year;
      targetMonth = baseParts.month;
      targetDay = baseParts.day;
      matchedSpans.push({ start: daysAfterMatch.index, end: daysAfterMatch.index + daysAfterMatch[0].length, kind: 'offset' });
    } else {
      const longTermMatch = /(下个月|下半年|明年|年底)/.exec(input);
      if (longTermMatch) {
        isFuzzyLongTerm = true;
        matchedSpans.push({ start: longTermMatch.index, end: longTermMatch.index + longTermMatch[0].length, kind: 'offset' });
      }
    }
  }

  // ------------------------------------------------------------------
  // 4. SINGLE CLOCK TIME (Only if no time range already captured)
  // ------------------------------------------------------------------
  if (!hasExplicitTime) {
    // 4a. Period + hour + optional minutes
    const singlePeriodTime = new RegExp(
      `${periodPat}\\s*${hourPat}\\s*(?:点|:|：)?\\s*${minPat}?(?:分)?`,
      'g'
    );
    let spMatch: RegExpExecArray | null;
    while ((spMatch = singlePeriodTime.exec(input)) !== null) {
      if (overlapsAny(matchedSpans, spMatch.index, spMatch.index + spMatch[0].length)) continue;
      const hRaw = parseChineseOrArabicNum(spMatch[2]);
      if (hRaw !== null && hRaw <= 23) {
        startHour = applyPeriodOffset(hRaw, spMatch[1]);
        startMinute = parseMinuteToken(spMatch[3]);
        hasExplicitTime = true;
        matchedSpans.push({ start: spMatch.index, end: spMatch.index + spMatch[0].length, kind: 'time' });
        break;
      }
    }
  }

  if (!hasExplicitTime) {
    // 4b. Standard HH:MM
    const stdTimeRegex = /(\d{1,2})[:：](\d{2})/g;
    let stMatch: RegExpExecArray | null;
    while ((stMatch = stdTimeRegex.exec(input)) !== null) {
      if (overlapsAny(matchedSpans, stMatch.index, stMatch.index + stMatch[0].length)) continue;
      const h = parseInt(stMatch[1], 10);
      const m = parseInt(stMatch[2], 10);
      if (h <= 23 && m <= 59) {
        startHour = h;
        startMinute = m;
        hasExplicitTime = true;
        matchedSpans.push({ start: stMatch.index, end: stMatch.index + stMatch[0].length, kind: 'time' });
        break;
      }
    }
  }

  if (!hasExplicitTime) {
    // 4c. Plain "3点", "三点半"
    const plainOclockRegex = new RegExp(`${hourPat}点${minPat}?(?:分)?`, 'g');
    let poMatch: RegExpExecArray | null;
    while ((poMatch = plainOclockRegex.exec(input)) !== null) {
      if (overlapsAny(matchedSpans, poMatch.index, poMatch.index + poMatch[0].length)) continue;
      const h = parseChineseOrArabicNum(poMatch[1]);
      if (h !== null && h <= 23) {
        startHour = h;
        startMinute = parseMinuteToken(poMatch[2]);
        hasExplicitTime = true;
        matchedSpans.push({ start: poMatch.index, end: poMatch.index + poMatch[0].length, kind: 'time' });
        break;
      }
    }
  }

  // 4d. Standalone period word (e.g. "下午开会", "明天上午")
  const standalonePeriodRegex = /(上午|早晨|早上|清晨|中午|下午|傍晚|晚上|夜里|半夜|凌晨)/g;
  let saMatch: RegExpExecArray | null;
  while ((saMatch = standalonePeriodRegex.exec(input)) !== null) {
    if (overlapsAny(matchedSpans, saMatch.index, saMatch.index + saMatch[0].length)) continue;
    const p = saMatch[1];
    if (!hasExplicitTime) {
      if (/(上午|早晨|早上|清晨)/.test(p)) startHour = 10;
      else if (/中午/.test(p)) startHour = 12;
      else if (/下午/.test(p)) startHour = 15;
      else if (/(晚上|傍晚|夜里)/.test(p)) startHour = 20;
      else if (/(凌晨|半夜)/.test(p)) startHour = 8;
    }
    matchedSpans.push({ start: saMatch.index, end: saMatch.index + saMatch[0].length, kind: 'time' });
  }

  // Also capture standalone generic week/time tokens for title cleaning if not already matched
  const extraTempRegex = /(这周|本周|下周|上周|周末|工作日)/g;
  let etMatch: RegExpExecArray | null;
  while ((etMatch = extraTempRegex.exec(input)) !== null) {
    if (!overlapsAny(matchedSpans, etMatch.index, etMatch.index + etMatch[0].length)) {
      matchedSpans.push({ start: etMatch.index, end: etMatch.index + etMatch[0].length, kind: 'day' });
    }
  }

  // If explicit time was provided without a date, assume today (or tomorrow if already passed)
  if (!hasDate && hasExplicitTime) {
    hasDate = true;
    const candidateMs = wallClockToEpochMs(targetYear, targetMonth, targetDay, startHour, startMinute, 0, tzOffset);
    if (candidateMs < nowMs) {
      const nextParts = getWallClockParts(candidateMs + DAY_MS, tzOffset);
      targetYear = nextParts.year;
      targetMonth = nextParts.month;
      targetDay = nextParts.day;
    }
  }

  const cleanTitle = cleanTaskTitle(input, matchedSpans);

  if (isFuzzyLongTerm && !hasDate) {
    return {
      hasDate: false,
      hasExplicitTime: false,
      hasTimeRange: false,
      dueDate: '长期规划',
      matchedSpans,
      cleanTitle
    };
  }

  if (!hasDate) {
    return {
      hasDate: false,
      hasExplicitTime,
      hasTimeRange,
      matchedSpans,
      cleanTitle
    };
  }

  const startTimestamp = wallClockToEpochMs(targetYear, targetMonth, targetDay, startHour, startMinute, 0, tzOffset);
  let endTimestamp: number | undefined;
  if (hasTimeRange && endHour !== null && endMinute !== null) {
    let endMs = wallClockToEpochMs(targetYear, targetMonth, targetDay, endHour, endMinute, 0, tzOffset);
    if (endMs < startTimestamp) {
      endMs += DAY_MS;
    }
    endTimestamp = endMs;
    durationMinutes = Math.max(15, Math.round((endTimestamp - startTimestamp) / 60000));
  }

  return {
    hasDate: true,
    hasExplicitTime,
    hasTimeRange,
    startTimestamp,
    endTimestamp,
    durationMinutes,
    dueDate: formatRelativeDueLabel(startTimestamp, nowMs, tzOffset, endTimestamp),
    dueDateIso: formatIsoWithOffset(startTimestamp, tzOffset),
    dueTimestamp: startTimestamp,
    matchedSpans,
    cleanTitle
  };
}

/**
 * Clean task title by removing #tags, exact matched temporal spans (plus adjacent temporal connectors),
 * and conversational reminder prefixes.
 */
export function cleanTaskTitle(
  rawText: string,
  matchedTemporalSpans?: TemporalSpan[]
): string {
  if (!rawText || !rawText.trim()) return '待办事项';

  const spans = matchedTemporalSpans
    ? [...matchedTemporalSpans]
    : parseChineseDateTime(rawText).matchedSpans;

  // Replace matched temporal spans from right to left using index slicing
  const sortedSpans = [...spans].sort((a, b) => b.start - a.start);
  let clean = rawText;
  for (const span of sortedSpans) {
    if (span.start < 0 || span.end > clean.length || span.start >= span.end) continue;
    let before = clean.slice(0, span.start);
    let after = clean.slice(span.end);

    // Strip dangling temporal connectors & trailing action verbs (e.g. "每天20点完成", "19点前完成" -> strip "完成")
    // ONLY when immediately adjacent to the stripped span and not followed by an object (e.g. "今天完成接口文档" keeps "完成接口文档")
    after = after.replace(
      /^(?:之前要|之后要|前要|后要|之前|之后|左右|截至|截止|开始|前|后|的)?\s*(?:要|需要|必须|务必|记得)?\s*(?:完成|做完|搞定|结束|截止|提醒我|提醒一下|提醒|执行|处理|打卡)(?=$|[，,。！!？?；;、\s])/,
      ''
    );
    after = after.replace(/^(?:之前要|之后要|前要|后要|之前|之后|左右|截至|截止|开始|前|后|的)/, '');
    before = before.replace(/(?:在|于)$/, '').replace(/[，,、]+$/, '');

    clean = `${before} ${after}`;
  }

  // Remove #tags and English temporal phrases
  clean = clean
    .replace(/#([\u4e00-\u9fa5\w-]+)/g, '')
    .replace(/\b(?:today|tomorrow|yesterday|tonight|next week|this week|at \d{1,2}(?::\d{2})?\s*(?:am|pm)?|before \d{1,2}(?::\d{2})?)\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();

  // Iteratively strip conversational filler prefixes, dangling trailing action verbs, & boundary punctuation
  let prev = '';
  while (prev !== clean) {
    prev = clean;
    clean = clean
      .replace(/^(?:随时|记得要|记得|别忘了|别忘记|请记得|一定要|务必|必须|提醒我|提醒一下|提醒|帮我|请帮我|麻烦|请|想要|想去|打算|准备要|计划|需要|快去|帮|去)\s*/, '')
      .replace(/[，,。：:；;\s]+(?:完成|做完|搞定|截止|提醒我|提醒)$/, '')
      .replace(/^[，,。：:；;\s\-_/、~～]+|[，,。：:；;\s\-_/、~～]+$/g, '')
      .trim();
  }

  if (clean.length >= 2) {
    return clean;
  }

  const fallback = rawText.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim();
  return fallback || '待办事项';
}

/**
 * High-precision Subject & System Entity Extractor.
 * Identifies explicit core subjects, systems, platforms, middleware, projects, and apps.
 */
export function extractSubjectEntities(text: string): string[] {
  if (!text) return [];
  const entities: string[] = [];

  const leadingNoise = /^(?:(?:\d+|[一二三四五六七八九十]+)?点(?:半|\d+分?)?|半|上午|下午|晚上|早晨|早上|中午|夜里|今天|明天|后天|这周|本周|下周|周[一二三四五六日天1-7]|按照|按|通过|使用|优化|修复|排查|升级|更新|核对|配置|处理|推进|搭建|重构|迁移|同步|对接|编写|撰写|检查|巡检|修改|完善|维护|接入|开发|测试|梳理|评估|设计|部署|上线|发布|管理|监控|查询|导出|录入|提交|复核|调优|开|参加|组织|准备|在|从|到|把|将|给|对|向|和|跟|与|于|，|,)+/g;

  const addEntity = (candidate: string) => {
    if (!candidate) return;
    let clean = candidate.trim().replace(/^[#@\[【（("']+|[#@\]】）)"']+$/g, '');

    if (/(从|到|在|给|向|对于)/.test(clean)) {
      const parts = clean.split(/(?:从|到|在|给|向|对于)/);
      clean = parts[parts.length - 1];
    }

    clean = clean.replace(leadingNoise, '').trim();
    if (clean.length < 2 || clean.length > 12) return;

    const noiseWords = [
      '这个系统', '某个系统', '相关系统', '业务系统', '整个系统', '各个系统', '当前系统', '该系统', '此系统',
      '这个平台', '某个平台', '相关平台', '整个平台', '当前平台', '该平台',
      '中心', '系统', '平台', '服务', '模块', '应用', '项目', '计划', '任务', '事项', '网关', '底座', '组件', '引擎'
    ];
    if (noiseWords.includes(clean)) return;
    if (!entities.includes(clean)) entities.push(clean);
  };

  // 1. Quoted / Bracketed entities
  const bracketRegex = /[【「“"']([^【】「」“”"'\s]{2,12})[】」”"']/g;
  let bMatch;
  while ((bMatch = bracketRegex.exec(text)) !== null) {
    addEntity(bMatch[1]);
  }

  // 2. English / Acronym System & Platform combinations
  const engSysRegex = /(?:^|[^a-zA-Z0-9])([A-Za-z0-9_-]{2,10}(?:系统|平台|服务|中心|模块|引擎|网关|底座|集群|组件|后台|前台|流水线|数据库|中台|应用|客户端|小程序|SDK|API))/g;
  let esMatch;
  while ((esMatch = engSysRegex.exec(text)) !== null) {
    addEntity(esMatch[1]);
  }

  // 3. Known enterprise acronyms
  const acronyms = [/(?:^|[^a-zA-Z0-9])(CRM|OA|ERP|WMS|MES|BI|CDP|TMS|POS|SSO|CMS|PLM|SCM|BPM)(?:[^a-zA-Z0-9]|$)/gi];
  for (const ac of acronyms) {
    let aMatch;
    while ((aMatch = ac.exec(text)) !== null) {
      addEntity(`${aMatch[1].toUpperCase()}系统`);
    }
  }

  // 4. Tech stack, Cloud, Database & Middleware subjects
  const techEntities = [
    'Kubernetes', 'K8s', 'Docker', 'Redis', 'MySQL', 'PostgreSQL', 'PgSQL', 'MongoDB',
    'Elasticsearch', 'Kafka', 'RabbitMQ', 'RocketMQ', 'Nginx', 'Kong', 'APISIX',
    'GitHub', 'GitLab', 'Jenkins', 'Linux', 'Apollo', 'Nacos', 'Dubbo',
    'Prometheus', 'Grafana', 'Flink', 'Spark', 'Hadoop', 'Hive', 'ClickHouse',
    '阿里云', '腾讯云', '华为云', 'AWS', 'Azure'
  ];
  for (const tech of techEntities) {
    const escaped = tech.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(?:^|[^a-zA-Z0-9])${escaped}(?:[^a-zA-Z0-9]|$)`, 'i');
    if (regex.test(text)) {
      addEntity(tech);
    }
  }

  // 5. Ecosystem & Collaboration Products
  const ecosystemEntities = [
    '飞书', '企业微信', '钉钉', '微信小程序', '小程序', '微信公众号', '公众号', '支付宝'
  ];
  for (const eco of ecosystemEntities) {
    if (text.includes(eco)) {
      addEntity(eco);
    }
  }

  // 6. Chinese System / Platform / Center / Middleware Nouns
  const cnSysRegex = /([\u4e00-\u9fa5]{2,8}(?:系统|平台|中台|服务|中心|模块|引擎|网关|后台|前台|底座|组件|流水线|数据库|数据仓库|应用|客户端|小程序|官网|门户|知识库|开放平台))/g;
  let cnMatch;
  while ((cnMatch = cnSysRegex.exec(text)) !== null) {
    addEntity(cnMatch[1]);
  }

  // 7. Projects, Campaigns and Initiatives
  const projectRegex = /([\u4e00-\u9fa5a-zA-Z0-9]{2,8}(?:项目|计划|重构|迁移|专项|大促|版本|迭代))/g;
  let pMatch;
  while ((pMatch = projectRegex.exec(text)) !== null) {
    addEntity(pMatch[1]);
  }

  const filtered = entities.filter(ent => {
    return !entities.some(other => other !== ent && other.includes(ent));
  });

  return filtered.slice(0, 2);
}

/**
 * Extract 1-2 prominent domain nouns / action phrases from raw input to serve as candidate tags.
 */
export function extractDomainKeywords(text: string): string[] {
  if (!text) return [];
  const cleaned = cleanTaskTitle(text);

  const domainPatterns = [
    /(商务谈判|客户沟通|合同签署|商务合作|合作洽谈|招投标|数据同步|接口联调|慢SQL|死锁|性能优化|熔断降级|鉴权认证|黑名单|告警排查|报表导出|凭证核对|用例编写|灰度发布|容灾演练|对账单|漏洞修复|跨域配置|证书更新|网络抖动|集群扩容|备份恢复|权限配置|审批流|单点登录|打卡考勤|结算流程|购物车|组织架构|需求评审|方案设计|架构设计|代码审查|发版跟进|业务复盘|转正答辩|绩效面谈|架构评审|技术选型|采购审批|财务报销)/,
    /(支付|订单|网关|中台|供应链|结算|机房|服务器|云资源|预算|用例|架构|合同|发票|论文|体检|机票|疫苗|租房|财报|专利)(改造|评审|排查|重构|申报|采购|迁移|比价|审批|测试|核算|检查|预订|同步|对接|接种|缴纳|编写|申请|谈判)?/,
    /(方案|报告|调研|规划|复盘|总结|分享|面试|答辩|汇报)([a-zA-Z\u4e00-\u9fa5]{2,4})?/
  ];

  const results: string[] = [];
  for (const pat of domainPatterns) {
    const match = cleaned.match(pat);
    if (match && match[0] && match[0].length >= 2) {
      if (!results.includes(match[0])) {
        results.push(match[0]);
      }
    }
  }

  return results.slice(0, 2);
}

/**
 * Legacy compatibility wrapper around cleanTaskTitle.
 */
export function buildDynamicTitleCriteria(rawText: string): {
  criteria: Record<string, string>;
  defaultTitle: string;
} {
  const defaultTitle = cleanTaskTitle(rawText);
  return {
    criteria: {
      [defaultTitle]: '推荐核心标题：准确完整表达核心动作与目标事项'
    },
    defaultTitle
  };
}
