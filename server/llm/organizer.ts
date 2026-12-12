import { ScheduledTaskSummary } from '../jevScheduleHelper.js';
import {
  DAY_MS as SHARED_DAY_MS,
  DEFAULT_TZ_OFFSET_MINUTES,
  formatYmd as formatYmdTz,
  getWallClockParts,
  isSameCalendarDayTz,
  normalizeTzOffsetMinutes,
  pad2,
  resolveCompatibleDueTimestamp,
  wallClockToEpochMs
} from '../../src/shared/time/index.js';
import {
  buildGeminiThinkingConfig,
  getGeminiClient,
  normalizeGeminiModel,
  parseJsonFromModelText,
  resolveEffectiveProvider
} from './providers.js';
import { solveTemporalAndSchedule } from './temporalSolver.js';
import {
  OrganizeActionItem,
  OrganizeActionType,
  OrganizeDuplicatePair,
  OrganizePlanResponse,
  OrganizeTaskInput,
  ProviderRequestConfig,
  StructuredTemporalIntent
} from './types.js';

const MAX_TASKS_FOR_LLM = 40;
const STAGNANT_DAYS_THRESHOLD = 7;
const SEVERE_OVERDUE_DAYS_THRESHOLD = 14;
const DAY_MS = 24 * 3600 * 1000;
const WEEKDAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

const VALID_ACTIONS = new Set<OrganizeActionType>([
  'promote_today',
  'reschedule',
  'archive_planning',
  'suggest_cleanup',
  'keep'
]);

const VALID_CATEGORIES = ['即刻完成', '近期完成', '规划待办'] as const;
const VALID_PERIODS = ['morning', 'noon', 'afternoon', 'evening', 'end_of_day', 'any'] as const;

const ORGANIZE_PLAN_JSON_SCHEMA = {
  type: 'object',
  properties: {
    adviceSummary: {
      type: 'string',
      description: '1到2句简洁实用的中文整理总结建议（不超过100字）'
    },
    actions: {
      type: 'array',
      description: '需要调整的任务动作列表；正常无需调整的任务可不列出',
      items: {
        type: 'object',
        properties: {
          taskId: { type: 'string', description: '待办任务的原始 id' },
          action: {
            type: 'string',
            enum: ['promote_today', 'reschedule', 'archive_planning', 'suggest_cleanup', 'keep']
          },
          newCategory: {
            type: 'string',
            enum: ['即刻完成', '近期完成', '规划待办']
          },
          targetDate: {
            type: 'string',
            description: '仅 promote_today 或 reschedule 时填写，YYYY-MM-DD 格式，必须是今天或未来日期'
          },
          preferredPeriod: {
            type: 'string',
            enum: ['morning', 'noon', 'afternoon', 'evening', 'end_of_day', 'any']
          },
          urgencyLevel: {
            type: 'integer',
            minimum: 1,
            maximum: 5
          },
          reason: {
            type: 'string',
            description: '简短明确的中文调整理由（10-30字）'
          }
        },
        required: ['taskId', 'action', 'reason']
      }
    },
    duplicatePairs: {
      type: 'array',
      description: '语义高度重复或明显重复录入的任务对',
      items: {
        type: 'object',
        properties: {
          taskIdA: { type: 'string' },
          taskIdB: { type: 'string' },
          reason: { type: 'string' }
        },
        required: ['taskIdA', 'taskIdB', 'reason']
      }
    }
  },
  required: ['adviceSummary', 'actions', 'duplicatePairs']
};

function formatYmd(d: Date, tzOffset: number): string {
  return formatYmdTz(d.getTime(), tzOffset);
}

function addDaysYmd(base: Date, days: number, tzOffset: number): string {
  return formatYmdTz(base.getTime() + days * SHARED_DAY_MS, tzOffset);
}

function formatDateTimeHeader(d: Date, tzOffset: number): string {
  const p = getWallClockParts(d.getTime(), tzOffset);
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)} (${WEEKDAYS_ZH[p.weekday]})`;
}

function isSameCalendarDay(a: Date, b: Date, tzOffset: number): boolean {
  return isSameCalendarDayTz(a.getTime(), b.getTime(), tzOffset);
}

function toEpochMs(val?: number | string): number {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim()) {
    const parsed = Date.parse(val);
    if (!Number.isNaN(parsed)) return parsed;
  }
  return 0;
}

function resolveTaskDueTimestamp(task: OrganizeTaskInput, tzOffset: number): number | undefined {
  const resolved = resolveCompatibleDueTimestamp(
    {
      dueDate: task.dueDate,
      dueDateIso: task.dueDateIso,
      dueTimestamp: task.dueTimestamp,
      createdAt: toEpochMs(task.createdAt)
    },
    tzOffset
  );
  return resolved === null ? undefined : resolved;
}

function parseFutureOrTodayYmd(dateStr: string | undefined, now: Date, tzOffset: number): string | null {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(dateStr.trim());
  if (!match) return null;
  const y = parseInt(match[1], 10);
  const m = parseInt(match[2], 10);
  const d = parseInt(match[3], 10);
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;

  const targetDayStart = wallClockToEpochMs(y, m, d, 0, 0, 0, tzOffset);
  const np = getWallClockParts(now.getTime(), tzOffset);
  const todayStart = wallClockToEpochMs(np.year, np.month, np.day, 0, 0, 0, tzOffset);
  if (targetDayStart < todayStart) return null;

  return `${y}-${pad2(m)}-${pad2(d)}`;
}

function selectTasksForOrganize(
  incomplete: OrganizeTaskInput[],
  now: Date,
  tzOffset: number,
  limit = MAX_TASKS_FOR_LLM
): OrganizeTaskInput[] {
  if (incomplete.length <= limit) return incomplete;

  const nowMs = now.getTime();
  const scored = incomplete.map(task => {
    const dueTs = resolveTaskDueTimestamp(task, tzOffset);
    const lastActive = Math.max(toEpochMs(task.updatedAt), toEpochMs(task.createdAt));

    let priority = 0;
    if (dueTs !== undefined) {
      if (dueTs < nowMs) {
        priority += 3_000_000_000; // Overdue first
      } else if (dueTs <= nowMs + 7 * DAY_MS) {
        priority += 2_000_000_000; // Upcoming within 7 days
      } else {
        priority += 1_000_000_000;
      }
    }
    return { task, priority, lastActive };
  });

  scored.sort((a, b) => {
    if (b.priority !== a.priority) return b.priority - a.priority;
    return b.lastActive - a.lastActive;
  });

  return scored.slice(0, limit).map(s => s.task);
}

function buildInitialScheduledSlots(
  incomplete: OrganizeTaskInput[],
  now: Date,
  tzOffset: number
): ScheduledTaskSummary[] {
  const nowMs = now.getTime();
  const slots: ScheduledTaskSummary[] = [];

  for (const task of incomplete) {
    const dueTs = resolveTaskDueTimestamp(task, tzOffset);
    if (dueTs === undefined) continue;
    // Only count upcoming/future tasks as occupied slots; overdue tasks are in the past
    if (dueTs >= nowMs) {
      slots.push({
        id: task.id,
        title: task.title,
        dueDate: task.dueDate,
        dueDateIso: task.dueDateIso,
        dueTimestamp: dueTs,
        durationMinutes: 60
      });
    }
  }
  return slots;
}

function buildOrganizePrompt(tasks: OrganizeTaskInput[], now: Date, tzOffset: number): string {
  const nowMs = now.getTime();
  const todayStr = formatYmd(now, tzOffset);
  const tomorrowStr = addDaysYmd(now, 1, tzOffset);

  const lines = tasks.map(t => {
    const dueTs = resolveTaskDueTimestamp(t, tzOffset);
    let dueInfo = '无截止时间';
    if (dueTs !== undefined) {
      const dueParts = getWallClockParts(dueTs, tzOffset);
      const dueLabel = `${dueParts.year}-${pad2(dueParts.month)}-${pad2(dueParts.day)} ${pad2(dueParts.hour)}:${pad2(dueParts.minute)}`;
      if (dueTs < nowMs) {
        const overdueDays = Math.max(1, Math.floor((nowMs - dueTs) / DAY_MS));
        dueInfo = `已逾期${overdueDays}天(${dueLabel})`;
      } else if (isSameCalendarDay(new Date(dueTs), now, tzOffset)) {
        dueInfo = `今日(${dueLabel})`;
      } else {
        const aheadDays = Math.max(1, Math.ceil((dueTs - nowMs) / DAY_MS));
        dueInfo = `${aheadDays}天后(${dueLabel})`;
      }
    } else if (t.dueDate) {
      dueInfo = t.dueDate;
    }

    const lastActive = Math.max(toEpochMs(t.updatedAt), toEpochMs(t.createdAt));
    const ageDays = lastActive > 0 ? Math.max(0, Math.floor((nowMs - lastActive) / DAY_MS)) : 0;
    const tagsPart = Array.isArray(t.tags) && t.tags.length > 0 ? ` #${t.tags.slice(0, 2).join('#')}` : '';
    const recLabel = t.recurrence?.label ? `:${t.recurrence.label}` : '';
    const recPart = t.recurrence ? ` [循环任务${recLabel}]` : '';

    return `[${t.id}] ${t.title} | 分类:${t.category} | 期限:${dueInfo} | 停滞:${ageDays}天${recPart}${tagsPart}`;
  });

  return `当前时间:${formatDateTimeHeader(now, tzOffset)} (今日=${todayStr}, 明日=${tomorrowStr})
你是智能待办整理助手，请一次性审查以下全部未完成任务并输出 JSON 整理方案：

整理规则:
1. promote_today: 已到今日执行窗口(如今日到期或紧急)但当前在「近期完成/规划待办」的任务 -> 提级到今日「即刻完成」，填 targetDate="${todayStr}" 和合适 preferredPeriod(如 afternoon/evening/end_of_day)。
2. reschedule: 已逾期但仍有实际价值的任务 -> 给出合理未来 targetDate(YYYY-MM-DD) 与 preferredPeriod(morning/afternoon/evening/end_of_day)，务必错峰分散在今天后续/明天/后天，严禁把所有逾期任务堆在同一时刻！
3. archive_planning: 超过7天未推进、暂无明确期限或当前无紧迫性的非循环任务 -> 归档至「规划待办」。注意：标有 [循环任务] 的周期性事项严禁建议 archive_planning！
4. suggest_cleanup: 已彻底过时效、明显无意义测试废话或低价值废弃任务 -> 建议清理。注意：标有 [循环任务] 的活跃周期任务严禁建议清理(suggest_cleanup)！
5. 正常推进中的任务无需列入 actions（或省略）。
6. duplicatePairs: 找出语义高度重复的「非循环」待办任务对，填入 {taskIdA, taskIdB, reason}。严禁把同一循环任务的不同期数/历史完成记录、或不同周期/不同截止日期的 [循环任务] 判定为重复任务！
7. adviceSummary: 输出1-2句简洁实用的中文整理建议(<=100字)。

输出严格 JSON:
{"adviceSummary":"...","actions":[{"taskId":"...","action":"promote_today|reschedule|archive_planning|suggest_cleanup","newCategory":"即刻完成|近期完成|规划待办","targetDate":"YYYY-MM-DD","preferredPeriod":"morning|noon|afternoon|evening|end_of_day|any","urgencyLevel":3,"reason":"..."}],"duplicatePairs":[{"taskIdA":"...","taskIdB":"...","reason":"..."}]}

待办列表(${tasks.length}条):
${lines.join('\n')}`;
}

function inferCategoryFromDate(targetYmd: string, now: Date, tzOffset: number): '即刻完成' | '近期完成' | '规划待办' {
  const match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(targetYmd);
  if (!match) return '近期完成';
  const targetStart = wallClockToEpochMs(
    parseInt(match[1], 10),
    parseInt(match[2], 10),
    parseInt(match[3], 10),
    0,
    0,
    0,
    tzOffset
  );
  const np = getWallClockParts(now.getTime(), tzOffset);
  const todayStart = wallClockToEpochMs(np.year, np.month, np.day, 0, 0, 0, tzOffset);
  const diffDays = Math.round((targetStart - todayStart) / DAY_MS);
  if (diffDays <= 0) return '即刻完成';
  if (diffDays <= 7) return '近期完成';
  return '规划待办';
}

function postProcessModelPlan(
  raw: any,
  taskMap: Map<string, OrganizeTaskInput>,
  scheduledSlots: ScheduledTaskSummary[],
  now: Date,
  tzOffset: number
): {
  adviceSummary: string;
  actions: OrganizeActionItem[];
  duplicatePairs: OrganizeDuplicatePair[];
} {
  const todayYmd = formatYmd(now, tzOffset);
  const actions: OrganizeActionItem[] = [];
  const seenTaskIds = new Set<string>();
  let rescheduleIndex = 0;

  const rawActions = Array.isArray(raw?.actions) ? raw.actions : [];
  for (const item of rawActions) {
    const taskId = typeof item?.taskId === 'string' ? item.taskId.trim() : '';
    if (!taskId || seenTaskIds.has(taskId)) continue;
    const task = taskMap.get(taskId);
    if (!task || task.completed || task.isRecurrenceHistory) continue;

    const action = item?.action as OrganizeActionType;
    if (!VALID_ACTIONS.has(action) || action === 'keep') continue;

    const isActiveRecurring = Boolean(task.recurrence && !task.recurrence.paused);
    if (isActiveRecurring && (action === 'suggest_cleanup' || action === 'archive_planning')) {
      continue;
    }

    seenTaskIds.add(taskId);
    const reason = (typeof item?.reason === 'string' && item.reason.trim())
      ? item.reason.trim().slice(0, 80)
      : 'AI 建议调整排程以优化执行节奏';

    const rawPeriod = VALID_PERIODS.includes(item?.preferredPeriod)
      ? (item.preferredPeriod as StructuredTemporalIntent['preferredPeriod'])
      : undefined;

    const urgencyLevel = Number.isFinite(Number(item?.urgencyLevel))
      ? Math.max(1, Math.min(5, Math.round(Number(item.urgencyLevel))))
      : (action === 'promote_today' ? 4 : 3);

    if (action === 'promote_today') {
      const intent: StructuredTemporalIntent = {
        mode: 'exact_date_only',
        date: todayYmd,
        preferredPeriod: rawPeriod || 'end_of_day'
      };
      const solved = solveTemporalAndSchedule(intent, '即刻完成', urgencyLevel, now, scheduledSlots, task.title, tzOffset);

      if (solved.dueTimestamp) {
        scheduledSlots.push({
          id: task.id,
          title: task.title,
          dueDate: solved.dueDate,
          dueDateIso: solved.dueDateIso,
          dueTimestamp: solved.dueTimestamp,
          durationMinutes: 60
        });
      }

      actions.push({
        taskId,
        action: 'promote_today',
        newCategory: '即刻完成',
        newUrgencyScore: solved.urgencyScore,
        newDueDate: solved.dueDate,
        newDueDateIso: solved.dueDateIso,
        newDueTimestamp: solved.dueTimestamp,
        reason
      });
      continue;
    }

    if (action === 'reschedule') {
      const fallbackDayOffset = Math.min(3, Math.floor(rescheduleIndex / 3) + 1);
      const validYmd = parseFutureOrTodayYmd(item?.targetDate, now, tzOffset) || addDaysYmd(now, fallbackDayOffset, tzOffset);
      const staggerPeriods: Array<'morning' | 'afternoon' | 'evening'> = ['morning', 'afternoon', 'evening'];
      const chosenPeriod = rawPeriod && rawPeriod !== 'any'
        ? rawPeriod
        : staggerPeriods[rescheduleIndex % staggerPeriods.length];
      rescheduleIndex += 1;

      const requestedCat = VALID_CATEGORIES.includes(item?.newCategory)
        ? (item.newCategory as '即刻完成' | '近期完成' | '规划待办')
        : inferCategoryFromDate(validYmd, now, tzOffset);

      const intent: StructuredTemporalIntent = {
        mode: 'exact_date_only',
        date: validYmd,
        preferredPeriod: chosenPeriod
      };
      const solved = solveTemporalAndSchedule(intent, requestedCat, urgencyLevel, now, scheduledSlots, task.title, tzOffset);

      if (solved.dueTimestamp) {
        scheduledSlots.push({
          id: task.id,
          title: task.title,
          dueDate: solved.dueDate,
          dueDateIso: solved.dueDateIso,
          dueTimestamp: solved.dueTimestamp,
          durationMinutes: 60
        });
      }

      actions.push({
        taskId,
        action: 'reschedule',
        newCategory: requestedCat,
        newUrgencyScore: solved.urgencyScore,
        newDueDate: solved.dueDate,
        newDueDateIso: solved.dueDateIso,
        newDueTimestamp: solved.dueTimestamp,
        reason
      });
      continue;
    }

    if (action === 'archive_planning') {
      const baseScore = typeof task.urgencyScore === 'number' ? task.urgencyScore : 0.35;
      actions.push({
        taskId,
        action: 'archive_planning',
        newCategory: '规划待办',
        newUrgencyScore: Number(Math.min(baseScore, 0.35).toFixed(2)),
        reason
      });
      continue;
    }

    if (action === 'suggest_cleanup') {
      actions.push({
        taskId,
        action: 'suggest_cleanup',
        reason
      });
    }
  }

  // Validate and deduplicate duplicatePairs
  const duplicatePairs: OrganizeDuplicatePair[] = [];
  const seenPairs = new Set<string>();
  const rawPairs = Array.isArray(raw?.duplicatePairs) ? raw.duplicatePairs : [];
  for (const pair of rawPairs) {
    const a = typeof pair?.taskIdA === 'string' ? pair.taskIdA.trim() : '';
    const b = typeof pair?.taskIdB === 'string' ? pair.taskIdB.trim() : '';
    if (!a || !b || a === b) continue;
    const taskA = taskMap.get(a);
    const taskB = taskMap.get(b);
    if (!taskA || !taskB) continue;
    if (shouldSkipDuplicatePair(taskA, taskB)) continue;
    const key = a < b ? `${a}::${b}` : `${b}::${a}`;
    if (seenPairs.has(key)) continue;
    seenPairs.add(key);

    duplicatePairs.push({
      taskIdA: a,
      taskIdB: b,
      reason: (typeof pair?.reason === 'string' && pair.reason.trim())
        ? pair.reason.trim().slice(0, 80)
        : '任务内容高度相似，建议合并去重'
    });
  }

  const adviceSummary = (typeof raw?.adviceSummary === 'string' && raw.adviceSummary.trim())
    ? raw.adviceSummary.trim().slice(0, 160)
    : buildSummaryText(actions, duplicatePairs);

  return { adviceSummary, actions, duplicatePairs };
}

function buildSummaryText(
  actions: OrganizeActionItem[],
  duplicatePairs: OrganizeDuplicatePair[]
): string {
  if (actions.length === 0 && duplicatePairs.length === 0) {
    return '当前所有待办排程合理，暂无需批量调整，保持节奏即可。';
  }
  const counts = {
    promote_today: 0,
    reschedule: 0,
    archive_planning: 0,
    suggest_cleanup: 0
  };
  for (const a of actions) {
    if (a.action in counts) {
      counts[a.action as keyof typeof counts] += 1;
    }
  }

  const parts: string[] = [];
  if (counts.promote_today > 0) parts.push(`提级今日 ${counts.promote_today} 项`);
  if (counts.reschedule > 0) parts.push(`错峰顺延 ${counts.reschedule} 项`);
  if (counts.archive_planning > 0) parts.push(`归入规划 ${counts.archive_planning} 项`);
  if (counts.suggest_cleanup > 0) parts.push(`建议清理 ${counts.suggest_cleanup} 项`);
  if (duplicatePairs.length > 0) parts.push(`发现重复 ${duplicatePairs.length} 组`);

  return `本次整理建议：${parts.join('，')}。确认后可一键应用以保持日程清晰。`;
}

function shouldSkipDuplicatePair(a: OrganizeTaskInput, b: OrganizeTaskInput): boolean {
  if (a.completed || b.completed || a.isRecurrenceHistory || b.isRecurrenceHistory) {
    return true;
  }
  if (a.recurrenceSeriesId && b.recurrenceSeriesId && a.recurrenceSeriesId === b.recurrenceSeriesId) {
    return true;
  }
  // Do not flag two recurring instances with different schedules/occurrences as duplicates
  if (a.recurrence && b.recurrence) {
    if (a.dueTimestamp && b.dueTimestamp && a.dueTimestamp !== b.dueTimestamp) {
      return true;
    }
    if (a.dueDate && b.dueDate && a.dueDate !== b.dueDate) {
      return true;
    }
  }
  return false;
}

function normalizeTitleForDedup(title: string): string {
  return (title || '')
    .toLowerCase()
    .replace(/[\s\p{P}\p{S}]+/gu, '')
    .trim();
}

function buildLocalFallbackOrganizePlan(
  incomplete: OrganizeTaskInput[],
  now: Date,
  startMs: number,
  tzOffset: number
): OrganizePlanResponse {
  const nowMs = now.getTime();
  const todayYmd = formatYmd(now, tzOffset);
  const scheduledSlots = buildInitialScheduledSlots(incomplete, now, tzOffset);
  const actions: OrganizeActionItem[] = [];
  let rescheduleCount = 0;

  const staggerPeriods: Array<'morning' | 'afternoon' | 'evening'> = ['morning', 'afternoon', 'evening'];

  for (const task of incomplete) {
    const dueTs = resolveTaskDueTimestamp(task, tzOffset);
    const lastActive = Math.max(toEpochMs(task.updatedAt), toEpochMs(task.createdAt));
    const stagnantDays = lastActive > 0 ? Math.floor((nowMs - lastActive) / DAY_MS) : 0;

    // Skip cleanup/stagnation suggestions for active recurring tasks
    if (task.recurrence && !task.recurrence.paused) {
      if (dueTs !== undefined && isSameCalendarDay(new Date(dueTs), now, tzOffset) && task.category !== '即刻完成') {
        const solved = solveTemporalAndSchedule(
          { mode: 'exact_date_only', date: todayYmd, preferredPeriod: 'end_of_day' },
          '即刻完成',
          4,
          now,
          scheduledSlots,
          task.title,
          tzOffset
        );
        actions.push({
          taskId: task.id,
          action: 'promote_today',
          newCategory: '即刻完成',
          newUrgencyScore: solved.urgencyScore,
          reason: '循环任务已进入今日执行窗口，自动流转至即刻完成'
        });
      }
      continue;
    }

    // 1. Overdue tasks
    if (dueTs !== undefined && dueTs < nowMs) {
      const overdueDays = Math.max(1, Math.floor((nowMs - dueTs) / DAY_MS));
      if (overdueDays > SEVERE_OVERDUE_DAYS_THRESHOLD) {
        actions.push({
          taskId: task.id,
          action: 'suggest_cleanup',
          reason: `已逾期 ${overdueDays} 天，可能已失效，建议清理或确认是否仍需执行`
        });
      } else {
        const dayOffset = Math.min(3, Math.floor(rescheduleCount / 3) + 1);
        const targetYmd = addDaysYmd(now, dayOffset, tzOffset);
        const preferredPeriod = staggerPeriods[rescheduleCount % staggerPeriods.length];
        rescheduleCount += 1;

        const newCategory = inferCategoryFromDate(targetYmd, now, tzOffset);
        const solved = solveTemporalAndSchedule(
          { mode: 'exact_date_only', date: targetYmd, preferredPeriod },
          newCategory,
          3,
          now,
          scheduledSlots,
          task.title,
          tzOffset
        );

        if (solved.dueTimestamp) {
          scheduledSlots.push({
            id: task.id,
            title: task.title,
            dueDate: solved.dueDate,
            dueDateIso: solved.dueDateIso,
            dueTimestamp: solved.dueTimestamp,
            durationMinutes: 60
          });
        }

        actions.push({
          taskId: task.id,
          action: 'reschedule',
          newCategory,
          newUrgencyScore: solved.urgencyScore,
          newDueDate: solved.dueDate,
          newDueDateIso: solved.dueDateIso,
          newDueTimestamp: solved.dueTimestamp,
          reason: `已逾期 ${overdueDays} 天，已错峰顺延至空闲时段`
        });
      }
      continue;
    }

    // 2. Due today but still sitting in 近期完成 / 规划待办
    if (dueTs !== undefined && isSameCalendarDay(new Date(dueTs), now, tzOffset) && task.category !== '即刻完成') {
      const solved = solveTemporalAndSchedule(
        { mode: 'exact_date_only', date: todayYmd, preferredPeriod: 'end_of_day' },
        '即刻完成',
        4,
        now,
        scheduledSlots,
        task.title,
        tzOffset
      );
      if (solved.dueTimestamp) {
        scheduledSlots.push({
          id: task.id,
          title: task.title,
          dueDate: solved.dueDate,
          dueDateIso: solved.dueDateIso,
          dueTimestamp: solved.dueTimestamp,
          durationMinutes: 60
        });
      }
      actions.push({
        taskId: task.id,
        action: 'promote_today',
        newCategory: '即刻完成',
        newUrgencyScore: solved.urgencyScore,
        newDueDate: solved.dueDate,
        newDueDateIso: solved.dueDateIso,
        newDueTimestamp: solved.dueTimestamp,
        reason: '已进入今日执行窗口，建议提级至即刻完成'
      });
      continue;
    }

    // 3. Stagnant >= 7 days with no upcoming due date (unified 7-day rule)
    if (
      dueTs === undefined &&
      stagnantDays >= STAGNANT_DAYS_THRESHOLD &&
      task.category !== '规划待办'
    ) {
      actions.push({
        taskId: task.id,
        action: 'archive_planning',
        newCategory: '规划待办',
        newUrgencyScore: Number(Math.min(task.urgencyScore ?? 0.35, 0.35).toFixed(2)),
        reason: `已超过 ${STAGNANT_DAYS_THRESHOLD} 天未推进，建议归入规划待办`
      });
    }
  }

  // 4. Deterministic duplicate detection
  const duplicatePairs: OrganizeDuplicatePair[] = [];
  const normalizedList = incomplete.map(t => ({
    task: t,
    id: t.id,
    norm: normalizeTitleForDedup(t.title)
  }));
  const seenPairs = new Set<string>();

  for (let i = 0; i < normalizedList.length; i++) {
    const a = normalizedList[i];
    if (a.norm.length < 3) continue;
    for (let j = i + 1; j < normalizedList.length; j++) {
      const b = normalizedList[j];
      if (b.norm.length < 3) continue;
      if (shouldSkipDuplicatePair(a.task, b.task)) continue;
      const isExact = a.norm === b.norm;
      const isStrongContainment =
        Math.min(a.norm.length, b.norm.length) >= 5 &&
        (a.norm.includes(b.norm) || b.norm.includes(a.norm));

      if (isExact || isStrongContainment) {
        const key = a.id < b.id ? `${a.id}::${b.id}` : `${b.id}::${a.id}`;
        if (!seenPairs.has(key)) {
          seenPairs.add(key);
          duplicatePairs.push({
            taskIdA: a.id,
            taskIdB: b.id,
            reason: isExact ? '任务标题完全重复，建议合并清理' : '任务内容高度重合，建议去重合并'
          });
        }
      }
    }
  }

  return {
    adviceSummary: buildSummaryText(actions, duplicatePairs),
    actions,
    duplicatePairs,
    source: 'cherry-local-organize-fallback',
    provider: 'fallback',
    durationMs: Date.now() - startMs
  };
}

/**
 * Single-shot Batch LLM Task Organizer.
 * Reviews all incomplete tasks in one LLM call and produces conflict-free schedule updates,
 * cleanup suggestions, and semantic duplicate detection, with a deterministic local fallback.
 */
export async function generateAiOrganizePlan(
  tasks: OrganizeTaskInput[],
  opts: ProviderRequestConfig & { referenceDate?: Date } = {}
): Promise<OrganizePlanResponse> {
  const start = Date.now();
  const now = opts.referenceDate instanceof Date && !Number.isNaN(opts.referenceDate.getTime())
    ? new Date(opts.referenceDate.getTime())
    : new Date();

  const incomplete = (Array.isArray(tasks) ? tasks : []).filter(
    t => t && typeof t.id === 'string' && t.id.trim() && !t.completed && !t.isRecurrenceHistory
  );

  if (incomplete.length === 0) {
    return {
      adviceSummary: '当前没有未完成的待办任务，日程非常清爽！',
      actions: [],
      duplicatePairs: [],
      source: 'empty-noop',
      provider: 'fallback',
      durationMs: Date.now() - start
    };
  }

  const tzOffset = normalizeTzOffsetMinutes(opts.tzOffsetMinutes, DEFAULT_TZ_OFFSET_MINUTES);
  const candidates = selectTasksForOrganize(incomplete, now, tzOffset, MAX_TASKS_FOR_LLM);
  const taskMap = new Map<string, OrganizeTaskInput>();
  for (const t of candidates) {
    taskMap.set(t.id, t);
  }
  const scheduledSlots = buildInitialScheduledSlots(incomplete, now, tzOffset);
  const effectiveProvider = resolveEffectiveProvider(opts);

  if (effectiveProvider === 'gemini' || effectiveProvider === 'openai-compatible') {
    const prompt = buildOrganizePrompt(candidates, now, tzOffset);

    try {
      if (effectiveProvider === 'gemini') {
        const apiKey = (opts.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim() || '');
        if (!apiKey) throw new Error('未配置 GEMINI_API_KEY');

        const model = normalizeGeminiModel(opts.geminiModel);
        const ai = getGeminiClient(apiKey);

        const resp = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
            responseJsonSchema: ORGANIZE_PLAN_JSON_SCHEMA,
            thinkingConfig: buildGeminiThinkingConfig(model),
            temperature: 0.15,
            maxOutputTokens: 1500
          }
        });

        const parsed = parseJsonFromModelText(resp.text || '');
        const plan = postProcessModelPlan(parsed, taskMap, scheduledSlots, now, tzOffset);

        return {
          ...plan,
          source: 'gemini-organize',
          provider: 'gemini',
          model,
          durationMs: Date.now() - start
        };
      }

      // OpenAI-compatible batch organize call
      const baseUrl = (opts.llmBaseUrl?.trim() || process.env.LLM_BASE_URL?.trim() || '').replace(/\/+$/, '');
      const apiKey = (opts.llmApiKey?.trim() || process.env.LLM_API_KEY?.trim() || '');
      if (!baseUrl || !apiKey) {
        throw new Error('未配置 OpenAI 兼容接口的 Base URL 或 API Key');
      }

      const model = (opts.llmModel?.trim() || process.env.LLM_MODEL?.trim() || 'qwen-flash');
      const endpointUrl = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

      const requestBody: Record<string, any> = {
        model,
        messages: [
          {
            role: 'system',
            content: '你是高效待办整理引擎，严格只输出合法 JSON 对象：{adviceSummary,actions,duplicatePairs}。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        response_format: { type: 'json_object' },
        temperature: 0.15,
        max_tokens: 1500
      };

      const lowerUrl = endpointUrl.toLowerCase();
      const lowerModel = model.toLowerCase();
      if (lowerUrl.includes('volces.com') || lowerUrl.includes('volcengine.com')) {
        if (lowerModel.includes('doubao-seed-2')) {
          requestBody.reasoning_effort = 'minimal';
        } else if (lowerModel.includes('deepseek') || lowerModel.includes('glm') || lowerModel.includes('doubao')) {
          requestBody.thinking = { type: 'disabled' };
        }
      } else if (lowerUrl.includes('aliyuncs.com') || lowerModel.includes('qwen')) {
        requestBody.enable_thinking = false;
      }

      const response = await fetch(endpointUrl, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify(requestBody)
      });

      if (!response.ok) {
        const errText = await response.text().catch(() => '');
        throw new Error(`OpenAI-compatible organize HTTP ${response.status}: ${errText.slice(0, 200)}`);
      }

      const data: any = await response.json();
      const content = data?.choices?.[0]?.message?.content || '';
      const parsed = parseJsonFromModelText(content);
      const plan = postProcessModelPlan(parsed, taskMap, scheduledSlots, now, tzOffset);

      return {
        ...plan,
        source: 'openai-compatible-organize',
        provider: 'openai-compatible',
        model,
        durationMs: Date.now() - start
      };
    } catch (err: any) {
      console.warn(`⚠️ [${effectiveProvider} 批量整理异常，自动降级本地确定性整理]:`, err?.message || err);
    }
  }

  return buildLocalFallbackOrganizePlan(candidates, now, start, tzOffset);
}
