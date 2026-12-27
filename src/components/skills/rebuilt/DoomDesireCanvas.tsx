import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface SkyStar {
  x: number;
  y: number;
  size: number;
  phase: number;
  speed: number;
  gold: boolean;
}

interface AscentWisp {
  angleOffset: number;
  orbitRadius: number;
  swirlSpeed: number;
  size: number;
  gold: boolean;
}

interface CometSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  gold: boolean;
  trail: Point[];
}

interface MetallicShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
  flipPhase: number;
  flipSpeed: number;
}

interface ShimmerDust {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  twinklePhase: number;
  twinkleSpeed: number;
  gold: boolean;
}

interface SheenStreak {
  x: number;
  y: number;
  vy: number;
  length: number;
  width: number;
  alpha: number;
  life: number;
  maxLife: number;
  gold: boolean;
}

interface ShockwaveRing {
  cx: number;
  cy: number;
  startTime: number;
  duration: number;
  startRx: number;
  endRx: number;
  tilt: number;
  squash: number;
  rot: number;
  rotSpeed: number;
  gold: boolean;
  lineWidth: number;
  hasNotches: boolean;
}

interface ImpactColumn {
  cx: number;
  cy: number;
  width: number;
  startTime: number;
  peakTime: number;
  endTime: number;
  isPrimary: boolean;
  burstSpawned: boolean;
  flashStrength: number;
  seed: number;
}

const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
const easeInCubic = (t: number): number => Math.pow(clamp01(t), 3);
const easeOutQuart = (t: number): number => 1 - Math.pow(1 - clamp01(t), 4);
const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// ---------------------------------------------------------------------------
// 8 Custom Baked Offscreen Procedural Sprites (Pure Gradients & Vector Paths)
// ---------------------------------------------------------------------------

/** 1. Rich celestial gold-bronze radial aura */
function createCelestialGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  grad.addColorStop(0.2, 'rgba(253, 224, 71, 0.85)');
  grad.addColorStop(0.45, 'rgba(217, 119, 6, 0.52)');
  grad.addColorStop(0.75, 'rgba(120, 53, 15, 0.22)');
  grad.addColorStop(1, 'rgba(120, 53, 15, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 2. Blinding silver-white core flare with cool steel-blue halo */
function createSilverCoreGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.18, 'rgba(241, 245, 249, 0.92)');
  grad.addColorStop(0.42, 'rgba(186, 230, 253, 0.48)');
  grad.addColorStop(0.72, 'rgba(100, 116, 139, 0.18)');
  grad.addColorStop(1, 'rgba(51, 65, 85, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 3. Rich bronze-gold vertical outer shaft gradient for light-UI contrast */
function createBronzeShaftSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const hGrad = ctx.createLinearGradient(0, 0, width, 0);
  hGrad.addColorStop(0, 'rgba(30, 41, 59, 0)');
  hGrad.addColorStop(0.14, 'rgba(71, 85, 105, 0.52)');
  hGrad.addColorStop(0.28, 'rgba(146, 64, 14, 0.72)');
  hGrad.addColorStop(0.44, 'rgba(217, 119, 6, 0.85)');
  hGrad.addColorStop(0.5, 'rgba(254, 243, 199, 0.95)');
  hGrad.addColorStop(0.56, 'rgba(217, 119, 6, 0.85)');
  hGrad.addColorStop(0.72, 'rgba(146, 64, 14, 0.72)');
  hGrad.addColorStop(0.86, 'rgba(71, 85, 105, 0.52)');
  hGrad.addColorStop(1, 'rgba(30, 41, 59, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, width, height);

  // Subtle metallic vertical fluting striations
  ctx.fillStyle = 'rgba(255, 251, 235, 0.22)';
  ctx.fillRect(width * 0.37, 0, Math.max(1, width * 0.02), height);
  ctx.fillRect(width * 0.61, 0, Math.max(1, width * 0.02), height);

  // Soft fade at very top & bottom edges via destination-in mask
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, height);
  vGrad.addColorStop(0, 'rgba(255, 255, 255, 0)');
  vGrad.addColorStop(0.08, 'rgba(255, 255, 255, 0.92)');
  vGrad.addColorStop(0.86, 'rgba(255, 255, 255, 1)');
  vGrad.addColorStop(1, 'rgba(255, 255, 255, 0.15)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

/** 4. Geometric golden-steel astrolabe ring with degree ticks & runes */
function createAstrolabeSigilSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.44;
  const midR = size * 0.37;
  const innerR = size * 0.25;

  ctx.save();
  ctx.translate(cx, cy);

  // Dark metallic rim backing for crisp readability on both dark dim and light UI
  ctx.strokeStyle = 'rgba(71, 85, 105, 0.72)';
  ctx.lineWidth = size * 0.028;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  // Outer antique-gold ring
  const goldGrad = ctx.createLinearGradient(-outerR, -outerR, outerR, outerR);
  goldGrad.addColorStop(0, '#fde68a');
  goldGrad.addColorStop(0.35, '#d97706');
  goldGrad.addColorStop(0.55, '#fef3c7');
  goldGrad.addColorStop(0.8, '#92400e');
  goldGrad.addColorStop(1, '#f59e0b');
  ctx.strokeStyle = goldGrad;
  ctx.lineWidth = size * 0.014;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  // Secondary metallic silver inner ring
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.88)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.arc(0, 0, midR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.76)';
  ctx.lineWidth = size * 0.007;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();

  // 36 degree graduation ticks
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2;
    const major = i % 3 === 0;
    const r0 = major ? midR - size * 0.018 : midR;
    const r1 = major ? outerR - size * 0.006 : outerR - size * 0.025;
    ctx.strokeStyle = major ? 'rgba(254, 243, 199, 0.95)' : 'rgba(217, 119, 6, 0.65)';
    ctx.lineWidth = major ? size * 0.008 : size * 0.004;
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
    ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
    ctx.stroke();
  }

  // Inscribed dual rotated squares (octagram astrolabe frame)
  for (let sq = 0; sq < 2; sq++) {
    ctx.save();
    ctx.rotate((sq * Math.PI) / 4);
    ctx.strokeStyle = sq === 0 ? 'rgba(253, 224, 71, 0.82)' : 'rgba(226, 232, 240, 0.74)';
    ctx.lineWidth = size * 0.008;
    const s = midR * 0.94;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = (k * Math.PI) / 2;
      const px = Math.cos(a) * s;
      const py = Math.sin(a) * s;
      if (k === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  }

  // Cardinal diamond nodes
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const nx = Math.cos(a) * outerR;
    const ny = Math.sin(a) * outerR;
    const ds = k % 2 === 0 ? size * 0.028 : size * 0.017;
    ctx.save();
    ctx.translate(nx, ny);
    ctx.rotate(a);
    ctx.fillStyle = k % 2 === 0 ? '#fef3c7' : '#cbd5e1';
    ctx.strokeStyle = '#78350f';
    ctx.lineWidth = size * 0.004;
    ctx.beginPath();
    ctx.moveTo(ds, 0);
    ctx.lineTo(0, ds * 0.55);
    ctx.lineTo(-ds, 0);
    ctx.lineTo(0, -ds * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return c;
}

/** 5. Sculpted 8-point golden wishing-star sigil (Jirachi emblem) */
function createWishingStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft warm core behind star
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.44);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  halo.addColorStop(0.28, 'rgba(253, 224, 71, 0.72)');
  halo.addColorStop(0.65, 'rgba(217, 119, 6, 0.25)');
  halo.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawPointedStar = (
    points: number,
    outerR: number,
    innerR: number,
    rot: number,
    fill: CanvasGradient | string,
    stroke: string
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rot);
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i / (points * 2)) * Math.PI * 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(1, size * 0.008);
    ctx.stroke();
    ctx.restore();
  };

  const diagGrad = ctx.createLinearGradient(0, 0, size, size);
  diagGrad.addColorStop(0, '#f8fafc');
  diagGrad.addColorStop(0.45, '#cbd5e1');
  diagGrad.addColorStop(1, '#64748b');
  drawPointedStar(4, size * 0.34, size * 0.075, Math.PI / 4, diagGrad, 'rgba(71, 85, 105, 0.85)');

  const mainGrad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.45);
  mainGrad.addColorStop(0, '#ffffff');
  mainGrad.addColorStop(0.28, '#fef9c3');
  mainGrad.addColorStop(0.62, '#f59e0b');
  mainGrad.addColorStop(1, '#b45309');
  drawPointedStar(4, size * 0.46, size * 0.095, 0, mainGrad, 'rgba(120, 53, 15, 0.85)');

  // Bright central diamond jewel
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.068, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

/** 6. Faceted metallic steel-gold diamond shard with specular edge */
function createMetallicShardSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Left bright facet
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42);
  ctx.lineTo(cx - size * 0.24, cy);
  ctx.lineTo(cx, cy + size * 0.42);
  ctx.closePath();
  ctx.fill();

  // Right gold-tinted steel facet
  const rightGrad = ctx.createLinearGradient(cx, cy - size * 0.42, cx + size * 0.24, cy + size * 0.42);
  rightGrad.addColorStop(0, '#fde68a');
  rightGrad.addColorStop(0.55, '#94a3b8');
  rightGrad.addColorStop(1, '#475569');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42);
  ctx.lineTo(cx + size * 0.24, cy);
  ctx.lineTo(cx, cy + size * 0.42);
  ctx.closePath();
  ctx.fill();

  // Crisp bevel outline
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.9)';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42);
  ctx.lineTo(cx + size * 0.24, cy);
  ctx.lineTo(cx, cy + size * 0.42);
  ctx.lineTo(cx - size * 0.24, cy);
  ctx.closePath();
  ctx.stroke();

  return c;
}

/** 7. Teardrop silver-gold comet spark */
function createCometSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.46);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(0.28, 'rgba(254, 240, 138, 0.92)');
  grad.addColorStop(0.62, 'rgba(217, 119, 6, 0.45)');
  grad.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.14, size * 0.28, 0, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/** 8. Razor-sharp 4-point astronomical glint cross */
function createFourPointGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawBlade = (horizontal: boolean) => {
    const grad = horizontal
      ? ctx.createLinearGradient(0, cy, size, cy)
      : ctx.createLinearGradient(cx, 0, cx, size);
    grad.addColorStop(0, 'rgba(255, 251, 235, 0)');
    grad.addColorStop(0.35, 'rgba(254, 243, 199, 0.72)');
    grad.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
    grad.addColorStop(0.65, 'rgba(254, 243, 199, 0.72)');
    grad.addColorStop(1, 'rgba(255, 251, 235, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    if (horizontal) {
      ctx.moveTo(0, cy);
      ctx.quadraticCurveTo(cx, cy - size * 0.08, size, cy);
      ctx.quadraticCurveTo(cx, cy + size * 0.08, 0, cy);
    } else {
      ctx.moveTo(cx, 0);
      ctx.quadraticCurveTo(cx + size * 0.08, cy, cx, size);
      ctx.quadraticCurveTo(cx - size * 0.08, cy, cx, 0);
    }
    ctx.closePath();
    ctx.fill();
  };

  drawBlade(true);
  drawBlade(false);
  return c;
}

function getBoxCenter(box: RectBox): Point {
  return { x: box.x + box.width * 0.5, y: box.y + box.height * 0.5 };
}

export const DoomDesireCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake all 8 procedural sprites once on mount
    const celestialGlow = createCelestialGlowSprite(192);
    const silverCoreGlow = createSilverCoreGlowSprite(160);
    const bronzeShaft = createBronzeShaftSprite(140, 512);
    const astrolabeSigil = createAstrolabeSigilSprite(280);
    const wishingStar = createWishingStarSprite(200);
    const metallicShard = createMetallicShardSprite(48);
    const cometSpark = createCometSparkSprite(48);
    const glintCross = createFourPointGlintSprite(64);

    // Geometry anchors
    const primaryCenter = getBoxCenter(target);
    const sigilY = Math.max(82, Math.min(primaryCenter.y - 220, vh * 0.2));
    const sigilCenter: Point = {
      x: Math.max(120, Math.min(vw - 120, primaryCenter.x)),
      y: sigilY,
    };

    // Build staggered judgment impact columns (primary target + each cardRect)
    const columns: ImpactColumn[] = [
      {
        cx: primaryCenter.x,
        cy: primaryCenter.y,
        width: Math.max(92, Math.min(164, target.width * 0.72)),
        startTime: 350,
        peakTime: 440,
        endTime: 960,
        isPrimary: true,
        burstSpawned: false,
        flashStrength: 1.0,
        seed: 0.13,
      },
    ];

    const safeCards = cardRects || [];
    safeCards.forEach((rect, idx) => {
      const c = getBoxCenter(rect);
      const dist = Math.hypot(c.x - primaryCenter.x, c.y - primaryCenter.y);
      if (dist < 28) return; // Avoid duplicating primary column
      const delay = 45 + (idx % 6) * 44;
      columns.push({
        cx: c.x,
        cy: c.y,
        width: Math.max(58, Math.min(116, rect.width * 0.46)),
        startTime: 365 + delay,
        peakTime: 445 + delay,
        endTime: 900 + delay,
        isPrimary: false,
        burstSpawned: false,
        flashStrength: 0.68,
        seed: idx * 1.73 + 0.5,
      });
    });

    // Populate starry midnight indigo backdrop stars
    const skyStars: SkyStar[] = [];
    for (let i = 0; i < 68; i++) {
      skyStars.push({
        x: Math.random() * vw,
        y: Math.random() * vh * 0.76,
        size: 6 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        speed: 0.004 + Math.random() * 0.009,
        gold: i % 3 === 0,
      });
    }

    // Orbiting wisps pulled into the sky astrolabe during charge
    const ascentWisps: AscentWisp[] = [];
    for (let i = 0; i < 18; i++) {
      ascentWisps.push({
        angleOffset: (i / 18) * Math.PI * 2,
        orbitRadius: 72 + Math.random() * 125,
        swirlSpeed: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 1.6),
        size: 10 + Math.random() * 14,
        gold: i % 2 === 0,
      });
    }

    // Real stateful physics pools
    const sparks: CometSpark[] = [];
    const shards: MetallicShard[] = [];
    const dust: ShimmerDust[] = [];
    const sheenStreaks: SheenStreak[] = [];
    const shockwaves: ShockwaveRing[] = [];

    // Helper: spawn metallic celestial impact burst at a column base
    const spawnImpactBurst = (col: ImpactColumn, now: number) => {
      const mul = col.isPrimary ? 1.0 : 0.62;
      const sparkCount = Math.round(28 * mul);
      for (let i = 0; i < sparkCount; i++) {
        const ang = -Math.PI + (Math.random() - 0.5) * Math.PI * 1.9;
        const speed = (2.6 + Math.random() * 7.8) * (col.isPrimary ? 1.15 : 0.9);
        sparks.push({
          x: col.cx + (Math.random() - 0.5) * col.width * 0.5,
          y: col.cy + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - (1.8 + Math.random() * 3.2),
          gravity: 0.14 + Math.random() * 0.08,
          drag: 0.978,
          life: 0,
          maxLife: 460 + Math.random() * 440,
          size: (11 + Math.random() * 14) * mul,
          gold: i % 3 !== 0,
          trail: [],
        });
      }

      const shardCount = Math.round(14 * mul);
      for (let i = 0; i < shardCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = (2.2 + Math.random() * 6.4) * mul;
        shards.push({
          x: col.cx + (Math.random() - 0.5) * col.width * 0.35,
          y: col.cy + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 2.6,
          gravity: 0.18,
          drag: 0.982,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.28,
          life: 0,
          maxLife: 540 + Math.random() * 420,
          size: (14 + Math.random() * 16) * (col.isPrimary ? 1.0 : 0.8),
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.015 + Math.random() * 0.02,
        });
      }

      const dustCount = Math.round(24 * mul);
      for (let i = 0; i < dustCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = (0.7 + Math.random() * 3.4) * mul;
        dust.push({
          x: col.cx + (Math.random() - 0.5) * col.width * 0.8,
          y: col.cy + (Math.random() - 0.5) * 32,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.9,
          drag: 0.968,
          life: 0,
          maxLife: 620 + Math.random() * 520,
          size: 8 + Math.random() * 14,
          twinklePhase: Math.random() * Math.PI * 2,
          twinkleSpeed: 0.018 + Math.random() * 0.022,
          gold: i % 2 === 0,
        });
      }

      // Tilted geometric shockwave rings (outer bronze-steel + inner radiant gold)
      shockwaves.push({
        cx: col.cx,
        cy: col.cy,
        startTime: now,
        duration: col.isPrimary ? 560 : 440,
        startRx: col.width * 0.34,
        endRx: col.isPrimary ? 290 : 165,
        tilt: col.isPrimary ? -0.09 : (Math.random() - 0.5) * 0.16,
        squash: 0.32,
        rot: Math.random() * Math.PI,
        rotSpeed: 0.0014,
        gold: true,
        lineWidth: col.isPrimary ? 4.5 : 3.2,
        hasNotches: true,
      });

      shockwaves.push({
        cx: col.cx,
        cy: col.cy - 6,
        startTime: now + 38,
        duration: col.isPrimary ? 480 : 380,
        startRx: col.width * 0.24,
        endRx: col.isPrimary ? 210 : 120,
        tilt: col.isPrimary ? 0.11 : -0.1,
        squash: 0.42,
        rot: Math.random() * Math.PI,
        rotSpeed: -0.0021,
        gold: false,
        lineWidth: col.isPrimary ? 2.8 : 2.1,
        hasNotches: false,
      });
    };

    let rafId = 0;
    let startTs = performance.now();
    let prevTs = startTs;
    let lastRainTs = 0;
    let shakeEnergy = 0;
    let lastFlashAlpha = 0;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(8, now - prevTs));
      prevTs = now;

      if (elapsed >= durationMs) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // Spawn falling celestial comet rain & sheen streaks during trajectory/climax
      if (elapsed >= 320 && elapsed <= 920 && elapsed - lastRainTs > 26) {
        lastRainTs = elapsed;
        for (let k = 0; k < 2; k++) {
          const sx = sigilCenter.x + (Math.random() - 0.5) * Math.max(260, vw * 0.48);
          const sy = Math.max(-20, sigilCenter.y - 60 + Math.random() * 80);
          sparks.push({
            x: sx,
            y: sy,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 9 + Math.random() * 9.5,
            gravity: 0.2,
            drag: 0.996,
            life: 0,
            maxLife: 480 + Math.random() * 340,
            size: 11 + Math.random() * 11,
            gold: k % 2 === 0,
            trail: [],
          });
        }
        sheenStreaks.push({
          x: sigilCenter.x + (Math.random() - 0.5) * Math.max(280, vw * 0.52),
          y: -40 - Math.random() * 120,
          vy: 18 + Math.random() * 16,
          length: 90 + Math.random() * 140,
          width: 1.8 + Math.random() * 2.8,
          alpha: 0.55 + Math.random() * 0.35,
          life: 0,
          maxLife: 420 + Math.random() * 240,
          gold: Math.random() > 0.4,
        });
      }

      // Micro camera shake decay
      shakeEnergy *= Math.pow(0.86, dt / 16.67);
      const shakeX = shakeEnergy > 0.15 ? (Math.random() - 0.5) * 2 * shakeEnergy : 0;
      const shakeY = shakeEnergy > 0.15 ? (Math.random() - 0.5) * 2 * shakeEnergy : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop: Starry Midnight Indigo Sky Dim (source-over for Light UI)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 220);
      const dimOut = elapsed > 980 ? 1 - easeInOutCubic((elapsed - 980) / (durationMs - 980)) : 1;
      const dimAlpha = 0.72 * dimIn * dimOut;

      if (dimAlpha > 0.005) {
        const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
        skyGrad.addColorStop(0, `rgba(4, 8, 28, ${dimAlpha * 1.08})`);
        skyGrad.addColorStop(0.45, `rgba(11, 20, 56, ${dimAlpha * 0.96})`);
        skyGrad.addColorStop(1, `rgba(15, 23, 42, ${dimAlpha * 0.68})`);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-16, -16, vw + 32, vh + 32);

        // Subtle warm golden zenith aura around the astrolabe portal
        const zenithR = Math.max(vw, vh) * 0.46;
        const zenithGrad = ctx.createRadialGradient(
          sigilCenter.x,
          sigilCenter.y,
          10,
          sigilCenter.x,
          sigilCenter.y,
          zenithR
        );
        zenithGrad.addColorStop(0, `rgba(253, 224, 71, ${0.26 * dimAlpha})`);
        zenithGrad.addColorStop(0.32, `rgba(217, 119, 6, ${0.14 * dimAlpha})`);
        zenithGrad.addColorStop(0.7, `rgba(30, 58, 138, ${0.12 * dimAlpha})`);
        zenithGrad.addColorStop(1, 'rgba(4, 8, 28, 0)');
        ctx.fillStyle = zenithGrad;
        ctx.fillRect(-16, -16, vw + 32, vh + 32);

        // Twinkling celestial star field
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const s of skyStars) {
          const twinkle = 0.42 + 0.58 * Math.sin(elapsed * s.speed + s.phase);
          const a = dimIn * dimOut * twinkle * (s.gold ? 0.85 : 0.72);
          ctx.globalAlpha = a;
          const sprite = s.gold ? glintCross : silverCoreGlow;
          ctx.drawImage(sprite, s.x - s.size * 0.5, s.y - s.size * 0.5, s.size, s.size);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Ascent Comet Streak (0 - 380ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 410) {
        const ascentP = easeOutQuart(elapsed / 270);
        const fade = elapsed > 270 ? Math.max(0, 1 - (elapsed - 270) / 140) : 1;
        const headX = lerp(origin.x, sigilCenter.x, ascentP);
        const headY = lerp(origin.y, sigilCenter.y, ascentP) - Math.sin(ascentP * Math.PI) * 34;

        // Caster warm silver-gold ignition halo
        const casterSz = (72 + ascentP * 68) * fade;
        ctx.save();
        ctx.globalAlpha = 0.78 * fade;
        ctx.drawImage(
          celestialGlow,
          origin.x - casterSz * 0.5,
          origin.y - casterSz * 0.5,
          casterSz,
          casterSz
        );

        // Crisp bronze-gold comet ribbon (source-over first for light UI)
        ctx.strokeStyle = `rgba(180, 83, 9, ${0.65 * fade})`;
        ctx.lineWidth = 9 * fade;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.quadraticCurveTo(
          (origin.x + sigilCenter.x) * 0.5,
          (origin.y + sigilCenter.y) * 0.5 - 38,
          headX,
          headY
        );
        ctx.stroke();

        // Bright silver-white ascent core ('lighter')
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(255, 251, 235, ${0.95 * fade})`;
        ctx.lineWidth = 3.6 * fade;
        ctx.stroke();

        const orbSz = (48 + Math.sin(elapsed * 0.04) * 6) * fade;
        ctx.globalAlpha = 0.96 * fade;
        ctx.drawImage(silverCoreGlow, headX - orbSz * 0.5, headY - orbSz * 0.5, orbSz, orbSz);
        ctx.drawImage(wishingStar, headX - orbSz * 0.45, headY - orbSz * 0.45, orbSz * 0.9, orbSz * 0.9);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 1: Radiant Wishing-Star Sigil & Geometric Astrolabe (90 - 1340ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 80 && elapsed <= 1360) {
        const openP = easeOutCubic((elapsed - 80) / 260);
        const closeP = elapsed > 940 ? easeInCubic((elapsed - 940) / 420) : 0;
        const vis = clamp01(openP * (1 - closeP));
        const lockPulse =
          elapsed >= 340 && elapsed <= 520
            ? 1 + Math.sin(((elapsed - 340) / 180) * Math.PI) * 0.14
            : 1;
        const scale = (0.48 + 0.58 * openP + closeP * 0.18) * lockPulse;
        const astrolabeSz = 260 * scale;

        ctx.save();
        ctx.translate(sigilCenter.x, sigilCenter.y);

        // Perspective tilt makes the celestial portal hover like a sky halo
        ctx.save();
        ctx.scale(1.16, 0.48);

        // Outer bronze-gold portal glow (source-over)
        ctx.globalAlpha = 0.72 * vis;
        ctx.drawImage(
          celestialGlow,
          -astrolabeSz * 0.76,
          -astrolabeSz * 0.76,
          astrolabeSz * 1.52,
          astrolabeSz * 1.52
        );

        // Outer rotating astrolabe ring
        ctx.save();
        ctx.rotate(elapsed * 0.0011);
        ctx.globalAlpha = 0.94 * vis;
        ctx.drawImage(astrolabeSigil, -astrolabeSz * 0.5, -astrolabeSz * 0.5, astrolabeSz, astrolabeSz);
        ctx.restore();

        // Counter-rotating inner smaller astrolabe ring ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.rotate(-elapsed * 0.0022);
        const innerSz = astrolabeSz * 0.68;
        ctx.globalAlpha = 0.8 * vis;
        ctx.drawImage(astrolabeSigil, -innerSz * 0.5, -innerSz * 0.5, innerSz, innerSz);
        ctx.restore();

        ctx.restore(); // End tilted perspective plane

        // Upright radiant golden wishing-star sigil floating at the heart
        const starSz = 128 * scale * (1 + Math.sin(elapsed * 0.015) * 0.05);
        ctx.save();
        ctx.rotate(Math.sin(elapsed * 0.003) * 0.08);
        ctx.globalAlpha = 0.98 * vis;
        ctx.drawImage(wishingStar, -starSz * 0.5, -starSz * 0.5, starSz, starSz);
        ctx.restore();

        // Additive blinding glint cross at climax
        if (elapsed >= 280 && elapsed <= 960) {
          const gP = Math.sin(clamp01((elapsed - 280) / 680) * Math.PI);
          const glintSz = 160 + gP * 110;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.88 * gP;
          ctx.drawImage(glintCross, -glintSz * 0.5, -glintSz * 0.5, glintSz, glintSz);
          ctx.restore();
        }

        // Orbiting charge wisps converging toward the star before firing
        if (elapsed < 420) {
          const chargeT = clamp01((elapsed - 80) / 310);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const w of ascentWisps) {
            const dist = w.orbitRadius * (1 - easeInCubic(chargeT) * 0.86);
            const ang = w.angleOffset + chargeT * w.swirlSpeed;
            const wx = Math.cos(ang) * dist * 1.15;
            const wy = Math.sin(ang) * dist * 0.45;
            ctx.globalAlpha = (0.35 + 0.65 * chargeT) * vis;
            const sprite = w.gold ? celestialGlow : silverCoreGlow;
            ctx.drawImage(sprite, wx - w.size * 0.5, wy - w.size * 0.5, w.size, w.size);
          }
          ctx.restore();
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2 & 3: Staggered Colossal Vertical Judgment Light Shafts
      // ---------------------------------------------------------------------
      for (const col of columns) {
        if (elapsed < col.startTime || elapsed > col.endTime) continue;

        const riseDur = col.peakTime - col.startTime;
        const descentP = easeOutQuart((elapsed - col.startTime) / Math.max(40, riseDur));
        const holdEnd = col.endTime - 250;
        const fadeP = elapsed > holdEnd ? 1 - easeInCubic((elapsed - holdEnd) / 250) : 1;
        const pulse = 0.92 + 0.08 * Math.sin(elapsed * 0.055 + col.seed * 8);

        // Trigger impact burst, camera shake & hit-flash when beam pierces target
        if (!col.burstSpawned && elapsed >= col.peakTime - 16) {
          col.burstSpawned = true;
          spawnImpactBurst(col, elapsed);
          shakeEnergy = Math.max(shakeEnergy, col.isPrimary ? 10.5 : 5.2);
          lastFlashAlpha = Math.max(lastFlashAlpha, col.isPrimary ? 0.55 : 0.22);
        }

        const topY = sigilCenter.y - 24;
        const bottomY = col.cy + 16;
        const curBottomY = lerp(topY, bottomY, descentP);
        const beamH = Math.max(12, curBottomY - topY);
        const beamW = col.width * (0.72 + 0.34 * pulse) * (0.5 + 0.5 * fadeP);

        // PASS 1 (source-over): Rich dark bronze-gold outer shaft & slate-steel border
        ctx.save();
        ctx.globalAlpha = 0.88 * fadeP;
        ctx.drawImage(bronzeShaft, col.cx - beamW * 0.58, topY, beamW * 1.16, beamH);

        // Crisp dark-gold framing edge lines for unmistakable contrast on bright UI
        ctx.strokeStyle = `rgba(120, 53, 15, ${0.58 * fadeP})`;
        ctx.lineWidth = col.isPrimary ? 2.6 : 1.8;
        ctx.beginPath();
        ctx.moveTo(col.cx - beamW * 0.42, topY + 20);
        ctx.lineTo(col.cx - beamW * 0.42, curBottomY);
        ctx.moveTo(col.cx + beamW * 0.42, topY + 20);
        ctx.lineTo(col.cx + beamW * 0.42, curBottomY);
        ctx.stroke();
        ctx.restore();

        // PASS 2 ('lighter'): Blinding silver-gold core column & metallic sheen bands
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const coreGrad = ctx.createLinearGradient(col.cx - beamW * 0.3, 0, col.cx + beamW * 0.3, 0);
        coreGrad.addColorStop(0, 'rgba(253, 224, 71, 0)');
        coreGrad.addColorStop(0.28, `rgba(254, 240, 138, ${0.65 * fadeP})`);
        coreGrad.addColorStop(0.5, `rgba(255, 255, 255, ${0.98 * fadeP})`);
        coreGrad.addColorStop(0.72, `rgba(254, 240, 138, ${0.65 * fadeP})`);
        coreGrad.addColorStop(1, 'rgba(253, 224, 71, 0)');
        ctx.fillStyle = coreGrad;
        ctx.fillRect(col.cx - beamW * 0.32, topY, beamW * 0.64, beamH);

        // Sweeping helical gold-silver ribbon down the pillar
        ctx.strokeStyle = `rgba(255, 251, 235, ${0.72 * fadeP})`;
        ctx.lineWidth = col.isPrimary ? 2.8 : 1.8;
        ctx.beginPath();
        const steps = 16;
        for (let i = 0; i <= steps; i++) {
          const t = i / steps;
          const ry = lerp(topY + 12, curBottomY, t);
          const rx = col.cx + Math.sin(t * Math.PI * 3.5 - elapsed * 0.022 + col.seed) * beamW * 0.36;
          if (i === 0) ctx.moveTo(rx, ry);
          else ctx.lineTo(rx, ry);
        }
        ctx.stroke();

        // Impact base blinding silver-gold flare dome
        if (descentP > 0.72) {
          const impactBloom = (col.isPrimary ? 195 : 120) * pulse * fadeP;
          ctx.globalAlpha = 0.88 * fadeP;
          ctx.drawImage(
            celestialGlow,
            col.cx - impactBloom * 0.55,
            col.cy - impactBloom * 0.55,
            impactBloom * 1.1,
            impactBloom * 1.1
          );
          ctx.globalAlpha = 0.96 * fadeP;
          ctx.drawImage(
            silverCoreGlow,
            col.cx - impactBloom * 0.42,
            col.cy - impactBloom * 0.42,
            impactBloom * 0.84,
            impactBloom * 0.84
          );
          ctx.drawImage(
            glintCross,
            col.cx - impactBloom * 0.6,
            col.cy - impactBloom * 0.6,
            impactBloom * 1.2,
            impactBloom * 1.2
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Tilted Golden Geometric Shockwave Rings
      // ---------------------------------------------------------------------
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const ring = shockwaves[i];
        const age = elapsed - ring.startTime;
        if (age < 0) continue;
        if (age >= ring.duration) {
          shockwaves.splice(i, 1);
          continue;
        }
        const p = age / ring.duration;
        const ep = easeOutQuart(p);
        const rx = lerp(ring.startRx, ring.endRx, ep);
        const ry = rx * ring.squash;
        const alpha = (1 - p) * (1 - p * 0.35);

        ctx.save();
        ctx.translate(ring.cx, ring.cy);
        ctx.rotate(ring.tilt);

        // Dark antique bronze shadow rim for light UI contrast
        ctx.strokeStyle = `rgba(120, 53, 15, ${0.58 * alpha})`;
        ctx.lineWidth = (ring.lineWidth + 3.2) * (1 - p * 0.45);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Crisp metallic gold/silver inner stroke
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = ring.gold
          ? `rgba(254, 240, 138, ${0.95 * alpha})`
          : `rgba(226, 232, 240, ${0.92 * alpha})`;
        ctx.lineWidth = ring.lineWidth * (1 - p * 0.4);
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Geometric rotated diamond notches orbiting the expanding ring
        if (ring.hasNotches) {
          const rot = ring.rot + age * ring.rotSpeed;
          for (let n = 0; n < 4; n++) {
            const a = rot + (n * Math.PI) / 2;
            const nx = Math.cos(a) * rx;
            const ny = Math.sin(a) * ry;
            ctx.globalAlpha = alpha;
            const gs = 18 * (1 - p * 0.4);
            ctx.drawImage(glintCross, nx - gs * 0.5, ny - gs * 0.5, gs, gs);
          }
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Sheen Streaks (high-speed metallic vertical lines)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sheenStreaks.length - 1; i >= 0; i--) {
        const st = sheenStreaks[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          sheenStreaks.splice(i, 1);
          continue;
        }
        st.y += st.vy * (dt / 16.67);
        const p = st.life / st.maxLife;
        const a = st.alpha * (1 - p);
        const g = ctx.createLinearGradient(st.x, st.y - st.length, st.x, st.y);
        g.addColorStop(0, 'rgba(255, 255, 255, 0)');
        g.addColorStop(1, st.gold ? `rgba(253, 224, 71, ${a})` : `rgba(226, 232, 240, ${a})`);
        ctx.strokeStyle = g;
        ctx.lineWidth = st.width;
        ctx.beginPath();
        ctx.moveTo(st.x, st.y - st.length);
        ctx.lineTo(st.x, st.y);
        ctx.stroke();
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Stateful Physics: Comet Sparks (with velocity trails)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        const scaleDt = dt / 16.67;
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        sp.vx *= Math.pow(sp.drag, scaleDt);
        sp.vy = sp.vy * Math.pow(sp.drag, scaleDt) + sp.gravity * scaleDt;
        sp.x += sp.vx * scaleDt;
        sp.y += sp.vy * scaleDt;

        const p = sp.life / sp.maxLife;
        const a = 1 - p * p;

        if (sp.trail.length > 1) {
          ctx.strokeStyle = sp.gold
            ? `rgba(253, 224, 71, ${0.65 * a})`
            : `rgba(226, 232, 240, ${0.62 * a})`;
          ctx.lineWidth = Math.max(1, sp.size * 0.22 * a);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let t = 1; t < sp.trail.length; t++) {
            ctx.lineTo(sp.trail[t].x, sp.trail[t].y);
          }
          ctx.lineTo(sp.x, sp.y);
          ctx.stroke();
        }

        const sz = sp.size * (0.6 + 0.4 * a);
        ctx.globalAlpha = a;
        ctx.drawImage(sp.gold ? cometSpark : silverCoreGlow, sp.x - sz * 0.5, sp.y - sz * 0.5, sz, sz);
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Stateful Physics: Tumbling Metallic Shards (source-over crisp contrast)
      // ---------------------------------------------------------------------
      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.life += dt;
        if (sh.life >= sh.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        const scaleDt = dt / 16.67;
        sh.vx *= Math.pow(sh.drag, scaleDt);
        sh.vy = sh.vy * Math.pow(sh.drag, scaleDt) + sh.gravity * scaleDt;
        sh.x += sh.vx * scaleDt;
        sh.y += sh.vy * scaleDt;
        sh.rot += sh.rotSpeed * scaleDt;

        const p = sh.life / sh.maxLife;
        const a = 1 - p * p;
        const flipX = Math.max(0.24, Math.abs(Math.cos(elapsed * sh.flipSpeed + sh.flipPhase)));

        ctx.save();
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.scale(flipX, 1);
        ctx.globalAlpha = a;
        ctx.drawImage(metallicShard, -sh.size * 0.5, -sh.size * 0.5, sh.size, sh.size);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Physics: Shimmering Silver-Gold Dust
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = dust.length - 1; i >= 0; i--) {
        const d = dust[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          dust.splice(i, 1);
          continue;
        }
        const scaleDt = dt / 16.67;
        d.vx *= Math.pow(d.drag, scaleDt);
        d.vy *= Math.pow(d.drag, scaleDt);
        d.x += d.vx * scaleDt;
        d.y += d.vy * scaleDt;

        const p = d.life / d.maxLife;
        const twinkle = 0.45 + 0.55 * Math.sin(elapsed * d.twinkleSpeed + d.twinklePhase);
        const a = (1 - p) * twinkle;
        ctx.globalAlpha = a;
        const sprite = d.gold ? glintCross : silverCoreGlow;
        const sz = d.size * (0.75 + 0.35 * twinkle);
        ctx.drawImage(sprite, d.x - sz * 0.5, d.y - sz * 0.5, sz, sz);
      }
      ctx.restore();

      ctx.restore(); // End camera shake transform

      // Crisp warm-gold hit-flash overlay
      if (lastFlashAlpha > 0.01) {
        const flashGrad = ctx.createRadialGradient(
          primaryCenter.x,
          primaryCenter.y,
          12,
          primaryCenter.x,
          primaryCenter.y,
          Math.max(vw, vh) * 0.65
        );
        flashGrad.addColorStop(0, `rgba(255, 251, 235, ${lastFlashAlpha})`);
        flashGrad.addColorStop(0.45, `rgba(254, 240, 138, ${lastFlashAlpha * 0.55})`);
        flashGrad.addColorStop(1, 'rgba(255, 251, 235, 0)');
        ctx.fillStyle = flashGrad;
        ctx.fillRect(0, 0, vw, vh);
        lastFlashAlpha *= Math.pow(0.76, dt / 16.67);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};
