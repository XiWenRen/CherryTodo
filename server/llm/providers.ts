import { GoogleGenAI } from '@google/genai';
import {
  EffectiveProvider,
  GeminiModelId,
  ProviderCallResult,
  ProviderRequestConfig,
  StructuredTaskExtraction,
  StructuredTemporalIntent
} from './types.js';

const geminiClients = new Map<string, GoogleGenAI>();

function getGeminiClient(apiKey: string): GoogleGenAI {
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
          enum: ['morning', 'noon', 'afternoon', 'evening', 'any']
        },
        estimatedMinutes: { type: 'integer', description: '预估耗时分钟数，默认可不填或30-60' }
      },
      required: ['mode']
    },
    needsCleanup: {
      type: 'boolean',
      description: '是否明显为无实质意义测试废话或已过期冗余'
    }
  },
  required: ['cleanTitle', 'category', 'urgencyLevel', 'tags', 'temporal']
};

const WEEKDAYS_ZH = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];

function formatReferenceHeader(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const y = now.getFullYear();
  const m = pad(now.getMonth() + 1);
  const d = pad(now.getDate());
  const hh = pad(now.getHours());
  const mm = pad(now.getMinutes());
  const wd = WEEKDAYS_ZH[now.getDay()];
  return `${y}-${m}-${d} ${hh}:${mm} (${wd})`;
}

export function buildExtractionPrompt(
  rawText: string,
  referenceDate: Date = new Date(),
  userTags?: string[]
): string {
  const cleanUserTags = Array.from(
    new Set(
      (userTags || [])
        .map(t => (typeof t === 'string' ? t.trim().replace(/^#/, '') : ''))
        .filter(t => t.length >= 2 && t.length <= 15 && t !== '常规待办')
    )
  ).slice(0, 25);

  const tagContext = cleanUserTags.length > 0
    ? `用户历史高频标签池（语义高度匹配时优先复用，不匹配则精准新造）：${cleanUserTags.join('、')}`
    : '用户历史标签池为空，请直接提炼最精准的具体事件/主体标签。';

  return `你是 CherryTodo 的极速结构化任务解析引擎。请根据当前时间和用户输入，一次性输出严格符合 JSON Schema 的结构化结果。

当前基准时间：${formatReferenceHeader(referenceDate)}
${tagContext}

解析准则：
1. cleanTitle：精准凝练的任务动作短语，剥离日期时间词、#标签及“记得/提醒我/帮我/准备/打算”等口语修饰，保留核心主语/系统/动作。
2. temporal：
   - 若明确给出日期和钟点（如“明天下午3点”“今天13:00-14:00”“下周三9点半”），结合当前基准时间换算为 exact_datetime，填 date(YYYY-MM-DD) 与 startTime(HH:MM，24小时制)，有结束时间填 endTime。
   - 若只给出日期或星期（如“明天”“下周四”），填 exact_date_only + date + preferredPeriod。
   - 若为相对时间偏移（如“半小时后”“2小时后”），填 relative_offset + offsetMinutes。
   - 若为远期模糊规划（如“下个月”“明年”“年底前”“以后”），填 fuzzy_long_term。
   - 若完全无时间意图，填 none。
3. tags：输出 1-2 个具体细粒度事件/业务/主体标签（2-6字）。严禁宽泛大类词（工作、生活、学习、测试、其他、待办、任务、事项、日常）与残缺介词短语（如“要和中台”“跟前端”“去医院”）。若用户输入含 #显式标签，务必保留。
4. category：今天内/紧急/故障为“即刻完成”；几天内/本周为“近期完成”；无紧迫日期/远期规划为“规划待办”。

用户输入：${JSON.stringify(rawText)}`;
}

const BROAD_TAG_BLOCKLIST = new Set([
  '工作', '测试', '生活', '学习', '研发', '运维', '需求', '管理',
  '团队', '人事', '采购', '财务', '其他', '日常', '事项', '待办', '任务', '常规待办'
]);
const FORBIDDEN_TAG_START = /^[要和跟同与给对把在从向让去到帮需想的得地了过着及]/;
const FORBIDDEN_TAG_END = /[了呢吧啊吗呀哈哦一下一次的得地]$/;

export function extractExplicitHashTags(rawText: string): string[] {
  const tags: string[] = [];
  const regex = /#([\u4e00-\u9fa5\w-]+)/g;
  let m: RegExpExecArray | null;
  while ((m = regex.exec(rawText)) !== null) {
    if (!tags.includes(m[1])) tags.push(m[1]);
  }
  return tags;
}

export function sanitizeExtraction(raw: any, rawText: string): StructuredTaskExtraction {
  const validCategories = ['即刻完成', '近期完成', '规划待办'] as const;
  const category = validCategories.includes(raw?.category) ? raw.category : '近期完成';

  const urgencyNum = Number(raw?.urgencyLevel);
  const urgencyLevel = Number.isFinite(urgencyNum)
    ? Math.max(1, Math.min(5, Math.round(urgencyNum)))
    : (category === '即刻完成' ? 4 : category === '规划待办' ? 2 : 3);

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
  const validPeriods = ['morning', 'noon', 'afternoon', 'evening', 'any'] as const;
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

  return {
    cleanTitle,
    category,
    urgencyLevel,
    tags: mergedTags.slice(0, 3),
    temporal,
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

function parseJsonFromModelText(text: string): any {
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

export async function callGeminiStructuredProvider(
  rawText: string,
  opts: {
    apiKey: string;
    model?: GeminiModelId | string;
    referenceDate?: Date;
    userTags?: string[];
  }
): Promise<ProviderCallResult> {
  const start = Date.now();
  const model = (opts.model && opts.model.trim()) || process.env.GEMINI_MODEL || 'gemini-2.5-flash-lite';
  const ai = getGeminiClient(opts.apiKey.trim());
  const prompt = buildExtractionPrompt(rawText, opts.referenceDate, opts.userTags);

  const resp = await ai.models.generateContent({
    model,
    contents: prompt,
    config: {
      responseMimeType: 'application/json',
      responseJsonSchema: TASK_EXTRACTION_JSON_SCHEMA,
      thinkingConfig: { thinkingBudget: 0 },
      temperature: 0.1,
      maxOutputTokens: 256
    }
  });

  const parsed = parseJsonFromModelText(resp.text || '');
  const extraction = sanitizeExtraction(parsed, rawText);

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
  }
): Promise<ProviderCallResult> {
  const start = Date.now();
  const model = (opts.model && opts.model.trim()) || process.env.LLM_MODEL || 'qwen-turbo';
  const baseUrl = opts.baseUrl.trim().replace(/\/+$/, '');
  const endpointUrl = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const prompt = buildExtractionPrompt(rawText, opts.referenceDate, opts.userTags);

  const response = await fetch(endpointUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${opts.apiKey.trim()}`
    },
    body: JSON.stringify({
      model,
      messages: [
        {
          role: 'system',
          content: '你是极速结构化待办解析器，必须只输出合法 JSON 对象，字段包含 cleanTitle, category, urgencyLevel(1-5), tags(1-2个细粒度字符串), temporal({mode,date,startTime,endTime,offsetMinutes,preferredPeriod,estimatedMinutes}), needsCleanup。'
        },
        {
          role: 'user',
          content: prompt
        }
      ],
      response_format: { type: 'json_object' },
      temperature: 0.1,
      max_tokens: 256
    })
  });

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(`OpenAI-compatible HTTP ${response.status}: ${errText.slice(0, 200)}`);
  }

  const data: any = await response.json();
  const content = data?.choices?.[0]?.message?.content || '';
  const parsed = parseJsonFromModelText(content);
  const extraction = sanitizeExtraction(parsed, rawText);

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
