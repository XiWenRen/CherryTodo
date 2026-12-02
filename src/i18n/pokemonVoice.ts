/**
 * 宝可梦语音国际化 (i18n) 配置与持久化管理
 *
 * 默认使用日文原版 ('ja')，支持切换台版风格 ('zh-TW') 与英文配音 ('en')。
 */

export type PokemonVoiceLocale = 'ja' | 'zh-TW' | 'en';

export const DEFAULT_POKEMON_VOICE_LOCALE: PokemonVoiceLocale = 'ja';
export const STORAGE_KEY_POKEMON_VOICE_LOCALE = 'jev_pokemon_voice_locale_v1';
const LEGACY_SETTINGS_KEY = 'jev_minimal_todo_settings_v1';

export interface PokemonVoiceLocaleOption {
  id: PokemonVoiceLocale;
  label: string;
  shortLabel: string;
  badge: string;
  available: boolean;
  description: string;
}

export const POKEMON_VOICE_LOCALE_OPTIONS: PokemonVoiceLocaleOption[] = [
  {
    id: 'ja',
    label: '日文原版',
    shortLabel: '日版原声',
    badge: 'JP',
    available: true,
    description: '大谷育江 / 林原惠美 / 爱河里花子等无伴奏日版原声（#4 小火龙暂缺无 BGM 日配干声，回退纯净默认音源）',
  },
  {
    id: 'zh-TW',
    label: '台配国语',
    shortLabel: '台配版（暂缺）',
    badge: 'TW',
    available: false,
    description: '公开免费音库暂缺独立台配国语音轨，i18n 已预留 zh-TW 槽位，补充 *-tw.mp3 后即可启用',
  },
  {
    id: 'en',
    label: '英文配音',
    shortLabel: '英文版',
    badge: 'EN',
    available: true,
    description: '北美动画英文配音（皮卡丘仍保留经典 Pika! 原声）',
  },
];

export function normalizePokemonVoiceLocale(value?: string | null): PokemonVoiceLocale {
  if (value === 'ja' || value === 'en') {
    return value;
  }
  return DEFAULT_POKEMON_VOICE_LOCALE;
}

function readInitialVoiceLocale(): PokemonVoiceLocale {
  if (typeof window === 'undefined' || typeof localStorage === 'undefined') {
    return DEFAULT_POKEMON_VOICE_LOCALE;
  }
  try {
    const direct = localStorage.getItem(STORAGE_KEY_POKEMON_VOICE_LOCALE);
    if (direct) {
      return normalizePokemonVoiceLocale(direct);
    }
    const rawSettings = localStorage.getItem(LEGACY_SETTINGS_KEY);
    if (rawSettings) {
      const parsed = JSON.parse(rawSettings);
      if (parsed && typeof parsed.pokemonVoiceLocale === 'string') {
        return normalizePokemonVoiceLocale(parsed.pokemonVoiceLocale);
      }
    }
  } catch {
    // 忽略本地存储读取异常
  }
  return DEFAULT_POKEMON_VOICE_LOCALE;
}

let currentLocale: PokemonVoiceLocale = readInitialVoiceLocale();
const listeners = new Set<(locale: PokemonVoiceLocale) => void>();

export function getPokemonVoiceLocale(): PokemonVoiceLocale {
  return currentLocale;
}

export function setPokemonVoiceLocale(locale?: PokemonVoiceLocale | null): PokemonVoiceLocale {
  const next = normalizePokemonVoiceLocale(locale);
  const changed = currentLocale !== next;
  currentLocale = next;

  if (typeof window !== 'undefined' && typeof localStorage !== 'undefined') {
    try {
      localStorage.setItem(STORAGE_KEY_POKEMON_VOICE_LOCALE, next);
    } catch {
      // 忽略写入异常
    }
  }

  if (changed) {
    listeners.forEach((cb) => cb(next));
  }
  return next;
}

export function subscribePokemonVoiceLocale(listener: (locale: PokemonVoiceLocale) => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
