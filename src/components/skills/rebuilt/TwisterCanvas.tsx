import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeCurrent {
  angle: number;
  startRadius: number;
  swirlSpeed: number;
  pullFactor: number;
  thickness: number;
  violet: boolean;
  phase: number;
}

interface FunnelLayer {
  index: number;
  t: number; // 0 = base, 1 = wide top
  basePhase: number;
  rotSpeed: number;
  wobbleAmp: number;
  wobbleFreq: number;
  isCounter: boolean;
}

interface OrbitDebris {
  heightT: number;
  angleOffset: number;
  orbitSpeed: number;
  radiusMul: number;
  scale: number;
  rotSpeed: number;
  isLeaf: boolean;
  tintIdx: number;
}

interface WindSliverParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  drag: number;
  swirl: number;
  life: number;
  maxLife: number;
  scale: number;
  violet: boolean;
  trail: Point[];
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  wobblePhase: number;
  wobbleFreq: number;
  drag: number;
  life: number;
  maxLife: number;
  scale: number;
  isLeaf: boolean;
  tintIdx: number;
  trail: Point[];
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  size: number;
  growRate: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  rot: number;
  vRot: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
}

interface GustRing {
  cx: number;
  cy: number;
  startMs: number;
  duration: number;
  maxRx: number;
  maxRy: number;
  tilt: number;
  phase: number;
  violet: boolean;
}

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInOutCubic = (t: number): number =>
  t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

// ---------------------------------------------------------------------------
// 8 Offscreen Procedural Sprites (Pure Canvas2D gradients & vector shapes)
// ---------------------------------------------------------------------------
function createDeepSlateFunnelSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stamp = (cx: number, cy: number, r: number, c0: string, c1: string, c2: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(0.86, c2);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stamp(
    size * 0.5,
    size * 0.52,
    size * 0.48,
    'rgba(15, 118, 110, 0.72)', // deep slate-teal
    'rgba(30, 58, 95, 0.56)',   // slate-indigo
    'rgba(15, 23, 42, 0.24)'
  );
  stamp(
    size * 0.34,
    size * 0.46,
    size * 0.32,
    'rgba(51, 65, 85, 0.58)',
    'rgba(30, 41, 59, 0.34)',
    'rgba(15, 23, 42, 0)'
  );
  stamp(
    size * 0.68,
    size * 0.54,
    size * 0.3,
    'rgba(67, 56, 202, 0.38)', // indigo dragon undertone
    'rgba(30, 64, 175, 0.2)',
    'rgba(15, 23, 42, 0)'
  );
  return c;
}

function createCyanCoreGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, Math.max(1, r));
  g.addColorStop(0, 'rgba(236, 254, 255, 0.96)');   // ice cyan-white
  g.addColorStop(0.26, 'rgba(103, 232, 249, 0.84)'); // luminous cyan
  g.addColorStop(0.56, 'rgba(20, 184, 166, 0.46)');  // dragon teal
  g.addColorStop(0.84, 'rgba(56, 189, 248, 0.16)');  // cool sky-cyan
  g.addColorStop(1, 'rgba(14, 116, 144, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSilverVioletMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, Math.max(1, r));
  g.addColorStop(0, 'rgba(241, 245, 249, 0.82)');    // silver crest
  g.addColorStop(0.32, 'rgba(196, 181, 253, 0.54)'); // soft lavender
  g.addColorStop(0.66, 'rgba(99, 102, 241, 0.28)');  // indigo-violet
  g.addColorStop(1, 'rgba(67, 56, 202, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGroundDustPuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.62, mid);
    g.addColorStop(1, 'rgba(51, 65, 85, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(size * 0.5, size * 0.58, size * 0.42, 'rgba(71, 85, 105, 0.68)', 'rgba(51, 65, 85, 0.36)');
  lobe(size * 0.34, size * 0.5, size * 0.29, 'rgba(100, 116, 139, 0.56)', 'rgba(71, 85, 105, 0.28)');
  lobe(size * 0.66, size * 0.48, size * 0.28, 'rgba(148, 163, 184, 0.48)', 'rgba(71, 85, 105, 0.24)');
  lobe(size * 0.5, size * 0.38, size * 0.26, 'rgba(203, 213, 225, 0.42)', 'rgba(100, 116, 139, 0.16)');
  return c;
}

function createWindCrestRibbonSprite(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const midY = h * 0.5;
  // Dark slate-teal lower shadow crescent for light UI contrast
  ctx.beginPath();
  ctx.moveTo(w * 0.04, midY + h * 0.12);
  ctx.quadraticCurveTo(w * 0.5, h * 0.06, w * 0.96, midY + h * 0.1);
  ctx.quadraticCurveTo(w * 0.5, h * 0.58, w * 0.04, midY + h * 0.12);
  ctx.closePath();
  const darkGrad = ctx.createLinearGradient(0, midY, w, midY);
  darkGrad.addColorStop(0, 'rgba(15, 23, 42, 0)');
  darkGrad.addColorStop(0.28, 'rgba(15, 118, 110, 0.62)');
  darkGrad.addColorStop(0.6, 'rgba(30, 58, 95, 0.72)');
  darkGrad.addColorStop(1, 'rgba(49, 46, 129, 0)');
  ctx.fillStyle = darkGrad;
  ctx.fill();

  // Bright cyan-lavender inner crest ridge
  ctx.beginPath();
  ctx.moveTo(w * 0.08, midY + h * 0.04);
  ctx.quadraticCurveTo(w * 0.48, h * 0.12, w * 0.92, midY + h * 0.02);
  ctx.quadraticCurveTo(w * 0.48, h * 0.4, w * 0.08, midY + h * 0.04);
  ctx.closePath();
  const brightGrad = ctx.createLinearGradient(0, midY, w, midY);
  brightGrad.addColorStop(0, 'rgba(165, 243, 252, 0)');
  brightGrad.addColorStop(0.32, 'rgba(165, 243, 252, 0.85)');
  brightGrad.addColorStop(0.58, 'rgba(241, 245, 249, 0.94)');
  brightGrad.addColorStop(0.8, 'rgba(196, 181, 253, 0.78)');
  brightGrad.addColorStop(1, 'rgba(196, 181, 253, 0)');
  ctx.fillStyle = brightGrad;
  ctx.fill();

  return c;
}

function createDebrisLeafSprite(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  ctx.beginPath();
  ctx.moveTo(w * 0.08, h * 0.56);
  ctx.bezierCurveTo(w * 0.28, h * 0.1, w * 0.72, h * 0.12, w * 0.94, h * 0.46);
  ctx.bezierCurveTo(w * 0.7, h * 0.88, w * 0.3, h * 0.88, w * 0.08, h * 0.56);
  ctx.closePath();

  const fill = ctx.createLinearGradient(0, h * 0.2, w, h * 0.8);
  fill.addColorStop(0, '#0f766e'); // deep teal-green
  fill.addColorStop(0.55, '#14b8a6'); // crisp teal
  fill.addColorStop(1, '#334155'); // dark slate edge
  ctx.fillStyle = fill;
  ctx.fill();

  // Dark rim for sharp readability on light UI
  ctx.lineWidth = Math.max(1.2, h * 0.075);
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
  ctx.stroke();

  // Mid-vein highlight
  ctx.beginPath();
  ctx.moveTo(w * 0.16, h * 0.54);
  ctx.quadraticCurveTo(w * 0.5, h * 0.44, w * 0.84, h * 0.47);
  ctx.lineWidth = Math.max(0.8, h * 0.04);
  ctx.strokeStyle = 'rgba(204, 251, 241, 0.82)';
  ctx.stroke();
  return c;
}

function createWindSliverSprite(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = h * 0.5;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.lineTo(w * 0.64, h * 0.18);
  ctx.lineTo(w, cy);
  ctx.lineTo(w * 0.64, h * 0.82);
  ctx.closePath();

  const g = ctx.createLinearGradient(0, cy, w, cy);
  g.addColorStop(0, 'rgba(30, 58, 95, 0)');
  g.addColorStop(0.38, 'rgba(15, 118, 110, 0.85)');
  g.addColorStop(0.75, 'rgba(103, 232, 249, 0.96)');
  g.addColorStop(1, 'rgba(248, 250, 252, 1)');
  ctx.fillStyle = g;
  ctx.fill();

  ctx.strokeStyle = 'rgba(15, 23, 42, 0.52)';
  ctx.lineWidth = Math.max(0.9, h * 0.06);
  ctx.stroke();
  return c;
}

function createDragonSparkleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  glow.addColorStop(0, 'rgba(248, 250, 252, 0.95)');
  glow.addColorStop(0.3, 'rgba(103, 232, 249, 0.55)');
  glow.addColorStop(0.65, 'rgba(167, 139, 250, 0.25)');
  glow.addColorStop(1, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  ctx.moveTo(cx, size * 0.06);
  ctx.lineTo(cx + size * 0.1, cy - size * 0.1);
  ctx.lineTo(size * 0.94, cy);
  ctx.lineTo(cx + size * 0.1, cy + size * 0.1);
  ctx.lineTo(cx, size * 0.94);
  ctx.lineTo(cx - size * 0.1, cy + size * 0.1);
  ctx.lineTo(size * 0.06, cy);
  ctx.lineTo(cx - size * 0.1, cy - size * 0.1);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fill();

  return c;
}

function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const TwisterCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1440,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(vw * dpr));
    canvas.height = Math.max(1, Math.floor(vh * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Bake 8 offscreen procedural sprites once
    const deepSlateSprite = createDeepSlateFunnelSprite(128);
    const cyanCoreSprite = createCyanCoreGlowSprite(128);
    const violetMistSprite = createSilverVioletMistSprite(128);
    const dustSprite = createGroundDustPuffSprite(112);
    const ribbonSprite = createWindCrestRibbonSprite(160, 44);
    const leafSprite = createDebrisLeafSprite(48, 28);
    const sliverSprite = createWindSliverSprite(72, 18);
    const sparkleSprite = createDragonSparkleSprite(64);

    // Geometry setup
    const hitCards = cardRects.length > 0 ? cardRects : [target];
    const targetCenter = getRectCenter(target);
    const avgCardCenter: Point = hitCards.reduce(
      (acc, r) => ({
        x: acc.x + (r.x + r.width * 0.5) / hitCards.length,
        y: acc.y + (r.y + r.height * 0.5) / hitCards.length,
      }),
      { x: 0, y: 0 }
    );
    const sweepEnd: Point = {
      x: lerp(targetCenter.x, avgCardCenter.x, 0.35),
      y: lerp(targetCenter.y, avgCardCenter.y, 0.35),
    };
    const pathVecX = sweepEnd.x - origin.x;
    const pathVecY = sweepEnd.y - origin.y;
    const pathLen = Math.max(1, Math.hypot(pathVecX, pathVecY));
    const perpX = -pathVecY / pathLen;
    const perpY = pathVecX / pathLen;
    const curveSign = sweepEnd.x >= origin.x ? 1 : -1;
    const controlPt: Point = {
      x: lerp(origin.x, sweepEnd.x, 0.45) + perpX * curveSign * Math.min(110, pathLen * 0.24),
      y: lerp(origin.y, sweepEnd.y, 0.45) + perpY * curveSign * Math.min(72, pathLen * 0.16),
    };

    // Charge phase inward wind currents
    const chargeCurrents: ChargeCurrent[] = Array.from({ length: 22 }, (_, i) => ({
      angle: (i / 22) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      startRadius: 72 + Math.random() * 115,
      swirlSpeed: 4.8 + Math.random() * 3.4,
      pullFactor: 0.72 + Math.random() * 0.28,
      thickness: 2 + Math.random() * 3.2,
      violet: i % 3 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    // 28 stacked volumetric 3D funnel sheath layers
    const LAYER_COUNT = 28;
    const funnelLayers: FunnelLayer[] = Array.from({ length: LAYER_COUNT }, (_, i) => {
      const t = i / (LAYER_COUNT - 1);
      return {
        index: i,
        t,
        basePhase: i * 0.56,
        rotSpeed: (i % 2 === 0 ? 1 : -0.82) * (0.011 + (1 - t) * 0.008),
        wobbleAmp: 4 + t * 18,
        wobbleFreq: 0.009 + t * 0.004,
        isCounter: i % 3 === 1,
      };
    });

    // Orbiting wind-slivers & leaves bound to funnel
    const orbitDebris: OrbitDebris[] = Array.from({ length: 34 }, (_, i) => ({
      heightT: 0.06 + (i / 34) * 0.88 + (Math.random() - 0.5) * 0.06,
      angleOffset: Math.random() * Math.PI * 2,
      orbitSpeed: (0.009 + Math.random() * 0.007) * (i % 5 === 0 ? -0.75 : 1),
      radiusMul: 0.92 + Math.random() * 0.58,
      scale: 0.58 + Math.random() * 0.72,
      rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.012 + Math.random() * 0.016),
      isLeaf: i % 2 === 0,
      tintIdx: i % 3,
    }));

    // Stateful physics particle arrays
    const windSlivers: WindSliverParticle[] = [];
    const debrisLeaves: DebrisParticle[] = [];
    const dustPuffs: DustParticle[] = [];
    const sparkles: SparkleParticle[] = [];
    const gustRings: GustRing[] = [];

    let burstTriggered = false;
    let cardBurstIdx = 0;
    let lastEmitMs = -100;
    let prevTs = performance.now();
    const startTs = prevTs;
    let rafId = 0;
    let disposed = false;

    const spawnBurstAt = (cx: number, cy: number, nowMs: number, power = 1) => {
      // Cyclonic gust rings across target card
      gustRings.push({
        cx,
        cy,
        startMs: nowMs,
        duration: 460 + Math.random() * 140,
        maxRx: 118 * power + Math.random() * 38,
        maxRy: 44 * power + Math.random() * 16,
        tilt: (Math.random() - 0.5) * 0.36,
        phase: Math.random() * Math.PI * 2,
        violet: Math.random() > 0.45,
      });

      // Eject wind slivers
      const sliverCount = Math.round(9 * power);
      for (let i = 0; i < sliverCount; i++) {
        const ang = (i / sliverCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const spd = (3.8 + Math.random() * 5.2) * power;
        windSlivers.push({
          x: cx + Math.cos(ang) * 14,
          y: cy + Math.sin(ang) * 8,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65 - 1.2,
          rot: ang,
          vRot: (Math.random() - 0.5) * 0.08,
          drag: 0.962,
          swirl: (Math.random() > 0.5 ? 1 : -1) * (0.045 + Math.random() * 0.04),
          life: 0,
          maxLife: 440 + Math.random() * 320,
          scale: 0.65 + Math.random() * 0.65,
          violet: i % 3 === 0,
          trail: [],
        });
      }

      // Eject tumbling dark-rimmed leaves & chips
      const leafCount = Math.round(8 * power);
      for (let i = 0; i < leafCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.6 + Math.random() * 4.4) * power;
        debrisLeaves.push({
          x: cx + Math.cos(ang) * 18,
          y: cy + Math.sin(ang) * 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.72 - 1.8 - Math.random() * 1.4,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() > 0.5 ? 1 : -1) * (0.07 + Math.random() * 0.14),
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleFreq: 0.014 + Math.random() * 0.012,
          drag: 0.972,
          life: 0,
          maxLife: 560 + Math.random() * 420,
          scale: 0.65 + Math.random() * 0.72,
          isLeaf: i % 3 !== 0,
          tintIdx: i % 3,
          trail: [],
        });
      }

      // Swirling dust clouds
      const dustCount = Math.round(7 * power);
      for (let i = 0; i < dustCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (1.6 + Math.random() * 2.8) * power;
        dustPuffs.push({
          x: cx + (Math.random() - 0.5) * 44,
          y: cy + (Math.random() - 0.5) * 26,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.45 - 0.7 - Math.random() * 0.8,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.035,
          size: 38 + Math.random() * 34,
          growRate: 0.055 + Math.random() * 0.04,
          life: 0,
          maxLife: 520 + Math.random() * 340,
          alpha: 0.5 + Math.random() * 0.28,
        });
      }

      // Dragon energy sparkles
      const spCount = Math.round(6 * power);
      for (let i = 0; i < spCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (1.8 + Math.random() * 3.6) * power;
        sparkles.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 28,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.9,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.08,
          life: 0,
          maxLife: 420 + Math.random() * 280,
          size: 16 + Math.random() * 18,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const drawDebrisChip = (
      x: number,
      y: number,
      scale: number,
      rot: number,
      tintIdx: number,
      alpha: number
    ) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(x, y);
      ctx.rotate(rot);
      ctx.scale(scale, scale);
      ctx.beginPath();
      ctx.moveTo(-9, -2);
      ctx.lineTo(2, -7);
      ctx.lineTo(10, 1);
      ctx.lineTo(1, 7);
      ctx.lineTo(-8, 4);
      ctx.closePath();
      ctx.fillStyle =
        tintIdx === 0 ? '#334155' : tintIdx === 1 ? '#1e3a5f' : '#475569';
      ctx.fill();
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.stroke();
      ctx.restore();
    };

    const renderFrame = (now: number) => {
      if (disposed) return;
      const elapsed = now - startTs;
      const dt = Math.min(48, Math.max(4, now - prevTs));
      prevTs = now;
      const dtScale = dt / 16.6667;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, vw, vh);
        return;
      }

      ctx.clearRect(0, 0, vw, vh);

      // Subtle atmospheric dim tuned for light UI readability
      const envIn = clamp01(elapsed / 180);
      const envOut = clamp01((durationMs - elapsed) / 360);
      const dimAlpha = 0.24 * Math.min(envIn, envOut);
      if (dimAlpha > 0.005) {
        ctx.fillStyle = `rgba(15, 23, 42, ${dimAlpha})`;
        ctx.fillRect(0, 0, vw, vh);
      }

      // Compute tornado funnel base position & expansion
      const travelP = clamp01((elapsed - 160) / 480);
      const easedTravel = easeInOutCubic(travelP);
      const funnelBase = evalQuadBezier(origin, controlPt, sweepEnd, easedTravel);

      // Climax expansion window ~380-780ms
      const climaxIn = clamp01((elapsed - 380) / 170);
      const climaxHold = elapsed < 780 ? 1 : clamp01(1 - (elapsed - 780) / 480);
      const climaxStrength = climaxIn * climaxHold;

      // Subtle micro-shake during peak impact
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 380 && elapsed <= 820) {
        const amp = 6.5 * Math.sin(clamp01((elapsed - 380) / 440) * Math.PI);
        shakeX = Math.sin(elapsed * 0.068) * amp;
        shakeY = Math.cos(elapsed * 0.083) * amp * 0.7;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // Angle 1: Caster / Charge (0 - 300ms)
      // -------------------------------------------------------------------
      if (elapsed <= 320) {
        const chargeP = clamp01(elapsed / 220);
        const chargeFade = elapsed > 210 ? clamp01(1 - (elapsed - 210) / 110) : 1;

        // Ground dust lifting around caster origin
        stampRotated(
          ctx,
          dustSprite,
          origin.x,
          origin.y + 18,
          120 + chargeP * 90,
          48 + chargeP * 32,
          Math.sin(elapsed * 0.015) * 0.14,
          0.56 * chargeFade * easeOutCubic(chargeP)
        );

        // Swirling inward slate-cyan & indigo wind arcs
        for (const cur of chargeCurrents) {
          const r = cur.startRadius * (1 - chargeP * cur.pullFactor * 0.82);
          const headA = cur.angle + chargeP * cur.swirlSpeed;
          const tailA = headA - 0.88;
          ctx.beginPath();
          for (let s = 0; s <= 10; s++) {
            const st = s / 10;
            const a = lerp(tailA, headA, st);
            const rr = r * (1.14 - st * 0.14);
            const px = origin.x + Math.cos(a) * rr;
            const py = origin.y + Math.sin(a) * rr * 0.46 - (1 - st) * 14 * chargeP;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.lineWidth = cur.thickness * (0.7 + 0.5 * chargeP);
          ctx.lineCap = 'round';
          ctx.strokeStyle = cur.violet
            ? `rgba(67, 56, 202, ${0.72 * chargeFade})`
            : `rgba(15, 118, 110, ${0.78 * chargeFade})`;
          ctx.stroke();

          ctx.lineWidth = cur.thickness * 0.48;
          ctx.strokeStyle = cur.violet
            ? `rgba(196, 181, 253, ${0.88 * chargeFade})`
            : `rgba(165, 243, 252, ${0.9 * chargeFade})`;
          ctx.stroke();
        }

        // Tightening vortex core glow
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreSz = 48 + chargeP * 68;
        stampRotated(
          ctx,
          cyanCoreSprite,
          origin.x,
          origin.y - 4,
          coreSz,
          coreSz * 0.65,
          elapsed * 0.012,
          0.75 * chargeFade
        );
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Trigger Climax Bursts across cardRects (380 - 780ms)
      // -------------------------------------------------------------------
      if (!burstTriggered && elapsed >= 390) {
        burstTriggered = true;
        spawnBurstAt(sweepEnd.x, sweepEnd.y, elapsed, 1.18);
      }
      if (elapsed >= 420 && elapsed <= 760 && cardBurstIdx < hitCards.length) {
        const nextThreshold = 420 + (cardBurstIdx / Math.max(1, hitCards.length)) * 280;
        if (elapsed >= nextThreshold) {
          const cardCenter = getRectCenter(hitCards[cardBurstIdx]);
          spawnBurstAt(cardCenter.x, cardCenter.y, elapsed, 0.92);
          cardBurstIdx++;
        }
      }

      // Continuous funnel wake particle emission
      if (elapsed >= 160 && elapsed <= 980 && elapsed - lastEmitMs > 28) {
        lastEmitMs = elapsed;
        const wakeIntensity = elapsed < 780 ? 1 : clamp01(1 - (elapsed - 780) / 220);

        dustPuffs.push({
          x: funnelBase.x + (Math.random() - 0.5) * 44,
          y: funnelBase.y + 12 + (Math.random() - 0.5) * 14,
          vx: (Math.random() - 0.5) * 2.8,
          vy: -0.4 - Math.random() * 1.1,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.04,
          size: 46 + Math.random() * 34,
          growRate: 0.055,
          life: 0,
          maxLife: 460 + Math.random() * 260,
          alpha: 0.52 * wakeIntensity,
        });

        for (let i = 0; i < 2; i++) {
          const ang = elapsed * 0.02 + Math.random() * Math.PI * 2;
          const speed = 2.4 + Math.random() * 3.4;
          windSlivers.push({
            x: funnelBase.x + Math.cos(ang) * (24 + Math.random() * 36),
            y: funnelBase.y - Math.random() * 180,
            vx: Math.cos(ang) * speed,
            vy: -1.4 - Math.random() * 2.2,
            rot: ang,
            vRot: (Math.random() - 0.5) * 0.08,
            drag: 0.97,
            swirl: (i % 2 === 0 ? 1 : -1) * 0.06,
            life: 0,
            maxLife: 380 + Math.random() * 260,
            scale: 0.55 + Math.random() * 0.5,
            violet: i % 2 === 1,
            trail: [],
          });
        }
      }

      // -------------------------------------------------------------------
      // Angle 2: Volumetric 3D Funnel Tornado (28 tapered elliptical layers)
      // -------------------------------------------------------------------
      const funnelIn = clamp01((elapsed - 120) / 170);
      const funnelOut = clamp01((durationMs - elapsed) / 480);
      const funnelAlpha = funnelIn * funnelOut;

      if (funnelAlpha > 0.01) {
        const baseHeight = Math.min(460, Math.max(290, vh * 0.48));
        const heightScale = easeOutCubic(funnelIn) * (1 + climaxStrength * 0.14);
        const funnelHeight = baseHeight * heightScale;
        const flareScale = 1 + climaxStrength * 0.42 + (1 - funnelOut) * 0.36;
        const baseRx = 22 * flareScale;
        const topRx = 188 * flareScale;
        const tiltSlope = (sweepEnd.x - origin.x) * 0.12 * (1 - climaxStrength * 0.4);

        const layerPos = (t: number) => {
          const y = funnelBase.y + 18 - t * funnelHeight;
          const sway =
            Math.sin(elapsed * 0.0085 + t * 5.2) * (6 + t * 24) +
            Math.cos(elapsed * 0.012 - t * 3.1) * (3 + t * 10);
          const x = funnelBase.x + sway + t * tiltSlope * 0.5;
          // Trumpet flare: narrow churning base widening dramatically upward
          const flareCurve = Math.pow(t, 1.48);
          const rx = lerp(baseRx, topRx, flareCurve);
          const ry = rx * lerp(0.32, 0.24, t);
          return { x, y, rx, ry };
        };

        // Ground contact dust skirt (source-over for light UI grounding)
        stampRotated(
          ctx,
          dustSprite,
          funnelBase.x,
          funnelBase.y + 16,
          (baseRx * 5.4 + climaxStrength * 70),
          (baseRx * 1.9 + climaxStrength * 24),
          elapsed * 0.003,
          0.68 * funnelAlpha
        );

        // PASS A: Back-half deep slate-teal/indigo wind sheaths (source-over)
        for (const layer of funnelLayers) {
          const p = layerPos(layer.t);
          const rot = layer.basePhase + elapsed * layer.rotSpeed;
          const wobX = Math.sin(elapsed * layer.wobbleFreq + layer.basePhase) * layer.wobbleAmp * 0.26;
          const cx = p.x + wobX;
          const cy = p.y;

          // Volumetric cloud body anchored at layer edges
          const lobeSz = p.rx * (0.95 + 0.18 * Math.sin(rot * 2));
          stampRotated(
            ctx,
            deepSlateSprite,
            cx + Math.cos(rot) * p.rx * 0.36,
            cy - Math.sin(rot) * p.ry * 0.18,
            lobeSz * 1.38,
            Math.max(22, p.ry * 2.2),
            Math.sin(rot) * 0.16,
            (0.46 + (1 - layer.t) * 0.2) * funnelAlpha
          );

          // Back semicircle arc stroke (deep slate-teal / indigo shadow wall)
          ctx.beginPath();
          ctx.ellipse(cx, cy, p.rx, p.ry, Math.sin(rot) * 0.06, Math.PI, Math.PI * 2);
          ctx.lineWidth = lerp(9, 20, layer.t) * (0.85 + 0.15 * Math.sin(elapsed * 0.02 + layer.index));
          ctx.strokeStyle = layer.isCounter
            ? `rgba(49, 46, 129, ${(0.44 + (1 - layer.t) * 0.14) * funnelAlpha})`
            : `rgba(15, 118, 110, ${(0.48 + (1 - layer.t) * 0.16) * funnelAlpha})`;
          ctx.stroke();
        }

        // PASS B: Counter-rotating inner cyan core ribbons
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const layer of funnelLayers) {
          const p = layerPos(layer.t);
          const rot = -layer.basePhase * 1.2 - elapsed * layer.rotSpeed * 1.35;
          const coreGlowSz = p.rx * 1.1;
          stampRotated(
            ctx,
            layer.t > 0.58 ? violetMistSprite : cyanCoreSprite,
            p.x,
            p.y,
            coreGlowSz,
            Math.max(18, p.ry * 2.1),
            rot,
            (0.28 + (1 - layer.t) * 0.26) * funnelAlpha
          );
        }
        ctx.restore();

        // PASS C: Helical vertical wind strands climbing the funnel wall
        const strandCount = 6;
        for (let s = 0; s < strandCount; s++) {
          const sPhase = (s / strandCount) * Math.PI * 2;
          const isOuter = s % 2 === 0;
          ctx.beginPath();
          for (let k = 0; k <= 24; k++) {
            const t = k / 24;
            const p = layerPos(t);
            const theta = sPhase + t * Math.PI * 4.4 - elapsed * (isOuter ? 0.014 : -0.011);
            const px = p.x + Math.cos(theta) * p.rx * (isOuter ? 1.04 : 0.72);
            const py = p.y + Math.sin(theta) * p.ry;
            if (k === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.lineCap = 'round';
          ctx.lineWidth = isOuter ? 4.8 : 3.2;
          ctx.strokeStyle = isOuter
            ? `rgba(15, 23, 42, ${0.42 * funnelAlpha})`
            : `rgba(103, 232, 249, ${0.64 * funnelAlpha})`;
          ctx.stroke();

          ctx.lineWidth = isOuter ? 2.1 : 1.5;
          ctx.strokeStyle = isOuter
            ? `rgba(196, 181, 253, ${0.78 * funnelAlpha})`
            : `rgba(236, 254, 255, ${0.88 * funnelAlpha})`;
          ctx.stroke();
        }

        // PASS D: Front-half sculpted wind-sheath crests (source-over shadow then lighter crest)
        for (const layer of funnelLayers) {
          const p = layerPos(layer.t);
          const rot = layer.basePhase + elapsed * layer.rotSpeed * 1.1;
          const cx = p.x + Math.sin(elapsed * layer.wobbleFreq + layer.basePhase) * layer.wobbleAmp * 0.22;
          const cy = p.y;

          // Front shadow rim for crisp 3D cylindrical wrap on light cards
          ctx.beginPath();
          ctx.ellipse(cx, cy, p.rx, p.ry, Math.cos(rot) * 0.05, 0.12, Math.PI - 0.12);
          ctx.lineWidth = lerp(6, 13, layer.t);
          ctx.strokeStyle = layer.isCounter
            ? `rgba(30, 58, 95, ${0.52 * funnelAlpha})`
            : `rgba(15, 118, 110, ${0.56 * funnelAlpha})`;
          ctx.stroke();

          // Stamped wind-crest ribbon orbiting the front lip
          const lipAngle = rot % (Math.PI * 2);
          if (Math.sin(lipAngle) > -0.25) {
            const rx = cx + Math.cos(lipAngle) * p.rx * 0.56;
            const ry = cy + Math.sin(lipAngle) * p.ry * 0.72;
            stampRotated(
              ctx,
              ribbonSprite,
              rx,
              ry,
              p.rx * 1.28,
              Math.max(14, p.ry * 1.1),
              Math.cos(lipAngle) * 0.18,
              (0.62 + (1 - layer.t) * 0.24) * funnelAlpha
            );
          }

          // Additive bright crest highlights on alternating sheaths
          if (layer.index % 2 === 0) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.beginPath();
            ctx.ellipse(
              cx,
              cy,
              p.rx * 0.94,
              p.ry * 0.92,
              Math.cos(rot) * 0.05,
              0.28,
              Math.PI - 0.28
            );
            ctx.lineWidth = lerp(2.2, 4.4, layer.t);
            ctx.strokeStyle = layer.isCounter
              ? `rgba(196, 181, 253, ${0.68 * funnelAlpha})`
              : `rgba(165, 243, 252, ${0.78 * funnelAlpha})`;
            ctx.stroke();
            ctx.restore();
          }
        }

        // Orbiting dark-rimmed leaves & wind-slivers spiraling up the tornado
        for (const item of orbitDebris) {
          const t = (item.heightT + elapsed * 0.00028) % 1;
          const p = layerPos(t);
          const theta = item.angleOffset + elapsed * item.orbitSpeed;
          const x = p.x + Math.cos(theta) * p.rx * item.radiusMul;
          const y = p.y + Math.sin(theta) * p.ry * 1.15;
          const frontMul = Math.sin(theta) >= 0 ? 1 : 0.62;
          const spin = elapsed * item.rotSpeed + item.angleOffset;
          if (item.isLeaf) {
            stampRotated(
              ctx,
              leafSprite,
              x,
              y,
              26 * item.scale * frontMul,
              15 * item.scale * frontMul,
              spin,
              funnelAlpha * (0.65 + 0.3 * frontMul)
            );
          } else {
            stampRotated(
              ctx,
              sliverSprite,
              x,
              y,
              36 * item.scale * frontMul,
              10 * item.scale * frontMul,
              Math.atan2(Math.cos(theta) * 0.3, -Math.sin(theta)) + 0.2,
              funnelAlpha * (0.55 + 0.35 * frontMul)
            );
          }
        }
      }

      // -------------------------------------------------------------------
      // Angle 3: Expanding Cyclonic Gust Rings across cards
      // -------------------------------------------------------------------
      for (let i = gustRings.length - 1; i >= 0; i--) {
        const ring = gustRings[i];
        const age = elapsed - ring.startMs;
        if (age >= ring.duration) {
          gustRings.splice(i, 1);
          continue;
        }
        const p = age / ring.duration;
        const ep = easeOutCubic(p);
        const alpha = (1 - p) * (1 - p * 0.35);
        const rx = ring.maxRx * ep;
        const ry = ring.maxRy * ep;

        // Dark slate shadow ring (source-over)
        ctx.save();
        ctx.translate(ring.cx, ring.cy);
        ctx.rotate(ring.tilt);
        ctx.beginPath();
        for (let s = 0; s <= 40; s++) {
          const a = (s / 40) * Math.PI * 2;
          const w = 1 + Math.sin(a * 5 + ring.phase + elapsed * 0.015) * 0.07;
          const x = Math.cos(a) * rx * w;
          const y = Math.sin(a) * ry * w;
          if (s === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.lineWidth = (1 - p) * 10 + 2;
        ctx.strokeStyle = ring.violet
          ? `rgba(49, 46, 129, ${0.52 * alpha})`
          : `rgba(15, 118, 110, ${0.58 * alpha})`;
        ctx.stroke();

        // Bright cyan-lavender crest edge
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineWidth = (1 - p) * 4 + 1;
        ctx.strokeStyle = ring.violet
          ? `rgba(221, 214, 254, ${0.88 * alpha})`
          : `rgba(165, 243, 252, ${0.92 * alpha})`;
        ctx.stroke();
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Stateful Physics Particles: Dust -> Slivers -> Debris -> Sparkles
      // -------------------------------------------------------------------
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const d = dustPuffs[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          dustPuffs.splice(i, 1);
          continue;
        }
        d.x += d.vx * dtScale;
        d.y += d.vy * dtScale;
        d.vx *= 0.96;
        d.vy *= 0.97;
        d.rot += d.vRot * dtScale;
        d.size += d.growRate * dt;
        const p = d.life / d.maxLife;
        const alpha = d.alpha * (1 - p) * Math.min(1, p * 5);
        stampRotated(ctx, dustSprite, d.x, d.y, d.size, d.size * 0.62, d.rot, alpha);
      }

      for (let i = windSlivers.length - 1; i >= 0; i--) {
        const s = windSlivers[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          windSlivers.splice(i, 1);
          continue;
        }
        // Apply rotational swirl force
        const cosS = Math.cos(s.swirl * dtScale);
        const sinS = Math.sin(s.swirl * dtScale);
        const nvx = s.vx * cosS - s.vy * sinS;
        const nvy = s.vx * sinS + s.vy * cosS;
        s.vx = nvx * s.drag;
        s.vy = nvy * s.drag;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rot = Math.atan2(s.vy, s.vx);
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 7) s.trail.shift();

        const p = s.life / s.maxLife;
        const alpha = (1 - p) * Math.min(1, p * 6);

        if (s.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let k = 1; k < s.trail.length; k++) {
            ctx.lineTo(s.trail[k].x, s.trail[k].y);
          }
          ctx.lineWidth = 2.4 * s.scale * (1 - p * 0.5);
          ctx.lineCap = 'round';
          ctx.strokeStyle = s.violet
            ? `rgba(196, 181, 253, ${0.58 * alpha})`
            : `rgba(103, 232, 249, ${0.64 * alpha})`;
          ctx.stroke();
        }
        stampRotated(
          ctx,
          sliverSprite,
          s.x,
          s.y,
          44 * s.scale,
          12 * s.scale,
          s.rot,
          0.92 * alpha
        );
      }

      for (let i = debrisLeaves.length - 1; i >= 0; i--) {
        const l = debrisLeaves[i];
        l.life += dt;
        if (l.life >= l.maxLife) {
          debrisLeaves.splice(i, 1);
          continue;
        }
        l.wobblePhase += l.wobbleFreq * dt;
        l.vx = l.vx * l.drag + Math.sin(l.wobblePhase) * 0.08 * dtScale;
        l.vy = l.vy * l.drag + 0.09 * dtScale; // gentle gravity pull
        l.x += l.vx * dtScale;
        l.y += l.vy * dtScale;
        l.rot += l.vRot * dtScale;
        l.trail.push({ x: l.x, y: l.y });
        if (l.trail.length > 5) l.trail.shift();

        const p = l.life / l.maxLife;
        const alpha = (1 - p * 0.92) * Math.min(1, p * 7);
        if (l.isLeaf) {
          stampRotated(
            ctx,
            leafSprite,
            l.x,
            l.y,
            26 * l.scale,
            15 * l.scale,
            l.rot,
            alpha
          );
        } else {
          drawDebrisChip(l.x, l.y, l.scale, l.rot, l.tintIdx, alpha);
        }
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.vx *= 0.96;
        sp.vy *= 0.96;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.rot += sp.vRot * dtScale;
        const p = sp.life / sp.maxLife;
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.032 + sp.phase);
        const alpha = (1 - p) * twinkle;
        const sz = sp.size * (0.7 + 0.6 * Math.sin(p * Math.PI));
        stampRotated(ctx, sparkleSprite, sp.x, sp.y, sz, sz, sp.rot, alpha);
      }
      ctx.restore();

      ctx.restore(); // shake transform

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
