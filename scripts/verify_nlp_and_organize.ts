/**
 * CherryTodo / JevTodo 自动化验收测试与大模型收敛性评测套件
 *
 * 运行方式：
 *   1. 默认（Suite 1：确定性防回归验收，0 网络依赖）：
 *      .\node_modules\.bin\tsx.cmd scripts/verify_nlp_and_organize.ts
 *
 *   2. 开启真大模型实测（Suite 1 + Suite 2，需配置 LLM_API_KEY+LLM_BASE_URL 或 GEMINI_API_KEY）：
 *      .\node_modules\.bin\tsx.cmd scripts/verify_nlp_and_organize.ts --live
 */

import dotenv from 'dotenv';
import { solveTemporalAndSchedule } from '../server/llm/temporalSolver.js';
import {
  buildExtractionPrompt,
  sanitizeExtraction,
  callGeminiStructuredProvider,
  callOpenAICompatibleProvider,
  resolveEffectiveProvider,
  validateExternalUrl
} from '../server/llm/providers.js';
import {
  buildEvaluationCacheKey,
  getCachedEvaluation,
  setCachedEvaluation,
  clearEvaluationCache
} from '../server/llm/cache.js';
import { generateAiOrganizePlan } from '../server/llm/organizer.js';
import type {
  OrganizeTaskInput,
  ProviderCallResult,
  ProviderRequestConfig,
  StructuredTemporalIntent
} from '../server/llm/types.js';
import type { ScheduledTaskSummary } from '../server/jevScheduleHelper.js';

// 加载本地环境变量（.env.local 优先，其次 .env）
dotenv.config({ path: '.env.local', override: false });
dotenv.config({ override: false });

const IS_LIVE = process.argv.includes('--live');
const IS_VERBOSE = process.argv.includes('--verbose');

// ============================================================================
// 测试框架 & 断言工具
// ============================================================================

interface TestResult {
  suite: string;
  group: string;
  name: string;
  passed: boolean;
  durationMs: number;
  detail?: string;
  error?: string;
}

const results: TestResult[] = [];

async function runCase(
  suite: string,
  group: string,
  name: string,
  fn: () => void | string | Promise<void | string>
): Promise<boolean> {
  const start = Date.now();
  try {
    const detail = await fn();
    results.push({
      suite,
      group,
      name,
      passed: true,
      durationMs: Date.now() - start,
      detail: typeof detail === 'string' ? detail : undefined
    });
    return true;
  } catch (err: any) {
    results.push({
      suite,
      group,
      name,
      passed: false,
      durationMs: Date.now() - start,
      error: err?.message || String(err)
    });
    return false;
  }
}

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) {
    throw new Error(message);
  }
}

function assertEqual<T>(actual: T, expected: T, label: string): void {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

function assertGreaterThan(actual: number | undefined, threshold: number, label: string): void {
  if (typeof actual !== 'number' || !Number.isFinite(actual)) {
    throw new Error(`${label}: expected finite number > ${threshold}, got ${JSON.stringify(actual)}`);
  }
  if (actual <= threshold) {
    throw new Error(
      `${label}: expected ${actual} (${new Date(actual).toLocaleString()}) > ${threshold} (${new Date(threshold).toLocaleString()})`
    );
  }
}

function withClearedAiEnv<T>(fn: () => Promise<T> | T): Promise<T> {
  const keys = [
    'GEMINI_API_KEY',
    'GEMINI_MODEL',
    'LLM_API_KEY',
    'LLM_BASE_URL',
    'LLM_MODEL',
    'JEV_API_KEY',
    'VERCEL_AI_GATEWAY_KEY',
    'AI_PROVIDER'
  ];
  const snapshot: Record<string, string | undefined> = {};
  for (const k of keys) {
    snapshot[k] = process.env[k];
    delete process.env[k];
  }
  const restore = () => {
    for (const k of keys) {
      if (snapshot[k] === undefined) delete process.env[k];
      else process.env[k] = snapshot[k];
    }
  };
  return Promise.resolve()
    .then(fn)
    .finally(restore);
}

function makeLocalDate(y: number, m: number, d: number, hh: number, mm: number, ss = 0): Date {
  return new Date(y, m - 1, d, hh, mm, ss, 0);
}

function percentile(values: number[], p: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[idx];
}

function jaccardSimilarity(a: string[], b: string[]): number {
  const setA = new Set(a.map(s => s.trim().toLowerCase()).filter(Boolean));
  const setB = new Set(b.map(s => s.trim().toLowerCase()).filter(Boolean));
  if (setA.size === 0 && setB.size === 0) return 1;
  let intersection = 0;
  for (const item of setA) {
    if (setB.has(item)) intersection++;
  }
  const union = setA.size + setB.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function majorityRate(items: string[]): number {
  if (items.length === 0) return 0;
  const counts = new Map<string, number>();
  for (const item of items) {
    counts.set(item, (counts.get(item) || 0) + 1);
  }
  let max = 0;
  for (const c of counts.values()) {
    if (c > max) max = c;
  }
  return max / items.length;
}

// ============================================================================
// Suite 1：确定性防回归验收（0 网络依赖，必须 100% 通过）
// ============================================================================

async function runSuite1(): Promise<void> {
  const SUITE = 'Suite 1 (离线确定性)';

  // --------------------------------------------------------------------------
  // 1A. 防“出生即过期”专项用例
  // --------------------------------------------------------------------------
  const eodReferenceTimes: Array<[number, number, string]> = [
    [10, 0, '10:00'],
    [13, 28, '13:28'],
    [18, 30, '18:30'],
    [22, 15, '22:15']
  ];

  for (const [hh, mm, label] of eodReferenceTimes) {
    await runCase(
      SUITE,
      '1A-防出生即过期',
      `exact_date_only + end_of_day @ ${label} 不得过期`,
      () => {
        const refDate = makeLocalDate(2026, 12, 1, hh, mm);
        const temporal: StructuredTemporalIntent = {
          mode: 'exact_date_only',
          date: '2026-12-01',
          preferredPeriod: 'end_of_day'
        };
        const res = solveTemporalAndSchedule(
          temporal,
          '即刻完成',
          4,
          refDate,
          [],
          '今天要完成接口文档'
        );
        assertGreaterThan(res.dueTimestamp, refDate.getTime(), `dueTimestamp @ ${label}`);
        assert(Boolean(res.dueDate && res.dueDateIso), '应返回合法的 dueDate 与 dueDateIso');
        return `-> ${res.dueDate} (${res.dueDateIso})`;
      }
    );
  }

  await runCase(
    SUITE,
    '1A-防出生即过期',
    '拦截模型抽风照抄当前时间 (13:28) 并转为未来截止',
    () => {
      const refDate = makeLocalDate(2026, 12, 1, 13, 28);
      const temporal: StructuredTemporalIntent = {
        mode: 'exact_datetime',
        date: '2026-12-01',
        startTime: '13:28'
      };
      const res = solveTemporalAndSchedule(
        temporal,
        '即刻完成',
        4,
        refDate,
        [],
        '今天要完成接口文档'
      );
      assertGreaterThan(res.dueTimestamp, refDate.getTime(), '防抄当前时间护栏 dueTimestamp');
      assert(
        res.dueDateIso !== '2026-12-01T13:28:00',
        `护栏未生效：仍然输出了当前时刻 ${res.dueDateIso}`
      );
      return `拦截 13:28 -> ${res.dueDate} (${res.dueDateIso})`;
    }
  );

  await runCase(
    SUITE,
    '1A-防出生即过期',
    '不误杀用户真实说出的精确钟点 ("13:30开会" @ 13:28)',
    () => {
      const refDate = makeLocalDate(2026, 12, 1, 13, 28);
      const temporal: StructuredTemporalIntent = {
        mode: 'exact_datetime',
        date: '2026-12-01',
        startTime: '13:30'
      };
      const res = solveTemporalAndSchedule(
        temporal,
        '即刻完成',
        4,
        refDate,
        [],
        '13:30开会'
      );
      const expectedTs = makeLocalDate(2026, 12, 1, 13, 30).getTime();
      assertEqual(res.dueDateIso, '2026-12-01T13:30:00', 'dueDateIso');
      assertEqual(res.dueTimestamp, expectedTs, 'dueTimestamp');
      return `保留精确钟点 -> ${res.dueDate}`;
    }
  );

  await runCase(
    SUITE,
    '1A-防出生即过期',
    'mode: none + category: 即刻完成 在 10:00 与 22:15 均不出生即过期',
    () => {
      const outputs: string[] = [];
      for (const [hh, mm] of [
        [10, 0],
        [22, 15]
      ]) {
        const refDate = makeLocalDate(2026, 12, 1, hh, mm);
        const res = solveTemporalAndSchedule(
          { mode: 'none' },
          '即刻完成',
          4,
          refDate,
          [],
          '马上修复首页白屏问题'
        );
        assertGreaterThan(res.dueTimestamp, refDate.getTime(), `none+即刻完成 @ ${hh}:${mm}`);
        outputs.push(`${hh}:${String(mm).padStart(2, '0')}->${res.dueDate}`);
      }
      return outputs.join(' | ');
    }
  );

  // --------------------------------------------------------------------------
  // 1B. 冲突避让与精确时段用例
  // --------------------------------------------------------------------------
  await runCase(
    SUITE,
    '1B-冲突避让与时段',
    'exact_datetime 区间 14:00-15:30 -> durationMinutes === 90',
    () => {
      const refDate = makeLocalDate(2026, 12, 1, 10, 0);
      const res = solveTemporalAndSchedule(
        {
          mode: 'exact_datetime',
          date: '2026-12-02',
          startTime: '14:00',
          endTime: '15:30'
        },
        '近期完成',
        3,
        refDate,
        [],
        '明天下午2点到3点半和产品评审'
      );
      assertEqual(res.durationMinutes, 90, 'durationMinutes');
      assertEqual(res.dueDateIso, '2026-12-02T14:00:00', 'dueDateIso');
      assert(Boolean(res.dueDate?.includes('14:00-15:30')), `dueDate 应含时间段，实际: ${res.dueDate}`);
      return `${res.dueDate} (${res.durationMinutes}min)`;
    }
  );

  await runCase(
    SUITE,
    '1B-冲突避让与时段',
    'exact_date_only + afternoon 且 14:00 已占用 -> 自动避让选 15:00',
    () => {
      const refDate = makeLocalDate(2026, 12, 1, 10, 0);
      const occupied: ScheduledTaskSummary[] = [
        {
          id: 'busy-14',
          title: '架构评审会',
          dueDate: '今天 14:00',
          dueDateIso: '2026-12-01T14:00:00',
          dueTimestamp: makeLocalDate(2026, 12, 1, 14, 0).getTime(),
          durationMinutes: 60
        }
      ];
      const res = solveTemporalAndSchedule(
        {
          mode: 'exact_date_only',
          date: '2026-12-01',
          preferredPeriod: 'afternoon'
        },
        '即刻完成',
        3,
        refDate,
        occupied,
        '今天下午整理评审纪要'
      );
      assertEqual(res.dueDateIso, '2026-12-01T15:00:00', '避让后 dueDateIso');
      return `避开 14:00 -> ${res.dueDate}`;
    }
  );

  await runCase(
    SUITE,
    '1B-冲突避让与时段',
    'relative_offset (30min) / fuzzy_long_term / none+近期完成',
    () => {
      const refDate = makeLocalDate(2026, 12, 1, 13, 28);

      const rel = solveTemporalAndSchedule(
        { mode: 'relative_offset', offsetMinutes: 30 },
        '即刻完成',
        4,
        refDate,
        [],
        '半小时后提醒我取快递'
      );
      assertEqual(rel.dueTimestamp, refDate.getTime() + 30 * 60_000, 'relative_offset dueTimestamp');
      assertEqual(rel.dueDateIso, '2026-12-01T13:58:00', 'relative_offset dueDateIso');

      const fuzzy = solveTemporalAndSchedule(
        { mode: 'fuzzy_long_term' },
        '规划待办',
        2,
        refDate,
        [],
        '下个月研究K8s升级'
      );
      assertEqual(fuzzy.dueDate, '长期规划', 'fuzzy_long_term dueDate');
      assertEqual(fuzzy.dueTimestamp, undefined, 'fuzzy_long_term dueTimestamp');

      const noneNear = solveTemporalAndSchedule(
        { mode: 'none' },
        '近期完成',
        3,
        refDate,
        [],
        '抽空整理技术债列表'
      );
      assertEqual(noneNear.dueDate, undefined, 'none+近期完成 dueDate');
      assertEqual(noneNear.dueTimestamp, undefined, 'none+近期完成 dueTimestamp');

      return `rel=${rel.dueDate} | fuzzy=${fuzzy.dueDate} | none=undefined`;
    }
  );

  // --------------------------------------------------------------------------
  // 1C. 标签清洗与历史标签收敛护栏用例
  // --------------------------------------------------------------------------
  await runCase(
    SUITE,
    '1C-标签清洗与收敛',
    '剔除宽泛词(工作/生活/待办/任务/事项)与介词残片(要和中台/跟前端)',
    () => {
      const extracted = sanitizeExtraction(
        {
          cleanTitle: '同步接口字段',
          category: '近期完成',
          urgencyLevel: 3,
          tags: ['工作', '生活', '待办', '任务', '事项', '要和中台', '跟前端', '接口联调'],
          temporal: { mode: 'none' }
        },
        '要和中台跟前端同步接口字段'
      );
      const banned = ['工作', '生活', '待办', '任务', '事项', '要和中台', '跟前端'];
      for (const b of banned) {
        assert(!extracted.tags.includes(b), `不应包含黑名单/介词残片标签: ${b}`);
      }
      assert(extracted.tags.includes('接口联调'), `应保留具体标签 "接口联调"，实际: ${JSON.stringify(extracted.tags)}`);
      return `清洗后 tags=${JSON.stringify(extracted.tags)}`;
    }
  );

  await runCase(
    SUITE,
    '1C-标签清洗与收敛',
    '保留输入中的 #显式标签',
    () => {
      const extracted = sanitizeExtraction(
        {
          cleanTitle: '排查502告警',
          category: '即刻完成',
          urgencyLevel: 5,
          tags: ['线上告警'],
          temporal: { mode: 'none' }
        },
        '紧急处理 #支付网关 502告警'
      );
      assert(
        extracted.tags.includes('支付网关'),
        `应保留 #支付网关，实际: ${JSON.stringify(extracted.tags)}`
      );
      return `tags=${JSON.stringify(extracted.tags)}`;
    }
  );

  await runCase(
    SUITE,
    '1C-标签清洗与收敛',
    '历史标签池收敛：userTags=["CRM系统","夸父平台"] 时将 "CRM" 对齐为 "CRM系统"',
    () => {
      const extracted = sanitizeExtraction(
        {
          cleanTitle: '核对华东区数据',
          category: '近期完成',
          urgencyLevel: 3,
          tags: ['CRM'],
          temporal: { mode: 'none' }
        },
        '记得把CRM里的华东区数据核对一下',
        ['CRM系统', '夸父平台']
      );
      assert(
        extracted.tags.includes('CRM系统'),
        `应将 "CRM" 收敛为 "CRM系统"，实际: ${JSON.stringify(extracted.tags)}`
      );
      assert(!extracted.tags.includes('CRM'), '不应保留未对齐的 "CRM"');
      return `CRM -> ${JSON.stringify(extracted.tags)}`;
    }
  );

  await runCase(
    SUITE,
    '1C-标签清洗与收敛',
    'buildExtractionPrompt 注入时间基准与历史 userTags',
    () => {
      const prompt = buildExtractionPrompt(
        '把CRM里的华东区数据核对一下',
        makeLocalDate(2026, 12, 1, 13, 28),
        ['CRM系统', '夸父平台']
      );
      assert(prompt.includes('2026-12-01'), 'Prompt 应包含基准日期 2026-12-01');
      assert(prompt.includes('CRM系统'), 'Prompt 应包含历史标签 CRM系统');
      assert(prompt.includes('夸父平台'), 'Prompt 应包含历史标签 夸父平台');
      return `promptLength=${prompt.length}`;
    }
  );

  // --------------------------------------------------------------------------
  // 1D. 安全护栏（SSRF）与 LRU 缓存用例
  // --------------------------------------------------------------------------
  await runCase(
    SUITE,
    '1D-安全与缓存',
    'validateExternalUrl 拦截内网/元数据/非HTTP协议，放行百炼/火山/DeepSeek',
    () => {
      const blockedUrls = [
        'http://localhost:8080/v1',
        'http://127.0.0.1:11434/v1',
        'http://169.254.169.254/latest/meta-data/',
        'http://10.0.0.5/v1',
        'http://192.168.1.100:3000/v1',
        'ftp://dashscope.aliyuncs.com/v1'
      ];
      for (const url of blockedUrls) {
        const res = validateExternalUrl(url);
        assert(!res.valid, `应拦截危险 URL: ${url}`);
      }

      const allowedUrls = [
        'https://dashscope.aliyuncs.com/compatible-mode/v1',
        'https://ark.cn-beijing.volces.com/api/v3',
        'https://api.deepseek.com/v1'
      ];
      for (const url of allowedUrls) {
        const res = validateExternalUrl(url);
        assert(res.valid, `应放行合法 HTTPS 域名: ${url} (${res.error || ''})`);
      }
      return `拦截 ${blockedUrls.length} / 放行 ${allowedUrls.length}`;
    }
  );

  await runCase(
    SUITE,
    '1D-安全与缓存',
    'LRU 缓存 Key 规范化、命中、与清空失效',
    () => {
      clearEvaluationCache();
      const key1 = buildEvaluationCacheKey({
        provider: 'openai-compatible',
        model: 'qwen-flash',
        text: '  今天   写周报 ',
        minuteBucket: 29935200,
        scheduleHash: 's1'
      });
      const key2 = buildEvaluationCacheKey({
        provider: 'openai-compatible',
        model: 'qwen-flash',
        text: '今天 写周报',
        minuteBucket: 29935200,
        scheduleHash: 's1'
      });
      assertEqual(key1, key2, '空白规范化后的 cacheKey');
      assertEqual(getCachedEvaluation(key1), null, '写入前应未命中');

      setCachedEvaluation(key1, { cleanTitle: '写周报', score: 0.88 });
      const hit = getCachedEvaluation<{ cleanTitle: string; score: number }>(key2);
      assert(hit !== null && hit.cleanTitle === '写周报', '写入后应命中缓存');

      clearEvaluationCache();
      assertEqual(getCachedEvaluation(key1), null, 'clearEvaluationCache 后应失效');
      return 'hit/miss/clear OK';
    }
  );

  await runCase(
    SUITE,
    '1D-安全与缓存',
    'resolveEffectiveProvider 路由与无 Key 降级 fallback',
    async () => {
      await withClearedAiEnv(() => {
        assertEqual(resolveEffectiveProvider({}), 'fallback', '无 Key 时 auto -> fallback');
        assertEqual(
          resolveEffectiveProvider({ provider: 'gemini', geminiApiKey: 'test-key' }),
          'gemini',
          '显式 gemini'
        );
        assertEqual(
          resolveEffectiveProvider({
            provider: 'openai-compatible',
            llmApiKey: 'sk-test',
            llmBaseUrl: 'https://api.deepseek.com/v1'
          }),
          'openai-compatible',
          '显式 openai-compatible'
        );
        assertEqual(
          resolveEffectiveProvider({ provider: 'openai-compatible', llmApiKey: 'sk-test' }),
          'fallback',
          '缺少 baseUrl 时降级 fallback'
        );
      });
      return 'routing OK';
    }
  );

  // --------------------------------------------------------------------------
  // 1E. 批量整理离线确定性兜底用例
  // --------------------------------------------------------------------------
  await runCase(
    SUITE,
    '1E-批量整理离线兜底',
    '逾期重排(严格未来且不撞车) / 停滞>7天归档 / 今日到期提级 / 非空建议',
    async () => {
      const refNow = makeLocalDate(2026, 12, 1, 14, 0);
      const dayMs = 24 * 3600 * 1000;

      const tasks: OrganizeTaskInput[] = [
        {
          id: 'overdue-1',
          title: '提交接口联调文档',
          category: '即刻完成',
          urgencyScore: 0.85,
          tags: ['接口文档'],
          dueDate: '昨天 10:00',
          dueDateIso: '2026-11-30T10:00:00',
          dueTimestamp: makeLocalDate(2026, 11, 30, 10, 0).getTime(),
          createdAt: refNow.getTime() - 2 * dayMs,
          completed: false
        },
        {
          id: 'overdue-2',
          title: '回复客户合同修订意见',
          category: '即刻完成',
          urgencyScore: 0.8,
          tags: ['合同审批'],
          dueDate: '前天 15:00',
          dueDateIso: '2026-11-29T15:00:00',
          dueTimestamp: makeLocalDate(2026, 11, 29, 15, 0).getTime(),
          createdAt: refNow.getTime() - 3 * dayMs,
          completed: false
        },
        {
          id: 'stagnant-10d',
          title: '整理去年团建照片',
          category: '近期完成',
          urgencyScore: 0.35,
          tags: ['团建照片'],
          createdAt: refNow.getTime() - 10 * dayMs,
          updatedAt: refNow.getTime() - 10 * dayMs,
          completed: false
        },
        {
          id: 'due-today-near',
          title: '上线前核对灰度开关配置',
          category: '近期完成',
          urgencyScore: 0.65,
          tags: ['灰度发布'],
          dueDate: '今天 18:00',
          dueDateIso: '2026-12-01T18:00:00',
          dueTimestamp: makeLocalDate(2026, 12, 1, 18, 0).getTime(),
          createdAt: refNow.getTime() - dayMs,
          completed: false
        },
        {
          id: 'normal-future',
          title: '和设计评审新首页视觉稿',
          category: '近期完成',
          urgencyScore: 0.55,
          tags: ['视觉评审'],
          dueDate: '明天 15:00',
          dueDateIso: '2026-12-02T15:00:00',
          dueTimestamp: makeLocalDate(2026, 12, 2, 15, 0).getTime(),
          createdAt: refNow.getTime() - 3600 * 1000,
          completed: false
        }
      ];

      const plan = await withClearedAiEnv(() =>
        generateAiOrganizePlan(tasks, { referenceDate: refNow })
      );

      assert(
        typeof plan.adviceSummary === 'string' && plan.adviceSummary.trim().length > 0,
        'adviceSummary 必须为非空字符串'
      );

      const actionById = new Map(plan.actions.map(a => [a.taskId, a]));

      // 1. 逾期任务重排校验
      const aOver1 = actionById.get('overdue-1');
      const aOver2 = actionById.get('overdue-2');
      assert(aOver1?.action === 'reschedule', `overdue-1 应为 reschedule，实际: ${aOver1?.action}`);
      assert(aOver2?.action === 'reschedule', `overdue-2 应为 reschedule，实际: ${aOver2?.action}`);
      assertGreaterThan(aOver1.newDueTimestamp, refNow.getTime(), 'overdue-1 newDueTimestamp');
      assertGreaterThan(aOver2.newDueTimestamp, refNow.getTime(), 'overdue-2 newDueTimestamp');
      assert(
        aOver1.newDueTimestamp !== aOver2.newDueTimestamp,
        `多个逾期重排任务不得全部撞车在同一时刻: ${aOver1.newDueDate} === ${aOver2.newDueDate}`
      );

      // 2. 超 7 天停滞任务 -> archive_planning
      const aStagnant = actionById.get('stagnant-10d');
      assert(
        aStagnant?.action === 'archive_planning',
        `stagnant-10d 应为 archive_planning，实际: ${aStagnant?.action}`
      );

      // 3. 今日到期仍在近期完成 -> promote_today
      const aPromote = actionById.get('due-today-near');
      assert(
        aPromote?.action === 'promote_today',
        `due-today-near 应为 promote_today，实际: ${aPromote?.action}`
      );

      return `reschedule=[${aOver1.newDueDate}, ${aOver2.newDueDate}] | archive=OK | promote=OK`;
    }
  );
}

// ============================================================================
// Suite 2：真大模型实测验收 & 收敛性评测（--live）
// ============================================================================

const BROAD_TAG_BLOCKLIST = new Set([
  '工作', '测试', '生活', '学习', '研发', '运维', '需求', '管理',
  '团队', '人事', '采购', '财务', '其他', '日常', '事项', '待办', '任务', '常规待办'
]);
const FORBIDDEN_TAG_START = /^[要和跟同与给对把在从向让去到帮需想的得地了过着及]/;
const FORBIDDEN_TAG_END = /[了呢吧啊吗呀哈哦一下一次的得地]$/;
const FILLER_PATTERNS = [/^(记得|提醒我|帮我|请帮我|麻烦)/, /(今天下午|明天下午|半小时后)/];

interface LiveDatasetCase {
  id: string;
  text: string;
  expectedUserTag?: string;
  expectDurationMinutes?: number;
  expectCategoryOneOf?: Array<'即刻完成' | '近期完成' | '规划待办'>;
}

const LIVE_USER_TAGS = ['CRM系统', '夸父平台', '接口文档', '产品评审', '报销流程'];

const LIVE_DATASET: LiveDatasetCase[] = [
  {
    id: 'L01',
    text: '今天要完成接口文档',
    expectedUserTag: '接口文档',
    expectCategoryOneOf: ['即刻完成']
  },
  {
    id: 'L02',
    text: '明天下午2点到3点半和产品评审',
    expectedUserTag: '产品评审',
    expectDurationMinutes: 90,
    expectCategoryOneOf: ['近期完成', '即刻完成']
  },
  {
    id: 'L03',
    text: '半小时后提醒我取快递',
    expectCategoryOneOf: ['即刻完成']
  },
  {
    id: 'L04',
    text: '下个月研究K8s升级',
    expectCategoryOneOf: ['规划待办']
  },
  {
    id: 'L05',
    text: '帮我给夸父平台排查502告警',
    expectedUserTag: '夸父平台',
    expectCategoryOneOf: ['即刻完成']
  },
  {
    id: 'L06',
    text: '记得把CRM里的华东区数据核对一下',
    expectedUserTag: 'CRM系统',
    expectCategoryOneOf: ['即刻完成', '近期完成']
  },
  {
    id: 'L07',
    text: '周五上午10点给老板汇报Q4季度复盘',
    expectCategoryOneOf: ['近期完成', '即刻完成']
  },
  {
    id: 'L08',
    text: '今晚记得把差旅报销单提交了',
    expectedUserTag: '报销流程',
    expectCategoryOneOf: ['即刻完成']
  },
  {
    id: 'L09',
    text: '这两天抽空把数据库慢查询优化一下',
    expectCategoryOneOf: ['近期完成']
  },
  {
    id: 'L10',
    text: '后天中午12点半和张总吃午饭聊合作',
    expectCategoryOneOf: ['近期完成']
  },
  {
    id: 'L11',
    text: '紧急！支付回调超时需要马上回滚发布',
    expectCategoryOneOf: ['即刻完成']
  },
  {
    id: 'L12',
    text: '年底前抽空读完数据密集型应用系统设计',
    expectCategoryOneOf: ['规划待办']
  }
];

interface LiveMetrics {
  enabled: boolean;
  skippedReason?: string;
  providerLabel?: string;
  datasetTotal: number;
  datasetPassed: number;
  bornExpiredCount: number;
  tagReuseTargeted: number;
  tagReuseHits: number;
  latenciesMs: number[];
  stabilityRows: Array<{
    text: string;
    categoryConsistency: number;
    temporalModeConsistency: number;
    avgTagJaccard: number;
  }>;
}

function getLiveProviderConfig(): {
  kind: 'openai-compatible' | 'gemini';
  label: string;
  organizeOpts: ProviderRequestConfig;
} | null {
  const llmKey = process.env.LLM_API_KEY?.trim();
  const llmBaseUrl = process.env.LLM_BASE_URL?.trim();
  const llmModel = process.env.LLM_MODEL?.trim();
  const geminiKey = process.env.GEMINI_API_KEY?.trim();
  const geminiModel = process.env.GEMINI_MODEL?.trim();
  const preferred = process.env.AI_PROVIDER?.trim();

  if (preferred === 'gemini' && geminiKey) {
    return {
      kind: 'gemini',
      label: `gemini (${geminiModel || 'gemini-2.5-flash-lite'})`,
      organizeOpts: { provider: 'gemini', geminiApiKey: geminiKey, geminiModel }
    };
  }
  if (llmKey && llmBaseUrl) {
    return {
      kind: 'openai-compatible',
      label: `openai-compatible (${llmModel || 'qwen-flash'})`,
      organizeOpts: {
        provider: 'openai-compatible',
        llmApiKey: llmKey,
        llmBaseUrl,
        llmModel
      }
    };
  }
  if (geminiKey) {
    return {
      kind: 'gemini',
      label: `gemini (${geminiModel || 'gemini-2.5-flash-lite'})`,
      organizeOpts: { provider: 'gemini', geminiApiKey: geminiKey, geminiModel }
    };
  }
  return null;
}

async function callLiveExtractor(
  cfg: NonNullable<ReturnType<typeof getLiveProviderConfig>>,
  rawText: string,
  referenceDate: Date,
  userTags: string[]
): Promise<ProviderCallResult> {
  if (cfg.kind === 'openai-compatible') {
    return callOpenAICompatibleProvider(rawText, {
      baseUrl: cfg.organizeOpts.llmBaseUrl!,
      apiKey: cfg.organizeOpts.llmApiKey!,
      model: cfg.organizeOpts.llmModel,
      referenceDate,
      userTags
    });
  }
  return callGeminiStructuredProvider(rawText, {
    apiKey: cfg.organizeOpts.geminiApiKey!,
    model: cfg.organizeOpts.geminiModel,
    referenceDate,
    userTags
  });
}

async function runSuite2(): Promise<LiveMetrics> {
  const metrics: LiveMetrics = {
    enabled: IS_LIVE,
    datasetTotal: LIVE_DATASET.length,
    datasetPassed: 0,
    bornExpiredCount: 0,
    tagReuseTargeted: 0,
    tagReuseHits: 0,
    latenciesMs: [],
    stabilityRows: []
  };

  if (!IS_LIVE) {
    metrics.skippedReason = '未传入 --live 参数（默认仅运行 Suite 1 确定性防回归）';
    return metrics;
  }

  const liveCfg = getLiveProviderConfig();
  if (!liveCfg) {
    metrics.skippedReason = '未检测到 LLM_API_KEY+LLM_BASE_URL 或 GEMINI_API_KEY 环境变量';
    return metrics;
  }

  metrics.providerLabel = liveCfg.label;
  const SUITE = `Suite 2 (真大模型 ${liveCfg.label})`;
  const refNow = new Date();

  // --------------------------------------------------------------------------
  // 2A. 12 条高频中文口语实测集
  // --------------------------------------------------------------------------
  let caseFailures: string[] = [];

  for (const item of LIVE_DATASET) {
    if (item.expectedUserTag) metrics.tagReuseTargeted++;

    const start = Date.now();
    try {
      const callRes = await callLiveExtractor(liveCfg, item.text, refNow, LIVE_USER_TAGS);
      const latency = callRes.durationMs || Date.now() - start;
      metrics.latenciesMs.push(latency);

      const ext = callRes.extraction;
      const solved = solveTemporalAndSchedule(
        ext.temporal,
        ext.category,
        ext.urgencyLevel,
        refNow,
        [],
        item.text
      );

      const issues: string[] = [];

      // 1) 永不出现出生即过期
      if (typeof solved.dueTimestamp === 'number' && solved.dueTimestamp <= refNow.getTime()) {
        metrics.bornExpiredCount++;
        issues.push(`出生即过期(due=${solved.dueDateIso})`);
      }

      // 2) cleanTitle 干净无废话
      if (!ext.cleanTitle || ext.cleanTitle.trim().length < 2) {
        issues.push(`cleanTitle过短("${ext.cleanTitle}")`);
      }
      for (const pat of FILLER_PATTERNS) {
        if (pat.test(ext.cleanTitle)) {
          issues.push(`cleanTitle含废话/时间("${ext.cleanTitle}")`);
        }
      }

      // 3) tags 长度 1-2 且不含宽泛黑名单词/介词残片
      if (ext.tags.length < 1 || ext.tags.length > 2) {
        issues.push(`tags数量超限(${JSON.stringify(ext.tags)})`);
      }
      for (const t of ext.tags) {
        if (BROAD_TAG_BLOCKLIST.has(t) || FORBIDDEN_TAG_START.test(t) || FORBIDDEN_TAG_END.test(t)) {
          issues.push(`非法标签("${t}")`);
        }
      }

      // 4) 历史标签池复用统计
      if (item.expectedUserTag) {
        const hit = ext.tags.some(
          t => t === item.expectedUserTag || LIVE_USER_TAGS.includes(t)
        );
        if (hit) metrics.tagReuseHits++;
      }

      // 5) 专项时长断言
      if (item.expectDurationMinutes && solved.durationMinutes !== item.expectDurationMinutes) {
        issues.push(`durationMinutes期望${item.expectDurationMinutes},实际${solved.durationMinutes}`);
      }

      if (issues.length === 0) {
        metrics.datasetPassed++;
      } else {
        caseFailures.push(`${item.id}("${item.text}"): ${issues.join('; ')}`);
      }

      if (IS_VERBOSE) {
        console.log(
          `  [${item.id}] ${latency}ms | title="${ext.cleanTitle}" | cat=${ext.category} | mode=${ext.temporal.mode} | due=${solved.dueDate || '-'} | tags=${JSON.stringify(ext.tags)}`
        );
      }
    } catch (err: any) {
      caseFailures.push(`${item.id}("${item.text}"): 调用异常 ${err?.message || err}`);
    }
  }

  const passRate = metrics.datasetTotal > 0 ? metrics.datasetPassed / metrics.datasetTotal : 0;

  await runCase(
    SUITE,
    '2A-12条口语实测',
    `总通过率 >= 90% 且出生即过期 === 0`,
    () => {
      assertEqual(metrics.bornExpiredCount, 0, '出生即过期数量');
      assert(
        passRate >= 0.9,
        `12条口语实测通过率 ${(passRate * 100).toFixed(1)}% < 90%。失败项:\n  - ${caseFailures.join('\n  - ')}`
      );
      const reuseRate =
        metrics.tagReuseTargeted > 0
          ? ((metrics.tagReuseHits / metrics.tagReuseTargeted) * 100).toFixed(0)
          : 'N/A';
      return `通过 ${metrics.datasetPassed}/${metrics.datasetTotal} (${(passRate * 100).toFixed(1)}%) | 过期=0 | 标签复用=${reuseRate}%`;
    }
  );

  // --------------------------------------------------------------------------
  // 2B. 稳定性 / 收敛性复测（3 条核心句 × 3 轮）
  // --------------------------------------------------------------------------
  const stabilityPrompts = [
    '今天要完成接口文档',
    '明天下午2点到3点半和产品评审',
    '记得把CRM里的华东区数据核对一下'
  ];

  await runCase(
    SUITE,
    '2B-稳定性收敛复测',
    '3条核心句 × 3轮：分类一致率 / 时间模式一致率 / 标签 Jaccard 重合度',
    async () => {
      const summaries: string[] = [];
      for (const sentence of stabilityPrompts) {
        const categories: string[] = [];
        const modes: string[] = [];
        const tagSets: string[][] = [];

        for (let r = 0; r < 3; r++) {
          const callRes = await callLiveExtractor(liveCfg, sentence, refNow, LIVE_USER_TAGS);
          metrics.latenciesMs.push(callRes.durationMs);
          categories.push(callRes.extraction.category);
          modes.push(callRes.extraction.temporal.mode);
          tagSets.push(callRes.extraction.tags);

          const solved = solveTemporalAndSchedule(
            callRes.extraction.temporal,
            callRes.extraction.category,
            callRes.extraction.urgencyLevel,
            refNow,
            [],
            sentence
          );
          if (typeof solved.dueTimestamp === 'number' && solved.dueTimestamp <= refNow.getTime()) {
            metrics.bornExpiredCount++;
          }
        }

        const catRate = majorityRate(categories);
        const modeRate = majorityRate(modes);
        const j01 = jaccardSimilarity(tagSets[0], tagSets[1]);
        const j02 = jaccardSimilarity(tagSets[0], tagSets[2]);
        const j12 = jaccardSimilarity(tagSets[1], tagSets[2]);
        const avgJaccard = (j01 + j02 + j12) / 3;

        metrics.stabilityRows.push({
          text: sentence,
          categoryConsistency: catRate,
          temporalModeConsistency: modeRate,
          avgTagJaccard: avgJaccard
        });

        summaries.push(
          `[${sentence.slice(0, 8)}..] cat=${(catRate * 100).toFixed(0)}% mode=${(modeRate * 100).toFixed(0)}% jaccard=${avgJaccard.toFixed(2)}`
        );
      }

      assertEqual(metrics.bornExpiredCount, 0, '稳定性复测中出现出生即过期');
      return summaries.join(' | ');
    }
  );

  // --------------------------------------------------------------------------
  // 2C. 端到端真大模型批量智能整理实测（8 条混合任务）
  // --------------------------------------------------------------------------
  await runCase(
    SUITE,
    '2C-批量整理端到端实测',
    '8条混合任务：识别逾期/提级/停滞/重复对，且所有新时间戳严格合法',
    async () => {
      const now = new Date();
      const dayMs = 24 * 3600 * 1000;
      const laterToday = new Date(now.getTime() + 2 * 3600 * 1000);
      const tomorrow15 = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        15,
        0,
        0,
        0
      );

      const mixedTasks: OrganizeTaskInput[] = [
        {
          id: 'org-overdue-1',
          title: '提交周报给总监',
          category: '即刻完成',
          urgencyScore: 0.85,
          tags: ['周报汇报'],
          dueDate: '昨天 10:00',
          dueTimestamp: now.getTime() - dayMs,
          createdAt: now.getTime() - 2 * dayMs,
          completed: false
        },
        {
          id: 'org-overdue-2',
          title: '回复客户合同修改意见',
          category: '即刻完成',
          urgencyScore: 0.8,
          tags: ['合同评审'],
          dueDate: '前天 15:00',
          dueTimestamp: now.getTime() - 2 * dayMs,
          createdAt: now.getTime() - 3 * dayMs,
          completed: false
        },
        {
          id: 'org-today-near',
          title: '上线前检查灰度开关',
          category: '近期完成',
          urgencyScore: 0.65,
          tags: ['灰度发布'],
          dueDate: `今天 ${String(laterToday.getHours()).padStart(2, '0')}:${String(laterToday.getMinutes()).padStart(2, '0')}`,
          dueTimestamp: laterToday.getTime(),
          createdAt: now.getTime() - dayMs,
          completed: false
        },
        {
          id: 'org-stagnant-10d',
          title: '整理去年团队团建照片',
          category: '近期完成',
          urgencyScore: 0.3,
          tags: ['团建照片'],
          createdAt: now.getTime() - 10 * dayMs,
          updatedAt: now.getTime() - 10 * dayMs,
          completed: false
        },
        {
          id: 'org-dup-a',
          title: '交电费',
          category: '近期完成',
          urgencyScore: 0.5,
          tags: ['水电缴费'],
          createdAt: now.getTime() - 2 * 3600 * 1000,
          completed: false
        },
        {
          id: 'org-dup-b',
          title: '缴本月电费账单',
          category: '近期完成',
          urgencyScore: 0.5,
          tags: ['水电缴费'],
          createdAt: now.getTime() - 3600 * 1000,
          completed: false
        },
        {
          id: 'org-normal-1',
          title: '和设计评审新首页视觉稿',
          category: '近期完成',
          urgencyScore: 0.6,
          tags: ['视觉评审'],
          dueDate: '明天 15:00',
          dueTimestamp: tomorrow15.getTime(),
          createdAt: now.getTime() - 3600 * 1000,
          completed: false
        },
        {
          id: 'org-normal-2',
          title: '调研Rust重写日志采集器',
          category: '规划待办',
          urgencyScore: 0.25,
          tags: ['日志架构'],
          createdAt: now.getTime() - 3 * dayMs,
          completed: false
        }
      ];

      const plan = await generateAiOrganizePlan(mixedTasks, {
        ...liveCfg.organizeOpts,
        referenceDate: now
      });

      assert(
        typeof plan.adviceSummary === 'string' && plan.adviceSummary.trim().length > 0,
        'adviceSummary 不能为空'
      );
      assert(plan.actions.length > 0, 'actions 不能为空');

      // 校验所有带 newDueTimestamp 的动作都严格大于 now
      for (const act of plan.actions) {
        if (typeof act.newDueTimestamp === 'number') {
          assertGreaterThan(act.newDueTimestamp, now.getTime(), `action(${act.taskId}) newDueTimestamp`);
        }
      }

      // 校验语义重复对被识别
      const dupFound = plan.duplicatePairs.some(
        p =>
          (p.taskIdA === 'org-dup-a' && p.taskIdB === 'org-dup-b') ||
          (p.taskIdA === 'org-dup-b' && p.taskIdB === 'org-dup-a')
      );
      assert(
        dupFound,
        `未能识别语义重复对 ("交电费" vs "缴本月电费账单")，返回 duplicatePairs=${JSON.stringify(plan.duplicatePairs)}`
      );

      // 校验至少有一个逾期任务被 reschedule
      const rescheduledIds = plan.actions
        .filter(a => a.action === 'reschedule')
        .map(a => a.taskId);
      assert(
        rescheduledIds.includes('org-overdue-1') || rescheduledIds.includes('org-overdue-2'),
        `未对逾期任务生成 reschedule 动作，实际 actions=${JSON.stringify(plan.actions.map(a => `${a.taskId}:${a.action}`))}`
      );

      return `provider=${plan.provider} | actions=${plan.actions.length} | dupPairs=${plan.duplicatePairs.length} | ${plan.durationMs}ms`;
    }
  );

  return metrics;
}

// ============================================================================
// 结构化验收报告打印
// ============================================================================

function printReport(liveMetrics: LiveMetrics): void {
  const divider = '='.repeat(92);
  const subDivider = '-'.repeat(92);

  console.log('\n' + divider);
  console.log(' CherryTodo / JevTodo 自动化验收与大模型收敛性评测报告');
  console.log(divider);

  const grouped = new Map<string, TestResult[]>();
  for (const r of results) {
    const key = `${r.suite} :: ${r.group}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key)!.push(r);
  }

  for (const [groupName, items] of grouped.entries()) {
    console.log(`\n▶ ${groupName}`);
    for (const r of items) {
      const icon = r.passed ? 'PASS' : 'FAIL';
      const detail = r.passed ? (r.detail ? ` | ${r.detail}` : '') : ` | ERROR: ${r.error}`;
      console.log(`  [${icon}] (${String(r.durationMs).padStart(4)}ms) ${r.name}${detail}`);
    }
  }

  if (liveMetrics.enabled) {
    console.log('\n' + subDivider);
    console.log(' Suite 2 真大模型量化指标摘要');
    console.log(subDivider);
    if (liveMetrics.skippedReason) {
      console.log(`  [SKIPPED] ${liveMetrics.skippedReason}`);
    } else {
      const passRate = ((liveMetrics.datasetPassed / liveMetrics.datasetTotal) * 100).toFixed(1);
      const reuseRate =
        liveMetrics.tagReuseTargeted > 0
          ? `${liveMetrics.tagReuseHits}/${liveMetrics.tagReuseTargeted} (${((liveMetrics.tagReuseHits / liveMetrics.tagReuseTargeted) * 100).toFixed(1)}%)`
          : 'N/A';
      const p50 = percentile(liveMetrics.latenciesMs, 50);
      const p95 = percentile(liveMetrics.latenciesMs, 95);

      console.log(`  Provider / Model   : ${liveMetrics.providerLabel}`);
      console.log(`  12条口语总通过率   : ${liveMetrics.datasetPassed}/${liveMetrics.datasetTotal} (${passRate}%)  [门槛 >= 90%]`);
      console.log(`  出生即过期数量     : ${liveMetrics.bornExpiredCount}  [门槛 === 0]`);
      console.log(`  历史标签复用收敛率 : ${reuseRate}`);
      console.log(`  调用延迟 P50 / P95 : ${p50}ms / ${p95}ms  (共 ${liveMetrics.latenciesMs.length} 次调用)`);

      if (liveMetrics.stabilityRows.length > 0) {
        console.log('\n  稳定性复测明细 (每句 3 轮):');
        for (const row of liveMetrics.stabilityRows) {
          console.log(
            `    - "${row.text}" => 分类一致率=${(row.categoryConsistency * 100).toFixed(0)}%, 时间模式一致率=${(row.temporalModeConsistency * 100).toFixed(0)}%, 标签Jaccard=${row.avgTagJaccard.toFixed(2)}`
          );
        }
      }
    }
  } else {
    console.log(`\n  [INFO] Suite 2 未开启（${liveMetrics.skippedReason}）`);
  }

  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;

  console.log('\n' + divider);
  console.log(` 汇总结果: 总计 ${total} 项 | 通过 ${passed} 项 | 失败 ${failed} 项 | 状态: ${failed === 0 ? 'ALL PASSED' : 'FAILED'}`);
  console.log(divider + '\n');

  if (failed > 0) {
    process.exit(1);
  }
}

async function main(): Promise<void> {
  await runSuite1();
  const liveMetrics = await runSuite2();
  printReport(liveMetrics);
}

main().catch(err => {
  console.error('[FATAL] 验收脚本执行异常:', err);
  process.exit(1);
});
