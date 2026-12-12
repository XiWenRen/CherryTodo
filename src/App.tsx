/**
 * Jev Minimal Todo - Desktop Widget & Mobile Responsive
 * Powered by TypeSafe Jev Decision Logic with Multi-Tenant Data Isolation
 */

import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Menu,
  Zap,
  CalendarDays,
  Compass,
  Layers,
  ChevronDown,
  User,
  LogOut,
  LogIn,
  ChevronRight,
  Calendar,
  ListTodo,
  Moon,
  Sun,
  Sunrise,
  Cloud,
  X
} from 'lucide-react';
import { TaskItem, TaskCategory, ActiveView, OrganizeActionItem, OrganizePlanResponse } from './types';
import { TaskSnapshot } from './types/operationLog';
import {
  advanceRecurringTaskOnComplete,
  reconcileRecurringTasksFlow,
  skipRecurringOccurrence
} from './shared/recurrence/index.js';
import { DAY_MS, formatIsoWithOffset, formatRelativeDueLabel, getLocalTzOffsetMinutes } from './shared/time/index.js';
import { recordOperation, taskToSnapshot, fetchOperationLogsFromCloud, saveOperationLogs } from './utils/operationLog';
import { 
  evaluateWithJev, 
  analyzeTasksWithJev, 
  splitTasksWithJev, 
  detectDuplicateWithJev, 
  extractDateTime, 
  JevDecision,
  isTaskEligibleForJevEvolution,
  batchEvolveTasksWithJev,
  requestAiOrganizePlan
} from './utils/jev';
import { 
  checkAndFetchCloudTasks, 
  syncTaskToCloud, 
  deleteTaskFromCloud, 
  batchSyncTasksToCloud 
} from './utils/cloudSync';
import { 
  AuthUser, 
  getStoredUser, 
  clearStoredAuth, 
  checkCurrentUser 
} from './utils/auth';
import { TaskSection } from './components/TaskSection';
import { FloatingInputBar } from './components/FloatingInputBar';
import { FloatingProgressWidget } from './components/FloatingProgressWidget';
import {
  PokemonSkillAttackOverlay,
  SkillAttackPayload,
  METRONOME_CANDIDATES,
  MetronomeRolledSkill,
} from './components/PokemonSkillAttackOverlay';
import { useActiveSkin } from './plugins/skins/SkinRegistry';
import { CompanionActionPreset } from './plugins/skins/types';
import { JevOrganizeConfirmModal, OrganizeOptions } from './components/JevOrganizeConfirmModal';
import { OperationLogModal } from './components/OperationLogModal';
import { JevApiKeyUsageModal } from './components/JevApiKeyUsageModal';
import { TaskSnapshotModal } from './components/TaskSnapshotModal';
import { ShortcutPluginModal } from './components/ShortcutPluginModal';
import { SettingsModal, SettingsTab } from './components/SettingsModal';
import { StarterPickerModal } from './components/StarterPickerModal';
import { PokemonEvolutionModal } from './components/PokemonEvolutionModal';
import { pokemonUnlockService, type RarityTierSpec } from './plugins/skins/pokemonUnlock';
import { pokemonProgressionService, type XpAwardResult } from './plugins/skins/pokemonProgression';
import { AuthModal } from './components/AuthModal';
import { CategoryDrawer } from './components/CategoryDrawer';
import { TaskGestureOverlay, GestureData, GestureActionType } from './components/TaskGestureOverlay';
import { JevDuplicateModal } from './components/JevDuplicateModal';
import { JevBatchSplitModal, BatchParsedTask } from './components/JevBatchSplitModal';
import { CardRect } from './components/TaskItem';
import { getOnboardingTasks } from './data/onboardingTasks';
import { CalendarReportsView } from './components/CalendarReportsView';
import { CherryClockModal } from './components/CherryClockModal';
import { CherrySubtask } from './types';
import { useAppSettings, THEMES, ThemeIconKey } from './hooks/useAppSettings';
import { useAuthSession } from './hooks/useAuthSession';
import { useCherryFocus } from './hooks/useCherryFocus';
import { playCherryCompletionChime } from './utils/cherryAudio';
import {
  hasPokemonFeedSound,
  playPokemonFeedSound,
  playPokemonSkillSound,
  playPokemonSkillWithSyncCue,
} from './utils/pokemonAudio';
import { SPRING_SNAPPY, SHEET_VARIANTS } from './design/motion';

const STORAGE_KEY_GUEST_TASKS_OLD = 'jev_minimal_todo_guest_tasks_v1';
const STORAGE_KEY_GUEST_TASKS = 'jev_minimal_todo_guest_tasks_v2';
const STORAGE_KEY_LAST_JEV_DAILY_REVIEW = 'jev_minimal_todo_last_daily_review_date';

const INITIAL_TASKS: TaskItem[] = getOnboardingTasks();

export default function App() {
  // App Settings & Theme
  const {
    settings,
    setSettings,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    handleSaveSettings,
    handleNextTheme
  } = useAppSettings();

  // Active Category View state
  const [activeView, setActiveView] = useState<ActiveView>('即刻完成');
  const activeViewRef = useRef<ActiveView>(activeView);
  const [lastTaskCategory, setLastTaskCategory] = useState<ActiveView>('即刻完成');
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  // Sync last active task category whenever current view is not '轨迹'
  useEffect(() => {
    activeViewRef.current = activeView;
    if (activeView !== '轨迹') {
      setLastTaskCategory(activeView);
    }
    setSelectedTaskIds(new Set());
  }, [activeView]);

  // Top header user menu state & ref
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);
  const userDropdownRef = useRef<HTMLDivElement>(null);

  // Active Long-Press Cherry Feeding Gesture state
  const [gestureData, setGestureData] = useState<GestureData | null>(null);
  const [animalActiveTarget, setAnimalActiveTarget] = useState<GestureActionType>('none');
  const [animalChompingTarget, setAnimalChompingTarget] = useState<GestureActionType | null>(null);

  // Batch Selection & Operations State
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());

  // Derive local storage key based on active user to isolate browser cache
  const [tasks, setTasks] = useState<TaskItem[]>(() => {
    try {
      const user = getStoredUser();
      const key = user ? `jev_tasks_user_${user.id}_v1` : STORAGE_KEY_GUEST_TASKS;
      const saved = localStorage.getItem(key);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
      // Migration from old guest tasks if exists
      if (!user) {
        const oldSaved = localStorage.getItem(STORAGE_KEY_GUEST_TASKS_OLD);
        if (oldSaved) {
          const oldParsed = JSON.parse(oldSaved);
          if (Array.isArray(oldParsed) && oldParsed.length > 0) {
            const isOldPmDemo = oldParsed.some((t: any) => t.id === 'pm-ops-urgent' || t.id === 'pm-task-1');
            if (!isOldPmDemo) {
              localStorage.setItem(STORAGE_KEY_GUEST_TASKS, JSON.stringify(oldParsed));
              return oldParsed;
            }
          }
        }
      }
    } catch (e) {
      console.warn('Error reading tasks from storage:', e);
    }
    return INITIAL_TASKS;
  });

  // Auth Session & Cloud Sync
  const {
    currentUser,
    setCurrentUser,
    isAuthModalOpen,
    setIsAuthModalOpen,
    cloudStatus,
    setCloudStatus,
    refreshTasksFromCloud,
    handleAuthSuccess,
    handleLogout: rawHandleLogout
  } = useAuthSession(tasks, setTasks);

  const currentStorageKey = useMemo(() => {
    return currentUser ? `jev_tasks_user_${currentUser.id}_v1` : STORAGE_KEY_GUEST_TASKS;
  }, [currentUser]);

  const handleLogout = useCallback(() => {
    rawHandleLogout(INITIAL_TASKS);
  }, [rawHandleLogout]);

  // Cherry Focus Modal
  const {
    cherryActiveTask,
    isCherryModalOpen,
    handleStartCherryClock,
    handleCloseCherryModal
  } = useCherryFocus();


  // UI Modals & Menus
  const [isOrganizeConfirmOpen, setIsOrganizeConfirmOpen] = useState(false);
  const [organizePlan, setOrganizePlan] = useState<OrganizePlanResponse | null>(null);
  const [isOrganizeLoading, setIsOrganizeLoading] = useState(false);
  const [organizeError, setOrganizeError] = useState<string | null>(null);
  const organizeAbortRef = useRef<AbortController | null>(null);
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [snapshotModalData, setSnapshotModalData] = useState<{
    isOpen: boolean;
    title: string;
    description?: string;
    timestamp?: number;
    tasks: TaskSnapshot[];
  } | null>(null);

  const [isShortcutModalOpen, setIsShortcutModalOpen] = useState(false);
  const [isApiKeyUsageModalOpen, setIsApiKeyUsageModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [filterTag, setFilterTag] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');

  // Jev Duplicate Detection Modal State
  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicateData, setDuplicateData] = useState<{
    newInput: string;
    matchedTask: TaskItem;
    similarity: number;
    reason: string;
    parsedCategory?: TaskCategory;
    parsedDueDate?: string;
    parsedTags?: string[];
  } | null>(null);

  // Jev Batch Input & Auto-Split Modal State
  const [isBatchSplitModalOpen, setIsBatchSplitModalOpen] = useState(false);
  const [batchSplitInitialText, setBatchSplitInitialText] = useState('');

  // Toast feedback with optional inline action button
  interface ToastInfo {
    message: string;
    actionText?: string;
    onAction?: () => void;
  }
  const [toastInfo, setToastInfo] = useState<ToastInfo | null>(null);
  const showToast = useCallback((msg: string, actionText?: string, onAction?: () => void, duration = 2400) => {
    setToastInfo({ message: msg, actionText, onAction });
    setTimeout(() => {
      setToastInfo(current => (current?.message === msg ? null : current));
    }, duration);
  }, []);

  const { activeSkin, isActiveSkinUnlocked } = useActiveSkin();
  const [settingsInitialTab, setSettingsInitialTab] = useState<SettingsTab>('ai');
  const [isStarterPickerOpen, setIsStarterPickerOpen] = useState<boolean>(false);
  const [evolutionModalThemeId, setEvolutionModalThemeId] = useState<string | null>(null);
  const openCompanionLibrary = useCallback(() => {
    setSettingsInitialTab('companion');
    setIsSettingsModalOpen(true);
  }, [setIsSettingsModalOpen]);
  const handleXpFeedback = useCallback((xpResult: XpAwardResult | null) => {
    if (!xpResult) return;
    if (xpResult.evolutionReady && xpResult.nextStage) {
      setEvolutionModalThemeId((prev) => prev ?? xpResult.themeId);
      showToast(
        `✨ ${xpResult.stage.name} 升至 Lv.${xpResult.newLevel}，可以进化为「${xpResult.nextStage.name}」了！`,
        '去进化',
        () => setEvolutionModalThemeId(xpResult.themeId),
        4500
      );
      return;
    }
    if (xpResult.leveledUp) {
      showToast(
        `🎉 ${xpResult.stage.name} 升至 Lv.${xpResult.newLevel}！（+${xpResult.xpGained} XP · 技能「${xpResult.skill.name}」）`,
        undefined,
        undefined,
        3200
      );
      return;
    }
    showToast(
      `${xpResult.stage.name} +${xpResult.xpGained} XP (${xpResult.summary})`,
      undefined,
      undefined,
      2200
    );
  }, [showToast]);

  const handleCherryClockComplete = useCallback((taskId: string, durationMinutes: number) => {
    const now = Date.now();
    const newSubtask: CherrySubtask = {
      id: `cherry_${now}_${Math.random().toString(36).substr(2, 6)}`,
      taskId,
      title: `专注完成 (${durationMinutes}m)`,
      durationMinutes,
      completedAt: now,
      autoCompleted: true
    };

    setTasks(prevTasks => {
      const updated = prevTasks.map(t => {
        if (t.id === taskId) {
          const existing = t.cherrySubtasks || [];
          const updatedTask = {
            ...t,
            cherrySubtasks: [...existing, newSubtask],
            updatedAt: now
          };
          syncTaskToCloud(updatedTask);
          return updatedTask;
        }
        return t;
      });
      return updated;
    });

    const linkedTask = tasks.find(t => t.id === taskId);
    const xpResult = isActiveSkinUnlocked
      ? pokemonProgressionService.awardFocusXp(activeSkin.id, durationMinutes, linkedTask)
      : null;

    const { newlyReachedTiers } = pokemonUnlockService.recordFocusCompletion();
    if (newlyReachedTiers.length > 0) {
      const topTier = newlyReachedTiers[newlyReachedTiers.length - 1];
      setToastInfo({
        message: `已达成「${topTier.label}」宝可梦解锁条件，快去图鉴领取吧！`,
        actionText: '去解锁',
        onAction: () => {
          setSettingsInitialTab('companion');
          setIsSettingsModalOpen(true);
        }
      });
    } else if (xpResult) {
      handleXpFeedback(xpResult);
    }
  }, [tasks, isActiveSkinUnlocked, activeSkin.id, handleXpFeedback]);
  const notifyUnlockedTierReached = useCallback((tiers: RarityTierSpec[]) => {
    if (tiers.length === 0) return;
    const topTier = tiers[tiers.length - 1];
    showToast(
      `已达成「${topTier.label}」宝可梦解锁条件，快去图鉴领取吧！`,
      '去解锁',
      openCompanionLibrary,
      4000
    );
  }, [showToast, openCompanionLibrary]);

  // Ensure document.title is synchronized with GEO keywords (AI 智能分类, 极简待办, 自动分类)
  useEffect(() => {
    document.title = 'CherryTodo - AI 智能分类与极简待办清单';
  }, []);

  // Sync theme with document & body for consistent full-screen background
  useEffect(() => {
    const currentTheme = settings.theme || 'obsidian';
    document.documentElement.setAttribute('data-theme', currentTheme);
    document.body.setAttribute('data-theme', currentTheme);
  }, [settings.theme]);

  // Close user dropdown on outside click or Escape key
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (userDropdownRef.current && !userDropdownRef.current.contains(target)) {
        setIsUserDropdownOpen(false);
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsUserDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  // Save tasks to user-specific localStorage cache
  useEffect(() => {
    try {
      localStorage.setItem(currentStorageKey, JSON.stringify(tasks));
    } catch (e) {
      console.warn('Error saving tasks:', e);
    }
  }, [tasks, currentStorageKey]);

  // Handle URL query parameters for desktop shortcut auto-add
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const quickAddText = params.get('quickadd') || params.get('add');
    if (quickAddText) {
      handleAddTask(decodeURIComponent(quickAddText));
      const newUrl = window.location.pathname;
      window.history.replaceState({}, '', newUrl);
    }
  }, []);

  // Jev Task Analysis
  const analysis = useMemo(() => {
    return analyzeTasksWithJev(tasks);
  }, [tasks]);

  // Candidates eligible for Jev daily evolution / roll-forward
  const rollForwardCandidates = useMemo(() => {
    return tasks.filter(isTaskEligibleForJevEvolution);
  }, [tasks]);

  const [isEvolvingTasks, setIsEvolvingTasks] = useState(false);

  // Execute Jev evolution to promote matured tasks to '即刻完成'
  const handleExecuteJevEvolution = useCallback(async (candidateList?: TaskItem[]) => {
    const targets = candidateList || tasks.filter(isTaskEligibleForJevEvolution);
    if (targets.length === 0) return 0;

    setIsEvolvingTasks(true);
    try {
      const { updatedTasks, evolvedCount } = await batchEvolveTasksWithJev(targets, {
        provider: settings.aiProvider,
        geminiApiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        llmBaseUrl: settings.llmBaseUrl,
        llmApiKey: settings.llmApiKey,
        llmModel: settings.llmModel,
        apiKey: settings.jevApiKey,
        endpoint: settings.jevEndpoint,
        allowFallback: settings.allowFallback ?? false
      });

      if (evolvedCount > 0) {
        const updatedMap = new Map(updatedTasks.map(t => [t.id, t]));
        const affectedSnapshots: TaskSnapshot[] = [];

        setTasks(prev => {
          const next = prev.map(t => {
            const up = updatedMap.get(t.id);
            if (up) {
              affectedSnapshots.push(taskToSnapshot(up, 'AI日程流转至即刻'));
              if (cloudStatus.isConfigured && currentUser) {
                syncTaskToCloud(up);
              }
              return up;
            }
            return t;
          });
          return next;
        });

        recordOperation(
          'jev_daily_evolve',
          'AI 智能日程流转',
          `AI 智能流转：已将 ${evolvedCount} 项到期待办提升至「即刻完成」`,
          affectedSnapshots
        );

        showToast(
          `AI 日程演进：已将 ${evolvedCount} 项到期待办智能流转至「即刻完成」`,
          '查看即刻',
          () => setActiveView('即刻完成'),
          5000
        );
      }
      return evolvedCount;
    } catch (err) {
      console.warn('[Jev Evolution Error]:', err);
      showToast('AI 日程演化评估异常，请检查网络或配置');
      return 0;
    } finally {
      setIsEvolvingTasks(false);
    }
  }, [tasks, settings.jevApiKey, settings.jevEndpoint, settings.allowFallback, cloudStatus.isConfigured, currentUser, showToast]);

  // Trigger 1: Daily First-Visit Auto-Trigger for Jev task evolution
  const hasCheckedDailyReview = useRef(false);
  useEffect(() => {
    if (hasCheckedDailyReview.current || tasks.length === 0) return;
    hasCheckedDailyReview.current = true;

    try {
      const now = new Date();
      const pad = (n: number) => n.toString().padStart(2, '0');
      const todayStr = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
      const lastReview = localStorage.getItem(STORAGE_KEY_LAST_JEV_DAILY_REVIEW);

      if (lastReview !== todayStr) {
        localStorage.setItem(STORAGE_KEY_LAST_JEV_DAILY_REVIEW, todayStr);
        const candidates = tasks.filter(isTaskEligibleForJevEvolution);
        if (candidates.length > 0) {
          // Perform automatic morning standup roll-forward with Jev
          handleExecuteJevEvolution(candidates);
        }
      }
    } catch (e) {
      console.warn('Daily Jev review check error:', e);
    }
  }, [tasks, handleExecuteJevEvolution]);

  // Add Task with 0ms Optimistic UI + Async AI Enrichment
  const handleAddTask = async (rawInput: string, precomputedDecision?: JevDecision) => {
    if (!rawInput.trim()) return;

    // 1. Check if input contains multiple tasks (batch text input)
    const splitCandidates = splitTasksWithJev(rawInput);
    if (splitCandidates.length > 1) {
      setBatchSplitInitialText(rawInput);
      setIsBatchSplitModalOpen(true);
      return;
    }

    // 2. Fast local Duplicate Detection against existing tasks
    const dupCheck = detectDuplicateWithJev(rawInput, tasks);
    if (dupCheck.isDuplicate && dupCheck.matchedTask) {
      if (precomputedDecision) {
        setDuplicateData({
          newInput: rawInput,
          matchedTask: dupCheck.matchedTask,
          similarity: dupCheck.similarity,
          reason: dupCheck.reason,
          parsedCategory: precomputedDecision.category,
          parsedDueDate: precomputedDecision.dueDate,
          parsedTags: precomputedDecision.tags
        });
      } else {
        setDuplicateData({
          newInput: rawInput,
          matchedTask: dupCheck.matchedTask,
          similarity: dupCheck.similarity,
          reason: dupCheck.reason
        });
      }
      setIsDuplicateModalOpen(true);
      return;
    }

    const existingSchedule = tasks
      .filter(t => !t.completed && (t.category === '即刻完成' || t.dueDate?.includes('今天') || t.dueTimestamp))
      .map(t => ({
        id: t.id,
        title: t.title,
        dueDate: t.dueDate,
        dueDateIso: t.dueDateIso,
        dueTimestamp: t.dueTimestamp,
        durationMinutes: 45
      }));

    // Fast Path: preview already computed decision -> 0ms final creation
    if (precomputedDecision) {
      const taskTitle = (precomputedDecision.cleanTitle && precomputedDecision.cleanTitle.trim().length > 0)
        ? precomputedDecision.cleanTitle.trim()
        : rawInput.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim();

      const newId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const newTask: TaskItem = {
        id: newId,
        title: taskTitle,
        rawInput,
        category: precomputedDecision.category,
        urgencyScore: precomputedDecision.urgencyScore,
        tags: precomputedDecision.tags,
        dueDate: precomputedDecision.dueDate,
        dueDateIso: precomputedDecision.dueDateIso,
        dueTimestamp: precomputedDecision.dueTimestamp,
        completed: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        jevConfidence: precomputedDecision.confidence,
        recurrence: precomputedDecision.recurrence,
        recurrenceSeriesId: precomputedDecision.recurrence ? `series_${newId}` : undefined,
        recurrenceOccurrence: precomputedDecision.recurrence ? 1 : undefined
      };

      setTasks(prev => [newTask, ...prev]);
      if (activeView !== '全部事项' && activeView !== newTask.category) {
        setActiveView(newTask.category);
      }
      setFilterTag(null);
      setSearchQuery('');

      if (cloudStatus.isConfigured && currentUser) {
        syncTaskToCloud(newTask);
      }
      recordOperation('task_create', '创建待办', `添加了待办：「${newTask.title}」`, [
        taskToSnapshot(newTask, '新建待办')
      ]);
      return;
    }

    // Optimistic Path: render card immediately (<10ms) without locking input bar or jumping views, then patch silently
    const explicitTags: string[] = [];
    const tagRegex = /#([\u4e00-\u9fa5\w-]+)/g;
    let m: RegExpExecArray | null;
    while ((m = tagRegex.exec(rawInput)) !== null) {
      if (!explicitTags.includes(m[1])) explicitTags.push(m[1]);
    }
    const provisionalTitle = rawInput.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim() || '待办事项';
    const taskId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
    const nowTs = Date.now();
    const initialCategory: TaskCategory =
      activeView === '即刻完成' || activeView === '近期完成' || activeView === '规划待办'
        ? activeView
        : '即刻完成';

    const optimisticTask: TaskItem = {
      id: taskId,
      title: provisionalTitle,
      rawInput,
      category: initialCategory,
      urgencyScore: 0.65,
      tags: explicitTags.length > 0 ? explicitTags : ['整理中'],
      completed: false,
      createdAt: nowTs,
      updatedAt: nowTs,
      isEnriching: true
    };

    setTasks(prev => [optimisticTask, ...prev]);
    setFilterTag(null);
    setSearchQuery('');

    try {
      let decision: JevDecision;
      try {
        decision = await evaluateWithJev(rawInput, {
          provider: settings.aiProvider,
          geminiApiKey: settings.geminiApiKey,
          geminiModel: settings.geminiModel,
          llmBaseUrl: settings.llmBaseUrl,
          llmApiKey: settings.llmApiKey,
          llmModel: settings.llmModel,
          apiKey: settings.jevApiKey,
          endpoint: settings.jevEndpoint,
          allowFallback: settings.allowFallback ?? false,
          triggerType: 'create_task',
          userTags: allTags,
          existingSchedule
        });
      } catch (aiErr) {
        console.warn('AI online evaluation failed, falling back to local heuristic:', aiErr);
        decision = await evaluateWithJev(rawInput, {
          provider: settings.aiProvider,
          geminiApiKey: settings.geminiApiKey,
          geminiModel: settings.geminiModel,
          llmBaseUrl: settings.llmBaseUrl,
          llmApiKey: settings.llmApiKey,
          llmModel: settings.llmModel,
          apiKey: settings.jevApiKey,
          endpoint: settings.jevEndpoint,
          allowFallback: true,
          triggerType: 'create_task',
          userTags: allTags,
          existingSchedule
        });
        showToast('已采用本地智能规则为您录入待办');
      }

      const finalTitle = (decision.cleanTitle && decision.cleanTitle.trim().length > 0)
        ? decision.cleanTitle.trim()
        : provisionalTitle;

      const updatedAtTs = Date.now();
      const finalPatchedTask: TaskItem = {
        ...optimisticTask,
        title: finalTitle,
        category: decision.category,
        urgencyScore: decision.urgencyScore,
        tags: decision.tags,
        dueDate: decision.dueDate,
        dueDateIso: decision.dueDateIso,
        dueTimestamp: decision.dueTimestamp,
        jevConfidence: decision.confidence,
        recurrence: decision.recurrence,
        recurrenceSeriesId: decision.recurrence ? `series_${taskId}` : undefined,
        recurrenceOccurrence: decision.recurrence ? 1 : undefined,
        isEnriching: false,
        updatedAt: updatedAtTs
      };

      setTasks(prev =>
        prev.map(t => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            title: finalTitle,
            category: decision.category,
            urgencyScore: decision.urgencyScore,
            tags: decision.tags,
            dueDate: decision.dueDate,
            dueDateIso: decision.dueDateIso,
            dueTimestamp: decision.dueTimestamp,
            jevConfidence: decision.confidence,
            recurrence: decision.recurrence,
            recurrenceSeriesId: decision.recurrence ? `series_${taskId}` : undefined,
            recurrenceOccurrence: decision.recurrence ? 1 : undefined,
            isEnriching: false,
            updatedAt: updatedAtTs
          };
        })
      );

      if (activeViewRef.current !== '全部事项' && activeViewRef.current !== decision.category) {
        showToast(
          `已归类至「${decision.category}」`,
          '前往查看',
          () => setActiveView(decision.category),
          4000
        );
      }
      if (cloudStatus.isConfigured && currentUser) {
        syncTaskToCloud(finalPatchedTask);
      }
      recordOperation('task_create', '创建待办', `添加了待办：「${finalPatchedTask.title}」`, [
        taskToSnapshot(finalPatchedTask, '新建待办')
      ]);
    } catch (err) {
      console.error('Failed to enrich optimistic task:', err);
      const finalizedTask: TaskItem = {
        ...optimisticTask,
        tags: explicitTags.length > 0 ? explicitTags : ['常规待办'],
        isEnriching: false,
        jevConfidence: 0.5,
        updatedAt: Date.now()
      };
      setTasks(prev =>
        prev.map(t => {
          if (t.id !== taskId) return t;
          return {
            ...t,
            tags: finalizedTask.tags,
            isEnriching: false,
            jevConfidence: 0.5,
            updatedAt: finalizedTask.updatedAt
          };
        })
      );
      if (cloudStatus.isConfigured && currentUser) {
        syncTaskToCloud(finalizedTask);
      }
    }
  };

  // Duplicate Resolution: Option 1 - 忽略（放弃录入）
  const handleIgnoreDuplicate = () => {
    setIsDuplicateModalOpen(false);
    setDuplicateData(null);
    showToast('已忽略重复待办，原任务保持不变');
  };

  // Duplicate Resolution: Option 2 - 补充信息到已有任务中
  const handleAppendToExistingTask = (
    matchedTask: TaskItem,
    supplementalText: string,
    newTags?: string[],
    newDueDate?: string
  ) => {
    const now = new Date();
    const m = (now.getMonth() + 1).toString().padStart(2, '0');
    const d = now.getDate().toString().padStart(2, '0');
    const h = now.getHours().toString().padStart(2, '0');
    const min = now.getMinutes().toString().padStart(2, '0');
    const timeStr = `${m}-${d} ${h}:${min}`;

    const cleanNote = supplementalText.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim();
    const noteEntry = `[补充 ${timeStr}] ${cleanNote}`;

    const mergedTags = Array.from(new Set([...matchedTask.tags, ...(newTags || [])]));

    let updatedDueDate = matchedTask.dueDate;
    let updatedDueDateIso = matchedTask.dueDateIso;
    let updatedDueTimestamp = matchedTask.dueTimestamp;

    if (!updatedDueDate && newDueDate) {
      const parsed = extractDateTime(newDueDate);
      updatedDueDate = parsed.dueDate || newDueDate;
      updatedDueDateIso = parsed.dueDateIso;
      updatedDueTimestamp = parsed.dueTimestamp;
    }

    const updated: TaskItem = {
      ...matchedTask,
      notes: [...(matchedTask.notes || []), noteEntry],
      tags: mergedTags,
      dueDate: updatedDueDate,
      dueDateIso: updatedDueDateIso,
      dueTimestamp: updatedDueTimestamp,
      updatedAt: Date.now()
    };

    setTasks(prev => prev.map(t => (t.id === updated.id ? updated : t)));

    if (cloudStatus.isConfigured && currentUser) {
      syncTaskToCloud(updated);
    }

    setIsDuplicateModalOpen(false);
    setDuplicateData(null);
    showToast(`已将补充信息成功合并至「${matchedTask.title}」`);

    // Switch to category view so user immediately sees the updated item
    if (activeView !== '全部事项' && activeView !== updated.category) {
      setActiveView(updated.category);
    }
  };

  // Duplicate Resolution: Force create as separate item
  const handleForceCreateNewTask = async (rawInput: string) => {
    setIsDuplicateModalOpen(false);
    setDuplicateData(null);
    setIsProcessing(true);

    try {
      const existingSchedule = tasks
        .filter(t => !t.completed && (t.category === '即刻完成' || t.dueDate?.includes('今天') || t.dueTimestamp))
        .map(t => ({
          id: t.id,
          title: t.title,
          dueDate: t.dueDate,
          dueDateIso: t.dueDateIso,
          dueTimestamp: t.dueTimestamp,
          durationMinutes: 45
        }));

      let decision: JevDecision;
      try {
        decision = await evaluateWithJev(rawInput, {
          provider: settings.aiProvider,
          geminiApiKey: settings.geminiApiKey,
          geminiModel: settings.geminiModel,
          llmBaseUrl: settings.llmBaseUrl,
          llmApiKey: settings.llmApiKey,
          llmModel: settings.llmModel,
          apiKey: settings.jevApiKey,
          endpoint: settings.jevEndpoint,
          allowFallback: settings.allowFallback ?? false,
          triggerType: 'create_task',
          userTags: allTags,
          existingSchedule
        });
      } catch (jevErr) {
        console.warn('AI online evaluation failed, falling back to local heuristic:', jevErr);
        decision = await evaluateWithJev(rawInput, {
          provider: settings.aiProvider,
          geminiApiKey: settings.geminiApiKey,
          geminiModel: settings.geminiModel,
          llmBaseUrl: settings.llmBaseUrl,
          llmApiKey: settings.llmApiKey,
          llmModel: settings.llmModel,
          apiKey: settings.jevApiKey,
          endpoint: settings.jevEndpoint,
          allowFallback: true,
          triggerType: 'create_task',
          userTags: allTags,
          existingSchedule
        });
        showToast('已采用本地智能规则为您录入待办');
      }

      const taskTitle = (decision.cleanTitle && decision.cleanTitle.trim().length > 0)
        ? decision.cleanTitle.trim()
        : rawInput.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim();

      const forceId = `task-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      const newTask: TaskItem = {
        id: forceId,
        title: taskTitle,
        rawInput,
        category: decision.category,
        urgencyScore: decision.urgencyScore,
        tags: decision.tags,
        dueDate: decision.dueDate,
        dueDateIso: decision.dueDateIso,
        dueTimestamp: decision.dueTimestamp,
        completed: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        jevConfidence: decision.confidence,
        recurrence: decision.recurrence,
        recurrenceSeriesId: decision.recurrence ? `series_${forceId}` : undefined,
        recurrenceOccurrence: decision.recurrence ? 1 : undefined
      };

      setTasks(prev => [newTask, ...prev]);

      if (activeView !== '全部事项' && activeView !== newTask.category) {
        setActiveView(newTask.category);
      }
      setFilterTag(null);
      setSearchQuery('');

      if (cloudStatus.isConfigured && currentUser) {
        syncTaskToCloud(newTask);
      }

      recordOperation('task_create', '创建待办', `独立创建待办：「${newTask.title}」`, [
        taskToSnapshot(newTask, '独立创建')
      ]);

      showToast(`已独立创建待办「${newTask.title}」`);
    } catch (err) {
      console.error('Failed to force create task:', err);
      const fallbackTitle = rawInput.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim() || '待办事项';
      const emergencyTask: TaskItem = {
        id: `task-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
        title: fallbackTitle,
        rawInput,
        category: '即刻完成',
        urgencyScore: 0.5,
        tags: ['常规待办'],
        completed: false,
        createdAt: Date.now(),
        updatedAt: Date.now(),
        jevConfidence: 0.5
      };
      setTasks(prev => [emergencyTask, ...prev]);
      if (activeView !== '全部事项' && activeView !== emergencyTask.category) {
        setActiveView(emergencyTask.category);
      }
      setFilterTag(null);
      setSearchQuery('');
      showToast(`已独立创建待办「${fallbackTitle}」`);
    } finally {
      setIsProcessing(false);
    }
  };

  // Batch Split Modal Confirmation Handler
  const handleConfirmBatch = (
    tasksToAdd: BatchParsedTask[],
    tasksToAppend: Array<{ matchedTask: TaskItem; supplementalText: string; tags?: string[]; dueDate?: string }>
  ) => {
    const newTasks: TaskItem[] = tasksToAdd.map(item => {
      const id = `task-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`;
      return {
        id,
        title: item.title,
        rawInput: item.rawText,
        category: item.category,
        urgencyScore: item.urgencyScore,
        tags: item.tags,
        dueDate: item.dueDate,
        dueDateIso: item.dueDateIso,
        dueTimestamp: item.dueTimestamp,
        recurrence: item.recurrence,
        recurrenceSeriesId: item.recurrence ? `series_${id}` : undefined,
        recurrenceOccurrence: item.recurrence ? 1 : undefined,
        completed: false,
        createdAt: Date.now(),
        updatedAt: Date.now()
      };
    });

    let currentTasks = [...tasks];

    // Merge supplemental items
    for (const appendItem of tasksToAppend) {
      const now = new Date();
      const m = (now.getMonth() + 1).toString().padStart(2, '0');
      const d = now.getDate().toString().padStart(2, '0');
      const h = now.getHours().toString().padStart(2, '0');
      const min = now.getMinutes().toString().padStart(2, '0');
      const timeStr = `${m}-${d} ${h}:${min}`;

      const cleanNote = appendItem.supplementalText.replace(/#([\u4e00-\u9fa5\w-]+)/g, '').trim();
      const noteEntry = `[批量补充 ${timeStr}] ${cleanNote}`;
      const mergedTags = Array.from(new Set([...appendItem.matchedTask.tags, ...(appendItem.tags || [])]));

      currentTasks = currentTasks.map(t => {
        if (t.id === appendItem.matchedTask.id) {
          return {
            ...t,
            notes: [...(t.notes || []), noteEntry],
            tags: mergedTags,
            dueDate: t.dueDate || appendItem.dueDate,
            updatedAt: Date.now()
          };
        }
        return t;
      });
    }

    const updatedAll = [...newTasks, ...currentTasks];
    setTasks(updatedAll);

    if (cloudStatus.isConfigured && currentUser) {
      batchSyncTasksToCloud(updatedAll);
    }

    if (newTasks.length > 0) {
      recordOperation(
        'batch_split',
        '智能拆分待办',
        `智能拆分录入了 ${newTasks.length} 项待办${tasksToAppend.length > 0 ? `并补充合并 ${tasksToAppend.length} 项` : ''}`,
        newTasks.map(t => taskToSnapshot(t, '智能拆分创建'))
      );
    }

    const addedCount = newTasks.length;
    const appendCount = tasksToAppend.length;
    if (addedCount > 0 && appendCount > 0) {
      showToast(`Cherry 智能拆分新增 ${addedCount} 项待办，并补充合并 ${appendCount} 项信息`);
    } else if (addedCount > 0) {
      showToast(`Cherry 已成功智能拆分并录入 ${addedCount} 项待办`);
    } else if (appendCount > 0) {
      showToast(`已成功将 ${appendCount} 项信息补充合并至已有待办`);
    }
  };

  // Toggle complete (with automatic recurring task advancement & cross-category flow)
  const handleToggleComplete = (id: string) => {
    const target = tasks.find(t => t.id === id);
    if (!target) return;

    const nowMs = Date.now();
    const nextCompleted = !target.completed;
    const isActiveRecurring = nextCompleted && target.recurrence && !target.recurrence.paused && !target.isRecurrenceHistory;

    if (isActiveRecurring) {
      const tzOffset = getLocalTzOffsetMinutes();
      const { completedRecord, nextActiveTask, seriesFinished } = advanceRecurringTaskOnComplete(target, nowMs, tzOffset);

      recordOperation(
        'task_complete',
        '完成循环待办',
        nextActiveTask
          ? `完成了本期「${target.title}」，下一期已自动流转至「${nextActiveTask.category}」(${nextActiveTask.dueDate})`
          : `完成了最后一期循环待办：「${target.title}」`,
        [taskToSnapshot(nextActiveTask || completedRecord, nextActiveTask ? `流转至${nextActiveTask.category}` : '循环完结')]
      );

      const { newlyReachedTiers } = pokemonUnlockService.recordTaskCompletion(id, true);
      const xpResult = isActiveSkinUnlocked
        ? pokemonProgressionService.awardTaskXp(
            activeSkin.id,
            target,
            `${id}_occ_${target.recurrenceOccurrence ?? 0}`
          )
        : null;
      if (newlyReachedTiers.length > 0) {
        notifyUnlockedTierReached(newlyReachedTiers);
      } else if (xpResult) {
        handleXpFeedback(xpResult);
      }

      setTasks(prev => {
        const mapped = prev.map(t => (t.id === id ? (nextActiveTask || completedRecord) : t));
        return nextActiveTask ? [...mapped, completedRecord] : mapped;
      });

      if (cloudStatus.isConfigured && currentUser) {
        if (nextActiveTask) {
          syncTaskToCloud(nextActiveTask);
          syncTaskToCloud(completedRecord);
        } else {
          syncTaskToCloud(completedRecord);
        }
      }

      if (nextActiveTask) {
        showToast(
          `已完成本期「${target.title}」，下期已自动流转至「${nextActiveTask.category}」(${nextActiveTask.dueDate})`,
          nextActiveTask.category !== activeViewRef.current && activeViewRef.current !== '全部事项' ? '去查看' : undefined,
          nextActiveTask.category !== activeViewRef.current && activeViewRef.current !== '全部事项'
            ? () => setActiveView(nextActiveTask.category)
            : undefined,
          4200
        );
      } else if (seriesFinished) {
        showToast(`循环任务「${target.title}」已达成全部周期目标！`);
      }
      return;
    }

    recordOperation(
      nextCompleted ? 'task_complete' : 'task_uncomplete',
      nextCompleted ? '完成待办' : '恢复待办',
      `${nextCompleted ? '完成了' : '取消完成'}待办：「${target.title}」`,
      [taskToSnapshot({ ...target, completed: nextCompleted }, nextCompleted ? '标记完成' : '恢复待办')]
    );
    const { newlyReachedTiers } = pokemonUnlockService.recordTaskCompletion(id, nextCompleted);
    const xpResult =
      nextCompleted && isActiveSkinUnlocked
        ? pokemonProgressionService.awardTaskXp(activeSkin.id, target)
        : null;
    if (newlyReachedTiers.length > 0) {
      notifyUnlockedTierReached(newlyReachedTiers);
    } else if (xpResult) {
      handleXpFeedback(xpResult);
    }

    setTasks(prev =>
      prev.map(t => {
        if (t.id === id) {
          const updated = {
            ...t,
            completed: !t.completed,
            completedAt: !t.completed ? nowMs : undefined,
            updatedAt: nowMs
          };
          if (cloudStatus.isConfigured && currentUser) {
            syncTaskToCloud(updated);
          }
          return updated;
        }
        return t;
      })
    );
  };

  // Skip current occurrence of a recurring task
  const handleSkipRecurringTask = useCallback((id: string) => {
    const target = tasksRef.current.find(t => t.id === id);
    if (!target || !target.recurrence || target.completed || target.isRecurrenceHistory) return;

    const nowMs = Date.now();
    const tzOffset = getLocalTzOffsetMinutes();
    const { skippedRecord, nextActiveTask, seriesFinished } = skipRecurringOccurrence(target, nowMs, tzOffset);

    setTasks(prev => {
      const mapped = prev.map(t => (t.id === id ? (nextActiveTask || skippedRecord) : t));
      return nextActiveTask ? [...mapped, skippedRecord] : mapped;
    });

    if (cloudStatus.isConfigured && currentUser) {
      syncTaskToCloud(skippedRecord);
      if (nextActiveTask) syncTaskToCloud(nextActiveTask);
    }

    recordOperation(
      'recurring_flow',
      '跳过本期循环',
      nextActiveTask
        ? `已跳过本期「${target.title}」，下一期已推进至「${nextActiveTask.category}」(${nextActiveTask.dueDate})`
        : `已跳过并完结循环任务「${target.title}」`,
      [taskToSnapshot(nextActiveTask || skippedRecord, '跳过本期')]
    );

    if (nextActiveTask) {
      showToast(`已跳过本期「${target.title}」，下期已流转至「${nextActiveTask.category}」(${nextActiveTask.dueDate})`);
    } else if (seriesFinished) {
      showToast(`循环任务「${target.title}」已到达周期终点`);
    }
  }, [cloudStatus.isConfigured, currentUser, showToast]);

  // Update task
  const handleUpdateTask = (updated: TaskItem) => {
    setTasks(prev => prev.map(t => (t.id === updated.id ? updated : t)));
    if (cloudStatus.isConfigured && currentUser) {
      syncTaskToCloud(updated);
    }
  };

  // Delete task (Discard)
  const handleDeleteTask = (id: string) => {
    const target = tasks.find(t => t.id === id);
    if (target) {
      recordOperation('task_delete', '删除待办', `删除了待办：「${target.title}」`, [
        taskToSnapshot(target, '已删除')
      ]);
    }

    setTasks(prev => prev.filter(t => t.id !== id));
    if (cloudStatus.isConfigured && currentUser) {
      deleteTaskFromCloud(id);
    }
  };

  // Move task to long-term planning
  const handleMoveToPlanning = (id: string) => {
    setTasks(prev =>
      prev.map(t => {
        if (t.id === id) {
          const updated = {
            ...t,
            category: '规划待办' as TaskCategory,
            updatedAt: Date.now()
          };
          if (cloudStatus.isConfigured && currentUser) {
            syncTaskToCloud(updated);
          }
          return updated;
        }
        return t;
      })
    );
  };

  // Defer task (延后待办)
  const handleDeferTask = (id: string) => {
    const nowMs = Date.now();
    const tzOffset = getLocalTzOffsetMinutes();
    setTasks(prev =>
      prev.map(t => {
        if (t.id === id) {
          const nextCategory: TaskCategory = t.category === '即刻完成' ? '近期完成' : '规划待办';
          const baseTs = (typeof t.dueTimestamp === 'number' && t.dueTimestamp > nowMs) ? t.dueTimestamp : nowMs;
          const nextTs = baseTs + DAY_MS;
          const nextDueDate = t.category === '即刻完成' ? formatRelativeDueLabel(nextTs, nowMs, tzOffset) : '稍后规划';
          const nextIso = formatIsoWithOffset(nextTs, tzOffset);
          const updated = {
            ...t,
            category: nextCategory,
            dueDate: nextDueDate,
            dueDateIso: nextIso,
            dueTimestamp: nextTs,
            isStale: false,
            updatedAt: nowMs
          };
          if (cloudStatus.isConfigured && currentUser) {
            syncTaskToCloud(updated);
          }
          return updated;
        }
        return t;
      })
    );
  };

  // Start radial throw gesture
  const handleStartGesture = (task: TaskItem, point: { x: number; y: number }, cardRect: CardRect) => {
    setGestureData({ task, point, cardRect });
  };

  // Execute action from radial throw gesture
  const handleGestureAction = (action: GestureActionType, task: TaskItem) => {
    setGestureData(null);
    setAnimalActiveTarget('none');
    setAnimalChompingTarget(null);

    if (action === 'complete') {
      handleToggleComplete(task.id);
    } else if (action === 'delete') {
      handleDeleteTask(task.id);
    } else if (action === 'defer') {
      handleDeferTask(task.id);
      recordOperation('task_defer', '手势延后', `将待办顺延至明日：「${task.title}」`, [
        taskToSnapshot(task, '手势延后')
      ]);
    } else if (action === 'planning') {
      handleMoveToPlanning(task.id);
      recordOperation('gesture_organize', '移至规划', `将待办移至长期规划：「${task.title}」`, [
        taskToSnapshot(task, '移至规划')
      ]);
    }
  };

  const [externalCompanionAction, setExternalCompanionAction] = useState<{ preset: CompanionActionPreset; seq: number } | null>(null);
  const [skillAttackPayload, setSkillAttackPayload] = useState<SkillAttackPayload | null>(null);
  const [isTaskListHit, setIsTaskListHit] = useState(false);
  const isSkillAttackRunningRef = useRef(false);
  const lastMetronomeDexRef = useRef<number | null>(null);
  const rollMetronomeTarget = (): MetronomeRolledSkill => {
    const pool = METRONOME_CANDIDATES.filter((c) => c.dexId !== lastMetronomeDexRef.current);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || METRONOME_CANDIDATES[0];
    lastMetronomeDexRef.current = chosen.dexId;
    return chosen;
  };
  const tasksRef = useRef<TaskItem[]>(tasks);
  useEffect(() => {
    tasksRef.current = tasks;
  }, [tasks]);

  // Automatic Recurring Tasks Flow Reconciliation (on mount, tab focus, and every 10 minutes)
  const runRecurringFlowReconcile = useCallback(() => {
    const nowMs = Date.now();
    const tzOffset = getLocalTzOffsetMinutes();
    const current = tasksRef.current;
    if (!current || current.length === 0) return;

    const { tasks: reconciled, flowedTasks, missedRecords } = reconcileRecurringTasksFlow(current, nowMs, tzOffset);
    if (flowedTasks.length > 0 || missedRecords.length > 0) {
      const merged = missedRecords.length > 0 ? [...reconciled, ...missedRecords] : reconciled;
      setTasks(merged);
      if (cloudStatus.isConfigured && currentUser) {
        for (const f of flowedTasks) {
          syncTaskToCloud(f.task);
        }
        for (const m of missedRecords) {
          syncTaskToCloud(m);
        }
      }
      if (flowedTasks.length > 0) {
        recordOperation(
          'recurring_flow',
          '循环任务自动流转',
          `共有 ${flowedTasks.length} 项循环待办已按周期窗口自动流转分类`,
          flowedTasks.map(f => taskToSnapshot(f.task, `${f.from} → ${f.to}`))
        );
      }
      if (missedRecords.length > 0) {
        const firstMissed = missedRecords[0];
        showToast(
          `有 ${missedRecords.length} 次往期循环任务（如「${firstMissed.title}」）未完成，已记为未办并结转至最新周期`,
          '查看日历',
          () => setActiveView('轨迹'),
          4500
        );
      } else if (flowedTasks.length > 0) {
        const first = flowedTasks[0];
        showToast(
          flowedTasks.length === 1
            ? `循环任务「${first.task.title}」已自动流转至「${first.to}」`
            : `${flowedTasks.length} 项循环任务已按周期自动流转`,
          '查看',
          () => setActiveView(first.to),
          4000
        );
      }
    }
  }, [cloudStatus.isConfigured, currentUser, showToast]);

  useEffect(() => {
    runRecurringFlowReconcile();
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        runRecurringFlowReconcile();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    const intervalId = setInterval(runRecurringFlowReconcile, 10 * 60_000);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      clearInterval(intervalId);
    };
  }, [runRecurringFlowReconcile]);

  // Fetch single-shot AI batch organize plan for preview modal
  const fetchAiOrganizePlan = useCallback(async () => {
    if (organizeAbortRef.current) {
      organizeAbortRef.current.abort();
    }
    const controller = new AbortController();
    organizeAbortRef.current = controller;

    setIsOrganizeLoading(true);
    setOrganizeError(null);
    setOrganizePlan(null);

    try {
      const plan = await requestAiOrganizePlan(tasksRef.current, {
        provider: settings.aiProvider,
        geminiApiKey: settings.geminiApiKey,
        geminiModel: settings.geminiModel,
        llmBaseUrl: settings.llmBaseUrl,
        llmApiKey: settings.llmApiKey,
        llmModel: settings.llmModel,
        apiKey: settings.jevApiKey,
        endpoint: settings.jevEndpoint,
        signal: controller.signal
      });
      if (!controller.signal.aborted) {
        setOrganizePlan(plan);
      }
    } catch (err: any) {
      if (err?.name === 'AbortError' || controller.signal.aborted) return;
      console.warn('[AI Organize Plan Error]:', err);
      setOrganizeError(err?.message || 'AI 整理分析失败，请检查网络或模型配置');
    } finally {
      if (!controller.signal.aborted) {
        setIsOrganizeLoading(false);
      }
    }
  }, [
    settings.aiProvider,
    settings.geminiApiKey,
    settings.geminiModel,
    settings.llmBaseUrl,
    settings.llmApiKey,
    settings.llmModel,
    settings.jevApiKey,
    settings.jevEndpoint
  ]);

  const handleOpenOrganizeModal = useCallback(() => {
    setIsOrganizeConfirmOpen(true);
    void fetchAiOrganizePlan();
  }, [fetchAiOrganizePlan]);

  const handleCloseOrganizeModal = useCallback(() => {
    if (organizeAbortRef.current) {
      organizeAbortRef.current.abort();
      organizeAbortRef.current = null;
    }
    setIsOrganizeConfirmOpen(false);
  }, []);

  // Pure helper: apply selected AI organize actions and re-rank by latest priority
  const buildOrganizedTasks = (
    prevTasks: TaskItem[],
    selectedActions: OrganizeActionItem[]
  ): { finalTasks: TaskItem[]; affectedSnapshots: TaskSnapshot[] } => {
    const now = Date.now();
    const actionMap = new Map<string, OrganizeActionItem>();
    selectedActions.forEach(item => {
      if (item.action !== 'keep') {
        actionMap.set(item.taskId, item);
      }
    });

    const actionSnapshotTag: Record<string, string> = {
      promote_today: 'AI 升入即刻',
      reschedule: 'AI 智能改期',
      archive_planning: 'AI 沉淀规划',
      suggest_cleanup: 'AI 建议清理'
    };

    const affectedSnapshots: TaskSnapshot[] = [];

    const mapped = prevTasks.map(t => {
      const act = actionMap.get(t.id);
      if (!act) return t;

      let updated: TaskItem = { ...t, updatedAt: now };

      if (act.action === 'promote_today') {
        updated = {
          ...updated,
          category: act.newCategory || '即刻完成',
          urgencyScore:
            typeof act.newUrgencyScore === 'number'
              ? act.newUrgencyScore
              : Math.max(t.urgencyScore || 0.7, 0.85),
          dueDate: act.newDueDate ?? t.dueDate,
          dueDateIso: act.newDueDateIso ?? t.dueDateIso,
          dueTimestamp: act.newDueTimestamp ?? t.dueTimestamp,
          isStale: false,
          cleanupSuggested: false,
          cleanupReason: undefined
        };
      } else if (act.action === 'reschedule') {
        updated = {
          ...updated,
          category: act.newCategory || t.category,
          urgencyScore:
            typeof act.newUrgencyScore === 'number' ? act.newUrgencyScore : t.urgencyScore,
          dueDate: act.newDueDate ?? t.dueDate,
          dueDateIso: act.newDueDateIso ?? t.dueDateIso,
          dueTimestamp: act.newDueTimestamp ?? t.dueTimestamp,
          isStale: false,
          cleanupSuggested: false,
          cleanupReason: undefined
        };
      } else if (act.action === 'archive_planning') {
        updated = {
          ...updated,
          category: act.newCategory || '规划待办',
          urgencyScore:
            typeof act.newUrgencyScore === 'number'
              ? act.newUrgencyScore
              : Math.min(t.urgencyScore || 0.3, 0.35),
          dueDate: act.newDueDate ?? t.dueDate,
          dueDateIso: act.newDueDateIso ?? t.dueDateIso,
          dueTimestamp: act.newDueTimestamp ?? t.dueTimestamp,
          isStale: true,
          cleanupSuggested: false,
          cleanupReason: act.reason || t.cleanupReason
        };
      } else if (act.action === 'suggest_cleanup') {
        updated = {
          ...updated,
          category: act.newCategory || t.category,
          urgencyScore:
            typeof act.newUrgencyScore === 'number' ? act.newUrgencyScore : t.urgencyScore,
          isStale: true,
          cleanupSuggested: true,
          cleanupReason: act.reason || 'AI 建议清理或归档'
        };
      }

      affectedSnapshots.push(
        taskToSnapshot(updated, actionSnapshotTag[act.action] || 'AI 智能整理')
      );
      return updated;
    });

    const categoryWeight: Record<TaskCategory, number> = {
      '即刻完成': 3,
      '近期完成': 2,
      '规划待办': 1
    };

    const finalTasks = [...mapped].sort((a, b) => {
      if (a.completed !== b.completed) return a.completed ? 1 : -1;
      const catDiff = categoryWeight[b.category] - categoryWeight[a.category];
      if (catDiff !== 0) return catDiff;
      const uDiff = (b.urgencyScore || 0) - (a.urgencyScore || 0);
      if (uDiff !== 0) return uDiff;
      if (a.dueTimestamp && b.dueTimestamp) return a.dueTimestamp - b.dueTimestamp;
      if (a.dueTimestamp) return -1;
      if (b.dueTimestamp) return 1;
      return b.createdAt - a.createdAt;
    });

    if (affectedSnapshots.length === 0) {
      finalTasks
        .filter(t => !t.completed)
        .slice(0, 5)
        .forEach((t, idx) => {
          affectedSnapshots.push(taskToSnapshot(t, `优先级重排 第${idx + 1}位`));
        });
    }

    return { finalTasks, affectedSnapshots };
  };

  // Atomically apply user-confirmed AI organize actions
  const applyAiOrganizePlan = (
    selectedActions: OrganizeActionItem[],
    plan: OrganizePlanResponse | null,
    skillLabel?: string
  ) => {
    const appliedCount = selectedActions.filter(a => a.action !== 'keep').length;
    const { finalTasks, affectedSnapshots } = buildOrganizedTasks(
      tasksRef.current,
      selectedActions
    );

    setTasks(prev => buildOrganizedTasks(prev, selectedActions).finalTasks);

    if (cloudStatus.isConfigured && currentUser) {
      batchSyncTasksToCloud(finalTasks);
    }

    const desc =
      appliedCount > 0
        ? `AI 智能整理：已应用 ${appliedCount} 项变更并按最新权重重排`
        : 'AI 智能整理：已按最新紧迫度与截止时间重排待办';

    const logItem = recordOperation(
      'jev_auto_organize',
      'Cherry AI 智能整理',
      plan?.adviceSummary ? `${desc}（${plan.adviceSummary}）` : desc,
      affectedSnapshots
    );

    const toastText =
      appliedCount > 0
        ? skillLabel
          ? `${skillLabel}完成：已应用 ${appliedCount} 项 AI 整理`
          : `AI 智能整理完成：已应用 ${appliedCount} 项变更`
        : skillLabel
          ? `${skillLabel}完成：已按优先级重排待办`
          : '已按最新优先级完成待办重排';

    showToast(
      toastText,
      '查看任务清单',
      () => {
        setSnapshotModalData({
          isOpen: true,
          title: 'Cherry AI 智能整理清单',
          description: logItem.description,
          timestamp: logItem.timestamp,
          tasks: logItem.taskSnapshots
        });
      },
      5000
    );
  };

  const collectSkillAttackGeometry = () => {
    const ballEl = document.getElementById('floating-companion-ball');
    const stageEl = document.getElementById('cherry-task-list-stage');
    const ballRect = ballEl?.getBoundingClientRect();
    const stageRect = stageEl?.getBoundingClientRect();

    const origin = ballRect
      ? { x: ballRect.left + ballRect.width / 2, y: ballRect.top + ballRect.height / 2 }
      : { x: window.innerWidth - 64, y: window.innerHeight / 2 };

    const target = stageRect
      ? { x: stageRect.left, y: stageRect.top, width: stageRect.width, height: stageRect.height }
      : {
          x: Math.max(16, window.innerWidth / 2 - 260),
          y: 120,
          width: Math.min(520, window.innerWidth - 32),
          height: 420,
        };

    const cardRects = Array.from(document.querySelectorAll('[data-task-card="true"]'))
      .map((el) => el.getBoundingClientRect())
      .filter((r) => r.width > 0 && r.height > 0)
      .slice(0, 6)
      .map((r) => ({ x: r.left, y: r.top, width: r.width, height: r.height }));

    return { origin, target, cardRects };
  };

  const launchSyncedSkillVfx = (onImpactOrganize?: (label: string) => void) => {
    if (isSkillAttackRunningRef.current || !isActiveSkinUnlocked || !activeSkin.dexId || !activeSkin.skillName) {
      return false;
    }
    isSkillAttackRunningRef.current = true;
    const isMetronome = activeSkin.dexId === 175;
    const metronomeTarget = isMetronome ? rollMetronomeTarget() : undefined;
    const dexId = activeSkin.dexId;
    const petName = activeSkin.name;
    const skillName = activeSkin.skillName;
    const accentColor = activeSkin.accentColor || '#EAB308';

    const label = metronomeTarget
      ? `${petName}施放「${skillName} → ${metronomeTarget.skillName}」`
      : `${petName}施放「${skillName}」`;

    // 蓄力动作立即启动，伴随语音起手
    setExternalCompanionAction({ preset: 'skill', seq: Date.now() });

    const fireVisualBurst = () => {
      const { origin, target, cardRects } = collectSkillAttackGeometry();
      const seq = Date.now();
      setExternalCompanionAction({ preset: 'skill', seq });
      setSkillAttackPayload({
        id: seq,
        dexId,
        petName,
        skillName,
        skillKey: activeSkin.skillKey,
        accentColor,
        origin,
        target,
        cardRects,
        metronomeTarget,
      });

      const hitDelay = isMetronome ? 780 : onImpactOrganize ? 520 : 360;
      setTimeout(() => {
        setIsTaskListHit(true);
        setTimeout(() => setIsTaskListHit(false), 380);
      }, hitDelay);

      if (onImpactOrganize) {
        setTimeout(() => {
          onImpactOrganize(label);
        }, isMetronome ? 920 : 680);
      }

      setTimeout(() => {
        setSkillAttackPayload(null);
        isSkillAttackRunningRef.current = false;
      }, isMetronome ? 1900 : 1500);
    };

    if (isMetronome && metronomeTarget) {
      playPokemonSkillSound(dexId);
      setTimeout(() => {
        playPokemonSkillWithSyncCue(metronomeTarget.dexId, fireVisualBurst);
      }, 420);
    } else {
      playPokemonSkillWithSyncCue(dexId, fireVisualBurst);
    }
    return true;
  };

  const triggerSkillShowcase = () => {
    launchSyncedSkillVfx();
  };

  const handleConfirmAiOrganize = (
    selectedActions: OrganizeActionItem[],
    plan: OrganizePlanResponse | null
  ) => {
    setIsOrganizeConfirmOpen(false);
    if (isSkillAttackRunningRef.current) {
      applyAiOrganizePlan(selectedActions, plan);
      return;
    }

    const launched = launchSyncedSkillVfx((label) => {
      applyAiOrganizePlan(selectedActions, plan, label);
    });
    if (launched) return;

    applyAiOrganizePlan(selectedActions, plan);
  };

  // Companion popover organize trigger opens the AI preview & checkbox confirmation modal
  const handleCompanionTriggerOrganize = (_options: OrganizeOptions) => {
    handleOpenOrganizeModal();
  };

  // Reset to initial onboarding guide tasks
  const handleResetSampleData = () => {
    if (window.confirm('是否重置为新手引导待办？')) {
      const guideTasks = getOnboardingTasks();
      setTasks(guideTasks);
      if (cloudStatus.isConfigured && currentUser) {
        batchSyncTasksToCloud(guideTasks);
      }
      showToast('已重置为新手引导待办');
    }
  };

  // Quick cycle theme
  const handleCycleTheme = () => {
    const currentIndex = THEMES.findIndex(t => t.id === settings.theme);
    const nextTheme = THEMES[(currentIndex + 1) % THEMES.length];
    handleSaveSettings({ ...settings, theme: nextTheme.id });
    showToast(`已切换至${nextTheme.label}主题`, undefined, undefined, 1400);
  };

  // Manual trigger cloud sync
  const handleManualCloudSync = async () => {
    await refreshTasksFromCloud();
  };

  // Filter tasks by active category and search/tags (exclude uncompleted missed/skipped recurrence history from active list)
  const filteredTasks = useMemo(() => {
    return tasks.filter(t => {
      if (t.isRecurrenceHistory && !t.completed) return false;
      if (filterTag && !t.tags.includes(filterTag)) return false;
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        return t.title.toLowerCase().includes(query) || t.tags.some(tag => tag.toLowerCase().includes(query));
      }
      return true;
    });
  }, [tasks, filterTag, searchQuery]);

  // Tasks in current active view
  const currentViewTasks = useMemo(() => {
    if (activeView === '全部事项' || activeView === '轨迹') return filteredTasks;
    return filteredTasks.filter(t => t.category === activeView);
  }, [filteredTasks, activeView]);

  // Batch Selection & Operations Handlers
  const handleToggleBatchMode = useCallback(() => {
    setIsBatchMode(prev => {
      const next = !prev;
      if (!next) setSelectedTaskIds(new Set());
      return next;
    });
  }, []);

  const handleToggleSelectTask = useCallback((id: string) => {
    setSelectedTaskIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }, []);

  const handleSelectAll = useCallback(() => {
    const pendingIds = currentViewTasks.filter(t => !t.completed).map(t => t.id);
    setSelectedTaskIds(new Set(pendingIds));
  }, [currentViewTasks]);

  const handleClearSelection = useCallback(() => {
    setSelectedTaskIds(new Set());
  }, []);

  const handleBatchComplete = useCallback(() => {
    if (selectedTaskIds.size === 0) return;
    const selectedList = tasks.filter(t => selectedTaskIds.has(t.id));
    const count = selectedList.length;

    // 触发悬浮球美味吞食动效与饱餐冲刺
    setAnimalChompingTarget('complete');
    const activeDexId = isActiveSkinUnlocked ? activeSkin.dexId : undefined;
    playPokemonFeedSound(activeDexId);
    if (!hasPokemonFeedSound(activeDexId)) {
      playCherryCompletionChime();
    } else {
      setTimeout(() => playCherryCompletionChime(), 450);
    }
    setTimeout(() => {
      setAnimalChompingTarget(null);
    }, 900);

    recordOperation(
      'task_complete',
      '批量完成待办',
      `批量完成了 ${count} 项待办`,
      selectedList.map(t => taskToSnapshot({ ...t, completed: true }, '批量标记完成'))
    );

    const now = Date.now();
    setTasks(prev => {
      const updated = prev.map(t => {
        if (selectedTaskIds.has(t.id)) {
          return {
            ...t,
            completed: true,
            completedAt: now,
            updatedAt: now
          };
        }
        return t;
      });
      if (cloudStatus.isConfigured && currentUser) {
        batchSyncTasksToCloud(updated);
      }
      return updated;
    });

    const newlyCompletedTasks = selectedList.filter(t => !t.completed);
    const newlyCompletedIds = newlyCompletedTasks.map(t => t.id);
    const { newlyReachedTiers } = pokemonUnlockService.recordBatchTaskCompletions(newlyCompletedIds);
    const xpResult =
      isActiveSkinUnlocked && newlyCompletedTasks.length > 0
        ? pokemonProgressionService.awardBatchTaskXp(activeSkin.id, newlyCompletedTasks)
        : null;

    if (newlyReachedTiers.length > 0) {
      notifyUnlockedTierReached(newlyReachedTiers);
    } else if (xpResult) {
      handleXpFeedback(xpResult);
    } else {
      showToast(`已批量完成 ${count} 项待办，浮窗伴侣已接收投喂`);
    }
    setSelectedTaskIds(new Set());
    setIsBatchMode(false);
  }, [selectedTaskIds, tasks, cloudStatus.isConfigured, currentUser, showToast, notifyUnlockedTierReached, isActiveSkinUnlocked, activeSkin.dexId]);

  const handleBatchDefer = useCallback(() => {
    if (selectedTaskIds.size === 0) return;
    const selectedList = tasks.filter(t => selectedTaskIds.has(t.id));
    const count = selectedList.length;
    const ONE_DAY = 24 * 3600 * 1000;
    const now = Date.now();

    recordOperation(
      'task_defer',
      '批量延后待办',
      `批量延后了 ${count} 项待办至明日`,
      selectedList.map(t => taskToSnapshot(t, '批量延后'))
    );

    setTasks(prev => {
      const updated = prev.map(t => {
        if (selectedTaskIds.has(t.id)) {
          const nextCategory: TaskCategory = t.category === '即刻完成' ? '近期完成' : '规划待办';
          const nextDueDate = t.category === '即刻完成' ? '明天处理' : '稍后规划';
          const nextIso = new Date(now + ONE_DAY).toISOString();
          return {
            ...t,
            category: nextCategory,
            dueDate: nextDueDate,
            dueDateIso: nextIso,
            isStale: false,
            updatedAt: now
          };
        }
        return t;
      });
      if (cloudStatus.isConfigured && currentUser) {
        batchSyncTasksToCloud(updated);
      }
      return updated;
    });

    showToast(`已批量将 ${count} 项待办顺延至明日`);
    setSelectedTaskIds(new Set());
    setIsBatchMode(false);
  }, [selectedTaskIds, tasks, cloudStatus.isConfigured, currentUser, showToast]);

  const handleBatchDelete = useCallback(() => {
    if (selectedTaskIds.size === 0) return;
    const selectedList = tasks.filter(t => selectedTaskIds.has(t.id));
    const count = selectedList.length;

    recordOperation(
      'task_delete',
      '批量删除待办',
      `批量删除了 ${count} 项待办`,
      selectedList.map(t => taskToSnapshot(t, '已批量删除'))
    );

    setTasks(prev => {
      const remaining = prev.filter(t => !selectedTaskIds.has(t.id));
      if (cloudStatus.isConfigured && currentUser) {
        selectedList.forEach(t => deleteTaskFromCloud(t.id));
      }
      return remaining;
    });

    showToast(`已成功删除 ${count} 项待办`);
    setSelectedTaskIds(new Set());
    setIsBatchMode(false);
  }, [selectedTaskIds, tasks, cloudStatus.isConfigured, currentUser, showToast]);

  // Collect all unique tags for quick filter chips
  const allTags = useMemo(() => {
    const tagsSet = new Set<string>();
    tasks.forEach(t => t.tags.forEach(tag => tagsSet.add(tag)));
    return Array.from(tagsSet);
  }, [tasks]);

  const isCompactMode = settings.widgetWidth === 'compact';
  const currentThemeObj = THEMES.find(t => t.id === settings.theme) || THEMES[0];

  const renderThemeIcon = (iconKey: ThemeIconKey) => {
    switch (iconKey) {
      case 'moon':
        return <Moon className="w-4 h-4 stroke-[1.65]" />;
      case 'sun':
        return <Sun className="w-4 h-4 stroke-[1.65]" />;
      case 'sunrise':
        return <Sunrise className="w-4 h-4 stroke-[1.65]" />;
      case 'cloud':
        return <Cloud className="w-4 h-4 stroke-[1.65]" />;
    }
  };

  // Task category tabs for main task section
  const taskCategoryTabs = useMemo(() => {
    const activePending = tasks.filter(t => !t.completed && !t.isRecurrenceHistory);
    return [
      {
        view: '即刻完成' as ActiveView,
        label: '即刻完成',
        icon: <Zap className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-amber)]" />,
        count: activePending.filter(t => t.category === '即刻完成').length
      },
      {
        view: '近期完成' as ActiveView,
        label: '近期完成',
        icon: <CalendarDays className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-sky)]" />,
        count: activePending.filter(t => t.category === '近期完成').length
      },
      {
        view: '规划待办' as ActiveView,
        label: '规划待办',
        icon: <Compass className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-indigo)]" />,
        count: activePending.filter(t => t.category === '规划待办').length
      },
      {
        view: '全部事项' as ActiveView,
        label: '全部事项',
        icon: <Layers className="w-3.5 h-3.5 stroke-[1.65] text-[var(--accent-emerald)]" />,
        count: activePending.length
      }
    ];
  }, [tasks]);

  return (
    <div 
      className="min-h-screen flex flex-col items-center justify-start py-2.5 sm:py-6 px-2 sm:px-4 relative overflow-x-hidden transition-colors duration-250"
      style={{ backgroundColor: 'var(--bg-app)', color: 'var(--text-main)' }}
    >
      {/* Main Container */}
      <div
        className={`w-full transition-all duration-300 ${
          isCompactMode ? 'max-w-[420px]' : 'max-w-xl'
        }`}
      >
        {/* iOS 18 Minimalist Sticky Frosted Header */}
        <header className="ios-glass sticky top-0 z-30 rounded-t-2xl h-12 px-3.5 border-b-[0.5px] border-[var(--border-hairline)] flex items-center justify-between select-none">
          {/* Left Cluster: Drawer & View Switcher */}
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsDrawerOpen(true)}
              className="w-[30px] h-[30px] rounded-[10px] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title="打开侧边抽屉（标签管理、设置）"
            >
              <Menu className="w-4 h-4 stroke-[1.65]" />
            </button>

            <button
              type="button"
              onClick={() => {
                if (activeView === '轨迹') {
                  setActiveView(lastTaskCategory || '即刻完成');
                } else {
                  setLastTaskCategory(activeView);
                  setActiveView('轨迹');
                }
              }}
              className="w-[30px] h-[30px] rounded-[10px] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] flex items-center justify-center transition-all active:scale-90 shrink-0 cursor-pointer"
              title={activeView === '轨迹' ? '切换至任务列表' : '切换至轨迹页面（日历与热点）'}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeView === '轨迹' ? 'view-list' : 'view-calendar'}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  exit={{ scale: 0.7, opacity: 0 }}
                  transition={{ duration: 0.14 }}
                  className="flex items-center justify-center"
                >
                  {activeView === '轨迹' ? (
                    <ListTodo className="w-4 h-4 stroke-[1.65] text-[var(--accent-amber)]" />
                  ) : (
                    <Calendar className="w-4 h-4 stroke-[1.65] text-[var(--accent-indigo)]" />
                  )}
                </motion.div>
              </AnimatePresence>
            </button>
          </div>

          {/* Right Cluster: Theme Cycle & User Account Capsule */}
          <div className="flex items-center gap-1.5 shrink-0 relative">
            <button
              type="button"
              onClick={handleCycleTheme}
              className="w-[30px] h-[30px] rounded-[10px] bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-main)] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
              title={`切换主题（当前: ${currentThemeObj.label}，点击切换下一个）`}
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={currentThemeObj.id}
                  initial={{ opacity: 0, scale: 0.75, rotate: -12 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 0.75, rotate: 12 }}
                  transition={{ duration: 0.15 }}
                  className="flex items-center justify-center"
                >
                  {renderThemeIcon(currentThemeObj.icon)}
                </motion.div>
              </AnimatePresence>
            </button>

            <div ref={userDropdownRef} className="relative">
              {currentUser ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setIsUserDropdownOpen(prev => !prev);
                    }}
                    className={`h-[30px] px-2.5 rounded-full border-[0.5px] flex items-center gap-1.5 transition-colors text-xs shrink-0 cursor-pointer ${
                      isUserDropdownOpen
                        ? 'bg-[var(--chip-hover)] border-[var(--border-medium)]'
                        : 'bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] border-[var(--border-hairline)]'
                    }`}
                    title={`当前用户: ${currentUser.username} (点击查看详情与账号操作)`}
                  >
                    <span className="w-[18px] h-[18px] rounded-full bg-[var(--accent-emerald)]/18 text-[var(--accent-emerald)] font-semibold text-[10px] flex items-center justify-center shrink-0">
                      {currentUser.username.charAt(0).toUpperCase()}
                    </span>
                    <span className="max-w-[60px] sm:max-w-[88px] truncate text-[11px] font-medium text-[var(--text-main)]">
                      {currentUser.username}
                    </span>
                    <ChevronDown className={`w-3 h-3 stroke-[1.65] opacity-60 transition-transform duration-200 ${
                      isUserDropdownOpen ? 'rotate-180' : ''
                    }`} />
                  </button>

                  <AnimatePresence>
                    {isUserDropdownOpen && (
                      <>
                        <div
                          className="fixed inset-0 z-40"
                          onClick={() => setIsUserDropdownOpen(false)}
                        />
                        <motion.div
                          variants={SHEET_VARIANTS}
                          initial="hidden"
                          animate="visible"
                          exit="exit"
                          className="ios-glass absolute right-0 top-full mt-1.5 w-52 rounded-[18px] p-2 z-50"
                          style={{ boxShadow: 'var(--shadow-sheet)' }}
                        >
                          <div className="flex items-center gap-2.5 px-2 py-1.5 border-b-[0.5px] border-[var(--border-hairline)] pb-2 mb-1.5">
                            <div className="w-8 h-8 rounded-full bg-[var(--accent-emerald)]/18 border-[0.5px] border-[var(--accent-emerald)]/30 text-[var(--accent-emerald)] font-semibold text-sm flex items-center justify-center shrink-0">
                              {currentUser.username.charAt(0).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[var(--text-main)] truncate">
                                {currentUser.username}
                              </div>
                              <div className="text-[10px] text-[var(--accent-emerald)] flex items-center gap-1 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-emerald)]" />
                                <span>云端已实时同步</span>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-0.5">
                            <button
                              type="button"
                              onClick={() => {
                                setIsUserDropdownOpen(false);
                                setIsAuthModalOpen(true);
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[10px] flex items-center gap-2 text-xs text-[var(--text-sub)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] transition-colors cursor-pointer"
                            >
                              <LogIn className="w-3.5 h-3.5 stroke-[1.65] opacity-75" />
                              <span>切换账号 / 登录新账号</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setIsUserDropdownOpen(false);
                                handleLogout();
                                showToast('已安全退出登录');
                              }}
                              className="w-full px-2.5 py-1.5 rounded-[10px] flex items-center gap-2 text-xs text-[var(--accent-cherry)] hover:bg-[var(--accent-cherry-subtle)] transition-colors cursor-pointer"
                            >
                              <LogOut className="w-3.5 h-3.5 stroke-[1.65] opacity-85" />
                              <span>退出登录</span>
                            </button>
                          </div>
                        </motion.div>
                      </>
                    )}
                  </AnimatePresence>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsAuthModalOpen(true)}
                  className="h-[30px] px-2.5 rounded-full bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] border-[0.5px] border-[var(--border-hairline)] flex items-center gap-1.5 transition-colors text-xs text-[var(--text-main)] shrink-0 cursor-pointer"
                  title="登录后可跨设备云同步待办事项"
                >
                  <User className="w-3.5 h-3.5 stroke-[1.65] text-[var(--text-sub)]" />
                  <span className="text-[11px] font-medium">登录</span>
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Body */}
        <motion.main
          id="cherry-task-list-stage"
          animate={
            isTaskListHit
              ? { y: activeSkin.dexId === 54 ? -6 : 0, scale: 0.992 }
              : { y: 0, scale: 1 }
          }
          transition={{ duration: 0.22, ease: 'easeOut' }}
          className="rounded-b-2xl p-3.5 sm:p-4 pt-3 pb-24 min-h-[540px] relative overflow-hidden border-x-[0.5px] border-b-[0.5px] border-[var(--border-hairline)]"
          style={{ backgroundColor: 'var(--bg-canvas-elevated)', boxShadow: 'var(--shadow-sheet)' }}
        >
          {/* iOS Segmented Control */}
          {activeView !== '轨迹' && (
            <div className="p-[3px] rounded-[12px] bg-[var(--chip-bg)] border-[0.5px] border-[var(--border-hairline)] flex items-center relative mb-3 select-none w-full">
              {taskCategoryTabs.map((tab) => {
                const isActive = activeView === tab.view;
                return (
                  <button
                    key={tab.view}
                    type="button"
                    onClick={() => {
                      setActiveView(tab.view);
                      setLastTaskCategory(tab.view);
                    }}
                    title={`${tab.label} (${tab.count}项待办)`}
                    className={`relative flex-1 min-w-0 h-7 px-1 rounded-[9px] text-[11px] sm:text-[12px] tracking-[-0.01em] flex items-center justify-center gap-1 transition-colors cursor-pointer ${
                      isActive
                        ? 'text-[var(--text-main)] font-semibold'
                        : 'text-[var(--text-sub)] hover:text-[var(--text-main)] font-medium'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="category-segment-pill"
                        transition={SPRING_SNAPPY}
                        className="absolute inset-0 rounded-[9px] bg-[var(--bg-card)] shadow-[var(--shadow-card)] border-[0.5px] border-[var(--border-hairline)]"
                      />
                    )}
                    <span className="relative z-10 shrink-0">{tab.icon}</span>
                    <span className="relative z-10 whitespace-nowrap">{tab.label}</span>
                    <span
                      className={`relative z-10 tabular-nums text-[10px] px-1.5 py-[1px] rounded-full shrink-0 font-semibold ${
                        isActive
                          ? 'bg-[var(--accent-bg)] text-[var(--accent-fg)]'
                          : 'text-[var(--text-faint)]'
                      }`}
                    >
                      {tab.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {/* Active Tag Filter Indicator */}
          {filterTag && (
            <div className="mb-3 px-2.5 py-1.5 rounded-[10px] bg-[var(--bg-card)] border-[0.5px] border-[var(--border-hairline)] shadow-[var(--shadow-card)] flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-[var(--text-sub)]">
                <span>当前标签过滤:</span>
                <span className="font-semibold text-[var(--text-main)]">#{filterTag}</span>
              </span>
              <button
                type="button"
                onClick={() => setFilterTag(null)}
                className="inline-flex items-center gap-1 text-[11px] text-[var(--text-faint)] hover:text-[var(--text-main)] transition-colors cursor-pointer"
              >
                <span>清除筛选</span>
                <X className="w-3 h-3 stroke-[1.65]" />
              </button>
            </div>
          )}

          {/* Calendar & Reports View OR Single Active Category View */}
          <div className="mt-1">
            {activeView === '轨迹' ? (
              <CalendarReportsView
                tasks={tasks}
                theme={settings.theme}
                onSelectCategory={(cat) => setActiveView(cat)}
                onUpdateTask={handleUpdateTask}
              />
            ) : (
              <TaskSection
                category={activeView}
                tasks={currentViewTasks}
                activeGestureTaskId={gestureData?.task?.id || null}
                isBatchMode={isBatchMode}
                selectedTaskIds={selectedTaskIds}
                onToggleBatchMode={handleToggleBatchMode}
                onToggleSelectTask={handleToggleSelectTask}
                onSelectAll={handleSelectAll}
                onClearSelection={handleClearSelection}
                onBatchComplete={handleBatchComplete}
                onBatchDefer={handleBatchDefer}
                onBatchDelete={handleBatchDelete}
                onToggleComplete={handleToggleComplete}
                onUpdateTask={handleUpdateTask}
                onDeleteTask={handleDeleteTask}
                onMoveToPlanning={handleMoveToPlanning}
                onDeferTask={handleDeferTask}
                onSkipRecurring={handleSkipRecurringTask}
                onStartGesture={handleStartGesture}
                onStartCherryClock={handleStartCherryClock}
              />
            )}
          </div>
        </motion.main>
      </div>

      {/* Floating Bottom Input Bar with Voice-to-Text (长按拖拽樱桃时淡出，在轨迹只读视图下隐藏) */}
      {activeView !== '轨迹' && (
        <div className={`transition-opacity duration-200 ${gestureData ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
          <FloatingInputBar
            onAddTask={handleAddTask}
            onOpenBatchModal={(text) => {
              setBatchSplitInitialText(text || '');
              setIsBatchSplitModalOpen(true);
            }}
            isProcessing={isProcessing}
            apiKey={settings.jevApiKey}
            endpoint={settings.jevEndpoint}
            allowFallback={settings.allowFallback ?? false}
            aiConfig={{
              provider: settings.aiProvider,
              geminiApiKey: settings.geminiApiKey,
              geminiModel: settings.geminiModel,
              llmBaseUrl: settings.llmBaseUrl,
              llmApiKey: settings.llmApiKey,
              llmModel: settings.llmModel
            }}
            userTags={allTags}
            existingTasks={tasks}
          />
        </div>
      )}

      {/* 樱桃投喂手势调度层 (以常驻悬浮球为核心投喂目标) */}
      <TaskGestureOverlay
        gestureData={gestureData}
        onClose={() => {
          setGestureData(null);
          setAnimalActiveTarget('none');
          setAnimalChompingTarget(null);
        }}
        onAction={handleGestureAction}
        onTargetChange={setAnimalActiveTarget}
        onChompChange={setAnimalChompingTarget}
      />

      {/* Left Slide-out Category Drawer */}
      <CategoryDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        tasks={tasks}
        allTags={allTags}
        filterTag={filterTag}
        onSelectTag={setFilterTag}
        currentUser={currentUser}
        isCloudConfigured={cloudStatus.isConfigured}
        currentTheme={settings.theme || 'obsidian'}
        onSelectTheme={(theme) => handleSaveSettings({ ...settings, theme })}
        onOpenSettings={() => {
          setSettingsInitialTab('ai');
          setIsSettingsModalOpen(true);
        }}
        isCompactMode={isCompactMode}
        onToggleCompactMode={() => handleSaveSettings({ ...settings, widgetWidth: isCompactMode ? 'standard' : 'compact' })}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenOperationLogs={() => setIsLogModalOpen(true)}
        onOpenBatchSplit={() => {
          setBatchSplitInitialText('');
          setIsBatchSplitModalOpen(true);
        }}
        onOpenShortcuts={() => setIsShortcutModalOpen(true)}
        onResetSampleData={handleResetSampleData}
        staleCount={analysis.cleanupList.length}
      />

      {/* 浮窗伴侣核心悬浮球与能量吸收枢纽 */}
      <FloatingProgressWidget
        tasks={tasks}
        adviceSummary={analysis.adviceSummary}
        overdueCount={analysis.overdueCount}
        staleCount={analysis.cleanupList.length}
        rollForwardCount={rollForwardCandidates.length}
        isCompactMode={isCompactMode}
        onConfirmOrganize={handleCompanionTriggerOrganize}
        onOpenConfirmModal={handleOpenOrganizeModal}
        isGestureActive={!!gestureData}
        isMagnetized={animalActiveTarget === 'complete'}
        isChomping={animalChompingTarget === 'complete'}
        externalActionTrigger={externalCompanionAction}
        onPreviewSkillAttack={triggerSkillShowcase}
        onOpenStarterPicker={() => setIsStarterPickerOpen(true)}
        onOpenCompanionLibrary={openCompanionLibrary}
        onOpenEvolutionModal={(themeId) => setEvolutionModalThemeId(themeId)}
      />

      {/* 宝可梦清理任务溢出技能攻击特效层 */}
      <PokemonSkillAttackOverlay attack={skillAttackPayload} />

      {/* Jev Duplicate Detection Resolution Modal */}
      <JevDuplicateModal
        isOpen={isDuplicateModalOpen}
        duplicateInfo={duplicateData}
        onIgnore={handleIgnoreDuplicate}
        onAppendToExisting={handleAppendToExistingTask}
        onForceCreateNew={handleForceCreateNewTask}
        onClose={() => {
          setIsDuplicateModalOpen(false);
          setDuplicateData(null);
        }}
      />

      {/* Jev Batch Input & Auto-Split Modal */}
      <JevBatchSplitModal
        isOpen={isBatchSplitModalOpen}
        initialText={batchSplitInitialText}
        existingTasks={tasks}
        onConfirmBatch={handleConfirmBatch}
        onClose={() => {
          setIsBatchSplitModalOpen(false);
          setBatchSplitInitialText('');
        }}
      />

      {/* Global Toast Notification - Compact Frosted Glass Capsule with optional Action Button */}
      <AnimatePresence>
        {toastInfo && (
          <div className="fixed top-4 inset-x-3 z-[140] pointer-events-none flex justify-center">
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.95 }}
              transition={SPRING_SNAPPY}
              className="pointer-events-auto ios-glass max-w-full px-3.5 py-2 rounded-full flex items-center gap-2 select-none"
              style={{
                color: 'var(--text-main)',
                boxShadow: 'var(--shadow-sheet)'
              }}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-[var(--accent-emerald)] shrink-0" />
              <span className="text-xs font-medium leading-snug truncate min-w-0">{toastInfo.message}</span>
              {toastInfo.actionText && toastInfo.onAction && (
                <button
                  type="button"
                  onClick={() => {
                    toastInfo.onAction?.();
                    setToastInfo(null);
                  }}
                  className="shrink-0 whitespace-nowrap ml-0.5 px-2.5 py-1 rounded-full bg-[var(--accent-emerald)]/15 hover:bg-[var(--accent-emerald)]/25 text-[var(--accent-emerald)] text-[11px] font-semibold inline-flex items-center gap-0.5 transition-colors cursor-pointer"
                >
                  <span>{toastInfo.actionText}</span>
                  <ChevronRight className="w-3 h-3 stroke-[1.65] shrink-0" />
                </button>
              )}
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Other Modals */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        currentUser={currentUser}
        onAuthSuccess={handleAuthSuccess}
        onLogout={handleLogout}
      />

      {/* Jev AI Auto-Organize Preview & Confirmation Modal */}
      <JevOrganizeConfirmModal
        isOpen={isOrganizeConfirmOpen}
        onClose={handleCloseOrganizeModal}
        tasks={tasks}
        plan={organizePlan}
        isLoading={isOrganizeLoading}
        error={organizeError}
        onRetry={fetchAiOrganizePlan}
        onApplyPlan={handleConfirmAiOrganize}
      />

      {/* Global Operation Log History Modal */}
      <OperationLogModal
        isOpen={isLogModalOpen}
        onClose={() => setIsLogModalOpen(false)}
      />

      {/* Jev API Key Usage & Audit Modal */}
      <JevApiKeyUsageModal
        isOpen={isApiKeyUsageModalOpen}
        onClose={() => setIsApiKeyUsageModalOpen(false)}
        currentApiKey={settings.jevApiKey}
      />

      {/* Task Snapshot Drilldown Modal */}
      {snapshotModalData && (
        <TaskSnapshotModal
          isOpen={snapshotModalData.isOpen}
          onClose={() => setSnapshotModalData(prev => prev ? { ...prev, isOpen: false } : null)}
          title={snapshotModalData.title}
          description={snapshotModalData.description}
          timestamp={snapshotModalData.timestamp}
          tasks={snapshotModalData.tasks}
        />
      )}

      <ShortcutPluginModal
        isOpen={isShortcutModalOpen}
        onClose={() => setIsShortcutModalOpen(false)}
      />

      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
        isCloudConfigured={cloudStatus.isConfigured}
        onTriggerCloudSync={handleManualCloudSync}
        currentUser={currentUser}
        onOpenAuth={() => setIsAuthModalOpen(true)}
        onOpenApiKeyUsage={() => setIsApiKeyUsageModalOpen(true)}
        initialTab={settingsInitialTab}
        onOpenStarterPicker={() => setIsStarterPickerOpen(true)}
        onOpenEvolutionModal={(themeId) => setEvolutionModalThemeId(themeId)}
        onShowToast={(msg) => showToast(msg)}
      />

      {/* Pokémon Evolution Ceremony Modal */}
      <PokemonEvolutionModal
        isOpen={!!evolutionModalThemeId}
        themeId={evolutionModalThemeId}
        onClose={() => setEvolutionModalThemeId(null)}
        onEvolved={(res) => {
          if (res.ok && res.toStage) {
            showToast(
              `✨ 进化成功！${res.fromStage?.name} 已进化为「${res.toStage.name}」，领悟技能「${res.toSkill?.name}」！`,
              undefined,
              undefined,
              4200
            );
          }
        }}
      />

      {/* First-Entry Starter Pokemon Picker Modal */}
      <StarterPickerModal
        isOpen={isStarterPickerOpen}
        onClose={() => setIsStarterPickerOpen(false)}
        onUnlocked={(name) => showToast(`已选定初始宝可梦「${name}」，一起开启今日待办吧！`)}
      />

      {/* Immersive Cherry Clock Countdown Modal */}
      <CherryClockModal
        isOpen={isCherryModalOpen}
        task={cherryActiveTask}
        durationMinutes={settings.cherryDurationMinutes || 25}
        soundEnabled={settings.cherrySoundEnabled ?? true}
        theme={settings.theme}
        onClose={handleCloseCherryModal}
        onComplete={handleCherryClockComplete}
      />
    </div>
  );
}
