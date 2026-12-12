import React, { useSyncExternalStore } from 'react';
import { ICompanionTheme, ISkinPlugin, CompanionRenderProps, CompanionStageProps } from './types';
import { ALL_BUILTIN_POKEMON_SKINS, PikachuSkin } from './packs/PokemonSkins';
import { pokemonUnlockService } from './pokemonUnlock';
import { pokemonProgressionService } from './pokemonProgression';
import { LottieCompanionWidget } from '../../components/companions/LottieCompanionWidget';

const STORAGE_KEY_ACTIVE_SKIN = 'jev_cherry_active_skin_id_v1';
const STORAGE_KEY_COMPANION_THEME = 'jev_floating_companion_theme_id_v2';
const STORAGE_KEY_CUSTOM_THEMES = 'jev_custom_companion_themes_v1';

const LEGACY_SKIN_ID_MAP: Record<string, string> = {
  'line-cat': 'poke-pikachu',
  'line-shiba': 'poke-pikachu',
  'line-hamster': 'poke-pikachu',
  'line-bunny': 'poke-pikachu',
  'line-dragon': 'poke-charmander',
  'black-cat': 'poke-pikachu',
  'moody-dog': 'poke-pikachu',
  'cute-dog': 'poke-pikachu',
  'cute-animal': 'poke-pikachu',
  'cute-animals': 'poke-pikachu',
  'dragon-green': 'poke-charmander',
};

export interface CustomLottieConfig {
  id: string;
  name: string;
  url?: string;
  data?: any;
  icon?: string;
  accentColor?: string;
  author?: string;
  mouthAnchor?: { left: string; top: string };
}

class CompanionRegistryService {
  private themes = new Map<string, ICompanionTheme>();
  private activeThemeId: string = 'poke-pikachu';
  private activeThemeStorageKey: string = STORAGE_KEY_COMPANION_THEME;
  private listeners = new Set<() => void>();
  private version = 0;

  constructor(builtins: ICompanionTheme[]) {
    // 1. 注册 7 款 2D 宝可梦伴侣（poke-pikachu 为默认）
    builtins.forEach((t) => this.themes.set(t.id, t));

    // 2. 从 LocalStorage 恢复用户自定义导入的伴侣主题
    try {
      const customStr = localStorage.getItem(STORAGE_KEY_CUSTOM_THEMES);
      if (customStr) {
        const list: CustomLottieConfig[] = JSON.parse(customStr);
        if (Array.isArray(list)) {
          list.forEach((cfg) => this.createAndRegisterCustomLottie(cfg, false));
        }
      }
    } catch {}

    // 3. 从 LocalStorage 读取用户保存的偏好并无缝迁移旧版皮肤 ID
    try {
      let saved = localStorage.getItem(STORAGE_KEY_COMPANION_THEME);
      if (!saved) {
        saved = localStorage.getItem(STORAGE_KEY_ACTIVE_SKIN);
      }
      if (saved && LEGACY_SKIN_ID_MAP[saved]) {
        saved = LEGACY_SKIN_ID_MAP[saved];
      }
      if (saved && this.themes.has(saved)) {
        this.activeThemeId = saved;
      }
    } catch {}
  }

  createAndRegisterCustomLottie(cfg: CustomLottieConfig, saveToStorage: boolean = true): ICompanionTheme {
    const accentColor = cfg.accentColor || '#64D2FF';
    const mouth = cfg.mouthAnchor || { left: '50%', top: '50%' };

    const CustomWidget: React.FC<CompanionRenderProps> = (props) =>
      React.createElement(LottieCompanionWidget, {
        animationPath: cfg.url,
        animationData: cfg.data,
        size: 44,
        activityState: props.activityState,
        name: cfg.name,
      });

    const CustomStage: React.FC<CompanionStageProps> = ({ size = 220, focusPhase = 'focus', isPaused = false }) => {
      const isBreak = focusPhase === 'break';
      const stageState = isBreak ? 'sleeping' : isPaused ? 'stopped' : 'running';
      return React.createElement(
        'div',
        { className: 'relative flex flex-col items-center justify-center' },
        React.createElement(LottieCompanionWidget, {
          animationPath: cfg.url,
          animationData: cfg.data,
          size,
          activityState: stageState,
          name: `${cfg.name} Stage`,
        })
      );
    };

    const theme: ICompanionTheme = {
      id: cfg.id,
      name: cfg.name,
      category: 'animal',
      styleTag: 'lottie',
      description: `用户自定义导入的 Lottie 动效主题：${cfg.name}`,
      icon: cfg.icon || 'sparkles',
      tagline: '个性化自定义专属伴侣',
      badge: '自定义导入',
      author: cfg.author || 'Custom Import',
      accentColor,
      CompanionWidget: CustomWidget,
      CompanionStage: CustomStage,
      anatomy: {
        type: 'lottie_idle',
        bodyHeightRatio: 0.65,
        mouthAnchor: mouth,
        tagline: '自定义导入形象',
      },
      getCompanionButtonStyle: (props) => ({
        backgroundColor: `color-mix(in srgb, var(--bg-drawer) ${75 + Math.round(props.progressRatio * 20)}%, ${accentColor}18)`,
        backdropFilter: 'blur(28px) saturate(190%)',
        WebkitBackdropFilter: 'blur(28px) saturate(190%)',
        border: `0.5px solid ${accentColor}80`,
        boxShadow: 'var(--shadow-card)',
        transition: 'border-color 0.3s ease, box-shadow 0.3s ease, background-color 0.3s ease',
      }),
    };

    this.register(theme);

    if (saveToStorage) {
      try {
        const customStr = localStorage.getItem(STORAGE_KEY_CUSTOM_THEMES);
        let list: CustomLottieConfig[] = customStr ? JSON.parse(customStr) : [];
        list = list.filter((item) => item.id !== cfg.id);
        list.push(cfg);
        localStorage.setItem(STORAGE_KEY_CUSTOM_THEMES, JSON.stringify(list));
      } catch {}
    }

    return theme;
  }

  removeCustomTheme(id: string): void {
    if (this.themes.has(id)) {
      this.themes.delete(id);
      try {
        const customStr = localStorage.getItem(STORAGE_KEY_CUSTOM_THEMES);
        if (customStr) {
          let list: CustomLottieConfig[] = JSON.parse(customStr);
          list = list.filter((item) => item.id !== id);
          localStorage.setItem(STORAGE_KEY_CUSTOM_THEMES, JSON.stringify(list));
        }
      } catch {}
      if (this.activeThemeId === id) {
        this.setTheme('poke-pikachu');
      } else {
        this.notify();
      }
    }
  }

  register(theme: ICompanionTheme): void {
    this.themes.set(theme.id, theme);
    this.notify();
  }

  getAllThemes(): ICompanionTheme[] {
    return Array.from(this.themes.values());
  }

  // 保持旧接口兼容
  getAllSkins(): ISkinPlugin[] {
    return this.getAllThemes();
  }

  getActiveTheme(): ICompanionTheme {
    const candidate = this.themes.get(this.activeThemeId);
    if (candidate && pokemonUnlockService.isUnlocked(candidate)) {
      return resolveCompanionTheme(candidate);
    }
    const unlockedIds = pokemonUnlockService.getState().unlockedIds;
    for (const id of unlockedIds) {
      const unlockedTheme = this.themes.get(id);
      if (unlockedTheme && pokemonUnlockService.isUnlocked(unlockedTheme)) {
        return resolveCompanionTheme(unlockedTheme);
      }
    }
    return resolveCompanionTheme(PikachuSkin);
  }

  isActiveThemeUnlocked(): boolean {
    const active = this.getActiveTheme();
    return pokemonUnlockService.isUnlocked(active);
  }

  // 保持旧接口兼容
  getActiveSkin(): ISkinPlugin {
    return this.getActiveTheme();
  }

  getActiveThemeId(): string {
    return this.getActiveTheme().id;
  }

  // 保持旧接口兼容
  getActiveSkinId(): string {
    return this.getActiveThemeId();
  }

  setStorageScope(userId: string | null): void {
    const nextKey = userId
      ? `jev_floating_companion_theme_user_${userId}_v2`
      : STORAGE_KEY_COMPANION_THEME;
    if (nextKey === this.activeThemeStorageKey) return;
    this.activeThemeStorageKey = nextKey;
    try {
      let saved = localStorage.getItem(nextKey);
      if (!saved && !userId) {
        saved = localStorage.getItem(STORAGE_KEY_ACTIVE_SKIN);
      }
      if (saved && LEGACY_SKIN_ID_MAP[saved]) {
        saved = LEGACY_SKIN_ID_MAP[saved];
      }
      if (saved && this.themes.has(saved)) {
        this.activeThemeId = saved;
      } else {
        this.activeThemeId = 'poke-pikachu';
      }
    } catch {
      this.activeThemeId = 'poke-pikachu';
    }
    this.notify();
  }

  setActiveThemeFromCloud(themeId: string): void {
    const resolvedId = LEGACY_SKIN_ID_MAP[themeId] || themeId;
    if (!this.themes.has(resolvedId)) return;
    this.activeThemeId = resolvedId;
    try {
      localStorage.setItem(this.activeThemeStorageKey, resolvedId);
      if (this.activeThemeStorageKey === STORAGE_KEY_COMPANION_THEME) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_SKIN, resolvedId);
      }
    } catch {}
    this.notify();
  }

  setTheme(themeId: string): boolean {
    const resolvedId = LEGACY_SKIN_ID_MAP[themeId] || themeId;
    const target = this.themes.get(resolvedId);
    if (!target) return false;
    if (!pokemonUnlockService.isUnlocked(target)) return false;
    this.activeThemeId = resolvedId;
    try {
      localStorage.setItem(this.activeThemeStorageKey, resolvedId);
      if (this.activeThemeStorageKey === STORAGE_KEY_COMPANION_THEME) {
        localStorage.setItem(STORAGE_KEY_ACTIVE_SKIN, resolvedId);
      }
    } catch {}
    this.notify();
    return true;
  }

  // 保持旧接口兼容
  setActiveSkin(skinId: string): boolean {
    return this.setTheme(skinId);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  registerBuiltinThemes(builtins: ICompanionTheme[]): void {
    builtins.forEach((t) => this.themes.set(t.id, t));
    this.notify();
  }

  getVersion(): number {
    return this.version;
  }

  private notify(): void {
    this.version += 1;
    for (const listener of this.listeners) {
      try {
        listener();
      } catch (e) {
        console.error('Skin listener error:', e);
      }
    }
  }
}

const GLOBAL_REGISTRY_KEY = '__CHERRY_COMPANION_REGISTRY_V1__';
const builtinThemes: ICompanionTheme[] = ALL_BUILTIN_POKEMON_SKINS;

function getOrCreateCompanionRegistry(): CompanionRegistryService {
  const g = globalThis as Record<string, any>;
  if (g[GLOBAL_REGISTRY_KEY]) {
    const existing = g[GLOBAL_REGISTRY_KEY] as CompanionRegistryService;
    existing.registerBuiltinThemes(builtinThemes);
    return existing;
  }
  const created = new CompanionRegistryService(builtinThemes);
  g[GLOBAL_REGISTRY_KEY] = created;
  return created;
}

export const companionRegistry = getOrCreateCompanionRegistry();
export const skinRegistry = companionRegistry;

const subscribeRegistry = (listener: () => void) => companionRegistry.subscribe(listener);
const getRegistrySnapshot = () => companionRegistry.getVersion();
const subscribeUnlock = (listener: () => void) => pokemonUnlockService.subscribe(listener);
const getUnlockSnapshot = () => pokemonUnlockService.getVersion();
const subscribeProgression = (listener: () => void) => pokemonProgressionService.subscribe(listener);
const getProgressionSnapshot = () => pokemonProgressionService.getVersion();

const resolvedThemeCache = new Map<
  string,
  { baseTheme: ICompanionTheme; progressionVersion: number; resolved: ICompanionTheme }
>();

function resolveCompanionTheme(theme: ICompanionTheme): ICompanionTheme {
  if (theme.styleTag !== 'pokemon' || theme.comingSoon) return theme;
  const progVer = pokemonProgressionService.getVersion();
  const cached = resolvedThemeCache.get(theme.id);
  if (cached && cached.baseTheme === theme && cached.progressionVersion === progVer) {
    return cached.resolved;
  }

  const resolvedState = pokemonProgressionService.getResolvedState(theme.id);
  if (!resolvedState) return theme;
  const { record, stage, skill, canEvolve } = resolvedState;
  const resolved: ICompanionTheme = {
    ...theme,
    dexId: stage.dexId,
    name: stage.name,
    badge: stage.badge,
    tagline: stage.tagline,
    accentColor: stage.accentColor,
    skillName: skill.name,
    skillKey: skill.key,
    level: record.level,
    stageIndex: record.stageIndex,
    canEvolve,
    anatomy: theme.anatomy
      ? {
          ...theme.anatomy,
          mouthAnchor: stage.mouthAnchor,
          tagline: stage.tagline,
        }
      : undefined,
  };
  resolvedThemeCache.set(theme.id, {
    baseTheme: theme,
    progressionVersion: progVer,
    resolved,
  });
  return resolved;
}

/**
 * React Hook: 监听当前浮窗伴侣主题变化，支持在任意组件中热切换
 */
export function useActiveCompanionTheme(): {
  activeTheme: ICompanionTheme;
  allThemes: ICompanionTheme[];
  activeThemeId: string;
  isActiveThemeUnlocked: boolean;
  setTheme: (themeId: string) => boolean;
  // 保持旧接口兼容
  activeSkin: ICompanionTheme;
  allSkins: ICompanionTheme[];
  activeSkinId: string;
  isActiveSkinUnlocked: boolean;
  setSkin: (skinId: string) => boolean;
} {
  useSyncExternalStore(subscribeRegistry, getRegistrySnapshot, getRegistrySnapshot);
  useSyncExternalStore(subscribeUnlock, getUnlockSnapshot, getUnlockSnapshot);
  useSyncExternalStore(subscribeProgression, getProgressionSnapshot, getProgressionSnapshot);
  const activeTheme = companionRegistry.getActiveTheme();
  const activeThemeId = companionRegistry.getActiveThemeId();
  const isActiveThemeUnlocked = companionRegistry.isActiveThemeUnlocked();
  const allThemes = companionRegistry.getAllThemes();

  return {
    activeTheme,
    allThemes,
    activeThemeId,
    isActiveThemeUnlocked,
    setTheme: (id: string) => companionRegistry.setTheme(id),
    // 兼容属性
    activeSkin: activeTheme,
    allSkins: allThemes,
    activeSkinId: activeThemeId,
    isActiveSkinUnlocked: isActiveThemeUnlocked,
    setSkin: (id: string) => companionRegistry.setTheme(id),
  };
}

export const useActiveSkin = useActiveCompanionTheme;
