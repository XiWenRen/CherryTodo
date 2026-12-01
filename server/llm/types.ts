/**
 * Shared types for pluggable structured-output LLM providers
 */

export type AiProviderType = 'auto' | 'gemini' | 'openai-compatible' | 'jev';

export type GeminiModelId = 'gemini-3.5-flash-lite' | 'gemini-3.5-flash';

export type EffectiveProvider = 'gemini' | 'openai-compatible' | 'jev' | 'fallback';

export interface StructuredTemporalIntent {
  mode: 'none' | 'exact_datetime' | 'exact_date_only' | 'relative_offset' | 'fuzzy_long_term';
  date?: string; // YYYY-MM-DD
  startTime?: string; // HH:MM (24h)
  endTime?: string; // HH:MM (24h)
  offsetMinutes?: number;
  preferredPeriod?: 'morning' | 'noon' | 'afternoon' | 'evening' | 'end_of_day' | 'any';
  estimatedMinutes?: number;
}

export interface StructuredTaskExtraction {
  cleanTitle: string;
  category: '即刻完成' | '近期完成' | '规划待办';
  urgencyLevel: number; // 1..5
  tags: string[]; // 1..2 concrete granular tags
  temporal: StructuredTemporalIntent;
  needsCleanup?: boolean;
}

export interface ProviderRequestConfig {
  provider?: AiProviderType;
  geminiApiKey?: string;
  geminiModel?: GeminiModelId | string;
  llmBaseUrl?: string;
  llmBaseUrlFromClient?: boolean;
  llmApiKey?: string;
  llmModel?: string;
  jevApiKey?: string;
  jevEndpoint?: string;
  userTags?: string[];
  referenceDate?: Date;
}

export interface ProviderCallResult {
  extraction: StructuredTaskExtraction;
  provider: 'gemini' | 'openai-compatible';
  model: string;
  durationMs: number;
}

export type OrganizeActionType =
  | 'promote_today'
  | 'reschedule'
  | 'archive_planning'
  | 'suggest_cleanup'
  | 'keep';

export interface OrganizeTaskInput {
  id: string;
  title: string;
  category: string;
  urgencyScore?: number;
  tags?: string[];
  dueDate?: string;
  dueDateIso?: string;
  dueTimestamp?: number;
  createdAt: number | string;
  updatedAt?: number | string;
  completed?: boolean;
}

export interface OrganizeActionItem {
  taskId: string;
  action: OrganizeActionType;
  newCategory?: '即刻完成' | '近期完成' | '规划待办';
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
  provider: EffectiveProvider;
  model?: string;
  durationMs: number;
}
