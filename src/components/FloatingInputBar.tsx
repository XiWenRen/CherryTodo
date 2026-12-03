import React, { useState, useRef, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Mic, MicOff, ArrowUp, Sparkles, X, Clock, ListPlus, Target, Square, Repeat } from 'lucide-react';
import { splitTasksWithJev, evaluateWithJev, JevDecision } from '../utils/jev';
import { encodeAudioBlobToWavBase64 } from '../utils/audioWav';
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
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [recordingSeconds, setRecordingSeconds] = useState(0);
  const [voiceMode, setVoiceMode] = useState<'speech' | 'recorder'>('speech');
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

  // Cleanup speech recognition & media recorder on unmount
  const manualSpeechStopRef = useRef(false);
  const hasSpeechResultRef = useRef(false);
  const forceRecorderFallbackRef = useRef(false);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioChunksRef = useRef<BlobPart[]>([]);
  const recordingTimerRef = useRef<NodeJS.Timeout | null>(null);
  const recorderCancelledRef = useRef(false);
  const speechErrorTimerRef = useRef<NodeJS.Timeout | null>(null);

  const showSpeechNotice = (msg: string, durationMs = 4500) => {
    setSpeechError(msg);
    if (speechErrorTimerRef.current) clearTimeout(speechErrorTimerRef.current);
    speechErrorTimerRef.current = setTimeout(() => {
      setSpeechError(null);
      speechErrorTimerRef.current = null;
    }, durationMs);
  };

  const cleanupMediaResources = () => {
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => {
        try {
          track.stop();
        } catch {}
      });
      mediaStreamRef.current = null;
    }
  };

  const stopRecorder = (cancelOnly = false) => {
    recorderCancelledRef.current = cancelOnly;
    if (recordingTimerRef.current) {
      clearInterval(recordingTimerRef.current);
      recordingTimerRef.current = null;
    }
    const rec = mediaRecorderRef.current;
    if (rec && rec.state !== 'inactive') {
      try {
        rec.stop();
      } catch {
        cleanupMediaResources();
        setIsListening(false);
      }
    } else {
      cleanupMediaResources();
      setIsListening(false);
    }
  };

  useEffect(() => {
    return () => {
      if (speechErrorTimerRef.current) clearTimeout(speechErrorTimerRef.current);
      if (recognitionRef.current) {
        try {
          recognitionRef.current.onstart = null;
          recognitionRef.current.onresult = null;
          recognitionRef.current.onerror = null;
          recognitionRef.current.onend = null;
          recognitionRef.current.abort();
        } catch {}
        recognitionRef.current = null;
      }
      stopRecorder(true);
    };
  }, []);

  const startMediaRecorderSession = async () => {
    if (typeof window !== 'undefined' && !window.isSecureContext) {
      showSpeechNotice('当前为非 HTTPS 环境（如局域网 IP），浏览器禁止调用麦克风，请使用 HTTPS 访问或键盘语音输入。');
      return;
    }

    if (
      typeof navigator === 'undefined' ||
      !navigator.mediaDevices?.getUserMedia ||
      typeof MediaRecorder === 'undefined'
    ) {
      showSpeechNotice('当前浏览器不支持麦克风录音接口，请使用手机输入法语音或直接打字。');
      return;
    }

    try {
      baseTextRef.current = inputTextRef.current;
      recorderCancelledRef.current = false;
      audioChunksRef.current = [];

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
      });
      mediaStreamRef.current = stream;

      const candidateMimes = [
        'audio/webm;codecs=opus',
        'audio/webm',
        'audio/mp4',
        'audio/ogg;codecs=opus',
      ];
      const chosenMime =
        typeof MediaRecorder.isTypeSupported === 'function'
          ? candidateMimes.find((m) => MediaRecorder.isTypeSupported(m)) || ''
          : '';

      const recorder = chosenMime
        ? new MediaRecorder(stream, { mimeType: chosenMime })
        : new MediaRecorder(stream);

      mediaRecorderRef.current = recorder;
      setVoiceMode('recorder');
      setRecordingSeconds(0);
      setIsListening(true);
      if (!isOpen) setIsOpen(true);

      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }

      recorder.ondataavailable = (ev: BlobEvent) => {
        if (ev.data && ev.data.size > 0) {
          audioChunksRef.current.push(ev.data);
        }
      };

      recorder.onstop = async () => {
        const chunks = audioChunksRef.current.slice();
        audioChunksRef.current = [];
        mediaRecorderRef.current = null;
        cleanupMediaResources();
        setIsListening(false);
        setRecordingSeconds(0);

        if (recorderCancelledRef.current || chunks.length === 0) {
          return;
        }

        const recordedBlob = new Blob(chunks, {
          type: recorder.mimeType || chosenMime || 'audio/webm',
        });
        if (recordedBlob.size < 400) {
          showSpeechNotice('录音时间太短，请再试一次。');
          return;
        }

        setIsTranscribing(true);
        try {
          const encoded = await encodeAudioBlobToWavBase64(recordedBlob);
          const res = await fetch('/api/speech/transcribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              audioBase64: encoded.base64,
              format: encoded.format,
              mimeType: encoded.mimeType,
              provider: aiConfig?.provider,
              geminiApiKey: aiConfig?.geminiApiKey,
              geminiModel: aiConfig?.geminiModel,
              llmBaseUrl: aiConfig?.llmBaseUrl,
              llmApiKey: aiConfig?.llmApiKey,
              llmModel: aiConfig?.llmModel,
            }),
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            showSpeechNotice(data?.error || `语音转写失败 (${res.status})`, 5200);
            return;
          }
          const spoken = (data?.text || '').trim();
          if (!spoken) {
            showSpeechNotice('未识别到清晰人声，请靠近麦克风重试。');
            return;
          }
          const base = baseTextRef.current.trim();
          setInputText(base ? `${base} ${spoken}` : spoken);
        } catch (err: any) {
          console.warn('Speech transcribe request failed:', err);
          showSpeechNotice('语音转写请求失败，请检查网络或使用键盘语音输入。');
        } finally {
          setIsTranscribing(false);
        }
      };

      recorder.start(250);
      recordingTimerRef.current = setInterval(() => {
        setRecordingSeconds((prev) => {
          const next = prev + 1;
          if (next >= 30) {
            stopRecorder(false);
          }
          return next;
        });
      }, 1000);
    } catch (err: any) {
      cleanupMediaResources();
      setIsListening(false);
      const errName = err?.name || '';
      if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
        showSpeechNotice('浏览器未允许使用麦克风，请在地址栏权限弹窗中点击允许。');
      } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
        showSpeechNotice('未检测到可用的麦克风硬件。');
      } else {
        showSpeechNotice(`无法开启录音: ${err?.message || errName || '设备被占用'}`);
      }
    }
  };

  // Setup Dual-Engine Voice-to-Text:
  // 1) PC 桌面端优先 Web Speech 实时听写（若遇 aborted/network 自动无缝切换录音转写）
  // 2) Android / 平板 / iPad Edge 直接采用 MediaRecorder 录音 + 服务端智能转写（绕过移动端 Edge 系统语音服务缺失）
  const toggleListening = async () => {
    if (isTranscribing) return;
    setSpeechError(null);

    if (isListening) {
      if (voiceMode === 'recorder' || mediaRecorderRef.current) {
        stopRecorder(false);
      } else {
        manualSpeechStopRef.current = true;
        if (recognitionRef.current) {
          try {
            recognitionRef.current.stop();
          } catch {}
        }
        setIsListening(false);
      }
      return;
    }

    if (typeof window !== 'undefined' && !window.isSecureContext) {
      showSpeechNotice('非 HTTPS 环境（如局域网 IP）会禁止网页使用麦克风，请通过 https:// 访问或使用键盘语音输入。');
      return;
    }

    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
    const isMobileOrTabletEdge =
      /Android|EdgA|EdgiOS/i.test(ua) ||
      (/Mobile|Tablet|iPad/i.test(ua) && /Edg/i.test(ua)) ||
      (typeof navigator !== 'undefined' && navigator.maxTouchPoints > 1 && /Edg/i.test(ua));

    if (forceRecorderFallbackRef.current || isMobileOrTabletEdge || !SpeechRecognition) {
      await startMediaRecorderSession();
      return;
    }

    try {
      if (recognitionRef.current) {
        const oldRec = recognitionRef.current;
        recognitionRef.current = null;
        try {
          oldRec.onstart = null;
          oldRec.onresult = null;
          oldRec.onerror = null;
          oldRec.onend = null;
          oldRec.abort();
        } catch {}
      }

      manualSpeechStopRef.current = false;
      hasSpeechResultRef.current = false;
      baseTextRef.current = inputText;
      setVoiceMode('speech');

      const isMobileUa = /Android|iPhone|iPad|iPod|Mobile/i.test(ua);
      const recognition = new SpeechRecognition();
      recognition.lang = 'zh-CN';
      recognition.continuous = !isMobileUa;
      recognition.interimResults = true;
      recognition.maxAlternatives = 1;

      recognition.onstart = () => {
        if (recognitionRef.current !== recognition) return;
        setIsListening(true);
        if (!isOpen) setIsOpen(true);
      };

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

        // 若 Web Speech 因系统云服务缺失/网络阻断报 aborted/network/service-not-allowed，自动无缝切换到标准录音转写模式
        if (
          (errCode === 'aborted' || errCode === 'network' || errCode === 'service-not-allowed') &&
          !manualSpeechStopRef.current &&
          !hasSpeechResultRef.current
        ) {
          recognitionRef.current = null;
          setIsListening(false);
          forceRecorderFallbackRef.current = true;
          void startMediaRecorderSession();
          return;
        }

        if (errCode === 'not-allowed') {
          showSpeechNotice('麦克风权限未开启，请在浏览器地址栏允许麦克风权限。');
        } else if (errCode === 'audio-capture') {
          showSpeechNotice('未检测到可用麦克风设备，请检查录音设备占用情况。');
        } else if (errCode !== 'no-speech' && errCode !== 'aborted') {
          showSpeechNotice(`语音识别提示: ${errCode}`);
        }
        setIsListening(false);
      };

      recognition.onend = () => {
        if (recognitionRef.current !== recognition) return;
        recognitionRef.current = null;
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      if (document.activeElement instanceof HTMLElement) {
        document.activeElement.blur();
      }
      recognition.start();
    } catch (err: any) {
      console.warn('Failed to start speech recognition, switching to recorder:', err);
      forceRecorderFallbackRef.current = true;
      await startMediaRecorderSession();
    }
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!inputText.trim() || isProcessing || isTranscribing) return;

    if (isListening) {
      if (voiceMode === 'recorder' || mediaRecorderRef.current) {
        stopRecorder(true);
      } else if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch {}
        setIsListening(false);
      }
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
    if (isOpen && !isListening && !isTranscribing && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isOpen, isListening, isTranscribing]);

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
                  <span className="text-[11px] font-medium">AI 智能解析中...</span>
                </div>
              ) : preview ? (
                <div className="flex items-center gap-1.5 flex-wrap">
                  {preview.decision?.source?.includes('gemini') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>AI</span>
                    </span>
                  ) : preview.decision?.source?.includes('openai-compatible') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>AI</span>
                    </span>
                  ) : preview.decision?.source === 'typesafe-jev-systemone' || preview.decision?.source?.includes('jev') ? (
                    <span className="flex items-center gap-1 text-[var(--accent-sky)] font-medium">
                      <Sparkles className="w-3 h-3 stroke-[1.65] text-[var(--accent-sky)]" />
                      <span>AI</span>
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
                      title={`AI 提炼任务名称: ${preview.decision.cleanTitle}`}
                    >
                      <Target className="w-3 h-3 stroke-[1.65] shrink-0" />
                      <span className="truncate">{preview.decision.cleanTitle}</span>
                    </span>
                  )}
                  {preview.decision?.recurrence && (
                    <span
                      className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] font-medium bg-[var(--accent-indigo)]/12 border-[0.5px] border-[var(--accent-indigo)]/30 text-[var(--accent-indigo)]"
                      title={`已智能识别为循环任务，将按周期自动流转：${preview.decision.recurrence.label || '周期循环'}`}
                    >
                      <Repeat className="w-2.5 h-2.5 stroke-[1.85] shrink-0" />
                      <span>{preview.decision.recurrence.label || '循环任务'}</span>
                    </span>
                  )}
                  {preview.dueDate && (
                    <span 
                      className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[10px] tabular-nums transition-colors ${
                        preview.decision?.freeWindowSummary
                          ? 'text-[var(--accent-sky)] bg-[var(--accent-sky)]/10 border-[0.5px] border-[var(--accent-sky)]/25 font-medium'
                          : 'text-[var(--text-sub)] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)]'
                      }`}
                      title={preview.decision?.freeWindowSummary ? `AI 已避开冲突，推荐空闲时段: ${preview.decision.freeWindowSummary}` : undefined}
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
              placeholder={
                isTranscribing
                  ? '正在将语音转为文字...'
                  : isListening
                    ? voiceMode === 'recorder'
                      ? `正在录音 (${recordingSeconds}s)，说完点右侧按钮结束...`
                      : '正在倾听您的语音...'
                    : '自然语言添加，如：下午3点开会 #工作'
              }
              disabled={isProcessing || isTranscribing}
              className={`w-full bg-transparent text-sm text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none pr-7 py-1.5 transition-colors ${
                isListening || isTranscribing ? 'animate-pulse font-medium' : ''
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
            disabled={isTranscribing}
            className={`relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full transition-all cursor-pointer ${
              isTranscribing
                ? 'bg-[var(--accent-sky)]/20 text-[var(--accent-sky)] border-[0.5px] border-[var(--accent-sky)]/40 cursor-wait'
                : isListening
                  ? 'bg-[var(--accent-cherry)] text-white shadow-md animate-pulse'
                  : 'bg-[var(--chip-bg)] text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)]'
            }`}
            title={
              isTranscribing
                ? '正在转写语音...'
                : isListening
                  ? voiceMode === 'recorder'
                    ? '点击结束录音并转文字'
                    : '点击停止语音输入'
                  : '语音转文字输入'
            }
          >
            {isTranscribing ? (
              <Sparkles className="w-4 h-4 stroke-[1.65] animate-spin" />
            ) : isListening ? (
              voiceMode === 'recorder' ? (
                <Square className="w-3.5 h-3.5 fill-current" />
              ) : (
                <MicOff className="w-4 h-4 stroke-[1.65]" />
              )
            ) : (
              <Mic className="w-4 h-4 stroke-[1.65]" />
            )}
            {isListening && voiceMode === 'recorder' && (
              <span className="absolute -top-2 -right-1.5 px-1 rounded-full bg-[var(--accent-cherry)] text-[9px] font-semibold text-white tabular-nums border border-white/40 leading-tight">
                {recordingSeconds}s
              </span>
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
