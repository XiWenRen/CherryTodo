import { playCherryChompSound } from './cherryAudio';
import {
  getPokemonVoiceLocale,
  PokemonVoiceLocale,
  subscribePokemonVoiceLocale,
} from '../i18n/pokemonVoice';

interface PokemonAudioSet {
  feed?: string;
  skill?: string;
}

interface LocalizedPokemonAudioEntry {
  default: PokemonAudioSet;
  ja?: PokemonAudioSet;
  'zh-TW'?: PokemonAudioSet;
  en?: PokemonAudioSet;
}

// 宝可梦动画原版多语言语音映射（默认 'ja' 日文原版，'zh-TW' 台配沿用日版原声，'en' 为英文配音）
const POKEMON_AUDIO_MAP: Record<number, LocalizedPokemonAudioEntry> = {
  1: {
    default: {
      feed: '/assets/audio/pokemon/1-feed.mp3?v=2',
      skill: '/assets/audio/pokemon/1-skill.mp3?v=2',
    },
    en: {
      feed: '/assets/audio/pokemon/1-feed-en.mp3',
      skill: '/assets/audio/pokemon/1-skill-en.wav',
    },
  },
  4: {
    default: {
      feed: '/assets/audio/pokemon/4-feed.mp3',
      skill: '/assets/audio/pokemon/4-skill.wav',
    },
  },
  7: {
    default: {
      feed: '/assets/audio/pokemon/7-feed.mp3?v=2',
      skill: '/assets/audio/pokemon/7-skill.mp3?v=2',
    },
    en: {
      feed: '/assets/audio/pokemon/7-feed-en.mp3',
      skill: '/assets/audio/pokemon/7-skill-en.ogg',
    },
  },
  25: {
    // 皮卡丘点击/喂食统一使用欢快纯正的 "Pika!"（非 "Pikachu!"）
    default: {
      feed: '/assets/audio/pokemon/25-feed.mp3?v=3',
      skill: '/assets/audio/pokemon/25-skill.mp3',
    },
  },
  54: {
    default: {
      feed: '/assets/audio/pokemon/54-feed.mp3',
      skill: '/assets/audio/pokemon/54-skill.mp3',
    },
    en: {
      feed: '/assets/audio/pokemon/54-feed-en.mp3',
      skill: '/assets/audio/pokemon/54-skill.mp3',
    },
  },
  133: {
    default: {
      feed: '/assets/audio/pokemon/133-feed.mp3',
      skill: '/assets/audio/pokemon/133-skill.mp3?v=2',
    },
    en: {
      feed: '/assets/audio/pokemon/133-feed-en.mp3',
      skill: '/assets/audio/pokemon/133-skill.mp3?v=2',
    },
  },
  175: {
    default: {
      feed: '/assets/audio/pokemon/175-cry.wav',
      skill: '/assets/audio/pokemon/175-cry.wav',
    },
  },
};

function resolvePokemonAudioSet(
  dexId?: number,
  locale: PokemonVoiceLocale = getPokemonVoiceLocale()
): PokemonAudioSet | undefined {
  if (!dexId) return undefined;
  const entry = POKEMON_AUDIO_MAP[dexId];
  if (!entry) return undefined;

  const localized =
    entry[locale] ??
    (locale === 'zh-TW' ? entry.ja : undefined);

  return {
    feed: localized?.feed ?? entry.default.feed,
    skill: localized?.skill ?? entry.default.skill,
  };
}

const audioCache = new Map<string, HTMLAudioElement>();

function getOrCreateAudio(src: string): HTMLAudioElement | null {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
  let base = audioCache.get(src);
  if (!base) {
    base = new Audio(src);
    base.preload = 'auto';
    audioCache.set(src, base);
  }
  return base;
}

export function preloadPokemonAudio(dexId?: number): void {
  const set = resolvePokemonAudioSet(dexId);
  if (!set) return;
  if (set.feed) getOrCreateAudio(set.feed);
  if (set.skill) getOrCreateAudio(set.skill);
}

subscribePokemonVoiceLocale((locale) => {
  Object.keys(POKEMON_AUDIO_MAP).forEach((key) => {
    const set = resolvePokemonAudioSet(Number(key), locale);
    if (set?.feed) getOrCreateAudio(set.feed);
    if (set?.skill) getOrCreateAudio(set.skill);
  });
});

function playAudioClip(src: string, volume = 0.72): HTMLAudioElement | null {
  const base = getOrCreateAudio(src);
  if (!base) return null;
  try {
    // 若当前实例正在播放，则新建临时实例叠播，避免打断
    const player = base.paused ? base : new Audio(src);
    player.currentTime = 0;
    player.volume = volume;
    const p = player.play();
    if (p && typeof p.catch === 'function') {
      p.catch(() => {
        // 忽略浏览器自动播放策略限制
      });
    }
    return player;
  } catch {
    return null;
  }
}

export function hasPokemonFeedSound(dexId?: number): boolean {
  return Boolean(resolvePokemonAudioSet(dexId)?.feed);
}

/**
 * 宝可梦默认语音（点击悬浮球时播放对应宝可梦招牌口头禅）
 */
export function playPokemonDefaultCry(dexId?: number): void {
  const src = resolvePokemonAudioSet(dexId)?.feed;
  if (src) {
    playAudioClip(src, 0.72);
  }
}

/**
 * 宝可梦投喂音效：命中对应图鉴原版语音则播放，否则回落默认樱桃咀嚼音效
 */
export function playPokemonFeedSound(dexId?: number): void {
  const src = resolvePokemonAudioSet(dexId)?.feed;
  if (src) {
    playAudioClip(src, 0.72);
    return;
  }
  playCherryChompSound();
}

/**
 * 宝可梦技能音效（不带定时回调）
 */
export function playPokemonSkillSound(dexId?: number, metronomeRolledDexId?: number): void {
  const effectiveDexId = dexId === 175 && metronomeRolledDexId ? metronomeRolledDexId : dexId;
  const src = resolvePokemonAudioSet(effectiveDexId)?.skill;
  if (src) {
    playAudioClip(src, 0.78);
  }
}

/**
 * 播放技能语音并在「语音结束前一点」触发技能特效回调，避免声音未出技能先放
 */
export function playPokemonSkillWithSyncCue(
  dexId: number | undefined,
  onLaunchCue: () => void
): void {
  const src = resolvePokemonAudioSet(dexId)?.skill;
  if (!src || typeof window === 'undefined' || typeof Audio === 'undefined') {
    onLaunchCue();
    return;
  }

  const base = getOrCreateAudio(src);
  if (!base) {
    onLaunchCue();
    return;
  }

  const player = base.paused ? base : new Audio(src);
  player.currentTime = 0;
  player.volume = 0.78;

  let fired = false;
  let pollTimer: number | null = null;
  let safetyTimer: number | null = null;

  const cleanup = () => {
    if (pollTimer !== null) {
      window.clearInterval(pollTimer);
      pollTimer = null;
    }
    if (safetyTimer !== null) {
      window.clearTimeout(safetyTimer);
      safetyTimer = null;
    }
    player.removeEventListener('timeupdate', checkCue);
    player.removeEventListener('ended', fireOnce);
    player.removeEventListener('error', fireOnce);
  };

  const fireOnce = () => {
    if (fired) return;
    fired = true;
    cleanup();
    onLaunchCue();
  };

  const checkCue = () => {
    if (fired) return;
    const dur = player.duration;
    if (!Number.isFinite(dur) || dur <= 0) return;
    // 在语音结束前约 0.55s ~ 1.1s 释放技能（确保声音先出来、收尾瞬间技能炸裂）
    const leadSec = Math.min(1.1, Math.max(0.55, dur * 0.25));
    const triggerAt = Math.max(0.08, dur - leadSec);
    if (player.currentTime >= triggerAt) {
      fireOnce();
    }
  };

  player.addEventListener('timeupdate', checkCue);
  player.addEventListener('ended', fireOnce);
  player.addEventListener('error', fireOnce);

  pollTimer = window.setInterval(checkCue, 40);
  safetyTimer = window.setTimeout(fireOnce, 6500);

  try {
    const playPromise = player.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        fireOnce();
      });
    }
  } catch {
    fireOnce();
  }
}

export interface PokemonReminderOptions {
  dexId?: number;
  repeats?: number;
  gapMs?: number;
  onPlayChime?: () => void;
  onComplete?: () => void;
}

/**
 * 番茄钟结束多轮语音 + 提示音提醒（依次清晰播报多次，避免重叠，支持随时取消）
 */
export function playPokemonReminderSequence(options: PokemonReminderOptions): () => void {
  const {
    dexId,
    repeats = 3,
    gapMs = 420,
    onPlayChime,
    onComplete,
  } = options;

  let cancelled = false;
  let activeTimer: number | null = null;
  let activeSafetyTimer: number | null = null;
  let activeAudio: HTMLAudioElement | null = null;

  const cleanupAudioListeners = () => {
    if (activeSafetyTimer !== null) {
      window.clearTimeout(activeSafetyTimer);
      activeSafetyTimer = null;
    }
    if (activeAudio) {
      activeAudio.onended = null;
      activeAudio.onerror = null;
    }
  };

  const cancel = () => {
    cancelled = true;
    if (activeTimer !== null) {
      window.clearTimeout(activeTimer);
      activeTimer = null;
    }
    cleanupAudioListeners();
    if (activeAudio) {
      try {
        activeAudio.pause();
        activeAudio.currentTime = 0;
      } catch {}
      activeAudio = null;
    }
  };

  if (typeof window === 'undefined' || repeats <= 0) {
    return cancel;
  }

  const src = resolvePokemonAudioSet(dexId)?.feed;

  const scheduleNext = (nextRound: number, delayMs: number) => {
    if (cancelled) return;
    if (nextRound >= repeats) {
      onComplete?.();
      return;
    }
    activeTimer = window.setTimeout(() => {
      activeTimer = null;
      runRound(nextRound);
    }, delayMs);
  };

  const runRound = (round: number) => {
    if (cancelled) return;

    if (!src || typeof Audio === 'undefined') {
      onPlayChime?.();
      scheduleNext(round + 1, 1200);
      return;
    }

    try {
      const player = new Audio(src);
      player.volume = 0.8;
      activeAudio = player;

      let advanced = false;
      const finishRound = () => {
        if (advanced || cancelled) return;
        advanced = true;
        cleanupAudioListeners();
        activeAudio = null;
        scheduleNext(round + 1, gapMs);
      };

      player.onended = finishRound;
      player.onerror = () => {
        onPlayChime?.();
        finishRound();
      };
      activeSafetyTimer = window.setTimeout(finishRound, 2400);

      const p = player.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (!advanced && !cancelled) {
            cleanupAudioListeners();
            activeAudio = null;
            advanced = true;
            onPlayChime?.();
            scheduleNext(round + 1, 1100);
          }
        });
      }
    } catch {
      onPlayChime?.();
      scheduleNext(round + 1, 1200);
    }
  };

  runRound(0);
  return cancel;
}
