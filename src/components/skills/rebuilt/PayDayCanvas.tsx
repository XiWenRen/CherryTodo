import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeDust {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  phase: number;
  bright: boolean;
}

interface KobanCoin {
  phase: 'pending' | 'flight' | 'bounce' | 'done';
  launchDelay: number;
  flightDur: number;
  flightElapsed: number;
  // Curved trajectory control points
  p0: Point;
  p1: Point;
  p2: Point;
  // Current kinematic state
  x: number;
  y: number;
  vx: number;
  vy: number;
  prevX: number;
  prevY: number;
  angle: number;
  spinSpeed: number;
  flipAngle: number;
  flipSpeed: number;
  scale: number;
  // Bounce / surface physics
  floorY: number;
  bounces: number;
  maxBounces: number;
  restitution: number;
  gravity: number;
  life: number;
  maxLife: number;
  cardIdx: number;
  trail: Point[];
  sheenOffset: number;
}

interface ChimeRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  startSize: number;
  endSize: number;
  alpha: number;
  rot: number;
}

interface CrossFlare {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
}

interface GoldDustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  gravity: number;
  bright: boolean;
  trail: Point[];
}

interface GleamStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rot: number;
  rotSpeed: number;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Bakers (ZERO shadowBlur)
// ---------------------------------------------------------------------------

function traceKobanPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, rx: number, ry: number) {
  ctx.beginPath();
  // Classic Edo Koban silhouette: tall rounded oval with subtly squared shoulders
  ctx.moveTo(cx, cy - ry);
  ctx.bezierCurveTo(cx + rx * 0.88, cy - ry, cx + rx, cy - ry * 0.56, cx + rx, cy);
  ctx.bezierCurveTo(cx + rx, cy + ry * 0.56, cx + rx * 0.88, cy + ry, cx, cy + ry);
  ctx.bezierCurveTo(cx - rx * 0.88, cy + ry, cx - rx, cy + ry * 0.56, cx - rx, cy);
  ctx.bezierCurveTo(cx - rx, cy - ry * 0.56, cx - rx * 0.88, cy - ry, cx, cy - ry);
  ctx.closePath();
}

function createKobanCoinSprite(width: number, height: number, isBack: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const cy = height * 0.5;
  const rx = width * 0.42;
  const ry = height * 0.45;

  // 1. Dark bronze outer shadow rim (crisp contrast on light UI)
  traceKobanPath(ctx, cx, cy + 1.5, rx + 2.2, ry + 2.2);
  ctx.fillStyle = '#4A2506';
  ctx.fill();

  // 2. Beveled antique bronze rim
  traceKobanPath(ctx, cx, cy, rx + 1.0, ry + 1.0);
  const rimGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  rimGrad.addColorStop(0, '#FFF1A8');
  rimGrad.addColorStop(0.28, '#D98E14');
  rimGrad.addColorStop(0.65, '#8A4809');
  rimGrad.addColorStop(1, '#5C2E06');
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // 3. Main metallic gold face
  traceKobanPath(ctx, cx, cy, rx * 0.88, ry * 0.90);
  const faceGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  if (isBack) {
    faceGrad.addColorStop(0, '#F5C443');
    faceGrad.addColorStop(0.32, '#C88412');
    faceGrad.addColorStop(0.7, '#995709');
    faceGrad.addColorStop(1, '#6A3606');
  } else {
    faceGrad.addColorStop(0, '#FFF6BE');
    faceGrad.addColorStop(0.22, '#F7C948');
    faceGrad.addColorStop(0.55, '#D48A10');
    faceGrad.addColorStop(0.86, '#9B540A');
    faceGrad.addColorStop(1, '#713A07');
  }
  ctx.fillStyle = faceGrad;
  ctx.fill();

  // Clip interior details to the coin face
  ctx.save();
  traceKobanPath(ctx, cx, cy, rx * 0.86, ry * 0.88);
  ctx.clip();

  // 4. Horizontal goza-me (authentic Koban engraved bamboo-mat ridges)
  ctx.lineWidth = Math.max(0.8, width * 0.016);
  for (let y = cy - ry * 0.82; y <= cy + ry * 0.82; y += height * 0.055) {
    ctx.strokeStyle = isBack ? 'rgba(92, 46, 6, 0.24)' : 'rgba(120, 62, 8, 0.26)';
    ctx.beginPath();
    ctx.moveTo(cx - rx, y);
    ctx.lineTo(cx + rx, y);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 248, 200, 0.26)';
    ctx.beginPath();
    ctx.moveTo(cx - rx, y + 1);
    ctx.lineTo(cx + rx, y + 1);
    ctx.stroke();
  }

  // 5. Recessed inner oval border ring
  traceKobanPath(ctx, cx, cy, rx * 0.68, ry * 0.72);
  ctx.strokeStyle = 'rgba(92, 46, 6, 0.58)';
  ctx.lineWidth = Math.max(1.2, width * 0.024);
  ctx.stroke();

  if (!isBack) {
    // Front face embossed stamps: upper seal + center vertical calligraphy bar + lower seal
    const drawSeal = (sx: number, sy: number, sw: number, sh: number) => {
      ctx.fillStyle = 'rgba(110, 56, 8, 0.34)';
      ctx.strokeStyle = 'rgba(74, 37, 6, 0.62)';
      ctx.lineWidth = 1;
      ctx.fillRect(sx - sw * 0.5, sy - sh * 0.5, sw, sh);
      ctx.strokeRect(sx - sw * 0.5, sy - sh * 0.5, sw, sh);
      // Inner gold highlight tick
      ctx.strokeStyle = 'rgba(255, 244, 180, 0.45)';
      ctx.beginPath();
      ctx.moveTo(sx - sw * 0.28, sy - sh * 0.12);
      ctx.lineTo(sx + sw * 0.28, sy - sh * 0.12);
      ctx.moveTo(sx, sy - sh * 0.3);
      ctx.lineTo(sx, sy + sh * 0.3);
      ctx.stroke();
    };

    drawSeal(cx, cy - ry * 0.44, rx * 0.44, ry * 0.22);
    drawSeal(cx, cy + ry * 0.44, rx * 0.44, ry * 0.22);

    // Central raised oval ridge & emblem
    ctx.fillStyle = 'rgba(255, 242, 168, 0.42)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx * 0.24, ry * 0.24, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(92, 46, 6, 0.68)';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    // Inner cross-stroke mark
    ctx.strokeStyle = 'rgba(84, 42, 6, 0.72)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx - rx * 0.12, cy - ry * 0.05);
    ctx.lineTo(cx + rx * 0.12, cy - ry * 0.05);
    ctx.moveTo(cx, cy - ry * 0.14);
    ctx.lineTo(cx, cy + ry * 0.14);
    ctx.stroke();
  } else {
    // Reverse face: authentic mint mark square & hammered seal
    const sw = rx * 0.46;
    const sh = ry * 0.34;
    ctx.fillStyle = 'rgba(78, 38, 6, 0.36)';
    ctx.strokeStyle = 'rgba(74, 37, 6, 0.65)';
    ctx.lineWidth = 1.2;
    ctx.fillRect(cx - sw * 0.5, cy - sh * 0.5, sw, sh);
    ctx.strokeRect(cx - sw * 0.5, cy - sh * 0.5, sw, sh);

    // Subtle engraved floral/diamond mint stamp
    ctx.strokeStyle = 'rgba(255, 234, 150, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy - sh * 0.32);
    ctx.lineTo(cx + sw * 0.28, cy);
    ctx.lineTo(cx, cy + sh * 0.32);
    ctx.lineTo(cx - sw * 0.28, cy);
    ctx.closePath();
    ctx.stroke();
  }

  // 6. Diagonal polished specular sheen band
  const sheenGrad = ctx.createLinearGradient(cx - rx, cy - ry, cx + rx, cy + ry);
  sheenGrad.addColorStop(0, 'rgba(255, 255, 240, 0)');
  sheenGrad.addColorStop(0.28, 'rgba(255, 253, 224, 0.58)');
  sheenGrad.addColorStop(0.39, 'rgba(255, 255, 255, 0.85)');
  sheenGrad.addColorStop(0.49, 'rgba(255, 248, 200, 0.22)');
  sheenGrad.addColorStop(1, 'rgba(255, 248, 200, 0)');
  ctx.fillStyle = sheenGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.restore();

  // 7. Crisp bright upper-left highlight arc
  ctx.save();
  traceKobanPath(ctx, cx, cy, rx * 0.9, ry * 0.91);
  ctx.strokeStyle = 'rgba(255, 252, 220, 0.55)';
  ctx.lineWidth = 1.1;
  ctx.stroke();
  ctx.restore();

  return c;
}

function createKobanEdgeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const ry = height * 0.46;
  const edgeW = Math.max(4, width * 0.56);

  // Dark bronze border
  ctx.fillStyle = '#4A2506';
  ctx.beginPath();
  ctx.roundRect(cx - edgeW * 0.5 - 1, height * 0.5 - ry - 1, edgeW + 2, ry * 2 + 2, edgeW * 0.45);
  ctx.fill();

  // Metallic vertical sheen gradient
  const grad = ctx.createLinearGradient(0, height * 0.5 - ry, 0, height * 0.5 + ry);
  grad.addColorStop(0, '#FFF6C2');
  grad.addColorStop(0.24, '#F5B928');
  grad.addColorStop(0.55, '#9A5609');
  grad.addColorStop(0.8, '#E09D1B');
  grad.addColorStop(1, '#5C2E06');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(cx - edgeW * 0.5, height * 0.5 - ry, edgeW, ry * 2, edgeW * 0.4);
  ctx.fill();

  // Bright center ridge highlight
  ctx.fillStyle = 'rgba(255, 252, 224, 0.7)';
  ctx.fillRect(cx - 1, height * 0.5 - ry * 0.78, 2, ry * 1.56);

  return c;
}

function createGoldHaloSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(245, 178, 36, 0.72)');
  g.addColorStop(0.35, 'rgba(196, 114, 12, 0.46)');
  g.addColorStop(0.7, 'rgba(120, 56, 8, 0.22)');
  g.addColorStop(1, 'rgba(92, 42, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGlintCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 250, 0.98)');
  g.addColorStop(0.22, 'rgba(255, 238, 138, 0.85)');
  g.addColorStop(0.55, 'rgba(245, 166, 35, 0.42)');
  g.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrossFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft warm bloom behind rays
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.34);
  glow.addColorStop(0, 'rgba(255, 252, 225, 0.95)');
  glow.addColorStop(0.35, 'rgba(250, 204, 21, 0.58)');
  glow.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const drawRay = (angle: number, len: number, width: number, fill: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, -len);
    ctx.quadraticCurveTo(width, -width, len * 0.08, 0);
    ctx.quadraticCurveTo(width, width, 0, len);
    ctx.quadraticCurveTo(-width, width, -len * 0.08, 0);
    ctx.quadraticCurveTo(-width, -width, 0, -len);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Secondary diagonal gold accent rays
  for (let i = 0; i < 4; i++) {
    drawRay(Math.PI * 0.25 + i * Math.PI * 0.5, size * 0.24, size * 0.025, 'rgba(245, 178, 36, 0.72)');
  }
  // Primary tall warm-gold cross rays
  for (let i = 0; i < 2; i++) {
    drawRay(i * Math.PI * 0.5, size * 0.48, size * 0.042, 'rgba(253, 224, 71, 0.92)');
  }
  // Crisp white-hot inner cross rays
  for (let i = 0; i < 2; i++) {
    drawRay(i * Math.PI * 0.5, size * 0.36, size * 0.022, 'rgba(255, 255, 248, 0.98)');
  }

  return c;
}

function createChimeRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.54, r, r, r * 0.98);
  g.addColorStop(0, 'rgba(217, 119, 6, 0)');
  g.addColorStop(0.32, 'rgba(138, 72, 9, 0.46)');
  g.addColorStop(0.52, 'rgba(245, 185, 42, 0.88)');
  g.addColorStop(0.66, 'rgba(255, 250, 210, 0.96)');
  g.addColorStop(0.82, 'rgba(217, 130, 14, 0.52)');
  g.addColorStop(1, 'rgba(120, 56, 8, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGleamStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawStar = (outer: number, inner: number, color: string) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const rad = i % 2 === 0 ? outer : inner;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  drawStar(size * 0.46, size * 0.1, 'rgba(217, 119, 6, 0.72)');
  drawStar(size * 0.38, size * 0.08, 'rgba(253, 224, 71, 0.94)');
  drawStar(size * 0.25, size * 0.05, 'rgba(255, 255, 248, 0.98)');
  return c;
}

function createGoldDustSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 244, 172, 0.95)');
  g.addColorStop(0.45, 'rgba(217, 138, 16, 0.65)');
  g.addColorStop(0.8, 'rgba(138, 72, 9, 0.24)');
  g.addColorStop(1, 'rgba(120, 56, 8, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Geometry & Easing Helpers
// ---------------------------------------------------------------------------
function evalQuad(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function getFallbackTargets(target: RectBox, cardRects: RectBox[]): RectBox[] {
  const valid = cardRects.filter((r) => r.width > 8 && r.height > 8);
  if (valid.length > 0) return valid;
  return [
    target.width > 8 && target.height > 8
      ? target
      : { x: window.innerWidth * 0.45, y: window.innerHeight * 0.35, width: 220, height: 110 },
  ];
}

// ---------------------------------------------------------------------------
// PayDayCanvas — 聚宝功 / Pay Day (normal_payday, signature: 喵喵)
// ---------------------------------------------------------------------------
export const PayDayCanvas: React.FC<SkillCanvasProps> = ({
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 9 procedural offscreen sprites (zero runtime shadowBlur)
    const kobanFrontSprite = createKobanCoinSprite(64, 96, false);
    const kobanBackSprite = createKobanCoinSprite(64, 96, true);
    const kobanEdgeSprite = createKobanEdgeSprite(16, 96);
    const goldHaloSprite = createGoldHaloSprite(128);
    const glintCoreSprite = createGlintCoreSprite(96);
    const crossFlareSprite = createCrossFlareSprite(128);
    const chimeRingSprite = createChimeRingSprite(160);
    const gleamStarSprite = createGleamStarSprite(48);
    const goldDustSprite = createGoldDustSprite(32);

    const targets = getFallbackTargets(target, cardRects);
    const primaryTarget = targets[0];
    const primaryCenter: Point = {
      x: primaryTarget.x + primaryTarget.width * 0.5,
      y: primaryTarget.y + primaryTarget.height * 0.5,
    };

    const aimDx = primaryCenter.x - origin.x;
    const aimDy = primaryCenter.y - origin.y;
    const aimAngle = Math.atan2(aimDy, aimDx);

    // Compute per-card flash heat (0..1) for crisp warm light-UI impact feedback
    const cardFlash: number[] = targets.map(() => 0);

    // -----------------------------------------------------------------------
    // Initialize Angle 1: Swirling gold dust around Meowth's forehead amulet
    // -----------------------------------------------------------------------
    const chargeDust: ChargeDust[] = [];
    for (let i = 0; i < 28; i++) {
      chargeDust.push({
        angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.3,
        startDist: 42 + Math.random() * 68,
        swirlSpeed: (2.6 + Math.random() * 2.2) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.72 + Math.random() * 0.28,
        size: 10 + Math.random() * 14,
        phase: Math.random() * Math.PI * 2,
        bright: i % 3 === 0,
      });
    }

    // -----------------------------------------------------------------------
    // Initialize Angle 2: Fan barrage of 36 tumbling metallic Koban coins
    // -----------------------------------------------------------------------
    const COIN_COUNT = 36;
    const coins: KobanCoin[] = [];
    for (let i = 0; i < COIN_COUNT; i++) {
      const cardIdx = i % targets.length;
      const rect = targets[cardIdx];

      // Spread impact point cleanly across the card's face
      const hitX = rect.x + rect.width * (0.14 + Math.random() * 0.72);
      const hitY = rect.y + rect.height * (0.28 + Math.random() * 0.52);

      // Floor plane for realistic bounce: card lower edge or slightly below
      const floorY = Math.min(h - 18, rect.y + rect.height * (0.86 + Math.random() * 0.16));

      // Fan arc control point bowed upward & fanned laterally
      const fanSpread = ((i / (COIN_COUNT - 1)) - 0.5) * 2.0; // -1 .. +1
      const midX = (origin.x + hitX) * 0.5 + fanSpread * 85 + (Math.random() - 0.5) * 44;
      const arcLift = 95 + Math.abs(fanSpread) * 65 + Math.random() * 90;
      const midY = Math.min(origin.y, hitY) - arcLift;

      // Slight stagger so barrage sweeps dramatically across 160-440ms launch window
      const waveT = i / (COIN_COUNT - 1);
      const launchDelay = 155 + waveT * 255 + Math.random() * 35;
      const flightDur = 215 + Math.random() * 95;

      coins.push({
        phase: 'pending',
        launchDelay,
        flightDur,
        flightElapsed: 0,
        p0: {
          x: origin.x + (Math.random() - 0.5) * 16,
          y: origin.y - 12 + (Math.random() - 0.5) * 14,
        },
        p1: { x: midX, y: midY },
        p2: { x: hitX, y: hitY },
        x: origin.x,
        y: origin.y,
        vx: 0,
        vy: 0,
        prevX: origin.x,
        prevY: origin.y,
        angle: aimAngle + (Math.random() - 0.5) * 0.8,
        spinSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.011 + Math.random() * 0.012),
        flipAngle: Math.random() * Math.PI * 2,
        flipSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.02 + Math.random() * 0.018),
        scale: 0.34 + Math.random() * 0.14,
        floorY,
        bounces: 0,
        maxBounces: 2 + (i % 2),
        restitution: 0.44 + Math.random() * 0.14,
        gravity: 0.042 + Math.random() * 0.012,
        life: 0,
        maxLife: 620 + Math.random() * 240,
        cardIdx,
        trail: [],
        sheenOffset: Math.random() * Math.PI * 2,
      });
    }

    // Dynamic FX pools
    const chimeRings: ChimeRing[] = [];
    const crossFlares: CrossFlare[] = [];
    const dustParticles: GoldDustParticle[] = [];
    const gleamStars: GleamStar[] = [];

    let castFlashSpawned = false;
    let totalImpacts = 0;
    let shakePower = 0;

    const spawnImpactBurst = (x: number, y: number, cardIdx: number, strong: boolean) => {
      totalImpacts += 1;
      cardFlash[cardIdx] = Math.min(1, cardFlash[cardIdx] + (strong ? 0.55 : 0.28));
      if (strong) {
        shakePower = Math.min(5.5, shakePower + 1.45);
      }

      // Chime ring
      if (strong || totalImpacts % 2 === 0) {
        chimeRings.push({
          x,
          y,
          life: 0,
          maxLife: strong ? 340 : 250,
          startSize: strong ? 18 : 12,
          endSize: strong ? 112 : 74,
          alpha: strong ? 0.92 : 0.68,
          rot: Math.random() * Math.PI * 2,
        });
      }

      // Crisp cross-flare star
      crossFlares.push({
        x,
        y,
        life: 0,
        maxLife: strong ? 240 : 175,
        size: strong ? 54 + Math.random() * 20 : 34 + Math.random() * 14,
        rot: Math.random() * Math.PI * 0.5,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * 0.004,
        alpha: strong ? 0.96 : 0.78,
      });

      // Scattered gold dust
      const dustCount = strong ? 6 : 3;
      for (let d = 0; d < dustCount; d++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.08 + Math.random() * 0.26;
        dustParticles.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.14,
          life: 0,
          maxLife: 280 + Math.random() * 260,
          size: 8 + Math.random() * 11,
          drag: 0.965,
          gravity: 0.00055,
          bright: d % 2 === 0,
          trail: [{ x, y }],
        });
      }

      // Sparkling 4-point gleam stars
      const starCount = strong ? 3 : 2;
      for (let s = 0; s < starCount; s++) {
        const a = -Math.PI * 0.85 + Math.random() * Math.PI * 1.7;
        const spd = 0.05 + Math.random() * 0.18;
        gleamStars.push({
          x: x + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.08,
          life: 0,
          maxLife: 380 + Math.random() * 340,
          size: 12 + Math.random() * 16,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 0.5,
          rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.003 + Math.random() * 0.004),
        });
      }
    };

    const startTs = performance.now();
    let lastTs = startTs;
    let rafId = 0;

    const renderFrame = (ts: number) => {
      const elapsed = ts - startTs;
      const dt = Math.min(50, Math.max(1, ts - lastTs));
      lastTs = ts;

      ctx.clearRect(0, 0, w, h);

      // Decay camera shake
      shakePower *= Math.pow(0.84, dt / 16);
      const sx = shakePower > 0.15 ? (Math.random() - 0.5) * shakePower * 2 : 0;
      const sy = shakePower > 0.15 ? (Math.random() - 0.5) * shakePower * 2 : 0;

      ctx.save();
      ctx.translate(sx, sy);

      // ---------------------------------------------------------------------
      // Subtle Warm Amber-Bronze Backdrop Vignette (light UI contrast anchor)
      // ---------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 160);
      const dimOut = clamp01((durationMs - elapsed) / 360);
      const dimEnv = dimIn * dimOut;
      if (dimEnv > 0.01) {
        const bgGrad = ctx.createRadialGradient(
          origin.x,
          origin.y,
          30,
          origin.x,
          origin.y,
          Math.max(w, h) * 0.78
        );
        bgGrad.addColorStop(0, `rgba(120, 62, 8, ${0.12 * dimEnv})`);
        bgGrad.addColorStop(0.55, `rgba(68, 34, 6, ${0.09 * dimEnv})`);
        bgGrad.addColorStop(1, `rgba(42, 20, 4, ${0.16 * dimEnv})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-10, -10, w + 20, h + 20);
      }

      // ---------------------------------------------------------------------
      // Warm Impact Wash on Struck Cards (source-over amber -> crisp gold rim)
      // ---------------------------------------------------------------------
      for (let i = 0; i < targets.length; i++) {
        cardFlash[i] = Math.max(0, cardFlash[i] - dt * 0.0022);
        const f = cardFlash[i];
        if (f > 0.02) {
          const r = targets[i];
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(217, 138, 16, ${f * 0.16})`;
          ctx.strokeStyle = `rgba(154, 82, 8, ${f * 0.58})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(r.x - 2, r.y - 2, r.width + 4, r.height + 4, 12);
          ctx.fill();
          ctx.stroke();

          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(255, 240, 150, ${f * 0.65})`;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.roundRect(r.x, r.y, r.width, r.height, 10);
          ctx.stroke();
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge — Meowth's Forehead Koban Amulet Gleam
      // ---------------------------------------------------------------------
      if (elapsed <= 390) {
        const chargeP = clamp01(elapsed / 190);
        const chargeFade = elapsed > 230 ? clamp01(1 - (elapsed - 230) / 160) : 1;
        const amuletX = origin.x;
        const amuletY = origin.y - 14;

        // Warm amber-bronze backing halo (source-over for light UI visibility)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const haloSz = 96 + chargeP * 88;
        ctx.globalAlpha = (0.45 + 0.45 * chargeP) * chargeFade;
        ctx.drawImage(goldHaloSprite, amuletX - haloSz * 0.5, amuletY - haloSz * 0.5, haloSz, haloSz);

        // Swirling gold dust pulled inward
        for (const d of chargeDust) {
          const dist = Math.max(4, d.startDist * (1 - chargeP * d.pullSpeed));
          const ang = d.angle + chargeP * d.swirlSpeed;
          const dx = amuletX + Math.cos(ang) * dist;
          const dy = amuletY + Math.sin(ang) * dist;
          const sz = d.size * (0.55 + 0.5 * chargeP);
          ctx.globalAlpha = (0.55 + 0.4 * Math.sin(elapsed * 0.02 + d.phase)) * chargeFade;
          ctx.drawImage(goldDustSprite, dx - sz * 0.5, dy - sz * 0.5, sz, sz);
        }

        // Emerging upright Koban amulet icon gleaming brightly
        const amuletScale = (0.42 + easeOutCubic(chargeP) * 0.28) * (elapsed > 230 ? 0.9 + (1 - chargeFade) * 0.45 : 1);
        const aw = 64 * amuletScale;
        const ah = 96 * amuletScale;
        ctx.globalAlpha = clamp01(chargeP * 1.6) * chargeFade;
        ctx.drawImage(kobanFrontSprite, amuletX - aw * 0.5, amuletY - ah * 0.5, aw, ah);
        ctx.restore();

        // Lighter specular cross-flare burst on amulet
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreSz = 52 + chargeP * 68;
        ctx.globalAlpha = chargeP * 0.88 * chargeFade;
        ctx.drawImage(glintCoreSprite, amuletX - coreSz * 0.5, amuletY - coreSz * 0.5, coreSz, coreSz);

        const flareSz = 58 + Math.sin(chargeP * Math.PI) * 96;
        ctx.translate(amuletX, amuletY - ah * 0.14);
        ctx.rotate(elapsed * 0.004);
        ctx.globalAlpha = Math.sin(clamp01(elapsed / 290) * Math.PI) * 0.98;
        ctx.drawImage(crossFlareSprite, -flareSz * 0.5, -flareSz * 0.5, flareSz, flareSz);
        ctx.restore();

        if (!castFlashSpawned && elapsed >= 155) {
          castFlashSpawned = true;
          chimeRings.push({
            x: amuletX,
            y: amuletY,
            life: 0,
            maxLife: 320,
            startSize: 22,
            endSize: 158,
            alpha: 0.92,
            rot: 0,
          });
          crossFlares.push({
            x: amuletX,
            y: amuletY,
            life: 0,
            maxLife: 240,
            size: 108,
            rot: 0.15,
            rotSpeed: 0.005,
            alpha: 0.95,
          });
        }
      }

      // ---------------------------------------------------------------------
      // Angle 2 & 3: Update 36 Koban Coins (Curved Flight -> Gravity Bounce)
      // ---------------------------------------------------------------------
      for (const coin of coins) {
        if (coin.phase === 'pending') {
          if (elapsed >= coin.launchDelay) {
            coin.phase = 'flight';
            coin.flightElapsed = elapsed - coin.launchDelay;
            coin.x = coin.p0.x;
            coin.y = coin.p0.y;
            coin.prevX = coin.x;
            coin.prevY = coin.y;
            coin.trail = [{ x: coin.x, y: coin.y }];
          }
          continue;
        }

        if (coin.phase === 'flight') {
          coin.flightElapsed += dt;
          const t = clamp01(coin.flightElapsed / coin.flightDur);
          const pos = evalQuad(coin.p0, coin.p1, coin.p2, t);
          coin.prevX = coin.x;
          coin.prevY = coin.y;
          coin.x = pos.x;
          coin.y = pos.y;
          coin.vx = (coin.x - coin.prevX) / Math.max(1, dt);
          coin.vy = (coin.y - coin.prevY) / Math.max(1, dt);
          coin.angle += coin.spinSpeed * dt;
          coin.flipAngle += coin.flipSpeed * dt;

          coin.trail.push({ x: coin.x, y: coin.y });
          if (coin.trail.length > 10) coin.trail.shift();

          if (t >= 1) {
            coin.phase = 'bounce';
            coin.life = 0;
            // Realistic impact deflection velocity
            coin.vx = (Math.random() - 0.5) * 0.24 + coin.vx * 0.28;
            coin.vy = -(0.2 + Math.random() * 0.16);
            coin.spinSpeed = (Math.random() > 0.5 ? 1 : -1) * (0.012 + Math.random() * 0.014);
            coin.flipSpeed = (Math.random() > 0.5 ? 1 : -1) * (0.022 + Math.random() * 0.018);
            coin.bounces = 1;
            spawnImpactBurst(coin.x, coin.y, coin.cardIdx, totalImpacts % 3 === 0);
          }
          continue;
        }

        if (coin.phase === 'bounce') {
          coin.life += dt;
          coin.prevX = coin.x;
          coin.prevY = coin.y;
          coin.vy += coin.gravity * (dt / 16);
          coin.x += coin.vx * dt;
          coin.y += coin.vy * dt;
          coin.angle += coin.spinSpeed * dt;
          coin.flipAngle += coin.flipSpeed * dt;

          coin.trail.push({ x: coin.x, y: coin.y });
          if (coin.trail.length > 6) coin.trail.shift();

          if (coin.y >= coin.floorY && coin.vy > 0) {
            coin.y = coin.floorY;
            if (coin.bounces < coin.maxBounces) {
              coin.bounces += 1;
              coin.vy = -coin.vy * coin.restitution;
              coin.vx *= 0.78;
              coin.spinSpeed *= 0.76;
              coin.flipSpeed *= 0.78;

              // Subtle secondary bounce sparkle & dust
              gleamStars.push({
                x: coin.x,
                y: coin.y,
                vx: (Math.random() - 0.5) * 0.08,
                vy: -0.06 - Math.random() * 0.08,
                life: 0,
                maxLife: 240 + Math.random() * 140,
                size: 10 + Math.random() * 10,
                phase: Math.random() * Math.PI * 2,
                rot: 0,
                rotSpeed: 0.005,
              });
              dustParticles.push({
                x: coin.x,
                y: coin.y,
                vx: (Math.random() - 0.5) * 0.14,
                vy: -0.08 - Math.random() * 0.08,
                life: 0,
                maxLife: 220,
                size: 8 + Math.random() * 6,
                drag: 0.95,
                gravity: 0.0004,
                bright: true,
                trail: [{ x: coin.x, y: coin.y }],
              });
            } else {
              coin.vy = 0;
              coin.vx *= 0.86;
              coin.spinSpeed *= 0.82;
              coin.flipSpeed *= 0.82;
            }
          }

          if (coin.life >= coin.maxLife) {
            coin.phase = 'done';
          }
        }
      }

      // ---------------------------------------------------------------------
      // Pass A: Golden Ribbon Trails (source-over amber-bronze backing first!)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const coin of coins) {
        if ((coin.phase !== 'flight' && coin.phase !== 'bounce') || coin.trail.length < 2) continue;
        const fade = coin.phase === 'bounce' ? clamp01(1 - coin.life / coin.maxLife) * 0.65 : 1;
        for (let i = 1; i < coin.trail.length; i++) {
          const segT = i / coin.trail.length;
          ctx.strokeStyle = `rgba(180, 102, 10, ${segT * 0.56 * fade})`;
          ctx.lineWidth = (coin.phase === 'flight' ? 6.5 : 3.2) * segT;
          ctx.beginPath();
          ctx.moveTo(coin.trail[i - 1].x, coin.trail[i - 1].y);
          ctx.lineTo(coin.trail[i].x, coin.trail[i].y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // Lighter inner golden ribbon highlight
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (const coin of coins) {
        if ((coin.phase !== 'flight' && coin.phase !== 'bounce') || coin.trail.length < 2) continue;
        const fade = coin.phase === 'bounce' ? clamp01(1 - coin.life / coin.maxLife) * 0.6 : 1;
        for (let i = 1; i < coin.trail.length; i++) {
          const segT = i / coin.trail.length;
          ctx.strokeStyle = `rgba(255, 232, 128, ${segT * 0.72 * fade})`;
          ctx.lineWidth = (coin.phase === 'flight' ? 2.6 : 1.3) * segT;
          ctx.beginPath();
          ctx.moveTo(coin.trail[i - 1].x, coin.trail[i - 1].y);
          ctx.lineTo(coin.trail[i].x, coin.trail[i].y);
          ctx.stroke();
        }
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Pass B: Render Metallic Koban Coins (source-over bodies + 3D flip!)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (const coin of coins) {
        if (coin.phase !== 'flight' && coin.phase !== 'bounce') continue;
        const fade = coin.phase === 'bounce' ? clamp01((coin.maxLife - coin.life) / 180) : 1;
        if (fade <= 0.02) continue;

        const cosFlip = Math.cos(coin.flipAngle);
        const absFlip = Math.abs(cosFlip);
        const coinW = 64 * coin.scale;
        const coinH = 96 * coin.scale;

        ctx.save();
        ctx.translate(coin.x, coin.y);
        ctx.rotate(coin.angle);
        ctx.globalAlpha = fade;

        // Soft warm contact shadow underneath coins near their bounce floor
        if (coin.phase === 'bounce') {
          const distToFloor = Math.max(0, coin.floorY - coin.y);
          if (distToFloor < 40) {
            ctx.save();
            ctx.rotate(-coin.angle);
            ctx.globalAlpha = (1 - distToFloor / 40) * 0.28 * fade;
            ctx.fillStyle = '#4A2506';
            ctx.beginPath();
            ctx.ellipse(0, distToFloor + 4, coinW * 0.45, coinW * 0.16, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }

        if (absFlip < 0.16) {
          // Solid metallic edge sprite when viewed nearly edge-on
          const ew = 16 * coin.scale * 1.1;
          ctx.drawImage(kobanEdgeSprite, -ew * 0.5, -coinH * 0.5, ew, coinH);
        } else {
          ctx.scale(Math.max(0.16, absFlip), 1);
          const sprite = cosFlip >= 0 ? kobanFrontSprite : kobanBackSprite;
          ctx.drawImage(sprite, -coinW * 0.5, -coinH * 0.5, coinW, coinH);
        }
        ctx.restore();

        // Crisp specular glint flash when coin faces the viewer
        if (absFlip > 0.78 && Math.sin(elapsed * 0.028 + coin.sheenOffset) > 0.35) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (absFlip - 0.7) * 2.2 * fade;
          const glintSz = coinW * 1.05;
          ctx.drawImage(glintCoreSprite, coin.x - glintSz * 0.5, coin.y - glintSz * 0.5, glintSz, glintSz);
          ctx.restore();
        }
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Pass C: Expanding Golden Chime Rings
      // ---------------------------------------------------------------------
      ctx.save();
      for (let i = chimeRings.length - 1; i >= 0; i--) {
        const ring = chimeRings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          chimeRings.splice(i, 1);
          continue;
        }
        const p = ring.life / ring.maxLife;
        const sz = ring.startSize + (ring.endSize - ring.startSize) * easeOutCubic(p);
        const a = (1 - p) * ring.alpha;
        ctx.save();
        ctx.translate(ring.x, ring.y);
        ctx.rotate(ring.rot);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a * 0.65;
        ctx.drawImage(chimeRingSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(chimeRingSprite, -sz * 0.48, -sz * 0.48, sz * 0.96, sz * 0.96);
        ctx.restore();
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Pass D: Cross-Flare Impact Bursts
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = crossFlares.length - 1; i >= 0; i--) {
        const fl = crossFlares[i];
        fl.life += dt;
        if (fl.life >= fl.maxLife) {
          crossFlares.splice(i, 1);
          continue;
        }
        const p = fl.life / fl.maxLife;
        const sz = fl.size * (0.45 + Math.sin(p * Math.PI) * 0.78);
        const a = (1 - p * p) * fl.alpha;
        ctx.save();
        ctx.translate(fl.x, fl.y);
        ctx.rotate(fl.rot + fl.life * fl.rotSpeed);
        ctx.globalAlpha = a;
        ctx.drawImage(crossFlareSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Pass E: Gravity-Driven Gold Dust Particles
      // ---------------------------------------------------------------------
      for (let i = dustParticles.length - 1; i >= 0; i--) {
        const dp = dustParticles[i];
        dp.life += dt;
        if (dp.life >= dp.maxLife) {
          dustParticles.splice(i, 1);
          continue;
        }
        const step = dt / 16;
        dp.vy += dp.gravity * dt;
        dp.vx *= Math.pow(dp.drag, step);
        dp.vy *= Math.pow(dp.drag, step);
        dp.x += dp.vx * dt;
        dp.y += dp.vy * dt;

        dp.trail.push({ x: dp.x, y: dp.y });
        if (dp.trail.length > 4) dp.trail.shift();

        const alpha = 1 - dp.life / dp.maxLife;
        const sz = dp.size * (0.45 + 0.55 * alpha);

        ctx.save();
        ctx.globalCompositeOperation = dp.bright ? 'lighter' : 'source-over';
        ctx.globalAlpha = alpha * (dp.bright ? 0.92 : 0.75);
        ctx.drawImage(dp.bright ? glintCoreSprite : goldDustSprite, dp.x - sz * 0.5, dp.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Pass F: Twinkling 4-Point Gleam Stars
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = gleamStars.length - 1; i >= 0; i--) {
        const gs = gleamStars[i];
        gs.life += dt;
        if (gs.life >= gs.maxLife) {
          gleamStars.splice(i, 1);
          continue;
        }
        gs.x += gs.vx * dt;
        gs.y += gs.vy * dt;
        gs.vx *= Math.pow(0.96, dt / 16);
        gs.vy *= Math.pow(0.96, dt / 16);

        const lifeP = gs.life / gs.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.028 + gs.phase);
        const alpha = Math.sin(lifeP * Math.PI) * twinkle;
        const sz = gs.size * (0.65 + 0.4 * twinkle);

        ctx.save();
        ctx.translate(gs.x, gs.y);
        ctx.rotate(gs.rot + gs.life * gs.rotSpeed);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(gleamStarSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // End camera shake transform
      ctx.restore();

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  );
};
