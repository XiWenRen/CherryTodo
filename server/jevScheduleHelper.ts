/**
 * Schedule awareness and dynamic criteria builder for TypeSafe Jev System One
 */

export interface ScheduledTaskSummary {
  id?: string;
  title: string;
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number; // e.g. cherryClock or default 45 min
}

import {
  extractSubjectEntities,
  extractDomainKeywords,
  buildDynamicTitleCriteria
} from '../src/shared/nlp/index.js';
import {
  DEFAULT_TZ_OFFSET_MINUTES,
  getWallClockParts,
  isSameCalendarDayTz,
  normalizeTzOffsetMinutes,
  pad2
} from '../src/shared/time/index.js';

export {
  extractSubjectEntities,
  extractDomainKeywords,
  buildDynamicTitleCriteria
};

export interface EvolvingTag {
  name: string;
  usageCount: number;
  lastUsedAt: number;
  origin: 'user_created' | 'jev_minted' | 'seed';
}

/**
 * Personal Evolving Tag Ledger:
 * Automatically mints, tracks, ranks, and converges user personal tags over time
 * without requiring manual configuration or cold-start static dictionaries.
 */
export class PersonalTagLedger {
  private tags: Map<string, EvolvingTag> = new Map();

  constructor(initialTags?: (string | EvolvingTag)[]) {
    if (Array.isArray(initialTags)) {
      for (const t of initialTags) {
        if (typeof t === 'string') {
          this.recordTagUsage(t, 'seed');
        } else if (t && t.name) {
          this.tags.set(t.name, { ...t });
        }
      }
    }
  }

  recordTagUsage(name: string, origin: 'user_created' | 'jev_minted' | 'seed' = 'jev_minted'): string {
    const clean = name.trim().replace(/^#/, '');
    if (!clean || clean.length < 2 || clean.length > 15 || clean === '常规待办') return clean;

    // Fuzzy deduplication / canonicalization (e.g. CRM vs CRM系统)
    const targetKey = this.findCanonicalKey(clean) || clean;

    const existing = this.tags.get(targetKey);
    if (existing) {
      existing.usageCount += 1;
      existing.lastUsedAt = Date.now();
    } else {
      // Memory protection: cap at 200 tags per ledger, evict least used if exceeded
      if (this.tags.size >= 200) {
        let lowestKey: string | null = null;
        let lowestScore = Infinity;
        for (const [k, v] of this.tags.entries()) {
          const score = v.usageCount * 1000 + v.lastUsedAt / 1000000;
          if (score < lowestScore) {
            lowestScore = score;
            lowestKey = k;
          }
        }
        if (lowestKey) this.tags.delete(lowestKey);
      }

      this.tags.set(targetKey, {
        name: targetKey,
        usageCount: 1,
        lastUsedAt: Date.now(),
        origin
      });
    }
    return targetKey;
  }

  private findCanonicalKey(candidate: string): string | null {
    if (this.tags.has(candidate)) return candidate;
    for (const key of this.tags.keys()) {
      if (key === `${candidate}系统` || candidate === `${key}系统`) {
        return key.length >= candidate.length ? key : candidate;
      }
    }
    return null;
  }

  getTopCandidates(inputText: string, maxLimit = 8): string[] {
    const entries = Array.from(this.tags.values());
    if (entries.length === 0) return [];

    const scored = entries.map(item => {
      let score = item.usageCount * 10;
      if (inputText && inputText.includes(item.name)) {
        score += 1000; // Directly mentioned in current text
      }
      return { item, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, maxLimit).map(s => s.item.name);
  }

  getAllTags(): EvolvingTag[] {
    return Array.from(this.tags.values()).sort((a, b) => b.usageCount - a.usageCount);
  }

  getStats(): { totalTags: number; totalUsages: number; topTags: string[] } {
    const all = this.getAllTags();
    const totalUsages = all.reduce((sum, t) => sum + t.usageCount, 0);
    return {
      totalTags: all.length,
      totalUsages,
      topTags: all.slice(0, 8).map(t => `${t.name}(${t.usageCount})`)
    };
  }

  clear(): void {
    this.tags.clear();
  }
}

// User-scoped tag ledger cache to prevent cross-tenant contamination
const MAX_CACHED_USER_LEDGERS = 500;
const userLedgers = new Map<string, PersonalTagLedger>();

export function getPersonalTagLedger(userId: string = 'default'): PersonalTagLedger {
  const safeId = (userId && typeof userId === 'string' && userId.trim()) ? userId.trim() : 'default';
  let ledger = userLedgers.get(safeId);
  if (!ledger) {
    if (userLedgers.size >= MAX_CACHED_USER_LEDGERS) {
      const oldestKey = userLedgers.keys().next().value;
      if (oldestKey && oldestKey !== 'default') {
        userLedgers.delete(oldestKey);
      }
    }
    ledger = new PersonalTagLedger();
    userLedgers.set(safeId, ledger);
  }
  return ledger;
}

export const globalTagLedger = getPersonalTagLedger('default');

/**
 * Compose dynamic matter_tag criteria merging user tag ledger,
 * pre-extracted subject entities, domain keywords, and baseline fallbacks.
 */
export function buildDynamicTagCriteria(
  userTags?: string[],
  text: string = '',
  ledgerOrUserId: PersonalTagLedger | string = 'default'
): Record<string, string> {
  const ledger = typeof ledgerOrUserId === 'string' 
    ? getPersonalTagLedger(ledgerOrUserId) 
    : (ledgerOrUserId || globalTagLedger);
  const criteria: Record<string, string> = {};

  // 1. Core Subject / System Entities dynamically mined from current text (Highest Priority)
  const subjectEntities = extractSubjectEntities(text);
  for (const ent of subjectEntities) {
    if (!criteria[ent] && Object.keys(criteria).length < 3) {
      criteria[ent] = `【文本核心主体】任务明确提及的「${ent}」系统、平台或项目主体`;
    }
  }

  // 2. Domain Action Keywords extracted from current text
  const domainKws = extractDomainKeywords(text);
  for (const kw of domainKws) {
    if (!criteria[kw] && Object.keys(criteria).length < 5) {
      criteria[kw] = `【核心业务动作】与「${kw}」直接相关的业务事项或执行动作`;
    }
  }

  // 3. Explicit user-specific custom tags that are relevant or frequently used (cap at 3)
  if (Array.isArray(userTags)) {
    const relevantUserTags = userTags
      .map(t => (typeof t === 'string' ? t.trim().replace(/^#/, '') : ''))
      .filter(clean => clean.length >= 2 && clean !== '常规待办')
      .sort((a, b) => {
        const aHit = text.includes(a) ? 1 : 0;
        const bHit = text.includes(b) ? 1 : 0;
        return bHit - aHit;
      });
    for (const clean of relevantUserTags.slice(0, 3)) {
      ledger.recordTagUsage(clean, 'user_created');
      if (!criteria[clean] && Object.keys(criteria).length < 7) {
        criteria[clean] = `【用户已有标签】用户历史使用的个人标签「${clean}」`;
      }
    }
  }

  // 4. High-frequency / relevant tags from user's evolving ledger (only if directly relevant or small cap)
  const ledgerTop = ledger.getTopCandidates(text, 3);
  for (const tag of ledgerTop) {
    if (!criteria[tag] && Object.keys(criteria).length < 8) {
      criteria[tag] = `【常用业务标签】个人标签库高频分类「${tag}」`;
    }
  }

  // 5. Clean universal domain buckets so Jev always has accurate semantic targets
  const universalDomains: Record<string, string> = {
    '商务合作': '商务谈判、客户沟通、合同签署、招投标与商务合作',
    '会议沟通': '团队会议、方案评审、对齐沟通、面试与汇报',
    '产品研发': '需求设计、代码开发、架构方案、测试验收与上线发版',
    '运维排查': '线上告警、故障排查、服务器数据库与基础设施维护',
    '财务行政': '报销发票、预算审批、采购比价与行政流程',
    '医疗健康': '医院挂号、体检、看牙就医、健身运动与健康管理',
    '学习成长': '读书写作、外语备考、课程学习与技能提升',
    '生活日常': '购物采买、快递寄取、水电缴费与日常生活事务',
    '常规待办': '其他未明确归类的常规工作或日常事项'
  };

  for (const [tag, desc] of Object.entries(universalDomains)) {
    if (!criteria[tag] && Object.keys(criteria).length < 13) {
      criteria[tag] = desc;
    }
  }

  return criteria;
}

/**
 * Builds schedule context and dynamic target_hour criteria that marks conflicts and highlights free windows.
 */
export function buildScheduleContextAndHourCriteria(
  todayTasks?: ScheduledTaskSummary[],
  rawText: string = '',
  referenceDate: Date = new Date(),
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): {
  enrichedState: string;
  targetHourCriteria: Record<string, string>;
  freeWindowSummary: string;
} {
  const nowMs = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate.getTime()
    : Date.now();
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const pad = pad2;
  const nowParts = getWallClockParts(nowMs, tzOffset);
  const currentHour = nowParts.hour;
  const currentMinute = nowParts.minute;
  const nowStr = `${pad2(currentHour)}:${pad2(currentMinute)}`;

  // Parse occupied intervals for today
  const occupiedSlots: { startMin: number; endMin: number; title: string; label: string }[] = [];

  if (Array.isArray(todayTasks)) {
    for (const task of todayTasks) {
      if (!task || !task.title) continue;

      let startH: number | null = null;
      let startM = 0;

      // Extract hour from dueTimestamp or dueDateIso or dueDate string
      if (task.dueTimestamp) {
        if (isSameCalendarDayTz(task.dueTimestamp, nowMs, tzOffset)) {
          const tp = getWallClockParts(task.dueTimestamp, tzOffset);
          startH = tp.hour;
          startM = tp.minute;
        }
      } else if (task.dueDateIso) {
        const parsedMs = Date.parse(task.dueDateIso);
        if (!Number.isNaN(parsedMs) && isSameCalendarDayTz(parsedMs, nowMs, tzOffset)) {
          const tp = getWallClockParts(parsedMs, tzOffset);
          startH = tp.hour;
          startM = tp.minute;
        }
      } else if (task.dueDate && task.dueDate.includes(':')) {
        const match = /(\d{1,2})[:：](\d{2})/.exec(task.dueDate);
        if (match) {
          startH = parseInt(match[1], 10);
          startM = parseInt(match[2], 10);
        }
      }

      if (startH !== null) {
        const duration = task.durationMinutes || 45;
        const startTotalMin = startH * 60 + startM;
        const endTotalMin = startTotalMin + duration;
        const endH = Math.floor(endTotalMin / 60);
        const endM = endTotalMin % 60;
        const label = `${pad(startH)}:${pad(startM)} - ${pad(endH)}:${pad(endM)}`;

        occupiedSlots.push({
          startMin: startTotalMin,
          endMin: endTotalMin,
          title: task.title,
          label
        });
      }
    }
  }

  // Sort occupied slots by start time
  occupiedSlots.sort((a, b) => a.startMin - b.startMin);

  // Compute free windows between 09:00 and 21:00
  const workDayStartMin = Math.max(9 * 60, currentHour * 60 + currentMinute); // from now or 9am
  const workDayEndMin = 21 * 60; // 21:00

  const freeWindows: string[] = [];
  let pointerMin = workDayStartMin;

  for (const slot of occupiedSlots) {
    if (slot.endMin <= pointerMin) continue;
    if (slot.startMin > pointerMin + 20) {
      // Free window before this slot
      const wStartH = Math.floor(pointerMin / 60);
      const wStartM = pointerMin % 60;
      const wEndH = Math.floor(slot.startMin / 60);
      const wEndM = slot.startMin % 60;
      freeWindows.push(`${pad(wStartH)}:${pad(wStartM)} - ${pad(wEndH)}:${pad(wEndM)}`);
    }
    pointerMin = Math.max(pointerMin, slot.endMin);
  }

  if (pointerMin < workDayEndMin) {
    const wStartH = Math.floor(pointerMin / 60);
    const wStartM = pointerMin % 60;
    freeWindows.push(`${pad(wStartH)}:${pad(wStartM)} - 21:00`);
  }

  const freeWindowSummary = freeWindows.length > 0 ? freeWindows.join('、') : '今日暂无充裕空闲';

  // Build target_hour criteria with conflict badges
  const targetHourCriteria: Record<string, string> = {};
  const standardHours = [
    { hour: 8, key: '08:00' },
    { hour: 9, key: '09:00' },
    { hour: 10, key: '10:00' },
    { hour: 11, key: '11:00' },
    { hour: 12, key: '12:00' },
    { hour: 13, key: '13:00' },
    { hour: 14, key: '14:00' },
    { hour: 15, key: '15:00' },
    { hour: 16, key: '16:00' },
    { hour: 17, key: '17:00' },
    { hour: 18, key: '18:00' },
    { hour: 19, key: '19:00' },
    { hour: 20, key: '20:00' },
    { hour: 21, key: '21:00' },
    { hour: 22, key: '22:00' }
  ];

  let firstFreeWindowKey: string | null = null;

  for (const item of standardHours) {
    const slotMin = item.hour * 60;

    // 1. Is it in the past?
    if (item.hour < currentHour || (item.hour === currentHour && currentMinute > 25)) {
      targetHourCriteria[item.key] = `${item.key} (已过时，非推荐)`;
      continue;
    }

    // 2. Is it occupied by an existing task?
    const conflict = occupiedSlots.find(s => slotMin >= s.startMin && slotMin < s.endMin);
    if (conflict) {
      targetHourCriteria[item.key] = `${item.key} (已被「${conflict.title.slice(0, 10)}」占用，冲突)`;
      continue;
    }

    // 3. It is free!
    if (!firstFreeWindowKey) {
      firstFreeWindowKey = item.key;
      targetHourCriteria[item.key] = `${item.key} (首个充裕可用空闲窗口，强烈推荐优先排程)`;
    } else {
      targetHourCriteria[item.key] = `${item.key} (空闲时段，推荐排程)`;
    }
  }

  targetHourCriteria['未指定具体点钟'] = '全天任意时刻灵活处理，无需固定特定钟点';

  // Compose enriched state string
  let enrichedState = rawText;
  if (occupiedSlots.length > 0) {
    const occupiedLines = occupiedSlots.map(s => `- ${s.label} [已占用] ${s.title}`).join('\n');
    enrichedState = `【当前时间基准】${nowParts.year}/${nowParts.month}/${nowParts.day} ${nowStr}\n【今日已有日程与占用】\n${occupiedLines}\n【今日可用空闲时段】\n${freeWindowSummary}\n\n【待排程新任务】\n用户输入: "${rawText}"`;
  }

  return {
    enrichedState,
    targetHourCriteria,
    freeWindowSummary
  };
}


