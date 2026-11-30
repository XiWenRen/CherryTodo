import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, ArrowUp, Sparkles, X, Clock, ListPlus, Target } from 'lucide-react';
import { splitTasksWithJev, evaluateWithJev, JevDecision } from '../utils/jev';
import { TaskCategory, AiProviderType, GeminiModelId } from '../types';
import { SPRING_FLUID, SPRING_SNAPPY } from '../design/motion';

export interface FloatingInputAiConfig {
  provider?: AiProviderType;
  geminiApiKey?: string;
  geminiModel?: GeminiModelId;
  llmBaseUrl?: string;
  llmApiKey?: string;
  llmModel?: string;
}

interface FloatingInputBarProps {
  onAddTask: (text: string, precomputedDecision?: JevDecision) => Promise<void>;
  onOpenBatchModal?: (initialText?: string) => void;
  isProcessing?: boolean;
  apiKey?: string;
  endpoint?: string;
  allowFallback?: boolean;
  aiConfig?: FloatingInputAiConfig;
  userTags?: string[];
  existingTasks?: any[];
}

export const FloatingInputBar: React.FC<FloatingInputBarProps> = ({
  onAddTask,
  onOpenBatchModal,
  isProcessing = false,
  apiKey,
  endpoint,
  allowFallback = false,
  aiConfig,
  userTags,
  existingTasks
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputText, setInputText] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speechError, setSpeechError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);
  const baseTextRef = useRef<string>('');

  // Jev real-time preview state with 1s debounce
  const [preview, setPreview] = useState<{
    category: TaskCategory;
    dueDate?: string;
    tags: string[];
    decision: JevDecision;
  } | null>(null);
  const [isPredicting, setIsPredicting] = useState(false);
  const inputTextRef = useRef<string>('');
  const lastPredictedTextRef = useRef<string>('');
  const userTagsRef = useRef<string[] | undefined>(userTags);
  const existingTasksRef = useRef<any[] | undefined>(existingTasks);

  inputTextRef.current = inputText;
  userTagsRef.current = userTags;
  existingTasksRef.current = existingTasks;

  // Check if multiple tasks are detected in the input
  const splitCandidates = React.useMemo(() => {
    if (!inputText.trim()) return [];
    return splitTasksWithJev(inputText);
  }, [inputText]);

  const isMultiTask = splitCandidates.length > 1;

  const abortControllerRef = useRef<AbortController | null>(null);

  // 400ms debounce after typing stops -> fast structured AI prediction with AbortController
  useEffect(() => {
    const trimmed = inputText.trim();
    if (!trimmed) {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
      setPreview(null);
      setIsPredicting(false);
      lastPredictedTextRef.current = '';
      return;
    }

    if (lastPredictedTextRef.current === trimmed && preview) {
      return;
    }

    // Abort any stale in-flight preview request
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }

    // Reset previous preview while editing to avoid inconsistency
    setPreview(null);
    setIsPredicting(false);

    if (splitTasksWithJev(trimmed).length > 1) {
      return;
    }

    const timer = setTimeout(async () => {
      if (inputTextRef.current.trim() !== trimmed) return;

      const controller = new AbortController();
      abortControllerRef.current = controller;
      setIsPredicting(true);
      try {
        const existingSchedule = (existingTasksRef.current || [])
          .filter(t => !t.completed && (t.category === '即刻完成' || t.dueDate?.includes('今天') || t.dueTimestamp))
          .map(t => ({
            id: t.id,
            title: t.title,
            dueDate: t.dueDate,
            dueDateIso: t.dueDateIso,
            dueTimestamp: t.dueTimestamp,
            durationMinutes: 45
          }));

        const decision = await evaluateWithJev(trimmed, {
          provider: aiConfig?.provider,
          geminiApiKey: aiConfig?.geminiApiKey,
          geminiModel: aiConfig?.geminiModel,
          llmBaseUrl: aiConfig?.llmBaseUrl,
          llmApiKey: aiConfig?.llmApiKey,
          llmModel: aiConfig?.llmModel,
          apiKey,
          endpoint,
          allowFallback,
          triggerType: 'preview',
          userTags: userTagsRef.current,
          existingSchedule,
          signal: controller.signal
        });
        if (!controller.signal.aborted && inputTextRef.current.trim() === trimmed) {
          setPreview({
            category: decision.category,
            dueDate: decision.dueDate,
            tags: decision.tags,
            decision
          });
          lastPredictedTextRef.current = trimmed;
        }
      } catch (err: any) {
        if (err?.name !== 'AbortError') {
          console.warn('AI preview prediction error:', err);
        }
      } finally {
        if (!controller.signal.aborted && inputTextRef.current.trim() === trimmed) {
          setIsPredicting(false);
        }
      }
    }, 400);

    return () => {
      clearTimeout(timer);
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
        abortControllerRef.current = null;
      }
    };
  }, [
    inputText,
    apiKey,
    endpoint,
    allowFallback,
    aiConfig?.provider,
    aiConfig?.geminiApiKey,
    aiConfig?.geminiModel,
    aiConfig?.llmBaseUrl,
    aiConfig?.llmApiKey,
    aiConfig?.llmModel
  ]);

  // Cleanup speech recognition on unmount
  const manualSpeechStopRef = useRef(false);
  const hasSpeechResultRef = useRef(false);

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onstart = null;
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch (e) {
          // ignore
        }
        recognitionRef.current = null;
      }
    };
  }, []);

  // Setup Web Speech API for voice-to-text without repetitive duplication
  const toggleListening = () => {
    setSpeechError(null);
    if (isListening) {
      manualSpeechStopRef.current = true;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {
          // ignore
        }
      }
      setIsListening(false);
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setSpeechError('当前浏览器不支持网页语音识别，可使用系统键盘语音或直接打字输入。');
      setTimeout(() => setSpeechError(null), 4000);
      return;
    }

    try {
      // 清理旧实例并剥离事件监听，防止异步 abort() 回调冲撞新建会话导致安卓 Edge 报 aborted
      if (recognitionRef.current) {
        const oldRec = recognitionRef.current;
        recognitionRef.current = null;
        try {
          oldRec.onstart = null;
          oldRec.onresult = null;
          oldRec.onerror = null;
          oldRec.onend = null;
          oldRec.abort();
        } catch (e) {
          // ignore
        }
      }

      manualSpeechStopRef.current = false;
      hasSpeechResultRef.current = false;
      baseTextRef.current = inputText;

      const isMobileUa =
        typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);

      const recognition = new SpeechRecognition();
      recognition.lang = 'zh-CN';
      // 安卓 Edge / 移动端 WebView 对 continuous = true 支持不完整，开启单句识别可显著避免 aborted
      recognition.continuous = !isMobileUa;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (recognitionRef.current !== recognition) return;
        setIsListening(true);
        if (!isOpen) setIsOpen(true);
      };

      // Correctly compute speech text from total session results to prevent duplication
      recognition.onresult = (event: any) => {
        if (recognitionRef.current !== recognition) return;
        hasSpeechResultRef.current = true;
        let finalTranscript = '';
        let interimTranscript = '';

        for (let i = 0; i < event.results.length; ++i) {
          const item = event.results[i];
          if (item && item[0]) {
            if (item.isFinal) {
              finalTranscript += item[0].transcript;
            } else {
              interimTranscript += item[0].transcript;
            }
          }
        }

        const spoken = `${finalTranscript}${interimTranscript}`.trim();
        const base = baseTextRef.current.trim();
        const combined = base ? `${base} ${spoken}` : spoken;
        setInputText(combined);
      };

      recognition.onerror = (event: any) => {
        if (recognitionRef.current !== recognition) return;
        const errCode = event?.error;
        console.warn('Speech error:', errCode);

        if (errCode === 'not-allowed' || errCode === 'service-not-allowed') {
          setSpeechError('麦克风或系统语音权限未开启，请检查浏览器权限或使用键盘语音输入。');
        } else if (errCode === 'audio-capture') {
          setSpeechError('未检测到可用麦克风设备，请检查录音设备占用情况。');
        } else if (errCode === 'network') {
          setSpeechError('在线语音服务连接失败，请检查网络或使用系统输入法语音。');
        } else if (errCode === 'aborted') {
          // 主动结束、已拿到识别文本或系统语音弹窗正常收起时不弹出误导性报错
          if (!manualSpeechStopRef.current && !hasSpeechResultRef.current) {
            setSpeechError('当前浏览器语音服务被中断或暂不可用，可使用系统键盘语音直接输入。');
          }
        } else if (errCode !== 'no-speech') {
          setSpeechError(`语音识别提示: ${errCode}`);
        }
        setIsListening(false);
        setTimeout(() => setSpeechError(null), 4000);
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      // 防止触发软键盘弹出抢占安卓麦克风焦点
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      recognition.start();
    } catch (err: any) {
      console.warn('Failed to start speech recognition:', err);
      setSpeechError('无法启动语音识别服务，请改用键盘语音或打字输入。');
      setIsListening(false);
      setTimeout(() => setSpeechError(null), 4000);
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isProcessing) return;

    if (recognitionRef.current && isListening) {
      try {
        recognitionRef.current.stop();
      } catch (e) {
        // ignore
      }
      setIsListening(false);
    }

    const textToSubmit = inputText.trim();
    const matchedDecision = (lastPredictedTextRef.current === textToSubmit && preview?.decision)
      ? preview.decision
      : undefined;

    setInputText('');
    baseTextRef.current = '';
    setPreview(null);
    lastPredictedTextRef.current = '';
    setIsPredicting(false);

    // If text contains multiple tasks, open batch split modal if available
    if (splitTasksWithJev(textToSubmit).length > 1 && onOpenBatchModal) {
      onOpenBatchModal(textToSubmit);
      return;
    }

    await onAddTask(textToSubmit, matchedDecision);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  useEffect(() => {
    if (isOpen && !isListening && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isListening]);

  return (
    <div className="fixed bottom-4 inset-x-0 mx-auto max-w-[460px] px-3 sm:px-4 z-40">
      {/* Speech error toast */}
      <AnimatePresence>
        {speechError && (
          <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 5 }}
            transition={SPRING_SNAPPY}
            className="mb-2 text-xs bg-[var(--accent-cherry-subtle)] text-[var(--accent-cherry)] border-[0.5px] border-[var(--accent-cherry)]/30 px-3 py-1.5 rounded-full text-center backdrop-blur-xl shadow-[var(--shadow-card)]"
          >
            {speechError}
          </motion.div>
        )}
      </AnimatePresence>

      <div
        className="ios-glass rounded-[22px] p-2 sm:p-2.5 transition-all duration-300"
        style={{ boxShadow: 'var(--shadow-sheet)' }}
      >
        {/* Live Jev parsing indicator bar */}
        <AnimatePresence>
          {(isMultiTask || preview || isPredicting) && (isOpen || !!inputText.trim()) && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={SPRING_FLUID}
              className="overflow-hidden mb-2 px-1.5 text-[11px] flex items-center justify-between text-[var(--text-sub)] border-b-[0.5px] border-[var(--border-hairline)] pb-2"
            >
              {isMultiTask ? (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-1.5 text-[var(--accent-amber)] font-medium">
                    <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-amber)] animate-pulse" />
                    <span className="tabular-nums">Cherry 识别到 {splitCandidates.length} 项待办</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenBatchModal?.(inputText);
                      setInputText('');
                    }}
                    className="text-[11px] text-[var(--accent-amber)] hover:opacity-80 font-semibold flex items-center gap-1 cursor-pointer"
                  >
                    <span>智能拆分预览</span>
                    <ListPlus className="w-3 h-3 stroke-[1.65]" />
                  </button>
                </div>
              ) : isPredicting ? (
                <div className="flex items-center gap-1.5 text-[var(--accent-sky)]">
                  <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)] animate-spin" />
                  <span className="text-[11px] font-medium">Jev 智能解析中...</span>
                </div>
              ) : preview ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {preview.decision?.source?.includes('gemini') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>Gemini</span>
                    </span>
                  ) : preview.decision?.source?.includes('openai-compatible') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>AI</span>
                    </span>
                  ) : preview.decision?.source === 'typesafe-jev-systemone' || preview.decision?.source?.includes('jev') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>Jev</span>
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[var(--accent-cherry)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-cherry)]" />
                      <span>Cherry</span>
                    </span>
                  )}
                  <span className="bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] text-[var(--text-main)] px-1.5 py-0.5 rounded-md text-[10px] font-medium">
                    {preview.category}
                  </span>
                  {preview.decision?.cleanTitle && preview.decision.cleanTitle !== inputText.trim() && (
                    <span 
                      className="inline-flex items-center gap-1 bg-[var(--accent-emerald)]/10 border-[0.5px] border-[var(--accent-emerald)]/25 text-[var(--accent-emerald)] px-1.5 py-0.5 rounded-md text-[10px] font-medium max-w-[200px] truncate"
                      title={`Jev 提炼任务名称: ${preview.decision.cleanTitle}`}
                    >
                      <Target className="w-3 h-3 stroke-[1.65] shrink-0" />
                      <span className="truncate">{preview.decision.cleanTitle}</span>
                    </span>
                  )}
                  {preview.dueDate && (
                    <span 
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] tabular-nums transition-colors ${
                        preview.decision?.freeWindowSummary
                          ? 'text-[var(--accent-sky)] bg-[var(--accent-sky)]/10 border-[0.5px] border-[var(--accent-sky)]/25 font-medium'
                          : 'text-[var(--text-sub)] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)]'
                      }`}
                      title={preview.decision?.freeWindowSummary ? `Jev 已避开冲突，推荐空闲时段: ${preview.decision.freeWindowSummary}` : undefined}
                    >
                      <Clock className="w-2.5 h-2.5 stroke-[1.65] shrink-0" />
                      <span>{preview.dueDate}</span>
                      {preview.decision?.freeWindowSummary && (
                        <span className="text-[9px] opacity-85">(避开冲突)</span>
                      )}
                    </span>
                  )}
                  {preview.tags.map(t => (
                    <span key={t} className="text-[var(--tag-text)] text-[10px]">
                      #{t}
                    </span>
                  ))}
                </div>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Input Bar Form */}
        <form onSubmit={handleSubmit} className="flex items-center gap-1.5 sm:gap-2">

          {/* Batch split modal trigger button */}
          {onOpenBatchModal && (
            <button
              type="button"
              onClick={() => {
                onOpenBatchModal(inputText);
                setInputText('');
              }}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--chip-bg)] text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)] transition-all cursor-pointer"
              title="批量录入一大堆内容，Cherry 自动拆分"
            >
              <ListPlus className="w-4 h-4 stroke-[1.65]" />
            </button>
          )}

          {/* Natural Language Input Field */}
          <div className="relative flex-1">
            <input
              ref={inputRef}
              type="text"
              value={inputText}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={isListening ? '正在倾听您的语音...' : '自然语言添加，如：下午3点开会 #工作'}
              disabled={isProcessing}
              className={`w-full bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none pr-7 py-1.5 transition-colors ${
                isListening ? 'animate-pulse font-medium' : ''
              }`}
            />
            {inputText && (
              <button
                type="button"
                onClick={() => {
                  setInputText('');
                  baseTextRef.current = '';
                }}
                className="absolute right-1 top-1/2 -translate-y-1/2 text-[var(--text-faint)] hover:text-[var(--text-main)] cursor-pointer"
              >
                <X className="w-3.5 h-3.5 stroke-[1.65]" />
              </button>
            )}
          </div>

          {/* Voice Speech-to-Text Button */}
          <button
            type="button"
            onClick={toggleListening}
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all cursor-pointer ${
              isListening
                ? 'bg-[var(--accent-cherry)] text-white shadow-md animate-pulse'
                : 'bg-[var(--chip-bg)] text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)]'
            }`}
            title={isListening ? '点击停止语音输入' : '语音转文字输入'}
          >
            {isListening ? (
              <MicOff className="w-4 h-4 stroke-[1.65]" />
            ) : (
              <Mic className="w-4 h-4 stroke-[1.65]" />
            )}
          </button>

          {/* Submit / Send Button */}
          <button
            type="submit"
            disabled={!inputText.trim() || isProcessing}
            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full font-medium transition-all ${
              inputText.trim() && !isProcessing
                ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 active:scale-95 shadow-sm cursor-pointer'
                : 'bg-[var(--chip-bg)] text-[var(--text-faint)] opacity-40 cursor-not-allowed border-[0.5px] border-[var(--border-hairline)]'
            }`}
            title="通过 Cherry 智能分类并添加 (Enter)"
          >
            {isProcessing ? (
              <Sparkles className="w-4 h-4 stroke-[1.65] animate-spin text-[var(--accent-fg)]" />
            ) : (
              <ArrowUp className="w-4 h-4 stroke-[2]" />
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
