import React from 'react';
import { ICompanionTheme, CompanionRenderProps, CompanionStageProps } from '../types';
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
  PokemonPetProps,
} from '../../../components/companions/PokemonPets';

function makePokemonTheme(cfg: {
  id: string;
  name: string;
  badge: string;
  tagline: string;
  description: string;
  accentColor: string;
  dexId: number;
  skillName?: string;
  mouthAnchor: { left: string; top: string };
  Pet: React.FC<PokemonPetProps>;
  Icon: React.FC<{ size?: number; className?: string }>;
}): ICompanionTheme {
  const { Pet, Icon, accentColor } = cfg;

  const Widget: React.FC<CompanionRenderProps> = (props) => (
    <Pet
      size={42}
      activityState={props.activityState}
      progressRatio={props.progressRatio}
      isMagnetized={props.isMagnetized}
      isChomping={props.isChomping}
      actionOverride={props.actionOverride}
    />
  );

  const Stage: React.FC<CompanionStageProps> = ({
    size = 220,
    focusPhase = 'focus',
    isPaused = false,
    progressRatio = 0.65,
  }) => {
    const isBreak = focusPhase === 'break';
    const stageState = isBreak ? 'sleeping' : isPaused ? 'stopped' : 'running';
    return (
      <div className="relative flex flex-col items-center justify-center">
        <Pet
          size={size}
          activityState={stageState}
          progressRatio={progressRatio}
          isStage
        />
      </div>
    );
  };

  return {
    id: cfg.id,
    name: cfg.name,
    category: 'animal',
    styleTag: 'pokemon',
    description: cfg.description,
    icon: cfg.id,
    IconPreview: Icon,
    tagline: cfg.tagline,
    badge: cfg.badge,
    author: '官方 2D 图鉴',
    accentColor,
    dexId: cfg.dexId,
    skillName: cfg.skillName,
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

export const PikachuSkin = makePokemonTheme({
  id: 'poke-pikachu',
  name: '皮卡丘',
  badge: '#025 电',
  tagline: '默认伴侣 · 元气十万伏特与闪电尾',
  description: '2D 平涂动画皮卡丘，红润电囊脸颊与灵动闪电尾，专注或投喂时跃动电火花。',
  accentColor: '#EAB308',
  dexId: 25,
  skillName: '十万伏特',
  mouthAnchor: { left: '50%', top: '54%' },
  Pet: PikachuPet,
  Icon: PikachuIcon,
});

export const BulbasaurSkin = makePokemonTheme({
  id: 'poke-bulbasaur',
  name: '妙蛙种子',
  badge: '#001 草 / 毒',
  tagline: '初代草系 · 背负翡翠花苞的沉稳伙伴',
  description: '2D 平涂动画妙蛙种子，翡翠花苞随呼吸轻颤，专注时为你稳固节奏。',
  accentColor: '#10B981',
  dexId: 1,
  skillName: '飞叶快刀',
  mouthAnchor: { left: '42%', top: '58%' },
  Pet: BulbasaurPet,
  Icon: BulbasaurIcon,
});

export const CharmanderSkin = makePokemonTheme({
  id: 'poke-charmander',
  name: '小火龙',
  badge: '#004 火',
  tagline: '初代火系 · 尾尖燃动不熄热忱之焰',
  description: '2D 平涂动画小火龙，尾端双色火焰随状态实时跃动，小憩时化作温柔微火。',
  accentColor: '#F97316',
  dexId: 4,
  skillName: '大字爆炎',
  mouthAnchor: { left: '48%', top: '48%' },
  Pet: CharmanderPet,
  Icon: CharmanderIcon,
});

export const SquirtleSkin = makePokemonTheme({
  id: 'poke-squirtle',
  name: '杰尼龟',
  badge: '#007 水',
  tagline: '初代水系 · 螺旋浪花尾与圆润龟壳',
  description: '2D 平涂动画杰尼龟，清澈天蓝配暖棕背甲，投喂时跃起晶莹水滴。',
  accentColor: '#38BDF8',
  dexId: 7,
  skillName: '水炮',
  mouthAnchor: { left: '46%', top: '46%' },
  Pet: SquirtlePet,
  Icon: SquirtleIcon,
});

export const EeveeSkin = makePokemonTheme({
  id: 'poke-eevee',
  name: '伊布',
  badge: '#133 一般',
  tagline: '无限可能 · 蓬松奶油围脖与灵巧长耳',
  description: '2D 平涂动画伊布，长耳与蓬松大尾随心绪轻摇，陪伴每一次高效进化。',
  accentColor: '#C2855A',
  dexId: 133,
  skillName: '高速星星',
  mouthAnchor: { left: '50%', top: '50%' },
  Pet: EeveePet,
  Icon: EeveeIcon,
});

export const PsyduckSkin = makePokemonTheme({
  id: 'poke-psyduck',
  name: '可达鸭',
  badge: '#054 水',
  tagline: '呆萌抱头 · 触发金色念力波纹的治愈鸭',
  description: '2D 平涂动画可达鸭，抱头呆望自带喜感，投喂或磁吸靠近时激发金色念力涟漪。',
  accentColor: '#F59E0B',
  dexId: 54,
  skillName: '念力',
  mouthAnchor: { left: '50%', top: '50%' },
  Pet: PsyduckPet,
  Icon: PsyduckIcon,
});

export const TogepiSkin = makePokemonTheme({
  id: 'poke-togepi',
  name: '波克比',
  badge: '#175 妖精',
  tagline: '针刺蛋壳 · 带来今日好运的快乐小不点',
  description: '2D 平涂动画波克比，红蓝几何花纹蛋壳摇摆滚动，小憩时缩进温暖壳中。',
  accentColor: '#F43F5E',
  dexId: 175,
  skillName: '挥指',
  mouthAnchor: { left: '50%', top: '45%' },
  Pet: TogepiPet,
  Icon: TogepiIcon,
});
