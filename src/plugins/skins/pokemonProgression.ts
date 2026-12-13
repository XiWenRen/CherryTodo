import { useSyncExternalStore } from 'react';
import type { TaskItem } from '../../types';
import {
  POKEMON_EVOLUTION_LINES,
  resolveStageAndSkill,
  type PokemonEvolutionStage,
  type PokemonSkillSpec,
} from './pokemonEvolutionData';
import { evaluateFocusXp, evaluateTaskXp } from './pokemonXpCalculator';

export const MAX_POKEMON_LEVEL = 100;

export function xpRequiredForLevel(level: number): number {
  return 30 + (Math.max(1, Math.floor(level)) - 1) * 12;
}

export interface PokemonProgressRecord {
  themeId: string;
  level: number;
  xp: number;
  totalXp: number;
  stageIndex: number;
  totalTasksCompleted: number;
  totalFocusMinutes: number;
}

export interface XpAwardResult {
  themeId: string;
  xpGained: number;
  prevLevel: number;
  newLevel: number;
  leveledUp: boolean;
  evolutionReady: boolean;
  summary: string;
  stage: PokemonEvolutionStage;
  nextStage?: PokemonEvolutionStage;
  skill: PokemonSkillSpec;
}

export interface ResolvedPokemonProgress {
  record: PokemonProgressRecord;
  stage: PokemonEvolutionStage;
  nextStage?: PokemonEvolutionStage;
  branchStages?: PokemonEvolutionStage[];
  skill: PokemonSkillSpec;
  xpToNext: number;
  xpRatio: number;
  canEvolve: boolean;
}

export interface ConfirmEvolutionResult {
  ok: boolean;
  fromStage?: PokemonEvolutionStage;
  toStage?: PokemonEvolutionStage;
  fromSkill?: PokemonSkillSpec;
  toSkill?: PokemonSkillSpec;
}

export interface PokemonProgressionState {
  records: Record<string, PokemonProgressRecord>;
  rewardedTaskKeys: string[];
}

const STORAGE_KEY_PROGRESSION = 'jev_pokemon_progression_v1';
const GLOBAL_PROGRESSION_KEY = '__CHERRY_POKEMON_PROGRESSION_V1__';
const MAX_REWARDED_TASK_KEYS = 500;

function createDefaultRecord(themeId: string): PokemonProgressRecord {
  return {
    themeId,
    level: 1,
    xp: 0,
    totalXp: 0,
    stageIndex: 0,
    totalTasksCompleted: 0,
    totalFocusMinutes: 0,
  };
}

function createInitialState(): PokemonProgressionState {
  return {
    records: {},
    rewardedTaskKeys: [],
  };
}

function sanitizeRecord(themeId: string, raw: any): PokemonProgressRecord {
  const base = createDefaultRecord(themeId);
  if (!raw || typeof raw !== 'object') return base;

  const line = POKEMON_EVOLUTION_LINES[themeId];
  const maxStageIndex = line ? Math.max(0, line.stages.length - 1) : 0;

  const level =
    typeof raw.level === 'number' && Number.isFinite(raw.level)
      ? Math.max(1, Math.min(MAX_POKEMON_LEVEL, Math.floor(raw.level)))
      : 1;

  const xp =
    typeof raw.xp === 'number' && Number.isFinite(raw.xp) && raw.xp >= 0
      ? level >= MAX_POKEMON_LEVEL
        ? 0
        : Math.floor(raw.xp)
      : 0;

  const totalXp =
    typeof raw.totalXp === 'number' && Number.isFinite(raw.totalXp) && raw.totalXp >= 0
      ? Math.floor(raw.totalXp)
      : 0;

  const stageIndex =
    typeof raw.stageIndex === 'number' && Number.isFinite(raw.stageIndex)
      ? Math.max(0, Math.min(maxStageIndex, Math.floor(raw.stageIndex)))
      : 0;

  const totalTasksCompleted =
    typeof raw.totalTasksCompleted === 'number' &&
    Number.isFinite(raw.totalTasksCompleted) &&
    raw.totalTasksCompleted >= 0
      ? Math.floor(raw.totalTasksCompleted)
      : 0;

  const totalFocusMinutes =
    typeof raw.totalFocusMinutes === 'number' &&
    Number.isFinite(raw.totalFocusMinutes) &&
    raw.totalFocusMinutes >= 0
      ? Math.floor(raw.totalFocusMinutes)
      : 0;

  return {
    themeId,
    level,
    xp,
    totalXp,
    stageIndex,
    totalTasksCompleted,
    totalFocusMinutes,
  };
}

function sanitizeState(raw: any): PokemonProgressionState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;

  const records: Record<string, PokemonProgressRecord> = {};
  if (raw.records && typeof raw.records === 'object') {
    for (const [themeId, rec] of Object.entries(raw.records)) {
      if (typeof themeId === 'string' && themeId in POKEMON_EVOLUTION_LINES) {
        records[themeId] = sanitizeRecord(themeId, rec);
      }
    }
  }

  const rewardedTaskKeys = Array.isArray(raw.rewardedTaskKeys)
    ? raw.rewardedTaskKeys
        .filter((k: unknown): k is string => typeof k === 'string')
        .slice(-MAX_REWARDED_TASK_KEYS)
    : [];

  return {
    records,
    rewardedTaskKeys,
  };
}

function buildTaskRewardKey(taskId: string, occurrenceKey?: string): string {
  return occurrenceKey ? `${taskId}::${occurrenceKey}` : taskId;
}

class PokemonProgressionService {
  private state: PokemonProgressionState;
  private storageKey: string = STORAGE_KEY_PROGRESSION;
  private listeners = new Set<() => void>();
  private version = 0;

  constructor() {
    this.state = this.loadState();
  }

  private getStorageKey(userId: string | null): string {
    return userId ? `jev_pokemon_progression_user_${userId}_v1` : STORAGE_KEY_PROGRESSION;
  }

  private loadState(key: string = this.storageKey): PokemonProgressionState {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        return sanitizeState(JSON.parse(saved));
      }
    } catch {}
    return createInitialState();
  }

  private persist(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {}
  }

  private commit(next: PokemonProgressionState): void {
    this.state = next;
    this.version += 1;
    this.persist();
    this.listeners.forEach((listener) => listener());
  }

  exportState(): PokemonProgressionState {
    return this.state;
  }

  setStorageScope(userId: string | null): void {
    const nextKey = this.getStorageKey(userId);
    if (nextKey === this.storageKey) return;
    this.storageKey = nextKey;
    this.state = this.loadState(nextKey);
    this.version += 1;
    this.listeners.forEach((listener) => listener());
  }

  replaceState(nextRaw: unknown, persist: boolean = true): void {
    this.state = sanitizeState(nextRaw);
    this.version += 1;
    if (persist) {
      this.persist();
    }
    this.listeners.forEach((listener) => listener());
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  getVersion(): number {
    return this.version;
  }

  getRecord(themeId: string): PokemonProgressRecord {
    return this.state.records[themeId] ?? createDefaultRecord(themeId);
  }

  getResolvedState(themeId: string): ResolvedPokemonProgress | null {
    const record = this.getRecord(themeId);
    const resolved = resolveStageAndSkill(themeId, record.level, record.stageIndex);
    if (!resolved) return null;

    const xpToNext = record.level >= MAX_POKEMON_LEVEL ? 0 : xpRequiredForLevel(record.level);
    const xpRatio = xpToNext > 0 ? Math.max(0, Math.min(1, record.xp / xpToNext)) : 1;

    return {
      record,
      stage: resolved.stage,
      nextStage: resolved.nextStage,
      branchStages: resolved.branchStages,
      skill: resolved.skill,
      xpToNext,
      xpRatio,
      canEvolve: resolved.canEvolve,
    };
  }

  private applyXp(
    themeId: string,
    amount: number,
    summary: string,
    options?: {
      addedTasks?: number;
      addedFocusMinutes?: number;
      extraRewardedKeys?: string[];
    }
  ): XpAwardResult | null {
    if (!(themeId in POKEMON_EVOLUTION_LINES)) return null;

    const xpGained = Math.max(0, Math.round(amount));
    const current = this.getRecord(themeId);
    const prevLevel = current.level;

    let level = current.level;
    let xp = current.xp + xpGained;
    const totalXp = current.totalXp + xpGained;

    while (level < MAX_POKEMON_LEVEL) {
      const required = xpRequiredForLevel(level);
      if (xp < required) break;
      xp -= required;
      level += 1;
    }

    if (level >= MAX_POKEMON_LEVEL) {
      level = MAX_POKEMON_LEVEL;
      xp = 0;
    }

    const nextRecord: PokemonProgressRecord = {
      themeId,
      level,
      xp,
      totalXp,
      stageIndex: current.stageIndex,
      totalTasksCompleted: current.totalTasksCompleted + (options?.addedTasks ?? 0),
      totalFocusMinutes: current.totalFocusMinutes + (options?.addedFocusMinutes ?? 0),
    };

    const nextKeys =
      options?.extraRewardedKeys && options.extraRewardedKeys.length > 0
        ? [...this.state.rewardedTaskKeys, ...options.extraRewardedKeys].slice(
            -MAX_REWARDED_TASK_KEYS
          )
        : this.state.rewardedTaskKeys;

    this.commit({
      records: {
        ...this.state.records,
        [themeId]: nextRecord,
      },
      rewardedTaskKeys: nextKeys,
    });

    const resolved = resolveStageAndSkill(themeId, nextRecord.level, nextRecord.stageIndex);
    if (!resolved) return null;

    return {
      themeId,
      xpGained,
      prevLevel,
      newLevel: nextRecord.level,
      leveledUp: nextRecord.level > prevLevel,
      evolutionReady: resolved.canEvolve,
      summary,
      stage: resolved.stage,
      nextStage: resolved.nextStage,
      skill: resolved.skill,
    };
  }

  awardTaskXp(themeId: string, task: TaskItem, occurrenceKey?: string): XpAwardResult | null {
    if (!(themeId in POKEMON_EVOLUTION_LINES)) return null;

    const rewardKey = buildTaskRewardKey(task.id, occurrenceKey);
    if (this.state.rewardedTaskKeys.includes(rewardKey)) {
      return null;
    }

    const evaluation = evaluateTaskXp(task);
    return this.applyXp(themeId, evaluation.xp, evaluation.summary, {
      addedTasks: 1,
      extraRewardedKeys: [rewardKey],
    });
  }

  awardBatchTaskXp(themeId: string, tasks: TaskItem[]): XpAwardResult | null {
    if (!(themeId in POKEMON_EVOLUTION_LINES) || tasks.length === 0) return null;

    const existingKeys = new Set(this.state.rewardedTaskKeys);
    const unrewarded: Array<{ task: TaskItem; key: string }> = [];

    for (const task of tasks) {
      const key = buildTaskRewardKey(task.id);
      if (!existingKeys.has(key)) {
        existingKeys.add(key);
        unrewarded.push({ task, key });
      }
    }

    if (unrewarded.length === 0) return null;

    let totalXpGained = 0;
    let firstSummary = '';
    for (const item of unrewarded) {
      const evaluation = evaluateTaskXp(item.task);
      totalXpGained += evaluation.xp;
      if (!firstSummary) firstSummary = evaluation.summary;
    }

    const summary =
      unrewarded.length === 1 ? firstSummary : `批量完成 ${unrewarded.length} 项任务`;

    return this.applyXp(themeId, totalXpGained, summary, {
      addedTasks: unrewarded.length,
      extraRewardedKeys: unrewarded.map((u) => u.key),
    });
  }

  awardFocusXp(themeId: string, durationMinutes: number, task?: TaskItem): XpAwardResult | null {
    if (!(themeId in POKEMON_EVOLUTION_LINES)) return null;

    const evaluation = evaluateFocusXp(durationMinutes, task);
    return this.applyXp(themeId, evaluation.xp, evaluation.summary, {
      addedFocusMinutes: evaluation.durationMinutes,
    });
  }

  confirmEvolution(themeId: string, targetStageIndex?: number): ConfirmEvolutionResult {
    const current = this.getRecord(themeId);
    const resolved = resolveStageAndSkill(themeId, current.level, current.stageIndex);

    if (!resolved || !resolved.canEvolve || !resolved.nextStage) {
      return { ok: false };
    }

    const fromStage = resolved.stage;
    const fromSkill = resolved.skill;
    const chosenTarget =
      typeof targetStageIndex === 'number' && resolved.branchStages
        ? resolved.branchStages.find((s) => s.stageIndex === targetStageIndex)
        : undefined;
    const toStage = chosenTarget ?? resolved.nextStage;

    const nextRecord: PokemonProgressRecord = {
      ...current,
      stageIndex: toStage.stageIndex,
    };

    this.commit({
      ...this.state,
      records: {
        ...this.state.records,
        [themeId]: nextRecord,
      },
    });

    const nextResolved = resolveStageAndSkill(themeId, nextRecord.level, nextRecord.stageIndex);

    return {
      ok: true,
      fromStage,
      toStage,
      fromSkill,
      toSkill: nextResolved?.skill ?? toStage.skills[0],
    };
  }

  grantXpForTest(themeId: string, amount: number): XpAwardResult | null {
    return this.applyXp(themeId, amount, `测试经验 +${Math.max(0, Math.round(amount))}`);
  }

  addLevelsForTest(themeId: string, levels: number): XpAwardResult | null {
    if (!(themeId in POKEMON_EVOLUTION_LINES)) return null;

    const count = Math.max(1, Math.floor(levels));
    const current = this.getRecord(themeId);
    const targetLevel = Math.min(MAX_POKEMON_LEVEL, current.level + count);
    if (targetLevel <= current.level) {
      return this.applyXp(themeId, 0, '已达最高等级');
    }

    let neededXp = xpRequiredForLevel(current.level) - current.xp;
    for (let lv = current.level + 1; lv < targetLevel; lv += 1) {
      neededXp += xpRequiredForLevel(lv);
    }

    return this.applyXp(themeId, Math.max(0, neededXp), `测试升级 +${targetLevel - current.level}`);
  }

  resetForTest(themeId?: string): void {
    if (themeId) {
      const nextRecords = { ...this.state.records };
      delete nextRecords[themeId];
      this.commit({
        ...this.state,
        records: nextRecords,
      });
      return;
    }

    this.commit(createInitialState());
  }
}

function getOrCreateProgressionService(): PokemonProgressionService {
  const g = globalThis as Record<string, any>;
  if (g[GLOBAL_PROGRESSION_KEY]) {
    const existing = g[GLOBAL_PROGRESSION_KEY] as PokemonProgressionService;
    Object.setPrototypeOf(existing, PokemonProgressionService.prototype);
    return existing;
  }
  const created = new PokemonProgressionService();
  g[GLOBAL_PROGRESSION_KEY] = created;
  return created;
}

export const pokemonProgressionService = getOrCreateProgressionService();

if ((import.meta as any).env?.DEV && typeof window !== 'undefined') {
  (window as any).__POKEMON_PROGRESS__ = {
    get: (themeId: string) => pokemonProgressionService.getResolvedState(themeId),
    grantXp: (themeId: string, amount = 50) =>
      pokemonProgressionService.grantXpForTest(themeId, amount),
    addLevels: (themeId: string, levels = 5) =>
      pokemonProgressionService.addLevelsForTest(themeId, levels),
    evolve: (themeId: string, targetStageIndex?: number) =>
      pokemonProgressionService.confirmEvolution(themeId, targetStageIndex),
    reset: (themeId?: string) => pokemonProgressionService.resetForTest(themeId),
  };
}

const subscribeProgression = (listener: () => void) =>
  pokemonProgressionService.subscribe(listener);
const getProgressionSnapshot = () => pokemonProgressionService.getVersion();

export function usePokemonProgression() {
  useSyncExternalStore(subscribeProgression, getProgressionSnapshot, getProgressionSnapshot);

  return {
    getRecord: (themeId: string) => pokemonProgressionService.getRecord(themeId),
    getResolvedState: (themeId: string) => pokemonProgressionService.getResolvedState(themeId),
    awardTaskXp: (themeId: string, task: TaskItem, occurrenceKey?: string) =>
      pokemonProgressionService.awardTaskXp(themeId, task, occurrenceKey),
    awardBatchTaskXp: (themeId: string, tasks: TaskItem[]) =>
      pokemonProgressionService.awardBatchTaskXp(themeId, tasks),
    awardFocusXp: (themeId: string, durationMinutes: number, task?: TaskItem) =>
      pokemonProgressionService.awardFocusXp(themeId, durationMinutes, task),
    confirmEvolution: (themeId: string) => pokemonProgressionService.confirmEvolution(themeId),
  };
}

export function usePokemonProgress(themeId: string): ResolvedPokemonProgress | null {
  useSyncExternalStore(subscribeProgression, getProgressionSnapshot, getProgressionSnapshot);
  return pokemonProgressionService.getResolvedState(themeId);
}
