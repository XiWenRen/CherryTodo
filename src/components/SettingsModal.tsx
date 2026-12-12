import React, { useState, useEffect, useRef, useCallback } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  X, 
  Key, 
  CheckCircle2, 
  AlertCircle, 
  Cpu, 
  ShieldCheck, 
  Eye, 
  EyeOff, 
  RefreshCw, 
  Database,
  Clock,
  Volume2,
  KeyRound,
  ChevronRight,
  Activity,
  Sparkles,
  Cat,
  Plus,
  Upload,
  ExternalLink,
  Trash2,
  Compass,
  Lock,
  Copy,
  Check
} from 'lucide-react';
import { AppSettings, AiProviderType, GeminiModelId } from '../types';
import { AuthUser, getAuthHeaders } from '../utils/auth';
import { playCherryCompletionChime } from './CherryClockModal';
import { useActiveSkin, companionRegistry } from '../plugins/skins/SkinRegistry';
import {
  usePokemonUnlock,
  pokemonUnlockService,
  RARITY_TIER_MAP,
} from '../plugins/skins/pokemonUnlock';
import {
  usePokemonProgression,
  pokemonProgressionService,
} from '../plugins/skins/pokemonProgression';
import { getEvolutionLine } from '../plugins/skins/pokemonEvolutionData';
import {
  POKEMON_VOICE_LOCALE_OPTIONS,
  PokemonVoiceLocale,
  normalizePokemonVoiceLocale,
  setPokemonVoiceLocale,
} from '../i18n/pokemonVoice';
import { playPokemonDefaultCry, playPokemonReminderSequence } from '../utils/pokemonAudio';
import { CherryIcon } from './CherryIcon';
import { BACKDROP_VARIANTS, SHEET_VARIANTS, SPRING_SNAPPY } from '../design/motion';

export type SettingsTab = 'ai' | 'clock' | 'companion' | 'sync';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSaveSettings: (newSettings: AppSettings) => void;
  isCloudConfigured?: boolean;
  onTriggerCloudSync?: () => Promise<void>;
  currentUser?: AuthUser | null;
  onOpenAuth?: () => void;
  onOpenApiKeyUsage?: () => void;
  initialTab?: SettingsTab;
  onOpenStarterPicker?: () => void;
  onOpenEvolutionModal?: (themeId: string) => void;
  onShowToast?: (msg: string) => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSaveSettings,
  isCloudConfigured = false,
  onTriggerCloudSync,
  currentUser,
  onOpenAuth,
  onOpenApiKeyUsage,
  initialTab,
  onOpenStarterPicker,
  onOpenEvolutionModal,
  onShowToast
}) => {
  const [activeTab, setActiveTab] = useState<SettingsTab>(initialTab || 'ai');

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);
  const [aiProvider, setAiProvider] = useState<AiProviderType>(settings.aiProvider || 'auto');
  const [geminiApiKey, setGeminiApiKey] = useState(settings.geminiApiKey || '');
  const [geminiModel, setGeminiModel] = useState<GeminiModelId>(
    settings.geminiModel === ('gemini-2.5-flash' as any)
      ? 'gemini-3.5-flash'
      : settings.geminiModel === ('gemini-2.5-flash-lite' as any) || !settings.geminiModel
        ? 'gemini-3.5-flash-lite'
        : settings.geminiModel
  );
  const [llmBaseUrl, setLlmBaseUrl] = useState(settings.llmBaseUrl || '');
  const [llmApiKey, setLlmApiKey] = useState(settings.llmApiKey || '');
  const [llmModel, setLlmModel] = useState(settings.llmModel || '');
  const [showGeminiKey, setShowGeminiKey] = useState(false);
  const [showLlmKey, setShowLlmKey] = useState(false);
  const [apiKey, setApiKey] = useState(settings.jevApiKey || '');
  const initialEndpoint = (!settings.jevEndpoint || settings.jevEndpoint.includes('ai-gateway.vercel.sh'))
    ? 'https://api.typesafe.ai/v1/systemone'
    : settings.jevEndpoint;
  const [endpoint, setEndpoint] = useState(initialEndpoint);
  const [cherryDuration, setCherryDuration] = useState<number>(settings.cherryDurationMinutes || 25);
  const [cherrySound, setCherrySound] = useState<boolean>(settings.cherrySoundEnabled ?? true);
  const [allowFallback, setAllowFallback] = useState<boolean>(settings.allowFallback ?? false);
  const [voiceLocale, setVoiceLocale] = useState<PokemonVoiceLocale>(
    normalizePokemonVoiceLocale(settings.pokemonVoiceLocale)
  );

  useEffect(() => {
    setVoiceLocale(normalizePokemonVoiceLocale(settings.pokemonVoiceLocale));
  }, [isOpen, settings.pokemonVoiceLocale]);
  const [showKey, setShowKey] = useState(false);
  const [testStatus, setTestStatus] = useState<'idle' | 'testing' | 'success' | 'failed'>('idle');
  const [testMessage, setTestMessage] = useState<string>('');
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);

  // 伴侣主题与风格筛选
  const [styleFilter, setStyleFilter] = useState<'all' | 'pokemon' | 'lottie'>('all');
  const [showCustomImport, setShowCustomImport] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customUrl, setCustomUrl] = useState('');
  const [customIcon, setCustomIcon] = useState('sparkles');
  const [customColor, setCustomColor] = useState('#64D2FF');
  const [customData, setCustomData] = useState<any>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);
  const [importError, setImportError] = useState<string | null>(null);

  const { activeSkinId, activeSkin, allSkins, setSkin, isActiveSkinUnlocked } = useActiveSkin();
  const { state: unlockState, isUnlocked, canUnlock, unlockPokemon } = usePokemonUnlock();
  usePokemonProgression();
  const [isPreviewingReminder, setIsPreviewingReminder] = useState(false);
  const stopReminderPreviewRef = useRef<(() => void) | null>(null);

  // 对外开放 API Key 管理
  interface OpenApiTokenItem {
    id: string;
    name: string;
    tokenPrefix: string;
    createdAt: number;
    lastUsedAt?: number;
  }
  const [openApiTokens, setOpenApiTokens] = useState<OpenApiTokenItem[]>([]);
  const [isLoadingTokens, setIsLoadingTokens] = useState(false);
  const [isCreatingToken, setIsCreatingToken] = useState(false);
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<string | null>(null);
  const [copiedTokenKey, setCopiedTokenKey] = useState<'key' | 'curl' | null>(null);

  const loadOpenApiTokens = useCallback(async () => {
    if (!isCloudConfigured || !currentUser) return;
    setIsLoadingTokens(true);
    try {
      const res = await fetch('/api/open/tokens', { headers: getAuthHeaders() });
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data.tokens)) {
          setOpenApiTokens(data.tokens);
        }
      }
    } catch {
    } finally {
      setIsLoadingTokens(false);
    }
  }, [isCloudConfigured, currentUser]);

  useEffect(() => {
    if (isOpen && activeTab === 'sync' && isCloudConfigured && currentUser) {
      loadOpenApiTokens();
    }
    if (!isOpen) {
      setNewlyCreatedToken(null);
    }
  }, [isOpen, activeTab, isCloudConfigured, currentUser, loadOpenApiTokens]);

  const handleCreateOpenApiToken = async () => {
    setIsCreatingToken(true);
    try {
      const res = await fetch('/api/open/tokens', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name: `Open API Key (${new Date().toLocaleDateString()})` }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.token) {
          setNewlyCreatedToken(data.token);
          loadOpenApiTokens();
          onShowToast?.('已生成新的对外 API Key，请妥善保存');
        }
      }
    } catch {
      onShowToast?.('生成 API Key 失败');
    } finally {
      setIsCreatingToken(false);
    }
  };

  const handleDeleteOpenApiToken = async (id: string) => {
    try {
      const res = await fetch(`/api/open/tokens?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: getAuthHeaders(),
      });
      if (res.ok) {
        setOpenApiTokens((prev) => prev.filter((t) => t.id !== id));
        onShowToast?.('已吊销该 API Key');
      }
    } catch {
      onShowToast?.('吊销失败');
    }
  };

  const stopReminderPreview = useCallback(() => {
    if (stopReminderPreviewRef.current) {
      stopReminderPreviewRef.current();
      stopReminderPreviewRef.current = null;
    }
    setIsPreviewingReminder(false);
  }, []);

  useEffect(() => {
    if (!isOpen) {
      stopReminderPreview();
    }
  }, [isOpen, stopReminderPreview]);

  useEffect(() => {
    return () => {
      stopReminderPreview();
    };
  }, [stopReminderPreview]);

  const handleToggleReminderPreview = useCallback(() => {
    if (isPreviewingReminder) {
      stopReminderPreview();
      return;
    }
    setIsPreviewingReminder(true);
    stopReminderPreviewRef.current = playPokemonReminderSequence({
      dexId: isActiveSkinUnlocked ? activeSkin.dexId : undefined,
      repeats: 3,
      gapMs: 420,
      onPlayChime: playCherryCompletionChime,
      onComplete: () => {
        stopReminderPreviewRef.current = null;
        setIsPreviewingReminder(false);
      },
    });
  }, [isPreviewingReminder, stopReminderPreview, isActiveSkinUnlocked, activeSkin.dexId]);

  if (!isOpen) return null;

  const hasConfiguredKey = Boolean(
    (apiKey && apiKey.trim().length > 0) || 
    (settings.jevApiKey && settings.jevApiKey.trim().length > 0)
  );

  const handleTestConnection = async () => {
    setTestStatus('testing');
    setTestMessage('');
    const t0 = performance.now();

    try {
      const res = await fetch('/api/jev/evaluate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          text: '今天下午三点进行紧急线上故障排查评审 #运维',
          provider: aiProvider,
          geminiApiKey: geminiApiKey.trim() || undefined,
          geminiModel,
          llmBaseUrl: llmBaseUrl.trim() || undefined,
          llmApiKey: llmApiKey.trim() || undefined,
          llmModel: llmModel.trim() || undefined,
          apiKey: apiKey.trim() || undefined,
          endpoint: endpoint.trim(),
          clientNowIso: new Date().toISOString(),
          isTest: true
        })
      });

      const elapsed = Math.round(performance.now() - t0);
      const data = await res.json();

      if (!res.ok) {
        setTestStatus('failed');
        setTestMessage(data.error || `网关返回状态码: ${res.status}`);
        return;
      }

      const providerLabel = 'AI 智能分类引擎';
      setTestStatus('success');
      setTestMessage(`通信正常！${providerLabel} 响应成功 (${data.durationMs ?? elapsed}ms): [${data.category}] ${data.cleanTitle || ''} · 标签: ${(data.tags || []).join('/')}`);
    } catch (e: any) {
      setTestStatus('failed');
      setTestMessage(`网络连接异常: ${e.message || '无法连接到服务'}`);
    }
  };

  const handleManualSync = async () => {
    if (!onTriggerCloudSync) return;
    setIsSyncing(true);
    setSyncMessage(null);
    try {
      await onTriggerCloudSync();
      setSyncMessage('云端数据同步完成');
      setTimeout(() => setSyncMessage(null), 3000);
    } catch (e) {
      setSyncMessage('同步失败，已保留本地缓存');
    } finally {
      setIsSyncing(false);
    }
  };

  const handleSave = () => {
    onSaveSettings({
      ...settings,
      aiProvider,
      geminiApiKey: geminiApiKey.trim(),
      geminiModel,
      llmBaseUrl: llmBaseUrl.trim(),
      llmApiKey: llmApiKey.trim(),
      llmModel: llmModel.trim(),
      jevApiKey: apiKey.trim(),
      jevEndpoint: endpoint.trim(),
      cherryDurationMinutes: cherryDuration,
      cherrySoundEnabled: cherrySound,
      allowFallback,
      pokemonVoiceLocale: voiceLocale
    });
    onClose();
  };

  const handleChangeVoiceLocale = (nextLocale: PokemonVoiceLocale) => {
    setVoiceLocale(nextLocale);
    setPokemonVoiceLocale(nextLocale);
    onSaveSettings({
      ...settings,
      pokemonVoiceLocale: nextLocale,
    });
  };

  return (
    <AnimatePresence>
      <motion.div
        variants={BACKDROP_VARIANTS}
        initial="hidden"
        animate="visible"
        exit="exit"
        onClick={onClose}
        className="fixed inset-0 z-[150] flex items-center justify-center p-3 sm:p-4 bg-black/45 backdrop-blur-md"
      >
        <motion.div
          variants={SHEET_VARIANTS}
          initial="hidden"
          animate="visible"
          exit="exit"
          onClick={(e) => e.stopPropagation()}
          className="ios-glass w-full max-w-lg rounded-[22px] border-[0.5px] border-[var(--border-medium)] shadow-[var(--shadow-sheet)] flex flex-col max-h-[88vh] overflow-hidden text-[var(--text-main)]"
        >
          {/* Header */}
          <div className="h-[52px] px-5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5">
              <span className="w-7 h-7 rounded-lg bg-[var(--chip-bg)] text-[var(--text-main)] border-[0.5px] border-[var(--border-hairline)] flex items-center justify-center">
                <Cpu className="w-4 h-4 text-[var(--accent-emerald)]" strokeWidth={1.65} />
              </span>
              <h3 className="text-[16px] leading-[22px] font-semibold tracking-[-0.015em] text-[var(--text-main)]">
                偏好设置 & 服务配置
              </h3>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-7 h-7 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] hover:text-[var(--text-main)] flex items-center justify-center transition-colors cursor-pointer"
              title="关闭"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.65} />
            </button>
          </div>

          {/* Tab Segmented Control */}
          <div className="px-4 py-2.5 border-b-[0.5px] border-[var(--border-hairline)] shrink-0">
            <div className="p-[3px] rounded-[12px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] flex items-center relative">
              {(
                [
                  { id: 'ai', label: 'AI 引擎', icon: Cpu, accent: 'var(--accent-emerald)' },
                  { id: 'clock', label: '番茄时钟', icon: Clock, accent: 'var(--accent-cherry)' },
                  { id: 'companion', label: '伴侣皮肤', icon: Cat, accent: 'var(--accent-amber)' },
                  { id: 'sync', label: '云端同步', icon: Database, accent: 'var(--accent-sky)' },
                ] as const
              ).map((tab) => {
                const isActive = activeTab === tab.id;
                const Icon = tab.icon;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-[9px] text-[12px] leading-[16px] tracking-[-0.01em] transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[var(--text-main)] font-semibold'
                        : 'text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="settings-segment-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]"
                      />
                    )}
                    <Icon
                      className="w-3.5 h-3.5 relative z-10"
                      strokeWidth={1.65}
                      style={{ color: isActive ? tab.accent : 'currentColor' }}
                    />
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs">
          {/* TAB 1: 智能引擎与服务密钥 */}
          {activeTab === 'ai' && (
            <div className="space-y-3.5">
              {/* Info Card & Engine Selector */}
              <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-[var(--text-main)] flex items-center gap-1.5">
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>结构化智能解析引擎</span>
                  </span>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 font-mono">
                    Structured JSON + 确定性排期
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                  单次请求同时完成标题清洗、中文时间意图、执行分类与 2 个细粒度标签提取，并结合日程空闲窗口无冲突自动排期。
                </p>
                <div className="grid grid-cols-3 gap-1.5 pt-1">
                  {(
                    [
                      { id: 'auto', label: '自动优先' },
                      { id: 'gemini', label: '内置 AI 核心' },
                      { id: 'openai-compatible', label: '自定义 API' }
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setAiProvider(opt.id)}
                      className={`py-1.5 px-2 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                        aiProvider === opt.id
                          ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/40'
                          : 'bg-[var(--bg-input)] text-[var(--text-sub)] border-[var(--border-hairline)] hover:text-[var(--text-main)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Built-in AI Core Config */}
              {(aiProvider === 'auto' || aiProvider === 'gemini') && (
                <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[var(--text-main)] font-medium flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-sky-400" />
                      <span>内置 AI 分类配置</span>
                    </span>
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'gemini-3.5-flash-lite', label: '极速模式' },
                          { id: 'gemini-3.5-flash', label: '标准模式' }
                        ] as const
                      ).map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setGeminiModel(m.id)}
                          className={`px-2 py-0.5 rounded text-[10px] font-mono border cursor-pointer transition-colors ${
                            geminiModel === m.id
                              ? 'bg-sky-500/15 text-sky-400 border-sky-500/40'
                              : 'bg-[var(--bg-input)] text-[var(--text-faint)] border-[var(--border-hairline)]'
                          }`}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="relative">
                    <input
                      type={showGeminiKey ? 'text' : 'password'}
                      value={geminiApiKey}
                      onChange={(e) => setGeminiApiKey(e.target.value)}
                      placeholder="留空则使用服务端默认 AI 密钥"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-xl pl-3 pr-9 py-2 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-sky-500/50 font-mono text-xs transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowGeminiKey(!showGeminiKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)] hover:text-[var(--text-main)]"
                    >
                      {showGeminiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>
              )}

              {/* OpenAI-Compatible Small Model Reserved Config */}
              {(aiProvider === 'auto' || aiProvider === 'openai-compatible') && (
                <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-1.5">
                    <span className="text-[var(--text-main)] font-medium flex items-center gap-1.5">
                      <Cpu className="w-3.5 h-3.5 text-amber-400" />
                      <span>OpenAI 兼容小模型（预留接入）</span>
                    </span>
                    <div className="flex flex-wrap items-center justify-end gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setAiProvider('openai-compatible');
                          setLlmBaseUrl('https://dashscope.aliyuncs.com/compatible-mode/v1');
                          setLlmModel('qwen-flash');
                        }}
                        className="px-1.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] text-amber-400 hover:bg-amber-500/25 font-medium cursor-pointer"
                      >
                        Qwen-Flash
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiProvider('openai-compatible');
                          setLlmBaseUrl('https://open.bigmodel.cn/api/paas/v4');
                          setLlmModel('glm-4-flash');
                        }}
                        className="px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-[10px] text-emerald-400 hover:bg-emerald-500/25 font-medium cursor-pointer"
                      >
                        GLM-4-Flash
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiProvider('openai-compatible');
                          setLlmBaseUrl('https://ark.cn-beijing.volces.com/api/v3');
                          if (!llmModel || ['qwen-turbo', 'qwen-flash', 'glm-4-flash', 'deepseek-chat', 'llama-3.1-8b-instant'].includes(llmModel)) {
                            setLlmModel('doubao-seed-1-6-flash');
                          }
                        }}
                        className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-sub)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        火山方舟
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiProvider('openai-compatible');
                          setLlmBaseUrl('https://api.groq.com/openai/v1');
                          setLlmModel('llama-3.1-8b-instant');
                        }}
                        className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-sub)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        Groq
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setAiProvider('openai-compatible');
                          setLlmBaseUrl('https://api.deepseek.com/v1');
                          setLlmModel('deepseek-chat');
                        }}
                        className="px-1.5 py-0.5 rounded bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[10px] text-[var(--text-sub)] hover:text-[var(--text-main)] cursor-pointer"
                      >
                        DeepSeek
                      </button>
                    </div>
                  </div>
                  <input
                    type="text"
                    value={llmBaseUrl}
                    onChange={(e) => setLlmBaseUrl(e.target.value)}
                    placeholder="Base URL（如 https://dashscope.aliyuncs.com/compatible-mode/v1）"
                    className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-xl px-3 py-1.5 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-amber-500/50 font-mono text-[11px]"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={llmModel}
                      onChange={(e) => setLlmModel(e.target.value)}
                      placeholder="模型名或接入点 ID（推荐极速: qwen-flash / glm-4-flash / doubao-seed-1-6-flash）"
                      className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-xl px-3 py-1.5 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-amber-500/50 font-mono text-[11px]"
                    />
                    <div className="relative">
                      <input
                        type={showLlmKey ? 'text' : 'password'}
                        value={llmApiKey}
                        onChange={(e) => setLlmApiKey(e.target.value)}
                        placeholder="API Key（仅存本地）"
                        className="w-full bg-[var(--bg-input)] border border-[var(--border-medium)] rounded-xl pl-3 pr-8 py-1.5 text-[var(--text-main)] placeholder:text-[var(--text-faint)] outline-none focus:border-amber-500/50 font-mono text-[11px]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowLlmKey(!showLlmKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--text-faint)] hover:text-[var(--text-main)]"
                      >
                        {showLlmKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* API Key Usage & Audit Entry Button */}
              {hasConfiguredKey ? (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/25 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <div className="w-7 h-7 rounded-lg bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                      <Activity className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <div className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                        <span>调用量与报文审计</span>
                        <span className="text-[9px] px-1.5 py-0.2 rounded bg-emerald-500/20 text-emerald-400 font-mono">已配置</span>
                      </div>
                      <p className="text-[10px] text-[var(--text-sub)]">
                        实时查阅总调用量、今日调用、平均耗时与全量报文流水
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onOpenApiKeyUsage?.();
                    }}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-medium flex items-center gap-1 transition-all shadow-xs shrink-0 cursor-pointer"
                  >
                    <span>查看用量</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
              ) : null}

              {/* Fallback Toggle */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)]">
                <div className="space-y-0.5 pr-3">
                  <div className="text-xs font-medium text-[var(--text-main)] flex items-center gap-1.5">
                    <span>允许本地算法降级</span>
                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-mono ${allowFallback ? 'bg-emerald-500/10 text-emerald-400' : 'bg-amber-500/10 text-amber-400'}`}>
                      {allowFallback ? '已开启' : '已关闭 (严格 AI 驱动)'}
                    </span>
                  </div>
                  <div className="text-[10px] text-[var(--text-faint)] leading-normal">
                    默认关闭以确保所有分类、标签与时间推导 100% 由远端 AI 智能引擎输出；仅在网络完全不可用时由本地规则兜底。
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer shrink-0">
                  <input
                    type="checkbox"
                    checked={allowFallback}
                    onChange={(e) => setAllowFallback(e.target.checked)}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-[var(--bg-main)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500 border border-[var(--border-subtle)]"></div>
                </label>
              </div>

              {/* Test Connection Button */}
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleTestConnection}
                  disabled={testStatus === 'testing'}
                  className="w-full py-2 px-3 rounded-xl border border-[var(--border-subtle)] hover:border-[var(--border-medium)] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] transition-colors flex items-center justify-center gap-1.5 font-medium cursor-pointer"
                >
                  {testStatus === 'testing' ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-[var(--text-sub)]" />
                      <span>正在测试连接...</span>
                    </>
                  ) : (
                    <>
                      <Key className="w-3.5 h-3.5 text-emerald-400" />
                      <span>测试智能引擎连通性</span>
                    </>
                  )}
                </button>

                {testStatus === 'success' && (
                  <div className="mt-2 p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-[11px] flex items-start gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0 mt-0.5 text-emerald-500" />
                    <span>{testMessage}</span>
                  </div>
                )}

                {testStatus === 'failed' && (
                  <div className="mt-2 p-2.5 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-[11px] flex items-start gap-1.5">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5 text-rose-500" />
                    <span>{testMessage}</span>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: 专注时钟 */}
          {activeTab === 'clock' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-1.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)]">
                    <CherryIcon size={15} />
                    <span>樱桃时钟专注偏好</span>
                  </div>
                  <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/10 border border-rose-500/20 text-rose-400 font-medium">
                    沉浸专注
                  </span>
                </div>
                <p className="text-[11px] text-[var(--text-faint)] leading-relaxed">
                  为每个待办开启专属樱桃番茄钟，专注完成后将自动沉淀为该任务专属的樱桃记录。
                </p>
              </div>

              <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-3">
                {/* Duration Setting */}
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-xs text-[var(--text-main)] font-medium flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-rose-400" /> 单次专注时长
                    </span>
                    <span className="text-xs tabular-nums font-bold text-[var(--accent-cherry)]">
                      {cherryDuration} 分钟
                    </span>
                  </div>

                  {/* Preset Buttons */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[15, 20, 25, 30, 45, 60].map((mins) => (
                      <button
                        key={mins}
                        type="button"
                        onClick={() => setCherryDuration(mins)}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                          cherryDuration === mins
                            ? 'bg-rose-500 text-white shadow-sm'
                            : 'bg-[var(--bg-main)] text-[var(--text-sub)] hover:text-[var(--text-main)] border border-[var(--border-subtle)]'
                        }`}
                      >
                        {mins}m
                      </button>
                    ))}
                    <div className="flex items-center gap-1 ml-auto">
                      <input
                        type="number"
                        min={1}
                        max={180}
                        value={cherryDuration}
                        onChange={(e) => setCherryDuration(Math.max(1, Math.min(180, parseInt(e.target.value) || 25)))}
                        className="w-14 px-1.5 py-0.5 text-xs text-center rounded-lg bg-[var(--bg-main)] border border-[var(--border-subtle)] text-[var(--text-main)] font-mono outline-none"
                      />
                      <span className="text-[11px] text-[var(--text-faint)]">分钟</span>
                    </div>
                  </div>
                </div>

                {/* Sound Setting */}
                <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-[var(--border-subtle)]/60">
                  <div className="flex items-center gap-2 min-w-0 flex-1">
                    <Volume2 className="w-3.5 h-3.5 text-[var(--text-sub)] shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-medium text-[var(--text-main)]">到期提示铃音</div>
                      <div className="text-[10px] text-[var(--text-faint)] leading-snug">
                        倒计时结束时连续播放 3 轮伴侣语音提醒
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={handleToggleReminderPreview}
                      className={`px-2 py-0.5 text-[10px] rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isPreviewingReminder
                          ? 'text-amber-300 bg-amber-500/20 hover:bg-amber-500/30 animate-pulse'
                          : 'text-rose-400 hover:text-rose-300 bg-rose-500/10 hover:bg-rose-500/20'
                      }`}
                    >
                      {isPreviewingReminder ? '停止试听' : '试听铃音'}
                    </button>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={cherrySound}
                        onChange={(e) => setCherrySound(e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-[var(--border-subtle)] peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-rose-500"></div>
                    </label>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: 浮窗伴侣形象 */}
          {activeTab === 'companion' && (
            <div className="space-y-3.5">
              {/* 头部说明卡片 */}
              <div className="p-3.5 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-main)]">
                    <Cat className="w-4 h-4 text-orange-400" />
                    <span>浮窗伴侣图鉴与解锁库</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowCustomImport(prev => !prev)}
                    className="text-[11px] px-2.5 py-1 rounded-lg bg-orange-500/10 hover:bg-orange-500/20 border border-orange-500/30 text-orange-400 font-medium flex items-center gap-1 transition-all cursor-pointer active:scale-95"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{showCustomImport ? '收起导入面板' : '导入自定义 Lottie'}</span>
                  </button>
                </div>

                {/* 初始伙伴温柔陪伴邀请横幅 */}
                {unlockState.initialFreeChance > 0 && (
                  <div className="p-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <svg viewBox="0 0 20 20" className="w-4 h-4 shrink-0 rounded-full overflow-hidden border border-slate-900/20">
                        <path d="M 0 10 A 10 10 0 0 1 20 10 Z" fill="#EF4444" />
                        <path d="M 0 10 A 10 10 0 0 0 20 10 Z" fill="#F8FAFC" />
                        <rect x="0" y="9" width="20" height="2" fill="#1E293B" />
                        <circle cx="10" cy="10" r="3.2" fill="#1E293B" />
                        <circle cx="10" cy="10" r="1.9" fill="#F8FAFC" />
                      </svg>
                      <span className="text-[11px] font-medium text-[var(--text-main)]">
                        选一只初始宝可梦伙伴，陪你开启温柔专注时光
                      </span>
                    </div>
                    {onOpenStarterPicker && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenStarterPicker();
                        }}
                        className="px-2.5 py-1 rounded-lg text-[11px] font-semibold text-white bg-emerald-500 hover:bg-emerald-600 transition-all active:scale-95 cursor-pointer shrink-0"
                      >
                        挑选伙伴
                      </button>
                    )}
                  </div>
                )}

                {/* 宝可梦伴侣语音语言 (i18n) */}
                <div className="p-2.5 rounded-xl bg-[var(--bg-card)]/80 border border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-1.5 text-[11px] font-medium text-[var(--text-main)]">
                      <Volume2 className="w-3.5 h-3.5 text-orange-400" />
                      <span>语音配音 (i18n)</span>
                    </div>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {POKEMON_VOICE_LOCALE_OPTIONS.map((opt) => {
                        const active = voiceLocale === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            disabled={!opt.available}
                            onClick={() => opt.available && handleChangeVoiceLocale(opt.id)}
                            title={opt.description}
                            className={`px-2 py-0.5 rounded-md text-[10.5px] font-medium border transition-all ${
                              !opt.available
                                ? 'bg-[var(--chip-bg)]/50 text-[var(--text-faint)] border-[var(--border-hairline)] opacity-60 cursor-not-allowed'
                                : active
                                  ? 'bg-orange-500/15 text-orange-400 border-orange-500/40 shadow-sm cursor-pointer'
                                  : 'bg-[var(--chip-bg)] text-[var(--text-sub)] border-[var(--border-hairline)] hover:border-[var(--border-medium)] cursor-pointer'
                            }`}
                          >
                            {opt.shortLabel}
                          </button>
                        );
                      })}
                      <button
                        type="button"
                        onClick={() => {
                          const currentSkin = allSkins.find((s) => s.id === activeSkinId);
                          playPokemonDefaultCry(currentSkin?.dexId ?? 25);
                        }}
                        className="px-2 py-0.5 rounded-md text-[10.5px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                      >
                        试听
                      </button>
                    </div>
                  </div>
                  <div className="text-[10px] text-[var(--text-faint)] leading-relaxed">
                    {POKEMON_VOICE_LOCALE_OPTIONS.find((o) => o.id === voiceLocale)?.description}
                  </div>
                </div>

                {/* 本轮任务与专注进度统计 */}
                <div className="p-2.5 rounded-xl bg-[var(--bg-card)]/80 border border-[var(--border-hairline)] space-y-2">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-3 text-[11px] tabular-nums">
                      <span className="text-[var(--text-sub)]">
                        本轮完成任务：<strong className="text-[var(--accent-emerald)] font-semibold">{unlockState.currentTasks}</strong>
                      </span>
                      <span className="text-[var(--text-sub)]">
                        本轮完成专注：<strong className="text-[var(--accent-cherry)] font-semibold">{unlockState.currentFocus}</strong>
                      </span>
                    </div>
                    <span className="text-[10px] text-[var(--text-faint)] tabular-nums">
                      累计 {unlockState.totalTasks} 任务 · {unlockState.totalFocus} 专注
                    </span>
                  </div>

                  {/* 仅开发环境可见的快捷测试控制条 */}
                  {import.meta.env.DEV && (
                    <div className="pt-2 border-t border-[var(--border-hairline)] flex items-center justify-between gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono text-[var(--text-faint)]">DEV 测试工具</span>
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => {
                            const playableIds = allSkins
                              .filter((s) => s.styleTag === 'pokemon' && !s.comingSoon)
                              .map((s) => s.id);
                            pokemonUnlockService.unlockIdsForTest(playableIds);
                            if (!isActiveSkinUnlocked && playableIds.length > 0) {
                              setSkin(playableIds[0]);
                            }
                            onShowToast?.(`已开放全部 ${playableIds.length} 只可玩宝可梦（测试模式）`);
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-emerald-500/15 hover:bg-emerald-500/25 text-[var(--accent-emerald)] border border-emerald-500/30 transition-colors cursor-pointer"
                        >
                          一键开放全部
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pokemonUnlockService.grantProgressForTest(10, 5);
                            onShowToast?.('已模拟增加 +10 任务、+5 专注');
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-sky-500/15 hover:bg-sky-500/25 text-[var(--accent-sky)] border border-sky-500/30 transition-colors cursor-pointer"
                        >
                          +10任务 +5专注
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pokemonUnlockService.resetForTest();
                            onShowToast?.('已重置为首次进入状态（悬浮球恢复精灵球）');
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                        >
                          重置解锁
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = pokemonProgressionService.grantXpForTest(activeSkinId, 200);
                            if (res) {
                              onShowToast?.(`${res.stage.name} +200 XP (Lv.${res.newLevel})`);
                            }
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-amber-500/15 hover:bg-amber-500/25 text-amber-400 border border-amber-500/30 transition-colors cursor-pointer"
                        >
                          +200 XP
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const res = pokemonProgressionService.addLevelsForTest(activeSkinId, 5);
                            if (res) {
                              onShowToast?.(`${res.stage.name} +5 级 (Lv.${res.newLevel})`);
                            }
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-violet-500/15 hover:bg-violet-500/25 text-violet-400 border border-violet-500/30 transition-colors cursor-pointer"
                        >
                          +5 级
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            pokemonProgressionService.resetForTest();
                            onShowToast?.('已重置全部宝可梦等级与进化阶段');
                          }}
                          className="px-2 py-0.5 rounded-md text-[10px] font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                        >
                          重置等级
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* 自定义 Lottie 导入与挑选推荐面板 */}
              <AnimatePresence>
                {showCustomImport && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-3.5 rounded-xl bg-[var(--bg-main)] border border-orange-500/30 space-y-3 overflow-hidden shadow-sm"
                  >
                    <div className="flex items-center justify-between pb-1 border-b border-[var(--border-subtle)]">
                      <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5">
                        <Upload className="w-3.5 h-3.5 text-orange-400" />
                        <span>导入专属 Lottie 动效伴侣</span>
                      </span>
                      <a
                        href="https://lottiefiles.com/search?q=corgi&category=animations"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[10px] text-blue-400 hover:text-blue-300 flex items-center gap-1"
                      >
                        <Compass className="w-3 h-3" />
                        <span>去 LottieFiles 挑选素材</span>
                        <ExternalLink className="w-2.5 h-2.5" />
                      </a>
                    </div>

                    {/* 挑选风格标签建议提示 */}
                    <div className="p-2.5 rounded-lg bg-[var(--chip-bg)]/70 border border-[var(--border-subtle)] text-[10.5px] text-[var(--text-sub)] space-y-1 leading-relaxed">
                      <div className="font-medium text-[var(--text-main)] flex items-center gap-1">
                        <Sparkles className="w-3 h-3 text-amber-400" />
                        <span>风格挑选建议：</span>
                      </div>
                      <div>
                        • 搜索关键词推荐：<code className="px-1 py-0.2 rounded bg-black/10 dark:bg-white/10 font-mono text-orange-400">corgi</code> (柯基)、<code className="px-1 py-0.2 rounded bg-black/10 dark:bg-white/10 font-mono text-orange-400">cat walk</code> (漫步猫)、<code className="px-1 py-0.2 rounded bg-black/10 dark:bg-white/10 font-mono text-orange-400">pixel pet</code> (像素萌宠)、<code className="px-1 py-0.2 rounded bg-black/10 dark:bg-white/10 font-mono text-orange-400">cute hamster</code> (小仓鼠)。
                      </div>
                      <div>• 挑选到心仪动画后，可直接复制其 <span className="font-mono text-[var(--text-main)]">.json 链接</span>，或下载 .json 文件在下方上传。</div>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center gap-2">
                        <div className="w-12">
                          <label className="text-[10px] text-[var(--text-faint)] block mb-1">图标</label>
                          <input
                            type="text"
                            maxLength={2}
                            value={customIcon}
                            onChange={(e) => setCustomIcon(e.target.value)}
                            className="w-full text-center px-1 py-1 rounded-lg bg-[var(--chip-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)]"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="text-[10px] text-[var(--text-faint)] block mb-1">伴侣名称</label>
                          <input
                            type="text"
                            placeholder="例如：可乐柯基、呆萌小水豚"
                            value={customName}
                            onChange={(e) => setCustomName(e.target.value)}
                            className="w-full px-2.5 py-1 rounded-lg bg-[var(--chip-bg)] border border-[var(--border-subtle)] text-xs text-[var(--text-main)]"
                          />
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] text-[var(--text-faint)] block mb-1">方式 A：在线 JSON 动效地址 (URL)</label>
                        <input
                          type="url"
                          placeholder="https://.../animation.json"
                          value={customUrl}
                          onChange={(e) => {
                            setCustomUrl(e.target.value);
                            setCustomData(null);
                          }}
                          className="w-full px-2.5 py-1 rounded-lg bg-[var(--chip-bg)] border border-[var(--border-subtle)] text-xs font-mono text-[var(--text-main)]"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] text-[var(--text-faint)] block mb-1">方式 B：或者上传本地 .json 动效文件</label>
                        <input
                          type="file"
                          accept=".json"
                          onChange={(e) => {
                            const file = e.target.files?.[0];
                            if (!file) return;
                            setImportError(null);
                            const reader = new FileReader();
                            reader.onload = (event) => {
                              try {
                                const parsed = JSON.parse(event.target?.result as string);
                                if (!parsed.layers || !parsed.v) {
                                  throw new Error('未检测到标准 Bodymovin/Lottie 动画图层');
                                }
                                setCustomData(parsed);
                                setCustomUrl('');
                                if (!customName) {
                                  setCustomName(file.name.replace(/\.[^/.]+$/, ''));
                                }
                                setImportStatus(`已解析 ${file.name} (${parsed.layers.length} 个图层)`);
                              } catch (err: any) {
                                setImportError(err.message || '无效的 JSON 文件');
                              }
                            };
                            reader.readAsText(file);
                          }}
                          className="text-xs file:mr-2 file:py-1 file:px-2.5 file:rounded-md file:border-0 file:text-[11px] file:bg-[var(--chip-bg)] file:text-[var(--text-main)] hover:file:bg-[var(--chip-hover)] cursor-pointer text-[var(--text-sub)]"
                        />
                      </div>
                    </div>

                    {importError && (
                      <div className="text-[10.5px] text-rose-400 bg-rose-500/10 px-2.5 py-1 rounded-md">
                        {importError}
                      </div>
                    )}
                    {importStatus && (
                      <div className="text-[10.5px] text-emerald-400 bg-emerald-500/10 px-2.5 py-1 rounded-md">
                        {importStatus}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setShowCustomImport(false)}
                        className="px-3 py-1 rounded-lg text-xs text-[var(--text-sub)] hover:text-[var(--text-main)] bg-[var(--chip-bg)]"
                      >
                        取消
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          if (!customName.trim()) {
                            setImportError('请输入伴侣名称');
                            return;
                          }
                          if (!customUrl.trim() && !customData) {
                            setImportError('请输入有效的 Lottie JSON 链接或选择本地文件');
                            return;
                          }
                          try {
                            const id = `custom-${Date.now()}`;
                            const newTheme = companionRegistry.createAndRegisterCustomLottie({
                              id,
                              name: customName.trim(),
                              url: customUrl.trim() || undefined,
                              data: customData || undefined,
                              icon: customIcon.trim() || 'sparkles',
                              accentColor: customColor,
                              author: '用户自定义'
                            }, true);
                            setSkin(newTheme.id);
                            setShowCustomImport(false);
                            setCustomName('');
                            setCustomUrl('');
                            setCustomData(null);
                            setImportStatus(null);
                            setImportError(null);
                          } catch (err: any) {
                            setImportError(err.message || '导入失败');
                          }
                        }}
                        className="px-3.5 py-1 rounded-lg text-xs font-medium text-white bg-orange-500 hover:bg-orange-600 shadow-sm transition-all"
                      >
                        保存并设为当前伴侣
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* 风格筛选栏 */}
              <div className="flex items-center gap-1.5 p-1 bg-[var(--chip-bg)]/40 rounded-xl border-[0.5px] border-[var(--border-hairline)] overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setStyleFilter('all')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer tabular-nums ${
                    styleFilter === 'all'
                      ? 'bg-[var(--bg-card)] text-[var(--text-main)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]'
                      : 'text-[var(--text-sub)] hover:text-[var(--text-main)]'
                  }`}
                >
                  全部 ({allSkins.length})
                </button>
                <button
                  type="button"
                  onClick={() => setStyleFilter('pokemon')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 tabular-nums ${
                    styleFilter === 'pokemon'
                      ? 'bg-[var(--bg-card)] text-[var(--accent-amber)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--accent-amber)]/30'
                      : 'text-[var(--text-sub)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <span>2D 宝可梦</span>
                  <span className="text-[10px] opacity-75">
                    ({allSkins.filter(s => s.styleTag === 'pokemon').length})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setStyleFilter('lottie')}
                  className={`px-3 py-1 rounded-lg text-xs font-medium transition-all whitespace-nowrap cursor-pointer flex items-center gap-1 tabular-nums ${
                    styleFilter === 'lottie'
                      ? 'bg-[var(--bg-card)] text-[var(--accent-sky)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--accent-sky)]/30'
                      : 'text-[var(--text-sub)] hover:text-[var(--text-main)]'
                  }`}
                >
                  <Sparkles className="w-3 h-3" strokeWidth={1.65} />
                  <span>Lottie</span>
                  <span className="text-[10px] opacity-75">
                    ({allSkins.filter(s => s.styleTag === 'lottie').length})
                  </span>
                </button>
              </div>

              {/* 伴侣主题卡片列表 */}
              <div className="grid grid-cols-1 gap-2.5">
                {allSkins
                  .filter(theme => styleFilter === 'all' || theme.styleTag === styleFilter)
                  .map((theme) => {
                    const isPokemon = theme.styleTag === 'pokemon';
                    const isComingSoon = Boolean(theme.comingSoon);
                    const unlocked = isUnlocked(theme);
                    const isSelected = isActiveSkinUnlocked && activeSkinId === theme.id && unlocked;
                    const accentColor = theme.accentColor || 'var(--accent-cherry)';
                    const isCustom = theme.id.startsWith('custom-');
                    const IconPreview = theme.IconPreview;
                    const tierSpec = isPokemon ? RARITY_TIER_MAP[theme.rarityTier || 'common'] : null;
                    const unlockCheck = isPokemon && !unlocked && !isComingSoon ? canUnlock(theme) : null;
                    const progressState = isPokemon && unlocked && !isComingSoon
                      ? pokemonProgressionService.getResolvedState(theme.id)
                      : null;
                    const evoLine = isPokemon && unlocked && !isComingSoon
                      ? getEvolutionLine(theme.id)
                      : undefined;
                    const displayName = progressState?.stage.name ?? theme.name;
                    const displayBadge = progressState?.stage.badge ?? theme.badge;
                    const displayTagline = progressState?.stage.tagline ?? theme.tagline;
                    const displayAccentColor = progressState?.stage.accentColor ?? accentColor;

                    const handleCardAction = () => {
                      if (isComingSoon) {
                        onShowToast?.(`「${theme.name}」即将到来，敬请期待`);
                        return;
                      }
                      if (!unlocked) {
                        if (unlockCheck?.allowed) {
                          const res = unlockPokemon(theme);
                          if (res.ok) {
                            setSkin(theme.id);
                            playCherryCompletionChime();
                            onShowToast?.(
                              res.usedInitialGift
                                ? `已邀请初始宝可梦「${theme.name}」陪你同行！`
                                : `已解锁「${theme.name}」并设为当前伴侣（本轮解锁计数已清零）`
                            );
                          }
                        } else if (unlockCheck?.reason) {
                          onShowToast?.(unlockCheck.reason);
                        }
                        return;
                      }
                      setSkin(theme.id);
                    };

                    return (
                      <div
                        key={theme.id}
                        role="button"
                        tabIndex={0}
                        onClick={handleCardAction}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            handleCardAction();
                          }
                        }}
                        className={`p-3 rounded-[14px] border-[0.5px] transition-all flex items-start gap-3 relative overflow-hidden select-none ${
                          isComingSoon
                            ? 'bg-[var(--bg-card)]/40 border-[var(--border-hairline)] opacity-75 cursor-not-allowed'
                            : isSelected
                            ? 'bg-[var(--bg-card)] shadow-[var(--shadow-card)] cursor-pointer'
                            : 'bg-[var(--bg-card)]/60 border-[var(--border-hairline)] hover:border-[var(--border-hover)] opacity-90 hover:opacity-100 cursor-pointer'
                        }`}
                        style={{
                          borderColor: isSelected ? displayAccentColor : undefined,
                          boxShadow: isSelected ? `0 0 16px ${displayAccentColor}20` : undefined
                        }}
                      >
                        <div 
                          className={`w-11 h-11 rounded-xl bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] shrink-0 flex items-center justify-center select-none text-[var(--text-main)] relative ${
                            !unlocked && !isComingSoon && !unlockCheck?.allowed ? 'grayscale-[45%] opacity-80' : ''
                          }`}
                          style={{
                            boxShadow: isSelected ? `0 2px 8px ${accentColor}20` : undefined
                          }}
                        >
                          {IconPreview ? (
                            <IconPreview size={36} className="w-9 h-9" />
                          ) : theme.icon === 'sparkles' ? (
                            <Sparkles className="w-5 h-5" strokeWidth={1.65} style={{ color: accentColor }} />
                          ) : (
                            <Cat className="w-5 h-5" strokeWidth={1.65} style={{ color: accentColor }} />
                          )}
                          {isPokemon && !unlocked && !isComingSoon && (
                            <span className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[var(--bg-main)] border border-[var(--border-hairline)] flex items-center justify-center">
                              <Lock className="w-2.5 h-2.5 text-[var(--text-sub)]" />
                            </span>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[var(--text-main)] flex items-center gap-1.5 flex-wrap">
                              <span>{displayName}</span>
                              {progressState && (
                                <span
                                  className="text-[9.5px] px-1.5 py-0.2 rounded font-mono font-semibold"
                                  style={{
                                    backgroundColor: `${displayAccentColor}20`,
                                    color: displayAccentColor,
                                  }}
                                >
                                  Lv.{progressState.record.level}
                                </span>
                              )}
                              {displayBadge && (
                                <span 
                                  className="text-[9px] px-1.5 py-0.2 rounded font-mono font-normal"
                                  style={{
                                    backgroundColor: `${displayAccentColor}18`,
                                    color: displayAccentColor,
                                    border: `1px solid ${displayAccentColor}35`
                                  }}
                                >
                                  {displayBadge}
                                </span>
                              )}
                              {isComingSoon && (
                                <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-amber-500/15 text-amber-400 border border-amber-500/35 font-medium">
                                  即将到来
                                </span>
                              )}
                              {isSelected && (
                                <CheckCircle2 
                                  className="w-3.5 h-3.5" 
                                  style={{ color: accentColor }} 
                                />
                              )}
                            </span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isPokemon && !unlocked && !isComingSoon && unlockCheck?.allowed ? (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleCardAction();
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-[10.5px] font-semibold text-white shadow-sm transition-all active:scale-95 cursor-pointer"
                                  style={{ backgroundColor: tierSpec?.accentColor || '#10B981' }}
                                >
                                  {unlockCheck.usesInitialGift ? '选择陪伴' : '立即解锁'}
                                </button>
                              ) : (
                                <span className="text-[10px] text-[var(--text-faint)] font-mono">
                                  {theme.author || 'CherryTodo'}
                                </span>
                              )}
                              {isCustom && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    companionRegistry.removeCustomTheme(theme.id);
                                  }}
                                  className="p-1 text-[var(--text-faint)] hover:text-rose-400 rounded transition-colors"
                                  title="删除自定义主题"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          </div>
                          {displayTagline && (
                            <div className="text-[11px] font-medium mt-0.5" style={{ color: isSelected ? displayAccentColor : 'var(--text-sub)' }}>
                              {displayTagline}
                            </div>
                          )}
                          <p className="text-[11px] text-[var(--text-sub)] mt-1 line-clamp-2 leading-relaxed">
                            {theme.description}
                          </p>
                          {/* 已解锁宝可梦等级、经验条、当前技能与进化阶段 */}
                          {progressState && (
                            <div className="mt-2 space-y-1.5">
                              <div className="flex items-center justify-between gap-2 text-[10px]">
                                <div className="flex items-center gap-1.5 flex-wrap">
                                  <span className="px-1.5 py-0.5 rounded-md bg-[var(--chip-bg)] border border-[var(--border-hairline)] text-[var(--text-main)] font-medium">
                                    技能：{progressState.skill.name}
                                  </span>
                                  {evoLine && evoLine.stages.length > 1 && (
                                    <span className="text-[var(--text-faint)]">
                                      {evoLine.stages.map((s, idx) => (
                                        <React.Fragment key={s.dexId}>
                                          {idx > 0 && ' → '}
                                          <span
                                            className={
                                              s.stageIndex === progressState.record.stageIndex
                                                ? 'font-semibold text-[var(--text-main)]'
                                                : ''
                                            }
                                          >
                                            {s.name}
                                          </span>
                                        </React.Fragment>
                                      ))}
                                    </span>
                                  )}
                                </div>
                                <span className="font-mono text-[var(--text-faint)] tabular-nums shrink-0">
                                  {progressState.record.xp}/{progressState.xpToNext} XP
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <div className="flex-1 h-1.5 rounded-full bg-[var(--chip-bg)] overflow-hidden">
                                  <div
                                    className="h-full rounded-full transition-all duration-300"
                                    style={{
                                      width: `${Math.round(progressState.xpRatio * 100)}%`,
                                      backgroundColor: displayAccentColor,
                                    }}
                                  />
                                </div>
                                {progressState.canEvolve && progressState.nextStage && onOpenEvolutionModal && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onClose();
                                      onOpenEvolutionModal(theme.id);
                                    }}
                                    className="px-2 py-0.5 rounded-md text-[10px] font-semibold text-white shadow-sm hover:opacity-95 active:scale-95 transition-all cursor-pointer shrink-0"
                                    style={{ backgroundColor: progressState.nextStage.accentColor }}
                                  >
                                    进化
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                          {/* 未解锁或即将到来的梯度提示 */}
                          {isPokemon && tierSpec && !unlocked && !isComingSoon && (
                            <div className="mt-1.5 flex items-center gap-2 text-[10px] text-[var(--text-faint)] tabular-nums">
                              {unlockCheck?.usesInitialGift ? (
                                <span className="text-[var(--accent-emerald)] font-medium">
                                  可立即邀请这位初始伙伴同行
                                </span>
                              ) : unlockCheck?.allowed ? (
                                <span className="text-[var(--accent-emerald)] font-medium">
                                  已满足条件（{tierSpec.requiredTasks} 任务 + {tierSpec.requiredFocus} 专注），点击即可解锁并清零本轮计数
                                </span>
                              ) : (
                                <span>
                                  进度：任务 {Math.min(unlockState.currentTasks, tierSpec.requiredTasks)}/{tierSpec.requiredTasks} · 专注 {Math.min(unlockState.currentFocus, tierSpec.requiredFocus)}/{tierSpec.requiredFocus}
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
              </div>
            </div>
          )}

          {/* TAB 4: 数据与多端同步 */}
          {activeTab === 'sync' && (
            <div className="space-y-3.5">
              <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {isCloudConfigured ? (
                      <span className="w-2 h-2 rounded-full bg-emerald-500 shadow-[0_0_6px_rgba(16,185,129,0.5)]" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-amber-500" />
                    )}
                    <span className="font-semibold text-[var(--text-main)]">
                      {isCloudConfigured ? '云端实时同步已连接' : '本地私密离线模式'}
                    </span>
                  </div>
                  {isCloudConfigured && (
                    <button
                      type="button"
                      onClick={handleManualSync}
                      disabled={isSyncing}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-[var(--chip-hover)] text-[var(--text-main)] border border-[var(--border-subtle)] hover:border-[var(--border-medium)] transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
                      <span>立即同步</span>
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                  {isCloudConfigured
                    ? '系统已连接专属云端空间，您的待办项在多台电脑、手机或桌面小组件间全自动实时同步。'
                    : '当前待办事项安全保存在当前设备的本地浏览器中。登录个人账号后，即可激活多设备全自动实时同步。'}
                </p>

                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
                  <span className="text-[11px] text-[var(--text-faint)]">
                    {currentUser ? (
                      <span className="text-emerald-500 font-medium">
                        当前账号: {currentUser.username} (专属数据加密中)
                      </span>
                    ) : (
                      <span>未登录账号 (数据保存在本地浏览器)</span>
                    )}
                  </span>
                  {onOpenAuth && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onOpenAuth();
                      }}
                      className="text-[11px] text-blue-400 hover:text-blue-300 hover:underline font-medium cursor-pointer"
                    >
                      {currentUser ? '管理账号 / 退出' : '登录或注册'}
                    </button>
                  )}
                </div>

                {syncMessage && (
                  <div className="text-[10px] text-emerald-500 font-medium">
                    {syncMessage}
                  </div>
                )}
              </div>

              {/* 对外开放 API（只读待办接口） */}
              {isCloudConfigured && currentUser && (
                <div className="p-3 rounded-xl bg-[var(--chip-bg)] border border-[var(--chip-border)] space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <KeyRound className="w-3.5 h-3.5 text-sky-400" />
                      <span className="font-semibold text-[var(--text-main)]">
                        对外开放 API（只读待办接口）
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={handleCreateOpenApiToken}
                      disabled={isCreatingToken}
                      className="text-[11px] px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 text-sky-400 border border-sky-500/30 font-medium flex items-center gap-1 transition-colors cursor-pointer disabled:opacity-50"
                    >
                      <Plus className="w-3 h-3" />
                      <span>{isCreatingToken ? '生成中...' : '生成 API Key'}</span>
                    </button>
                  </div>

                  <p className="text-[11px] text-[var(--text-sub)] leading-relaxed">
                    供外部脚本、Agent 或桌面组件通过 HTTP GET 获取当前账号的待办统计、筛选列表与宝可梦伴侣状态。支持查询参数：
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">status</code>
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">category</code>
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">tag</code>
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">q</code>
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">overdue</code>
                    <code className="mx-1 px-1 py-0.5 rounded bg-[var(--bg-input)] text-[10px] font-mono">limit</code>
                  </p>

                  <div className="p-2 rounded-lg bg-[var(--bg-input)] border border-[var(--border-hairline)] text-[10.5px] font-mono text-[var(--text-main)] break-all select-all">
                    GET {typeof window !== 'undefined' ? window.location.origin : ''}/api/open/tasks
                  </div>

                  {newlyCreatedToken && (
                    <div className="p-2.5 rounded-lg bg-emerald-500/10 border border-emerald-500/30 space-y-2">
                      <div className="text-[10.5px] font-medium text-emerald-400">
                        新 API Key 已生成（仅展示一次，请立即复制保存）：
                      </div>
                      <div className="p-1.5 rounded bg-[var(--bg-main)] border border-[var(--border-hairline)] text-[10.5px] font-mono text-[var(--text-main)] break-all select-all">
                        {newlyCreatedToken}
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            navigator.clipboard.writeText(newlyCreatedToken);
                            setCopiedTokenKey('key');
                            setTimeout(() => setCopiedTokenKey(null), 2000);
                          }}
                          className="px-2 py-1 rounded text-[10.5px] font-medium bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 flex items-center gap-1 cursor-pointer"
                        >
                          {copiedTokenKey === 'key' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedTokenKey === 'key' ? '已复制 Key' : '复制 Key'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const origin = typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
                            const cmd = `curl -H "X-API-Key: ${newlyCreatedToken}" "${origin}/api/open/tasks?status=active"`;
                            navigator.clipboard.writeText(cmd);
                            setCopiedTokenKey('curl');
                            setTimeout(() => setCopiedTokenKey(null), 2000);
                          }}
                          className="px-2 py-1 rounded text-[10.5px] font-medium bg-[var(--chip-hover)] text-[var(--text-main)] border border-[var(--border-hairline)] flex items-center gap-1 cursor-pointer"
                        >
                          {copiedTokenKey === 'curl' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                          <span>{copiedTokenKey === 'curl' ? '已复制 curl' : '复制 curl 示例'}</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* 已有 Key 列表 */}
                  <div className="space-y-1.5">
                    {isLoadingTokens ? (
                      <div className="text-[10.5px] text-[var(--text-faint)]">正在加载 API Key 列表...</div>
                    ) : openApiTokens.length === 0 ? (
                      <div className="text-[10.5px] text-[var(--text-faint)]">暂无已创建的 API Key</div>
                    ) : (
                      openApiTokens.map((tok) => (
                        <div
                          key={tok.id}
                          className="px-2.5 py-1.5 rounded-lg bg-[var(--bg-card)] border border-[var(--border-hairline)] flex items-center justify-between gap-2 text-[10.5px]"
                        >
                          <div className="min-w-0">
                            <div className="font-mono text-[var(--text-main)] truncate">
                              {tok.tokenPrefix} <span className="font-sans text-[var(--text-sub)]">· {tok.name}</span>
                            </div>
                            <div className="text-[9.5px] text-[var(--text-faint)]">
                              创建于 {new Date(tok.createdAt).toLocaleDateString()}
                              {tok.lastUsedAt ? ` · 最近调用 ${new Date(tok.lastUsedAt).toLocaleString()}` : ' · 尚未使用'}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteOpenApiToken(tok.id)}
                            className="px-2 py-0.5 rounded text-[10px] text-rose-400 hover:bg-rose-500/15 border border-rose-500/25 shrink-0 cursor-pointer"
                          >
                            吊销
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3 border-t-[0.5px] border-[var(--border-hairline)] flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 text-xs text-[var(--text-sub)] hover:text-[var(--text-main)] rounded-xl transition-colors cursor-pointer"
          >
            取消
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="px-4 py-1.5 text-xs font-semibold bg-[var(--accent-bg)] text-[var(--accent-fg)] hover:opacity-90 rounded-xl transition-all cursor-pointer"
          >
            保存配置
          </button>
        </div>
      </motion.div>
    </motion.div>
    </AnimatePresence>
  );
};
