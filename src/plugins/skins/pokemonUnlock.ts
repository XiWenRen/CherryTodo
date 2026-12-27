import { useSyncExternalStore } from 'react';
import type { ICompanionTheme } from './types';

export type PokemonRarityTier =
  | 'starter'
  | 'common'
  | 'pseudo_legendary'
  | 'sub_legendary'
  | 'legendary';

export interface RarityTierSpec {
  id: PokemonRarityTier;
  label: string;
  order: number;
  requiredTasks: number;
  requiredFocus: number;
  accentColor: string;
  description: string;
}

export const POKEMON_RARITY_TIERS: RarityTierSpec[] = [
  {
    id: 'starter',
    label: '初始',
    order: 1,
    requiredTasks: 10,
    requiredFocus: 5,
    accentColor: '#10B981',
    description: '御三家与皮卡丘 · 首次可免费任选 1 只，其余需 10 个任务 + 5 次专注解锁（使用后清空）',
  },
  {
    id: 'common',
    label: '普通',
    order: 2,
    requiredTasks: 10,
    requiredFocus: 5,
    accentColor: '#38BDF8',
    description: '人气日常伙伴 · 10 个任务 + 5 次专注获得 1 次解锁机会（使用后清空）',
  },
  {
    id: 'pseudo_legendary',
    label: '准神',
    order: 3,
    requiredTasks: 25,
    requiredFocus: 12,
    accentColor: '#8B5CF6',
    description: '600 种族值霸主 · 25 个任务 + 12 次专注获得 1 次解锁机会（使用后清空）',
  },
  {
    id: 'sub_legendary',
    label: '二级神',
    order: 4,
    requiredTasks: 45,
    requiredFocus: 22,
    accentColor: '#F59E0B',
    description: '可爱传说精灵（时拉比、基拉祈等）· 45 个任务 + 22 次专注获得 1 次解锁机会（使用后清空）',
  },
  {
    id: 'legendary',
    label: '一级神',
    order: 5,
    requiredTasks: 80,
    requiredFocus: 40,
    accentColor: '#F43F5E',
    description: '超规格传说（超梦、梦幻）· 80 个任务 + 40 次专注获得 1 次解锁机会（使用后清空）',
  },
];

export const RARITY_TIER_MAP: Record<PokemonRarityTier, RarityTierSpec> = POKEMON_RARITY_TIERS.reduce(
  (acc, tier) => {
    acc[tier.id] = tier;
    return acc;
  },
  {} as Record<PokemonRarityTier, RarityTierSpec>
);

export interface PokemonUnlockState {
  unlockedIds: string[];
  initialFreeChance: number;
  currentTasks: number;
  currentFocus: number;
  countedTaskIds: string[];
  totalTasks: number;
  totalFocus: number;
  firstEntryPromptDismissed: boolean;
}

const STORAGE_KEY_UNLOCK_STATE = 'jev_pokemon_unlock_state_v1';
const GLOBAL_UNLOCK_KEY = '__CHERRY_POKEMON_UNLOCK_SERVICE_V1__';

function createInitialState(): PokemonUnlockState {
  return {
    unlockedIds: [],
    initialFreeChance: 1,
    currentTasks: 0,
    currentFocus: 0,
    countedTaskIds: [],
    totalTasks: 0,
    totalFocus: 0,
    firstEntryPromptDismissed: false,
  };
}

function sanitizeState(raw: any): PokemonUnlockState {
  const base = createInitialState();
  if (!raw || typeof raw !== 'object') return base;
  return {
    unlockedIds: Array.isArray(raw.unlockedIds)
      ? raw.unlockedIds.filter((id: unknown) => typeof id === 'string')
      : [],
    initialFreeChance:
      typeof raw.initialFreeChance === 'number' && raw.initialFreeChance >= 0
        ? Math.floor(raw.initialFreeChance)
        : base.initialFreeChance,
    currentTasks:
      typeof raw.currentTasks === 'number' && raw.currentTasks >= 0
        ? Math.floor(raw.currentTasks)
        : 0,
    currentFocus:
      typeof raw.currentFocus === 'number' && raw.currentFocus >= 0
        ? Math.floor(raw.currentFocus)
        : 0,
    countedTaskIds: Array.isArray(raw.countedTaskIds)
      ? raw.countedTaskIds.filter((id: unknown) => typeof id === 'string')
      : [],
    totalTasks:
      typeof raw.totalTasks === 'number' && raw.totalTasks >= 0
        ? Math.floor(raw.totalTasks)
        : 0,
    totalFocus:
      typeof raw.totalFocus === 'number' && raw.totalFocus >= 0
        ? Math.floor(raw.totalFocus)
        : 0,
    firstEntryPromptDismissed: Boolean(raw.firstEntryPromptDismissed),
  };
}

export interface UnlockCheckResult {
  allowed: boolean;
  usesInitialGift: boolean;
  reason?: string;
}

class PokemonUnlockService {
  private state: PokemonUnlockState;
  private storageKey: string = STORAGE_KEY_UNLOCK_STATE;
  private listeners = new Set<() => void>();
  private version = 0;

  constructor() {
    this.state = this.loadState();
  }

  private getStorageKey(userId: string | null): string {
    return userId ? `jev_pokemon_unlock_state_user_${userId}_v1` : STORAGE_KEY_UNLOCK_STATE;
  }

  private loadState(key: string = this.storageKey): PokemonUnlockState {
    try {
      const saved = localStorage.getItem(key);
      if (saved) {
        return sanitizeState(JSON.parse(saved));
      }
    } catch {}
    return createInitialState();
  }

  private saveState(): void {
    try {
      localStorage.setItem(this.storageKey, JSON.stringify(this.state));
    } catch {}
  }

  private commit(next: PokemonUnlockState): void {
    this.state = next;
    this.saveState();
    this.version += 1;
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Unlock listener error:', e);
      }
    }
  }

  setStorageScope(userId: string | null): void {
    const nextKey = this.getStorageKey(userId);
    if (nextKey === this.storageKey) return;
    this.storageKey = nextKey;
    const loaded = this.loadState(nextKey);
    this.state = loaded;
    this.version += 1;
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Unlock listener error:', e);
      }
    }
  }

  replaceState(nextRaw: unknown, persist: boolean = true): void {
    const sanitized = sanitizeState(nextRaw);
    this.state = sanitized;
    if (persist) {
      this.saveState();
    }
    this.version += 1;
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Unlock listener error:', e);
      }
    }
  }

  getState(): PokemonUnlockState {
    return this.state;
  }

  getVersion(): number {
    return this.version;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  isUnlocked(theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon'>): boolean {
    if (theme.styleTag !== 'pokemon') return true;
    if (theme.comingSoon) return false;
    return this.state.unlockedIds.includes(theme.id);
  }

  isIdUnlocked(themeId: string): boolean {
    return this.state.unlockedIds.includes(themeId);
  }

  canUnlock(theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon' | 'rarityTier'>): UnlockCheckResult {
    if (theme.styleTag !== 'pokemon') {
      return { allowed: false, usesInitialGift: false, reason: '非宝可梦伴侣无需解锁' };
    }
    if (theme.comingSoon) {
      return { allowed: false, usesInitialGift: false, reason: '该宝可梦即将到来，敬请期待' };
    }
    if (this.state.unlockedIds.includes(theme.id)) {
      return { allowed: false, usesInitialGift: false, reason: '已解锁' };
    }

    const tier: PokemonRarityTier = theme.rarityTier || 'common';
    if (tier === 'starter' && this.state.initialFreeChance > 0) {
      return { allowed: true, usesInitialGift: true };
    }

    const spec = RARITY_TIER_MAP[tier];
    if (this.state.currentTasks >= spec.requiredTasks && this.state.currentFocus >= spec.requiredFocus) {
      return { allowed: true, usesInitialGift: false };
    }

    const needTasks = Math.max(0, spec.requiredTasks - this.state.currentTasks);
    const needFocus = Math.max(0, spec.requiredFocus - this.state.currentFocus);
    const parts: string[] = [];
    if (needTasks > 0) parts.push(`${needTasks} 个任务`);
    if (needFocus > 0) parts.push(`${needFocus} 次专注`);
    return {
      allowed: false,
      usesInitialGift: false,
      reason: `解锁「${spec.label}」宝可梦还需完成 ${parts.join(' + ')}`,
    };
  }

  unlockPokemon(theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon' | 'rarityTier'>): {
    ok: boolean;
    usedInitialGift: boolean;
    error?: string;
  } {
    const check = this.canUnlock(theme);
    if (!check.allowed) {
      return { ok: false, usedInitialGift: false, error: check.reason };
    }

    const nextUnlocked = this.state.unlockedIds.includes(theme.id)
      ? this.state.unlockedIds
      : [...this.state.unlockedIds, theme.id];

    if (check.usesInitialGift) {
      this.commit({
        ...this.state,
        unlockedIds: nextUnlocked,
        initialFreeChance: Math.max(0, this.state.initialFreeChance - 1),
        firstEntryPromptDismissed: true,
      });
      return { ok: true, usedInitialGift: true };
    }

    // 消耗任务+专注机会后清空本轮累计进度
    this.commit({
      ...this.state,
      unlockedIds: nextUnlocked,
      currentTasks: 0,
      currentFocus: 0,
      countedTaskIds: [],
    });
    return { ok: true, usedInitialGift: false };
  }

  dismissFirstEntryPrompt(): void {
    if (this.state.firstEntryPromptDismissed) return;
    this.commit({
      ...this.state,
      firstEntryPromptDismissed: true,
    });
  }

  recordTaskCompletion(taskId: string, completed: boolean): { newlyReachedTiers: RarityTierSpec[] } {
    const prevTasks = this.state.currentTasks;
    const prevFocus = this.state.currentFocus;

    if (completed) {
      if (this.state.countedTaskIds.includes(taskId)) {
        return { newlyReachedTiers: [] };
      }
      const nextTasks = prevTasks + 1;
      this.commit({
        ...this.state,
        currentTasks: nextTasks,
        totalTasks: this.state.totalTasks + 1,
        countedTaskIds: [...this.state.countedTaskIds, taskId],
      });
      return {
        newlyReachedTiers: findNewlyReachedTiers(prevTasks, prevFocus, nextTasks, prevFocus),
      };
    } else {
      if (!this.state.countedTaskIds.includes(taskId)) {
        return { newlyReachedTiers: [] };
      }
      this.commit({
        ...this.state,
        currentTasks: Math.max(0, prevTasks - 1),
        totalTasks: Math.max(0, this.state.totalTasks - 1),
        countedTaskIds: this.state.countedTaskIds.filter((id) => id !== taskId),
      });
      return { newlyReachedTiers: [] };
    }
  }

  recordBatchTaskCompletions(taskIds: string[]): { newlyReachedTiers: RarityTierSpec[] } {
    const prevTasks = this.state.currentTasks;
    const prevFocus = this.state.currentFocus;
    const existingSet = new Set(this.state.countedTaskIds);
    const newlyAdded: string[] = [];

    for (const id of taskIds) {
      if (!existingSet.has(id)) {
        existingSet.add(id);
        newlyAdded.push(id);
      }
    }

    if (newlyAdded.length === 0) {
      return { newlyReachedTiers: [] };
    }

    const nextTasks = prevTasks + newlyAdded.length;
    this.commit({
      ...this.state,
      currentTasks: nextTasks,
      totalTasks: this.state.totalTasks + newlyAdded.length,
      countedTaskIds: Array.from(existingSet),
    });

    return {
      newlyReachedTiers: findNewlyReachedTiers(prevTasks, prevFocus, nextTasks, prevFocus),
    };
  }

  recordFocusCompletion(): { newlyReachedTiers: RarityTierSpec[] } {
    const prevTasks = this.state.currentTasks;
    const prevFocus = this.state.currentFocus;
    const nextFocus = prevFocus + 1;

    this.commit({
      ...this.state,
      currentFocus: nextFocus,
      totalFocus: this.state.totalFocus + 1,
    });

    return {
      newlyReachedTiers: findNewlyReachedTiers(prevTasks, prevFocus, prevTasks, nextFocus),
    };
  }

  unlockIdsForTest(ids: string[]): void {
    const merged = Array.from(new Set([...this.state.unlockedIds, ...ids]));
    this.commit({
      ...this.state,
      unlockedIds: merged,
      initialFreeChance: 0,
      firstEntryPromptDismissed: true,
    });
  }

  grantProgressForTest(tasks: number, focus: number): void {
    this.commit({
      ...this.state,
      currentTasks: this.state.currentTasks + Math.max(0, tasks),
      currentFocus: this.state.currentFocus + Math.max(0, focus),
      totalTasks: this.state.totalTasks + Math.max(0, tasks),
      totalFocus: this.state.totalFocus + Math.max(0, focus),
    });
  }

  resetForTest(): void {
    this.commit(createInitialState());
  }
}

function findNewlyReachedTiers(
  prevTasks: number,
  prevFocus: number,
  nextTasks: number,
  nextFocus: number
): RarityTierSpec[] {
  return POKEMON_RARITY_TIERS.filter((tier) => {
    const wasReached = prevTasks >= tier.requiredTasks && prevFocus >= tier.requiredFocus;
    const isNowReached = nextTasks >= tier.requiredTasks && nextFocus >= tier.requiredFocus;
    return !wasReached && isNowReached;
  });
}

function getOrCreateUnlockService(): PokemonUnlockService {
  const g = globalThis as Record<string, any>;
  if (g[GLOBAL_UNLOCK_KEY]) {
    const existing = g[GLOBAL_UNLOCK_KEY] as PokemonUnlockService;
    // 确保 Vite HMR 热更新后旧单例也能立刻挂载最新原型方法（如 DEV 测试方法）
    Object.setPrototypeOf(existing, PokemonUnlockService.prototype);
    return existing;
  }
  const created = new PokemonUnlockService();
  g[GLOBAL_UNLOCK_KEY] = created;
  return created;
}

export const pokemonUnlockService = getOrCreateUnlockService();

if (import.meta.env.DEV && typeof window !== 'undefined') {
  (window as any).__POKEMON_UNLOCK__ = {
    unlockAll: () =>
      pokemonUnlockService.unlockIdsForTest([
        'poke-pikachu',
        'poke-bulbasaur',
        'poke-charmander',
        'poke-squirtle',
        'poke-eevee',
        'poke-psyduck',
        'poke-togepi',
        'poke-vaporeon',
        'poke-jolteon',
        'poke-flareon',
        'poke-espeon',
        'poke-umbreon',
        'poke-leafeon',
        'poke-glaceon',
        'poke-sylveon',
        'poke-gyarados',
        'poke-dragonite',
        // Part A: 15 promoted comingSoon Pokémon
        'poke-gengar',
        'poke-snorlax',
        'poke-lucario',
        'poke-tyranitar',
        'poke-salamence',
        'poke-metagross',
        'poke-garchomp',
        'poke-celebi',
        'poke-jirachi',
        'poke-manaphy',
        'poke-shaymin',
        'poke-victini',
        'poke-meloetta',
        'poke-mewtwo',
        'poke-mew',
        // Part B: 22 new popular Pokémon
        'poke-ninetales',
        'poke-jigglypuff',
        'poke-meowth',
        'poke-arcanine',
        'poke-slowpoke',
        'poke-lapras',
        'poke-ditto',
        'poke-scizor',
        'poke-blaziken',
        'poke-mudkip',
        'poke-gardevoir',
        'poke-flygon',
        'poke-absol',
        'poke-piplup',
        'poke-zoroark',
        'poke-chandelure',
        'poke-hydreigon',
        'poke-articuno',
        'poke-zapdos',
        'poke-moltres',
        'poke-lugia',
        'poke-rayquaza',
      ]),
    addProgress: (tasks = 10, focus = 5) =>
      pokemonUnlockService.grantProgressForTest(tasks, focus),
    reset: () => pokemonUnlockService.resetForTest(),
  };
}

const subscribeUnlock = (listener: () => void) => pokemonUnlockService.subscribe(listener);
const getUnlockSnapshot = () => pokemonUnlockService.getVersion();

export function usePokemonUnlock() {
  useSyncExternalStore(subscribeUnlock, getUnlockSnapshot, getUnlockSnapshot);
  const state = pokemonUnlockService.getState();

  return {
    state,
    tiers: POKEMON_RARITY_TIERS,
    isUnlocked: (theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon'>) =>
      pokemonUnlockService.isUnlocked(theme),
    canUnlock: (theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon' | 'rarityTier'>) =>
      pokemonUnlockService.canUnlock(theme),
    unlockPokemon: (theme: Pick<ICompanionTheme, 'id' | 'styleTag' | 'comingSoon' | 'rarityTier'>) =>
      pokemonUnlockService.unlockPokemon(theme),
    dismissFirstEntryPrompt: () => pokemonUnlockService.dismissFirstEntryPrompt(),
  };
}
