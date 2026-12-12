import { getAuthHeaders, getStoredUser } from './auth';
import { pokemonUnlockService, type PokemonUnlockState } from '../plugins/skins/pokemonUnlock';
import {
  pokemonProgressionService,
  type PokemonProgressionState,
  type PokemonProgressRecord,
} from '../plugins/skins/pokemonProgression';
import { companionRegistry } from '../plugins/skins/SkinRegistry';

export interface CloudPokemonStatePayload {
  activeThemeId: string;
  unlockState: PokemonUnlockState;
  progressionState: PokemonProgressionState;
  updatedAt: number;
}

export interface FetchPokemonStateResult {
  configured: boolean;
  authenticated: boolean;
  state: CloudPokemonStatePayload | null;
}

let isHydratingFromCloud = false;
let autoSyncInitialized = false;
let syncDebounceTimer: ReturnType<typeof setTimeout> | null = null;

export async function fetchPokemonStateFromCloud(): Promise<FetchPokemonStateResult> {
  try {
    const res = await fetch('/api/pokemon-state', {
      headers: getAuthHeaders(),
    });
    if (res.status === 401) {
      return { configured: true, authenticated: false, state: null };
    }
    if (!res.ok) {
      return { configured: false, authenticated: false, state: null };
    }
    const data = await res.json();
    return {
      configured: Boolean(data.configured),
      authenticated: data.authenticated !== false,
      state: data.state || null,
    };
  } catch {
    return { configured: false, authenticated: false, state: null };
  }
}

export async function pushPokemonStateToCloud(
  payload?: Partial<CloudPokemonStatePayload>
): Promise<boolean> {
  try {
    const body: CloudPokemonStatePayload = {
      activeThemeId: payload?.activeThemeId ?? companionRegistry.getActiveThemeId(),
      unlockState: payload?.unlockState ?? pokemonUnlockService.getState(),
      progressionState: payload?.progressionState ?? pokemonProgressionService.exportState(),
      updatedAt: payload?.updatedAt ?? Date.now(),
    };
    const res = await fetch('/api/pokemon-state', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(body),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function mergeUnlockStates(
  local: PokemonUnlockState,
  cloud: Partial<PokemonUnlockState> | null | undefined
): PokemonUnlockState {
  if (!cloud || typeof cloud !== 'object') return local;

  const cloudUnlocked = Array.isArray(cloud.unlockedIds)
    ? cloud.unlockedIds.filter((id): id is string => typeof id === 'string')
    : [];
  const unlockedIds = Array.from(new Set([...local.unlockedIds, ...cloudUnlocked]));

  const cloudInitialFree =
    typeof cloud.initialFreeChance === 'number' ? cloud.initialFreeChance : local.initialFreeChance;
  const initialFreeChance = Math.min(local.initialFreeChance, cloudInitialFree);

  const cloudTotalTasks = typeof cloud.totalTasks === 'number' ? cloud.totalTasks : 0;
  const cloudTotalFocus = typeof cloud.totalFocus === 'number' ? cloud.totalFocus : 0;
  const totalTasks = Math.max(local.totalTasks, cloudTotalTasks);
  const totalFocus = Math.max(local.totalFocus, cloudTotalFocus);

  const cloudCurrentTasks = typeof cloud.currentTasks === 'number' ? cloud.currentTasks : 0;
  const cloudCurrentFocus = typeof cloud.currentFocus === 'number' ? cloud.currentFocus : 0;
  const cloudCounted = Array.isArray(cloud.countedTaskIds)
    ? cloud.countedTaskIds.filter((id): id is string => typeof id === 'string')
    : [];

  const localIsEmpty =
    local.unlockedIds.length === 0 && local.totalTasks === 0 && local.totalFocus === 0;

  let currentTasks = local.currentTasks;
  let currentFocus = local.currentFocus;
  let countedTaskIds = local.countedTaskIds;

  if (localIsEmpty) {
    currentTasks = cloudCurrentTasks;
    currentFocus = cloudCurrentFocus;
    countedTaskIds = cloudCounted;
  } else if (
    cloudCurrentTasks + cloudCurrentFocus >
    local.currentTasks + local.currentFocus
  ) {
    currentTasks = cloudCurrentTasks;
    currentFocus = cloudCurrentFocus;
    countedTaskIds = Array.from(new Set([...local.countedTaskIds, ...cloudCounted]));
  }

  return {
    unlockedIds,
    initialFreeChance,
    currentTasks,
    currentFocus,
    countedTaskIds,
    totalTasks,
    totalFocus,
    firstEntryPromptDismissed:
      local.firstEntryPromptDismissed || Boolean(cloud.firstEntryPromptDismissed),
  };
}

function isRecordAhead(a: PokemonProgressRecord, b: PokemonProgressRecord): boolean {
  if (a.stageIndex !== b.stageIndex) return a.stageIndex > b.stageIndex;
  if (a.level !== b.level) return a.level > b.level;
  if (a.totalXp !== b.totalXp) return a.totalXp > b.totalXp;
  return a.totalTasksCompleted + a.totalFocusMinutes > b.totalTasksCompleted + b.totalFocusMinutes;
}

export function mergeProgressionStates(
  local: PokemonProgressionState,
  cloud: Partial<PokemonProgressionState> | null | undefined
): PokemonProgressionState {
  if (!cloud || typeof cloud !== 'object') return local;

  const mergedRecords: Record<string, PokemonProgressRecord> = { ...local.records };
  if (cloud.records && typeof cloud.records === 'object') {
    for (const [themeId, cloudRec] of Object.entries(cloud.records)) {
      if (!cloudRec || typeof cloudRec !== 'object') continue;
      const localRec = mergedRecords[themeId];
      if (!localRec || isRecordAhead(cloudRec as PokemonProgressRecord, localRec)) {
        mergedRecords[themeId] = cloudRec as PokemonProgressRecord;
      }
    }
  }

  const cloudRewarded = Array.isArray(cloud.rewardedTaskKeys)
    ? cloud.rewardedTaskKeys.filter((k): k is string => typeof k === 'string')
    : [];
  const rewardedTaskKeys = Array.from(
    new Set([...cloudRewarded, ...local.rewardedTaskKeys])
  ).slice(-500);

  return {
    records: mergedRecords,
    rewardedTaskKeys,
  };
}

export async function syncPokemonStateWithCloud(userId: string | null): Promise<void> {
  isHydratingFromCloud = true;
  try {
    pokemonUnlockService.setStorageScope(userId);
    pokemonProgressionService.setStorageScope(userId);
    companionRegistry.setStorageScope(userId);

    if (!userId) return;

    const res = await fetchPokemonStateFromCloud();
    if (!res.configured || !res.authenticated) return;

    const localUnlock = pokemonUnlockService.getState();
    const localProgression = pokemonProgressionService.exportState();
    const localThemeId = companionRegistry.getActiveThemeId();

    if (!res.state) {
      // Cloud record does not exist yet — seed it from current local state
      await pushPokemonStateToCloud({
        activeThemeId: localThemeId,
        unlockState: localUnlock,
        progressionState: localProgression,
      });
      return;
    }

    const mergedUnlock = mergeUnlockStates(localUnlock, res.state.unlockState);
    const mergedProgression = mergeProgressionStates(localProgression, res.state.progressionState);
    const nextActiveThemeId = res.state.activeThemeId || localThemeId;

    pokemonUnlockService.replaceState(mergedUnlock, true);
    pokemonProgressionService.replaceState(mergedProgression, true);
    if (nextActiveThemeId) {
      companionRegistry.setActiveThemeFromCloud(nextActiveThemeId);
    }

    // Push merged state back if local had extra unlocks or XP that cloud didn't have
    const cloudUnlockStr = JSON.stringify(res.state.unlockState || {});
    const mergedUnlockStr = JSON.stringify(mergedUnlock);
    const cloudProgStr = JSON.stringify(res.state.progressionState || {});
    const mergedProgStr = JSON.stringify(mergedProgression);

    if (cloudUnlockStr !== mergedUnlockStr || cloudProgStr !== mergedProgStr) {
      await pushPokemonStateToCloud({
        activeThemeId: nextActiveThemeId,
        unlockState: mergedUnlock,
        progressionState: mergedProgression,
      });
    }
  } finally {
    isHydratingFromCloud = false;
  }
}

function scheduleAutoPush(): void {
  if (isHydratingFromCloud) return;
  const user = getStoredUser();
  if (!user) return;

  if (syncDebounceTimer) {
    clearTimeout(syncDebounceTimer);
  }
  syncDebounceTimer = setTimeout(() => {
    syncDebounceTimer = null;
    if (isHydratingFromCloud || !getStoredUser()) return;
    pushPokemonStateToCloud().catch(() => {});
  }, 600);
}

export function initPokemonCloudAutoSync(): void {
  if (autoSyncInitialized) return;
  autoSyncInitialized = true;

  pokemonUnlockService.subscribe(scheduleAutoPush);
  pokemonProgressionService.subscribe(scheduleAutoPush);
  companionRegistry.subscribe(scheduleAutoPush);
}
