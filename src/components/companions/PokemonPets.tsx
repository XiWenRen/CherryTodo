import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence, type TargetAndTransition, type Transition } from 'motion/react';
import type { CompanionActivityState, CompanionActionPreset } from '../../plugins/skins/types';
import { SPRING_BOUNCY, SPRING_GENTLE, SPRING_SNAPPY } from '../../design/motion';

export interface PokemonPetProps {
  size?: number;
  activityState?: CompanionActivityState;
  progressRatio?: number;
  isMagnetized?: boolean;
  isChomping?: boolean;
  isStage?: boolean;
  actionOverride?: CompanionActionPreset | null;
}

export interface PokemonIconProps {
  size?: number;
  className?: string;
}

interface BodyMotionSpec {
  animate: TargetAndTransition;
  transition: Transition;
  isSleeping: boolean;
  isSettling: boolean;
}

function getPokemonMotion(
  activityState: CompanionActivityState,
  isMagnetized: boolean,
  isChomping: boolean,
  isStage: boolean,
  actionOverride?: CompanionActionPreset | null
): BodyMotionSpec {
  if (isChomping) {
    return {
      animate: { y: [0, -6, 0], scale: [1, 1.12, 0.96, 1], rotate: [0, -4, 4, 0] },
      transition: { ...SPRING_BOUNCY, repeat: 1, repeatType: 'reverse' },
      isSleeping: false,
      isSettling: false,
    };
  }

  if (isMagnetized) {
    return {
      animate: { y: -2, x: -1, rotate: -4, scale: 1.07 },
      transition: SPRING_SNAPPY,
      isSleeping: false,
      isSettling: false,
    };
  }

  // 番茄钟大舞台模式：支持专注轻量呼吸与多种互动/庆祝动作；休息时轻柔闭眼呼吸
  if (isStage) {
    if (actionOverride === 'runjump') {
      return {
        animate: { y: [0, -10, 0, -6, 0], scale: [1, 1.03, 0.98, 1.02, 1], rotate: [0, -2, 2, 0] },
        transition: { duration: 1.15, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    }
    if (actionOverride === 'cheer') {
      return {
        animate: { y: [0, -7, 0, -5, 0], rotate: [0, -3.5, 3.5, -2, 0], scale: [1, 1.06, 1.01, 1.05, 1] },
        transition: { duration: 1.35, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    }
    if (actionOverride === 'skill') {
      return {
        animate: { y: [0, -5, 0], scale: [1, 1.08, 1.02, 1], rotate: [0, -2, 2, 0] },
        transition: { duration: 1.25, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    }
    if (activityState === 'sleeping') {
      return {
        animate: {
          y: 0,
          rotate: 0,
          scaleY: [0.985, 1, 0.985],
          scaleX: [1.008, 1, 1.008],
        },
        transition: { duration: 3.6, repeat: Infinity, ease: 'easeInOut' },
        isSleeping: true,
        isSettling: false,
      };
    }
    if (activityState === 'stopped') {
      return {
        animate: { y: 0, rotate: 0, scale: 1, scaleX: 1, scaleY: 1 },
        transition: SPRING_GENTLE,
        isSleeping: false,
        isSettling: false,
      };
    }
    return {
      animate: { y: [0, -2.5, 0], rotate: [0, -1, 0, 1, 0], scaleY: [1, 1.018, 1], scaleX: [1, 0.992, 1] },
      transition: { duration: 3.4, repeat: Infinity, ease: 'easeInOut' },
      isSleeping: false,
      isSettling: false,
    };
  }

  switch (activityState) {
    case 'running':
      return {
        animate: { y: [0, -3.5, 0], scaleY: [1, 0.94, 1.04, 1], rotate: [-3, 3, -3] },
        transition: { duration: 0.5, repeat: Infinity, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    case 'decelerating':
      return {
        animate: { y: [0, -2, 0], rotate: 2.5 },
        transition: { duration: 0.85, repeat: Infinity, ease: 'easeOut' },
        isSleeping: false,
        isSettling: false,
      };
    case 'walking':
      return {
        animate: { y: [0, -1.6, 0], rotate: [-1.5, 1.5, -1.5] },
        transition: { duration: 1.35, repeat: Infinity, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    case 'slowing':
      return {
        animate: { y: [0, -0.8, 0], scaleY: [1, 0.985, 1] },
        transition: { duration: 1.8, repeat: Infinity, ease: 'easeInOut' },
        isSleeping: false,
        isSettling: false,
      };
    case 'stopped':
      return {
        animate: { y: 0, rotate: 0, scale: 1 },
        transition: SPRING_GENTLE,
        isSleeping: false,
        isSettling: false,
      };
    case 'settling':
      return {
        animate: { y: 2, scaleY: 0.94, rotate: -2 },
        transition: SPRING_GENTLE,
        isSleeping: false,
        isSettling: true,
      };
    case 'sleeping':
      return {
        animate: {
          y: [1.5, 0.8, 1.5],
          scaleY: [0.96, 0.99, 0.96],
          rotate: -2,
        },
        transition: { duration: 3.2, repeat: Infinity, ease: 'easeInOut' },
        isSleeping: true,
        isSettling: false,
      };
  }
}

interface FrameStep {
  frame: string;
  durationMs: number;
}

type AnimationSequenceKey =
  | 'idle'
  | 'stageFocus'
  | 'stagePaused'
  | 'runjump'
  | 'magnetized'
  | 'skill'
  | 'cheer'
  | 'settling'
  | 'sleep';

interface PokemonAnimationPack {
  basePath: string;
  allFrames: string[];
  sequences: Record<AnimationSequenceKey, FrameStep[]>;
}

const STANDARD_FRAMES = [
  'idle-0',
  'idle-1',
  'idle-2',
  'idle-3',
  'idle-4',
  'idle-5',
  'runjump-0',
  'runjump-1',
  'runjump-2',
  'runjump-3',
  'runjump-4',
  'runjump-5',
  'skill-0',
  'skill-1',
  'skill-2',
  'skill-3',
  'skill-4',
  'skill-5',
  'sleep-0',
  'sleep-1',
  'sleep-2',
];

function createStandardPokemonAnimationPack(dexId: number): PokemonAnimationPack {
  return {
    basePath: `/assets/pokemon/${dexId}-frames`,
    allFrames: STANDARD_FRAMES,
    sequences: {
      idle: [
        { frame: 'idle-0', durationMs: 440 },
        { frame: 'idle-1', durationMs: 320 },
        { frame: 'idle-2', durationMs: 380 },
        { frame: 'idle-1', durationMs: 280 },
        { frame: 'idle-0', durationMs: 480 },
        { frame: 'idle-3', durationMs: 90 },
        { frame: 'idle-4', durationMs: 140 },
        { frame: 'idle-3', durationMs: 80 },
        { frame: 'idle-5', durationMs: 340 },
      ],
      stageFocus: [
        { frame: 'idle-0', durationMs: 1700 },
        { frame: 'idle-1', durationMs: 650 },
        { frame: 'idle-2', durationMs: 780 },
        { frame: 'idle-0', durationMs: 1350 },
        { frame: 'idle-3', durationMs: 95 },
        { frame: 'idle-4', durationMs: 150 },
        { frame: 'idle-3', durationMs: 85 },
        { frame: 'idle-5', durationMs: 720 },
        { frame: 'idle-0', durationMs: 1400 },
        { frame: 'runjump-0', durationMs: 130 },
        { frame: 'runjump-2', durationMs: 160 },
        { frame: 'runjump-3', durationMs: 220 },
        { frame: 'runjump-5', durationMs: 180 },
        { frame: 'idle-2', durationMs: 650 },
      ],
      stagePaused: [{ frame: 'idle-0', durationMs: 10000 }],
      runjump: [
        { frame: 'runjump-0', durationMs: 115 },
        { frame: 'runjump-1', durationMs: 115 },
        { frame: 'runjump-0', durationMs: 105 },
        { frame: 'runjump-2', durationMs: 150 },
        { frame: 'runjump-3', durationMs: 260 },
        { frame: 'runjump-4', durationMs: 130 },
        { frame: 'runjump-5', durationMs: 190 },
      ],
      magnetized: [
        { frame: 'runjump-0', durationMs: 170 },
        { frame: 'runjump-2', durationMs: 140 },
        { frame: 'runjump-3', durationMs: 230 },
        { frame: 'runjump-5', durationMs: 180 },
      ],
      skill: [
        { frame: 'skill-0', durationMs: 260 },
        { frame: 'skill-1', durationMs: 260 },
        { frame: 'skill-2', durationMs: 130 },
        { frame: 'skill-3', durationMs: 130 },
        { frame: 'skill-2', durationMs: 120 },
        { frame: 'skill-3', durationMs: 120 },
        { frame: 'skill-2', durationMs: 110 },
        { frame: 'skill-4', durationMs: 280 },
        { frame: 'skill-5', durationMs: 500 },
      ],
      cheer: [
        { frame: 'idle-2', durationMs: 220 },
        { frame: 'runjump-2', durationMs: 180 },
        { frame: 'runjump-3', durationMs: 240 },
        { frame: 'idle-5', durationMs: 200 },
        { frame: 'skill-4', durationMs: 220 },
        { frame: 'skill-5', durationMs: 360 },
        { frame: 'idle-2', durationMs: 260 },
      ],
      settling: [
        { frame: 'idle-3', durationMs: 450 },
        { frame: 'sleep-0', durationMs: 1200 },
      ],
      sleep: [
        { frame: 'sleep-0', durationMs: 1050 },
        { frame: 'sleep-1', durationMs: 1050 },
        { frame: 'sleep-2', durationMs: 1150 },
        { frame: 'sleep-1', durationMs: 1050 },
      ],
    },
  };
}

export const POKEMON_ANIMATION_PACKS: Record<number, PokemonAnimationPack> = {
  25: createStandardPokemonAnimationPack(25),
  26: createStandardPokemonAnimationPack(26),
  1: createStandardPokemonAnimationPack(1),
  2: createStandardPokemonAnimationPack(2),
  3: createStandardPokemonAnimationPack(3),
  4: createStandardPokemonAnimationPack(4),
  5: createStandardPokemonAnimationPack(5),
  6: createStandardPokemonAnimationPack(6),
  7: createStandardPokemonAnimationPack(7),
  8: createStandardPokemonAnimationPack(8),
  9: createStandardPokemonAnimationPack(9),
  129: createStandardPokemonAnimationPack(129),
  130: createStandardPokemonAnimationPack(130),
  133: createStandardPokemonAnimationPack(133),
  134: createStandardPokemonAnimationPack(134),
  135: createStandardPokemonAnimationPack(135),
  136: createStandardPokemonAnimationPack(136),
  147: createStandardPokemonAnimationPack(147),
  148: createStandardPokemonAnimationPack(148),
  149: createStandardPokemonAnimationPack(149),
  54: createStandardPokemonAnimationPack(54),
  175: createStandardPokemonAnimationPack(175),
  176: createStandardPokemonAnimationPack(176),
  196: createStandardPokemonAnimationPack(196),
  197: createStandardPokemonAnimationPack(197),
  468: createStandardPokemonAnimationPack(468),
  470: createStandardPokemonAnimationPack(470),
  471: createStandardPokemonAnimationPack(471),
  700: createStandardPokemonAnimationPack(700),
  // Part A: 15 promoted comingSoon Pokémon
  94: createStandardPokemonAnimationPack(94),
  143: createStandardPokemonAnimationPack(143),
  150: createStandardPokemonAnimationPack(150),
  151: createStandardPokemonAnimationPack(151),
  248: createStandardPokemonAnimationPack(248),
  251: createStandardPokemonAnimationPack(251),
  373: createStandardPokemonAnimationPack(373),
  376: createStandardPokemonAnimationPack(376),
  385: createStandardPokemonAnimationPack(385),
  445: createStandardPokemonAnimationPack(445),
  448: createStandardPokemonAnimationPack(448),
  490: createStandardPokemonAnimationPack(490),
  492: createStandardPokemonAnimationPack(492),
  494: createStandardPokemonAnimationPack(494),
  648: createStandardPokemonAnimationPack(648),
  // Part B: 22 new popular Pokémon
  38: createStandardPokemonAnimationPack(38),
  39: createStandardPokemonAnimationPack(39),
  52: createStandardPokemonAnimationPack(52),
  59: createStandardPokemonAnimationPack(59),
  79: createStandardPokemonAnimationPack(79),
  131: createStandardPokemonAnimationPack(131),
  132: createStandardPokemonAnimationPack(132),
  144: createStandardPokemonAnimationPack(144),
  145: createStandardPokemonAnimationPack(145),
  146: createStandardPokemonAnimationPack(146),
  212: createStandardPokemonAnimationPack(212),
  249: createStandardPokemonAnimationPack(249),
  257: createStandardPokemonAnimationPack(257),
  258: createStandardPokemonAnimationPack(258),
  282: createStandardPokemonAnimationPack(282),
  330: createStandardPokemonAnimationPack(330),
  359: createStandardPokemonAnimationPack(359),
  384: createStandardPokemonAnimationPack(384),
  393: createStandardPokemonAnimationPack(393),
  571: createStandardPokemonAnimationPack(571),
  609: createStandardPokemonAnimationPack(609),
  635: createStandardPokemonAnimationPack(635),
  // Wave 4: 35 pre-evolution / post-evolution forms
  37: createStandardPokemonAnimationPack(37),
  40: createStandardPokemonAnimationPack(40),
  53: createStandardPokemonAnimationPack(53),
  55: createStandardPokemonAnimationPack(55),
  58: createStandardPokemonAnimationPack(58),
  80: createStandardPokemonAnimationPack(80),
  92: createStandardPokemonAnimationPack(92),
  93: createStandardPokemonAnimationPack(93),
  123: createStandardPokemonAnimationPack(123),
  174: createStandardPokemonAnimationPack(174),
  246: createStandardPokemonAnimationPack(246),
  247: createStandardPokemonAnimationPack(247),
  255: createStandardPokemonAnimationPack(255),
  256: createStandardPokemonAnimationPack(256),
  259: createStandardPokemonAnimationPack(259),
  260: createStandardPokemonAnimationPack(260),
  280: createStandardPokemonAnimationPack(280),
  281: createStandardPokemonAnimationPack(281),
  328: createStandardPokemonAnimationPack(328),
  329: createStandardPokemonAnimationPack(329),
  371: createStandardPokemonAnimationPack(371),
  372: createStandardPokemonAnimationPack(372),
  374: createStandardPokemonAnimationPack(374),
  375: createStandardPokemonAnimationPack(375),
  394: createStandardPokemonAnimationPack(394),
  395: createStandardPokemonAnimationPack(395),
  443: createStandardPokemonAnimationPack(443),
  444: createStandardPokemonAnimationPack(444),
  446: createStandardPokemonAnimationPack(446),
  447: createStandardPokemonAnimationPack(447),
  570: createStandardPokemonAnimationPack(570),
  607: createStandardPokemonAnimationPack(607),
  608: createStandardPokemonAnimationPack(608),
  633: createStandardPokemonAnimationPack(633),
  634: createStandardPokemonAnimationPack(634),
};

function selectSequenceKey(
  activityState: CompanionActivityState,
  isMagnetized: boolean,
  isChomping: boolean,
  isStage: boolean,
  actionOverride?: CompanionActionPreset | null
): AnimationSequenceKey {
  if (actionOverride) return actionOverride;
  if (isChomping) return 'skill';
  if (isMagnetized) return 'magnetized';
  if (isStage) {
    if (activityState === 'sleeping') return 'sleep';
    if (activityState === 'stopped') return 'stagePaused';
    return 'stageFocus';
  }
  switch (activityState) {
    case 'running':
      return 'runjump';
    case 'decelerating':
      return 'magnetized';
    case 'settling':
      return 'settling';
    case 'sleeping':
      return 'sleep';
    default:
      return 'idle';
  }
}

function useFrameSequence(
  pack: PokemonAnimationPack | undefined,
  sequenceKey: AnimationSequenceKey
): string | null {
  const steps = pack ? pack.sequences[sequenceKey] : null;
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    setStepIdx(0);
  }, [sequenceKey, pack]);

  useEffect(() => {
    if (!steps || steps.length <= 1) return;
    const current = steps[stepIdx % steps.length];
    const timer = setTimeout(() => {
      setStepIdx((prev) => (prev + 1) % steps.length);
    }, current.durationMs);
    return () => clearTimeout(timer);
  }, [steps, stepIdx]);

  if (!steps || steps.length === 0) return null;
  return steps[stepIdx % steps.length].frame;
}

interface OfficialPokemonConfig {
  dexId: number;
  name: string;
  accentColor: string;
  animationPack?: PokemonAnimationPack;
}

export const OfficialPokemonPet: React.FC<PokemonPetProps & OfficialPokemonConfig> = ({
  dexId,
  name,
  accentColor,
  animationPack,
  size = 42,
  activityState = 'walking',
  isMagnetized = false,
  isChomping = false,
  isStage = false,
  actionOverride = null,
}) => {
  const m = getPokemonMotion(activityState, isMagnetized, isChomping, isStage, actionOverride);
  const sequenceKey = selectSequenceKey(
    activityState,
    isMagnetized,
    isChomping,
    isStage,
    actionOverride
  );
  const activeFrame = useFrameSequence(animationPack, sequenceKey);
  const isEyesClosed = m.isSleeping || m.isSettling;
  const isSkillBurst =
    actionOverride === 'skill' || actionOverride === 'cheer' || (!isStage && isChomping);
  const paddingClass = isStage ? 'p-3' : 'p-[2px]';

  // 多帧矢量动画模式：浮窗保持紧凑平稳；大舞台模式下支持轻柔呼吸与专注互动动作
  const containerAnimate = useMemo<TargetAndTransition>(() => {
    if (!animationPack) return m.animate;
    if (isStage) return m.animate;
    if (isMagnetized) return { y: -1.5, scale: 1.06, rotate: 0 };
    return { y: 0, rotate: 0, scale: 1 };
  }, [animationPack, m.animate, isStage, isMagnetized]);

  const containerTransition = useMemo<Transition>(() => {
    if (!animationPack) return m.transition;
    if (isStage) return m.transition;
    if (isMagnetized) return SPRING_SNAPPY;
    return SPRING_GENTLE;
  }, [animationPack, m.transition, isStage, isMagnetized]);

  return (
    <div
      className={`relative flex items-center justify-center select-none pointer-events-none overflow-visible ${paddingClass}`}
      style={{ width: size, height: size }}
    >
      {/* 磁吸/投喂/放技能时的轻量能量光环 */}
      <AnimatePresence>
        {(isMagnetized || isSkillBurst) && (
          <motion.div
            initial={{ scale: 0.75, opacity: 0.75 }}
            animate={{ scale: isSkillBurst ? 1.55 : 1.35, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: isSkillBurst ? 0.55 : 0.75, repeat: Infinity, ease: 'easeOut' }}
            className="absolute inset-0.5 rounded-full pointer-events-none"
            style={{ border: `1.5px solid ${accentColor}` }}
          />
        )}
      </AnimatePresence>

      {/* 官方 2D 梦境世界图鉴矢量图 */}
      <motion.div
        animate={containerAnimate}
        transition={containerTransition}
        className="w-full h-full flex items-center justify-center"
        style={{
          transformOrigin: '50% 85%',
          opacity: m.isSleeping ? 0.92 : m.isSettling ? 0.96 : 1,
        }}
      >
        {animationPack ? (
          <div className="relative w-full h-full">
            {animationPack.allFrames.map((frame, index) => {
              const isActive = frame === activeFrame;
              return (
                <img
                  key={frame}
                  src={`${animationPack.basePath}/${frame}.svg`}
                  alt={index === 0 ? name : ''}
                  aria-hidden={index === 0 ? undefined : true}
                  draggable={false}
                  className={`${
                    index === 0 ? 'w-full h-full' : 'absolute inset-0 w-full h-full'
                  } object-contain pointer-events-none select-none`}
                  style={{ opacity: isActive ? 1 : 0 }}
                />
              );
            })}
          </div>
        ) : (
          <div className="relative w-full h-full">
            <img
              src={`/assets/pokemon/${dexId}.svg`}
              alt={name}
              draggable={false}
              className="w-full h-full object-contain pointer-events-none select-none transition-opacity duration-300"
              style={{ opacity: isEyesClosed ? 0 : 1 }}
            />
            <img
              src={`/assets/pokemon/${dexId}-sleep.svg`}
              alt=""
              aria-hidden="true"
              draggable={false}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none transition-opacity duration-300"
              style={{ opacity: isEyesClosed ? 1 : 0 }}
            />
          </div>
        )}
      </motion.div>

      {/* 熟睡漂浮 Zzz */}
      {m.isSleeping && (
        <div
          className="absolute pointer-events-none font-mono font-bold select-none"
          style={{
            top: isStage ? '8%' : '-2px',
            right: isStage ? '12%' : '0px',
            color: accentColor,
          }}
        >
          <motion.span
            className="inline-block"
            style={{ fontSize: isStage ? '18px' : '8px' }}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: [0, 0.95, 0], y: [2, -6, -12], x: [0, 2, 4] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut' }}
          >
            z
          </motion.span>
          <motion.span
            className="inline-block ml-0.5"
            style={{ fontSize: isStage ? '14px' : '6px' }}
            initial={{ opacity: 0, y: 2 }}
            animate={{ opacity: [0, 0.85, 0], y: [2, -5, -10], x: [0, 2, 3] }}
            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeOut', delay: 0.85 }}
          >
            z
          </motion.span>
        </div>
      )}
    </div>
  );
};

export const OfficialPokemonIcon: React.FC<PokemonIconProps & { dexId: number; name: string }> = ({
  dexId,
  name,
  size = 36,
  className = '',
}) => (
  <img
    src={`/assets/pokemon/${dexId}.svg`}
    alt={name}
    width={size}
    height={size}
    draggable={false}
    className={`object-contain pointer-events-none select-none ${className}`}
  />
);

export const PikachuPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={25}
    name="皮卡丘"
    accentColor="#EAB308"
    animationPack={POKEMON_ANIMATION_PACKS[25]}
  />
);
export const PikachuIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={25} name="皮卡丘" />
);

export const BulbasaurPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={1}
    name="妙蛙种子"
    accentColor="#10B981"
    animationPack={POKEMON_ANIMATION_PACKS[1]}
  />
);
export const BulbasaurIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={1} name="妙蛙种子" />
);

export const CharmanderPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={4}
    name="小火龙"
    accentColor="#F97316"
    animationPack={POKEMON_ANIMATION_PACKS[4]}
  />
);
export const CharmanderIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={4} name="小火龙" />
);

export const SquirtlePet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={7}
    name="杰尼龟"
    accentColor="#38BDF8"
    animationPack={POKEMON_ANIMATION_PACKS[7]}
  />
);
export const SquirtleIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={7} name="杰尼龟" />
);

export const EeveePet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={133}
    name="伊布"
    accentColor="#C2855A"
    animationPack={POKEMON_ANIMATION_PACKS[133]}
  />
);
export const EeveeIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={133} name="伊布" />
);

export const PsyduckPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={54}
    name="可达鸭"
    accentColor="#F59E0B"
    animationPack={POKEMON_ANIMATION_PACKS[54]}
  />
);
export const PsyduckIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={54} name="可达鸭" />
);

export const TogepiPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet
    {...props}
    dexId={175}
    name="波克比"
    accentColor="#F43F5E"
    animationPack={POKEMON_ANIMATION_PACKS[175]}
  />
);
export const TogepiIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={175} name="波克比" />
);

export const VaporeonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={134} name="水伊布" accentColor="#38BDF8" animationPack={POKEMON_ANIMATION_PACKS[134]} />
);
export const VaporeonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={134} name="水伊布" />
);

export const JolteonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={135} name="雷伊布" accentColor="#FACC15" animationPack={POKEMON_ANIMATION_PACKS[135]} />
);
export const JolteonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={135} name="雷伊布" />
);

export const FlareonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={136} name="火伊布" accentColor="#F97316" animationPack={POKEMON_ANIMATION_PACKS[136]} />
);
export const FlareonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={136} name="火伊布" />
);

export const EspeonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={196} name="太阳伊布" accentColor="#C084FC" animationPack={POKEMON_ANIMATION_PACKS[196]} />
);
export const EspeonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={196} name="太阳伊布" />
);

export const UmbreonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={197} name="月亮伊布" accentColor="#64748B" animationPack={POKEMON_ANIMATION_PACKS[197]} />
);
export const UmbreonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={197} name="月亮伊布" />
);

export const LeafeonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={470} name="叶伊布" accentColor="#22C55E" animationPack={POKEMON_ANIMATION_PACKS[470]} />
);
export const LeafeonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={470} name="叶伊布" />
);

export const GlaceonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={471} name="冰伊布" accentColor="#22D3EE" animationPack={POKEMON_ANIMATION_PACKS[471]} />
);
export const GlaceonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={471} name="冰伊布" />
);

export const SylveonPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={700} name="仙子伊布" accentColor="#F472B6" animationPack={POKEMON_ANIMATION_PACKS[700]} />
);
export const SylveonIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={700} name="仙子伊布" />
);

export const GyaradosPet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={129} name="鲤鱼王" accentColor="#EF4444" animationPack={POKEMON_ANIMATION_PACKS[129]} />
);
export const GyaradosIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={129} name="鲤鱼王" />
);

export const DragonitePet: React.FC<PokemonPetProps> = (props) => (
  <OfficialPokemonPet {...props} dexId={147} name="迷你龙" accentColor="#60A5FA" animationPack={POKEMON_ANIMATION_PACKS[147]} />
);
export const DragoniteIcon: React.FC<PokemonIconProps> = (props) => (
  <OfficialPokemonIcon {...props} dexId={147} name="迷你龙" />
);

function createPokemonCompanionComponents(
  dexId: number,
  name: string,
  accentColor: string
): { Pet: React.FC<PokemonPetProps>; Icon: React.FC<PokemonIconProps> } {
  const Pet: React.FC<PokemonPetProps> = (props) => (
    <OfficialPokemonPet
      {...props}
      dexId={dexId}
      name={name}
      accentColor={accentColor}
      animationPack={POKEMON_ANIMATION_PACKS[dexId]}
    />
  );
  const Icon: React.FC<PokemonIconProps> = (props) => (
    <OfficialPokemonIcon {...props} dexId={dexId} name={name} />
  );
  return { Pet, Icon };
}

// Part A: 15 promoted comingSoon Pokémon (multi-stage lines start at Stage 0)
export const { Pet: GengarPet, Icon: GengarIcon } = createPokemonCompanionComponents(92, '鬼斯', '#A855F7');
export const { Pet: SnorlaxPet, Icon: SnorlaxIcon } = createPokemonCompanionComponents(446, '小卡比兽', '#14B8A6');
export const { Pet: LucarioPet, Icon: LucarioIcon } = createPokemonCompanionComponents(447, '利欧路', '#60A5FA');
export const { Pet: TyranitarPet, Icon: TyranitarIcon } = createPokemonCompanionComponents(246, '幼基拉斯', '#84CC16');
export const { Pet: SalamencePet, Icon: SalamenceIcon } = createPokemonCompanionComponents(371, '宝贝龙', '#3B82F6');
export const { Pet: MetagrossPet, Icon: MetagrossIcon } = createPokemonCompanionComponents(374, '铁哑铃', '#60A5FA');
export const { Pet: GarchompPet, Icon: GarchompIcon } = createPokemonCompanionComponents(443, '圆陆鲨', '#6366F1');
export const { Pet: CelebiPet, Icon: CelebiIcon } = createPokemonCompanionComponents(251, '时拉比', '#4ADE80');
export const { Pet: JirachiPet, Icon: JirachiIcon } = createPokemonCompanionComponents(385, '基拉祈', '#FACC15');
export const { Pet: ManaphyPet, Icon: ManaphyIcon } = createPokemonCompanionComponents(490, '玛纳霏', '#38BDF8');
export const { Pet: ShayminPet, Icon: ShayminIcon } = createPokemonCompanionComponents(492, '谢米', '#22C55E');
export const { Pet: VictiniPet, Icon: VictiniIcon } = createPokemonCompanionComponents(494, '比克提尼', '#FB923C');
export const { Pet: MeloettaPet, Icon: MeloettaIcon } = createPokemonCompanionComponents(648, '美洛耶塔', '#34D399');
export const { Pet: MewtwoPet, Icon: MewtwoIcon } = createPokemonCompanionComponents(150, '超梦', '#A855F7');
export const { Pet: MewPet, Icon: MewIcon } = createPokemonCompanionComponents(151, '梦幻', '#F472B6');

// Part B: 22 new popular Pokémon (multi-stage lines start at Stage 0)
export const { Pet: NinetalesPet, Icon: NinetalesIcon } = createPokemonCompanionComponents(37, '六尾', '#EA580C');
export const { Pet: JigglypuffPet, Icon: JigglypuffIcon } = createPokemonCompanionComponents(174, '宝宝丁', '#F9A8D4');
export const { Pet: MeowthPet, Icon: MeowthIcon } = createPokemonCompanionComponents(52, '喵喵', '#EAB308');
export const { Pet: ArcaninePet, Icon: ArcanineIcon } = createPokemonCompanionComponents(58, '卡蒂狗', '#F97316');
export const { Pet: SlowpokePet, Icon: SlowpokeIcon } = createPokemonCompanionComponents(79, '呆呆兽', '#FB7185');
export const { Pet: LaprasPet, Icon: LaprasIcon } = createPokemonCompanionComponents(131, '拉普拉斯', '#38BDF8');
export const { Pet: DittoPet, Icon: DittoIcon } = createPokemonCompanionComponents(132, '百变怪', '#C084FC');
export const { Pet: ScizorPet, Icon: ScizorIcon } = createPokemonCompanionComponents(123, '飞天螳螂', '#22C55E');
export const { Pet: BlazikenPet, Icon: BlazikenIcon } = createPokemonCompanionComponents(255, '火稚鸡', '#F97316');
export const { Pet: MudkipPet, Icon: MudkipIcon } = createPokemonCompanionComponents(258, '水跃鱼', '#0EA5E9');
export const { Pet: GardevoirPet, Icon: GardevoirIcon } = createPokemonCompanionComponents(280, '拉鲁拉丝', '#4ADE80');
export const { Pet: FlygonPet, Icon: FlygonIcon } = createPokemonCompanionComponents(328, '大颚蚁', '#F59E0B');
export const { Pet: AbsolPet, Icon: AbsolIcon } = createPokemonCompanionComponents(359, '阿勃梭鲁', '#64748B');
export const { Pet: PiplupPet, Icon: PiplupIcon } = createPokemonCompanionComponents(393, '波加曼', '#38BDF8');
export const { Pet: ZoroarkPet, Icon: ZoroarkIcon } = createPokemonCompanionComponents(570, '索罗亚', '#DC2626');
export const { Pet: ChandelurePet, Icon: ChandelureIcon } = createPokemonCompanionComponents(607, '烛光灵', '#A855F7');
export const { Pet: HydreigonPet, Icon: HydreigonIcon } = createPokemonCompanionComponents(633, '单首龙', '#4F46E5');
export const { Pet: ArticunoPet, Icon: ArticunoIcon } = createPokemonCompanionComponents(144, '急冻鸟', '#38BDF8');
export const { Pet: ZapdosPet, Icon: ZapdosIcon } = createPokemonCompanionComponents(145, '闪电鸟', '#FACC15');
export const { Pet: MoltresPet, Icon: MoltresIcon } = createPokemonCompanionComponents(146, '火焰鸟', '#F97316');
export const { Pet: LugiaPet, Icon: LugiaIcon } = createPokemonCompanionComponents(249, '洛奇亚', '#60A5FA');
export const { Pet: RayquazaPet, Icon: RayquazaIcon } = createPokemonCompanionComponents(384, '烈空坐', '#10B981');
