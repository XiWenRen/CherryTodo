import { GoogleGenAI } from '@google/genai';
import { validateExternalUrl, normalizeGeminiModel, buildGeminiThinkingConfig } from '../llm/providers.js';
import { AiProviderType } from '../llm/types.js';

const TRANSCRIBE_PROMPT =
  '请将这段语音精确转写为简体中文待办文本（保留数字、时间、日期、#标签与人名）。只输出纯转写文字，不要加任何解释、前缀、引号或多余标点；若无有效语音则返回空。';

function cleanTranscribedText(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/^["'「『“”]+|["'」』“”]+$/g, '')
    .trim();
}

function resolveSpeechProvider(params: {
  provider?: AiProviderType;
  geminiApiKey?: string;
  llmBaseUrl?: string;
  llmApiKey?: string;
}): 'gemini' | 'openai-compatible' | 'none' {
  const hasGemini = Boolean(params.geminiApiKey?.trim() || process.env.GEMINI_API_KEY?.trim());
  const hasOpenAiCompat = Boolean(
    (params.llmApiKey?.trim() && params.llmBaseUrl?.trim()) ||
      (process.env.LLM_API_KEY?.trim() && process.env.LLM_BASE_URL?.trim())
  );

  const req = params.provider || (process.env.AI_PROVIDER as AiProviderType) || 'auto';
  if (req === 'gemini') return hasGemini ? 'gemini' : 'none';
  if (req === 'openai-compatible') return hasOpenAiCompat ? 'openai-compatible' : 'none';
  if (hasGemini) return 'gemini';
  if (hasOpenAiCompat) return 'openai-compatible';
  return 'none';
}

async function transcribeWithGemini(opts: {
  audioBase64: string;
  mimeType: string;
  apiKey: string;
  model?: string;
}): Promise<string> {
  const ai = new GoogleGenAI({ apiKey: opts.apiKey.trim() });
  const model = normalizeGeminiModel(opts.model);
  const resp = await ai.models.generateContent({
    model,
    contents: [
      {
        inlineData: {
          mimeType: opts.mimeType || 'audio/wav',
          data: opts.audioBase64,
        },
      },
      { text: TRANSCRIBE_PROMPT },
    ],
    config: {
      thinkingConfig: buildGeminiThinkingConfig(model),
      temperature: 0.1,
      maxOutputTokens: 256,
    },
  });
  return cleanTranscribedText(resp.text || '');
}

async function transcribeWithOpenAiCompat(opts: {
  audioBase64: string;
  format: string;
  mimeType: string;
  baseUrl: string;
  apiKey: string;
  model?: string;
}): Promise<string> {
  const cleanBase = opts.baseUrl.trim().replace(/\/+$/, '');
  const chatUrl = cleanBase.endsWith('/chat/completions') ? cleanBase : `${cleanBase}/chat/completions`;
  const activeModel = (opts.model && opts.model.trim()) || process.env.LLM_MODEL || 'qwen-turbo';

  // 1. Try OpenAI-compatible multimodal chat/completions with input_audio (Volcengine Ark / OpenAI / Qwen-Omni)
  const chatRes = await fetch(chatUrl, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${opts.apiKey.trim()}`,
    },
    body: JSON.stringify({
      model: activeModel,
      messages: [
        {
          role: 'user',
          content: [
            {
              type: 'input_audio',
              input_audio: {
                data: opts.audioBase64,
                format: opts.format || 'wav',
              },
            },
            {
              type: 'text',
              text: TRANSCRIBE_PROMPT,
            },
          ],
        },
      ],
      temperature: 0.1,
      max_tokens: 256,
    }),
  });

  if (chatRes.ok) {
    const data: any = await chatRes.json();
    const content = data?.choices?.[0]?.message?.content;
    if (typeof content === 'string') {
      return cleanTranscribedText(content);
    }
    if (Array.isArray(content)) {
      const joined = content.map((c: any) => c?.text || '').join('');
      return cleanTranscribedText(joined);
    }
  }

  const chatErrText = await chatRes.text().catch(() => '');

  // 2. Fallback to standard /audio/transcriptions multipart API (Groq Whisper / OpenAI Whisper / SiliconFlow SenseVoice)
  if (!cleanBase.endsWith('/chat/completions')) {
    const asrUrl = `${cleanBase}/audio/transcriptions`;
    const isAsrModelName = /(whisper|sensevoice|paraformer|asr|audio)/i.test(activeModel);
    const asrModel = isAsrModelName
      ? activeModel
      : cleanBase.includes('groq.com')
        ? 'whisper-large-v3-turbo'
        : cleanBase.includes('siliconflow')
          ? 'FunAudioLLM/SenseVoiceSmall'
          : 'whisper-1';

    const audioBuffer = Buffer.from(opts.audioBase64, 'base64');
    const ext = opts.format === 'mp4' ? 'm4a' : opts.format || 'wav';
    const formData = new FormData();
    formData.append('file', new Blob([audioBuffer], { type: opts.mimeType || 'audio/wav' }), `voice.${ext}`);
    formData.append('model', asrModel);
    formData.append('language', 'zh');

    const asrRes = await fetch(asrUrl, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${opts.apiKey.trim()}`,
      },
      body: formData,
    });

    if (asrRes.ok) {
      const asrData: any = await asrRes.json();
      return cleanTranscribedText(asrData?.text || '');
    }
  }

  throw new Error(`HTTP ${chatRes.status}: ${chatErrText.slice(0, 200)}`);
}

export async function handleSpeechTranscribe(req: any, res: any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') return res.status(200).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  try {
    const {
      audioBase64,
      format = 'wav',
      mimeType = 'audio/wav',
      provider,
      geminiApiKey,
      geminiModel,
      llmBaseUrl,
      llmApiKey,
      llmModel,
    } = req.body || {};

    if (!audioBase64 || typeof audioBase64 !== 'string') {
      return res.status(400).json({ error: '缺少有效录音数据' });
    }
    if (audioBase64.length > 10_000_000) {
      return res.status(413).json({ error: '录音时长过长，请控制在 30 秒以内' });
    }

    const chosen = resolveSpeechProvider({
      provider: provider as AiProviderType | undefined,
      geminiApiKey,
      llmBaseUrl,
      llmApiKey,
    });

    if (chosen === 'none') {
      return res.status(422).json({
        error: '当前端未配置支持语音转写的 AI 引擎（可在设置中配置 Gemini 2.5 或 Whisper/多模态模型），也可直接使用手机键盘语音输入。',
      });
    }

    if (chosen === 'gemini') {
      const key = (geminiApiKey && String(geminiApiKey).trim()) || (process.env.GEMINI_API_KEY || '').trim();
      if (!key) {
        return res.status(422).json({ error: '未配置 Gemini API Key，无法转写录音。' });
      }
      const text = await transcribeWithGemini({
        audioBase64,
        mimeType,
        apiKey: key,
        model: geminiModel,
      });
      return res.json({ text, provider: 'gemini' });
    }

    // OpenAI-compatible path with SSRF guard on custom baseUrl
    let activeBaseUrl = (process.env.LLM_BASE_URL || '').trim();
    let activeLlmKey = (process.env.LLM_API_KEY || '').trim();
    if (llmBaseUrl && typeof llmBaseUrl === 'string' && llmBaseUrl.trim()) {
      if (!llmApiKey || typeof llmApiKey !== 'string' || !llmApiKey.trim()) {
        return res.status(403).json({ error: '使用自定义接口地址时必须同时提供 API Key' });
      }
      const urlCheck = validateExternalUrl(llmBaseUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        return res.status(403).json({ error: urlCheck.error || '无效的接口地址' });
      }
      activeBaseUrl = urlCheck.normalized;
      activeLlmKey = llmApiKey.trim();
    } else if (llmApiKey && typeof llmApiKey === 'string' && llmApiKey.trim()) {
      activeLlmKey = llmApiKey.trim();
    }

    if (!activeBaseUrl || !activeLlmKey) {
      return res.status(422).json({ error: '未配置语音转写接口的 Base URL 或 API Key' });
    }

    const text = await transcribeWithOpenAiCompat({
      audioBase64,
      format,
      mimeType,
      baseUrl: activeBaseUrl,
      apiKey: activeLlmKey,
      model: llmModel,
    });
    return res.json({ text, provider: 'openai-compatible' });
  } catch (err: any) {
    const msg = err?.message || String(err);
    console.warn('⚠️ [Speech Transcribe Error]:', msg);
    return res.status(502).json({
      error: `当前所选模型暂不支持语音转写（${msg.slice(0, 120)}），可在设置中改用 Gemini / Whisper 模型，或使用系统输入法语音。`,
    });
  }
}
