/**
 * Task and Jev model types for Jev Minimal Todo
 */

export type TaskCategory = '即刻完成' | '近期完成' | '规划待办';

export type ActiveView = '即刻完成' | '近期完成' | '规划待办' | '全部事项' | '轨迹';

export type CalendarViewMode = 'month' | 'week' | 'agenda';
export type ReportType = 'daily' | 'weekly';

export interface ActivityDayData {
  date: string; // YYYY-MM-DD
  count: number;
  completedCount: number;
  createdCount: number;
  tasks: TaskItem[];
  level: 0 | 1 | 2 | 3 | 4;
}

export interface CherrySubtask {
  id: string;
  taskId: string;
  title: string;
  durationMinutes: number;
  completedAt: number;
  autoCompleted: true;
}

export type AiProviderType = 'auto' | 'gemini' | 'openai-compatible' | 'jev';

export type GeminiModelId = 'gemini-3.5-flash-lite' | 'gemini-3.5-flash';

export type RecurrenceFrequency =
  | 'daily'
  | 'workdays'
  | 'weekends'
  | 'weekly'
  | 'monthly'
  | 'yearly';

export interface RecurrenceSetPos {
  nth: 1 | 2 | 3 | 4 | -1; // 第1-4个，或 -1=最后一个
  weekday: number; // 1=周一 .. 7=周日
}

export interface RecurrenceRule {
  frequency: RecurrenceFrequency;
  interval: number; // >= 1, e.g. 2 = 隔天/每两周/每两月; 3+monthly = 每季度
  byWeekdays?: number[]; // 1=周一 .. 7=周日
  byMonthDay?: number; // 1..31, or -1 for last day of month
  byMonth?: number; // 1..12 for yearly
  bySetPos?: RecurrenceSetPos; // e.g. 每月第1个周一, 每月最后一个周五
  timeOfDay?: string; // "HH:MM" 24-hour
  endType?: 'never' | 'until' | 'count';
  untilDate?: string; // "YYYY-MM-DD"
  maxCount?: number;
  completedCount?: number;
  anchorMode?: 'schedule' | 'completion'; // default 'schedule'; 'completion' = 完成后间隔N天
  label?: string;
  paused?: boolean;
}

export interface TaskItem {
  id: string;
  title: string;
  rawInput: string;
  category: TaskCategory;
  urgencyScore: number; // 0.0 to 1.0 from Jev score
  tags: string[]; // flomo-style tags e.g. ["工作", "方案"]
  dueDate?: string; // Human-friendly display string
  dueDateIso?: string; // Standard ISO string if available e.g. "2026-09-22T14:00:00+08:00"
  dueTimestamp?: number; // Concrete epoch millisecond timestamp e.g. 1790146800000
  completed: boolean;
  completedAt?: number;
  createdAt: number;
  updatedAt: number;
  notes?: string[]; // Supplemental notes/information added over time
  cherrySubtasks?: CherrySubtask[]; // 樱桃时钟到期后自动生成的只读子任务
  jevConfidence?: number;
  isEnriching?: boolean; // Optimistic placeholder awaiting async AI enrichment
  isStale?: boolean; // Jev flagged as stagnant / expired
  cleanupSuggested?: boolean;
  cleanupReason?: string;
  recurrence?: RecurrenceRule;
  recurrenceSeriesId?: string;
  recurrenceOccurrence?: number;
  isRecurrenceHistory?: boolean;
  recurrenceStatus?: 'completed' | 'missed' | 'skipped';
}

export interface JevDuplicateCheckResult {
  isDuplicate: boolean;
  matchedTask?: TaskItem;
  similarity: number; // 0.0 to 1.0
  reason: string;
}

export interface JevDecision {
  category: TaskCategory;
  urgencyScore: number;
  tags: string[];
  cleanTitle?: string;
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  durationMinutes?: number;
  freeWindowSummary?: string;
  confidence: number;
  rawJevAnswers?: Record<string, any>;
  source: string;
  provider?: string;
  model?: string;
  recurrence?: RecurrenceRule;
}

export interface JevCleanupItem {
  task: TaskItem;
  suggestedAction: 'archive' | 'defer' | 'bump' | 'keep';
  reason: string;
  confidence: number;
}

export type OrganizeActionType =
  | 'promote_today'
  | 'reschedule'
  | 'archive_planning'
  | 'suggest_cleanup'
  | 'keep';

export interface OrganizeActionItem {
  taskId: string;
  action: OrganizeActionType;
  newCategory?: TaskCategory;
  newUrgencyScore?: number;
  newDueDate?: string;
  newDueDateIso?: string;
  newDueTimestamp?: number;
  reason: string;
}

export interface OrganizeDuplicatePair {
  taskIdA: string;
  taskIdB: string;
  reason: string;
}

export interface OrganizePlanResponse {
  adviceSummary: string;
  actions: OrganizeActionItem[];
  duplicatePairs: OrganizeDuplicatePair[];
  source: string;
  provider: string;
  model?: string;
  durationMs: number;
}

import type { PokemonVoiceLocale } from './i18n/pokemonVoice';

export type AppTheme = 'obsidian' | 'paper' | 'sand' | 'mist';

export interface AppSettings {
  aiProvider?: AiProviderType;
  geminiApiKey?: string;
  geminiModel?: GeminiModelId;
  llmBaseUrl?: string;
  llmApiKey?: string;
  llmModel?: string;
  jevApiKey: string;
  jevEndpoint: string;
  autoCleanupEnabled: boolean;
  autoCleanupDays: number;
  widgetWidth: 'compact' | 'standard' | 'fluid';
  showCompleted: boolean;
  theme: AppTheme;
  cherryDurationMinutes?: number; // 樱桃时钟默认时长（分钟），默认25
  cherrySoundEnabled?: boolean;  // 樱桃时钟到期提示音，默认开启
  allowFallback?: boolean; // 是否允许降级到 Cherry 本地引擎（默认关闭）
  pokemonVoiceLocale?: PokemonVoiceLocale; // 宝可梦伴侣语音语言（默认日文原版 'ja'）
}
