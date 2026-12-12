import React from 'react';
import { ICompanionTheme, CompanionRenderProps, CompanionStageProps } from '../types';
import type { PokemonRarityTier } from '../pokemonUnlock';
import {
  PikachuPet,
  PikachuIcon,
  BulbasaurPet,
  BulbasaurIcon,
  CharmanderPet,
  CharmanderIcon,
  SquirtlePet,
  SquirtleIcon,
  EeveePet,
  EeveeIcon,
  PsyduckPet,
  PsyduckIcon,
  TogepiPet,
  TogepiIcon,
  OfficialPokemonIcon,
  OfficialPokemonPet,
  POKEMON_ANIMATION_PACKS,
  PokemonPetProps,
} from '../../../components/companions/PokemonPets';
import { usePokemonProgress } from '../pokemonProgression';

function makePokemonTheme(cfg: {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  accentColor: string;
  dexId: number;
  rarityTier: PokemonRarityTier;
  skillName?: string;
  skillKey?: string;
  mouthAnchor: { left: string; top: string };
  Pet: React.FC<PokemonPetProps>;
  Icon: React.FC<{ size?: number; className?: string }>;
}): ICompanionTheme {
  const { accentColor } = cfg;

  const Widget: React.FC<CompanionRenderProps> = (props) => {
    const progress = usePokemonProgress(cfg.id);
    const activeDexId = progress?.stage.dexId ?? cfg.dexId;
    const activeName = progress?.stage.name ?? cfg.name;
    const activeColor = progress?.stage.accentColor ?? accentColor;
    const animPack = POKEMON_ANIMATION_PACKS[activeDexId];
    return (
      <OfficialPokemonPet
        size={42}
        dexId={activeDexId}
        name={activeName}
        accentColor={activeColor}
        animationPack={animPack}
        activityState={props.activityState}
        progressRatio={props.progressRatio}
        isMagnetized={props.isMagnetized}
        isChomping={props.isChomping}
        actionOverride={props.actionOverride}
      />
    );
  };

  const Stage: React.FC<CompanionStageProps> = ({
    size = 220,
    focusPhase = 'focus',
    isPaused = false,
    progressRatio = 0.65,
    actionOverride = null,
  }) => {
    const progress = usePokemonProgress(cfg.id);
    const activeDexId = progress?.stage.dexId ?? cfg.dexId;
    const activeName = progress?.stage.name ?? cfg.name;
    const activeColor = progress?.stage.accentColor ?? accentColor;
    const animPack = POKEMON_ANIMATION_PACKS[activeDexId];
    const isBreak = focusPhase === 'break';
    const stageState = actionOverride ? 'running' : isBreak ? 'sleeping' : isPaused ? 'stopped' : 'running';
    return (
      <div className="relative flex flex-col items-center justify-center">
        <OfficialPokemonPet
          size={size}
          dexId={activeDexId}
          name={activeName}
          accentColor={activeColor}
          animationPack={animPack}
          activityState={stageState}
          progressRatio={progressRatio}
          isStage
          actionOverride={actionOverride}
        />
      </div>
    );
  };

  const DynamicIcon: React.FC<{ size?: number; className?: string }> = (iconProps) => {
    const progress = usePokemonProgress(cfg.id);
    const activeDexId = progress?.stage.dexId ?? cfg.dexId;
    const activeName = progress?.stage.name ?? cfg.name;
    return <OfficialPokemonIcon {...iconProps} dexId={activeDexId} name={activeName} />;
  };

  return {
    id: cfg.id,
    name: cfg.name,
    category: 'animal',
    styleTag: 'pokemon',
    rarityTier: cfg.rarityTier,
    comingSoon: false,
    description: cfg.description,
    icon: cfg.id,
    IconPreview: DynamicIcon,
    tagline: cfg.tagline,
    badge: cfg.badge,
    author: '官方 2D 图鉴',
    accentColor,
    dexId: cfg.dexId,
    skillName: cfg.skillName,
    skillKey: cfg.skillKey,
    CompanionWidget: Widget,
    CompanionStage: Stage,
    anatomy: {
      type: 'lottie_idle',
      bodyHeightRatio: 0.72,
      mouthAnchor: cfg.mouthAnchor,
      tagline: cfg.tagline,
    },
    getCompanionButtonStyle: () => ({
      backgroundColor: 'transparent',
      border: 'none',
      boxShadow: 'var(--shadow-card)',
      transition: 'box-shadow 0.3s ease, transform 0.25s ease',
    }),
  };
}

interface ComingSoonPokemonConfig {
  id: string;
  dexId: number;
  name: string;
  badge: string;
  rarityTier: PokemonRarityTier;
  accentColor: string;
  tagline: string;
  description: string;
}

function makeComingSoonPokemonTheme(cfg: ComingSoonPokemonConfig): ICompanionTheme {
  const Icon: React.FC<{ size?: number; className?: string }> = (props) => (
    <OfficialPokemonIcon {...props} dexId={cfg.dexId} name={cfg.name} />
  );

  const Widget: React.FC<CompanionRenderProps> = () => (
    <OfficialPokemonIcon dexId={cfg.dexId} name={cfg.name} size={36} />
  );

  return {
    id: cfg.id,
    name: cfg.name,
    category: 'animal',
    styleTag: 'pokemon',
    rarityTier: cfg.rarityTier,
    comingSoon: true,
    description: cfg.description,
    icon: cfg.id,
    IconPreview: Icon,
    tagline: cfg.tagline,
    badge: cfg.badge,
    author: '官方图鉴预设',
    accentColor: cfg.accentColor,
    dexId: cfg.dexId,
    CompanionWidget: Widget,
  };
}

export const PikachuSkin = makePokemonTheme({
  id: 'poke-pikachu',
  name: '皮卡丘',
  badge: '#025 电',
  rarityTier: 'starter',
  tagline: '初始伴侣 · 元气十万伏特与闪电尾',
  description: '2D 平涂动画皮卡丘，红润电囊脸颊与灵动闪电尾，专注或投喂时跃动电火花。',
  accentColor: '#EAB308',
  dexId: 25,
  skillName: '电击',
  skillKey: 'electric_low',
  mouthAnchor: { left: '50%', top: '54%' },
  Pet: PikachuPet,
  Icon: PikachuIcon,
});

export const BulbasaurSkin = makePokemonTheme({
  id: 'poke-bulbasaur',
  name: '妙蛙种子',
  badge: '#001 草 / 毒',
  rarityTier: 'starter',
  tagline: '初代草系 · 背负翡翠花苞的沉稳伙伴',
  description: '2D 平涂动画妙蛙种子，翡翠花苞随呼吸轻颤，专注时为你稳固节奏。',
  accentColor: '#10B981',
  dexId: 1,
  skillName: '藤鞭',
  skillKey: 'grass_low',
  mouthAnchor: { left: '42%', top: '58%' },
  Pet: BulbasaurPet,
  Icon: BulbasaurIcon,
});

export const CharmanderSkin = makePokemonTheme({
  id: 'poke-charmander',
  name: '小火龙',
  badge: '#004 火',
  rarityTier: 'starter',
  tagline: '初代火系 · 尾尖燃动不熄热忱之焰',
  description: '2D 平涂动画小火龙，尾端双色火焰随状态实时跃动，小憩时化作温柔微火。',
  accentColor: '#F97316',
  dexId: 4,
  skillName: '火花',
  skillKey: 'fire_low',
  mouthAnchor: { left: '48%', top: '48%' },
  Pet: CharmanderPet,
  Icon: CharmanderIcon,
});

export const SquirtleSkin = makePokemonTheme({
  id: 'poke-squirtle',
  name: '杰尼龟',
  badge: '#007 水',
  rarityTier: 'starter',
  tagline: '初代水系 · 螺旋浪花尾与圆润龟壳',
  description: '2D 平涂动画杰尼龟，清澈天蓝配暖棕背甲，投喂时跃起晶莹水滴。',
  accentColor: '#38BDF8',
  dexId: 7,
  skillName: '水枪',
  skillKey: 'water_low',
  mouthAnchor: { left: '46%', top: '46%' },
  Pet: SquirtlePet,
  Icon: SquirtleIcon,
});

export const EeveeSkin = makePokemonTheme({
  id: 'poke-eevee',
  name: '伊布',
  badge: '#133 一般',
  rarityTier: 'common',
  tagline: '无限可能 · 蓬松奶油围脖与灵巧长耳',
  description: '2D 平涂动画伊布，长耳与蓬松大尾随心绪轻摇，陪伴每一次高效进化。',
  accentColor: '#C2855A',
  dexId: 133,
  skillName: '电光一闪',
  skillKey: 'normal_low',
  mouthAnchor: { left: '50%', top: '50%' },
  Pet: EeveePet,
  Icon: EeveeIcon,
});

export const PsyduckSkin = makePokemonTheme({
  id: 'poke-psyduck',
  name: '可达鸭',
  badge: '#054 水',
  rarityTier: 'common',
  tagline: '呆萌抱头 · 触发金色念力波纹的治愈鸭',
  description: '2D 平涂动画可达鸭，抱头呆望自带喜感，投喂或磁吸靠近时激发金色念力涟漪。',
  accentColor: '#F59E0B',
  dexId: 54,
  skillName: '念力',
  skillKey: 'psychic_low',
  mouthAnchor: { left: '50%', top: '50%' },
  Pet: PsyduckPet,
  Icon: PsyduckIcon,
});

export const TogepiSkin = makePokemonTheme({
  id: 'poke-togepi',
  name: '波克比',
  badge: '#175 妖精',
  rarityTier: 'common',
  tagline: '针刺蛋壳 · 带来今日好运的快乐小不点',
  description: '2D 平涂动画波克比，红蓝几何花纹蛋壳摇摆滚动，小憩时缩进温暖壳中。',
  accentColor: '#F43F5E',
  dexId: 175,
  skillName: '挥指',
  skillKey: 'metronome',
  mouthAnchor: { left: '50%', top: '45%' },
  Pet: TogepiPet,
  Icon: TogepiIcon,
});

const COMING_SOON_PRESET_SPECS: ComingSoonPokemonConfig[] = [
  // 普通（多形态伊布 + 人气伙伴）
  {
    id: 'poke-vaporeon',
    dexId: 134,
    name: '水伊布',
    badge: '#134 水 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#38BDF8',
    tagline: '伊布水系进化 · 蔚蓝鳍尾与颈部白环',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-jolteon',
    dexId: 135,
    name: '雷伊布',
    badge: '#135 电 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#FACC15',
    tagline: '伊布电系进化 · 疾驰电芒与锐利颈毛',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-flareon',
    dexId: 136,
    name: '火伊布',
    badge: '#136 火 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#F97316',
    tagline: '伊布火系进化 · 蓬松赤金火焰围脖',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-espeon',
    dexId: 196,
    name: '太阳伊布',
    badge: '#196 超能力 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#C084FC',
    tagline: '伊布超能进化 · 额间红宝石与分叉长尾',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-umbreon',
    dexId: 197,
    name: '月亮伊布',
    badge: '#197 恶 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#64748B',
    tagline: '伊布月夜进化 · 玄黑身躯与发光金环',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-leafeon',
    dexId: 470,
    name: '叶伊布',
    badge: '#470 草 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#22C55E',
    tagline: '伊布草系进化 · 翠绿叶耳与清新草香',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-glaceon',
    dexId: 471,
    name: '冰伊布',
    badge: '#471 冰 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#22D3EE',
    tagline: '伊布冰系进化 · 冰晶双耳与菱形寒纹',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-sylveon',
    dexId: 700,
    name: '仙子伊布',
    badge: '#700 妖精 · 伊布形态',
    rarityTier: 'common',
    accentColor: '#F472B6',
    tagline: '伊布妖精进化 · 蝴蝶结与飘逸缎带触角',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-gyarados',
    dexId: 130,
    name: '暴鲤龙',
    badge: '#130 水 / 飞行',
    rarityTier: 'common',
    accentColor: '#0284C7',
    tagline: '凶猛海龙 · 乘风破浪的霸气图腾',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-gengar',
    dexId: 94,
    name: '耿鬼',
    badge: '#094 幽灵 / 毒',
    rarityTier: 'common',
    accentColor: '#8B5CF6',
    tagline: '暗影顽童 · 标志性邪魅笑脸',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-snorlax',
    dexId: 143,
    name: '卡比兽',
    badge: '#143 一般',
    rarityTier: 'common',
    accentColor: '#0D9488',
    tagline: '嗜睡巨兽 · 吃饱就睡的治愈担当',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-lucario',
    dexId: 448,
    name: '路卡利欧',
    badge: '#448 格斗 / 钢',
    rarityTier: 'common',
    accentColor: '#3B82F6',
    tagline: '波导勇者 · 冷静沉着的自律武者',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },

  // 准神（600 种族值）
  {
    id: 'poke-dragonite',
    dexId: 149,
    name: '快龙',
    badge: '#149 龙 / 飞行',
    rarityTier: 'pseudo_legendary',
    accentColor: '#FB923C',
    tagline: '初代准神 · 温柔而强大的海洋信使',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-tyranitar',
    dexId: 248,
    name: '班基拉斯',
    badge: '#248 岩石 / 恶',
    rarityTier: 'pseudo_legendary',
    accentColor: '#65A30D',
    tagline: '城都准神 · 震动山岳的铠甲巨兽',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-salamence',
    dexId: 373,
    name: '暴飞龙',
    badge: '#373 龙 / 飞行',
    rarityTier: 'pseudo_legendary',
    accentColor: '#EF4444',
    tagline: '丰缘准神 · 展翼翱翔天际的赤蓝巨龙',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-metagross',
    dexId: 376,
    name: '巨金怪',
    badge: '#376 钢 / 超能力',
    rarityTier: 'pseudo_legendary',
    accentColor: '#60A5FA',
    tagline: '丰缘准神 · 超高速演算的钢铁重甲',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-garchomp',
    dexId: 445,
    name: '烈咬陆鲨',
    badge: '#445 龙 / 地面',
    rarityTier: 'pseudo_legendary',
    accentColor: '#6366F1',
    tagline: '神奥准神 · 音速掠空的陆地鲨龙',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },

  // 二级神（可爱小神兽 / 幻兽向）
  {
    id: 'poke-celebi',
    dexId: 251,
    name: '时拉比',
    badge: '#251 超能力 / 草',
    rarityTier: 'sub_legendary',
    accentColor: '#4ADE80',
    tagline: '穿越时空的森林妖精 · 翠绿嫩芽与晶莹双翼',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-jirachi',
    dexId: 385,
    name: '基拉祈',
    badge: '#385 钢 / 超能力',
    rarityTier: 'sub_legendary',
    accentColor: '#FACC15',
    tagline: '千年苏醒的祈愿星 · 许愿笺与星形头冠',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-manaphy',
    dexId: 490,
    name: '玛纳霏',
    badge: '#490 水',
    rarityTier: 'sub_legendary',
    accentColor: '#38BDF8',
    tagline: '沧海的王子 · 澄澈蓝身与心形灵珠',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-shaymin',
    dexId: 492,
    name: '谢米',
    badge: '#492 草',
    rarityTier: 'sub_legendary',
    accentColor: '#22C55E',
    tagline: '感恩花刺猬 · 粉嫩花朵点缀的毛绒小团子',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-victini',
    dexId: 494,
    name: '比克提尼',
    badge: '#494 超能力 / 火',
    rarityTier: 'sub_legendary',
    accentColor: '#FB923C',
    tagline: '胜利之星 · 大大的 V 字耳带来满满好运',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-meloetta',
    dexId: 648,
    name: '美洛耶塔',
    badge: '#648 一般 / 超能力',
    rarityTier: 'sub_legendary',
    accentColor: '#34D399',
    tagline: '旋律精灵 · 五线谱长发与灵动歌姬气质',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },

  // 一级神
  {
    id: 'poke-mewtwo',
    dexId: 150,
    name: '超梦',
    badge: '#150 超能力',
    rarityTier: 'legendary',
    accentColor: '#A855F7',
    tagline: '传说基因 · 压倒性精神念力的最强存在',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
  {
    id: 'poke-mew',
    dexId: 151,
    name: '梦幻',
    badge: '#151 超能力',
    rarityTier: 'legendary',
    accentColor: '#F472B6',
    tagline: '万灵始祖 · 蕴含所有宝可梦基因的奇迹幻兽',
    description: '已收录官方图鉴矢量造型，专属动作与技能特效即将到来。',
  },
];

export const COMING_SOON_POKEMON_SKINS: ICompanionTheme[] =
  COMING_SOON_PRESET_SPECS.map(makeComingSoonPokemonTheme);

export const STARTER_POKEMON_SKINS: ICompanionTheme[] = [
  BulbasaurSkin,
  CharmanderSkin,
  SquirtleSkin,
  PikachuSkin,
];

export const ALL_BUILTIN_POKEMON_SKINS: ICompanionTheme[] = [
  PikachuSkin,
  BulbasaurSkin,
  CharmanderSkin,
  SquirtleSkin,
  EeveeSkin,
  PsyduckSkin,
  TogepiSkin,
  ...COMING_SOON_POKEMON_SKINS,
];
