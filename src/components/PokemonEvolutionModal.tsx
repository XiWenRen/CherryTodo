import React, { useCallback, useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Sparkles, ArrowRight, Zap, X, RotateCcw } from 'lucide-react';
import {
  pokemonProgressionService,
  type ConfirmEvolutionResult,
} from '../plugins/skins/pokemonProgression';
import type {
  PokemonEvolutionStage,
  PokemonSkillSpec,
} from '../plugins/skins/pokemonEvolutionData';
import {
  playEvolutionCeremonySound,
  playPokemonDefaultCry,
} from '../utils/pokemonAudio';
import { SPRING_BOUNCY, SPRING_SNAPPY } from '../design/motion';

export interface PokemonEvolutionModalProps {
  isOpen: boolean;
  themeId: string | null;
  onClose: () => void;
  onEvolved?: (result: ConfirmEvolutionResult) => void;
}

type CeremonyPhase = 'ready' | 'gathering' | 'morphing' | 'flash' | 'done';

const TOTAL_CEREMONY_MS = 2500;

function createGlowSprite(size: number, colorHex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.24, colorHex);
  grad.addColorStop(0.62, `${colorHex}55`);
  grad.addColorStop(1, `${colorHex}00`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarSprite(size: number, colorHex: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  ctx.save();
  ctx.translate(r, r);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const angle = (i * Math.PI) / 2;
    const nextAngle = angle + Math.PI / 4;
    ctx.lineTo(Math.cos(angle) * r * 0.9, Math.sin(angle) * r * 0.9);
    ctx.lineTo(Math.cos(nextAngle) * r * 0.22, Math.sin(nextAngle) * r * 0.22);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = colorHex;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
  return c;
}

interface EvolutionVfxCanvasProps {
  phase: CeremonyPhase;
  accentColor: string;
}

const EvolutionVfxCanvas: React.FC<EvolutionVfxCanvasProps> = ({
  phase,
  accentColor,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const phaseRef = useRef<CeremonyPhase>(phase);
  phaseRef.current = phase;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 340;
    const height = 220;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const glowWhite = createGlowSprite(64, '#FFFFFF');
    const glowAccent = createGlowSprite(64, accentColor);
    const starWhite = createStarSprite(32, '#FFFFFF');
    const starAccent = createStarSprite(32, accentColor);

    const cx = width / 2;
    const cy = height / 2;

    const motes = Array.from({ length: 34 }, (_, i) => ({
      angle: (i / 34) * Math.PI * 2 + (i % 3) * 0.25,
      dist: 65 + (i % 5) * 18,
      speed: 1.8 + (i % 4) * 0.55,
      size: 10 + (i % 4) * 4,
      white: i % 2 === 0,
    }));

    const confettiStars = Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2 + (i % 2) * 0.18;
      const spd = 1.4 + (i % 5) * 0.45;
      return {
        x: cx,
        y: cy,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.3,
        size: 10 + (i % 3) * 5,
        rot: i * 0.4,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * 0.05,
        white: i % 2 === 0,
      };
    });

    let startMs = performance.now();
    let burstStartMs: number | null = null;
    let rafId = 0;

    const render = (now: number) => {
      const elapsed = now - startMs;
      const currentPhase = phaseRef.current;
      ctx.clearRect(0, 0, width, height);
      ctx.globalCompositeOperation = 'lighter';

      if (currentPhase === 'gathering' || currentPhase === 'morphing') {
        const intensity = currentPhase === 'morphing' ? 1 : Math.min(1, elapsed / 900);

        // Twin swirling DNA-like energy helices spiraling inward
        const beamCount = currentPhase === 'morphing' ? 10 : 6;
        const rotBase = elapsed * (currentPhase === 'morphing' ? 0.0038 : 0.0018);
        for (let i = 0; i < beamCount; i++) {
          const a = rotBase + (i / beamCount) * Math.PI * 2;
          const beamLen = 78 + Math.sin(elapsed * 0.01 + i) * 14;
          const grad = ctx.createLinearGradient(
            cx,
            cy,
            cx + Math.cos(a) * beamLen,
            cy + Math.sin(a) * beamLen
          );
          grad.addColorStop(0, `rgba(255,255,255,${0.32 * intensity})`);
          grad.addColorStop(0.5, `${accentColor}44`);
          grad.addColorStop(1, 'rgba(255,255,255,0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(a - 0.11) * beamLen, cy + Math.sin(a - 0.11) * beamLen);
          ctx.lineTo(cx + Math.cos(a + 0.11) * beamLen, cy + Math.sin(a + 0.11) * beamLen);
          ctx.closePath();
          ctx.fill();
        }

        // Spiraling inward energy motes
        for (let i = 0; i < motes.length; i++) {
          const m = motes[i];
          const cycle = ((elapsed * 0.0012 * m.speed + i * 0.17) % 1);
          const r = (1 - cycle) * m.dist + 8;
          const a = m.angle + elapsed * 0.0024 * (m.speed * 0.5) + cycle * 2.4;
          const x = cx + Math.cos(a) * r;
          const y = cy + Math.sin(a) * r * 0.86;
          const alpha = Math.sin(cycle * Math.PI) * 0.9 * intensity;
          ctx.globalAlpha = Math.max(0, alpha);
          const sprite = m.white ? glowWhite : glowAccent;
          const sz = m.size * (0.65 + cycle * 0.5);
          ctx.drawImage(sprite, x - sz / 2, y - sz / 2, sz, sz);
        }

        // Center aura pulse
        ctx.globalAlpha = (0.35 + Math.sin(elapsed * 0.014) * 0.18) * intensity;
        const coreSize = currentPhase === 'morphing' ? 148 : 112;
        ctx.drawImage(glowWhite, cx - coreSize / 2, cy - coreSize / 2, coreSize, coreSize);
      } else if (currentPhase === 'flash') {
        if (burstStartMs === null) burstStartMs = now;
        const flashElapsed = now - burstStartMs;
        const t = Math.min(1, flashElapsed / 350);

        // Expanding shockwave rings
        const ringR = 24 + t * 125;
        ctx.globalAlpha = (1 - t) * 0.9;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.5 * (1 - t) + 1;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR, 0, Math.PI * 2);
        ctx.stroke();

        const ringR2 = 10 + t * 92;
        ctx.strokeStyle = accentColor;
        ctx.lineWidth = 2.5 * (1 - t) + 0.5;
        ctx.beginPath();
        ctx.arc(cx, cy, ringR2, 0, Math.PI * 2);
        ctx.stroke();

        // Supernova core
        const coreR = 170 * (1 - t * 0.35);
        ctx.globalAlpha = 1 - t * 0.45;
        ctx.drawImage(glowWhite, cx - coreR / 2, cy - coreR / 2, coreR, coreR);
      } else if (currentPhase === 'done') {
        if (burstStartMs === null) burstStartMs = now;
        const doneElapsed = now - burstStartMs;

        // Celebratory star burst + gentle floating sparkles
        const burstProgress = Math.min(1, doneElapsed / 1400);
        for (let i = 0; i < confettiStars.length; i++) {
          const s = confettiStars[i];
          const x = cx + s.vx * doneElapsed * 0.065;
          const y = cy + s.vy * doneElapsed * 0.065 + Math.sin(doneElapsed * 0.004 + i) * 3;
          const alpha = Math.max(0, 1 - burstProgress) * 0.95;
          if (alpha <= 0.02) continue;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(x, y);
          ctx.rotate(s.rot + doneElapsed * 0.003 * (i % 2 === 0 ? 1 : -1));
          const sprite = s.white ? starWhite : starAccent;
          ctx.drawImage(sprite, -s.size / 2, -s.size / 2, s.size, s.size);
          ctx.restore();
        }

        // Ambient gentle floating sparkles after reveal
        for (let i = 0; i < 8; i++) {
          const a = (i / 8) * Math.PI * 2 + now * 0.0008;
          const rx = 64 + Math.sin(now * 0.002 + i) * 10;
          const ry = 52 + Math.cos(now * 0.002 + i) * 8;
          const x = cx + Math.cos(a) * rx;
          const y = cy + Math.sin(a) * ry;
          ctx.globalAlpha = 0.35 + Math.sin(now * 0.005 + i * 1.4) * 0.25;
          const sz = 12 + (i % 2) * 4;
          ctx.drawImage(i % 2 === 0 ? starWhite : starAccent, x - sz / 2, y - sz / 2, sz, sz);
        }
      }

      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [accentColor]);

  return (
    <canvas
      ref={canvasRef}
      className="absolute inset-0 w-full h-full pointer-events-none z-20"
      style={{ width: 340, height: 220, margin: 'auto' }}
    />
  );
};

export const PokemonEvolutionModal: React.FC<PokemonEvolutionModalProps> = ({
  isOpen,
  themeId,
  onClose,
  onEvolved,
}) => {
  const [phase, setPhase] = useState<CeremonyPhase>('ready');
  const [morphShowTarget, setMorphShowTarget] = useState(false);
  const [selectedBranchIndex, setSelectedBranchIndex] = useState<number | null>(null);
  const [confirmedResult, setConfirmedResult] = useState<ConfirmEvolutionResult | null>(null);
  const timersRef = useRef<number[]>([]);
  const stopAudioRef = useRef<(() => void) | null>(null);

  const clearCeremony = useCallback(() => {
    for (const t of timersRef.current) {
      window.clearTimeout(t);
    }
    timersRef.current = [];
    if (stopAudioRef.current) {
      stopAudioRef.current();
      stopAudioRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      clearCeremony();
      setPhase('ready');
      setMorphShowTarget(false);
      setSelectedBranchIndex(null);
      setConfirmedResult(null);
    } else {
      clearCeremony();
    }
    return clearCeremony;
  }, [isOpen, themeId, clearCeremony]);

  if (!isOpen || !themeId) return null;

  const resolved = pokemonProgressionService.getResolvedState(themeId);
  if (!resolved) return null;

  const { record, stage, nextStage, branchStages, skill, canEvolve } = resolved;

  const branchTarget =
    branchStages && branchStages.length > 0
      ? branchStages.find((s) => s.stageIndex === selectedBranchIndex) ?? branchStages[0]
      : undefined;

  const fromStage: PokemonEvolutionStage = confirmedResult?.fromStage ?? stage;
  const toStage: PokemonEvolutionStage | undefined =
    confirmedResult?.toStage ?? branchTarget ?? nextStage;
  const fromSkill: PokemonSkillSpec = confirmedResult?.fromSkill ?? skill;
  const toSkill: PokemonSkillSpec | undefined = confirmedResult?.toSkill ?? toStage?.skills[0];

  if (!toStage && phase !== 'done') {
    return null;
  }

  const accentColor = (toStage || fromStage).accentColor;
  const isAnimating = phase === 'gathering' || phase === 'morphing' || phase === 'flash';

  const runCeremonyTimeline = (shouldMutate: boolean) => {
    if (!toStage) return;
    clearCeremony();
    setPhase('gathering');
    setMorphShowTarget(false);
    stopAudioRef.current = playEvolutionCeremonySound();

    // Phase 2: Accelerating silhouette morph (900ms -> 2150ms)
    timersRef.current.push(
      window.setTimeout(() => {
        setPhase('morphing');
        const toggleOffsets = [0, 220, 410, 580, 720, 840, 940, 1020, 1090, 1150, 1200];
        toggleOffsets.forEach((offset, idx) => {
          timersRef.current.push(
            window.setTimeout(() => {
              setMorphShowTarget(idx % 2 === 1);
            }, offset)
          );
        });
      }, 900)
    );

    // Phase 3: Supernova flash (2150ms -> 2500ms)
    timersRef.current.push(
      window.setTimeout(() => {
        setMorphShowTarget(true);
        setPhase('flash');
      }, 2150)
    );

    // Phase 4: Grand reveal (2500ms)
    timersRef.current.push(
      window.setTimeout(() => {
        if (shouldMutate) {
          const res = pokemonProgressionService.confirmEvolution(
            themeId,
            branchTarget?.stageIndex
          );
          if (res.ok && res.toStage) {
            setConfirmedResult(res);
            setPhase('done');
            playPokemonDefaultCry(res.toStage.dexId);
            onEvolved?.(res);
            return;
          }
        }
        setPhase('done');
        playPokemonDefaultCry(toStage.dexId);
      }, TOTAL_CEREMONY_MS)
    );
  };

  const handleConfirmEvolve = () => {
    if (!canEvolve || phase !== 'ready') return;
    runCeremonyTimeline(true);
  };

  const handleReplay = () => {
    if (phase !== 'done' || !confirmedResult) return;
    runCeremonyTimeline(false);
  };

  const statusBadgeText =
    phase === 'done'
      ? '进化完成！'
      : phase === 'gathering'
      ? '进化之光汇聚中...'
      : phase === 'morphing' || phase === 'flash'
      ? '形态正在蜕变！'
      : `Lv.${record.level} · 进化条件已达成`;

  const headlineText =
    phase === 'done' && toStage
      ? `恭喜！${fromStage.name} 进化为 ${toStage.name}！`
      : phase === 'gathering'
      ? `……？${fromStage.name} 的样子……！`
      : phase === 'morphing' || phase === 'flash'
      ? `${fromStage.name} 正在突破进化之光！`
      : toStage
      ? `${fromStage.name} 准备好进化了`
      : fromStage.name;

  const activeMorphDexId =
    phase === 'flash' || phase === 'done'
      ? (toStage ?? fromStage).dexId
      : morphShowTarget && toStage
      ? toStage.dexId
      : fromStage.dexId;

  const activeMorphName =
    phase === 'flash' || phase === 'done'
      ? (toStage ?? fromStage).name
      : morphShowTarget && toStage
      ? toStage.name
      : fromStage.name;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-[180] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 select-none"
        onClick={isAnimating ? undefined : onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.9, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.92, y: 8 }}
          transition={SPRING_SNAPPY}
          onClick={(e) => e.stopPropagation()}
          className="ios-glass relative w-full max-w-[390px] rounded-[24px] border border-[var(--border-hairline)] p-5 shadow-[var(--shadow-sheet)] overflow-hidden"
        >
          {/* Full-card brief supernova flash overlay */}
          <AnimatePresence>
            {phase === 'flash' && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: [0, 0.92, 0] }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.36, ease: 'easeOut' }}
                className="absolute inset-0 z-40 pointer-events-none bg-white"
              />
            )}
          </AnimatePresence>

          {/* Close */}
          {!isAnimating && (
            <button
              type="button"
              onClick={onClose}
              className="absolute top-3.5 right-3.5 z-30 p-1.5 rounded-full text-[var(--text-faint)] hover:text-[var(--text-main)] hover:bg-[var(--chip-bg)] transition-colors cursor-pointer"
              aria-label="关闭"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Header */}
          <div className="relative z-10 flex flex-col items-center text-center">
            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold mb-2 border"
              style={{
                backgroundColor: `${accentColor}18`,
                borderColor: `${accentColor}45`,
                color: accentColor,
              }}
            >
              <Sparkles className="w-3 h-3" />
              <span>{statusBadgeText}</span>
            </div>

            <h3 className="text-base font-bold text-[var(--text-main)]">{headlineText}</h3>
            <p className="text-[11px] text-[var(--text-sub)] mt-0.5 min-h-[16px]">
              {phase === 'done' && toStage
                ? toStage.tagline
                : isAnimating
                ? '羁绊之力正在重塑伙伴形态与技能……'
                : '伴随你的专注与待办积累，伙伴迎来了全新形态'}
            </p>
          </div>

          {/* Evolution Visual Stage */}
          <div className="relative my-4 h-[220px] flex items-center justify-center overflow-visible">
            {/* Ambient radial glow */}
            <motion.div
              animate={
                isAnimating
                  ? { scale: [1, 1.45, 1.2], opacity: [0.35, 0.9, 0.65] }
                  : { scale: [1, 1.08, 1], opacity: [0.22, 0.36, 0.22] }
              }
              transition={{
                duration: isAnimating ? 0.9 : 2.4,
                repeat: Infinity,
                ease: 'easeInOut',
              }}
              className="absolute w-44 h-44 rounded-full blur-2xl pointer-events-none"
              style={{
                background: `radial-gradient(circle, ${accentColor}88 0%, transparent 72%)`,
              }}
            />

            {/* Canvas 2D Energy VFX Layer */}
            {phase !== 'ready' && (
              <EvolutionVfxCanvas phase={phase} accentColor={accentColor} />
            )}

            {phase === 'ready' && toStage ? (
              <div className="relative z-10 flex items-center gap-4">
                <div className="flex flex-col items-center gap-1.5">
                  <div className="w-22 h-22 rounded-2xl bg-[var(--chip-bg)] border border-[var(--border-hairline)] p-2.5 flex items-center justify-center">
                    <img
                      src={`/assets/pokemon/${fromStage.dexId}.svg`}
                      alt={fromStage.name}
                      className="w-full h-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <span className="text-[11px] font-medium text-[var(--text-sub)]">
                    {fromStage.name}
                  </span>
                </div>

                <motion.div
                  animate={{ x: [0, 4, 0] }}
                  transition={{ duration: 1.2, repeat: Infinity, ease: 'easeInOut' }}
                  style={{ color: accentColor }}
                >
                  <ArrowRight className="w-5 h-5" />
                </motion.div>

                <div className="flex flex-col items-center gap-1.5">
                  <div
                    className="w-26 h-26 rounded-2xl bg-[var(--chip-bg)] border-2 p-2.5 flex items-center justify-center shadow-sm"
                    style={{ borderColor: `${accentColor}66` }}
                  >
                    <img
                      src={`/assets/pokemon/${toStage.dexId}.svg`}
                      alt={toStage.name}
                      className="w-full h-full object-contain"
                      draggable={false}
                    />
                  </div>
                  <span className="text-[11px] font-semibold" style={{ color: accentColor }}>
                    {toStage.name}
                  </span>
                </div>
              </div>
            ) : (
              <motion.div
                key={phase === 'done' ? `done-${activeMorphDexId}` : 'ceremony-stage'}
                initial={phase === 'done' ? { scale: 0.68, opacity: 0.3 } : false}
                animate={
                  phase === 'gathering'
                    ? {
                        scale: [1, 0.94, 1.05, 0.96],
                        y: [0, -5, 2, -4],
                      }
                    : phase === 'morphing'
                    ? {
                        scale: morphShowTarget ? 1.12 : 0.92,
                        y: [0, -4, 0],
                      }
                    : phase === 'flash'
                    ? { scale: 1.22 }
                    : { scale: 1, opacity: 1, y: 0 }
                }
                transition={
                  phase === 'done'
                    ? SPRING_BOUNCY
                    : phase === 'gathering'
                    ? { duration: 0.9, repeat: Infinity, ease: 'easeInOut' }
                    : { duration: 0.14 }
                }
                className="relative z-10 w-36 h-36 rounded-3xl flex items-center justify-center"
              >
                <img
                  src={`/assets/pokemon/${activeMorphDexId}.svg`}
                  alt={activeMorphName}
                  className="w-full h-full object-contain transition-[filter] duration-150"
                  style={{
                    filter:
                      phase === 'morphing' || phase === 'flash'
                        ? 'brightness(0) invert(1) drop-shadow(0 0 18px rgba(255,255,255,0.95))'
                        : phase === 'gathering'
                        ? 'brightness(1.45) drop-shadow(0 0 14px rgba(255,255,255,0.7))'
                        : `drop-shadow(0 8px 20px ${accentColor}55)`,
                  }}
                  draggable={false}
                />
              </motion.div>
            )}
          </div>

          {/* Branching Evolution Selector (e.g. Eevee -> 8 Eeveelutions) */}
          {phase === 'ready' && branchStages && branchStages.length > 1 && (
            <div className="relative z-10 mb-3">
              <div className="text-[10.5px] font-medium text-[var(--text-sub)] mb-1.5 text-center">
                选择进化形态 ({branchStages.length} 种分支)
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {branchStages.map((bs) => {
                  const isChosen = (branchTarget?.stageIndex ?? branchStages[0].stageIndex) === bs.stageIndex;
                  return (
                    <button
                      key={bs.dexId}
                      type="button"
                      onClick={() => setSelectedBranchIndex(bs.stageIndex)}
                      className={`p-1.5 rounded-xl border text-center transition-all cursor-pointer flex flex-col items-center gap-0.5 ${
                        isChosen
                          ? 'bg-[var(--bg-card)] shadow-sm'
                          : 'bg-[var(--chip-bg)]/60 border-[var(--border-hairline)] opacity-75 hover:opacity-100'
                      }`}
                      style={{
                        borderColor: isChosen ? bs.accentColor : undefined,
                      }}
                    >
                      <img
                        src={`/assets/pokemon/${bs.dexId}.svg`}
                        alt={bs.name}
                        className="w-7 h-7 object-contain"
                        draggable={false}
                      />
                      <span
                        className="text-[9.5px] font-medium truncate w-full"
                        style={{ color: isChosen ? bs.accentColor : 'var(--text-sub)' }}
                      >
                        {bs.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Skill Upgrade Preview */}
          {toSkill && (
            <motion.div
              animate={
                phase === 'done'
                  ? {
                      borderColor: [`${accentColor}33`, `${accentColor}88`, `${accentColor}44`],
                    }
                  : {}
              }
              transition={{ duration: 0.8 }}
              className="relative z-10 p-3 rounded-2xl bg-[var(--chip-bg)] border border-[var(--border-hairline)] mb-4 space-y-1"
            >
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[var(--text-faint)] flex items-center gap-1">
                  <Zap className="w-3 h-3" style={{ color: accentColor }} />
                  <span>{phase === 'done' ? '已领悟全新技能' : '进化后将解锁技能'}</span>
                </span>
                <span className="font-semibold text-[var(--text-main)] flex items-center gap-1">
                  <span className="text-[var(--text-sub)]">{fromSkill.name}</span>
                  <ArrowRight className="w-3 h-3 text-[var(--text-faint)]" />
                  <span style={{ color: accentColor }}>{toSkill.name}</span>
                </span>
              </div>
              <p className="text-[10.5px] text-[var(--text-sub)] leading-relaxed">
                {toSkill.description}
              </p>
            </motion.div>
          )}

          {/* Actions */}
          <div className="relative z-10 flex items-center gap-2">
            {phase === 'ready' ? (
              <>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2 rounded-xl text-xs font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] border border-[var(--border-hairline)] transition-colors cursor-pointer"
                >
                  暂缓进化
                </button>
                <button
                  type="button"
                  onClick={handleConfirmEvolve}
                  className="flex-[1.5] py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer flex items-center justify-center gap-1.5"
                  style={{ backgroundColor: accentColor }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>确认进化</span>
                </button>
              </>
            ) : phase === 'done' ? (
              <>
                {confirmedResult && (
                  <button
                    type="button"
                    onClick={handleReplay}
                    className="px-3 py-2 rounded-xl text-xs font-medium bg-[var(--chip-bg)] hover:bg-[var(--chip-hover)] text-[var(--text-sub)] border border-[var(--border-hairline)] transition-colors cursor-pointer inline-flex items-center gap-1 shrink-0"
                    title="重播进化动画"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>重播</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2 rounded-xl text-xs font-semibold text-white shadow-sm hover:opacity-95 active:scale-[0.98] transition-all cursor-pointer"
                  style={{ backgroundColor: accentColor }}
                >
                  太棒了，继续同行
                </button>
              </>
            ) : (
              <div className="w-full py-2 text-center text-xs font-medium text-[var(--text-sub)]">
                进化仪式进行中...
              </div>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
