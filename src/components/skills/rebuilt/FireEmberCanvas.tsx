import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface EmberProjectile {
  start: Point;
  control: Point;
  end: Point;
  pos: Point;
  prevPos: Point;
  angle: number;
  launchTime: number;
  flightMs: number;
  launched: boolean;
  impacted: boolean;
  scale: number;
  wobblePhase: number;
  wobbleFreq: number;
  wobbleAmp: number;
  rot: number;
  rotSpeed: number;
  variant: 'fireball' | 'wisp';
  trail: Point[];
  nextMoteTime: number;
  nextSmokeTime: number;
}

interface EmberMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  drag: number;
  buoyancy: number;
  hot: boolean;
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
  drag: number;
  buoyancy: number;
}

interface FlamePlumeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  endScale: number;
  rot: number;
  rotSpeed: number;
  drag: number;
  buoyancy: number;
  tint: 'crimson' | 'orange' | 'gold';
}

interface SparkStarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  drag: number;
}

interface ScorchRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  startRadius: number;
  endRadius: number;
  rot: number;
  alpha: number;
}

interface BurnGlowSpot {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  radius: number;
  alpha: number;
}

interface ChargeSpark {
  angle: number;
  dist: number;
  angularSpeed: number;
  radialSpeed: number;
  size: number;
  phase: number;
  warm: boolean;
}

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const mt = 1 - clamp01(t);
  return 1 - mt * mt * mt;
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprite Bakers (9 custom sprites, light-UI contrast)
// ---------------------------------------------------------------------------

/** 1. Deep crimson / burnt-orange multi-lobe flame body for strong light-UI base */
function createDeepFlameBodySprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const stamp = (cx: number, cy: number, r: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, r));
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  stamp(size * 0.5, size * 0.55, size * 0.44, 'rgba(185, 28, 28, 0.88)', 'rgba(153, 27, 27, 0.46)');
  stamp(size * 0.35, size * 0.44, size * 0.3, 'rgba(194, 65, 12, 0.82)', 'rgba(153, 27, 27, 0.36)');
  stamp(size * 0.66, size * 0.45, size * 0.28, 'rgba(185, 28, 28, 0.82)', 'rgba(127, 29, 29, 0.34)');
  stamp(size * 0.5, size * 0.32, size * 0.26, 'rgba(234, 88, 12, 0.78)', 'rgba(185, 28, 28, 0.26)');
  return c;
}

/** 2. Compact arcing ember fireball body (crimson rim -> burnt orange -> gold core) */
function createEmberFireballSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  // Deep crimson outer contrast rim
  const outer = ctx.createRadialGradient(cx * 0.96, cy, r * 0.1, cx, cy, r);
  outer.addColorStop(0, 'rgba(253, 224, 71, 0.98)');
  outer.addColorStop(0.28, 'rgba(249, 115, 22, 0.96)');
  outer.addColorStop(0.58, 'rgba(234, 88, 12, 0.9)');
  outer.addColorStop(0.84, 'rgba(185, 28, 28, 0.68)');
  outer.addColorStop(1, 'rgba(153, 27, 27, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Asymmetric scalloped flame edge bumps
  const bumps = 7;
  ctx.fillStyle = 'rgba(194, 65, 12, 0.55)';
  for (let i = 0; i < bumps; i++) {
    const a = (i / bumps) * Math.PI * 2 + 0.3;
    const br = size * (0.14 + (i % 2) * 0.04);
    const bx = cx + Math.cos(a) * size * 0.22;
    const by = cy + Math.sin(a) * size * 0.22;
    const bg = ctx.createRadialGradient(bx, by, 0, bx, by, br);
    bg.addColorStop(0, 'rgba(249, 115, 22, 0.65)');
    bg.addColorStop(0.6, 'rgba(185, 28, 28, 0.36)');
    bg.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(bx, by, br, 0, Math.PI * 2);
    ctx.fill();
  }

  // Hot white-gold center highlight slightly forward
  const core = ctx.createRadialGradient(cx + size * 0.05, cy - size * 0.03, 0, cx, cy, size * 0.26);
  core.addColorStop(0, 'rgba(255, 251, 235, 0.99)');
  core.addColorStop(0.45, 'rgba(253, 224, 71, 0.92)');
  core.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.26, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

/** 3. Sculpted S-curve flame wisp lick (pointing up) */
function createFlameWispLickSprite(width: number, height: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(width, height);
  if (!ctx) return c;

  const drawTongue = (
    scaleX: number,
    topY: number,
    baseY: number,
    tipOffsetX: number,
    stops: Array<[number, string]>
  ) => {
    const cx = width * 0.5;
    const hw = width * 0.42 * scaleX;
    const midY = (topY + baseY) * 0.54;
    const tipX = cx + tipOffsetX;
    const g = ctx.createLinearGradient(cx, baseY, tipX, topY);
    for (const [offset, col] of stops) g.addColorStop(offset, col);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(
      cx - hw * 1.18,
      baseY - (baseY - midY) * 0.24,
      cx - hw * 0.88,
      midY + 2,
      tipX,
      topY
    );
    ctx.bezierCurveTo(
      cx + hw * 0.92,
      midY - 2,
      cx + hw * 1.14,
      baseY - (baseY - midY) * 0.26,
      cx,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  };

  drawTongue(1.0, height * 0.05, height * 0.94, width * 0.06, [
    [0, 'rgba(185, 28, 28, 0.94)'],
    [0.42, 'rgba(234, 88, 12, 0.9)'],
    [0.82, 'rgba(194, 65, 12, 0.65)'],
    [1, 'rgba(153, 27, 27, 0.14)'],
  ]);
  drawTongue(0.68, height * 0.18, height * 0.89, width * 0.02, [
    [0, 'rgba(250, 204, 21, 0.96)'],
    [0.45, 'rgba(249, 115, 22, 0.92)'],
    [0.88, 'rgba(234, 88, 12, 0.5)'],
    [1, 'rgba(194, 65, 12, 0.1)'],
  ]);
  drawTongue(0.36, height * 0.36, height * 0.84, -width * 0.015, [
    [0, 'rgba(255, 251, 235, 0.99)'],
    [0.52, 'rgba(253, 224, 71, 0.94)'],
    [1, 'rgba(250, 204, 21, 0.2)'],
  ]);
  return c;
}

/** 4. Crisp 5-lobe mini flame plume burst for target impacts */
function createMiniPlumeSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawLobe = (x: number, y: number, r: number, inner: string, mid: string, outer: string) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, Math.max(1, r));
    g.addColorStop(0, inner);
    g.addColorStop(0.5, mid);
    g.addColorStop(0.84, outer);
    g.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(cx, cy + size * 0.04, size * 0.44, 'rgba(234, 88, 12, 0.9)', 'rgba(185, 28, 28, 0.7)', 'rgba(153, 27, 27, 0.22)');
  drawLobe(cx - size * 0.17, cy - size * 0.06, size * 0.27, 'rgba(249, 115, 22, 0.88)', 'rgba(194, 65, 12, 0.54)', 'rgba(185, 28, 28, 0.14)');
  drawLobe(cx + size * 0.17, cy - size * 0.05, size * 0.26, 'rgba(249, 115, 22, 0.88)', 'rgba(194, 65, 12, 0.54)', 'rgba(185, 28, 28, 0.14)');
  drawLobe(cx - size * 0.02, cy - size * 0.2, size * 0.24, 'rgba(250, 204, 21, 0.84)', 'rgba(249, 115, 22, 0.48)', 'rgba(194, 65, 12, 0.12)');
  drawLobe(cx + size * 0.02, cy + size * 0.05, size * 0.24, 'rgba(255, 251, 235, 0.96)', 'rgba(253, 224, 71, 0.82)', 'rgba(249, 115, 22, 0.24)');
  return c;
}

/** 5. Additive incandescent core glow (white-hot -> blazing gold -> orange) */
function createWarmCoreGlowSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, Math.max(1, r));
  g.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  g.addColorStop(0.24, 'rgba(253, 224, 71, 0.86)');
  g.addColorStop(0.54, 'rgba(249, 115, 22, 0.48)');
  g.addColorStop(0.84, 'rgba(220, 38, 38, 0.18)');
  g.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 6. Deep amber-crimson ambient halo */
function createCrimsonHaloSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, Math.max(1, r));
  g.addColorStop(0, 'rgba(249, 115, 22, 0.78)');
  g.addColorStop(0.38, 'rgba(220, 38, 38, 0.48)');
  g.addColorStop(0.76, 'rgba(153, 27, 27, 0.2)');
  g.addColorStop(1, 'rgba(153, 27, 27, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 7. Crisp crackling 4-point + diagonal ember glint star */
function createSparkStarSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  glow.addColorStop(0.3, 'rgba(253, 224, 71, 0.72)');
  glow.addColorStop(0.66, 'rgba(249, 115, 22, 0.26)');
  glow.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? size * 0.46 : size * 0.08;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

/** 8. Organic multi-lobe warm charcoal ash smoke puff (source-over) */
function createAshSmokeSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const puff = (x: number, y: number, r: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(x, y, r * 0.08, x, y, Math.max(1, r));
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(41, 37, 36, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };
  puff(size * 0.5, size * 0.54, size * 0.38, 'rgba(68, 56, 50, 0.56)', 'rgba(41, 37, 36, 0.26)');
  puff(size * 0.36, size * 0.42, size * 0.26, 'rgba(87, 73, 66, 0.46)', 'rgba(41, 37, 36, 0.18)');
  puff(size * 0.64, size * 0.44, size * 0.24, 'rgba(68, 64, 60, 0.48)', 'rgba(41, 37, 36, 0.18)');
  puff(size * 0.52, size * 0.34, size * 0.2, 'rgba(120, 113, 108, 0.32)', 'rgba(68, 64, 60, 0.14)');
  return c;
}

/** 9. Jagged ember scorch ripple ring */
function createBurnRingSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const baseR = size * 0.38;
  const segs = 36;

  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i <= segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const ripple =
      i === segs ? 0 : Math.sin(i * 5.2) * size * 0.032 + Math.cos(i * 9.3) * size * 0.018;
    const r = baseR + ripple;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle = 'rgba(185, 28, 28, 0.66)';
  ctx.lineWidth = size * 0.072;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(234, 88, 12, 0.85)';
  ctx.lineWidth = size * 0.038;
  ctx.stroke();

  ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
  ctx.lineWidth = size * 0.016;
  ctx.stroke();
  return c;
}

// ---------------------------------------------------------------------------
// Stamp & Trail Helpers
// ---------------------------------------------------------------------------
function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  alpha: number
) {
  if (alpha <= 0.01 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function stampAnchoredLick(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angleFromUp: number,
  alpha: number
) {
  if (alpha <= 0.01 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleFromUp);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.88, w, h);
  ctx.restore();
}

function drawTaperedRibbon(
  ctx: CanvasRenderingContext2D,
  trail: Point[],
  maxWidth: number,
  color: string,
  alpha: number
) {
  if (trail.length < 2 || alpha <= 0.01) return;
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  for (let i = 1; i < trail.length; i++) {
    const t = i / (trail.length - 1);
    const segAlpha = alpha * t * t;
    if (segAlpha <= 0.01) continue;
    ctx.globalAlpha = segAlpha;
    ctx.lineWidth = Math.max(0.8, maxWidth * t);
    ctx.beginPath();
    ctx.moveTo(trail[i - 1].x, trail[i - 1].y);
    ctx.lineTo(trail[i].x, trail[i].y);
    ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const FireEmberCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 9 custom procedural offscreen sprites
    const deepFlameBodySprite = createDeepFlameBodySprite(112);
    const fireballSprite = createEmberFireballSprite(88);
    const flameWispLickSprite = createFlameWispLickSprite(56, 96);
    const miniPlumeSprite = createMiniPlumeSprite(128);
    const warmCoreGlowSprite = createWarmCoreGlowSprite(96);
    const crimsonHaloSprite = createCrimsonHaloSprite(112);
    const sparkStarSprite = createSparkStarSprite(64);
    const ashSmokeSprite = createAshSmokeSprite(96);
    const burnRingSprite = createBurnRingSprite(128);

    // Normalized timeline scaling (canonical 1420ms)
    const timeScale = durationMs / 1420;
    const primaryTarget = getRectCenter(target);
    const targets = cardRects.length > 0 ? cardRects : [target];

    const aimDx = primaryTarget.x - origin.x;
    const aimDy = primaryTarget.y - origin.y;
    const aimDist = Math.max(1, Math.hypot(aimDx, aimDy));
    const ux = aimDx / aimDist;
    const uy = aimDy / aimDist;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(uy, ux);

    // Build lively staggered volley of 11 arcing ember fireballs / flame wisps
    const projectileCount = 11;
    const projectiles: EmberProjectile[] = [];
    for (let i = 0; i < projectileCount; i++) {
      const box = targets[i % targets.length];
      const boxCenter = getRectCenter(box);
      // Slight jitter inside each target card so hits pepper organically
      const spreadX = (Math.random() - 0.5) * Math.max(18, box.width * 0.58);
      const spreadY = (Math.random() - 0.5) * Math.max(14, box.height * 0.46);
      const endPt: Point = { x: boxCenter.x + spreadX, y: boxCenter.y + spreadY };

      const startJitterAngle = aimAngle + (Math.random() - 0.5) * 0.55;
      const startPt: Point = {
        x: origin.x + Math.cos(startJitterAngle) * (8 + Math.random() * 14),
        y: origin.y + Math.sin(startJitterAngle) * (8 + Math.random() * 14),
      };

      const midX = (startPt.x + endPt.x) * 0.5;
      const midY = (startPt.y + endPt.y) * 0.5;
      const segDist = Math.max(80, Math.hypot(endPt.x - startPt.x, endPt.y - startPt.y));

      // Graceful ballistic loft (upward bias plus lively alternating curve spread)
      const sideSign = i % 2 === 0 ? 1 : -1;
      const lateralArc = sideSign * (24 + Math.random() * Math.min(82, segDist * 0.19));
      const verticalLoft = -(34 + Math.random() * Math.min(96, segDist * 0.24));
      const controlPt: Point = {
        x: midX + px * lateralArc * 0.55,
        y: midY + py * lateralArc * 0.35 + verticalLoft,
      };

      // Stagger launches across 70..330ms, impacts land across ~360..710ms
      const normIdx = i / Math.max(1, projectileCount - 1);
      const launchTime = (70 + normIdx * 235 + (Math.random() - 0.5) * 32) * timeScale;
      const flightMs = (285 + Math.random() * 105) * timeScale;

      projectiles.push({
        start: startPt,
        control: controlPt,
        end: endPt,
        pos: { ...startPt },
        prevPos: { ...startPt },
        angle: aimAngle,
        launchTime,
        flightMs,
        launched: false,
        impacted: false,
        scale: 0.78 + Math.random() * 0.42,
        wobblePhase: Math.random() * Math.PI * 2,
        wobbleFreq: 0.02 + Math.random() * 0.012,
        wobbleAmp: 2.2 + Math.random() * 3.8,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.008 + Math.random() * 0.01),
        variant: i % 3 === 1 ? 'wisp' : 'fireball',
        trail: [],
        nextMoteTime: launchTime,
        nextSmokeTime: launchTime + 18 * timeScale,
      });
    }

    // Swirl sparks around ignition origin
    const chargeSparks: ChargeSpark[] = Array.from({ length: 16 }, (_, i) => ({
      angle: (i / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.3,
      dist: 10 + Math.random() * 36,
      angularSpeed: (Math.random() > 0.5 ? 1 : -1) * (0.006 + Math.random() * 0.007),
      radialSpeed: 0.04 + Math.random() * 0.07,
      size: 6 + Math.random() * 8,
      phase: Math.random() * Math.PI * 2,
      warm: i % 3 !== 0,
    }));

    // Stateful particle pools
    const emberMotes: EmberMote[] = [];
    const smokePuffs: SmokePuff[] = [];
    const flamePlumes: FlamePlumeParticle[] = [];
    const sparkStars: SparkStarParticle[] = [];
    const scorchRings: ScorchRing[] = [];
    const burnSpots: BurnGlowSpot[] = [];

    // Helper spawners
    const spawnMuzzlePop = (pt: Point, dirAngle: number, scale: number) => {
      // Curling warm ash puff at launch
      smokePuffs.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(dirAngle) * (0.4 + Math.random() * 0.6) + (Math.random() - 0.5) * 0.5,
        vy: Math.sin(dirAngle) * 0.3 - (0.5 + Math.random() * 0.8),
        life: 0,
        maxLife: (280 + Math.random() * 190) * timeScale,
        size: (14 + Math.random() * 10) * scale,
        grow: 1.55,
        alpha: 0.36,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.004,
        drag: 0.96,
        buoyancy: -0.0018,
      });

      // Tiny muzzle embers
      for (let k = 0; k < 3; k++) {
        const a = dirAngle + (Math.random() - 0.5) * 1.15;
        const spd = 1.6 + Math.random() * 2.8;
        emberMotes.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.4,
          life: 0,
          maxLife: (240 + Math.random() * 220) * timeScale,
          size: 6 + Math.random() * 7,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.012 + Math.random() * 0.008,
          swirlAmp: 0.08 + Math.random() * 0.06,
          drag: 0.965,
          buoyancy: -0.0032,
          hot: k % 2 === 0,
          trail: [{ x: pt.x, y: pt.y }],
        });
      }

      sparkStars.push({
        x: pt.x,
        y: pt.y,
        vx: Math.cos(dirAngle) * 0.6,
        vy: Math.sin(dirAngle) * 0.6 - 0.3,
        life: 0,
        maxLife: 165 * timeScale,
        size: (16 + Math.random() * 10) * scale,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() > 0.5 ? 1 : -1) * 0.014,
        drag: 0.92,
      });
    };

    const spawnEmberImpact = (pt: Point, scale: number) => {
      // Soft lingering burn glow
      burnSpots.push({
        x: pt.x,
        y: pt.y,
        life: 0,
        maxLife: (520 + Math.random() * 200) * timeScale,
        radius: (28 + Math.random() * 14) * scale,
        alpha: 0.68,
      });

      // Jagged scorched ember ripple ring
      scorchRings.push({
        x: pt.x,
        y: pt.y,
        life: 0,
        maxLife: (300 + Math.random() * 90) * timeScale,
        startRadius: 10 * scale,
        endRadius: (48 + Math.random() * 24) * scale,
        rot: Math.random() * Math.PI * 2,
        alpha: 0.88,
      });

      // Crisp multi-lobe mini flame plume burst
      const plumeCount = 6;
      for (let i = 0; i < plumeCount; i++) {
        const a = (i / plumeCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
        const spd = 1.4 + Math.random() * 2.9;
        const tint: FlamePlumeParticle['tint'] =
          i % 3 === 0 ? 'crimson' : i % 3 === 1 ? 'orange' : 'gold';
        flamePlumes.push({
          x: pt.x + Math.cos(a) * 4,
          y: pt.y + Math.sin(a) * 4,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 1.15,
          life: 0,
          maxLife: (290 + Math.random() * 180) * timeScale,
          size: (20 + Math.random() * 14) * scale,
          endScale: 1.45 + Math.random() * 0.5,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.01,
          drag: 0.92,
          buoyancy: -0.005,
          tint,
        });
      }

      // Tiny rising ash smoke puffs
      for (let i = 0; i < 3; i++) {
        const a = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.4;
        const spd = 0.6 + Math.random() * 1.3;
        smokePuffs.push({
          x: pt.x + (Math.random() - 0.5) * 14,
          y: pt.y + (Math.random() - 0.5) * 10,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.45,
          life: 0,
          maxLife: (480 + Math.random() * 290) * timeScale,
          size: (18 + Math.random() * 14) * scale,
          grow: 1.85,
          alpha: 0.42 + Math.random() * 0.14,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.004,
          drag: 0.96,
          buoyancy: -0.0024,
        });
      }

      // Buoyant golden spark embers drifting upward
      for (let i = 0; i < 9; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.4 + Math.random() * 3.8;
        emberMotes.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 1.35,
          life: 0,
          maxLife: (420 + Math.random() * 340) * timeScale,
          size: (6.5 + Math.random() * 9.5) * (0.8 + scale * 0.25),
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.011 + Math.random() * 0.011,
          swirlAmp: 0.09 + Math.random() * 0.08,
          drag: 0.96,
          buoyancy: -0.0044,
          hot: i % 2 === 0,
          trail: [{ x: pt.x, y: pt.y }],
        });
      }

      // Crackling star glints
      for (let i = 0; i < 2; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.5 + Math.random() * 1.4;
        sparkStars.push({
          x: pt.x + Math.cos(a) * 6,
          y: pt.y + Math.sin(a) * 6,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.4,
          life: 0,
          maxLife: (180 + Math.random() * 110) * timeScale,
          size: (22 + Math.random() * 14) * scale,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() > 0.5 ? 1 : -1) * 0.016,
          drag: 0.92,
        });
      }
    };

    // Subtle initial warm puff at origin
    smokePuffs.push({
      x: origin.x,
      y: origin.y,
      vx: ux * 0.4,
      vy: uy * 0.2 - 0.7,
      life: 0,
      maxLife: 360 * timeScale,
      size: 20,
      grow: 1.75,
      alpha: 0.34,
      rot: Math.random() * Math.PI * 2,
      rotSpeed: 0.003,
      drag: 0.96,
      buoyancy: -0.0018,
    });

    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(4, now - prevTs));
      const dtFactor = dt / 16.67;
      prevTs = now;

      ctx.clearRect(0, 0, viewW, viewH);

      // End cleanly
      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }

      // Global gentle exit fade during the last 140ms
      const globalFade =
        elapsed > durationMs - 140 * timeScale
          ? clamp01((durationMs - elapsed) / (140 * timeScale))
          : 1;

      ctx.save();
      ctx.globalAlpha = globalFade;

      // ---------------------------------------------------------------------
      // 1. Update & Draw Rising Charcoal Ash Smoke Puffs (source-over first!)
      // ---------------------------------------------------------------------
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const t = s.life / s.maxLife;
        s.vx *= Math.pow(s.drag, dtFactor);
        s.vy *= Math.pow(s.drag, dtFactor);
        s.vy += s.buoyancy * dt;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.rot += s.rotSpeed * dt;

        const sz = s.size * (1 + (s.grow - 1) * easeOutCubic(t));
        const alpha = s.alpha * Math.sin(t * Math.PI) * (1 - t * 0.25);
        stampRotated(ctx, ashSmokeSprite, s.x, s.y, sz, sz, s.rot, alpha);
      }

      // ---------------------------------------------------------------------
      // 2. Soft Burn Glow Spots on Impacted Cards (source-over base)
      // ---------------------------------------------------------------------
      for (let i = burnSpots.length - 1; i >= 0; i--) {
        const b = burnSpots[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          burnSpots.splice(i, 1);
          continue;
        }
        const t = b.life / b.maxLife;
        const r = b.radius * (0.75 + 0.5 * easeOutCubic(t));
        const a = b.alpha * Math.pow(1 - t, 1.45);
        ctx.save();
        ctx.globalAlpha = a * 0.55;
        ctx.drawImage(deepFlameBodySprite, b.x - r, b.y - r, r * 2, r * 2);
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.42;
        ctx.drawImage(crimsonHaloSprite, b.x - r * 0.9, b.y - r * 0.9, r * 1.8, r * 1.8);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // 3. Angle 1: Caster Ignition Flare & Curling Sparks (0 - 390ms)
      // ---------------------------------------------------------------------
      const chargeEnd = 390 * timeScale;
      if (elapsed <= chargeEnd) {
        const p = clamp01(elapsed / chargeEnd);
        const envelope =
          elapsed < 75 * timeScale
            ? easeOutCubic(elapsed / (75 * timeScale))
            : clamp01(1 - (elapsed - 160 * timeScale) / (230 * timeScale));
        const pulse = 1 + Math.sin(elapsed * 0.045) * 0.14;

        // Contrast base (source-over)
        const baseSz = (48 + p * 18) * pulse;
        ctx.save();
        ctx.globalAlpha = 0.72 * envelope;
        ctx.drawImage(
          deepFlameBodySprite,
          origin.x - baseSz * 0.5,
          origin.y - baseSz * 0.5,
          baseSz,
          baseSz
        );

        // Sculpted curling flame licks fanning toward volley aim
        for (let k = 0; k < 4; k++) {
          const spread = (k - 1.5) * 0.34;
          const sway = Math.sin(elapsed * 0.036 + k * 1.9) * 0.16;
          const h = (26 + p * 16) * (k === 1 || k === 2 ? 1.15 : 0.85) * pulse;
          stampAnchoredLick(
            ctx,
            flameWispLickSprite,
            origin.x + ux * 4,
            origin.y + uy * 4,
            h * 0.62,
            h,
            aimAngle + Math.PI * 0.5 + spread + sway,
            0.84 * envelope
          );
        }

        // Bright additive ignition core
        ctx.globalCompositeOperation = 'lighter';
        const glowSz = (38 + p * 16) * pulse;
        ctx.globalAlpha = 0.88 * envelope;
        ctx.drawImage(
          warmCoreGlowSprite,
          origin.x - glowSz * 0.5,
          origin.y - glowSz * 0.5,
          glowSz,
          glowSz
        );

        // Curling orange spark puffs spiraling around origin
        for (const sp of chargeSparks) {
          const ang = sp.angle + elapsed * sp.angularSpeed;
          const dist = Math.max(4, sp.dist + Math.sin(elapsed * 0.015 + sp.phase) * 7 - p * 8);
          const sx = origin.x + Math.cos(ang) * dist;
          const sy = origin.y + Math.sin(ang) * dist - p * 6;
          const sz = sp.size * (0.7 + 0.35 * Math.sin(elapsed * 0.03 + sp.phase));
          ctx.globalAlpha = 0.85 * envelope;
          ctx.drawImage(
            sp.warm ? warmCoreGlowSprite : crimsonHaloSprite,
            sx - sz * 0.5,
            sy - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // 4. Angle 2: Staggered Volley of 11 Arcing Fireballs / Flame Wisps
      // ---------------------------------------------------------------------
      for (const proj of projectiles) {
        if (elapsed < proj.launchTime) continue;

        if (!proj.launched) {
          proj.launched = true;
          const initPos = evalQuadBezier(proj.start, proj.control, proj.end, 0.02);
          const initAng = Math.atan2(initPos.y - proj.start.y, initPos.x - proj.start.x);
          spawnMuzzlePop(proj.start, initAng, proj.scale * 0.9);
        }

        if (proj.impacted) continue;

        const rawT = (elapsed - proj.launchTime) / proj.flightMs;
        if (rawT >= 1) {
          proj.impacted = true;
          proj.pos = { ...proj.end };
          spawnEmberImpact(proj.end, proj.scale);
          continue;
        }

        const t = easeInOutQuad(rawT);
        const curvePt = evalQuadBezier(proj.start, proj.control, proj.end, t);
        const tangent = evalQuadBezier(
          proj.start,
          proj.control,
          proj.end,
          Math.min(1, t + 0.03)
        );
        const tx = tangent.x - curvePt.x;
        const ty = tangent.y - curvePt.y;
        const segLen = Math.max(0.001, Math.hypot(tx, ty));
        const nx = -ty / segLen;
        const ny = tx / segLen;

        // Playful organic darting wobble tapering cleanly to 0 at endpoints
        const wobble =
          Math.sin(elapsed * proj.wobbleFreq + proj.wobblePhase) *
          proj.wobbleAmp *
          Math.sin(rawT * Math.PI);

        proj.prevPos = { ...proj.pos };
        proj.pos = {
          x: curvePt.x + nx * wobble,
          y: curvePt.y + ny * wobble,
        };
        proj.angle = Math.atan2(
          proj.pos.y - proj.prevPos.y || ty,
          proj.pos.x - proj.prevPos.x || tx
        );
        proj.rot += proj.rotSpeed * dt;

        // Append trail history
        proj.trail.push({ x: proj.pos.x, y: proj.pos.y });
        if (proj.trail.length > 13) proj.trail.shift();

        // Spawn trailing glowing ember motes
        if (elapsed >= proj.nextMoteTime) {
          proj.nextMoteTime = elapsed + (28 + Math.random() * 24) * timeScale;
          emberMotes.push({
            x: proj.pos.x + (Math.random() - 0.5) * 6,
            y: proj.pos.y + (Math.random() - 0.5) * 6,
            vx: -Math.cos(proj.angle) * (0.4 + Math.random() * 0.9) + (Math.random() - 0.5) * 0.8,
            vy: -Math.sin(proj.angle) * (0.4 + Math.random() * 0.9) - (0.35 + Math.random() * 0.7),
            life: 0,
            maxLife: (260 + Math.random() * 210) * timeScale,
            size: (5.5 + Math.random() * 7) * proj.scale,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.012 + Math.random() * 0.008,
            swirlAmp: 0.07 + Math.random() * 0.06,
            drag: 0.96,
            buoyancy: -0.003,
            hot: Math.random() > 0.35,
            trail: [{ x: proj.pos.x, y: proj.pos.y }],
          });
        }

        // Spawn delicate trailing charcoal smoke puffs
        if (elapsed >= proj.nextSmokeTime) {
          proj.nextSmokeTime = elapsed + (62 + Math.random() * 44) * timeScale;
          smokePuffs.push({
            x: proj.pos.x - Math.cos(proj.angle) * 10,
            y: proj.pos.y - Math.sin(proj.angle) * 10,
            vx: (Math.random() - 0.5) * 0.5,
            vy: -0.45 - Math.random() * 0.55,
            life: 0,
            maxLife: (310 + Math.random() * 190) * timeScale,
            size: (11 + Math.random() * 8) * proj.scale,
            grow: 1.65,
            alpha: 0.28,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.005,
            drag: 0.955,
            buoyancy: -0.002,
          });
        }

        // --- Pass A (source-over): High-contrast crimson/burnt-orange wake & body ---
        drawTaperedRibbon(ctx, proj.trail, 15 * proj.scale, '#991B1B', 0.44);
        drawTaperedRibbon(ctx, proj.trail, 9.5 * proj.scale, '#EA580C', 0.68);

        const bodySz = (proj.variant === 'wisp' ? 30 : 34) * proj.scale;
        stampRotated(
          ctx,
          deepFlameBodySprite,
          proj.pos.x - Math.cos(proj.angle) * 4,
          proj.pos.y - Math.sin(proj.angle) * 4,
          bodySz * 1.15,
          bodySz * 1.05,
          proj.rot,
          0.78
        );

        // Trailing flame lick tail oriented behind velocity vector
        stampAnchoredLick(
          ctx,
          flameWispLickSprite,
          proj.pos.x + Math.cos(proj.angle) * 6,
          proj.pos.y + Math.sin(proj.angle) * 6,
          bodySz * 0.72,
          bodySz * (proj.variant === 'wisp' ? 1.48 : 1.18),
          proj.angle - Math.PI * 0.5,
          0.92
        );

        if (proj.variant === 'fireball') {
          stampRotated(
            ctx,
            fireballSprite,
            proj.pos.x,
            proj.pos.y,
            bodySz,
            bodySz,
            proj.rot * 1.2,
            0.96
          );
        }

        // --- Pass B (lighter): Bright incandescent amber-white core & inner ribbon ---
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawTaperedRibbon(ctx, proj.trail, 4.5 * proj.scale, '#FDE047', 0.78);
        const haloSz = bodySz * 1.55;
        ctx.globalAlpha = 0.55;
        ctx.drawImage(
          crimsonHaloSprite,
          proj.pos.x - haloSz * 0.5,
          proj.pos.y - haloSz * 0.5,
          haloSz,
          haloSz
        );
        const coreSz = bodySz * 0.92;
        ctx.globalAlpha = 0.92;
        ctx.drawImage(
          warmCoreGlowSprite,
          proj.pos.x - coreSz * 0.5,
          proj.pos.y - coreSz * 0.5,
          coreSz,
          coreSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // 5. Angle 3: Impact Scorch Ripple Rings
      // ---------------------------------------------------------------------
      for (let i = scorchRings.length - 1; i >= 0; i--) {
        const ring = scorchRings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          scorchRings.splice(i, 1);
          continue;
        }
        const t = ring.life / ring.maxLife;
        const rad = ring.startRadius + (ring.endRadius - ring.startRadius) * easeOutCubic(t);
        const a = ring.alpha * Math.pow(1 - t, 1.35);
        // Contrast source-over base ring
        stampRotated(ctx, burnRingSprite, ring.x, ring.y, rad * 2, rad * 2, ring.rot, a * 0.78);
        // Subtle additive warm flash on early expand
        if (t < 0.6) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampRotated(
            ctx,
            burnRingSprite,
            ring.x,
            ring.y,
            rad * 1.92,
            rad * 1.92,
            ring.rot,
            a * (1 - t / 0.6) * 0.45
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // 6. Angle 3: Crisp Multi-Lobe Mini Flame Plume Bursts
      // ---------------------------------------------------------------------
      for (let i = flamePlumes.length - 1; i >= 0; i--) {
        const p = flamePlumes[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          flamePlumes.splice(i, 1);
          continue;
        }
        const t = p.life / p.maxLife;
        p.vx *= Math.pow(p.drag, dtFactor);
        p.vy *= Math.pow(p.drag, dtFactor);
        p.vy += p.buoyancy * dt;
        p.x += p.vx * dtFactor;
        p.y += p.vy * dtFactor;
        p.rot += p.rotSpeed * dt;

        const sz = p.size * (0.7 + (p.endScale - 0.7) * easeOutCubic(t));
        const alpha = (1 - t * t) * 0.9;

        // Deep contrast base first (source-over)
        if (p.tint === 'crimson') {
          stampRotated(ctx, deepFlameBodySprite, p.x, p.y, sz * 1.15, sz * 1.15, p.rot, alpha * 0.86);
        }
        stampRotated(ctx, miniPlumeSprite, p.x, p.y, sz, sz, p.rot, alpha);

        // Hot inner highlight (lighter)
        if (p.tint !== 'crimson' && t < 0.75) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          stampRotated(
            ctx,
            warmCoreGlowSprite,
            p.x,
            p.y,
            sz * 0.76,
            sz * 0.76,
            p.rot,
            alpha * (1 - t / 0.75) * (p.tint === 'gold' ? 0.65 : 0.42)
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // 7. Buoyant Golden Spark Embers (real physics + fluttering trails)
      // ---------------------------------------------------------------------
      for (let i = emberMotes.length - 1; i >= 0; i--) {
        const m = emberMotes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          emberMotes.splice(i, 1);
          continue;
        }
        const t = m.life / m.maxLife;
        m.vx += Math.sin(elapsed * m.swirlFreq + m.swirlPhase) * m.swirlAmp * dtFactor;
        m.vx *= Math.pow(m.drag, dtFactor);
        m.vy *= Math.pow(m.drag, dtFactor);
        m.vy += m.buoyancy * dt;
        m.x += m.vx * dtFactor;
        m.y += m.vy * dtFactor;

        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 5) m.trail.shift();

        const flicker = 0.72 + 0.28 * Math.sin(elapsed * 0.04 + m.swirlPhase);
        const alpha = (1 - t * t) * flicker;
        const sz = m.size * (1 - t * 0.45);

        // Light-UI crisp crimson/orange halo under spark
        drawTaperedRibbon(ctx, m.trail, Math.max(1.2, sz * 0.36), '#C2410C', alpha * 0.52);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha * 0.92;
        const spr = m.hot ? warmCoreGlowSprite : crimsonHaloSprite;
        ctx.drawImage(spr, m.x - sz * 0.5, m.y - sz * 0.5, sz, sz);
        // Crisp bright pinpoint
        ctx.fillStyle = '#FFFBEB';
        ctx.globalAlpha = alpha * 0.96;
        ctx.beginPath();
        ctx.arc(m.x, m.y, Math.max(0.9, sz * 0.14), 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // 8. Crackling Spark Star Flashes
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparkStars.length - 1; i >= 0; i--) {
        const sp = sparkStars[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkStars.splice(i, 1);
          continue;
        }
        const t = sp.life / sp.maxLife;
        sp.vx *= Math.pow(sp.drag, dtFactor);
        sp.vy *= Math.pow(sp.drag, dtFactor);
        sp.x += sp.vx * dtFactor;
        sp.y += sp.vy * dtFactor;
        sp.rot += sp.rotSpeed * dt;

        const sz = sp.size * (0.5 + Math.sin(t * Math.PI) * 0.7);
        const alpha = Math.sin(t * Math.PI) * 0.95;
        stampRotated(ctx, sparkStarSprite, sp.x, sp.y, sz, sz, sp.rot, alpha);
      }
      ctx.restore();

      ctx.restore(); // end globalFade
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};
