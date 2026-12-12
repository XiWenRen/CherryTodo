export type SkillTier = 'low' | 'mid' | 'high';

export interface PokemonSkillSpec {
  key: string;
  name: string;
  tier: SkillTier;
  minLevel: number;
  accentColor: string;
  description: string;
}

export interface PokemonEvolutionStage {
  stageIndex: number;
  dexId: number;
  name: string;
  badge: string;
  accentColor: string;
  evolveLevel: number;
  tagline: string;
  mouthAnchor: { left: string; top: string };
  skills: PokemonSkillSpec[];
}

export interface PokemonEvolutionLine {
  themeId: string;
  stages: PokemonEvolutionStage[];
}

export interface ResolvedStageAndSkill {
  stage: PokemonEvolutionStage;
  nextStage?: PokemonEvolutionStage;
  skill: PokemonSkillSpec;
  canEvolve: boolean;
}

export const POKEMON_EVOLUTION_LINES: Record<string, PokemonEvolutionLine> = {
  'poke-pikachu': {
    themeId: 'poke-pikachu',
    stages: [
      {
        stageIndex: 0,
        dexId: 25,
        name: '皮卡丘',
        badge: '#025 电',
        accentColor: '#EAB308',
        evolveLevel: 1,
        tagline: '初始伴侣 · 蓄满电囊的元气电鼠',
        mouthAnchor: { left: '50%', top: '54%' },
        skills: [
          {
            key: 'electric_low',
            name: '电击',
            tier: 'low',
            minLevel: 1,
            accentColor: '#FACC15',
            description: '轻巧跃动的初级电火花，适合新手期整理节奏',
          },
          {
            key: 'electric_mid',
            name: '电球',
            tier: 'mid',
            minLevel: 8,
            accentColor: '#EAB308',
            description: '凝聚高频金色电球轰击待办舞台',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 26,
        name: '雷丘',
        badge: '#026 电',
        accentColor: '#F59E0B',
        evolveLevel: 16,
        tagline: '进化形态 · 释放十万伏特的疾雷伙伴',
        mouthAnchor: { left: '43%', top: '24%' },
        skills: [
          {
            key: 'electric_high',
            name: '十万伏特',
            tier: 'high',
            minLevel: 16,
            accentColor: '#F59E0B',
            description: '全屏高能雷霆连锁，瞬间清扫繁杂任务',
          },
        ],
      },
    ],
  },
  'poke-charmander': {
    themeId: 'poke-charmander',
    stages: [
      {
        stageIndex: 0,
        dexId: 4,
        name: '小火龙',
        badge: '#004 火',
        accentColor: '#F97316',
        evolveLevel: 1,
        tagline: '初代火系 · 尾尖燃动不熄热忱之焰',
        mouthAnchor: { left: '48%', top: '48%' },
        skills: [
          {
            key: 'fire_low',
            name: '火花',
            tier: 'low',
            minLevel: 1,
            accentColor: '#FB923C',
            description: '跃动的小簇火星，点燃每日专注起点',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 5,
        name: '火恐龙',
        badge: '#005 火',
        accentColor: '#EA580C',
        evolveLevel: 16,
        tagline: '成长形态 · 炽烈喷射火焰的锐意火蜥',
        mouthAnchor: { left: '64%', top: '34%' },
        skills: [
          {
            key: 'fire_mid',
            name: '喷射火焰',
            tier: 'mid',
            minLevel: 16,
            accentColor: '#EA580C',
            description: '炽热火柱横扫待办卡片，强势推进进度',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 6,
        name: '喷火龙',
        badge: '#006 火 / 飞行',
        accentColor: '#DC2626',
        evolveLevel: 36,
        tagline: '完全体 · 展翼焚天的大字爆炎霸主',
        mouthAnchor: { left: '48%', top: '30%' },
        skills: [
          {
            key: 'fire_high',
            name: '大字爆炎',
            tier: 'high',
            minLevel: 36,
            accentColor: '#DC2626',
            description: '终极炎之奥义，大字烈焰席卷全屏',
          },
        ],
      },
    ],
  },
  'poke-bulbasaur': {
    themeId: 'poke-bulbasaur',
    stages: [
      {
        stageIndex: 0,
        dexId: 1,
        name: '妙蛙种子',
        badge: '#001 草 / 毒',
        accentColor: '#10B981',
        evolveLevel: 1,
        tagline: '初代草系 · 背负翡翠花苞的沉稳伙伴',
        mouthAnchor: { left: '42%', top: '58%' },
        skills: [
          {
            key: 'grass_low',
            name: '藤鞭',
            tier: 'low',
            minLevel: 1,
            accentColor: '#34D399',
            description: '灵巧舒展的翠绿藤蔓，轻柔梳理待办',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 2,
        name: '妙蛙草',
        badge: '#002 草 / 毒',
        accentColor: '#059669',
        evolveLevel: 16,
        tagline: '成长形态 · 含苞待放的飞叶快刀手',
        mouthAnchor: { left: '52%', top: '73%' },
        skills: [
          {
            key: 'grass_mid',
            name: '飞叶快刀',
            tier: 'mid',
            minLevel: 16,
            accentColor: '#059669',
            description: '锐利疾风叶刃精准切分繁琐事项',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 3,
        name: '妙蛙花',
        badge: '#003 草 / 毒',
        accentColor: '#047857',
        evolveLevel: 32,
        tagline: '完全体 · 盛放巨花汇聚日光束',
        mouthAnchor: { left: '30%', top: '77%' },
        skills: [
          {
            key: 'grass_high',
            name: '日光束',
            tier: 'high',
            minLevel: 32,
            accentColor: '#047857',
            description: '汇聚盛夏日光能量，释放翠金终极光束',
          },
        ],
      },
    ],
  },
  'poke-squirtle': {
    themeId: 'poke-squirtle',
    stages: [
      {
        stageIndex: 0,
        dexId: 7,
        name: '杰尼龟',
        badge: '#007 水',
        accentColor: '#38BDF8',
        evolveLevel: 1,
        tagline: '初代水系 · 螺旋浪花尾与圆润龟壳',
        mouthAnchor: { left: '33%', top: '48%' },
        skills: [
          {
            key: 'water_low',
            name: '水枪',
            tier: 'low',
            minLevel: 1,
            accentColor: '#38BDF8',
            description: '清澈灵动的水流冲击，洗去杂乱思绪',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 8,
        name: '卡咪龟',
        badge: '#008 水',
        accentColor: '#0284C7',
        evolveLevel: 16,
        tagline: '成长形态 · 蓬松浪耳与水之波动',
        mouthAnchor: { left: '33%', top: '48%' },
        skills: [
          {
            key: 'water_mid',
            name: '水之波动',
            tier: 'mid',
            minLevel: 16,
            accentColor: '#0284C7',
            description: '层层扩散的碧蓝水波，节律化重整队列',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 9,
        name: '水箭龟',
        badge: '#009 水',
        accentColor: '#1D4ED8',
        evolveLevel: 36,
        tagline: '完全体 · 双管高压水炮重装龟甲',
        mouthAnchor: { left: '50%', top: '35%' },
        skills: [
          {
            key: 'water_high',
            name: '水炮',
            tier: 'high',
            minLevel: 36,
            accentColor: '#1D4ED8',
            description: '双肩高压水炮轰鸣，强力冲刷全屏待办',
          },
        ],
      },
    ],
  },
  'poke-eevee': {
    themeId: 'poke-eevee',
    stages: [
      {
        stageIndex: 0,
        dexId: 133,
        name: '伊布',
        badge: '#133 一般',
        accentColor: '#C2855A',
        evolveLevel: 1,
        tagline: '无限可能 · 蓬松奶油围脖与灵巧长耳',
        mouthAnchor: { left: '50%', top: '50%' },
        skills: [
          {
            key: 'normal_low',
            name: '电光一闪',
            tier: 'low',
            minLevel: 1,
            accentColor: '#D97706',
            description: '迅捷无影的疾风突袭，快速响应待办',
          },
          {
            key: 'normal_high',
            name: '高速星星',
            tier: 'high',
            minLevel: 10,
            accentColor: '#C2855A',
            description: '漫天星芒弹幕精准追踪所有任务卡片',
          },
        ],
      },
    ],
  },
  'poke-psyduck': {
    themeId: 'poke-psyduck',
    stages: [
      {
        stageIndex: 0,
        dexId: 54,
        name: '可达鸭',
        badge: '#054 水',
        accentColor: '#F59E0B',
        evolveLevel: 1,
        tagline: '呆萌抱头 · 触发金色念力波纹的治愈鸭',
        mouthAnchor: { left: '50%', top: '50%' },
        skills: [
          {
            key: 'psychic_low',
            name: '念力',
            tier: 'low',
            minLevel: 1,
            accentColor: '#A855F7',
            description: '轻柔的淡紫念力涟漪，抚平焦虑',
          },
          {
            key: 'psychic_high',
            name: '精神强念',
            tier: 'high',
            minLevel: 10,
            accentColor: '#F59E0B',
            description: '爆发金色超能场域，重塑全局秩序',
          },
        ],
      },
    ],
  },
  'poke-togepi': {
    themeId: 'poke-togepi',
    stages: [
      {
        stageIndex: 0,
        dexId: 175,
        name: '波克比',
        badge: '#175 妖精',
        accentColor: '#F43F5E',
        evolveLevel: 1,
        tagline: '针刺蛋壳 · 带来今日好运的快乐小不点',
        mouthAnchor: { left: '50%', top: '45%' },
        skills: [
          {
            key: 'metronome',
            name: '挥指',
            tier: 'high',
            minLevel: 1,
            accentColor: '#F43F5E',
            description: '摇动小手指随机施展任意伙伴绝招',
          },
        ],
      },
    ],
  },
};

export function getEvolutionLine(themeId: string): PokemonEvolutionLine | undefined {
  return POKEMON_EVOLUTION_LINES[themeId];
}

export function getNextEvolutionStage(
  themeId: string,
  stageIndex: number
): PokemonEvolutionStage | undefined {
  const line = getEvolutionLine(themeId);
  if (!line || line.stages.length === 0) return undefined;
  const clampedIndex = Math.max(0, Math.min(Math.floor(stageIndex), line.stages.length - 1));
  return line.stages[clampedIndex + 1];
}

export function resolveStageAndSkill(
  themeId: string,
  level: number,
  stageIndex: number
): ResolvedStageAndSkill | null {
  const line = getEvolutionLine(themeId);
  if (!line || line.stages.length === 0) return null;

  const clampedIndex = Math.max(0, Math.min(Math.floor(stageIndex), line.stages.length - 1));
  const stage = line.stages[clampedIndex];
  const nextStage = line.stages[clampedIndex + 1];
  const safeLevel = Math.max(1, Math.floor(level));
  const canEvolve = Boolean(nextStage && safeLevel >= nextStage.evolveLevel);

  const availableSkills = line.stages
    .slice(0, clampedIndex + 1)
    .flatMap((s) => s.skills);

  const unlockedSkills = availableSkills.filter((s) => safeLevel >= s.minLevel);
  const skill =
    unlockedSkills[unlockedSkills.length - 1] ??
    stage.skills[0] ??
    line.stages[0].skills[0];

  return {
    stage,
    nextStage,
    skill,
    canEvolve,
  };
}
