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
  VaporeonPet,
  VaporeonIcon,
  JolteonPet,
  JolteonIcon,
  FlareonPet,
  FlareonIcon,
  EspeonPet,
  EspeonIcon,
  UmbreonPet,
  UmbreonIcon,
  LeafeonPet,
  LeafeonIcon,
  GlaceonPet,
  GlaceonIcon,
  SylveonPet,
  SylveonIcon,
  GyaradosPet,
  GyaradosIcon,
  DragonitePet,
  DragoniteIcon,
  GengarPet, GengarIcon,
  SnorlaxPet, SnorlaxIcon,
  LucarioPet, LucarioIcon,
  TyranitarPet, TyranitarIcon,
  SalamencePet, SalamenceIcon,
  MetagrossPet, MetagrossIcon,
  GarchompPet, GarchompIcon,
  CelebiPet, CelebiIcon,
  JirachiPet, JirachiIcon,
  ManaphyPet, ManaphyIcon,
  ShayminPet, ShayminIcon,
  VictiniPet, VictiniIcon,
  MeloettaPet, MeloettaIcon,
  MewtwoPet, MewtwoIcon,
  MewPet, MewIcon,
  NinetalesPet, NinetalesIcon,
  JigglypuffPet, JigglypuffIcon,
  MeowthPet, MeowthIcon,
  ArcaninePet, ArcanineIcon,
  SlowpokePet, SlowpokeIcon,
  LaprasPet, LaprasIcon,
  DittoPet, DittoIcon,
  ScizorPet, ScizorIcon,
  BlazikenPet, BlazikenIcon,
  MudkipPet, MudkipIcon,
  GardevoirPet, GardevoirIcon,
  FlygonPet, FlygonIcon,
  AbsolPet, AbsolIcon,
  PiplupPet, PiplupIcon,
  ZoroarkPet, ZoroarkIcon,
  ChandelurePet, ChandelureIcon,
  HydreigonPet, HydreigonIcon,
  ArticunoPet, ArticunoIcon,
  ZapdosPet, ZapdosIcon,
  MoltresPet, MoltresIcon,
  LugiaPet, LugiaIcon,
  RayquazaPet, RayquazaIcon,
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
  description: '可达鸭（念力/精神强念）→ 20 级哥达鸭（冲浪）。',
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
  description: '2D 平涂动画波克比，红蓝几何花纹蛋壳摇摆滚动，可进化为波克基古与波克基斯。',
  accentColor: '#F43F5E',
  dexId: 175,
  skillName: '挥指',
  skillKey: 'metronome',
  mouthAnchor: { left: '50%', top: '45%' },
  Pet: TogepiPet,
  Icon: TogepiIcon,
});

export const VaporeonSkin = makePokemonTheme({
  id: 'poke-vaporeon',
  name: '水伊布',
  badge: '#134 水 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布水系进化 · 蔚蓝鳍尾与颈部白环',
  description: '2D 平涂动画水伊布，施展水之波动与水炮整理任务清单。',
  accentColor: '#38BDF8',
  dexId: 134,
  skillName: '水之波动',
  skillKey: 'water_mid',
  mouthAnchor: { left: '53%', top: '46%' },
  Pet: VaporeonPet,
  Icon: VaporeonIcon,
});

export const JolteonSkin = makePokemonTheme({
  id: 'poke-jolteon',
  name: '雷伊布',
  badge: '#135 电 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布电系进化 · 疾驰电芒与锐利颈毛',
  description: '2D 平涂动画雷伊布，施展电球与十万伏特极速清场。',
  accentColor: '#FACC15',
  dexId: 135,
  skillName: '电球',
  skillKey: 'electric_mid',
  mouthAnchor: { left: '39%', top: '49%' },
  Pet: JolteonPet,
  Icon: JolteonIcon,
});

export const FlareonSkin = makePokemonTheme({
  id: 'poke-flareon',
  name: '火伊布',
  badge: '#136 火 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布火系进化 · 蓬松赤金火焰围脖',
  description: '2D 平涂动画火伊布，施展喷射火焰与大字爆炎点燃专注力。',
  accentColor: '#F97316',
  dexId: 136,
  skillName: '喷射火焰',
  skillKey: 'fire_mid',
  mouthAnchor: { left: '29%', top: '55%' },
  Pet: FlareonPet,
  Icon: FlareonIcon,
});

export const EspeonSkin = makePokemonTheme({
  id: 'poke-espeon',
  name: '太阳伊布',
  badge: '#196 超能力 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布超能进化 · 额间红宝石与分叉长尾',
  description: '2D 平涂动画太阳伊布，施展念力与精神强念精准梳理待办。',
  accentColor: '#C084FC',
  dexId: 196,
  skillName: '念力',
  skillKey: 'psychic_low',
  mouthAnchor: { left: '66%', top: '57%' },
  Pet: EspeonPet,
  Icon: EspeonIcon,
});

export const UmbreonSkin = makePokemonTheme({
  id: 'poke-umbreon',
  name: '月亮伊布',
  badge: '#197 恶 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布月夜进化 · 玄黑身躯与发光金环',
  description: '2D 平涂动画月亮伊布，夜间金环微光守护，施展恶之波动。',
  accentColor: '#64748B',
  dexId: 197,
  skillName: '恶之波动',
  skillKey: 'dark_high',
  mouthAnchor: { left: '33%', top: '53%' },
  Pet: UmbreonPet,
  Icon: UmbreonIcon,
});

export const LeafeonSkin = makePokemonTheme({
  id: 'poke-leafeon',
  name: '叶伊布',
  badge: '#470 草 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布草系进化 · 翠绿叶耳与清新草香',
  description: '2D 平涂动画叶伊布，沐浴日光呼吸，施展飞叶快刀。',
  accentColor: '#22C55E',
  dexId: 470,
  skillName: '飞叶快刀',
  skillKey: 'grass_mid',
  mouthAnchor: { left: '30%', top: '54%' },
  Pet: LeafeonPet,
  Icon: LeafeonIcon,
});

export const GlaceonSkin = makePokemonTheme({
  id: 'poke-glaceon',
  name: '冰伊布',
  badge: '#471 冰 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布冰系进化 · 冰晶双耳与菱形寒纹',
  description: '2D 平涂动画冰伊布，冷静沉着，施展冰冻光束冻结杂念。',
  accentColor: '#22D3EE',
  dexId: 471,
  skillName: '冰冻光束',
  skillKey: 'ice_high',
  mouthAnchor: { left: '28%', top: '49%' },
  Pet: GlaceonPet,
  Icon: GlaceonIcon,
});

export const SylveonSkin = makePokemonTheme({
  id: 'poke-sylveon',
  name: '仙子伊布',
  badge: '#700 妖精 · 伊布形态',
  rarityTier: 'common',
  tagline: '伊布妖精进化 · 蝴蝶结与飘逸缎带触角',
  description: '2D 平涂动画仙子伊布，温柔飘逸缎带，施展月亮之力。',
  accentColor: '#F472B6',
  dexId: 700,
  skillName: '月亮之力',
  skillKey: 'fairy_high',
  mouthAnchor: { left: '22%', top: '54%' },
  Pet: SylveonPet,
  Icon: SylveonIcon,
});

export const GyaradosSkin = makePokemonTheme({
  id: 'poke-gyarados',
  name: '鲤鱼王',
  badge: '#129 水',
  rarityTier: 'common',
  tagline: '跃龙门前 · 勤恳水溅跃蓄力的呆萌小鱼',
  description: '从鲤鱼王水溅跃起步，20 级进化为霸气暴鲤龙并领悟破坏光线！',
  accentColor: '#EF4444',
  dexId: 129,
  skillName: '水溅跃',
  skillKey: 'water_splash',
  mouthAnchor: { left: '6%', top: '42%' },
  Pet: GyaradosPet,
  Icon: GyaradosIcon,
});

export const DragoniteSkin = makePokemonTheme({
  id: 'poke-dragonite',
  name: '迷你龙',
  badge: '#147 龙',
  rarityTier: 'pseudo_legendary',
  tagline: '秘境幼龙 · 灵动游曳的翡翠眼眸小龙',
  description: '初代准神进化线：迷你龙（龙卷风）→ 16 级哈克龙（龙息）→ 36 级快龙（流星群）！',
  accentColor: '#60A5FA',
  dexId: 147,
  skillName: '龙卷风',
  skillKey: 'dragon_low',
  mouthAnchor: { left: '23%', top: '47%' },
  Pet: DragonitePet,
  Icon: DragoniteIcon,
});

// Part A: 15 promoted comingSoon Pokémon (multi-stage lines start at Stage 0)
export const GengarSkin = makePokemonTheme({
  id: 'poke-gengar', name: '鬼斯', badge: '#092 幽灵 / 毒', rarityTier: 'common',
  tagline: '暗影初现 · 飘忽毒雾中的灵动幽魂',
  description: '完整三段进化线：鬼斯（黑夜魔影）→ 16 级鬼斯通（恶之波动）→ 32 级耿鬼（暗影球）！',
  accentColor: '#A855F7', dexId: 92, skillName: '黑夜魔影', skillKey: 'psychic_low',
  mouthAnchor: { left: '50%', top: '52%' }, Pet: GengarPet, Icon: GengarIcon,
});
export const SnorlaxSkin = makePokemonTheme({
  id: 'poke-snorlax', name: '小卡比兽', badge: '#446 一般', rarityTier: 'common',
  tagline: '贪吃宝宝 · 元气满满的小小大胃王',
  description: '完整进化线：小卡比兽（撞击）→ 20 级卡比兽（终极冲击）！',
  accentColor: '#14B8A6', dexId: 446, skillName: '撞击', skillKey: 'normal_low',
  mouthAnchor: { left: '50%', top: '38%' }, Pet: SnorlaxPet, Icon: SnorlaxIcon,
});
export const LucarioSkin = makePokemonTheme({
  id: 'poke-lucario', name: '利欧路', badge: '#447 格斗', rarityTier: 'common',
  tagline: '波导雏形 · 敏锐灵动的自律小狼',
  description: '完整进化线：利欧路（电光一闪）→ 20 级路卡利欧（波导弹）！',
  accentColor: '#60A5FA', dexId: 447, skillName: '电光一闪', skillKey: 'normal_low',
  mouthAnchor: { left: '48%', top: '34%' }, Pet: LucarioPet, Icon: LucarioIcon,
});
export const TyranitarSkin = makePokemonTheme({
  id: 'poke-tyranitar', name: '幼基拉斯', badge: '#246 岩石 / 地面', rarityTier: 'pseudo_legendary',
  tagline: '山岳幼兽 · 啃食土石积蓄巨力的萌岩龙',
  description: '城都准神三段进化线：幼基拉斯（咬住）→ 20 级沙基拉斯（岩崩）→ 36 级班基拉斯（尖石攻击）！',
  accentColor: '#84CC16', dexId: 246, skillName: '咬住', skillKey: 'normal_low',
  mouthAnchor: { left: '48%', top: '34%' }, Pet: TyranitarPet, Icon: TyranitarIcon,
});
export const SalamenceSkin = makePokemonTheme({
  id: 'poke-salamence', name: '宝贝龙', badge: '#371 龙', rarityTier: 'pseudo_legendary',
  tagline: '追梦幼龙 · 渴望翱翔蓝天的小小石首龙',
  description: '丰缘准神三段进化线：宝贝龙（龙卷风）→ 20 级甲壳龙（龙息）→ 36 级暴飞龙（流星群）！',
  accentColor: '#3B82F6', dexId: 371, skillName: '龙卷风', skillKey: 'dragon_low',
  mouthAnchor: { left: '46%', top: '36%' }, Pet: SalamencePet, Icon: SalamenceIcon,
});
export const MetagrossSkin = makePokemonTheme({
  id: 'poke-metagross', name: '铁哑铃', badge: '#374 钢 / 超能力', rarityTier: 'pseudo_legendary',
  tagline: '磁力核心 · 浮空校准目标的银蓝幼体',
  description: '丰缘准神三段进化线：铁哑铃（猛撞）→ 20 级金属怪（意念头锤）→ 36 级巨金怪（彗星拳）！',
  accentColor: '#60A5FA', dexId: 374, skillName: '猛撞', skillKey: 'normal_low',
  mouthAnchor: { left: '36%', top: '42%' }, Pet: MetagrossPet, Icon: MetagrossIcon,
});
export const GarchompSkin = makePokemonTheme({
  id: 'poke-garchomp', name: '圆陆鲨', badge: '#443 龙 / 地面', rarityTier: 'pseudo_legendary',
  tagline: '地底萌鲨 · 爱咬东西的元气小地龙',
  description: '神奥准神三段进化线：圆陆鲨（龙卷风）→ 20 级尖牙陆鲨（龙息）→ 36 级烈咬陆鲨（地震）！',
  accentColor: '#6366F1', dexId: 443, skillName: '龙卷风', skillKey: 'dragon_low',
  mouthAnchor: { left: '48%', top: '44%' }, Pet: GarchompPet, Icon: GarchompIcon,
});
export const CelebiSkin = makePokemonTheme({
  id: 'poke-celebi', name: '时拉比', badge: '#251 超能力 / 草', rarityTier: 'sub_legendary',
  tagline: '森林妖精 · 穿梭时空的翠绿飞叶风暴',
  description: '2D 平涂动画时拉比，轻盈双翼洒下飞叶风暴与希望之光。',
  accentColor: '#4ADE80', dexId: 251, skillName: '飞叶风暴', skillKey: 'grass_seedflare',
  mouthAnchor: { left: '48%', top: '36%' }, Pet: CelebiPet, Icon: CelebiIcon,
});
export const JirachiSkin = makePokemonTheme({
  id: 'poke-jirachi', name: '基拉祈', badge: '#385 钢 / 超能力', rarityTier: 'sub_legendary',
  tagline: '千年祈愿星 · 降下璀璨星光的破灭之愿',
  description: '2D 平涂动画基拉祈，召唤金色星柱照亮并清空今日待办。',
  accentColor: '#FACC15', dexId: 385, skillName: '破灭之愿', skillKey: 'steel_doomdesire',
  mouthAnchor: { left: '50%', top: '44%' }, Pet: JirachiPet, Icon: JirachiIcon,
});
export const ManaphySkin = makePokemonTheme({
  id: 'poke-manaphy', name: '玛纳霏', badge: '#490 水', rarityTier: 'sub_legendary',
  tagline: '沧海王子 · 澄澈蓝身掀起澎湃巨浪',
  description: '2D 平涂动画玛纳霏，唤起层叠浪花冲浪洗刷一切杂念。',
  accentColor: '#38BDF8', dexId: 490, skillName: '冲浪', skillKey: 'water_surf',
  mouthAnchor: { left: '50%', top: '48%' }, Pet: ManaphyPet, Icon: ManaphyIcon,
});
export const ShayminSkin = makePokemonTheme({
  id: 'poke-shaymin', name: '谢米', badge: '#492 草', rarityTier: 'sub_legendary',
  tagline: '感恩花刺猬 · 绽放种子闪光的治愈团子',
  description: '2D 平涂动画谢米，用碧绿花瓣与耀眼闪光净空任务列表。',
  accentColor: '#22C55E', dexId: 492, skillName: '种子闪光', skillKey: 'grass_seedflare',
  mouthAnchor: { left: '44%', top: '52%' }, Pet: ShayminPet, Icon: ShayminIcon,
});
export const VictiniSkin = makePokemonTheme({
  id: 'poke-victini', name: '比克提尼', badge: '#494 超能力 / 火', rarityTier: 'sub_legendary',
  tagline: '胜利之星 · 燃起 V 热焰带来满满好运',
  description: '2D 平涂动画比克提尼，炽烈 V 字炎刃助你势如破竹。',
  accentColor: '#FB923C', dexId: 494, skillName: 'V热焰', skillKey: 'fire_vcreate',
  mouthAnchor: { left: '50%', top: '40%' }, Pet: VictiniPet, Icon: VictiniIcon,
});
export const MeloettaSkin = makePokemonTheme({
  id: 'poke-meloetta', name: '美洛耶塔', badge: '#648 一般 / 超能力', rarityTier: 'sub_legendary',
  tagline: '旋律精灵 · 吟唱古老之歌的五线谱歌姬',
  description: '2D 平涂动画美洛耶塔，跃动音符与乐谱光带轻柔梳理节奏。',
  accentColor: '#34D399', dexId: 648, skillName: '古老之歌', skillKey: 'sound_relicsong',
  mouthAnchor: { left: '48%', top: '34%' }, Pet: MeloettaPet, Icon: MeloettaIcon,
});
export const MewtwoSkin = makePokemonTheme({
  id: 'poke-mewtwo', name: '超梦', badge: '#150 超能力', rarityTier: 'legendary',
  tagline: '传说基因 · 压倒性的精神击破念力',
  description: '2D 平涂动画超梦，释放紫晶精神击破瞬间重组任务秩序。',
  accentColor: '#A855F7', dexId: 150, skillName: '精神击破', skillKey: 'psychic_psystrike',
  mouthAnchor: { left: '48%', top: '24%' }, Pet: MewtwoPet, Icon: MewtwoIcon,
});
export const MewSkin = makePokemonTheme({
  id: 'poke-mew', name: '梦幻', badge: '#151 超能力', rarityTier: 'legendary',
  tagline: '万灵始祖 · 绽放起源超新星的奇迹幻兽',
  description: '2D 平涂动画梦幻，粉金彩虹超新星照耀全屏带来无限灵感。',
  accentColor: '#F472B6', dexId: 151, skillName: '起源超新星', skillKey: 'psychic_genesis',
  mouthAnchor: { left: '48%', top: '34%' }, Pet: MewPet, Icon: MewIcon,
});

// Part B: 22 new popular Pokémon (multi-stage lines start at Stage 0)
export const NinetalesSkin = makePokemonTheme({
  id: 'poke-ninetales', name: '六尾', badge: '#037 火', rarityTier: 'common',
  tagline: '暖狐初啼 · 六条卷尾燃起温柔火花',
  description: '完整进化线：六尾（火花）→ 18 级九尾（鬼火）！',
  accentColor: '#EA580C', dexId: 37, skillName: '火花', skillKey: 'fire_low',
  mouthAnchor: { left: '36%', top: '38%' }, Pet: NinetalesPet, Icon: NinetalesIcon,
});
export const JigglypuffSkin = makePokemonTheme({
  id: 'poke-jigglypuff', name: '宝宝丁', badge: '#174 一般 / 妖精', rarityTier: 'common',
  tagline: '软萌气球 · Q弹摇摆的粉嫩小宝宝',
  description: '完整三段进化线：宝宝丁（拍击）→ 12 级胖丁（唱歌）→ 26 级胖可丁（魅惑之声）！',
  accentColor: '#F9A8D4', dexId: 174, skillName: '拍击', skillKey: 'normal_low',
  mouthAnchor: { left: '50%', top: '56%' }, Pet: JigglypuffPet, Icon: JigglypuffIcon,
});
export const MeowthSkin = makePokemonTheme({
  id: 'poke-meowth', name: '喵喵', badge: '#052 一般', rarityTier: 'common',
  tagline: '金币招财猫 · 撒满屏幕的闪亮聚宝功',
  description: '完整进化线：喵喵（聚宝功）→ 20 级猫老大（终极冲击）！',
  accentColor: '#EAB308', dexId: 52, skillName: '聚宝功', skillKey: 'normal_payday',
  mouthAnchor: { left: '48%', top: '34%' }, Pet: MeowthPet, Icon: MeowthIcon,
});
export const ArcanineSkin = makePokemonTheme({
  id: 'poke-arcanine', name: '卡蒂狗', badge: '#058 火', rarityTier: 'common',
  tagline: '忠诚火犬 · 元气摇尾喷吐小簇火花',
  description: '完整进化线：卡蒂狗（火花）→ 18 级风速狗（闪焰冲锋）！',
  accentColor: '#F97316', dexId: 58, skillName: '火花', skillKey: 'fire_low',
  mouthAnchor: { left: '38%', top: '36%' }, Pet: ArcaninePet, Icon: ArcanineIcon,
});
export const SlowpokeSkin = makePokemonTheme({
  id: 'poke-slowpoke', name: '呆呆兽', badge: '#079 水 / 超能力', rarityTier: 'common',
  tagline: '佛系萌物 · 慢半拍却超治愈的水边伙伴',
  description: '完整进化线：呆呆兽（水枪）→ 20 级呆壳兽（冲浪）！',
  accentColor: '#FB7185', dexId: 79, skillName: '水枪', skillKey: 'water_low',
  mouthAnchor: { left: '28%', top: '52%' }, Pet: SlowpokePet, Icon: SlowpokeIcon,
});
export const LaprasSkin = makePokemonTheme({
  id: 'poke-lapras', name: '拉普拉斯', badge: '#131 水 / 冰', rarityTier: 'common',
  tagline: '海洋乘骑 · 温柔召唤晶莹暴风雪',
  description: '2D 平涂动画拉普拉斯，清冽冰风吹散躁动让你保持冷静。',
  accentColor: '#38BDF8', dexId: 131, skillName: '暴风雪', skillKey: 'ice_blizzard',
  mouthAnchor: { left: '32%', top: '28%' }, Pet: LaprasPet, Icon: LaprasIcon,
});
export const DittoSkin = makePokemonTheme({
  id: 'poke-ditto', name: '百变怪', badge: '#132 一般', rarityTier: 'common',
  tagline: '果冻萌团 · 绚丽星彩的软萌变身',
  description: '2D 平涂动画百变怪，Q弹果冻身躯炸开粉紫幻彩星雨。',
  accentColor: '#C084FC', dexId: 132, skillName: '变身', skillKey: 'normal_transform',
  mouthAnchor: { left: '50%', top: '50%' }, Pet: DittoPet, Icon: DittoIcon,
});
export const ScizorSkin = makePokemonTheme({
  id: 'poke-scizor', name: '飞天螳螂', badge: '#123 虫 / 飞行', rarityTier: 'common',
  tagline: '翡翠剑客 · 疾风双镰挥出锐利空气斩',
  description: '完整进化线：飞天螳螂（空气斩）→ 20 级巨钳螳螂（子弹拳）！',
  accentColor: '#22C55E', dexId: 123, skillName: '空气斩', skillKey: 'flying_high',
  mouthAnchor: { left: '44%', top: '28%' }, Pet: ScizorPet, Icon: ScizorIcon,
});
export const BlazikenSkin = makePokemonTheme({
  id: 'poke-blaziken', name: '火稚鸡', badge: '#255 火', rarityTier: 'common',
  tagline: '丰缘火雏 · 暖乎乎的小绒球喷出火花',
  description: '丰缘御三家三段进化线：火稚鸡（火花）→ 16 级力壮鸡（喷射火焰）→ 36 级火焰鸡（火焰踢）！',
  accentColor: '#F97316', dexId: 255, skillName: '火花', skillKey: 'fire_low',
  mouthAnchor: { left: '50%', top: '38%' }, Pet: BlazikenPet, Icon: BlazikenIcon,
});
export const MudkipSkin = makePokemonTheme({
  id: 'poke-mudkip', name: '水跃鱼', badge: '#258 水', rarityTier: 'common',
  tagline: '丰缘元气 · 呆萌鳍耳射出清澈水枪',
  description: '丰缘御三家三段进化线：水跃鱼（水枪）→ 16 级沼跃鱼（水之波动）→ 36 级巨沼怪（浊流）！',
  accentColor: '#0EA5E9', dexId: 258, skillName: '水枪', skillKey: 'water_low',
  mouthAnchor: { left: '40%', top: '42%' }, Pet: MudkipPet, Icon: MudkipIcon,
});
export const GardevoirSkin = makePokemonTheme({
  id: 'poke-gardevoir', name: '拉鲁拉丝', badge: '#280 超能力 / 妖精', rarityTier: 'common',
  tagline: '心灵幼灵 · 敏锐感知情绪的翠绿念力',
  description: '完整三段进化线：拉鲁拉丝（念力）→ 16 级奇鲁莉安（魔法闪耀）→ 30 级沙奈朵（精神击破）！',
  accentColor: '#4ADE80', dexId: 280, skillName: '念力', skillKey: 'psychic_low',
  mouthAnchor: { left: '50%', top: '38%' }, Pet: GardevoirPet, Icon: GardevoirIcon,
});
export const FlygonSkin = makePokemonTheme({
  id: 'poke-flygon', name: '大颚蚁', badge: '#328 地面', rarityTier: 'common',
  tagline: '沙丘小将 · 大大的橘色脑袋元气咬住',
  description: '完整三段进化线：大颚蚁（咬住）→ 16 级超音波幼虫（龙息）→ 36 级沙漠蜻蜓（大地之力）！',
  accentColor: '#F59E0B', dexId: 328, skillName: '咬住', skillKey: 'normal_low',
  mouthAnchor: { left: '42%', top: '46%' }, Pet: FlygonPet, Icon: FlygonIcon,
});
export const AbsolSkin = makePokemonTheme({
  id: 'poke-absol', name: '阿勃梭鲁', badge: '#359 恶', rarityTier: 'common',
  tagline: '灾祸预言 · 银白刃角斩落暗袭要害',
  description: '2D 平涂动画阿勃梭鲁，冷峻月影下挥出猩红黑紫十字斩。',
  accentColor: '#64748B', dexId: 359, skillName: '暗袭要害', skillKey: 'dark_nightslash',
  mouthAnchor: { left: '36%', top: '32%' }, Pet: AbsolPet, Icon: AbsolIcon,
});
export const PiplupSkin = makePokemonTheme({
  id: 'poke-piplup', name: '波加曼', badge: '#393 水', rarityTier: 'common',
  tagline: '神奥企鹅 · 傲娇可爱的晶莹水枪',
  description: '神奥御三家三段进化线：波加曼（水枪）→ 16 级波皇子（水之波动）→ 36 级帝王拿波（潮旋）！',
  accentColor: '#38BDF8', dexId: 393, skillName: '水枪', skillKey: 'water_low',
  mouthAnchor: { left: '50%', top: '38%' }, Pet: PiplupPet, Icon: PiplupIcon,
});
export const ZoroarkSkin = makePokemonTheme({
  id: 'poke-zoroark', name: '索罗亚', badge: '#570 恶', rarityTier: 'common',
  tagline: '顽皮小狐 · 释放黑紫恶之波动的幻影幼崽',
  description: '完整进化线：索罗亚（恶之波动）→ 20 级索罗亚克（暗黑爆破）！',
  accentColor: '#DC2626', dexId: 570, skillName: '恶之波动', skillKey: 'dark_high',
  mouthAnchor: { left: '42%', top: '38%' }, Pet: ZoroarkPet, Icon: ZoroarkIcon,
});
export const ChandelureSkin = makePokemonTheme({
  id: 'poke-chandelure', name: '烛光灵', badge: '#607 幽灵 / 火', rarityTier: 'common',
  tagline: '微光蜡烛 · 静谧摇曳紫焰的小灵火',
  description: '完整三段进化线：烛光灵（火花）→ 16 级灯火幽灵（鬼火）→ 32 级水晶灯火灵（暗影球）！',
  accentColor: '#A855F7', dexId: 607, skillName: '火花', skillKey: 'fire_low',
  mouthAnchor: { left: '50%', top: '58%' }, Pet: ChandelurePet, Icon: ChandelureIcon,
});
export const HydreigonSkin = makePokemonTheme({
  id: 'poke-hydreigon', name: '单首龙', badge: '#633 恶 / 龙', rarityTier: 'pseudo_legendary',
  tagline: '盲眼幼龙 · 勇猛冲撞积攒暗龙之力',
  description: '合众准神三段进化线：单首龙（龙卷风）→ 20 级双首暴龙（恶之波动）→ 36 级三首恶龙（流星群）！',
  accentColor: '#4F46E5', dexId: 633, skillName: '龙卷风', skillKey: 'dragon_low',
  mouthAnchor: { left: '36%', top: '38%' }, Pet: HydreigonPet, Icon: HydreigonIcon,
});
export const ArticunoSkin = makePokemonTheme({
  id: 'poke-articuno', name: '急冻鸟', badge: '#144 冰 / 飞行', rarityTier: 'sub_legendary',
  tagline: '冰之传鸟 · 澄澈冰羽席卷极寒暴风雪',
  description: '2D 平涂动画急冻鸟，漫天冰晶雪幕温柔冻结一切焦虑。',
  accentColor: '#38BDF8', dexId: 144, skillName: '暴风雪', skillKey: 'ice_blizzard',
  mouthAnchor: { left: '50%', top: '28%' }, Pet: ArticunoPet, Icon: ArticunoIcon,
});
export const ZapdosSkin = makePokemonTheme({
  id: 'poke-zapdos', name: '闪电鸟', badge: '#145 电 / 飞行', rarityTier: 'sub_legendary',
  tagline: '雷之传鸟 · 乌云雷霆劈落狂暴打雷',
  description: '2D 平涂动画闪电鸟，三道通天雷柱炸裂清扫全部待办。',
  accentColor: '#FACC15', dexId: 145, skillName: '打雷', skillKey: 'electric_thunder',
  mouthAnchor: { left: '48%', top: '32%' }, Pet: ZapdosPet, Icon: ZapdosIcon,
});
export const MoltresSkin = makePokemonTheme({
  id: 'poke-moltres', name: '火焰鸟', badge: '#146 火 / 飞行', rarityTier: 'sub_legendary',
  tagline: '炎之传鸟 · 浴火重生的炙热神鸟猛击',
  description: '2D 平涂动画火焰鸟，如不死鸟般拖曳火海俯冲全场。',
  accentColor: '#F97316', dexId: 146, skillName: '神鸟猛击', skillKey: 'fire_flareblitz',
  mouthAnchor: { left: '48%', top: '30%' }, Pet: MoltresPet, Icon: MoltresIcon,
});
export const LugiaSkin = makePokemonTheme({
  id: 'poke-lugia', name: '洛奇亚', badge: '#249 超能力 / 飞行', rarityTier: 'legendary',
  tagline: '海之守护神 · 振翅轰出螺旋气旋攻击',
  description: '2D 平涂动画洛奇亚，白蓝巨翼凝聚苍穹飓风横扫全屏。',
  accentColor: '#60A5FA', dexId: 249, skillName: '气旋攻击', skillKey: 'flying_aeroblast',
  mouthAnchor: { left: '44%', top: '28%' }, Pet: LugiaPet, Icon: LugiaIcon,
});
export const RayquazaSkin = makePokemonTheme({
  id: 'poke-rayquaza', name: '烈空坐', badge: '#384 龙 / 飞行', rarityTier: 'legendary',
  tagline: '天空龙神 · 翡翠陨落俯冲画龙点睛',
  description: '2D 平涂动画烈空坐，盘旋苍穹化作翠金龙影贯通天地。',
  accentColor: '#10B981', dexId: 384, skillName: '画龙点睛', skillKey: 'dragon_ascent',
  mouthAnchor: { left: '36%', top: '28%' }, Pet: RayquazaPet, Icon: RayquazaIcon,
});

const COMING_SOON_PRESET_SPECS: ComingSoonPokemonConfig[] = [];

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
  VaporeonSkin,
  JolteonSkin,
  FlareonSkin,
  EspeonSkin,
  UmbreonSkin,
  LeafeonSkin,
  GlaceonSkin,
  SylveonSkin,
  GyaradosSkin,
  DragoniteSkin,
  // Part A: 15 promoted comingSoon Pokémon
  GengarSkin,
  SnorlaxSkin,
  LucarioSkin,
  TyranitarSkin,
  SalamenceSkin,
  MetagrossSkin,
  GarchompSkin,
  CelebiSkin,
  JirachiSkin,
  ManaphySkin,
  ShayminSkin,
  VictiniSkin,
  MeloettaSkin,
  MewtwoSkin,
  MewSkin,
  // Part B: 22 new popular Pokémon
  NinetalesSkin,
  JigglypuffSkin,
  MeowthSkin,
  ArcanineSkin,
  SlowpokeSkin,
  LaprasSkin,
  DittoSkin,
  ScizorSkin,
  BlazikenSkin,
  MudkipSkin,
  GardevoirSkin,
  FlygonSkin,
  AbsolSkin,
  PiplupSkin,
  ZoroarkSkin,
  ChandelureSkin,
  HydreigonSkin,
  ArticunoSkin,
  ZapdosSkin,
  MoltresSkin,
  LugiaSkin,
  RayquazaSkin,
  ...COMING_SOON_POKEMON_SKINS,
];
