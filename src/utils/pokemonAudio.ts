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
  2: {
    default: {
      feed: '/assets/audio/pokemon/2-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/2-cry.ogg?v=3',
    },
  },
  3: {
    default: {
      feed: '/assets/audio/pokemon/3-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/3-cry.ogg?v=3',
    },
  },
  4: {
    default: {
      feed: '/assets/audio/pokemon/4-feed.mp3',
      skill: '/assets/audio/pokemon/4-skill.wav',
    },
  },
  5: {
    default: {
      feed: '/assets/audio/pokemon/5-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/5-cry.ogg?v=3',
    },
  },
  6: {
    default: {
      feed: '/assets/audio/pokemon/6-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/6-cry.ogg?v=3',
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
  8: {
    default: {
      feed: '/assets/audio/pokemon/8-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/8-cry.ogg?v=3',
    },
  },
  9: {
    default: {
      feed: '/assets/audio/pokemon/9-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/9-cry.ogg?v=3',
    },
  },
  25: {
    // 皮卡丘点击/喂食使用《去皮》搭档皮卡丘原声 "Pika-Pika!"
    default: {
      feed: '/assets/audio/pokemon/25-feed.mp3?v=4',
      skill: '/assets/audio/pokemon/25-skill.mp3',
    },
  },
  26: {
    default: {
      feed: '/assets/audio/pokemon/26-cry.ogg?v=3',
      skill: '/assets/audio/pokemon/26-cry.ogg?v=3',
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
  129: {
    default: {
      feed: '/assets/audio/pokemon/129-cry.ogg',
      skill: '/assets/audio/pokemon/129-cry.ogg',
    },
  },
  130: {
    default: {
      feed: '/assets/audio/pokemon/130-cry.ogg',
      skill: '/assets/audio/pokemon/130-cry.ogg',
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
  134: {
    default: {
      feed: '/assets/audio/pokemon/134-cry.ogg',
      skill: '/assets/audio/pokemon/134-cry.ogg',
    },
  },
  135: {
    default: {
      feed: '/assets/audio/pokemon/135-cry.ogg',
      skill: '/assets/audio/pokemon/135-cry.ogg',
    },
  },
  136: {
    default: {
      feed: '/assets/audio/pokemon/136-cry.ogg',
      skill: '/assets/audio/pokemon/136-cry.ogg',
    },
  },
  147: {
    default: {
      feed: '/assets/audio/pokemon/147-cry.ogg',
      skill: '/assets/audio/pokemon/147-cry.ogg',
    },
  },
  148: {
    default: {
      feed: '/assets/audio/pokemon/148-cry.ogg',
      skill: '/assets/audio/pokemon/148-cry.ogg',
    },
  },
  149: {
    default: {
      feed: '/assets/audio/pokemon/149-cry.ogg',
      skill: '/assets/audio/pokemon/149-cry.ogg',
    },
  },
  175: {
    default: {
      feed: '/assets/audio/pokemon/175-cry.wav',
      skill: '/assets/audio/pokemon/175-cry.wav',
    },
  },
  176: {
    default: {
      feed: '/assets/audio/pokemon/176-cry.ogg',
      skill: '/assets/audio/pokemon/176-cry.ogg',
    },
  },
  196: {
    default: {
      feed: '/assets/audio/pokemon/196-cry.ogg',
      skill: '/assets/audio/pokemon/196-cry.ogg',
    },
  },
  197: {
    default: {
      feed: '/assets/audio/pokemon/197-cry.ogg',
      skill: '/assets/audio/pokemon/197-cry.ogg',
    },
  },
  468: {
    default: {
      feed: '/assets/audio/pokemon/468-cry.ogg',
      skill: '/assets/audio/pokemon/468-cry.ogg',
    },
  },
  470: {
    default: {
      feed: '/assets/audio/pokemon/470-cry.ogg',
      skill: '/assets/audio/pokemon/470-cry.ogg',
    },
  },
  471: {
    default: {
      feed: '/assets/audio/pokemon/471-cry.ogg',
      skill: '/assets/audio/pokemon/471-cry.ogg',
    },
  },
  700: {
    default: {
      feed: '/assets/audio/pokemon/700-cry.ogg',
      skill: '/assets/audio/pokemon/700-cry.ogg',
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

/**
 * 宝可梦进化仪式 Web Audio 音效：蓄力上升脉冲 + 蜕变闪光 + 胜利大三和弦
 */
export function playEvolutionCeremonySound(): () => void {
  if (typeof window === 'undefined') return () => {};
  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return () => {};

  let ctx: AudioContext | null = null;
  let closed = false;
  const timers: number[] = [];

  try {
    ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    const playTone = (
      freq: number,
      startOffsetSec: number,
      durationSec: number,
      type: OscillatorType,
      peakGain: number
    ) => {
      if (!ctx || closed) return;
      const now = ctx.currentTime + startOffsetSec;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(peakGain, now + 0.018);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + durationSec + 0.02);
    };

    // Phase 1 & 2: Rising morph pulses (accelerating tension)
    const morphNotes = [
      { t: 0.05, f: 392.0, d: 0.18 },
      { t: 0.30, f: 440.0, d: 0.18 },
      { t: 0.55, f: 493.88, d: 0.18 },
      { t: 0.80, f: 523.25, d: 0.16 },
      { t: 1.02, f: 587.33, d: 0.14 },
      { t: 1.22, f: 659.25, d: 0.13 },
      { t: 1.40, f: 698.46, d: 0.12 },
      { t: 1.56, f: 783.99, d: 0.11 },
      { t: 1.70, f: 880.0, d: 0.10 },
      { t: 1.83, f: 987.77, d: 0.10 },
      { t: 1.95, f: 1046.5, d: 0.12 },
    ];
    for (const n of morphNotes) {
      playTone(n.f, n.t, n.d, 'triangle', 0.055);
    }

    // Phase 3 & 4 (~2.18s): Supernova shimmer + triumphant major chord fanfare
    playTone(1046.5, 2.18, 0.22, 'sine', 0.08);
    playTone(1318.51, 2.26, 0.22, 'sine', 0.08);
    playTone(1567.98, 2.34, 0.26, 'sine', 0.085);
    playTone(2093.0, 2.42, 0.65, 'triangle', 0.09);
    playTone(1046.5, 2.42, 0.65, 'sine', 0.06);
    playTone(1567.98, 2.42, 0.65, 'sine', 0.05);

    timers.push(
      window.setTimeout(() => {
        if (ctx && !closed) {
          ctx.close().catch(() => {});
          ctx = null;
        }
      }, 3600)
    );
  } catch {
    // Ignore autoplay or Web Audio errors
  }

  return () => {
    closed = true;
    for (const t of timers) {
      window.clearTimeout(t);
    }
    if (ctx) {
      ctx.close().catch(() => {});
      ctx = null;
    }
  };
}
