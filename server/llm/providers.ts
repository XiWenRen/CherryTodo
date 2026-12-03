import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import {
  DAY_MS,
  DEFAULT_TZ_OFFSET_MINUTES,
  getWallClockParts,
  normalizeTzOffsetMinutes,
  pad2
} from '../../src/shared/time/index.js';
import {
  EffectiveProvider,
  GeminiModelId,
  ProviderCallResult,
  ProviderRequestConfig,
  StructuredRecurrenceIntent,
  StructuredTaskExtraction,
  StructuredTemporalIntent
} from './types.js';

const geminiClients = new Map<string, GoogleGenAI>();

export function getGeminiClient(apiKey: string): GoogleGenAI {
  let client = geminiClients.get(apiKey);
  if (!client) {
    client = new GoogleGenAI({ apiKey });
    geminiClients.set(apiKey, client);
  }
  return client;
}

export const TASK_EXTRACTION_JSON_SCHEMA = {
  type: 'object',
  properties: {
    cleanTitle: {
      type: 'string',
      description: '简洁精准的待办核心标题，去除时间日期词汇、#标签和“记得/提醒我/帮我”等口语废话，保留核心动作与对象'
    },
    category: {
      type: 'string',
      enum: ['即刻完成', '近期完成', '规划待办'],
      description: '执行时机：今天内或紧急为即刻完成；本周/几天内为近期完成；下月/长期/随时为规划待办'
    },
    urgencyLevel: {
      type: 'integer',
      minimum: 1,
      maximum: 5,
      description: '紧迫度1-5整数：1极低缓，2低缓，3常规，4紧迫，5极度紧迫/线上故障'
    },
    tags: {
      type: 'array',
      items: { type: 'string' },
      minItems: 1,
      maxItems: 2,
      description: '1到2个具体细粒度事件或主体标签(2-6字)，严禁输出工作/生活/学习/测试/其他/待办/任务/日常等宽泛词，严禁带介词助词'
    },
    temporal: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['none', 'exact_datetime', 'exact_date_only', 'relative_offset', 'fuzzy_long_term']
        },
        date: { type: 'string', description: 'YYYY-MM-DD 格式日期，仅在能确定具体日期时填写' },
        startTime: { type: 'string', description: 'HH:MM 24小时制开始时间，仅在有明确钟点时填写' },
        endTime: { type: 'string', description: 'HH:MM 24小时制结束时间，仅在有时间范围时填写' },
        offsetMinutes: { type: 'integer', description: '相对当前时间的分钟偏移，如半小时后填30，2小时后填120' },
        preferredPeriod: {
          type: 'string',
          enum: ['morning', 'noon', 'afternoon', 'evening', 'end_of_day', 'any']
        },
        estimatedMinutes: { type: 'integer', description: '预估耗时分钟数，默认可不填或30-60' }
      },
      required: ['mode']
    },
    recurrence: {
      type: 'object',
      description: '仅当任务具有周期性、重复性或特殊循环规律时填写',
      properties: {
        isRecurring: { type: 'boolean' },
        frequency: {
          type: 'string',
          enum: ['daily', 'workdays', 'weekends', 'weekly', 'monthly', 'yearly']
        },
        interval: { type: 'integer', minimum: 1, description: '间隔周期数，默认1；隔天=daily+2，每两周=weekly+2，每季度=monthly+3' },
        byWeekdays: {
          type: 'array',
          items: { type: 'integer', minimum: 1, maximum: 7 },
          description: '1=周一..7=周日'
        },
        byMonthDay: { type: 'integer', description: '1-31，或-1表示每月最后一天' },
        byMonth: { type: 'integer', minimum: 1, maximum: 12 },
        bySetPos: {
          type: 'object',
          properties: {
            nth: { type: 'integer', enum: [1, 2, 3, 4, -1] },
            weekday: { type: 'integer', minimum: 1, maximum: 7 }
          },
          required: ['nth', 'weekday']
        },
        timeOfDay: { type: 'string', description: 'HH:MM 24小时制' },
        anchorMode: { type: 'string', enum: ['schedule', 'completion'] },
        endType: { type: 'string', enum: ['never', 'until', 'count'] },
        untilDate: { type: 'string', description: 'YYYY-MM-DD' },
        maxCount: { type: 'integer', minimum: 1 }
      },
      required: ['isRecurring']
    },
    needsCleanup: {
      type: 'boolean',
      description: '是否明显为无实质意义测试废话或已过期冗余'
    }
  },
  required: ['cleanTitle', 'category', 'urgencyLevel', 'tags', 'temporal']
};

const WEEKDAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function formatReferenceHeader(nowMs: number, tzOffsetMinutes: number): string {
  const p = getWallClockParts(nowMs, tzOffsetMinutes);
  const wd = WEEKDAYS_ZH[p.weekday];
  return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)} (${wd})`;
}

export function buildExtractionPrompt(
  rawText: string,
  referenceDate: Date = new Date(),
  userTags?: string[],
  tzOffsetMinutes: number = DEFAULT_TZ_OFFSET_MINUTES
): string {
  const cleanUserTags = Array.from(
    new Set(
      (userTags || [])
        .map(t => (typeof t === 'string' ? t.trim().replace(/^#/, '') : ''))
        .filter(t => t.length >= 2 && t.length <= 15 && t !== '常规待办')
    )
  ).slice(0, 20);

  const tagLine = cleanUserTags.length > 0
    ? `已有标签(语义相近优先复用):${cleanUserTags.join(',')}\n`
    : '';

  const nowMs = referenceDate instanceof Date && !isNaN(referenceDate.getTime())
    ? referenceDate.getTime()
    : Date.now();
  const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes);
  const pNow = getWallClockParts(nowMs, tzOffset);
  const todayYmd = `${pNow.year}-${pad2(pNow.month)}-${pad2(pNow.day)}`;
  const pTom = getWallClockParts(nowMs + DAY_MS, tzOffset);
  const tomorrowYmd = `${pTom.year}-${pad2(pTom.month)}-${pad2(pTom.day)}`;

  return `当前基准:${formatReferenceHeader(nowMs, tzOffset)}
${tagLine}规则:
- cleanTitle:精简动作短语,去时间/周期重复词/口语废话/#标签
- category:即刻完成(今日/紧急)|近期完成(几天/本周)|规划待办(长期/随时)
- urgencyLevel:1-5整数
- tags:1-2个2-6字具体事件或主体标签(禁工作/生活/学习/测试/待办/任务等宽泛词及介词残片)
- temporal:
  * date必须为YYYY-MM-DD数字格式(严禁写今日/明日等中文)
  * 仅在明确说出钟点(如下午3点/13:00-14:00/明早9点半)时用exact_datetime(填date,startTime,可选endTime)
  * 只说日期或截止日(如今天要完成/明天交周报/周五前提交)未说具体几点,必须用exact_date_only+date+preferredPeriod="end_of_day",严禁把基准时间钟点抄入startTime!
  * 其它:relative_offset(offsetMinutes)|fuzzy_long_term|none;preferredPeriod可选morning/noon/afternoon/evening/end_of_day/any
- recurrence(仅重复/周期/规律性任务填写,普通一次性任务省略或isRecurring=false):
  * frequency:daily|workdays|weekends|weekly|monthly|yearly;interval>=1(隔天=daily+2,每季度=monthly+3)
  * byWeekdays:[1..7](1=周一..7=周日);byMonthDay:1..31或-1(月末);bySetPos:{nth:1..4|-1,weekday:1..7}(如每月第1个周一/最后一个周五)
  * timeOfDay:"HH:MM";anchorMode:"schedule"|"completion"(完成后每N天填completion)
例1:"今天要完成接口文档"->exact_date_only,date="${todayYmd}",preferredPeriod="end_of_day"
例2:"明天下午3点开评审会"->exact_datetime,date="${tomorrowYmd}",startTime="15:00"
例3:"每周一三五晚上8点跑步"->recurrence:{isRecurring:true,frequency:"weekly",interval:1,byWeekdays:[1,3,5],timeOfDay:"20:00"}
输入:${JSON.stringify(rawText)}`;
}

const BROAD_TAG_BLOCKLIST = new Set([
  '工作', '测试', '生活', '学习', '研发', '运维', '需求', '管理',
  '团队', '人事', '采购', '财务', '其他', '日常', '事项', '待办', '任务', '常规待办'
]);
const FORBIDDEN_TAG_START = /^[要和跟同与给对把在从向让去到帮需想的得地了过着及]/;
const FORBIDDEN_TAG_END = /[了呢吧啊吗呀哈哦一下一次的得地]$/;
const TAG_ALIGN_SUFFIXES = ['系统', '平台'];

function alignTagWithUserPool(tag: string, cleanUserTags: string[]): string {
  if (cleanUserTags.length === 0) return tag;
  const lower = tag.toLowerCase();
  const exact = cleanUserTags.find(u => u.toLowerCase() === lower);
  if (exact) return exact;

  for (const u of cleanUserTags) {
    const uLower = u.toLowerCase();
    for (const suffix of TAG_ALIGN_SUFFIXES) {
      if (`${lower}${suffix}` === uLower || `${uLower}${suffix}` === lower) {
        return u;
      }
    }
  }
  return tag;
}

export function extractExplicitHashTags(rawText: string): string[] {
  const tags: string[] = [];
  const regex = /#([\u4e00-\u9fa5\w-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(rawText)) !== null) {
    if (!tags.includes(m[1])) tags.push(m[1]);
  }
  return tags;
}

export function sanitizeExtraction(
  raw: any,
  rawText: string,
  userTags?: string[]
): StructuredTaskExtraction {
  const validCategories = ['即刻完成', '近期完成', '规划待办'] as const;
  const category = validCategories.includes(raw?.category) ? raw.category : '近期完成';

  const urgencyNum = Number(raw?.urgencyLevel);
  const urgencyLevel = Number.isFinite(urgencyNum)
    ? Math.max(1, Math.min(5, Math.round(urgencyNum)))
    : (category === '即刻完成' ? 4 : category === '规划待办' ? 2 : 3);

  const cleanUserTags = Array.from(
    new Set(
      (userTags || [])
        .map(t => (typeof t === 'string' ? t.trim().replace(/^#/, '') : ''))
        .filter(t => t.length >= 2 && t.length <= 15 && t !== '常规待办')
    )
  ).slice(0, 20);

  const explicitTags = extractExplicitHashTags(rawText);
  const aiTags: string[] = Array.isArray(raw?.tags)
    ? raw.tags
        .map((t: any) => (typeof t === 'string' ? t.trim().replace(/^#/, '') : ''))
        .filter((t: string) =>
          t.length >= 2 &&
          t.length <= 15 &&
          !BROAD_TAG_BLOCKLIST.has(t) &&
          !FORBIDDEN_TAG_START.test(t) &&
          !FORBIDDEN_TAG_END.test(t)
        )
        .map((t: string) => alignTagWithUserPool(t, cleanUserTags))
    : [];

  const mergedTags: string[] = [...explicitTags];
  for (const tag of aiTags) {
    if (mergedTags.length >= 2) break;
    if (!mergedTags.some(e => e === tag || e.includes(tag) || tag.includes(e))) {
      mergedTags.push(tag);
    }
  }
  if (mergedTags.length === 0) {
    mergedTags.push('重点事项');
  }

  const rawTitle = typeof raw?.cleanTitle === 'string' ? raw.cleanTitle.trim() : '';
  const fallbackTitle = rawText.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim() || '待办事项';
  const cleanTitle = rawTitle.length >= 2 ? rawTitle : fallbackTitle;

  const validModes: StructuredTemporalIntent['mode'][] = [
    'none',
    'exact_datetime',
    'exact_date_only',
    'relative_offset',
    'fuzzy_long_term'
  ];
  const rawTemporal = raw?.temporal || {};
  const mode = validModes.includes(rawTemporal.mode) ? rawTemporal.mode : 'none';
  const validPeriods = ['morning', 'noon', 'afternoon', 'evening', 'end_of_day', 'any'] as const;
  const preferredPeriod = validPeriods.includes(rawTemporal.preferredPeriod)
    ? rawTemporal.preferredPeriod
    : 'any';

  const temporal: StructuredTemporalIntent = {
    mode,
    date: typeof rawTemporal.date === 'string' ? rawTemporal.date.trim() : undefined,
    startTime: typeof rawTemporal.startTime === 'string' ? rawTemporal.startTime.trim() : undefined,
    endTime: typeof rawTemporal.endTime === 'string' ? rawTemporal.endTime.trim() : undefined,
    offsetMinutes: typeof rawTemporal.offsetMinutes === 'number' ? rawTemporal.offsetMinutes : undefined,
    preferredPeriod,
    estimatedMinutes: typeof rawTemporal.estimatedMinutes === 'number' ? rawTemporal.estimatedMinutes : undefined
  };

  const validFreqs = ['daily', 'workdays', 'weekends', 'weekly', 'monthly', 'yearly'] as const;
  let recurrence: StructuredRecurrenceIntent | undefined;
  const rawRec = raw?.recurrence;
  if (rawRec && typeof rawRec === 'object' && rawRec.isRecurring === true && validFreqs.includes(rawRec.frequency)) {
    const byWeekdays = Array.isArray(rawRec.byWeekdays)
      ? Array.from(new Set<number>(rawRec.byWeekdays.map((n: any) => Math.trunc(Number(n))).filter((n: number) => n >= 1 && n <= 7))).sort((a, b) => a - b)
      : undefined;
    const byMonthDayRaw = typeof rawRec.byMonthDay === 'number' ? Math.trunc(rawRec.byMonthDay) : undefined;
    const byMonthDay = byMonthDayRaw !== undefined && (byMonthDayRaw === -1 || (byMonthDayRaw >= 1 && byMonthDayRaw <= 31))
      ? byMonthDayRaw
      : undefined;
    const byMonthRaw = typeof rawRec.byMonth === 'number' ? Math.trunc(rawRec.byMonth) : undefined;
    const byMonth = byMonthRaw !== undefined && byMonthRaw >= 1 && byMonthRaw <= 12 ? byMonthRaw : undefined;
    let bySetPos: StructuredRecurrenceIntent['bySetPos'];
    if (rawRec.bySetPos && typeof rawRec.bySetPos === 'object') {
      const nth = Math.trunc(Number(rawRec.bySetPos.nth));
      const wd = Math.trunc(Number(rawRec.bySetPos.weekday));
      if (([1, 2, 3, 4, -1] as number[]).includes(nth) && wd >= 1 && wd <= 7) {
        bySetPos = { nth: nth as 1 | 2 | 3 | 4 | -1, weekday: wd };
      }
    }
    const timeOfDay = typeof rawRec.timeOfDay === 'string' && /^\d{1,2}:\d{2}$/.test(rawRec.timeOfDay.trim())
      ? rawRec.timeOfDay.trim().replace(/^(\d):/, '0$1:')
      : undefined;
    const endType = ['never', 'until', 'count'].includes(rawRec.endType) ? rawRec.endType : 'never';
    recurrence = {
      isRecurring: true,
      frequency: rawRec.frequency,
      interval: typeof rawRec.interval === 'number' && rawRec.interval >= 1 ? Math.trunc(rawRec.interval) : 1,
      byWeekdays: byWeekdays && byWeekdays.length > 0 ? byWeekdays : undefined,
      byMonthDay,
      byMonth,
      bySetPos,
      timeOfDay,
      anchorMode: rawRec.anchorMode === 'completion' ? 'completion' : 'schedule',
      endType,
      untilDate: typeof rawRec.untilDate === 'string' ? rawRec.untilDate.trim() : undefined,
      maxCount: typeof rawRec.maxCount === 'number' && rawRec.maxCount >= 1 ? Math.trunc(rawRec.maxCount) : undefined
    };
  }

  return {
    cleanTitle,
    category,
    urgencyLevel,
    tags: mergedTags.slice(0, 3),
    temporal,
    recurrence,
    needsCleanup: Boolean(raw?.needsCleanup)
  };
}

/**
 * SSRF guard for client-supplied custom URLs (endpoints / OpenAI-compatible base URLs).
 */
export function validateExternalUrl(rawUrl: string): { valid: boolean; error?: string; normalized?: string } {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return { valid: false, error: '安全拦截：仅支持 HTTP/HTTPS 协议' };
    }
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host.endsWith('.localhost') ||
      host === '127.0.0.1' ||
      host.startsWith('127.') ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '[::1]' ||
      host === '169.254.169.254' ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      /^172\.(1[6-9]|2\d|3[01])\./.test(host) ||
      host.startsWith('fc00:') ||
      host.startsWith('fe80:')
    ) {
      return { valid: false, error: '安全拦截：禁止访问内网或云元数据服务地址' };
    }
    return { valid: true, normalized: rawUrl.trim() };
  } catch {
    return { valid: false, error: '无效的目标端点 URL' };
  }
}

export function parseJsonFromModelText(text: string): any {
  const trimmed = (text || '').trim();
  if (!trimmed) throw new Error('Empty model response');
  try {
    return JSON.parse(trimmed);
  } catch {
    const match = trimmed.match(/\{[\s\S]*\}/);
    if (!match) throw new Error('Model response did not contain valid JSON');
    return JSON.parse(match[0]);
  }
}

export function normalizeGeminiModel(model?: string): string {
  const candidate = (model && model.trim()) || process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  if (candidate === 'gemini-2.5-flash-lite') return 'gemini-3.5-flash-lite';
  if (candidate === 'gemini-2.5-flash') return 'gemini-3.5-flash';
  return candidate;
}

export function buildGeminiThinkingConfig(model: string) {
  if (/gemini-2\.5/i.test(model)) {
    return { thinkingBudget: 0 };
  }
  return { thinkingLevel: ThinkingLevel.MINIMAL };
}

export async function callGeminiStructuredProvider(
  rawText: string,
  opts: {
    apiKey: string;
    model?: GeminiModelId | string;
    referenceDate?: Date;
    userTags?: string[];
    tzOffsetMinutes?: number;
  }
): Promise<ProviderCallResult> {
  const start = Date.now();
  const model = normalizeGeminiModel(opts.model);
  const ai = getGeminiClient(opts.apiKey.trim());
  const prompt = buildExtractionPrompt(rawText, opts.referenceDate, opts.userTags, opts.tzOffsetMinutes);

  let resp: any;
  try {
    resp = await ai.models.generateContent({
      model,
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseJsonSchema: TASK_EXTRACTION_JSON_SCHEMA,
        thinkingConfig: buildGeminiThinkingConfig(model),
        temperature: 0.1,
        maxOutputTokens: 360
      }
    });
  } catch (err: any) {
    const msg = String(err?.message || err);
    if (msg.includes('INVALID_ARGUMENT') || msg.includes('400')) {
      resp = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.1,
          maxOutputTokens: 360
        }
      });
    } else {
      throw err;
    }
  }

  const parsed = parseJsonFromModelText(resp.text || '');
  const extraction = sanitizeExtraction(parsed, rawText, opts.userTags);

  return {
    extraction,
    provider: 'gemini',
    model,
    durationMs: Date.now() - start
  };
}

export async function callOpenAICompatibleProvider(
  rawText: string,
  opts: {
    baseUrl: string;
    apiKey: string;
    model?: string;
    referenceDate?: Date;
    userTags?: string[];
    tzOffsetMinutes?: number;
  }
): Promise<ProviderCallResult> {
  const start = Date.now();
  const model = (opts.model && opts.model.trim()) || process.env.LLM_MODEL || 'qwen-flash';
  const baseUrl = opts.baseUrl.trim().replace(/\/+$/, '');
  const endpointUrl = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const prompt = buildExtractionPrompt(rawText, opts.referenceDate, opts.userTags, opts.tzOffsetMinutes);

  const requestBody: Record<string, any> = {
    model,
    messages: [
      {
        role: 'system',
        content: '只输出合法JSON:{cleanTitle,category,urgencyLevel,tags,temporal:{mode,date,startTime,endTime,offsetMinutes,preferredPeriod},recurrence?:{isRecurring,frequency,interval,byWeekdays,byMonthDay,bySetPos,timeOfDay,anchorMode}}'
      },
      {
        role: 'user',
        content: prompt
      }
    ],
    response_format: { type: 'json_object' },
    temperature: 0.1,
    max_tokens: 280
  };

  // Disable CoT/thinking on Volcengine Ark & Alibaba Bailian reasoning/hybrid models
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
      'Authorization': `Bearer ${opts.apiKey.trim()}`
    },
    body: JSON.stringify(requestBody)
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI-compatible HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data: any = await response.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const parsed = parseJsonFromModelText(content);
  const extraction = sanitizeExtraction(parsed, rawText, opts.userTags);

  return {
    extraction,
    provider: 'openai-compatible',
    model,
    durationMs: Date.now() - start
  };
}

export function resolveEffectiveProvider(config: ProviderRequestConfig): EffectiveProvider {
  const hasGeminiKey = Boolean(config.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim());
  const hasOpenAiCompat = Boolean(
    (config.llmApiKey?.trim() && config.llmBaseUrl?.trim()) ||
    (process.env.LLM_API_KEY?.trim() && process.env.LLM_BASE_URL?.trim())
  );
  const hasJevKey = Boolean(
    config.jevApiKey?.trim() ||
    process.env.JEV_API_KEY?.trim() ||
    process.env.VERCEL_AI_GATEWAY_KEY?.trim()
  );

  const requested = config.provider || (process.env.AI_PROVIDER as ProviderRequestConfig['provider']) || 'auto';

  if (requested === 'gemini') return hasGeminiKey ? 'gemini' : 'fallback';
  if (requested === 'openai-compatible') return hasOpenAiCompat ? 'openai-compatible' : 'fallback';
  if (requested === 'jev') return hasJevKey ? 'jev' : 'fallback';

  // 'auto' priority: Gemini 2.5 -> OpenAI-compatible -> TypeSafe Jev -> Local fallback
  if (hasGeminiKey) return 'gemini';
  if (hasOpenAiCompat) return 'openai-compatible';
  if (hasJevKey) return 'jev';
  return 'fallback';
}
