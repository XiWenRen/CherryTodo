import { writeJevLogEntry, readJevLogFile, clearJevLogFile, parseJevLogFile } from "../jevFileLogger.js";
import { resolveJevDateTime } from "../jevTimeHelper.js";
import { parseChineseDateTime, cleanTaskTitle, extractSubjectEntities, extractDomainKeywords } from "../../src/shared/nlp/index.js";
import { DEFAULT_TZ_OFFSET_MINUTES, normalizeTzOffsetMinutes } from "../../src/shared/time/index.js";
import {
  buildRecurrenceDueFields,
  computeNextOccurrence,
  formatRecurrenceLabel,
  parseChineseRecurrence
} from "../../src/shared/recurrence/index.js";
import type { RecurrenceRule } from "../../src/types.js";
import {
  buildDynamicTagCriteria,
  buildScheduleContextAndHourCriteria,
  getPersonalTagLedger
} from "../jevScheduleHelper.js";
import { extractUserIdFromReq } from "../auth.js";
import {
  callGeminiStructuredProvider,
  callOpenAICompatibleProvider,
  extractExplicitHashTags,
  normalizeGeminiModel,
  resolveEffectiveProvider,
  validateExternalUrl
} from "../llm/providers.js";
import { solveTemporalAndSchedule } from "../llm/temporalSolver.js";
import { generateAiOrganizePlan } from "../llm/organizer.js";
import {
  buildEvaluationCacheKey,
  getCachedEvaluation,
  setCachedEvaluation
} from "../llm/cache.js";
import { AiProviderType, OrganizeTaskInput, StructuredRecurrenceIntent } from "../llm/types.js";

function mergeRecurrenceAndSchedule(
  rawText: string,
  llmRecurrence: StructuredRecurrenceIntent | undefined,
  referenceDate: Date,
  tzOffset: number
): {
  rule: RecurrenceRule;
  cleanTitle?: string;
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  category?: string;
  urgencyScore?: number;
} | null {
  const nowMs = referenceDate.getTime();
  const det = parseChineseRecurrence(rawText, nowMs, tzOffset);
  if (!det && (!llmRecurrence || !llmRecurrence.isRecurring || !llmRecurrence.frequency)) {
    return null;
  }

  let rule: RecurrenceRule;
  if (det) {
    rule = { ...det.rule };
    if (!rule.timeOfDay && llmRecurrence?.timeOfDay) {
      rule.timeOfDay = llmRecurrence.timeOfDay;
    }
  } else {
    const lr = llmRecurrence!;
    rule = {
      frequency: lr.frequency!,
      interval: lr.interval && lr.interval >= 1 ? lr.interval : 1,
      byWeekdays: lr.byWeekdays,
      byMonthDay: lr.byMonthDay,
      byMonth: lr.byMonth,
      bySetPos: lr.bySetPos,
      timeOfDay: lr.timeOfDay,
      anchorMode: lr.anchorMode || 'schedule',
      endType: lr.endType || 'never',
      untilDate: lr.untilDate,
      maxCount: lr.maxCount,
      completedCount: 0
    };
  }
  rule.label = formatRecurrenceLabel(rule);

  const nextMs = computeNextOccurrence(rule, nowMs, tzOffset, { inclusive: true });
  if (nextMs === null) {
    return { rule, cleanTitle: det?.cleanTitle };
  }

  const dueFields = buildRecurrenceDueFields(rule, nextMs, nowMs, tzOffset);
  return {
    rule,
    cleanTitle: det?.cleanTitle,
    dueDate: dueFields.dueDate,
    dueDateIso: dueFields.dueDateIso,
    dueTimestamp: dueFields.dueTimestamp,
    category: dueFields.category,
    urgencyScore: dueFields.urgencyScore
  };
}

/**
 * Lightweight deterministic tag helper used only for offline/non-LLM fallback.
 * Primary tag extraction is handled by structured LLM providers.
 */
export async function generateSpecificMatterTags(rawText: string): Promise<string[]> {
  const tags = [...extractExplicitHashTags(rawText)];
  if (tags.length < 2) {
    for (const ent of extractSubjectEntities(rawText)) {
      if (tags.length >= 2) break;
      if (!tags.includes(ent)) tags.push(ent);
    }
  }
  if (tags.length === 0) {
    tags.push("常规待办");
  }
  return tags.slice(0, 2);
}

function maskSecret(secret?: string): string {
  if (!secret) return "(未提供)";
  const s = secret.trim();
  if (s.length <= 16) return "******";
  return `${s.slice(0, 10)}...${s.slice(-6)} (长${s.length})`;
}

/**
 * Handle Task Evaluation Endpoint
 * Supports:
 * 1. Gemini 2.5 Flash-Lite / Flash (Structured JSON Output, thinkingBudget: 0)
 * 2. OpenAI-compatible small models (Qwen-Turbo / DeepSeek / Groq, etc.)
 * 3. TypeSafe Jev System One (discriminative engine, optional compatibility mode)
 */
export async function handleJevEvaluate(req: any, res: any) {
  const requestStart = Date.now();
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      text,
      apiKey,
      endpoint,
      provider,
      geminiApiKey,
      geminiModel,
      llmBaseUrl,
      llmApiKey,
      llmModel,
      clientNowIso,
      tzOffsetMinutes,
      triggerType,
      allowFallback,
      userTags,
      existingSchedule,
      isTest
    } = req.body || {};

    if (!text || typeof text !== "string") {
      return res.status(400).json({ error: "Missing or invalid 'text' field" });
    }

    const parsedRef = clientNowIso ? new Date(clientNowIso) : new Date();
    const referenceDate = !isNaN(parsedRef.getTime()) ? parsedRef : new Date();
    const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, DEFAULT_TZ_OFFSET_MINUTES);

    const userId = extractUserIdFromReq(req) || "default";
    const userLedger = getPersonalTagLedger(userId);

    const requestedProvider = (provider as AiProviderType) || undefined;
    const effectiveProvider = resolveEffectiveProvider({
      provider: requestedProvider,
      geminiApiKey,
      geminiModel,
      llmBaseUrl,
      llmApiKey,
      llmModel,
      jevApiKey: apiKey,
      jevEndpoint: endpoint
    });

    // Build cache key (skip cache on explicit test probes)
    const activeModelLabel =
      effectiveProvider === "gemini"
        ? normalizeGeminiModel(geminiModel)
        : effectiveProvider === "openai-compatible"
          ? (llmModel || process.env.LLM_MODEL || "qwen-flash")
          : effectiveProvider === "jev"
            ? "jev-latest"
            : "local";

    const minuteBucket = Math.floor(referenceDate.getTime() / 60_000);
    const scheduleHash = Array.isArray(existingSchedule)
      ? String(existingSchedule.length)
      : "0";

    const cacheKey = buildEvaluationCacheKey({
      provider: effectiveProvider,
      model: activeModelLabel,
      text,
      minuteBucket,
      scheduleHash,
      tzOffsetMinutes: tzOffset
    });

    if (!isTest) {
      const cached = getCachedEvaluation(cacheKey);
      if (cached) {
        return res.json({
          ...cached,
          cached: true,
          durationMs: Date.now() - requestStart
        });
      }
    }

    let lastGatewayError: string | null = null;
    let sentPayload: any = null;

    // ------------------------------------------------------------------
    // Path A: Structured Small LLM (Gemini 2.5 or OpenAI-compatible)
    // ------------------------------------------------------------------
    if (effectiveProvider === "gemini" || effectiveProvider === "openai-compatible") {
      try {
        let callResult;

        if (effectiveProvider === "gemini") {
          const activeGeminiKey = (geminiApiKey && typeof geminiApiKey === "string" && geminiApiKey.trim())
            ? geminiApiKey.trim()
            : (process.env.GEMINI_API_KEY || "").trim();

          if (!activeGeminiKey) {
            throw new Error("未配置 GEMINI_API_KEY");
          }

          callResult = await callGeminiStructuredProvider(text, {
            apiKey: activeGeminiKey,
            model: geminiModel,
            referenceDate,
            userTags,
            tzOffsetMinutes: tzOffset
          });
        } else {
          // OpenAI-compatible provider (SSRF guard if client supplied custom URL)
          let activeBaseUrl = (process.env.LLM_BASE_URL || "").trim();
          let activeLlmKey = (process.env.LLM_API_KEY || "").trim();

          if (llmBaseUrl && typeof llmBaseUrl === "string" && llmBaseUrl.trim()) {
            if (!llmApiKey || typeof llmApiKey !== "string" || !llmApiKey.trim()) {
              return res.status(403).json({
                error: "安全拦截：客户端自定义 OpenAI 兼容接口地址时必须同时提供专属 API Key"
              });
            }
            const urlCheck = validateExternalUrl(llmBaseUrl);
            if (!urlCheck.valid || !urlCheck.normalized) {
              return res.status(403).json({ error: urlCheck.error || "无效的接口地址" });
            }
            activeBaseUrl = urlCheck.normalized;
            activeLlmKey = llmApiKey.trim();
          } else if (llmApiKey && typeof llmApiKey === "string" && llmApiKey.trim()) {
            activeLlmKey = llmApiKey.trim();
          }

          if (!activeBaseUrl || !activeLlmKey) {
            throw new Error("未配置 OpenAI 兼容接口的 Base URL 或 API Key");
          }

          callResult = await callOpenAICompatibleProvider(text, {
            baseUrl: activeBaseUrl,
            apiKey: activeLlmKey,
            model: llmModel,
            referenceDate,
            userTags,
            tzOffsetMinutes: tzOffset
          });
        }

        const { extraction, provider: usedProvider, model: usedModel, durationMs } = callResult;

        const recMerged = mergeRecurrenceAndSchedule(text, extraction.recurrence, referenceDate, tzOffset);
        const solved = solveTemporalAndSchedule(
          extraction.temporal,
          extraction.category,
          extraction.urgencyLevel,
          referenceDate,
          existingSchedule,
          text,
          tzOffset
        );

        for (const tag of extraction.tags) {
          if (tag !== "常规待办" && tag !== "重点事项") {
            userLedger.recordTagUsage(tag, "jev_minted");
          }
        }

        const sourceLabel = usedProvider === "gemini"
          ? "gemini-structured"
          : "openai-compatible-structured";

        const responseBody = {
          cleanTitle: (recMerged?.cleanTitle && recMerged.cleanTitle.length >= 2) ? recMerged.cleanTitle : extraction.cleanTitle,
          category: recMerged?.category || extraction.category,
          urgencyScore: recMerged?.urgencyScore ?? solved.urgencyScore,
          tags: extraction.tags,
          dueDate: recMerged?.dueDate ?? solved.dueDate,
          dueDateIso: recMerged?.dueDateIso ?? solved.dueDateIso,
          dueTimestamp: recMerged?.dueTimestamp ?? solved.dueTimestamp,
          durationMinutes: solved.durationMinutes,
          recurrence: recMerged?.rule,
          needsCleanup: Boolean(extraction.needsCleanup),
          freeWindowSummary: recMerged ? undefined : solved.freeWindowSummary,
          confidence: 0.96,
          source: sourceLabel,
          provider: usedProvider,
          model: usedModel,
          durationMs,
          evolvingLedgerStats: userLedger.getStats()
        };

        if (!isTest) {
          setCachedEvaluation(cacheKey, responseBody);
        }

        writeJevLogEntry({
          triggerType,
          inputText: text,
          targetEndpoint: `${usedProvider}:${usedModel}`,
          apiKeyMasked: maskSecret(
            usedProvider === "gemini"
              ? (geminiApiKey || process.env.GEMINI_API_KEY)
              : (llmApiKey || process.env.LLM_API_KEY)
          ),
          status: "SUCCESS",
          statusCode: 200,
          durationMs,
          result: responseBody
        });

        return res.json(responseBody);
      } catch (llmErr: any) {
        lastGatewayError = llmErr?.message || String(llmErr);
        console.warn(`⚠️ [${effectiveProvider} 解析异常]:`, lastGatewayError);

        if (isTest) {
          return res.status(502).json({
            error: `${effectiveProvider} (${activeModelLabel}): ${lastGatewayError}`,
            source: "provider-error"
          });
        }
      }
    }

    // ------------------------------------------------------------------
    // Path B: TypeSafe Jev System One (Compatibility / Explicit Mode)
    // ------------------------------------------------------------------
    const ALLOWED_JEV_ENDPOINTS = [
      "https://api.typesafe.ai/v1/systemone",
      "https://api.typesafe.ai/v1/preview"
    ];
    const requestedEndpoint = (endpoint && typeof endpoint === "string") ? endpoint.trim() : "";
    let targetEndpoint = "https://api.typesafe.ai/v1/systemone";

    if (requestedEndpoint) {
      if (ALLOWED_JEV_ENDPOINTS.includes(requestedEndpoint)) {
        targetEndpoint = requestedEndpoint;
      } else {
        if (!apiKey) {
          return res.status(403).json({
            error: "安全拦截：未列入官方白名单的第三方端点必须由客户端自行提供专属 API Key，禁止继承服务端全局 Key"
          });
        }
        const check = validateExternalUrl(requestedEndpoint);
        if (!check.valid || !check.normalized) {
          return res.status(check.error?.includes("无效") ? 400 : 403).json({
            error: check.error || "无效的目标端点 URL"
          });
        }
        targetEndpoint = check.normalized;
      }
    }

    const isWhitelisted = ALLOWED_JEV_ENDPOINTS.includes(targetEndpoint);
    const activeJevKey = apiKey
      ? apiKey.trim()
      : (isWhitelisted ? (process.env.JEV_API_KEY || process.env.VERCEL_AI_GATEWAY_KEY) : undefined);
    const maskedJevKey = maskSecret(activeJevKey);

    const parsedTemporal = parseChineseDateTime(text, referenceDate, tzOffset);
    const recDeterministic = mergeRecurrenceAndSchedule(text, undefined, referenceDate, tzOffset);
    const deterministicTitle = (recDeterministic?.cleanTitle && recDeterministic.cleanTitle.length >= 2)
      ? recDeterministic.cleanTitle
      : cleanTaskTitle(text, parsedTemporal.matchedSpans);
    const needsTimeRecommendation = !recDeterministic && !(parsedTemporal.hasDate && parsedTemporal.hasExplicitTime);

    if (effectiveProvider === "jev" && activeJevKey) {
      try {
        const matterTagCriteria = buildDynamicTagCriteria(userTags, text, userLedger);
        const { enrichedState, targetHourCriteria, freeWindowSummary } =
          buildScheduleContextAndHourCriteria(existingSchedule, text, referenceDate, tzOffset);

        const questions: Record<string, any> = {
          category: {
            type: "choice",
            instructions: "该待办事项应该属于哪个执行时机分类？",
            criteria: {
              "即刻完成": "今天内需做完、紧急重要事项",
              "近期完成": "本周或几天内需处理推进的事项",
              "规划待办": "未来计划、长期目标或随时可做的事项"
            }
          },
          matter_tag: {
            type: "choice",
            instructions: "该待办事项最匹配的业务事件、技术领域或【核心主体系统/平台】标签是什么？（若任务明确提及某系统、平台、组件或业务主体，优先选取该主体系统标签）：",
            criteria: matterTagCriteria
          },
          urgency_score: {
            type: "score",
            instructions: "该任务的紧迫程度评分（0为极低缓，4为极度紧迫）",
            criteria: [
              "极低缓，随时可做",
              "低缓，非紧急",
              "常规，正常推进",
              "紧迫，需要尽快处理",
              "极度紧迫，必须马上处理"
            ]
          },
          needs_cleanup: {
            type: "noul",
            instructions: "该任务是否属于无实质意义的过期或冗余任务，建议清理或归档？重要辨析准则：不同时间段或不同日期的同类任务属于不同时段的独立日程安排，绝非冗余或重复任务。"
          }
        };

        if (needsTimeRecommendation) {
          questions.time_scope = {
            type: "choice",
            instructions: "根据任务内容判断，该待办事项应该安排在何时完成？",
            criteria: {
              "今天": "今天内需要处理或完成（包括今天上午、下午、今晚、立即、马上）",
              "明天": "明天需要处理或推进（包括明早、明晚）",
              "后天": "后天需要处理或推进",
              "本周内": "本周内某个工作日（周一至周五、周末前）",
              "下周": "下周需要推进处理的事项",
              "长期规划": "下个月、下半年、明年或长期未来规划",
              "随时待办": "未指定具体日期或随时可做的事项"
            }
          };
          questions.time_slot = {
            type: "choice",
            instructions: "该任务是否有明确的执行时段倾向？（优先选择未冲突的空闲时段）",
            criteria: {
              "上午": "上午时段（08:00 - 12:00）",
              "中午": "中午时段（12:00 - 13:00）",
              "下午": "下午时段（13:00 - 18:00）",
              "晚上": "晚间时段（18:00 - 23:00）",
              "全天灵活": "全天任意时间或未指定特定时段"
            }
          };
          questions.target_hour = {
            type: "choice",
            instructions: "结合今日日程占用与空闲时段，为该任务推荐选择最佳执行开始点钟（优先避开冲突安排在空闲窗口；若任务无需固定钟点可全天灵活推进请选未指定）：",
            criteria: targetHourCriteria
          };
        }

        const payload = {
          model: "jev-latest",
          state: enrichedState,
          questions
        };
        sentPayload = payload;

        const fetchStart = Date.now();
        const jevRes = await fetch(targetEndpoint, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${activeJevKey}`
          },
          body: JSON.stringify(payload)
        });
        const gatewayDuration = Date.now() - fetchStart;

        if (jevRes.ok) {
          const data = await jevRes.json();
          const answers = data.answers || {};
          const category = answers.category?.choice || answers.category?.value || answers.category || "即刻完成";

          let urgencyScore = 0.8;
          const scoreVal = typeof answers.urgency_score === "number"
            ? answers.urgency_score
            : (answers.urgency_score?.score ?? answers.urgency_score?.value);
          if (typeof scoreVal === "number") {
            urgencyScore = scoreVal > 1 ? Math.min(1, Math.max(0, scoreVal / 4)) : scoreVal;
          }

          const explicitTags = extractExplicitHashTags(text);
          const jevTags = [...explicitTags];
          const addTagIfDistinct = (candidate: string, maxLen = 3) => {
            if (!candidate || candidate === "常规待办" || jevTags.length >= maxLen) return;
            const hasOverlap = jevTags.some(t => t === candidate || t.includes(candidate) || candidate.includes(t));
            if (!hasOverlap) jevTags.push(candidate);
          };

          if (answers.matter_tag?.choice) {
            addTagIfDistinct(answers.matter_tag.choice, 3);
          }
          const probs = answers.matter_tag?.probabilities || {};
          for (const [tName, prob] of Object.entries(probs)) {
            if (jevTags.length >= 3) break;
            if (typeof prob === "number" && prob >= 0.28) {
              addTagIfDistinct(tName, 3);
            }
          }
          if (jevTags.length < 2) {
            for (const entity of extractSubjectEntities(text)) {
              addTagIfDistinct(entity, 2);
            }
          }
          if (jevTags.length < 2) {
            for (const dKw of extractDomainKeywords(text)) {
              addTagIfDistinct(dKw, 2);
            }
          }
          if (jevTags.length === 0) jevTags.push("常规待办");

          for (const tag of jevTags) {
            if (tag !== "常规待办") {
              userLedger.recordTagUsage(tag, "jev_minted");
            }
          }

          const { dueDate, dueDateIso, dueTimestamp, durationMinutes } = resolveJevDateTime(
            answers.time_scope?.choice || answers.time_scope?.value,
            answers.time_slot?.choice || answers.time_slot?.value,
            answers.target_hour?.choice || answers.target_hour?.value,
            text,
            referenceDate,
            parsedTemporal,
            tzOffset
          );

          const cleanupProb = answers.needs_cleanup?.probability ?? 0;
          const confidence = data.confidence ?? 0.96;

          const responseBody = {
            cleanTitle: deterministicTitle,
            category: recDeterministic?.category || category,
            urgencyScore: recDeterministic?.urgencyScore ?? urgencyScore,
            tags: jevTags,
            dueDate: recDeterministic?.dueDate ?? dueDate,
            dueDateIso: recDeterministic?.dueDateIso ?? dueDateIso,
            dueTimestamp: recDeterministic?.dueTimestamp ?? dueTimestamp,
            durationMinutes,
            recurrence: recDeterministic?.rule,
            needsCleanup: cleanupProb > 0.6,
            freeWindowSummary: needsTimeRecommendation ? freeWindowSummary : undefined,
            confidence,
            rawJevAnswers: answers,
            source: "typesafe-jev-systemone",
            provider: "jev",
            model: "jev-latest",
            requestPayload: payload,
            durationMs: gatewayDuration,
            evolvingLedgerStats: userLedger.getStats()
          };

          if (!isTest) {
            setCachedEvaluation(cacheKey, responseBody);
          }

          writeJevLogEntry({
            triggerType,
            inputText: text,
            targetEndpoint,
            apiKeyMasked: maskedJevKey,
            status: "SUCCESS",
            statusCode: 200,
            durationMs: gatewayDuration,
            requestPayload: payload,
            result: {
              cleanTitle: deterministicTitle,
              category,
              urgencyScore,
              tags: jevTags,
              dueDate,
              dueTimestamp,
              durationMinutes,
              confidence,
              source: "typesafe-jev-systemone"
            }
          });

          return res.json(responseBody);
        } else {
          const errBody = await jevRes.text();
          lastGatewayError = `HTTP ${jevRes.status}: ${errBody}`;
          console.warn(`⚠️ [Jev 网关异常]: HTTP ${jevRes.status} (${gatewayDuration}ms) - ${errBody.slice(0, 180)}`);

          if (isTest) {
            let msg = errBody;
            try {
              const parsed = JSON.parse(errBody);
              msg = parsed.message || parsed.error || errBody;
            } catch {}
            return res.status(jevRes.status).json({
              error: `TypeSafe Jev (${jevRes.status}): ${msg}`,
              source: "gateway-error"
            });
          }
        }
      } catch (fetchErr: any) {
        lastGatewayError = fetchErr?.message || String(fetchErr);
        console.warn("⚠️ [Jev 网关连接异常]:", lastGatewayError);
      }
    }

    // ------------------------------------------------------------------
    // Fallback Handling
    // ------------------------------------------------------------------
    if (allowFallback !== true) {
      const errMsg = lastGatewayError || "未配置有效 AI 引擎密钥（GEMINI_API_KEY / LLM_API_KEY / JEV_API_KEY），且已在设置中关闭本地降级";
      writeJevLogEntry({
        triggerType,
        inputText: text,
        targetEndpoint,
        apiKeyMasked: maskedJevKey,
        status: "FAILED (Fallback disabled)",
        statusCode: 502,
        durationMs: Date.now() - requestStart,
        requestPayload: sentPayload,
        error: errMsg
      });
      return res.status(502).json({
        error: errMsg,
        source: "ai-failed",
        allowFallback: false
      });
    }

    // Minimal deterministic local fallback
    const lower = text.toLowerCase();
    let category = "近期完成";
    let urgencyScore = 0.55;

    const hasFutureDay = /(明天|明早|明晚|后天|这周|本周|下周)/.test(lower);
    const isPastDay = /(昨天|昨日|昨晚|昨早|前天|前日|前晚|大前天|上周|上星期)/.test(lower);
    const isUrgent = /(宕机|502|故障|报警|告警|严重|紧急|马上|立即|今天|今晚)/.test(lower);

    if (!isPastDay && (!hasFutureDay || isUrgent) && isUrgent) {
      category = "即刻完成";
      urgencyScore = /(紧急|严重|宕机|502|高危|告警|故障)/.test(lower) ? 0.95 : 0.85;
    } else if (/(下个月|明年|长远|有空|抽空|规划|想学|下半年|远期)/.test(lower)) {
      category = "规划待办";
      urgencyScore = 0.25;
    }

    const fallbackTags = await generateSpecificMatterTags(text);
    for (const t of fallbackTags) {
      if (t !== "常规待办") {
        userLedger.recordTagUsage(t, "jev_minted");
      }
    }
    const totalElapsed = Date.now() - requestStart;
    const localTime = resolveJevDateTime(undefined, undefined, undefined, text, referenceDate, parsedTemporal, tzOffset);
    const finalCategory = recDeterministic?.category || category;
    const finalUrgency = recDeterministic?.urgencyScore ?? urgencyScore;
    const finalDueDate = recDeterministic?.dueDate ?? localTime.dueDate;
    const finalDueDateIso = recDeterministic?.dueDateIso ?? localTime.dueDateIso;
    const finalDueTimestamp = recDeterministic?.dueTimestamp ?? localTime.dueTimestamp;

    writeJevLogEntry({
      triggerType,
      inputText: text,
      targetEndpoint: "local-fallback",
      apiKeyMasked: "(local)",
      status: "FALLBACK (Cherry Local Engine)",
      durationMs: totalElapsed,
      requestPayload: sentPayload,
      result: {
        cleanTitle: deterministicTitle,
        category: finalCategory,
        urgencyScore: finalUrgency,
        tags: fallbackTags,
        dueDate: finalDueDate,
        dueTimestamp: finalDueTimestamp,
        durationMinutes: localTime.durationMinutes,
        source: "cherry-calibrated-local"
      },
      error: lastGatewayError || "Fallback to Cherry local engine"
    });

    return res.json({
      cleanTitle: deterministicTitle,
      category: finalCategory,
      urgencyScore: finalUrgency,
      tags: fallbackTags,
      dueDate: finalDueDate,
      dueDateIso: finalDueDateIso,
      dueTimestamp: finalDueTimestamp,
      durationMinutes: localTime.durationMinutes,
      recurrence: recDeterministic?.rule,
      confidence: 0.85,
      source: "cherry-calibrated-local",
      provider: "fallback",
      gatewayError: lastGatewayError,
      durationMs: totalElapsed
    });
  } catch (err: any) {
    console.error("Server evaluate error:", err);
    return res.status(500).json({ error: err?.message || "Internal evaluation error" });
  }
}

/**
 * Handle Jev Log Inspection & Download
 * Enforces production 404 security rule to prevent sensitive task leakage
 */
export function handleJevLogs(req: any, res: any) {
  const isProd = process.env.NODE_ENV === "production" || process.env.VERCEL_ENV === "production";
  if (isProd) {
    return res.status(404).json({ error: "Endpoint not found" });
  }

  res.setHeader("Access-Control-Allow-Origin", "*");
  if (req.query?.clear === "true") {
    clearJevLogFile();
    return res.type("text/plain; charset=utf-8").send("Jev log file cleared.\n");
  }
  if (req.query?.format === "json" || req.headers?.accept?.includes("application/json")) {
    const keyFilter = typeof req.query?.key === "string" ? req.query.key : undefined;
    const parsed = parseJevLogFile(keyFilter);
    return res.json(parsed);
  }
  const logs = readJevLogFile();
  return res.type("text/plain; charset=utf-8").send(logs);
}

/**
 * Handle Jev User-Scoped Tag Ledger Stats
 */
export function handleJevTagLedger(req: any, res: any) {
  const userId = extractUserIdFromReq(req) || "default";
  const ledger = getPersonalTagLedger(userId);
  return res.json({
    stats: ledger.getStats(),
    tags: ledger.getAllTags()
  });
}

/**
 * Handle Single-Shot Batch AI Organize Endpoint (POST /api/jev/organize)
 */
export async function handleJevOrganize(req: any, res: any) {
  const requestStart = Date.now();
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  try {
    const {
      tasks,
      provider,
      geminiApiKey,
      geminiModel,
      llmBaseUrl,
      llmApiKey,
      llmModel,
      clientNowIso,
      tzOffsetMinutes
    } = req.body || {};

    if (!Array.isArray(tasks)) {
      return res.status(400).json({ error: "Missing or invalid 'tasks' array" });
    }

    const parsedRef = clientNowIso ? new Date(clientNowIso) : new Date();
    const referenceDate = !isNaN(parsedRef.getTime()) ? parsedRef : new Date();
    const tzOffset = normalizeTzOffsetMinutes(tzOffsetMinutes, DEFAULT_TZ_OFFSET_MINUTES);

    // SSRF guard when client supplies custom OpenAI-compatible llmBaseUrl
    // Only validate when the effective/requested provider is actually 'openai-compatible'
    // so residual llmBaseUrl from settings never blocks Gemini / Jev / Auto-resolved Gemini requests.
    let validatedLlmBaseUrl: string | undefined;
    let activeLlmApiKey: string | undefined =
      typeof llmApiKey === "string" && llmApiKey.trim() ? llmApiKey.trim() : undefined;

    const effectiveOrganizeProvider = resolveEffectiveProvider({
      provider: (provider as AiProviderType) || undefined,
      geminiApiKey: typeof geminiApiKey === "string" ? geminiApiKey : undefined,
      geminiModel: typeof geminiModel === "string" ? geminiModel : undefined,
      llmBaseUrl: typeof llmBaseUrl === "string" ? llmBaseUrl : undefined,
      llmApiKey: activeLlmApiKey,
      llmModel: typeof llmModel === "string" ? llmModel : undefined
    });

    if (
      (effectiveOrganizeProvider === "openai-compatible" || provider === "openai-compatible") &&
      llmBaseUrl &&
      typeof llmBaseUrl === "string" &&
      llmBaseUrl.trim()
    ) {
      if (!activeLlmApiKey) {
        return res.status(403).json({
          error: "安全拦截：客户端自定义 OpenAI 兼容接口地址时必须同时提供专属 API Key"
        });
      }
      const urlCheck = validateExternalUrl(llmBaseUrl);
      if (!urlCheck.valid || !urlCheck.normalized) {
        return res.status(403).json({ error: urlCheck.error || "无效的接口地址" });
      }
      validatedLlmBaseUrl = urlCheck.normalized;
    }

    const plan = await generateAiOrganizePlan(tasks as OrganizeTaskInput[], {
      provider: (provider as AiProviderType) || undefined,
      geminiApiKey: typeof geminiApiKey === "string" ? geminiApiKey : undefined,
      geminiModel: typeof geminiModel === "string" ? geminiModel : undefined,
      llmBaseUrl: validatedLlmBaseUrl,
      llmBaseUrlFromClient: Boolean(validatedLlmBaseUrl),
      llmApiKey: activeLlmApiKey,
      llmModel: typeof llmModel === "string" ? llmModel : undefined,
      referenceDate,
      tzOffsetMinutes: tzOffset
    });

    writeJevLogEntry({
      triggerType: "ai_organize",
      inputText: `batch_organize(${tasks.length} tasks)`,
      targetEndpoint: `${plan.provider}:${plan.model || plan.source}`,
      apiKeyMasked: maskSecret(
        plan.provider === "gemini"
          ? (geminiApiKey || process.env.GEMINI_API_KEY)
          : plan.provider === "openai-compatible"
            ? (activeLlmApiKey || process.env.LLM_API_KEY)
            : undefined
      ),
      status: plan.provider === "fallback" ? "FALLBACK (Cherry Local Organize)" : "SUCCESS",
      statusCode: 200,
      durationMs: plan.durationMs,
      result: {
        adviceSummary: plan.adviceSummary,
        actionsCount: plan.actions.length,
        duplicatePairsCount: plan.duplicatePairs.length,
        source: plan.source
      }
    });

    return res.json(plan);
  } catch (err: any) {
    console.error("Server organize error:", err);
    writeJevLogEntry({
      triggerType: "ai_organize",
      inputText: "batch_organize(error)",
      targetEndpoint: "organize",
      apiKeyMasked: "(error)",
      status: "FAILED",
      statusCode: 500,
      durationMs: Date.now() - requestStart,
      error: err?.message || String(err)
    });
    return res.status(500).json({ error: err?.message || "Internal organize error" });
  }
}
