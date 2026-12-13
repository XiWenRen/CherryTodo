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
  isBranchingEvolution?: boolean;
  stages: PokemonEvolutionStage[];
}

export interface ResolvedStageAndSkill {
  stage: PokemonEvolutionStage;
  nextStage?: PokemonEvolutionStage;
  branchStages?: PokemonEvolutionStage[];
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
    isBranchingEvolution: true,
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
      {
        stageIndex: 1,
        dexId: 134,
        name: '水伊布',
        badge: '#134 水',
        accentColor: '#38BDF8',
        evolveLevel: 16,
        tagline: '伊布水系进化 · 蔚蓝鳍尾与颈部白环',
        mouthAnchor: { left: '53%', top: '46%' },
        skills: [
          {
            key: 'water_high',
            name: '水炮',
            tier: 'high',
            minLevel: 16,
            accentColor: '#38BDF8',
            description: '碧蓝高压水柱横扫待办队列，澄澈高效',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 135,
        name: '雷伊布',
        badge: '#135 电',
        accentColor: '#FACC15',
        evolveLevel: 16,
        tagline: '伊布电系进化 · 疾驰电芒与锐利颈毛',
        mouthAnchor: { left: '39%', top: '49%' },
        skills: [
          {
            key: 'electric_high',
            name: '十万伏特',
            tier: 'high',
            minLevel: 16,
            accentColor: '#FACC15',
            description: '极速金色电弧连锁，瞬间激活行动力',
          },
        ],
      },
      {
        stageIndex: 3,
        dexId: 136,
        name: '火伊布',
        badge: '#136 火',
        accentColor: '#F97316',
        evolveLevel: 16,
        tagline: '伊布火系进化 · 蓬松赤金火焰围脖',
        mouthAnchor: { left: '29%', top: '55%' },
        skills: [
          {
            key: 'fire_high',
            name: '大字爆炎',
            tier: 'high',
            minLevel: 16,
            accentColor: '#F97316',
            description: '炽热赤焰席卷待办舞台，燃尽拖延',
          },
        ],
      },
      {
        stageIndex: 4,
        dexId: 196,
        name: '太阳伊布',
        badge: '#196 超能力',
        accentColor: '#C084FC',
        evolveLevel: 16,
        tagline: '伊布超能进化 · 额间红宝石与分叉长尾',
        mouthAnchor: { left: '66%', top: '57%' },
        skills: [
          {
            key: 'psychic_high',
            name: '精神强念',
            tier: 'high',
            minLevel: 16,
            accentColor: '#C084FC',
            description: '预知未来般的超能场域，精准梳理待办',
          },
        ],
      },
      {
        stageIndex: 5,
        dexId: 197,
        name: '月亮伊布',
        badge: '#197 恶',
        accentColor: '#64748B',
        evolveLevel: 16,
        tagline: '伊布月夜进化 · 玄黑身躯与发光金环',
        mouthAnchor: { left: '33%', top: '53%' },
        skills: [
          {
            key: 'dark_high',
            name: '恶之波动',
            tier: 'high',
            minLevel: 16,
            accentColor: '#818CF8',
            description: '月夜下扩散的深邃暗影波动，沉稳清场',
          },
        ],
      },
      {
        stageIndex: 6,
        dexId: 470,
        name: '叶伊布',
        badge: '#470 草',
        accentColor: '#22C55E',
        evolveLevel: 16,
        tagline: '伊布草系进化 · 翠绿叶耳与清新草香',
        mouthAnchor: { left: '30%', top: '54%' },
        skills: [
          {
            key: 'grass_mid',
            name: '飞叶快刀',
            tier: 'high',
            minLevel: 16,
            accentColor: '#22C55E',
            description: '锐利翠绿叶刃轻盈切割繁杂事项',
          },
        ],
      },
      {
        stageIndex: 7,
        dexId: 471,
        name: '冰伊布',
        badge: '#471 冰',
        accentColor: '#22D3EE',
        evolveLevel: 16,
        tagline: '伊布冰系进化 · 冰晶双耳与菱形寒纹',
        mouthAnchor: { left: '28%', top: '49%' },
        skills: [
          {
            key: 'ice_high',
            name: '冰冻光束',
            tier: 'high',
            minLevel: 16,
            accentColor: '#22D3EE',
            description: '澄澈寒冰光束冻结焦虑，冷静专注',
          },
        ],
      },
      {
        stageIndex: 8,
        dexId: 700,
        name: '仙子伊布',
        badge: '#700 妖精',
        accentColor: '#F472B6',
        evolveLevel: 16,
        tagline: '伊布妖精进化 · 蝴蝶结与飘逸缎带触角',
        mouthAnchor: { left: '22%', top: '54%' },
        skills: [
          {
            key: 'fairy_high',
            name: '月亮之力',
            tier: 'high',
            minLevel: 16,
            accentColor: '#F472B6',
            description: '温柔治愈的粉金星月光辉照亮全屏待办',
          },
        ],
      },
    ],
  },
  'poke-vaporeon': {
    themeId: 'poke-vaporeon',
    stages: [
      {
        stageIndex: 0,
        dexId: 134,
        name: '水伊布',
        badge: '#134 水',
        accentColor: '#38BDF8',
        evolveLevel: 1,
        tagline: '伊布水系进化 · 蔚蓝鳍尾与颈部白环',
        mouthAnchor: { left: '53%', top: '46%' },
        skills: [
          {
            key: 'water_mid',
            name: '水之波动',
            tier: 'mid',
            minLevel: 1,
            accentColor: '#38BDF8',
            description: '碧蓝波动涟漪整理待办节奏',
          },
          {
            key: 'water_high',
            name: '水炮',
            tier: 'high',
            minLevel: 12,
            accentColor: '#0284C7',
            description: '高压水柱横扫全屏待办队列',
          },
        ],
      },
    ],
  },
  'poke-jolteon': {
    themeId: 'poke-jolteon',
    stages: [
      {
        stageIndex: 0,
        dexId: 135,
        name: '雷伊布',
        badge: '#135 电',
        accentColor: '#FACC15',
        evolveLevel: 1,
        tagline: '伊布电系进化 · 疾驰电芒与锐利颈毛',
        mouthAnchor: { left: '39%', top: '49%' },
        skills: [
          {
            key: 'electric_mid',
            name: '电球',
            tier: 'mid',
            minLevel: 1,
            accentColor: '#FACC15',
            description: '高速凝聚金色电球推进清单',
          },
          {
            key: 'electric_high',
            name: '十万伏特',
            tier: 'high',
            minLevel: 12,
            accentColor: '#EAB308',
            description: '极速金色电弧连锁清场',
          },
        ],
      },
    ],
  },
  'poke-flareon': {
    themeId: 'poke-flareon',
    stages: [
      {
        stageIndex: 0,
        dexId: 136,
        name: '火伊布',
        badge: '#136 火',
        accentColor: '#F97316',
        evolveLevel: 1,
        tagline: '伊布火系进化 · 蓬松赤金火焰围脖',
        mouthAnchor: { left: '29%', top: '55%' },
        skills: [
          {
            key: 'fire_mid',
            name: '喷射火焰',
            tier: 'mid',
            minLevel: 1,
            accentColor: '#F97316',
            description: '炽热火柱点燃每日执行力',
          },
          {
            key: 'fire_high',
            name: '大字爆炎',
            tier: 'high',
            minLevel: 12,
            accentColor: '#EA580C',
            description: '盛大炎字烈焰横扫全屏',
          },
        ],
      },
    ],
  },
  'poke-espeon': {
    themeId: 'poke-espeon',
    stages: [
      {
        stageIndex: 0,
        dexId: 196,
        name: '太阳伊布',
        badge: '#196 超能力',
        accentColor: '#C084FC',
        evolveLevel: 1,
        tagline: '伊布超能进化 · 额间红宝石与分叉长尾',
        mouthAnchor: { left: '66%', top: '57%' },
        skills: [
          {
            key: 'psychic_low',
            name: '念力',
            tier: 'low',
            minLevel: 1,
            accentColor: '#C084FC',
            description: '轻盈紫光涟漪平稳整理思绪',
          },
          {
            key: 'psychic_high',
            name: '精神强念',
            tier: 'high',
            minLevel: 10,
            accentColor: '#A855F7',
            description: '爆发超能光环重构待办秩序',
          },
        ],
      },
    ],
  },
  'poke-umbreon': {
    themeId: 'poke-umbreon',
    stages: [
      {
        stageIndex: 0,
        dexId: 197,
        name: '月亮伊布',
        badge: '#197 恶',
        accentColor: '#64748B',
        evolveLevel: 1,
        tagline: '伊布月夜进化 · 玄黑身躯与发光金环',
        mouthAnchor: { left: '33%', top: '53%' },
        skills: [
          {
            key: 'dark_high',
            name: '恶之波动',
            tier: 'high',
            minLevel: 1,
            accentColor: '#818CF8',
            description: '深邃月夜暗影波纹沉稳推进待办',
          },
        ],
      },
    ],
  },
  'poke-leafeon': {
    themeId: 'poke-leafeon',
    stages: [
      {
        stageIndex: 0,
        dexId: 470,
        name: '叶伊布',
        badge: '#470 草',
        accentColor: '#22C55E',
        evolveLevel: 1,
        tagline: '伊布草系进化 · 翠绿叶耳与清新草香',
        mouthAnchor: { left: '30%', top: '54%' },
        skills: [
          {
            key: 'grass_mid',
            name: '飞叶快刀',
            tier: 'high',
            minLevel: 1,
            accentColor: '#22C55E',
            description: '翠绿叶刃轻快切割待办清单',
          },
        ],
      },
    ],
  },
  'poke-glaceon': {
    themeId: 'poke-glaceon',
    stages: [
      {
        stageIndex: 0,
        dexId: 471,
        name: '冰伊布',
        badge: '#471 冰',
        accentColor: '#22D3EE',
        evolveLevel: 1,
        tagline: '伊布冰系进化 · 冰晶双耳与菱形寒纹',
        mouthAnchor: { left: '28%', top: '49%' },
        skills: [
          {
            key: 'ice_high',
            name: '冰冻光束',
            tier: 'high',
            minLevel: 1,
            accentColor: '#22D3EE',
            description: '剔透冰晶射线冷静冻结杂念',
          },
        ],
      },
    ],
  },
  'poke-sylveon': {
    themeId: 'poke-sylveon',
    stages: [
      {
        stageIndex: 0,
        dexId: 700,
        name: '仙子伊布',
        badge: '#700 妖精',
        accentColor: '#F472B6',
        evolveLevel: 1,
        tagline: '伊布妖精进化 · 蝴蝶结与飘逸缎带触角',
        mouthAnchor: { left: '22%', top: '54%' },
        skills: [
          {
            key: 'fairy_high',
            name: '月亮之力',
            tier: 'high',
            minLevel: 1,
            accentColor: '#F472B6',
            description: '粉金妖精星光温柔守护今日节奏',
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
      {
        stageIndex: 1,
        dexId: 176,
        name: '波克基古',
        badge: '#176 妖精 / 飞行',
        accentColor: '#FB7185',
        evolveLevel: 16,
        tagline: '幸福使者 · 展翅散播欢乐光辉的幸运伙伴',
        mouthAnchor: { left: '54%', top: '34%' },
        skills: [
          {
            key: 'fairy_high',
            name: '魔法闪耀',
            tier: 'mid',
            minLevel: 16,
            accentColor: '#FB7185',
            description: '绽放柔和星月闪光，轻快梳理待办',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 468,
        name: '波克基斯',
        badge: '#468 妖精 / 飞行',
        accentColor: '#F43F5E',
        evolveLevel: 32,
        tagline: '祝福之翼 · 乘风翱翔带来灵感与平静',
        mouthAnchor: { left: '57%', top: '41%' },
        skills: [
          {
            key: 'flying_high',
            name: '空气斩',
            tier: 'high',
            minLevel: 32,
            accentColor: '#F43F5E',
            description: '凌厉祝福风刃划破长空，高效清场',
          },
        ],
      },
    ],
  },
  'poke-gyarados': {
    themeId: 'poke-gyarados',
    stages: [
      {
        stageIndex: 0,
        dexId: 129,
        name: '鲤鱼王',
        badge: '#129 水',
        accentColor: '#EF4444',
        evolveLevel: 1,
        tagline: '跃龙门前 · 勤恳水溅跃蓄力的呆萌小鱼',
        mouthAnchor: { left: '6%', top: '42%' },
        skills: [
          {
            key: 'water_splash',
            name: '水溅跃',
            tier: 'low',
            minLevel: 1,
            accentColor: '#38BDF8',
            description: '奋力扑腾跃起晶莹水花，蓄势待发',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 130,
        name: '暴鲤龙',
        badge: '#130 水 / 飞行',
        accentColor: '#0284C7',
        evolveLevel: 20,
        tagline: '凶猛海龙 · 乘风破浪的霸气图腾',
        mouthAnchor: { left: '64%', top: '53%' },
        skills: [
          {
            key: 'hyper_beam',
            name: '破坏光线',
            tier: 'high',
            minLevel: 20,
            accentColor: '#0284C7',
            description: '终极破坏光束横扫全场，势不可挡',
          },
        ],
      },
    ],
  },
  'poke-dragonite': {
    themeId: 'poke-dragonite',
    stages: [
      {
        stageIndex: 0,
        dexId: 147,
        name: '迷你龙',
        badge: '#147 龙',
        accentColor: '#60A5FA',
        evolveLevel: 1,
        tagline: '秘境幼龙 · 灵动游曳的翡翠眼眸小龙',
        mouthAnchor: { left: '23%', top: '47%' },
        skills: [
          {
            key: 'dragon_low',
            name: '龙卷风',
            tier: 'low',
            minLevel: 1,
            accentColor: '#60A5FA',
            description: '卷起轻盈龙系旋风梳理待办队列',
          },
        ],
      },
      {
        stageIndex: 1,
        dexId: 148,
        name: '哈克龙',
        badge: '#148 龙',
        accentColor: '#3B82F6',
        evolveLevel: 16,
        tagline: '圣洁长龙 · 颈尾晶珠呼风唤雨的优雅神兽雏形',
        mouthAnchor: { left: '37%', top: '39%' },
        skills: [
          {
            key: 'dragon_mid',
            name: '龙息',
            tier: 'mid',
            minLevel: 16,
            accentColor: '#3B82F6',
            description: '吐出翠蓝龙之吐息贯穿任务舞台',
          },
        ],
      },
      {
        stageIndex: 2,
        dexId: 149,
        name: '快龙',
        badge: '#149 龙 / 飞行',
        accentColor: '#FB923C',
        evolveLevel: 36,
        tagline: '初代准神 · 温柔而强大的海洋信使',
        mouthAnchor: { left: '58%', top: '32%' },
        skills: [
          {
            key: 'dragon_high',
            name: '流星群',
            tier: 'high',
            minLevel: 36,
            accentColor: '#FB923C',
            description: '召唤漫天璀璨龙系流星轰击全场',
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
  if (line.isBranchingEvolution) {
    return clampedIndex === 0 ? line.stages[1] : undefined;
  }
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
  const branchStages =
    line.isBranchingEvolution && clampedIndex === 0 ? line.stages.slice(1) : undefined;
  const nextStage = line.isBranchingEvolution
    ? clampedIndex === 0
      ? line.stages[1]
      : undefined
    : line.stages[clampedIndex + 1];
  const safeLevel = Math.max(1, Math.floor(level));
  const canEvolve = Boolean(nextStage && safeLevel >= nextStage.evolveLevel);

  const availableSkills = line.isBranchingEvolution
    ? clampedIndex === 0
      ? stage.skills
      : [...line.stages[0].skills, ...stage.skills]
    : line.stages.slice(0, clampedIndex + 1).flatMap((s) => s.skills);

  const unlockedSkills = availableSkills.filter((s) => safeLevel >= s.minLevel);
  const skill =
    unlockedSkills[unlockedSkills.length - 1] ??
    stage.skills[0] ??
    line.stages[0].skills[0];

  return {
    stage,
    nextStage,
    branchStages,
    skill,
    canEvolve,
  };
}
