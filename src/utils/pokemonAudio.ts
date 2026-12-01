import { playCherryChompSound } from './cherryAudio';

interface PokemonAudioSet {
  feed?: string;
  skill?: string;
}

// 原版动画片宝可梦语音映射（7 只已实装宝可梦全覆盖）
const POKEMON_AUDIO_MAP: Record<number, PokemonAudioSet> = {
  1: {
    feed: '/assets/audio/pokemon/1-feed.mp3',
    skill: '/assets/audio/pokemon/1-skill.wav',
  },
  4: {
    feed: '/assets/audio/pokemon/4-feed.mp3',
    skill: '/assets/audio/pokemon/4-skill.wav',
  },
  7: {
    feed: '/assets/audio/pokemon/7-feed.mp3',
    skill: '/assets/audio/pokemon/7-skill.ogg',
  },
  25: {
    feed: '/assets/audio/pokemon/25-feed.mp3',
    skill: '/assets/audio/pokemon/25-skill.mp3',
  },
  54: {
    feed: '/assets/audio/pokemon/54-feed.mp3',
    skill: '/assets/audio/pokemon/54-skill.mp3',
  },
  133: {
    feed: '/assets/audio/pokemon/133-feed.mp3',
    skill: '/assets/audio/pokemon/133-skill.mp3',
  },
  175: {
    feed: '/assets/audio/pokemon/175-cry.wav',
    skill: '/assets/audio/pokemon/175-cry.wav',
  },
};

const audioCache = new Map<string, HTMLAudioElement>();

function playAudioClip(src: string, volume = 0.72): void {
  if (typeof window === 'undefined' || typeof Audio === 'undefined') return;
  try {
    let base = audioCache.get(src);
    if (!base) {
      base = new Audio(src);
      base.preload = 'auto';
      audioCache.set(src, base);
    }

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
  } catch {
    // 忽略音频播放异常
  }
}

export function hasPokemonFeedSound(dexId?: number): boolean {
  return Boolean(dexId && POKEMON_AUDIO_MAP[dexId]?.feed);
}

/**
 * 宝可梦投喂音效：命中对应图鉴原版语音则播放，否则回落默认樱桃咀嚼音效
 */
export function playPokemonFeedSound(dexId?: number): void {
  const src = dexId ? POKEMON_AUDIO_MAP[dexId]?.feed : undefined;
  if (src) {
    playAudioClip(src, 0.72);
    return;
  }
  playCherryChompSound();
}

/**
 * 宝可梦技能音效：播放对应图鉴原版技能语音（支持波克比挥指抽中时联动触发）
 */
export function playPokemonSkillSound(dexId?: number, metronomeRolledDexId?: number): void {
  const effectiveDexId = dexId === 175 && metronomeRolledDexId ? metronomeRolledDexId : dexId;
  const src = effectiveDexId ? POKEMON_AUDIO_MAP[effectiveDexId]?.skill : undefined;
  if (src) {
    playAudioClip(src, 0.78);
  }
}
