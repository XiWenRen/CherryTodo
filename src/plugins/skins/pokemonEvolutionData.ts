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
      {
        stageIndex: 1,
        dexId: 55,
        name: '哥达鸭',
        badge: '#055 水',
        accentColor: '#0284C7',
        evolveLevel: 20,
        tagline: '进化形态 · 疾泳碧波与念力共振的优雅水鸭',
        mouthAnchor: { left: '48%', top: '28%' },
        skills: [
          {
            key: 'water_surf',
            name: '冲浪',
            tier: 'high',
            minLevel: 20,
            accentColor: '#0284C7',
            description: '卷起澄澈湛蓝巨浪冲刷全部待办',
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
  // Part A: 15 promoted comingSoon Pokémon (full 3-stage / 2-stage evolution chains)
  'poke-gengar': {
    themeId: 'poke-gengar',
    stages: [
      {
        stageIndex: 0, dexId: 92, name: '鬼斯', badge: '#092 幽灵 / 毒', accentColor: '#A855F7', evolveLevel: 1,
        tagline: '暗影初现 · 飘忽毒雾中的灵动幽魂', mouthAnchor: { left: '50%', top: '52%' },
        skills: [{ key: 'psychic_low', name: '黑夜魔影', tier: 'low', minLevel: 1, accentColor: '#A855F7', description: '轻巧的紫雾幻影涟漪，梳理零碎待办' }],
      },
      {
        stageIndex: 1, dexId: 93, name: '鬼斯通', badge: '#093 幽灵 / 毒', accentColor: '#9333EA', evolveLevel: 16,
        tagline: '成长形态 · 悬浮利爪释放暗影波动', mouthAnchor: { left: '50%', top: '46%' },
        skills: [{ key: 'dark_high', name: '恶之波动', tier: 'mid', minLevel: 16, accentColor: '#9333EA', description: '深邃黑紫波动扩散至任务舞台' }],
      },
      {
        stageIndex: 2, dexId: 94, name: '耿鬼', badge: '#094 幽灵 / 毒', accentColor: '#8B5CF6', evolveLevel: 32,
        tagline: '暗影顽童 · 标志性邪魅笑脸与暗影球', mouthAnchor: { left: '50%', top: '42%' },
        skills: [{ key: 'ghost_shadowball', name: '暗影球', tier: 'high', minLevel: 32, accentColor: '#8B5CF6', description: '凝聚黑紫幽灵能量球轰击并震飞任务' }],
      },
    ],
  },
  'poke-snorlax': {
    themeId: 'poke-snorlax',
    stages: [
      {
        stageIndex: 0, dexId: 446, name: '小卡比兽', badge: '#446 一般', accentColor: '#14B8A6', evolveLevel: 1,
        tagline: '贪吃宝宝 · 元气满满的小小大胃王', mouthAnchor: { left: '50%', top: '38%' },
        skills: [{ key: 'normal_low', name: '撞击', tier: 'low', minLevel: 1, accentColor: '#14B8A6', description: '元气小冲撞轻快推进日常事项' }],
      },
      {
        stageIndex: 1, dexId: 143, name: '卡比兽', badge: '#143 一般', accentColor: '#0D9488', evolveLevel: 20,
        tagline: '嗜睡巨兽 · 吃饱就睡的终极冲击担当', mouthAnchor: { left: '50%', top: '32%' },
        skills: [{ key: 'normal_gigaimpact', name: '终极冲击', tier: 'high', minLevel: 20, accentColor: '#0D9488', description: '全力冲撞释放震撼全屏的冲击波' }],
      },
    ],
  },
  'poke-lucario': {
    themeId: 'poke-lucario',
    stages: [
      {
        stageIndex: 0, dexId: 447, name: '利欧路', badge: '#447 格斗', accentColor: '#60A5FA', evolveLevel: 1,
        tagline: '波导雏形 · 敏锐灵动的自律小狼', mouthAnchor: { left: '48%', top: '34%' },
        skills: [{ key: 'normal_low', name: '电光一闪', tier: 'low', minLevel: 1, accentColor: '#60A5FA', description: '疾速残影突袭迅速响应待办' }],
      },
      {
        stageIndex: 1, dexId: 448, name: '路卡利欧', badge: '#448 格斗 / 钢', accentColor: '#3B82F6', evolveLevel: 20,
        tagline: '波导勇者 · 凝聚蓝白波导弹的自律武者', mouthAnchor: { left: '50%', top: '26%' },
        skills: [{ key: 'fighting_aurasphere', name: '波导弹', tier: 'high', minLevel: 20, accentColor: '#3B82F6', description: '汇聚湛蓝波导之力精准命中全部待办' }],
      },
    ],
  },
  'poke-tyranitar': {
    themeId: 'poke-tyranitar',
    stages: [
      {
        stageIndex: 0, dexId: 246, name: '幼基拉斯', badge: '#246 岩石 / 地面', accentColor: '#84CC16', evolveLevel: 1,
        tagline: '山岳幼兽 · 啃食土石积蓄巨力的萌岩龙', mouthAnchor: { left: '48%', top: '34%' },
        skills: [{ key: 'normal_low', name: '咬住', tier: 'low', minLevel: 1, accentColor: '#84CC16', description: '干脆利落的小突袭咬碎零散琐事' }],
      },
      {
        stageIndex: 1, dexId: 247, name: '沙基拉斯', badge: '#247 岩石 / 地面', accentColor: '#64748B', evolveLevel: 20,
        tagline: '坚壳茧态 · 蓄势喷薄的岩崩能量体', mouthAnchor: { left: '50%', top: '40%' },
        skills: [{ key: 'ground_earthquake', name: '岩崩', tier: 'mid', minLevel: 20, accentColor: '#65A30D', description: '震动大地掀起裂隙与碎岩' }],
      },
      {
        stageIndex: 2, dexId: 248, name: '班基拉斯', badge: '#248 岩石 / 恶', accentColor: '#65A30D', evolveLevel: 36,
        tagline: '城都准神 · 震动山岳的尖石攻击霸主', mouthAnchor: { left: '44%', top: '26%' },
        skills: [{ key: 'rock_stoneedge', name: '尖石攻击', tier: 'high', minLevel: 36, accentColor: '#65A30D', description: '唤起锋利岩柱刺穿并震碎任务卡片' }],
      },
    ],
  },
  'poke-salamence': {
    themeId: 'poke-salamence',
    stages: [
      {
        stageIndex: 0, dexId: 371, name: '宝贝龙', badge: '#371 龙', accentColor: '#3B82F6', evolveLevel: 1,
        tagline: '追梦幼龙 · 渴望翱翔蓝天的小小石首龙', mouthAnchor: { left: '46%', top: '36%' },
        skills: [{ key: 'dragon_low', name: '龙卷风', tier: 'low', minLevel: 1, accentColor: '#3B82F6', description: '卷起小型青紫气旋清扫待办' }],
      },
      {
        stageIndex: 1, dexId: 372, name: '甲壳龙', badge: '#372 龙', accentColor: '#94A3B8', evolveLevel: 20,
        tagline: '蓄翼甲壳 · 静待破茧化龙的沉稳阶段', mouthAnchor: { left: '48%', top: '52%' },
        skills: [{ key: 'dragon_mid', name: '龙息', tier: 'mid', minLevel: 20, accentColor: '#60A5FA', description: '翠蓝龙炎吐息贯穿任务列表' }],
      },
      {
        stageIndex: 2, dexId: 373, name: '暴飞龙', badge: '#373 龙 / 飞行', accentColor: '#EF4444', evolveLevel: 36,
        tagline: '丰缘准神 · 展翼翱翔的赤蓝巨龙', mouthAnchor: { left: '30%', top: '34%' },
        skills: [{ key: 'dragon_high', name: '流星群', tier: 'high', minLevel: 36, accentColor: '#EF4444', description: '召唤漫天赤紫流星群轰击全场' }],
      },
    ],
  },
  'poke-metagross': {
    themeId: 'poke-metagross',
    stages: [
      {
        stageIndex: 0, dexId: 374, name: '铁哑铃', badge: '#374 钢 / 超能力', accentColor: '#60A5FA', evolveLevel: 1,
        tagline: '磁力核心 · 浮空校准目标的银蓝幼体', mouthAnchor: { left: '36%', top: '42%' },
        skills: [{ key: 'normal_low', name: '猛撞', tier: 'low', minLevel: 1, accentColor: '#60A5FA', description: '精准磁力冲刺快速处理清单' }],
      },
      {
        stageIndex: 1, dexId: 375, name: '金属怪', badge: '#375 钢 / 超能力', accentColor: '#3B82F6', evolveLevel: 20,
        tagline: '双核融合 · 高速运算并释放意念头锤', mouthAnchor: { left: '50%', top: '48%' },
        skills: [{ key: 'psychic_low', name: '意念头锤', tier: 'mid', minLevel: 20, accentColor: '#3B82F6', description: '紫蓝超能波纹整齐归类任务' }],
      },
      {
        stageIndex: 2, dexId: 376, name: '巨金怪', badge: '#376 钢 / 超能力', accentColor: '#60A5FA', evolveLevel: 36,
        tagline: '丰缘准神 · 超高速演算的彗星拳重甲', mouthAnchor: { left: '50%', top: '50%' },
        skills: [{ key: 'steel_meteormash', name: '彗星拳', tier: 'high', minLevel: 36, accentColor: '#60A5FA', description: '银蓝彗星铁拳如流星雨砸向清单' }],
      },
    ],
  },
  'poke-garchomp': {
    themeId: 'poke-garchomp',
    stages: [
      {
        stageIndex: 0, dexId: 443, name: '圆陆鲨', badge: '#443 龙 / 地面', accentColor: '#6366F1', evolveLevel: 1,
        tagline: '地底萌鲨 · 爱咬东西的元气小地龙', mouthAnchor: { left: '48%', top: '44%' },
        skills: [{ key: 'dragon_low', name: '龙卷风', tier: 'low', minLevel: 1, accentColor: '#6366F1', description: '卷起灵巧旋风整理当前待办' }],
      },
      {
        stageIndex: 1, dexId: 444, name: '尖牙陆鲨', badge: '#444 龙 / 地面', accentColor: '#4F46E5', evolveLevel: 20,
        tagline: '锐牙掠行 · 速度与龙息并重的猎手', mouthAnchor: { left: '48%', top: '32%' },
        skills: [{ key: 'dragon_mid', name: '龙息', tier: 'mid', minLevel: 20, accentColor: '#4F46E5', description: '吐出翡翠龙息横扫繁杂清单' }],
      },
      {
        stageIndex: 2, dexId: 445, name: '烈咬陆鲨', badge: '#445 龙 / 地面', accentColor: '#6366F1', evolveLevel: 36,
        tagline: '神奥准神 · 音速掠空的大地地震王者', mouthAnchor: { left: '48%', top: '26%' },
        skills: [{ key: 'ground_earthquake', name: '地震', tier: 'high', minLevel: 36, accentColor: '#F59E0B', description: '撕裂地面引发剧烈琥珀色震波' }],
      },
    ],
  },
  'poke-celebi': {
    themeId: 'poke-celebi',
    stages: [{
      stageIndex: 0, dexId: 251, name: '时拉比', badge: '#251 超能力 / 草', accentColor: '#4ADE80', evolveLevel: 1,
      tagline: '森林妖精 · 穿梭时空的翠绿飞叶风暴', mouthAnchor: { left: '48%', top: '36%' },
      skills: [{ key: 'grass_seedflare', name: '飞叶风暴', tier: 'high', minLevel: 1, accentColor: '#4ADE80', description: '翠绿花叶旋风伴随金光席卷舞台' }],
    }],
  },
  'poke-jirachi': {
    themeId: 'poke-jirachi',
    stages: [{
      stageIndex: 0, dexId: 385, name: '基拉祈', badge: '#385 钢 / 超能力', accentColor: '#FACC15', evolveLevel: 1,
      tagline: '千年祈愿星 · 降下璀璨星光的破灭之愿', mouthAnchor: { left: '50%', top: '44%' },
      skills: [{ key: 'steel_doomdesire', name: '破灭之愿', tier: 'high', minLevel: 1, accentColor: '#FACC15', description: '穹顶星印降下耀眼金色圣光柱' }],
    }],
  },
  'poke-manaphy': {
    themeId: 'poke-manaphy',
    stages: [{
      stageIndex: 0, dexId: 490, name: '玛纳霏', badge: '#490 水', accentColor: '#38BDF8', evolveLevel: 1,
      tagline: '沧海王子 · 澄澈蓝身掀起澎湃巨浪', mouthAnchor: { left: '50%', top: '48%' },
      skills: [{ key: 'water_surf', name: '冲浪', tier: 'high', minLevel: 1, accentColor: '#38BDF8', description: '层叠碧蓝海啸漫过整个任务舞台' }],
    }],
  },
  'poke-shaymin': {
    themeId: 'poke-shaymin',
    stages: [{
      stageIndex: 0, dexId: 492, name: '谢米', badge: '#492 草', accentColor: '#22C55E', evolveLevel: 1,
      tagline: '感恩花刺猬 · 绽放种子闪光的治愈团子', mouthAnchor: { left: '44%', top: '52%' },
      skills: [{ key: 'grass_seedflare', name: '种子闪光', tier: 'high', minLevel: 1, accentColor: '#22C55E', description: '能量花朵绽放伴随漫天翠叶花瓣' }],
    }],
  },
  'poke-victini': {
    themeId: 'poke-victini',
    stages: [{
      stageIndex: 0, dexId: 494, name: '比克提尼', badge: '#494 超能力 / 火', accentColor: '#FB923C', evolveLevel: 1,
      tagline: '胜利之星 · 燃起 V 热焰带来满满好运', mouthAnchor: { left: '50%', top: '40%' },
      skills: [{ key: 'fire_vcreate', name: 'V热焰', tier: 'high', minLevel: 1, accentColor: '#FB923C', description: '炽烈巨型 V 字炎纹冲破所有阻碍' }],
    }],
  },
  'poke-meloetta': {
    themeId: 'poke-meloetta',
    stages: [{
      stageIndex: 0, dexId: 648, name: '美洛耶塔', badge: '#648 一般 / 超能力', accentColor: '#34D399', evolveLevel: 1,
      tagline: '旋律精灵 · 吟唱古老之歌的五线谱歌姬', mouthAnchor: { left: '48%', top: '34%' },
      skills: [{ key: 'sound_relicsong', name: '古老之歌', tier: 'high', minLevel: 1, accentColor: '#34D399', description: '金色乐谱与跃动音符共鸣全屏' }],
    }],
  },
  'poke-mewtwo': {
    themeId: 'poke-mewtwo',
    stages: [{
      stageIndex: 0, dexId: 150, name: '超梦', badge: '#150 超能力', accentColor: '#A855F7', evolveLevel: 1,
      tagline: '传说基因 · 压倒性的精神击破念力', mouthAnchor: { left: '48%', top: '24%' },
      skills: [{ key: 'psychic_psystrike', name: '精神击破', tier: 'high', minLevel: 1, accentColor: '#A855F7', description: '洋红超能长枪击碎并重整全部任务' }],
    }],
  },
  'poke-mew': {
    themeId: 'poke-mew',
    stages: [{
      stageIndex: 0, dexId: 151, name: '梦幻', badge: '#151 超能力', accentColor: '#F472B6', evolveLevel: 1,
      tagline: '万灵始祖 · 绽放起源超新星的奇迹幻兽', mouthAnchor: { left: '48%', top: '34%' },
      skills: [{ key: 'psychic_genesis', name: '起源超新星', tier: 'high', minLevel: 1, accentColor: '#F472B6', description: '彩虹超新星爆发洒满星辰与花瓣' }],
    }],
  },
  // Part B: 22 new popular Pokémon (evolvable lines start at Stage 0)
  'poke-ninetales': {
    themeId: 'poke-ninetales',
    stages: [
      {
        stageIndex: 0, dexId: 37, name: '六尾', badge: '#037 火', accentColor: '#EA580C', evolveLevel: 1,
        tagline: '暖狐初啼 · 六条卷尾燃起温柔火花', mouthAnchor: { left: '36%', top: '38%' },
        skills: [{ key: 'fire_low', name: '火花', tier: 'low', minLevel: 1, accentColor: '#EA580C', description: '温热火星轻巧点燃今日效率' }],
      },
      {
        stageIndex: 1, dexId: 38, name: '九尾', badge: '#038 火', accentColor: '#F59E0B', evolveLevel: 18,
        tagline: '神秘九尾狐 · 幽蓝鬼火守护专注静谧', mouthAnchor: { left: '32%', top: '30%' },
        skills: [{ key: 'fire_willowisp', name: '鬼火', tier: 'high', minLevel: 18, accentColor: '#818CF8', description: '7 朵幽蓝紫狐火优雅追踪任务卡片' }],
      },
    ],
  },
  'poke-jigglypuff': {
    themeId: 'poke-jigglypuff',
    stages: [
      {
        stageIndex: 0, dexId: 174, name: '宝宝丁', badge: '#174 一般 / 妖精', accentColor: '#F9A8D4', evolveLevel: 1,
        tagline: '软萌气球 · Q弹摇摆的粉嫩小宝宝', mouthAnchor: { left: '50%', top: '56%' },
        skills: [{ key: 'normal_low', name: '拍击', tier: 'low', minLevel: 1, accentColor: '#F9A8D4', description: '轻快星闪拍击轻松清理小任务' }],
      },
      {
        stageIndex: 1, dexId: 39, name: '胖丁', badge: '#039 一般 / 妖精', accentColor: '#F472B6', evolveLevel: 12,
        tagline: '圆滚歌者 · 唱响粉嫩催眠旋律', mouthAnchor: { left: '50%', top: '52%' },
        skills: [{ key: 'sound_relicsong', name: '唱歌', tier: 'mid', minLevel: 12, accentColor: '#F472B6', description: '轻柔粉金音波与音符治愈疲劳' }],
      },
      {
        stageIndex: 2, dexId: 40, name: '胖可丁', badge: '#040 一般 / 妖精', accentColor: '#EC4899', evolveLevel: 26,
        tagline: '云朵歌姬 · 蓬松兔耳奏响魅惑之声', mouthAnchor: { left: '50%', top: '52%' },
        skills: [{ key: 'sound_relicsong', name: '魅惑之声', tier: 'high', minLevel: 26, accentColor: '#EC4899', description: '华丽音符乐谱与花瓣席卷全屏' }],
      },
    ],
  },
  'poke-meowth': {
    themeId: 'poke-meowth',
    stages: [
      {
        stageIndex: 0, dexId: 52, name: '喵喵', badge: '#052 一般', accentColor: '#EAB308', evolveLevel: 1,
        tagline: '金币招财猫 · 撒满屏幕的闪亮聚宝功', mouthAnchor: { left: '48%', top: '34%' },
        skills: [{ key: 'normal_payday', name: '聚宝功', tier: 'mid', minLevel: 1, accentColor: '#EAB308', description: '抛洒闪亮小判金币弹跳清场' }],
      },
      {
        stageIndex: 1, dexId: 53, name: '猫老大', badge: '#053 一般', accentColor: '#D97706', evolveLevel: 20,
        tagline: '优雅豹猫 · 额嵌红玉的疾风终极冲击', mouthAnchor: { left: '38%', top: '32%' },
        skills: [{ key: 'normal_gigaimpact', name: '终极冲击', tier: 'high', minLevel: 20, accentColor: '#D97706', description: '爆发凌厉金紫冲击波横扫全屏' }],
      },
    ],
  },
  'poke-arcanine': {
    themeId: 'poke-arcanine',
    stages: [
      {
        stageIndex: 0, dexId: 58, name: '卡蒂狗', badge: '#058 火', accentColor: '#F97316', evolveLevel: 1,
        tagline: '忠诚火犬 · 元气摇尾喷吐小簇火花', mouthAnchor: { left: '38%', top: '36%' },
        skills: [{ key: 'fire_low', name: '火花', tier: 'low', minLevel: 1, accentColor: '#F97316', description: '跃动火星守护每日专注节奏' }],
      },
      {
        stageIndex: 1, dexId: 59, name: '风速狗', badge: '#059 火', accentColor: '#EA580C', evolveLevel: 18,
        tagline: '传说之犬 · 炽烈奔腾的闪焰冲锋', mouthAnchor: { left: '36%', top: '32%' },
        skills: [{ key: 'fire_flareblitz', name: '闪焰冲锋', tier: 'high', minLevel: 18, accentColor: '#EA580C', description: '披挂赤金烈焰如彗星冲破待办' }],
      },
    ],
  },
  'poke-slowpoke': {
    themeId: 'poke-slowpoke',
    stages: [
      {
        stageIndex: 0, dexId: 79, name: '呆呆兽', badge: '#079 水 / 超能力', accentColor: '#FB7185', evolveLevel: 1,
        tagline: '佛系萌物 · 慢半拍却超治愈的水边伙伴', mouthAnchor: { left: '28%', top: '52%' },
        skills: [{ key: 'water_low', name: '水枪', tier: 'low', minLevel: 1, accentColor: '#38BDF8', description: '清澈水流慢慢冲走小烦恼' }],
      },
      {
        stageIndex: 1, dexId: 80, name: '呆壳兽', badge: '#080 水 / 超能力', accentColor: '#F472B6', evolveLevel: 20,
        tagline: '海螺贤者 · 淡定掀起碧蓝冲浪巨潮', mouthAnchor: { left: '42%', top: '34%' },
        skills: [{ key: 'water_surf', name: '冲浪', tier: 'high', minLevel: 20, accentColor: '#38BDF8', description: '翻涌浪花漫过卡片冲走拖延' }],
      },
    ],
  },
  'poke-lapras': {
    themeId: 'poke-lapras',
    stages: [{
      stageIndex: 0, dexId: 131, name: '拉普拉斯', badge: '#131 水 / 冰', accentColor: '#38BDF8', evolveLevel: 1,
      tagline: '海洋乘骑 · 温柔召唤晶莹暴风雪', mouthAnchor: { left: '32%', top: '28%' },
      skills: [{ key: 'ice_blizzard', name: '暴风雪', tier: 'high', minLevel: 1, accentColor: '#67E8F9', description: '极寒风雪席卷全屏凝结冰晶' }],
    }],
  },
  'poke-ditto': {
    themeId: 'poke-ditto',
    stages: [{
      stageIndex: 0, dexId: 132, name: '百变怪', badge: '#132 一般', accentColor: '#C084FC', evolveLevel: 1,
      tagline: '果冻萌团 · 绚丽星彩的软萌变身', mouthAnchor: { left: '50%', top: '50%' },
      skills: [{ key: 'normal_transform', name: '变身', tier: 'high', minLevel: 1, accentColor: '#C084FC', description: '幻彩泡泡与星光花瓣漫天飞舞' }],
    }],
  },
  'poke-scizor': {
    themeId: 'poke-scizor',
    stages: [
      {
        stageIndex: 0, dexId: 123, name: '飞天螳螂', badge: '#123 虫 / 飞行', accentColor: '#22C55E', evolveLevel: 1,
        tagline: '翡翠剑客 · 疾风双镰挥出锐利空气斩', mouthAnchor: { left: '44%', top: '28%' },
        skills: [{ key: 'flying_high', name: '空气斩', tier: 'mid', minLevel: 1, accentColor: '#22C55E', description: '月牙风刃快速切分繁杂待办' }],
      },
      {
        stageIndex: 1, dexId: 212, name: '巨钳螳螂', badge: '#212 虫 / 钢', accentColor: '#DC2626', evolveLevel: 20,
        tagline: '赤红钢甲 · 疾如闪电的金属子弹拳', mouthAnchor: { left: '46%', top: '28%' },
        skills: [{ key: 'steel_meteormash', name: '子弹拳', tier: 'high', minLevel: 20, accentColor: '#60A5FA', description: '高速金属彗星拳连击待办卡片' }],
      },
    ],
  },
  'poke-blaziken': {
    themeId: 'poke-blaziken',
    stages: [
      {
        stageIndex: 0, dexId: 255, name: '火稚鸡', badge: '#255 火', accentColor: '#F97316', evolveLevel: 1,
        tagline: '丰缘火雏 · 暖乎乎的小绒球喷出火花', mouthAnchor: { left: '50%', top: '38%' },
        skills: [{ key: 'fire_low', name: '火花', tier: 'low', minLevel: 1, accentColor: '#F97316', description: '灵动小火星点燃每日动力' }],
      },
      {
        stageIndex: 1, dexId: 256, name: '力壮鸡', badge: '#256 火 / 格斗', accentColor: '#EA580C', evolveLevel: 16,
        tagline: '热血斗雏 · 喷射火焰与疾速飞踢', mouthAnchor: { left: '48%', top: '28%' },
        skills: [{ key: 'fire_mid', name: '喷射火焰', tier: 'mid', minLevel: 16, accentColor: '#EA580C', description: '炽热火柱横扫待办卡片' }],
      },
      {
        stageIndex: 2, dexId: 257, name: '火焰鸡', badge: '#257 火 / 格斗', accentColor: '#EA580C', evolveLevel: 36,
        tagline: '赤焰斗士 · 凌空燃动的炽热火焰踢', mouthAnchor: { left: '50%', top: '24%' },
        skills: [{ key: 'fire_flareblitz', name: '火焰踢', tier: 'high', minLevel: 36, accentColor: '#EA580C', description: '凌空旋踢化作炽热火浪席卷舞台' }],
      },
    ],
  },
  'poke-mudkip': {
    themeId: 'poke-mudkip',
    stages: [
      {
        stageIndex: 0, dexId: 258, name: '水跃鱼', badge: '#258 水', accentColor: '#0EA5E9', evolveLevel: 1,
        tagline: '丰缘元气 · 呆萌鳍耳射出清澈水枪', mouthAnchor: { left: '40%', top: '42%' },
        skills: [{ key: 'water_low', name: '水枪', tier: 'low', minLevel: 1, accentColor: '#0EA5E9', description: '晶莹水流轻快冲刷零碎待办' }],
      },
      {
        stageIndex: 1, dexId: 259, name: '沼跃鱼', badge: '#259 水 / 地面', accentColor: '#0284C7', evolveLevel: 16,
        tagline: '活力泥鱼 · 扩散碧蓝水之波动', mouthAnchor: { left: '46%', top: '34%' },
        skills: [{ key: 'water_mid', name: '水之波动', tier: 'mid', minLevel: 16, accentColor: '#0284C7', description: '层层扩散的水波重整任务队列' }],
      },
      {
        stageIndex: 2, dexId: 260, name: '巨沼怪', badge: '#260 水 / 地面', accentColor: '#0369A1', evolveLevel: 36,
        tagline: '重装水王 · 掀起澎湃浊流浪潮', mouthAnchor: { left: '48%', top: '34%' },
        skills: [{ key: 'water_surf', name: '浊流', tier: 'high', minLevel: 36, accentColor: '#0369A1', description: '翻涌巨浪拍打并横扫全屏列表' }],
      },
    ],
  },
  'poke-gardevoir': {
    themeId: 'poke-gardevoir',
    stages: [
      {
        stageIndex: 0, dexId: 280, name: '拉鲁拉丝', badge: '#280 超能力 / 妖精', accentColor: '#4ADE80', evolveLevel: 1,
        tagline: '心灵幼灵 · 敏锐感知情绪的翠绿念力', mouthAnchor: { left: '50%', top: '38%' },
        skills: [{ key: 'psychic_low', name: '念力', tier: 'low', minLevel: 1, accentColor: '#4ADE80', description: '轻柔紫绿涟漪抚平焦虑思绪' }],
      },
      {
        stageIndex: 1, dexId: 281, name: '奇鲁莉安', badge: '#281 超能力 / 妖精', accentColor: '#34D399', evolveLevel: 16,
        tagline: '轻盈舞者 · 旋转绽放魔法闪耀', mouthAnchor: { left: '50%', top: '30%' },
        skills: [{ key: 'fairy_high', name: '魔法闪耀', tier: 'mid', minLevel: 16, accentColor: '#F472B6', description: '温柔星月光辉照亮并梳理清单' }],
      },
      {
        stageIndex: 2, dexId: 282, name: '沙奈朵', badge: '#282 超能力 / 妖精', accentColor: '#34D399', evolveLevel: 30,
        tagline: '守护灵韵 · 优雅释出精神击破与月光', mouthAnchor: { left: '48%', top: '24%' },
        skills: [{ key: 'psychic_psystrike', name: '精神击破', tier: 'high', minLevel: 30, accentColor: '#D946EF', description: '凝聚紫晶念力枪精准击破待办' }],
      },
    ],
  },
  'poke-flygon': {
    themeId: 'poke-flygon',
    stages: [
      {
        stageIndex: 0, dexId: 328, name: '大颚蚁', badge: '#328 地面', accentColor: '#F59E0B', evolveLevel: 1,
        tagline: '沙丘小将 · 大大的橘色脑袋元气咬住', mouthAnchor: { left: '42%', top: '46%' },
        skills: [{ key: 'normal_low', name: '咬住', tier: 'low', minLevel: 1, accentColor: '#F59E0B', description: '干脆小突击啃掉零碎琐事' }],
      },
      {
        stageIndex: 1, dexId: 329, name: '超音波幼虫', badge: '#329 地面 / 龙', accentColor: '#4ADE80', evolveLevel: 16,
        tagline: '翠翼蜕变 · 振翅吐出碧绿龙息', mouthAnchor: { left: '42%', top: '36%' },
        skills: [{ key: 'dragon_mid', name: '龙息', tier: 'mid', minLevel: 16, accentColor: '#4ADE80', description: '翠绿龙炎喷流横扫任务卡片' }],
      },
      {
        stageIndex: 2, dexId: 330, name: '沙漠蜻蜓', badge: '#330 地面 / 龙', accentColor: '#22C55E', evolveLevel: 36,
        tagline: '沙漠精灵 · 振翅掀起炽金大地之力', mouthAnchor: { left: '40%', top: '30%' },
        skills: [{ key: 'ground_earthquake', name: '大地之力', tier: 'high', minLevel: 36, accentColor: '#F59E0B', description: '琥珀色大地能量自地底喷薄而出' }],
      },
    ],
  },
  'poke-absol': {
    themeId: 'poke-absol',
    stages: [{
      stageIndex: 0, dexId: 359, name: '阿勃梭鲁', badge: '#359 恶', accentColor: '#64748B', evolveLevel: 1,
      tagline: '灾祸预言 · 银白刃角斩落暗袭要害', mouthAnchor: { left: '36%', top: '32%' },
      skills: [{ key: 'dark_nightslash', name: '暗袭要害', tier: 'high', minLevel: 1, accentColor: '#F43F5E', description: '黑红新月利刃交错斩破所有卡片' }],
    }],
  },
  'poke-piplup': {
    themeId: 'poke-piplup',
    stages: [
      {
        stageIndex: 0, dexId: 393, name: '波加曼', badge: '#393 水', accentColor: '#38BDF8', evolveLevel: 1,
        tagline: '神奥企鹅 · 傲娇可爱的晶莹水枪', mouthAnchor: { left: '50%', top: '38%' },
        skills: [{ key: 'water_low', name: '水枪', tier: 'low', minLevel: 1, accentColor: '#38BDF8', description: '清澈水流轻巧洗刷零碎待办' }],
      },
      {
        stageIndex: 1, dexId: 394, name: '波皇子', badge: '#394 水', accentColor: '#0284C7', evolveLevel: 16,
        tagline: '坚韧少年 · 拍翅释放水之波动', mouthAnchor: { left: '50%', top: '30%' },
        skills: [{ key: 'water_mid', name: '水之波动', tier: 'mid', minLevel: 16, accentColor: '#0284C7', description: '扩散湛蓝波纹整齐梳理列表' }],
      },
      {
        stageIndex: 2, dexId: 395, name: '帝王拿波', badge: '#395 水 / 钢', accentColor: '#1D4ED8', evolveLevel: 36,
        tagline: '皇帝之冠 · 劈波斩浪掀起澎湃潮旋', mouthAnchor: { left: '50%', top: '28%' },
        skills: [{ key: 'water_surf', name: '潮旋', tier: 'high', minLevel: 36, accentColor: '#1D4ED8', description: '磅礴浪潮卷走堆积的全部琐事' }],
      },
    ],
  },
  'poke-zoroark': {
    themeId: 'poke-zoroark',
    stages: [
      {
        stageIndex: 0, dexId: 570, name: '索罗亚', badge: '#570 恶', accentColor: '#DC2626', evolveLevel: 1,
        tagline: '顽皮小狐 · 释放黑紫恶之波动的幻影幼崽', mouthAnchor: { left: '42%', top: '38%' },
        skills: [{ key: 'dark_high', name: '恶之波动', tier: 'mid', minLevel: 1, accentColor: '#9333EA', description: '小巧暗影波纹整理当前任务' }],
      },
      {
        stageIndex: 1, dexId: 571, name: '索罗亚克', badge: '#571 恶', accentColor: '#991B1B', evolveLevel: 20,
        tagline: '幻影霸主 · 猩红鬃毛挥洒暗黑爆破', mouthAnchor: { left: '46%', top: '30%' },
        skills: [{ key: 'dark_nightslash', name: '暗黑爆破', tier: 'high', minLevel: 20, accentColor: '#E11D48', description: '黑红利刃斩波瞬间撕裂待办积压' }],
      },
    ],
  },
  'poke-chandelure': {
    themeId: 'poke-chandelure',
    stages: [
      {
        stageIndex: 0, dexId: 607, name: '烛光灵', badge: '#607 幽灵 / 火', accentColor: '#A855F7', evolveLevel: 1,
        tagline: '微光蜡烛 · 静谧摇曳紫焰的小灵火', mouthAnchor: { left: '50%', top: '58%' },
        skills: [{ key: 'fire_low', name: '火花', tier: 'low', minLevel: 1, accentColor: '#A855F7', description: '轻巧点亮一簇火星推进待办' }],
      },
      {
        stageIndex: 1, dexId: 608, name: '灯火幽灵', badge: '#608 幽灵 / 火', accentColor: '#9333EA', evolveLevel: 16,
        tagline: '飘荡提灯 · 召唤幽蓝鬼火指引节奏', mouthAnchor: { left: '50%', top: '50%' },
        skills: [{ key: 'fire_willowisp', name: '鬼火', tier: 'mid', minLevel: 16, accentColor: '#9333EA', description: '7 朵幽紫狐火优雅追踪卡片' }],
      },
      {
        stageIndex: 2, dexId: 609, name: '水晶灯火灵', badge: '#609 幽灵 / 火', accentColor: '#7C3AED', evolveLevel: 32,
        tagline: '幽兰吊灯 · 摇曳紫焰凝聚暗影球', mouthAnchor: { left: '50%', top: '46%' },
        skills: [{ key: 'ghost_shadowball', name: '暗影球', tier: 'high', minLevel: 32, accentColor: '#7C3AED', description: '深邃幽紫能量球轰然炸裂' }],
      },
    ],
  },
  'poke-hydreigon': {
    themeId: 'poke-hydreigon',
    stages: [
      {
        stageIndex: 0, dexId: 633, name: '单首龙', badge: '#633 恶 / 龙', accentColor: '#4F46E5', evolveLevel: 1,
        tagline: '盲眼幼龙 · 勇猛冲撞积攒暗龙之力', mouthAnchor: { left: '36%', top: '38%' },
        skills: [{ key: 'dragon_low', name: '龙卷风', tier: 'low', minLevel: 1, accentColor: '#4F46E5', description: '小型青紫气旋清扫零碎事项' }],
      },
      {
        stageIndex: 1, dexId: 634, name: '双首暴龙', badge: '#634 恶 / 龙', accentColor: '#4338CA', evolveLevel: 20,
        tagline: '双头咆哮 · 释放深邃恶之波动', mouthAnchor: { left: '44%', top: '34%' },
        skills: [{ key: 'dark_high', name: '恶之波动', tier: 'mid', minLevel: 20, accentColor: '#7C3AED', description: '扩散黑紫恶系波动震慑全场' }],
      },
      {
        stageIndex: 2, dexId: 635, name: '三首恶龙', badge: '#635 恶 / 龙', accentColor: '#4F46E5', evolveLevel: 36,
        tagline: '合众准神 · 狂暴三头召来暗紫流星群', mouthAnchor: { left: '50%', top: '30%' },
        skills: [{ key: 'dragon_high', name: '流星群', tier: 'high', minLevel: 36, accentColor: '#4F46E5', description: '十颗炽烈陨石轰击任务舞台' }],
      },
    ],
  },
  'poke-articuno': {
    themeId: 'poke-articuno',
    stages: [{
      stageIndex: 0, dexId: 144, name: '急冻鸟', badge: '#144 冰 / 飞行', accentColor: '#38BDF8', evolveLevel: 1,
      tagline: '冰之传鸟 · 澄澈冰羽席卷极寒暴风雪', mouthAnchor: { left: '50%', top: '28%' },
      skills: [{ key: 'ice_blizzard', name: '暴风雪', tier: 'high', minLevel: 1, accentColor: '#67E8F9', description: '漫天冰晶风雪将清单冻结重整' }],
    }],
  },
  'poke-zapdos': {
    themeId: 'poke-zapdos',
    stages: [{
      stageIndex: 0, dexId: 145, name: '闪电鸟', badge: '#145 电 / 飞行', accentColor: '#FACC15', evolveLevel: 1,
      tagline: '雷之传鸟 · 乌云雷霆劈落狂暴打雷', mouthAnchor: { left: '48%', top: '32%' },
      skills: [{ key: 'electric_thunder', name: '打雷', tier: 'high', minLevel: 1, accentColor: '#FACC15', description: '三道通天金雷劈落炸裂全屏' }],
    }],
  },
  'poke-moltres': {
    themeId: 'poke-moltres',
    stages: [{
      stageIndex: 0, dexId: 146, name: '火焰鸟', badge: '#146 火 / 飞行', accentColor: '#F97316', evolveLevel: 1,
      tagline: '炎之传鸟 · 浴火重生的炙热神鸟猛击', mouthAnchor: { left: '48%', top: '30%' },
      skills: [{ key: 'fire_flareblitz', name: '神鸟猛击', tier: 'high', minLevel: 1, accentColor: '#F97316', description: '火鸟彗星俯冲引爆漫天火海' }],
    }],
  },
  'poke-lugia': {
    themeId: 'poke-lugia',
    stages: [{
      stageIndex: 0, dexId: 249, name: '洛奇亚', badge: '#249 超能力 / 飞行', accentColor: '#60A5FA', evolveLevel: 1,
      tagline: '海之守护神 · 振翅轰出螺旋气旋攻击', mouthAnchor: { left: '44%', top: '28%' },
      skills: [{ key: 'flying_aeroblast', name: '气旋攻击', tier: 'high', minLevel: 1, accentColor: '#60A5FA', description: '苍穹白蓝螺旋气旋贯通任务舞台' }],
    }],
  },
  'poke-rayquaza': {
    themeId: 'poke-rayquaza',
    stages: [{
      stageIndex: 0, dexId: 384, name: '烈空坐', badge: '#384 龙 / 飞行', accentColor: '#10B981', evolveLevel: 1,
      tagline: '天空龙神 · 翡翠陨落俯冲画龙点睛', mouthAnchor: { left: '36%', top: '28%' },
      skills: [{ key: 'dragon_ascent', name: '画龙点睛', tier: 'high', minLevel: 1, accentColor: '#10B981', description: '翡翠龙影直冲云霄后极速俯冲贯通天地' }],
    }],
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
