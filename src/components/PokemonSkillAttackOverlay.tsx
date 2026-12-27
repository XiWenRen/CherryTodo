import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Zap, Sparkles } from 'lucide-react';
import { PikachuThunderboltCanvas, RectBox } from './PikachuThunderboltCanvas';
import { BulbasaurRazorLeafCanvas } from './BulbasaurRazorLeafCanvas';
import { CharmanderFireBlastCanvas } from './CharmanderFireBlastCanvas';
import { SquirtleHydroPumpCanvas } from './SquirtleHydroPumpCanvas';
import { EeveeSwiftCanvas } from './EeveeSwiftCanvas';
import { PsyduckPsychicCanvas } from './PsyduckPsychicCanvas';
import { TogepiMetronomeCanvas } from './TogepiMetronomeCanvas';
import { TIERED_SKILL_CANVAS_MAP } from './skills/TieredSkillCanvases';
import { EXPANDED_SKILL_CANVAS_MAP } from './skills/ExpandedSkillCanvases';

export interface MetronomeRolledSkill {
  dexId: number;
  petName: string;
  skillName: string;
  skillKey?: string;
  accentColor: string;
}

export const METRONOME_CANDIDATES: MetronomeRolledSkill[] = [
  { dexId: 25, petName: '皮卡丘', skillName: '十万伏特', skillKey: 'electric_high', accentColor: '#EAB308' },
  { dexId: 1, petName: '妙蛙种子', skillName: '飞叶快刀', skillKey: 'grass_mid', accentColor: '#10B981' },
  { dexId: 4, petName: '小火龙', skillName: '大字爆炎', skillKey: 'fire_high', accentColor: '#F97316' },
  { dexId: 7, petName: '杰尼龟', skillName: '水炮', skillKey: 'water_high', accentColor: '#38BDF8' },
  { dexId: 133, petName: '伊布', skillName: '高速星星', skillKey: 'normal_high', accentColor: '#C2855A' },
  { dexId: 54, petName: '可达鸭', skillName: '精神强念', skillKey: 'psychic_high', accentColor: '#A855F7' },
  { dexId: 149, petName: '快龙', skillName: '流星群', skillKey: 'dragon_high', accentColor: '#FB923C' },
  { dexId: 130, petName: '暴鲤龙', skillName: '破坏光线', skillKey: 'hyper_beam', accentColor: '#0284C7' },
  { dexId: 700, petName: '仙子伊布', skillName: '月亮之力', skillKey: 'fairy_high', accentColor: '#F472B6' },
  { dexId: 471, petName: '冰伊布', skillName: '冰冻光束', skillKey: 'ice_high', accentColor: '#22D3EE' },
  { dexId: 150, petName: '超梦', skillName: '精神击破', skillKey: 'psychic_psystrike', accentColor: '#A855F7' },
  { dexId: 151, petName: '梦幻', skillName: '起源超新星', skillKey: 'psychic_genesis', accentColor: '#F472B6' },
  { dexId: 384, petName: '烈空坐', skillName: '画龙点睛', skillKey: 'dragon_ascent', accentColor: '#10B981' },
  { dexId: 249, petName: '洛奇亚', skillName: '气旋攻击', skillKey: 'flying_aeroblast', accentColor: '#60A5FA' },
  { dexId: 94, petName: '耿鬼', skillName: '暗影球', skillKey: 'ghost_shadowball', accentColor: '#8B5CF6' },
  { dexId: 448, petName: '路卡利欧', skillName: '波导弹', skillKey: 'fighting_aurasphere', accentColor: '#3B82F6' },
  { dexId: 248, petName: '班基拉斯', skillName: '尖石攻击', skillKey: 'rock_stoneedge', accentColor: '#65A30D' },
  { dexId: 445, petName: '烈咬陆鲨', skillName: '地震', skillKey: 'ground_earthquake', accentColor: '#F59E0B' },
  { dexId: 376, petName: '巨金怪', skillName: '彗星拳', skillKey: 'steel_meteormash', accentColor: '#60A5FA' },
  { dexId: 494, petName: '比克提尼', skillName: 'V热焰', skillKey: 'fire_vcreate', accentColor: '#FB923C' },
  { dexId: 385, petName: '基拉祈', skillName: '破灭之愿', skillKey: 'steel_doomdesire', accentColor: '#FACC15' },
  { dexId: 648, petName: '美洛耶塔', skillName: '古老之歌', skillKey: 'sound_relicsong', accentColor: '#34D399' },
  { dexId: 144, petName: '急冻鸟', skillName: '暴风雪', skillKey: 'ice_blizzard', accentColor: '#38BDF8' },
  { dexId: 145, petName: '闪电鸟', skillName: '打雷', skillKey: 'electric_thunder', accentColor: '#FACC15' },
  { dexId: 52, petName: '喵喵', skillName: '聚宝功', skillKey: 'normal_payday', accentColor: '#EAB308' },
  { dexId: 143, petName: '卡比兽', skillName: '终极冲击', skillKey: 'normal_gigaimpact', accentColor: '#0D9488' },
];

export interface SkillAttackPayload {
  id: number;
  dexId: number;
  petName: string;
  skillName: string;
  skillKey?: string;
  accentColor: string;
  origin: { x: number; y: number };
  target: RectBox;
  cardRects?: RectBox[];
  metronomeTarget?: MetronomeRolledSkill;
}

interface SkillCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

const SKILL_CANVAS_MAP: Record<number, React.ComponentType<SkillCanvasProps>> = {
  25: PikachuThunderboltCanvas,
  26: PikachuThunderboltCanvas,
  1: BulbasaurRazorLeafCanvas,
  2: BulbasaurRazorLeafCanvas,
  3: TIERED_SKILL_CANVAS_MAP.grass_high,
  4: CharmanderFireBlastCanvas,
  5: TIERED_SKILL_CANVAS_MAP.fire_mid,
  6: CharmanderFireBlastCanvas,
  7: SquirtleHydroPumpCanvas,
  8: TIERED_SKILL_CANVAS_MAP.water_mid,
  9: SquirtleHydroPumpCanvas,
  129: EXPANDED_SKILL_CANVAS_MAP.water_splash,
  130: EXPANDED_SKILL_CANVAS_MAP.hyper_beam,
  133: EeveeSwiftCanvas,
  134: SquirtleHydroPumpCanvas,
  135: PikachuThunderboltCanvas,
  136: CharmanderFireBlastCanvas,
  147: EXPANDED_SKILL_CANVAS_MAP.dragon_low,
  148: EXPANDED_SKILL_CANVAS_MAP.dragon_mid,
  149: EXPANDED_SKILL_CANVAS_MAP.dragon_high,
  54: PsyduckPsychicCanvas,
  175: TogepiMetronomeCanvas,
  176: EXPANDED_SKILL_CANVAS_MAP.fairy_high,
  196: PsyduckPsychicCanvas,
  197: EXPANDED_SKILL_CANVAS_MAP.dark_high,
  468: EXPANDED_SKILL_CANVAS_MAP.flying_high,
  470: BulbasaurRazorLeafCanvas,
  471: EXPANDED_SKILL_CANVAS_MAP.ice_high,
  700: EXPANDED_SKILL_CANVAS_MAP.fairy_high,
  // Part A: 15 promoted comingSoon Pokémon
  94: EXPANDED_SKILL_CANVAS_MAP.ghost_shadowball,
  143: EXPANDED_SKILL_CANVAS_MAP.normal_gigaimpact,
  150: EXPANDED_SKILL_CANVAS_MAP.psychic_psystrike,
  151: EXPANDED_SKILL_CANVAS_MAP.psychic_genesis,
  248: EXPANDED_SKILL_CANVAS_MAP.rock_stoneedge,
  251: EXPANDED_SKILL_CANVAS_MAP.grass_seedflare,
  373: EXPANDED_SKILL_CANVAS_MAP.dragon_high,
  376: EXPANDED_SKILL_CANVAS_MAP.steel_meteormash,
  385: EXPANDED_SKILL_CANVAS_MAP.steel_doomdesire,
  445: EXPANDED_SKILL_CANVAS_MAP.ground_earthquake,
  448: EXPANDED_SKILL_CANVAS_MAP.fighting_aurasphere,
  490: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  492: EXPANDED_SKILL_CANVAS_MAP.grass_seedflare,
  494: EXPANDED_SKILL_CANVAS_MAP.fire_vcreate,
  648: EXPANDED_SKILL_CANVAS_MAP.sound_relicsong,
  // Part B: 22 new popular Pokémon
  38: EXPANDED_SKILL_CANVAS_MAP.fire_willowisp,
  39: EXPANDED_SKILL_CANVAS_MAP.sound_relicsong,
  52: EXPANDED_SKILL_CANVAS_MAP.normal_payday,
  59: EXPANDED_SKILL_CANVAS_MAP.fire_flareblitz,
  79: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  131: EXPANDED_SKILL_CANVAS_MAP.ice_blizzard,
  132: EXPANDED_SKILL_CANVAS_MAP.normal_transform,
  144: EXPANDED_SKILL_CANVAS_MAP.ice_blizzard,
  145: EXPANDED_SKILL_CANVAS_MAP.electric_thunder,
  146: EXPANDED_SKILL_CANVAS_MAP.fire_flareblitz,
  212: EXPANDED_SKILL_CANVAS_MAP.steel_meteormash,
  249: EXPANDED_SKILL_CANVAS_MAP.flying_aeroblast,
  257: EXPANDED_SKILL_CANVAS_MAP.fire_flareblitz,
  258: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  282: EXPANDED_SKILL_CANVAS_MAP.psychic_psystrike,
  330: EXPANDED_SKILL_CANVAS_MAP.ground_earthquake,
  359: EXPANDED_SKILL_CANVAS_MAP.dark_nightslash,
  384: EXPANDED_SKILL_CANVAS_MAP.dragon_ascent,
  393: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  571: EXPANDED_SKILL_CANVAS_MAP.dark_nightslash,
  609: EXPANDED_SKILL_CANVAS_MAP.ghost_shadowball,
  635: EXPANDED_SKILL_CANVAS_MAP.dragon_high,
  // Wave 4: 35 pre-evolution / post-evolution forms
  37: TIERED_SKILL_CANVAS_MAP.fire_low,
  40: EXPANDED_SKILL_CANVAS_MAP.sound_relicsong,
  53: EXPANDED_SKILL_CANVAS_MAP.normal_gigaimpact,
  55: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  58: TIERED_SKILL_CANVAS_MAP.fire_low,
  80: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  92: TIERED_SKILL_CANVAS_MAP.psychic_low,
  93: EXPANDED_SKILL_CANVAS_MAP.dark_high,
  123: EXPANDED_SKILL_CANVAS_MAP.flying_high,
  174: TIERED_SKILL_CANVAS_MAP.normal_low,
  246: TIERED_SKILL_CANVAS_MAP.normal_low,
  247: EXPANDED_SKILL_CANVAS_MAP.ground_earthquake,
  255: TIERED_SKILL_CANVAS_MAP.fire_low,
  256: TIERED_SKILL_CANVAS_MAP.fire_mid,
  259: TIERED_SKILL_CANVAS_MAP.water_mid,
  260: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  280: TIERED_SKILL_CANVAS_MAP.psychic_low,
  281: EXPANDED_SKILL_CANVAS_MAP.fairy_high,
  328: TIERED_SKILL_CANVAS_MAP.normal_low,
  329: EXPANDED_SKILL_CANVAS_MAP.dragon_mid,
  371: EXPANDED_SKILL_CANVAS_MAP.dragon_low,
  372: EXPANDED_SKILL_CANVAS_MAP.dragon_mid,
  374: TIERED_SKILL_CANVAS_MAP.normal_low,
  375: TIERED_SKILL_CANVAS_MAP.psychic_low,
  394: TIERED_SKILL_CANVAS_MAP.water_mid,
  395: EXPANDED_SKILL_CANVAS_MAP.water_surf,
  443: EXPANDED_SKILL_CANVAS_MAP.dragon_low,
  444: EXPANDED_SKILL_CANVAS_MAP.dragon_mid,
  446: TIERED_SKILL_CANVAS_MAP.normal_low,
  447: TIERED_SKILL_CANVAS_MAP.normal_low,
  570: EXPANDED_SKILL_CANVAS_MAP.dark_high,
  607: TIERED_SKILL_CANVAS_MAP.fire_low,
  608: EXPANDED_SKILL_CANVAS_MAP.fire_willowisp,
  633: EXPANDED_SKILL_CANVAS_MAP.dragon_low,
  634: EXPANDED_SKILL_CANVAS_MAP.dark_high,
};

const SKILL_KEY_CANVAS_MAP: Record<string, React.ComponentType<SkillCanvasProps>> = {
  ...TIERED_SKILL_CANVAS_MAP,
  ...EXPANDED_SKILL_CANVAS_MAP,
  electric_high: PikachuThunderboltCanvas,
  grass_mid: BulbasaurRazorLeafCanvas,
  fire_high: CharmanderFireBlastCanvas,
  water_high: SquirtleHydroPumpCanvas,
  normal_high: EeveeSwiftCanvas,
  psychic_high: PsyduckPsychicCanvas,
  metronome: TogepiMetronomeCanvas,
};

export const PokemonSkillAttackOverlay: React.FC<{ attack: SkillAttackPayload | null }> = ({ attack }) => {
  const [metronomeTriggeredId, setMetronomeTriggeredId] = useState<number | null>(null);

  useEffect(() => {
    if (!attack || attack.dexId !== 175 || !attack.metronomeTarget) {
      setMetronomeTriggeredId(null);
      return;
    }
    setMetronomeTriggeredId(null);
    const timer = setTimeout(() => {
      setMetronomeTriggeredId(attack.id);
    }, 340);
    return () => clearTimeout(timer);
  }, [attack?.id, attack?.dexId, attack?.metronomeTarget]);

  return (
    <AnimatePresence>
      {attack && (
        <motion.div
          key={attack.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0, transition: { duration: 0.25 } }}
          className="fixed inset-0 z-[160] pointer-events-none overflow-hidden select-none"
        >
          {(() => {
            const { origin, target, dexId, accentColor, petName, skillName, skillKey, metronomeTarget } = attack;
            const isMetronomeRandom = dexId === 175 && !!metronomeTarget;
            const isMetronomeRevealed = isMetronomeRandom && metronomeTriggeredId === attack.id;
            const activeAccentColor =
              isMetronomeRevealed && metronomeTarget ? metronomeTarget.accentColor : accentColor;

            const tx = target.x + target.width / 2;
            const ty = target.y + Math.min(target.height * 0.45, 220);

            const calloutLeft = Math.max(16, Math.min(window.innerWidth - 210, origin.x - 165));
            const calloutTop = Math.max(16, origin.y - 54);
            const SkillCanvas = (skillKey ? SKILL_KEY_CANVAS_MAP[skillKey] : undefined) || SKILL_CANVAS_MAP[dexId];
            const RolledCanvas =
              isMetronomeRevealed && metronomeTarget
                ? (metronomeTarget.skillKey ? SKILL_KEY_CANVAS_MAP[metronomeTarget.skillKey] : undefined) ||
                  SKILL_CANVAS_MAP[metronomeTarget.dexId]
                : null;
            const isElectricIcon =
              dexId === 25 ||
              dexId === 26 ||
              Boolean(skillKey?.startsWith('electric_')) ||
              (isMetronomeRevealed &&
                (metronomeTarget?.dexId === 25 ||
                  metronomeTarget?.dexId === 26 ||
                  Boolean(metronomeTarget?.skillKey?.startsWith('electric_'))));

            return (
              <>
                {/* 1. 技能释放呼出胶囊（波克比摇手指会动态揭示随机抽中的绝招） */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.72, y: 8 }}
                  animate={{ opacity: [0, 1, 1, 0], scale: [0.72, 1.04, 1, 0.96], y: [8, 0, -4, -10] }}
                  transition={{ duration: isMetronomeRandom ? 1.7 : 1.25, times: [0, 0.14, 0.82, 1] }}
                  className="ios-glass fixed px-3 py-1 rounded-full border-[0.5px] flex items-center gap-1.5 shadow-[var(--shadow-sheet)] transition-colors duration-200"
                  style={{
                    left: calloutLeft,
                    top: calloutTop,
                    borderColor: `${activeAccentColor}77`,
                    color: 'var(--text-main)',
                  }}
                >
                  {isElectricIcon ? (
                    <Zap className="w-3.5 h-3.5 shrink-0" style={{ color: activeAccentColor }} strokeWidth={1.85} />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: activeAccentColor }} strokeWidth={1.85} />
                  )}
                  <span className="text-[11px] font-semibold tracking-tight whitespace-nowrap">
                    {isMetronomeRevealed && metronomeTarget
                      ? `${petName} · ${skillName} → ${metronomeTarget.skillName}`
                      : `${petName} · ${skillName}`}
                  </span>
                </motion.div>

                {/* 2. 任务清单受击边框微光 */}
                <motion.div
                  initial={{ opacity: 0, scale: 0.985 }}
                  animate={{ opacity: [0, 0, 0.9, 0], scale: [0.985, 0.985, 1.005, 1] }}
                  transition={{
                    duration: isMetronomeRandom ? 1.55 : 1.15,
                    times: isMetronomeRandom ? [0, 0.44, 0.66, 1] : [0, 0.34, 0.56, 1],
                  }}
                  className="fixed rounded-2xl pointer-events-none"
                  style={{
                    left: target.x,
                    top: target.y,
                    width: target.width,
                    height: target.height,
                    border: `2px solid ${activeAccentColor}`,
                    boxShadow: `0 0 36px ${activeAccentColor}45, inset 0 0 28px ${activeAccentColor}20`,
                  }}
                />

                {/* 3. 全屏溢出攻击图层 */}
                {isMetronomeRandom ? (
                  <>
                    <TogepiMetronomeCanvas
                      origin={origin}
                      target={target}
                      cardRects={attack.cardRects || []}
                      durationMs={560}
                      introOnly
                    />
                    {RolledCanvas && (
                      <RolledCanvas
                        origin={origin}
                        target={target}
                        cardRects={attack.cardRects || []}
                        durationMs={1520}
                      />
                    )}
                  </>
                ) : SkillCanvas ? (
                  <SkillCanvas
                    origin={origin}
                    target={target}
                    cardRects={attack.cardRects || []}
                  />
                ) : (
                  <svg className="fixed inset-0 w-full h-full overflow-visible">
                    <motion.circle
                      cx={tx}
                      cy={ty}
                      r={22}
                      fill={accentColor}
                      opacity="0.22"
                      initial={{ scale: 0.3, opacity: 0 }}
                      animate={{ scale: [0.3, 4.2], opacity: [0, 0.35, 0] }}
                      transition={{ duration: 0.6, delay: 0.38 }}
                      style={{ transformOrigin: `${tx}px ${ty}px` }}
                    />
                  </svg>
                )}
              </>
            );
          })()}
        </motion.div>
      )}
    </AnimatePresence>
  );
};
