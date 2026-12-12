/**
 * Jev Decision Model & Natural Language Parsing Utilities
 * Powered by TypeSafe Jev Decision Logic & Vercel AI Gateway
 */

import {
  TaskCategory,
  JevDecision,
  TaskItem,
  JevCleanupItem,
  JevDuplicateCheckResult,
  AiProviderType,
  GeminiModelId,
  OrganizePlanResponse
} from '../types';
import { extractSubjectEntities, parseChineseDateTime, cleanTaskTitle, parseChineseOrArabicNum } from '../shared/nlp/index.js';
import {
  formatIsoWithOffset,
  getLocalTzOffsetMinutes,
  getWallClockParts,
  resolveCompatibleDueTimestamp,
  wallClockToEpochMs
} from '../shared/time/index.js';
import {
  buildRecurrenceDueFields,
  computeNextOccurrence,
  parseChineseRecurrence
} from '../shared/recurrence/index.js';
export type { JevDecision };
export { extractSubjectEntities, parseChineseDateTime, cleanTaskTitle };

function maskApiKey(key?: string): string {
  if (!key) return '(未配置)';
  if (key.length <= 16) return '******';
  return `${key.slice(0, 10)}...${key.slice(-6)}`;
}

export const parseChineseOrArabicHour = parseChineseOrArabicNum;

/**
 * Matches hour and minute from strings supporting both Arabic digits and Chinese numerals
 * e.g. 下午3点, 下午三点, 16:00, 早上8点半, 晚上八点, 4点, 下午1-2点
 */
export const matchHoursMins = (str: string): { hour: number; minute: number } | null => {
  const parsed = parseChineseDateTime(str);
  if (parsed.hasExplicitTime && parsed.dueTimestamp) {
    const d = new Date(parsed.dueTimestamp);
    return { hour: d.getHours(), minute: d.getMinutes() };
  }
  return null;
};

/**
 * Natural language date/time parser (delegates to shared deterministic Chinese NLP engine)
 */
export function extractDateTime(input: string, referenceDate: Date = new Date()): {
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
  cleanTitle: string;
} {
  const parsed = parseChineseDateTime(input, referenceDate);
  if (!parsed.hasDate && parsed.dueDate !== '长期规划') {
    return { cleanTitle: parsed.cleanTitle };
  }
  return {
    dueDate: parsed.dueDate,
    dueDateIso: parsed.dueDateIso,
    dueTimestamp: parsed.dueTimestamp,
    durationMinutes: parsed.durationMinutes,
    cleanTitle: parsed.cleanTitle
  };
}

export interface FormattedDueDate {
  hasDueDate: boolean;
  displayDate: string; // Dynamic relative or calendar string e.g. "昨天 14:00", "今天 14:00", "明天 10:00"
  fullExactDate: string; // Full concrete timestamp e.g. "2026-09-22 14:00"
  isOverdue: boolean;
  diffHours: number;
  colorClass: string;
  dotClass: string;
  relativeDesc: string; // e.g. "已逾期 20h", "已逾期 1天", "30分钟内", "今日稍晚"
  concreteTimestamp?: number;
}

/**
 * Dynamically formats a task's due date relative to the current live time.
 * If a task was due yesterday at 14:00, it dynamically displays as "昨天 14:00" with "已逾期 20h",
 * never statically stuck on "今天 14:00".
 */
export function formatDynamicDueDate(
  task: {
    dueDate?: string;
    dueDateIso?: string;
    dueTimestamp?: number;
    createdAt?: number;
  },
  referenceNow: Date = new Date()
): FormattedDueDate {
  if (!task.dueDate && !task.dueDateIso && !task.dueTimestamp) {
    return {
      hasDueDate: false,
      displayDate: '',
      fullExactDate: '',
      isOverdue: false,
      diffHours: 0,
      colorClass: 'text-[var(--text-sub)]',
      dotClass: 'bg-[var(--text-faint)]',
      relativeDesc: ''
    };
  }

  // 1. Resolve concrete target timestamp (with historical UTC-offset compatibility fix)
  let dueMs: number | null = resolveCompatibleDueTimestamp(task, referenceNow.getTimezoneOffset());

  // 2. If dueMs still not found, check task.dueDate
  if (!dueMs && task.dueDate) {
    // If it's pure fuzzy planning text like "下个月" / "下半年" / "稍后规划" / "长期"
    if (/(下个月|下半年|明年|稍后规划|规划中|待定|长期)/.test(task.dueDate)) {
      return {
        hasDueDate: true,
        displayDate: task.dueDate,
        fullExactDate: '规划中无具体时间',
        isOverdue: false,
        diffHours: 9999,
        colorClass: 'text-[var(--text-sub)]',
        dotClass: 'bg-[var(--text-faint)]',
        relativeDesc: ''
      };
    }

    // Try parsing task.dueDate using task.createdAt as reference if available
    const refDate = task.createdAt ? new Date(task.createdAt) : referenceNow;
    const parsed = extractDateTime(task.dueDate, refDate);
    if (parsed.dueTimestamp) {
      dueMs = parsed.dueTimestamp;
    }
  }

  if (!dueMs) {
    return {
      hasDueDate: true,
      displayDate: task.dueDate || '',
      fullExactDate: task.dueDate || '',
      isOverdue: false,
      diffHours: 0,
      colorClass: 'text-[var(--text-sub)]',
      dotClass: 'bg-[var(--text-faint)]',
      relativeDesc: ''
    };
  }

  // 3. We have a concrete dueMs! Calculate dynamic relative text against referenceNow
  const targetDate = new Date(dueMs);
  const nowMs = referenceNow.getTime();
  const diffHours = (dueMs - nowMs) / (1000 * 60 * 60);

  const pad = (n: number) => n.toString().padStart(2, '0');
  const y = targetDate.getFullYear();
  const m = targetDate.getMonth() + 1;
  const d = targetDate.getDate();
  const hh = pad(targetDate.getHours());
  const mm = pad(targetDate.getMinutes());
  const rangeSuffixMatch = task.dueDate ? /\d{1,2}:\d{2}(-\d{1,2}:\d{2})/.exec(task.dueDate) : null;
  const timeStr = rangeSuffixMatch ? `${hh}:${mm}${rangeSuffixMatch[1]}` : `${hh}:${mm}`;

  const targetDayStart = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate()).getTime();
  const nowDayStart = new Date(referenceNow.getFullYear(), referenceNow.getMonth(), referenceNow.getDate()).getTime();
  const dayDiff = Math.round((targetDayStart - nowDayStart) / (24 * 3600 * 1000));

  let dynamicDay = '';
  if (dayDiff === 0) {
    dynamicDay = `今天 ${timeStr}`;
  } else if (dayDiff === 1) {
    dynamicDay = `明天 ${timeStr}`;
  } else if (dayDiff === 2) {
    dynamicDay = `后天 ${timeStr}`;
  } else if (dayDiff === -1) {
    dynamicDay = `昨天 ${timeStr}`;
  } else if (dayDiff === -2) {
    dynamicDay = `前天 ${timeStr}`;
  } else if (y === referenceNow.getFullYear()) {
    dynamicDay = `${m}月${d}日 ${timeStr}`;
  } else {
    dynamicDay = `${y}年${m}月${d}日 ${timeStr}`;
  }

  const fullExactDate = `${y}-${pad(m)}-${pad(d)} ${timeStr}`;

  // 4. Determine status & overdue
  if (diffHours < 0) {
    const hoursPast = Math.abs(diffHours);
    let desc = '';
    if (hoursPast >= 48) {
      desc = `已逾期 ${Math.floor(hoursPast / 24)}天`;
    } else if (hoursPast >= 24) {
      desc = '已逾期 1天';
    } else if (hoursPast >= 1) {
      desc = `已逾期 ${Math.round(hoursPast)}h`;
    } else {
      const minsPast = Math.max(1, Math.round(hoursPast * 60));
      desc = `已逾期 ${minsPast}m`;
    }
    return {
      hasDueDate: true,
      displayDate: dynamicDay,
      fullExactDate,
      isOverdue: true,
      diffHours,
      colorClass: 'text-rose-500 font-medium',
      dotClass: 'bg-rose-500',
      relativeDesc: desc,
      concreteTimestamp: dueMs
    };
  }

  if (diffHours <= 2) {
    const mins = Math.max(1, Math.round(diffHours * 60));
    return {
      hasDueDate: true,
      displayDate: dynamicDay,
      fullExactDate,
      isOverdue: false,
      diffHours,
      colorClass: 'text-amber-500 font-medium',
      dotClass: 'bg-amber-500',
      relativeDesc: `${mins}分钟内`,
      concreteTimestamp: dueMs
    };
  }

  if (diffHours <= 12) {
    return {
      hasDueDate: true,
      displayDate: dynamicDay,
      fullExactDate,
      isOverdue: false,
      diffHours,
      colorClass: 'text-sky-400 font-normal',
      dotClass: 'bg-sky-400',
      relativeDesc: '今日稍晚',
      concreteTimestamp: dueMs
    };
  }

  if (diffHours <= 48) {
    return {
      hasDueDate: true,
      displayDate: dynamicDay,
      fullExactDate,
      isOverdue: false,
      diffHours,
      colorClass: 'text-emerald-400/90 font-normal',
      dotClass: 'bg-emerald-400',
      relativeDesc: '近两天',
      concreteTimestamp: dueMs
    };
  }

  return {
    hasDueDate: true,
    displayDate: dynamicDay,
    fullExactDate,
    isOverdue: false,
    diffHours,
    colorClass: 'text-[var(--text-sub)]',
    dotClass: 'bg-[var(--text-faint)]',
    relativeDesc: '',
    concreteTimestamp: dueMs
  };
}

/**
 * Extract explicit #tags from input, or fall back to core subject entities.
 * Granular semantic tag generation is delegated to the structured LLM backend.
 */
export function extractFlomoTags(input: string): { tags: string[]; remainingText: string } {
  const explicitTags: string[] = [];
  const tagRegex = /#([\u4e00-\u9fa5\w-]+)/g;
  let match;
  let remainingText = input;

  while ((match = tagRegex.exec(input)) !== null) {
    if (!explicitTags.includes(match[1])) {
      explicitTags.push(match[1]);
    }
  }

  remainingText = remainingText.replace(tagRegex, '').trim();

  const inferredTags = [...explicitTags];
  if (inferredTags.length < 2) {
    for (const ent of extractSubjectEntities(input)) {
      if (inferredTags.length >= 2) break;
      if (!inferredTags.includes(ent)) {
        inferredTags.push(ent);
      }
    }
  }

  if (inferredTags.length === 0) {
    inferredTags.push('常规待办');
  }

  return {
    tags: inferredTags.slice(0, 2),
    remainingText: remainingText.length > 0 ? remainingText : input
  };
}

/**
 * Calibrated Jev Decision Engine
 * When Jev API key is configured, queries Vercel AI Gateway / TypeSafe Jev model.
 * Otherwise, uses high-speed local decision matching to provide instant responses.
 */
export interface EvaluateWithJevOptions {
  provider?: AiProviderType;
  geminiApiKey?: string;
  geminiModel?: GeminiModelId;
  llmBaseUrl?: string;
  llmApiKey?: string;
  llmModel?: string;
  apiKey?: string;
  endpoint?: string;
  triggerType?: 'preview' | 'create_task' | 'manual';
  allowFallback?: boolean;
  userTags?: string[];
  signal?: AbortSignal;
  existingSchedule?: Array<{
    id?: string;
    title: string;
    dueDate?: string;
    dueDateIso?: string;
    dueTimestamp?: number;
    durationMinutes?: number;
  }>;
}

const CLIENT_CACHE_MAX = 50;
const CLIENT_CACHE_TTL_MS = 90_000;
const clientDecisionCache = new Map<string, { decision: JevDecision; expiresAt: number }>();

function getClientCacheKey(rawInput: string, options?: EvaluateWithJevOptions): string {
  const minuteBucket = Math.floor(Date.now() / 60_000);
  const prov = options?.provider || 'auto';
  const mod = options?.geminiModel || options?.llmModel || '';
  return `${prov}|${mod}|${minuteBucket}|${rawInput.trim().replace(/\s+/g, ' ')}`;
}

function readClientCache(key: string): JevDecision | null {
  const hit = clientDecisionCache.get(key);
  if (!hit) return null;
  if (Date.now() > hit.expiresAt) {
    clientDecisionCache.delete(key);
    return null;
  }
  clientDecisionCache.delete(key);
  clientDecisionCache.set(key, hit);
  return hit.decision;
}

function writeClientCache(key: string, decision: JevDecision): void {
  if (clientDecisionCache.has(key)) {
    clientDecisionCache.delete(key);
  } else if (clientDecisionCache.size >= CLIENT_CACHE_MAX) {
    const oldest = clientDecisionCache.keys().next().value;
    if (oldest !== undefined) clientDecisionCache.delete(oldest);
  }
  clientDecisionCache.set(key, { decision, expiresAt: Date.now() + CLIENT_CACHE_TTL_MS });
}

export async function evaluateWithJev(
  rawInput: string,
  options?: EvaluateWithJevOptions
): Promise<JevDecision> {
  const startTime = performance.now();
  const allowFallback = options?.allowFallback === true;

  const cacheKey = getClientCacheKey(rawInput, options);
  const cached = readClientCache(cacheKey);
  if (cached) {
    return cached;
  }

  // Check if API key is provided directly or via env
  const effectiveApiKey =
    options?.apiKey ||
    (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_JEV_API_KEY as string)) ||
    '';
  const triggerType = options?.triggerType || 'preview';
  let targetEndpoint = options?.endpoint || 'https://api.typesafe.ai/v1/systemone';
  if (targetEndpoint.includes('ai-gateway.vercel.sh')) {
    targetEndpoint = 'https://api.typesafe.ai/v1/systemone';
  }
  const maskedKey = maskApiKey(effectiveApiKey);

  // Always call backend /api/jev/evaluate endpoint.
  // The server routes to Gemini 2.5 / OpenAI-compatible / TypeSafe Jev based on config.
  try {
    const res = await fetch('/api/jev/evaluate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: options?.signal,
      body: JSON.stringify({
        text: rawInput,
        provider: options?.provider,
        geminiApiKey: options?.geminiApiKey || undefined,
        geminiModel: options?.geminiModel || undefined,
        llmBaseUrl: options?.llmBaseUrl || undefined,
        llmApiKey: options?.llmApiKey || undefined,
        llmModel: options?.llmModel || undefined,
        apiKey: effectiveApiKey || undefined,
        endpoint: targetEndpoint,
        clientNowIso: formatIsoWithOffset(Date.now(), getLocalTzOffsetMinutes()),
        tzOffsetMinutes: getLocalTzOffsetMinutes(),
        triggerType,
        allowFallback,
        userTags: options?.userTags,
        existingSchedule: options?.existingSchedule
      })
    });

    const durationMs = Math.round(performance.now() - startTime);

    if (res.ok) {
      const data = await res.json();
      if (data && data.category) {
        const finalDecision: JevDecision = {
          category: data.category,
          urgencyScore: data.urgencyScore ?? 0.8,
          tags: data.tags && data.tags.length > 0 ? data.tags : ['常规待办'],
          cleanTitle: data.cleanTitle,
          dueDate: data.dueDate,
          dueDateIso: data.dueDateIso,
          dueTimestamp: data.dueTimestamp,
          durationMinutes: data.durationMinutes,
          freeWindowSummary: data.freeWindowSummary,
          confidence: data.confidence ?? 0.94,
          rawJevAnswers: data.rawJevAnswers,
          source: data.source || 'gemini-structured',
          provider: data.provider,
          model: data.model,
          recurrence: data.recurrence
        };

        writeClientCache(cacheKey, finalDecision);

        const isRemote = finalDecision.source !== 'cherry-calibrated-local';
        console.groupCollapsed(
          `%c[${isRemote ? 'AI 智能解析' : 'Cherry 本地解析'}]%c ${triggerType === 'preview' ? '⚡ 实时预测' : '🚀 任务创建评估'}: "${rawInput}" %c(${durationMs}ms) [${finalDecision.source}]`,
          `background: ${isRemote ? '#06b6d4' : '#f43f5e'}; color: white; padding: 1px 6px; border-radius: 3px; font-weight: bold;`,
          'color: inherit; font-weight: normal;',
          'color: #06b6d4; font-weight: bold;'
        );
        console.log('📌 输入文本:', rawInput);
        console.log('🎯 提炼任务名称:', finalDecision.cleanTitle || '(未指定)');
        if (finalDecision.provider === 'jev') {
          console.log('🔑 使用 Key:', maskedKey || '(服务端默认 Key)');
        }
        console.log('🌐 决策来源:', finalDecision.source, finalDecision.model || '');
        console.log('🎯 分类结果:', finalDecision.category);
        console.log('⚡ 紧迫评分:', finalDecision.urgencyScore);
        console.log('🏷️ 细化标签:', finalDecision.tags);
        console.log('⏰ 任务时间:', finalDecision.dueDate || '无明确时限');
        if (data.gatewayError) console.warn('⚠️ 远端告警/降级原因:', data.gatewayError);
        console.log('📦 完整响应:', data);
        console.groupEnd();

        return finalDecision;
      }
    } else {
      const errText = await res.text().catch(() => '');
      console.warn(`[AI Engine] 接口响应非 200: HTTP ${res.status}`, errText);
      if (!allowFallback) {
        throw new Error(`智能决策失败 (HTTP ${res.status}): ${errText}`);
      }
    }
  } catch (err: any) {
    if (err?.name === 'AbortError') {
      throw err;
    }
    console.warn('AI evaluate request failed:', err);
    if (!allowFallback) {
      throw err;
    }
  }

  // Fallback to local Cherry Engine (only if allowFallback is true)
  const tzOffset = getLocalTzOffsetMinutes();
  const nowMs = Date.now();
  const parsedRec = parseChineseRecurrence(rawInput, nowMs, tzOffset);
  const { dueDate, dueDateIso, dueTimestamp, cleanTitle: dtCleanTitle } = extractDateTime(rawInput);
  const cleanTitle = (parsedRec?.cleanTitle && parsedRec.cleanTitle.length >= 2) ? parsedRec.cleanTitle : dtCleanTitle;
  const { tags } = extractFlomoTags(cleanTitle);
  const text = rawInput.toLowerCase();

  let category: TaskCategory = '近期完成';
  let urgencyScore = 0.5;
  let confidence = 0.92;

  const instantKeywords = ['立刻', '马上', '今天', '紧急', '赶紧', '现在', '急', '今晚', '下班前', '下午', '上午', '尽快', '开会', '抢票', '宕机', '告警', '报警', '502', '卡点', '阻塞', '故障', '冒烟'];
  const plannedKeywords = ['下个月', '明年', '长期', '规划', '学习', '考证', '计划', '买房', '旅行计划', '抽空', '以后', '未来', '有空', '下半年', '架构演进', '长远', '储备', '远期'];
  const highUrgencyKeywords = ['紧急', '重要', '严重', '致命', '客户', '合同', '上交', '截止', 'deadline', '扣款', '宕机', '502', '高危', '告警', '报警', '生产环境', '故障', '网关告警'];

  const hasFutureDay = /(明天|明早|明晚|后天|这周|本周|下周)/.test(text);
  const isPastDay = /(昨天|昨日|昨晚|昨早|前天|前日|前晚|大前天|上周|上星期)/.test(text);
  const isUrgentIncident = /(宕机|502|故障|报警|告警|严重)/.test(text);

  const isInstant = !isPastDay && (!hasFutureDay || isUrgentIncident) && (instantKeywords.some(k => text.includes(k)) || (dueDate && dueDate.includes('今天')));
  const isPlanned = plannedKeywords.some(k => text.includes(k)) || (!dueDate && text.includes('想') && text.length > 10);

  if (isInstant) {
    category = '即刻完成';
    urgencyScore = highUrgencyKeywords.some(k => text.includes(k)) ? 0.98 : 0.92;
    confidence = 0.96;
  } else if (isPlanned) {
    category = '规划待办';
    urgencyScore = 0.25;
    confidence = 0.91;
  } else {
    category = '近期完成';
    urgencyScore = /(采购|预算|评审|用例|例会|周五|周四|本周)/.test(text) ? 0.72 : 0.65;
    confidence = 0.92;
  }

  let finalDueDate = dueDate;
  let finalDueDateIso = dueDateIso;
  let finalDueTimestamp = dueTimestamp;

  if (parsedRec) {
    const nextMs = computeNextOccurrence(parsedRec.rule, nowMs, tzOffset, { inclusive: true });
    if (nextMs !== null) {
      const recFields = buildRecurrenceDueFields(parsedRec.rule, nextMs, nowMs, tzOffset);
      category = recFields.category;
      urgencyScore = recFields.urgencyScore;
      finalDueDate = recFields.dueDate;
      finalDueDateIso = recFields.dueDateIso;
      finalDueTimestamp = recFields.dueTimestamp;
    }
  } else if (!finalDueTimestamp && category === '即刻完成') {
    const np = getWallClockParts(nowMs, tzOffset);
    const defaultDueMs = wallClockToEpochMs(np.year, np.month, np.day, 18, 0, 0, tzOffset);
    finalDueDate = '今天 18:00';
    finalDueDateIso = formatIsoWithOffset(defaultDueMs, tzOffset);
    finalDueTimestamp = defaultDueMs;
  }

  const durationMs = Math.round(performance.now() - startTime);
  const localDecision: JevDecision = {
    category,
    urgencyScore,
    tags,
    cleanTitle: cleanTitle || undefined,
    dueDate: finalDueDate,
    dueDateIso: finalDueDateIso,
    dueTimestamp: finalDueTimestamp,
    recurrence: parsedRec?.rule,
    confidence,
    source: 'cherry-calibrated-local'
  };

  console.groupCollapsed(
    `%c[Cherry 智能解析]%c 本地降级引擎评估: "${rawInput}" %c(${durationMs}ms)`,
    'background: #f43f5e; color: white; padding: 1px 6px; border-radius: 3px; font-weight: bold;',
    'color: inherit; font-weight: normal;',
    'color: #06b6d4; font-weight: bold;'
  );
  console.log('📌 输入文本:', rawInput);
  console.log('🎯 分类结果:', localDecision.category);
  console.log('🏷️ 细化标签:', localDecision.tags);
  console.groupEnd();

  return localDecision;
}

/**
 * Jev Batch Task Re-ranker and Periodic Stale Cleanup Advisor
 */
export function analyzeTasksWithJev(tasks: TaskItem[]): {
  rankedTasks: TaskItem[];
  cleanupList: JevCleanupItem[];
  adviceSummary: string;
  overdueCount: number;
  coreTodayCount: number;
} {
  const now = Date.now();
  const cleanupList: JevCleanupItem[] = [];
  let overdueCount = 0;

  // Clone tasks for evaluation
  const evaluated = tasks.map(task => {
    let stale = false;
    let cleanupSuggested = false;
    let cleanupReason = '';

    // Check overdue
    const dynamicDate = formatDynamicDueDate(task, new Date(now));
    if (!task.completed && dynamicDate.isOverdue) {
      overdueCount++;
    }

    // Unified staleness heuristic: uncompleted and not updated for > 7 days (skip active recurring tasks)
    const isActiveRecurring = Boolean(task.recurrence && !task.recurrence.paused);
    const idleDays = (now - (task.updatedAt || task.createdAt)) / (1000 * 60 * 60 * 24);
    if (!task.completed && !isActiveRecurring && idleDays > 7) {
      stale = true;
      cleanupSuggested = true;
      if (task.category === '规划待办') {
        cleanupReason = `已超过 ${Math.floor(idleDays)} 天未更新，建议清理或重新激活`;
        cleanupList.push({
          task,
          suggestedAction: 'archive',
          reason: cleanupReason,
          confidence: 0.9
        });
      } else {
        cleanupReason = `已超过 ${Math.floor(idleDays)} 天未更新，建议沉淀至规划或重新评估`;
        cleanupList.push({
          task,
          suggestedAction: 'defer',
          reason: cleanupReason,
          confidence: 0.88
        });
      }
    }

    return {
      ...task,
      isStale: stale,
      cleanupSuggested,
      cleanupReason
    };
  });

  const categoryWeight: Record<TaskCategory, number> = {
    '即刻完成': 3,
    '近期完成': 2,
    '规划待办': 1
  };

  const rankedTasks = [...evaluated].sort((a, b) => {
    // Uncompleted first
    if (a.completed !== b.completed) {
      return a.completed ? 1 : -1;
    }
    // Category urgency first
    const catDiff = categoryWeight[b.category] - categoryWeight[a.category];
    if (catDiff !== 0) return catDiff;
    // Urgency score
    const uDiff = (b.urgencyScore || 0) - (a.urgencyScore || 0);
    if (uDiff !== 0) return uDiff;
    // Due date (earlier first)
    if (a.dueTimestamp && b.dueTimestamp) return a.dueTimestamp - b.dueTimestamp;
    if (a.dueTimestamp) return -1;
    if (b.dueTimestamp) return 1;
    return b.createdAt - a.createdAt;
  });

  const coreTodayCount = tasks.filter(t => t.category === '即刻完成' && !t.completed).length;

  let adviceSummary = '';
  if (coreTodayCount === 0 && tasks.length > 0) {
    adviceSummary = '今日核心即刻任务已全部清空，状态极佳！可挑选 1-2 项近期事项推进。';
  } else if (overdueCount > 0) {
    adviceSummary = `检测到 ${overdueCount} 项任务已临近或超出预定时间，AI 建议优先处理并清理停滞事项。`;
  } else if (coreTodayCount > 4) {
    adviceSummary = `今日即刻完成项达 ${coreTodayCount} 件，负荷稍高，AI 建议聚焦前 3 项核心。`;
  } else {
    adviceSummary = `当前任务节律合理，优先专注「即刻完成」核心事项。`;
  }

  return {
    rankedTasks,
    cleanupList,
    adviceSummary,
    overdueCount,
    coreTodayCount
  };
}

/**
 * Jev Intelligent Batch Task Splitter
 * Automatically parses long input text, multi-line blocks, numbered lists,
 * bullet points, and delimited clauses into individual task candidate strings.
 */
export function splitTasksWithJev(rawInput: string): string[] {
  if (!rawInput || !rawInput.trim()) return [];

  const text = rawInput.trim();

  // 1. First, split by newlines (if multi-line text)
  const lines = text.split(/\r?\n+/).map(l => l.trim()).filter(Boolean);

  const candidates: string[] = [];

  // Patterns that define list item prefixes
  const prefixRegex = /^(?:(?:\d+|[一二三四五六七八九十]+)[\.、\)]|\([0-9]+\)|[①-⑩]|[-•*+])\s*/;

  // Header lines to ignore if they appear alone (e.g. "今日待办清单：", "TODO List:")
  const isHeaderLine = (line: string): boolean => {
    const stripped = line.replace(/[:：]$/, '').trim().toLowerCase();
    const headers = [
      '今日待办', '今日任务', '待办清单', '任务清单', '工作安排', '本周计划', '待办事项', 
      '待办', 'todo', 'todos', 'task list', 'tasks', 'action items', '备忘录', '会议纪要', '事项列表', '工作事项'
    ];
    return headers.includes(stripped) || (line.endsWith('：') && line.length < 8);
  };

  for (const line of lines) {
    if (isHeaderLine(line)) {
      continue;
    }

    // Check if line contains inline numbered lists like: "1. 买牛奶 2. 去取快递 3. 晚上开会"
    const inlineNumberedMatch = line.match(/(?:^|\s+)(?:\d+[\.、\)]|\([0-9]+\)|[①-⑩])\s+/g);
    if (inlineNumberedMatch && inlineNumberedMatch.length >= 2) {
      const parts = line.split(/(?:^|\s+)(?:\d+[\.、\)]|\([0-9]+\)|[①-⑩])\s+/).map(p => p.trim()).filter(Boolean);
      for (const part of parts) {
        if (part && !isHeaderLine(part)) {
          candidates.push(part);
        }
      }
      continue;
    }

    // Check if line contains semicolons with multiple tasks: "明天下午2点发版；周五前提交周报"
    if (/[;；]/.test(line)) {
      const parts = line.split(/[;；]+/).map(p => p.trim()).filter(Boolean);
      if (parts.length >= 2 && parts.every(p => p.length >= 3)) {
        for (const part of parts) {
          const clean = part.replace(prefixRegex, '').trim();
          if (clean && !isHeaderLine(clean)) {
            candidates.push(clean);
          }
        }
        continue;
      }
    }

    // Standard line: clean list prefix
    const cleanLine = line.replace(prefixRegex, '').trim();
    if (cleanLine && !isHeaderLine(cleanLine)) {
      candidates.push(cleanLine);
    }
  }

  // If user entered a single sentence with natural language conjunctions like "还有" / "另外"
  if (candidates.length === 1 && candidates[0].length > 25) {
    const single = candidates[0];
    const conjMatch = single.split(/(?:[，,]\s*(?:另外|还有|顺便|并且|以及)|;\s*)/i).map(s => s.trim()).filter(Boolean);
    if (conjMatch.length >= 2 && conjMatch.every(s => s.length >= 4)) {
      return conjMatch;
    }
  }

  return candidates.length > 0 ? candidates : [text];
}

export interface ExtractedTimeFeature {
  hour: number | null; // 0-23
  minute: number | null;
  dayMarker: string | null; // '今天' | '明天' | '后天' | '周一' ...
  hasTimeOrDate: boolean;
}

/**
 * Extracts structured time and date features for semantic conflict checking
 */
export function extractTimeFeature(text: string, dueDate?: string): ExtractedTimeFeature {
  const combined = `${text} ${dueDate || ''}`;
  const hoursMins = matchHoursMins(combined);

  let dayMarker: string | null = null;
  const dayMatch = /(今天|今日|今晚|今早|明天|明早|明晚|昨天|昨日|昨晚|昨早|前天|前日|前晚|大前天|后天|这周[一二三四五六日天1-7]|本周[一二三四五六日天1-7]|下周[一二三四五六日天1-7]|上周[一二三四五六日天1-7]|周[一二三四五六日天1-7]|星期[一二三四五六日天1-7])/.exec(combined);
  if (dayMatch) {
    let d = dayMatch[1];
    d = d.replace(/^(这周|本周)/, '周');
    if (d === '今日' || d === '今晚' || d === '今早') d = '今天';
    if (d === '明早' || d === '明晚') d = '明天';
    if (d === '昨日' || d === '昨晚' || d === '昨早') d = '昨天';
    if (d === '前日' || d === '前晚') d = '前天';
    dayMarker = d;
  }

  return {
    hour: hoursMins ? hoursMins.hour : null,
    minute: hoursMins ? hoursMins.minute : null,
    dayMarker,
    hasTimeOrDate: hoursMins !== null || dayMarker !== null
  };
}

/**
 * Normalizes title text by stripping tags, common time phrases (including Chinese numerals), and noise words.
 */
function normalizeForDuplicateCheck(text: string): string {
  let s = cleanTaskTitle(text).toLowerCase();
  // Strip any residual punctuation and whitespace
  s = s.replace(/[\s\-_，。！？!?,.:：;；/\\()[\]（）【】"“”'‘’]/g, '');
  return s.trim();
}

/**
 * Computes character bigram dice similarity (0 to 1)
 */
function computeDiceSimilarity(str1: string, str2: string): number {
  if (!str1 || !str2) return 0;
  if (str1 === str2) return 1;

  if (str1.length < 2 || str2.length < 2) {
    return str1 === str2 || str1.includes(str2) || str2.includes(str1) ? 0.8 : 0;
  }

  const getBigrams = (s: string) => {
    const map = new Map<string, number>();
    for (let i = 0; i < s.length - 1; i++) {
      const bg = s.slice(i, i + 2);
      map.set(bg, (map.get(bg) || 0) + 1);
    }
    return map;
  };

  const bg1 = getBigrams(str1);
  const bg2 = getBigrams(str2);

  let intersection = 0;
  for (const [bg, count1] of bg1.entries()) {
    const count2 = bg2.get(bg) || 0;
    intersection += Math.min(count1, count2);
  }

  const total = (str1.length - 1) + (str2.length - 1);
  return (2 * intersection) / total;
}

/**
 * High-precision Jev Duplicate Task Detector
 * Evaluates whether a new candidate task is duplicate or semantically overlapping with existing tasks.
 * Strictly respects time differences: tasks at different hours (e.g. 3 PM vs 4 PM) are distinct schedule entries, NOT duplicates.
 */
export function detectDuplicateWithJev(
  newInput: string,
  existingTasks: TaskItem[]
): JevDuplicateCheckResult {
  if (!newInput || !newInput.trim() || existingTasks.length === 0) {
    return { isDuplicate: false, similarity: 0, reason: '' };
  }

  const normNew = normalizeForDuplicateCheck(newInput);
  if (!normNew || normNew.length < 2) {
    return { isDuplicate: false, similarity: 0, reason: '' };
  }

  const featNew = extractTimeFeature(newInput);
  const newRec = parseChineseRecurrence(newInput);

  let bestMatch: TaskItem | null = null;
  let highestSim = 0;
  let matchReason = '';

  // Check uncompleted tasks first (most relevant), then completed tasks
  const sortedTasks = [...existingTasks].sort((a, b) => {
    if (a.completed !== b.completed) return a.completed ? 1 : -1;
    return b.createdAt - a.createdAt;
  });

  for (const task of sortedTasks) {
    if (task.isRecurrenceHistory) continue;
    const normExisting = normalizeForDuplicateCheck(task.title || task.rawInput);
    if (!normExisting || normExisting.length < 2) continue;

    // If one is recurring and the other is not, or they have different recurrence schedules, treat as distinct
    const newIsRec = Boolean(newRec);
    const existingIsRec = Boolean(task.recurrence);
    if (newIsRec !== existingIsRec) {
      continue;
    }
    if (newRec && task.recurrence && newRec.rule.label && task.recurrence.label && newRec.rule.label !== task.recurrence.label) {
      continue;
    }

    const featExisting = extractTimeFeature(task.title || task.rawInput, task.dueDate);

    // 1. Strict Hour / Clock Time Conflict Check:
    // e.g. "下午三点开会" (hour=15) vs "下午4点开会" (hour=16)
    // If BOTH have an explicit hour and the hours are DIFFERENT:
    // They are happening at different times! They are distinct schedule events, NEVER duplicates.
    if (featNew.hour !== null && featExisting.hour !== null && featNew.hour !== featExisting.hour) {
      continue;
    }

    // 2. Strict Day / Date Conflict Check:
    // e.g. "今天开会" vs "明天开会", "周二开会" vs "周四开会"
    // If BOTH have an explicit day marker and they are DIFFERENT:
    // They are scheduled on different days, NEVER duplicates.
    if (featNew.dayMarker && featExisting.dayMarker && featNew.dayMarker !== featExisting.dayMarker) {
      continue;
    }

    // 3. Short Action Safeguard:
    // For very short actions (<= 3 chars, e.g. "开会", "买菜", "体检", "打卡", "跑步", "吃饭"):
    // If one task specifies a time (e.g. 下午4点) and the other task is generic without any time,
    // they should not be falsely treated as duplicates.
    if ((normNew.length <= 3 || normExisting.length <= 3) && (featNew.hasTimeOrDate !== featExisting.hasTimeOrDate)) {
      continue;
    }

    let sim = 0;

    // A. Exact match on normalized string
    if (normNew === normExisting) {
      // If both had explicit same hour (e.g. both 15:00) or neither had time
      sim = 1.0;
    } 
    // B. Substring inclusion
    else if (normNew.includes(normExisting) || normExisting.includes(normNew)) {
      const shorter = Math.min(normNew.length, normExisting.length);
      const longer = Math.max(normNew.length, normExisting.length);
      const ratio = shorter / longer;

      // For very short substrings (e.g. 2 chars like "开会"), avoid triggering high similarity
      // unless there is significant overlap
      if (shorter <= 2) {
        sim = 0.50 * ratio;
      } else if (shorter >= 4) {
        sim = 0.72 + 0.25 * ratio;
      } else {
        sim = 0.60 + 0.25 * ratio;
      }
    } 
    // C. Dice bigram coefficient
    else {
      sim = computeDiceSimilarity(normNew, normExisting);
    }

    // Boost similarity if core domain keywords (flomo tags or domain nouns) strongly match
    const keywords = ['周报', '机房迁移', '预算', '申报', '用例', '测试', '评审', '上线', '体检', '发版', '宕机', '502', '采购', '合同'];
    const hasSharedKeyword = keywords.some(k => normNew.includes(k) && normExisting.includes(k));
    if (hasSharedKeyword && sim >= 0.5) {
      sim = Math.min(1.0, sim + 0.18);
    }

    // Give slight boost to uncompleted active tasks vs completed
    const effectiveSim = task.completed ? sim * 0.9 : sim;

    if (effectiveSim > highestSim) {
      highestSim = effectiveSim;
      bestMatch = task;

      if (sim >= 0.95) {
        matchReason = `与已有待办「${task.title}」内容完全一致`;
      } else if (sim >= 0.8) {
        matchReason = `与已有待办「${task.title}」高度重合（相似度 ${(sim * 100).toFixed(0)}%）`;
      } else {
        matchReason = `与已有待办「${task.title}」疑似重复（相似度 ${(sim * 100).toFixed(0)}%）`;
      }
    }
  }

  // Duplicate threshold: >= 0.72
  const isDuplicate = highestSim >= 0.72 && bestMatch !== null;

  return {
    isDuplicate,
    matchedTask: bestMatch || undefined,
    similarity: highestSim,
    reason: matchReason
  };
}

/**
 * Check if an uncompleted task in '近期完成' or '规划待办' has entered the current day's execution window
 * and is eligible for Jev re-evaluation and roll-forward into '即刻完成'.
 */
export function isTaskEligibleForJevEvolution(task: TaskItem): boolean {
  if (task.completed) return false;
  if (task.category === '即刻完成') return false;

  const now = new Date();
  const pad = (n: number) => n.toString().padStart(2, '0');
  const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const endOfTodayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).getTime();
  const startOfTodayMs = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0).getTime();

  // 1. Concrete due timestamp is today or earlier
  if (task.dueTimestamp && task.dueTimestamp <= endOfTodayMs) {
    return true;
  }

  // 2. ISO date is today or earlier
  if (task.dueDateIso) {
    const isoDatePart = task.dueDateIso.slice(0, 10);
    if (isoDatePart <= todayStr) {
      return true;
    }
  }

  // 3. Due date text indicates today / overdue / past relative date
  if (task.dueDate) {
    if (task.dueDate.includes('今天') || task.dueDate.includes('已逾期') || task.dueDate.includes('昨天')) {
      return true;
    }
    // If it mentions "明天" but the task was created or updated BEFORE today (i.e. yesterday's tomorrow has arrived)
    if (task.dueDate.includes('明天') && (task.createdAt < startOfTodayMs || task.updatedAt < startOfTodayMs)) {
      return true;
    }
  }

  return false;
}

/**
 * Re-evaluates a matured task using Jev AI System One, transitioning it into '即刻完成'
 * with freshly calibrated urgencyScore, updated natural due date strings and tags.
 */
export async function evolveTaskWithJev(
  task: TaskItem,
  options?: {
    provider?: AiProviderType;
    geminiApiKey?: string;
    geminiModel?: GeminiModelId;
    llmBaseUrl?: string;
    llmApiKey?: string;
    llmModel?: string;
    apiKey?: string;
    endpoint?: string;
    allowFallback?: boolean;
  }
): Promise<{ updatedTask: TaskItem; changed: boolean }> {
  // Strip obsolete relative day prefixes like "明天", "明早", "后天"
  const cleanTitle = task.title.replace(/^(明天|明早|明晚|后天|今天)\s*/, '');
  const prompt = `【日程演化审查】当前实际时间是：今天。待办事项：「${cleanTitle}」，原定安排时间为：${task.dueDate || '今天'}。该事项今天已进入执行窗口，请判定其在今天的执行分类、时间与紧迫度。`;

  const decision = await evaluateWithJev(prompt, {
    provider: options?.provider,
    geminiApiKey: options?.geminiApiKey,
    geminiModel: options?.geminiModel,
    llmBaseUrl: options?.llmBaseUrl,
    llmApiKey: options?.llmApiKey,
    llmModel: options?.llmModel,
    apiKey: options?.apiKey,
    endpoint: options?.endpoint,
    triggerType: 'manual',
    allowFallback: options?.allowFallback
  });

  const nextCategory = decision.category || '即刻完成';
  const updatedTask: TaskItem = {
    ...task,
    category: nextCategory,
    urgencyScore: decision.urgencyScore ?? 0.88,
    tags: Array.from(new Set([...task.tags, ...(decision.tags || [])])),
    dueDate: decision.dueDate || (nextCategory === '即刻完成' ? '今天' : task.dueDate),
    dueDateIso: decision.dueDateIso || task.dueDateIso,
    dueTimestamp: decision.dueTimestamp || task.dueTimestamp,
    updatedAt: Date.now()
  };

  const changed = updatedTask.category !== task.category || updatedTask.dueDate !== task.dueDate;
  return { updatedTask, changed };
}

/**
 * Batch-evaluates eligible candidate tasks using Jev AI in parallel.
 */
export async function batchEvolveTasksWithJev(
  tasksToEvolve: TaskItem[],
  options?: {
    provider?: AiProviderType;
    geminiApiKey?: string;
    geminiModel?: GeminiModelId;
    llmBaseUrl?: string;
    llmApiKey?: string;
    llmModel?: string;
    apiKey?: string;
    endpoint?: string;
    allowFallback?: boolean;
  }
): Promise<{ updatedTasks: TaskItem[]; evolvedCount: number }> {
  if (tasksToEvolve.length === 0) {
    return { updatedTasks: [], evolvedCount: 0 };
  }

  const results = await Promise.allSettled(
    tasksToEvolve.map(t => evolveTaskWithJev(t, options))
  );

  const updatedTasks: TaskItem[] = [];
  let evolvedCount = 0;

  for (let i = 0; i < tasksToEvolve.length; i++) {
    const res = results[i];
    if (res.status === 'fulfilled') {
      updatedTasks.push(res.value.updatedTask);
      if (res.value.changed) {
        evolvedCount++;
      }
    } else {
      console.warn(`[Jev Evolution] Failed to evolve task ${tasksToEvolve[i].id}:`, res.reason);
      updatedTasks.push(tasksToEvolve[i]);
    }
  }

  return { updatedTasks, evolvedCount };
}

/**
 * Requests a single-shot AI batch organize plan for all tasks via POST /api/jev/organize.
 */
export async function requestAiOrganizePlan(
  tasks: TaskItem[],
  options?: EvaluateWithJevOptions
): Promise<OrganizePlanResponse> {
  const startTime = performance.now();
  const effectiveApiKey =
    options?.apiKey ||
    (typeof import.meta !== 'undefined' && (import.meta.env?.VITE_JEV_API_KEY as string)) ||
    '';

  const tzOffset = getLocalTzOffsetMinutes();
  // Exclude completed tasks and recurring history records (completed/missed/skipped)
  // so they are never treated as active duplicates or cleanup candidates.
  const activeTasksForOrganize = tasks.filter(
    t => !t.completed && !t.isRecurrenceHistory
  );
  const payload = {
    tasks: activeTasksForOrganize.map(t => ({
      id: t.id,
      title: t.title,
      category: t.category,
      urgencyScore: t.urgencyScore,
      tags: t.tags,
      dueDate: t.dueDate,
      dueDateIso: t.dueDateIso,
      dueTimestamp: t.dueTimestamp,
      createdAt: t.createdAt,
      updatedAt: t.updatedAt,
      completed: t.completed,
      recurrence: t.recurrence,
      isRecurrenceHistory: t.isRecurrenceHistory,
      recurrenceSeriesId: t.recurrenceSeriesId,
      recurrenceOccurrence: t.recurrenceOccurrence,
      recurrenceStatus: t.recurrenceStatus
    })),
    provider: options?.provider,
    geminiApiKey: options?.geminiApiKey || undefined,
    geminiModel: options?.geminiModel || undefined,
    llmBaseUrl: options?.llmBaseUrl || undefined,
    llmApiKey: options?.llmApiKey || undefined,
    llmModel: options?.llmModel || undefined,
    apiKey: effectiveApiKey || undefined,
    clientNowIso: formatIsoWithOffset(Date.now(), tzOffset),
    tzOffsetMinutes: tzOffset
  };

  const res = await fetch('/api/jev/organize', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: options?.signal,
    body: JSON.stringify(payload)
  });

  const elapsedMs = Math.round(performance.now() - startTime);

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    let errMsg = `AI 整理方案生成失败 (HTTP ${res.status})`;
    if (errText) {
      try {
        const parsed = JSON.parse(errText);
        if (parsed?.error || parsed?.message) {
          errMsg = String(parsed.error || parsed.message);
        }
      } catch {
        errMsg = `${errMsg}: ${errText.slice(0, 160)}`;
      }
    }
    throw new Error(errMsg);
  }

  const data = await res.json();
  return {
    adviceSummary: typeof data?.adviceSummary === 'string' && data.adviceSummary.trim()
      ? data.adviceSummary.trim()
      : 'AI 已完成当前待办结构的全局分析。',
    actions: Array.isArray(data?.actions) ? data.actions : [],
    duplicatePairs: Array.isArray(data?.duplicatePairs) ? data.duplicatePairs : [],
    source: typeof data?.source === 'string' ? data.source : 'ai-organize',
    provider: typeof data?.provider === 'string' ? data.provider : (options?.provider || 'auto'),
    model: typeof data?.model === 'string' ? data.model : undefined,
    durationMs: typeof data?.durationMs === 'number' ? data.durationMs : elapsedMs
  };
}


