/**
 * Timezone-safe Wall-Clock & Historical Compatibility Utilities
 *
 * Shared across Node.js server (which may run in UTC, e.g. Vercel) and browser client.
 * `tzOffsetMinutes` follows `Date.prototype.getTimezoneOffset()` semantics:
 *   UTC+8 (Asia/Shanghai) => -480
 *   UTC                   => 0
 *   UTC-5                 => +300
 *
 * Formula:
 *   wallClockDate (in UTC fields) = new Date(epochMs - tzOffsetMinutes * 60_000)
 *   epochMs = Date.UTC(year, month - 1, day, hour, minute, second, 0) + tzOffsetMinutes * 60_000
 */

export const DEFAULT_TZ_OFFSET_MINUTES = -480; // Asia/Shanghai fallback when client offset is omitted
export const DAY_MS = 24 * 3600 * 1000;

export interface WallClockParts {
  year: number;
  month: number; // 1..12
  day: number; // 1..31
  hour: number; // 0..23
  minute: number; // 0..59
  second: number; // 0..59
  weekday: number; // 0..6 (0=Sun..6=Sat)
  isoWeekday: number; // 1..7 (1=Mon..7=Sun)
}

export function normalizeTzOffsetMinutes(
  val?: unknown,
  fallback: number = DEFAULT_TZ_OFFSET_MINUTES
): number {
  if (typeof val === 'number' && Number.isFinite(val)) {
    const rounded = Math.round(val);
    if (rounded >= -840 && rounded <= 840) {
      return rounded;
    }
  }
  return fallback;
}

export function getLocalTzOffsetMinutes(): number {
  return new Date().getTimezoneOffset();
}

export function getWallClockParts(
  epochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): WallClockParts {
  const offset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const shifted = new Date(epochMs - offset * 60_000);
  const weekday = shifted.getUTCDay();
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
    weekday,
    isoWeekday: weekday === 0 ? 7 : weekday
  };
}

export function wallClockToEpochMs(
  year: number,
  month: number, // 1..12
  day: number, // 1..31
  hour: number = 0,
  minute: number = 0,
  second: number = 0,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): number {
  const offset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  return Date.UTC(year, month - 1, day, hour, minute, second, 0) + offset * 60_000;
}

export function pad2(n: number): string {
  return String(Math.trunc(n)).padStart(2, '0');
}

export function formatOffsetSuffix(
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): string {
  const offset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  if (offset === 0) return 'Z';
  // getTimezoneOffset is -480 for +08:00, so sign is inverted
  const totalEastMin = -offset;
  const sign = totalEastMin >= 0 ? '+' : '-';
  const absMin = Math.abs(totalEastMin);
  const hh = pad2(Math.floor(absMin / 60));
  const mm = pad2(absMin % 60);
  return `${sign}${hh}:${mm}`;
}

export function formatIsoWithOffset(
  epochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): string {
  const offset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const p = getWallClockParts(epochMs, offset);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}${formatOffsetSuffix(offset)}`;
}

export function formatYmd(
  epochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): string {
  const p = getWallClockParts(epochMs, tzOffsetMinutes);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

export function getStartOfDayMs(
  epochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): number {
  const p = getWallClockParts(epochMs, tzOffsetMinutes);
  return wallClockToEpochMs(p.year, p.month, p.day, 0, 0, 0, tzOffsetMinutes);
}

export function getEndOfDayMs(
  epochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): number {
  return getStartOfDayMs(epochMs, tzOffsetMinutes) + DAY_MS - 1;
}

export function isSameCalendarDayTz(
  aEpochMs: number,
  bEpochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): boolean {
  const a = getWallClockParts(aEpochMs, tzOffsetMinutes);
  const b = getWallClockParts(bEpochMs, tzOffsetMinutes);
  return a.year === b.year && a.month === b.month && a.day === b.day;
}

export function calendarDayDiff(
  targetEpochMs: number,
  nowEpochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): number {
  const targetStart = getStartOfDayMs(targetEpochMs, tzOffsetMinutes);
  const nowStart = getStartOfDayMs(nowEpochMs, tzOffsetMinutes);
  return Math.round((targetStart - nowStart) / DAY_MS);
}

export function formatRelativeDueLabel(
  targetEpochMs: number,
  nowEpochMs: number,
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES,
  endEpochMs?: number
): string {
  const p = getWallClockParts(targetEpochMs, tzOffsetMinutes);
  const nowP = getWallClockParts(nowEpochMs, tzOffsetMinutes);
  const dayDiff = calendarDayDiff(targetEpochMs, nowEpochMs, tzOffsetMinutes);

  let dayLabel = '';
  if (dayDiff === 0) dayLabel = '今天';
  else if (dayDiff === 1) dayLabel = '明天';
  else if (dayDiff === 2) dayLabel = '后天';
  else if (dayDiff === -1) dayLabel = '昨天';
  else if (dayDiff === -2) dayLabel = '前天';
  else if (p.year === nowP.year) dayLabel = `${pad2(p.month)}-${pad2(p.day)}`;
  else dayLabel = `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;

  let timeLabel = `${pad2(p.hour)}:${pad2(p.minute)}`;
  if (typeof endEpochMs === 'number' && Number.isFinite(endEpochMs)) {
    const ep = getWallClockParts(endEpochMs, tzOffsetMinutes);
    timeLabel = `${timeLabel}-${pad2(ep.hour)}:${pad2(ep.minute)}`;
  }

  return `${dayLabel} ${timeLabel}`;
}

export function getDaysInMonth(year: number, month: number): number {
  // month is 1..12
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

const NAIVE_ISO_REGEX = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?$/;
const EXPLICIT_TZ_ISO_REGEX = /(Z|[+-]\d{2}:?\d{2})$/i;

/**
 * Historical data compatibility resolver:
 * Fixes tasks created under the old UTC-server bug where:
 *   - `dueDateIso` was a naive wall-clock string like "2026-12-03T18:00:00"
 *   - `dueTimestamp` was computed by a UTC server as 18:00 UTC (next day 02:00 in UTC+8!)
 *
 * Rules:
 * 1. If `dueDateIso` has an explicit timezone (`Z` or `±HH:MM`), trust `Date.parse(dueDateIso)`.
 * 2. If `dueDateIso` is naive (no tz suffix), interpret its wall-clock fields in `localTzOffsetMinutes`.
 *    - If `dueTimestamp` is absent, or if `dueTimestamp` matches `Date.parse(dueDateIso + 'Z')` (within 60s)
 *      while `localTzOffsetMinutes !== 0`, it was produced by the UTC server bug -> repair using `localMs`.
 *    - If `dueTimestamp` already matches `localMs` (within 60s), return `dueTimestamp`.
 * 3. Otherwise fall back to `dueTimestamp` if valid.
 * 4. Otherwise return `null` (caller can try parsing `dueDate` text).
 */
export function resolveCompatibleDueTimestamp(
  task: {
    dueDate?: string;
    dueDateIso?: string;
    dueTimestamp?: number;
    createdAt?: number;
  },
  localTzOffsetMinutes: number = getLocalTzOffsetMinutes()
): number | null {
  const offset = normalizeTzOffsetMinutes(localTzOffsetMinutes);
  const hasValidTs =
    typeof task.dueTimestamp === 'number' &&
    Number.isFinite(task.dueTimestamp) &&
    task.dueTimestamp > 0;

  if (task.dueDateIso && typeof task.dueDateIso === 'string') {
    const iso = task.dueDateIso.trim();
    if (EXPLICIT_TZ_ISO_REGEX.test(iso)) {
      const parsed = Date.parse(iso);
      if (!Number.isNaN(parsed)) {
        return parsed;
      }
    } else {
      const m = NAIVE_ISO_REGEX.exec(iso);
      if (m) {
        const y = parseInt(m[1], 10);
        const mo = parseInt(m[2], 10);
        const d = parseInt(m[3], 10);
        const hh = parseInt(m[4], 10);
        const mm = parseInt(m[5], 10);
        const ss = m[6] ? parseInt(m[6], 10) : 0;

        const localMs = wallClockToEpochMs(y, mo, d, hh, mm, ss, offset);
        if (!hasValidTs) {
          return localMs;
        }
        const utcMs = Date.UTC(y, mo - 1, d, hh, mm, ss, 0);
        const ts = task.dueTimestamp as number;
        // Detect UTC-server bug: stored timestamp equals UTC interpretation of the naive ISO string
        if (offset !== 0 && Math.abs(ts - utcMs) < 60_000 && Math.abs(ts - localMs) >= 60_000) {
          return localMs;
        }
        return ts;
      }
    }
  }

  if (hasValidTs) {
    return task.dueTimestamp as number;
  }

  return null;
}
