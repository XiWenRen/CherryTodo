import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeDroplet {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  morphOffset: number;
  hueIndex: number;
}

interface MorphWaveProjectile {
  startX: number;
  startY: number;
  ctrlX: number;
  ctrlY: number;
  endX: number;
  endY: number;
  startTime: number;
  duration: number;
  size: number;
  morphPhase: number;
  morphSpeed: number;
  hueIndex: number;
  cardIndex: number;
  arrived: boolean;
  trail: Point[];
}

interface JellyPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  baseSize: number;
  rot: number;
  rotSpeed: number;
  wobblePhase: number;
  wobbleFreq: number;
  hueIndex: number;
  alpha: number;
}

interface StarConfetti {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  colorIdx: number;
  trail: Point[];
}

interface SakuraPetal {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
}

interface TwinkleSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
}

interface ExpandingRing {
  cx: number;
  cy: number;
  startTime: number;
  duration: number;
  startRadius: number;
  endRadius: number;
  lobes: number;
  amp: number;
  phase: number;
  color: string;
  innerColor: string;
  lineWidth: number;
}

interface FloatingBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  wobblePhase: number;
  wobbleFreq: number;
  trail: Point[];
}

// ---------------------------------------------------------------------------
// Color Palette (Rich Saturated Plum / Magenta / Violet / Cyan for Light UI)
// ---------------------------------------------------------------------------
const PALETTE = {
  deepPlum: '#581C87',
  royalViolet: '#7E22CE',
  orchid: '#A855F7',
  magenta: '#D946EF',
  hotPink: '#EC4899',
  cyan: '#06B6D4',
  skyCyan: '#22D3EE',
  gold: '#F59E0B',
  pastelPink: '#F9A8D4',
  pastelLavender: '#E9D5FF',
  pearl: '#FDF4FF',
};

const RIBBON_COLORS = [
  'rgba(126, 34, 206, 0.72)', // royal violet
  'rgba(217, 70, 239, 0.78)', // magenta
  'rgba(236, 72, 153, 0.72)', // hot pink
  'rgba(6, 182, 212, 0.68)',  // cyan
];

const MORPH_FILL_COLORS = [
  { fill: 'rgba(192, 132, 252, 0.88)', stroke: 'rgba(107, 33, 168, 0.92)' },
  { fill: 'rgba(244, 114, 182, 0.88)', stroke: 'rgba(190, 24, 93, 0.92)' },
  { fill: 'rgba(232, 121, 249, 0.90)', stroke: 'rgba(134, 25, 143, 0.92)' },
  { fill: 'rgba(34, 211, 238, 0.82)', stroke: 'rgba(14, 116, 144, 0.90)' },
];

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (No blur filters)
// ---------------------------------------------------------------------------
function createPlumAuraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(126, 34, 206, 0.72)');
  grad.addColorStop(0.38, 'rgba(168, 85, 247, 0.48)');
  grad.addColorStop(0.72, 'rgba(88, 28, 135, 0.24)');
  grad.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createJellyBlobSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.52;
  const baseR = size * 0.34;

  // Soft outer rim glow
  const halo = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, size * 0.49);
  halo.addColorStop(0, 'rgba(217, 70, 239, 0.52)');
  halo.addColorStop(0.65, 'rgba(126, 34, 206, 0.28)');
  halo.addColorStop(1, 'rgba(126, 34, 206, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Ditto-like amorphous wobbly jelly body
  ctx.beginPath();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble =
      1 +
      Math.sin(a * 3 + 0.4) * 0.08 +
      Math.cos(a * 5 - 0.8) * 0.045 +
      Math.sin(a * 2 - 1.2) * 0.05;
    const x = cx + Math.cos(a) * baseR * 1.12 * wobble;
    const y = cy + Math.sin(a) * baseR * 0.94 * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(
    cx - baseR * 0.28,
    cy - baseR * 0.32,
    baseR * 0.1,
    cx,
    cy,
    baseR * 1.25
  );
  bodyGrad.addColorStop(0, 'rgba(250, 232, 255, 0.96)');
  bodyGrad.addColorStop(0.32, 'rgba(232, 121, 249, 0.92)');
  bodyGrad.addColorStop(0.72, 'rgba(168, 85, 247, 0.88)');
  bodyGrad.addColorStop(1, 'rgba(107, 33, 168, 0.92)');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.lineWidth = Math.max(2, size * 0.025);
  ctx.strokeStyle = 'rgba(88, 28, 135, 0.78)';
  ctx.stroke();

  // Glossy gelatin specular highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.beginPath();
  ctx.ellipse(cx - baseR * 0.34, cy - baseR * 0.34, baseR * 0.24, baseR * 0.13, -0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.56)';
  ctx.beginPath();
  ctx.arc(cx - baseR * 0.12, cy - baseR * 0.48, baseR * 0.07, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createBubbleShellSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.38;

  // Translucent iridescent fill
  const fillGrad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
  fillGrad.addColorStop(0, 'rgba(255, 255, 255, 0.42)');
  fillGrad.addColorStop(0.55, 'rgba(217, 70, 239, 0.22)');
  fillGrad.addColorStop(0.82, 'rgba(34, 211, 238, 0.46)');
  fillGrad.addColorStop(1, 'rgba(126, 34, 206, 0.78)');
  ctx.fillStyle = fillGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp plum/violet outer shell so it pops cleanly against light UI
  ctx.lineWidth = Math.max(2, size * 0.032);
  const rimGrad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  rimGrad.addColorStop(0, 'rgba(126, 34, 206, 0.92)');
  rimGrad.addColorStop(0.5, 'rgba(217, 70, 239, 0.95)');
  rimGrad.addColorStop(1, 'rgba(6, 182, 212, 0.92)');
  ctx.strokeStyle = rimGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.stroke();

  // Inner iridescent crescent bottom-right
  ctx.strokeStyle = 'rgba(34, 211, 238, 0.85)';
  ctx.lineWidth = Math.max(1.5, size * 0.035);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.78, 0.25, 1.35);
  ctx.stroke();

  // Glossy specular top-left arc
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.lineWidth = Math.max(2, size * 0.05);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.72, Math.PI * 1.12, Math.PI * 1.54);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.arc(cx - r * 0.42, cy - r * 0.16, r * 0.09, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createPearlGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.22, 'rgba(250, 232, 255, 0.86)');
  grad.addColorStop(0.5, 'rgba(232, 121, 249, 0.46)');
  grad.addColorStop(0.8, 'rgba(34, 211, 238, 0.18)');
  grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  glow.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  glow.addColorStop(0.32, 'rgba(244, 114, 182, 0.55)');
  glow.addColorStop(0.68, 'rgba(34, 211, 238, 0.24)');
  glow.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const outer = size * 0.45;
  const inner = size * 0.095;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fill();

  return c;
}

function createSakuraPetalSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const h = size * 0.42;
  const w = size * 0.30;

  const grad = ctx.createLinearGradient(cx, cy + h, cx, cy - h);
  grad.addColorStop(0, 'rgba(219, 39, 119, 0.95)');
  grad.addColorStop(0.45, 'rgba(244, 114, 182, 0.95)');
  grad.addColorStop(0.88, 'rgba(252, 231, 243, 0.98)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0.98)');

  ctx.beginPath();
  ctx.moveTo(cx, cy + h * 0.85);
  ctx.bezierCurveTo(cx - w * 1.15, cy + h * 0.25, cx - w * 1.05, cy - h * 0.72, cx - w * 0.22, cy - h * 0.9);
  ctx.quadraticCurveTo(cx, cy - h * 0.55, cx + w * 0.22, cy - h * 0.9);
  ctx.bezierCurveTo(cx + w * 1.05, cy - h * 0.72, cx + w * 1.15, cy + h * 0.25, cx, cy + h * 0.85);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = Math.max(1, size * 0.03);
  ctx.strokeStyle = 'rgba(157, 23, 77, 0.58)';
  ctx.stroke();

  return c;
}

function createConfettiStarSprite(
  size: number,
  fill: string,
  center: string,
  stroke: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outer = size * 0.40;
  const inner = size * 0.18;

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 - Math.PI * 0.5;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy - outer * 0.18, 0, cx, cy, outer);
  grad.addColorStop(0, center);
  grad.addColorStop(0.65, fill);
  grad.addColorStop(1, stroke);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.strokeStyle = stroke;
  ctx.stroke();

  return c;
}

function createJellyPuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(0.86, c2);
    g.addColorStop(1, 'rgba(126, 34, 206, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.5, size * 0.52, size * 0.44, 'rgba(217, 70, 239, 0.78)', 'rgba(168, 85, 247, 0.56)', 'rgba(107, 33, 168, 0.20)');
  stampLobe(size * 0.34, size * 0.42, size * 0.30, 'rgba(244, 114, 182, 0.76)', 'rgba(192, 132, 252, 0.46)', 'rgba(126, 34, 206, 0.12)');
  stampLobe(size * 0.66, size * 0.43, size * 0.29, 'rgba(34, 211, 238, 0.62)', 'rgba(168, 85, 247, 0.42)', 'rgba(88, 28, 135, 0.10)');
  stampLobe(size * 0.48, size * 0.32, size * 0.24, 'rgba(250, 232, 255, 0.85)', 'rgba(232, 121, 249, 0.50)', 'rgba(168, 85, 247, 0.08)');
  stampLobe(size * 0.49, size * 0.56, size * 0.22, 'rgba(255, 255, 255, 0.82)', 'rgba(244, 114, 182, 0.42)', 'rgba(126, 34, 206, 0.08)');

  return c;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeOutBack(t: number): number {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

/**
 * Smoothly interpolates polar radius between:
 *  phase 0 -> circle
 *  phase 1 -> diamond (4-sided rotated square)
 *  phase 2 -> 4-point star
 *  phase 3 -> circle (wraps smoothly)
 */
function drawMorphingShape(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  morphPhase: number,
  rotation: number,
  fill: string,
  stroke: string,
  lineWidth: number
) {
  const phase = ((morphPhase % 3) + 3) % 3;
  const seg = Math.floor(phase);
  const f = phase - seg;
  const smoothF = f * f * (3 - 2 * f);

  const steps = 36;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const localA = a;

    // 1) Circle
    const rCircle = 1.0;

    // 2) Rounded diamond
    const cos4 = Math.abs(Math.cos(localA));
    const sin4 = Math.abs(Math.sin(localA));
    const rDiamond = 1.05 / Math.max(0.62, Math.pow(cos4, 1.0) + Math.pow(sin4, 1.0));

    // 3) 4-point twinkling star
    const rStar = 0.56 + 0.56 * Math.pow(Math.max(0, Math.cos(localA * 2)) ** 2, 0.72) * (Math.cos(localA * 4) * 0.5 + 0.5) + 0.14 * Math.cos(localA * 4);
    const clampedStar = 0.48 + 0.62 * (0.5 + 0.5 * Math.cos(localA * 4));
    const blendedStar = rStar * 0.25 + clampedStar * 0.75;

    let rNorm = rCircle;
    if (seg === 0) {
      rNorm = rCircle * (1 - smoothF) + rDiamond * smoothF;
    } else if (seg === 1) {
      rNorm = rDiamond * (1 - smoothF) + blendedStar * smoothF;
    } else {
      rNorm = blendedStar * (1 - smoothF) + rCircle * smoothF;
    }

    const px = cx + Math.cos(a + rotation) * radius * rNorm;
    const py = cy + Math.sin(a + rotation) * radius * rNorm;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();

  // Inner specular dot for jelly pop
  ctx.fillStyle = 'rgba(255, 255, 255, 0.76)';
  ctx.beginPath();
  ctx.arc(
    cx + Math.cos(rotation - 2.35) * radius * 0.34,
    cy + Math.sin(rotation - 2.35) * radius * 0.34,
    Math.max(1.2, radius * 0.16),
    0,
    Math.PI * 2
  );
  ctx.fill();
}

function drawJellyRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  lobes: number,
  amp: number,
  phase: number,
  color: string,
  lineWidth: number,
  alpha: number
) {
  if (radius <= 0.5 || alpha <= 0.01) return;
  const steps = 48;
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const wobble = 1 + Math.sin(a * lobes + phase) * amp + Math.cos(a * (lobes - 1) - phase * 1.3) * amp * 0.45;
    const x = cx + Math.cos(a) * radius * wobble;
    const y = cy + Math.sin(a) * radius * wobble;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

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
  ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function getCardCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const TransformBurstCanvas: React.FC<SkillCanvasProps> = ({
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
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;

    const resize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(viewW * dpr));
      canvas.height = Math.max(1, Math.floor(viewH * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 10 procedural offscreen sprites
    const plumAuraSprite = createPlumAuraSprite(128);
    const jellyBlobSprite = createJellyBlobSprite(128);
    const bubbleShellSprite = createBubbleShellSprite(96);
    const pearlGlowSprite = createPearlGlowSprite(96);
    const starSparkSprite = createStarSparkSprite(64);
    const sakuraPetalSprite = createSakuraPetalSprite(48);
    const jellyPuffSprite = createJellyPuffSprite(112);
    const confettiStarSprites = [
      createConfettiStarSprite(48, '#D946EF', '#FDF4FF', '#86198F'), // magenta
      createConfettiStarSprite(48, '#A855F7', '#F3E8FF', '#581C87'), // violet
      createConfettiStarSprite(48, '#22D3EE', '#ECFEFF', '#0E7490'), // cyan
      createConfettiStarSprite(48, '#FBBF24', '#FEF9C3', '#B45309'), // gold
    ];

    // Resolve impact targets
    const activeCards: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const anchors: Point[] = activeCards.map(getCardCenter);
    const primaryTarget = getCardCenter(target);

    // Seed charge droplets (Angle 1)
    const chargeDroplets: ChargeDroplet[] = [];
    for (let i = 0; i < 28; i++) {
      chargeDroplets.push({
        angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
        startDist: 56 + Math.random() * 58,
        swirlSpeed: (i % 2 === 0 ? 1 : -1) * (3.2 + Math.random() * 2.2),
        pullSpeed: 0.72 + Math.random() * 0.35,
        size: 8 + Math.random() * 9,
        morphOffset: Math.random() * 3,
        hueIndex: i % MORPH_FILL_COLORS.length,
      });
    }

    // Seed morphing wave projectiles toward every card (Angle 2)
    const morphWave: MorphWaveProjectile[] = [];
    anchors.forEach((pt, idx) => {
      const baseDelay = 195 + Math.min(180, idx * 42);
      const count = anchors.length <= 3 ? 4 : 3;
      const dx = pt.x - origin.x;
      const dy = pt.y - origin.y;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = -dy / dist;
      const ny = dx / dist;

      for (let k = 0; k < count; k++) {
        const arcSign = k % 2 === 0 ? 1 : -1;
        const arcMag = (28 + k * 24 + Math.random() * 28) * arcSign;
        const midX = (origin.x + pt.x) * 0.5 + nx * arcMag;
        const midY = (origin.y + pt.y) * 0.5 + ny * arcMag - 24;
        morphWave.push({
          startX: origin.x + (Math.random() - 0.5) * 18,
          startY: origin.y + (Math.random() - 0.5) * 18,
          ctrlX: midX,
          ctrlY: midY,
          endX: pt.x + (Math.random() - 0.5) * 14,
          endY: pt.y + (Math.random() - 0.5) * 14,
          startTime: baseDelay + k * 28,
          duration: 210 + Math.random() * 90,
          size: 13 + Math.random() * 9,
          morphPhase: k * 0.8 + Math.random() * 1.2,
          morphSpeed: 0.006 + Math.random() * 0.004,
          hueIndex: (idx + k) % MORPH_FILL_COLORS.length,
          cardIndex: idx,
          arrived: false,
          trail: [],
        });
      }
    });

    // Dynamic stateful particle pools
    const jellyPuffs: JellyPuff[] = [];
    const confettiStars: StarConfetti[] = [];
    const sakuraPetals: SakuraPetal[] = [];
    const twinkleSparks: TwinkleSpark[] = [];
    const floatingBubbles: FloatingBubble[] = [];
    const expandingRings: ExpandingRing[] = [];
    const cardPopTimes: number[] = new Array(anchors.length).fill(-1);

    const triggerCardImpact = (cardIdx: number, nowElapsed: number) => {
      if (cardPopTimes[cardIdx] >= 0) return;
      cardPopTimes[cardIdx] = nowElapsed;

      const anchor = anchors[cardIdx];
      const rect = activeCards[cardIdx];
      const spreadR = Math.max(36, Math.min(rect.width, rect.height) * 0.52);

      // Concentric shimmering pastel morphing rings
      expandingRings.push(
        {
          cx: anchor.x,
          cy: anchor.y,
          startTime: nowElapsed,
          duration: 420,
          startRadius: 10,
          endRadius: spreadR * 1.65,
          lobes: 6,
          amp: 0.075,
          phase: Math.random() * Math.PI * 2,
          color: PALETTE.royalViolet,
          innerColor: PALETTE.pearl,
          lineWidth: 5.5,
        },
        {
          cx: anchor.x,
          cy: anchor.y,
          startTime: nowElapsed + 55,
          duration: 480,
          startRadius: 14,
          endRadius: spreadR * 2.1,
          lobes: 5,
          amp: 0.095,
          phase: Math.random() * Math.PI * 2,
          color: PALETTE.magenta,
          innerColor: PALETTE.pastelLavender,
          lineWidth: 4.0,
        },
        {
          cx: anchor.x,
          cy: anchor.y,
          startTime: nowElapsed + 115,
          duration: 540,
          startRadius: 18,
          endRadius: spreadR * 2.45,
          lobes: 7,
          amp: 0.06,
          phase: Math.random() * Math.PI * 2,
          color: PALETTE.cyan,
          innerColor: PALETTE.pearl,
          lineWidth: 3.0,
        }
      );

      // Elastic jelly puffs
      const puffCount = anchors.length > 4 ? 5 : 7;
      for (let i = 0; i < puffCount; i++) {
        const ang = (i / puffCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = 0.08 + Math.random() * 0.14;
        jellyPuffs.push({
          x: anchor.x + Math.cos(ang) * 10,
          y: anchor.y + Math.sin(ang) * 10,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.05,
          life: 0,
          maxLife: 480 + Math.random() * 240,
          baseSize: 38 + Math.random() * 34,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.0025,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleFreq: 0.012 + Math.random() * 0.006,
          hueIndex: i % 3,
          alpha: 0.85,
        });
      }

      // Floating glossy bubbles
      const bubbleCount = anchors.length > 4 ? 5 : 8;
      for (let i = 0; i < bubbleCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.06 + Math.random() * 0.15;
        floatingBubbles.push({
          x: anchor.x + (Math.random() - 0.5) * 24,
          y: anchor.y + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.11,
          life: 0,
          maxLife: 580 + Math.random() * 320,
          size: 16 + Math.random() * 20,
          wobblePhase: Math.random() * Math.PI * 2,
          wobbleFreq: 0.009 + Math.random() * 0.005,
          trail: [],
        });
      }

      // Multicolored star confetti burst
      const starCount = anchors.length > 4 ? 10 : 14;
      for (let i = 0; i < starCount; i++) {
        const ang = (i / starCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = 0.16 + Math.random() * 0.24;
        confettiStars.push({
          x: anchor.x,
          y: anchor.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.18,
          life: 0,
          maxLife: 620 + Math.random() * 340,
          size: 12 + Math.random() * 11,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.012,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.007 + Math.random() * 0.005,
          swayAmp: 0.00018 + Math.random() * 0.00015,
          colorIdx: i % confettiStarSprites.length,
          trail: [],
        });
      }

      // Cascading sakura petals
      const petalCount = anchors.length > 4 ? 9 : 13;
      for (let i = 0; i < petalCount; i++) {
        const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * Math.PI * 1.65;
        const spd = 0.09 + Math.random() * 0.17;
        sakuraPetals.push({
          x: anchor.x + (Math.random() - 0.5) * 32,
          y: anchor.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.12,
          life: 0,
          maxLife: 680 + Math.random() * 360,
          size: 12 + Math.random() * 10,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.006,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.007 + Math.random() * 0.006,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.006 + Math.random() * 0.004,
          swayAmp: 0.00032 + Math.random() * 0.00022,
        });
      }

      // Additive twinkle sparkles
      const sparkCount = anchors.length > 4 ? 7 : 11;
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.11 + Math.random() * 0.22;
        twinkleSparks.push({
          x: anchor.x,
          y: anchor.y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.06,
          life: 0,
          maxLife: 420 + Math.random() * 280,
          size: 16 + Math.random() * 18,
          rot: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.005,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const tick = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(40, Math.max(1, now - prevTime));
      prevTime = now;

      if (elapsed >= durationMs) {
        ctx.save();
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewW, viewH);
        ctx.restore();
        return;
      }

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Subtle playful camera bounce around impact climax (360-560ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 340 && elapsed <= 620) {
        const sp = (elapsed - 340) / 280;
        const amp = Math.sin(sp * Math.PI) * 5.2;
        shakeX = Math.sin(elapsed * 0.095) * amp;
        shakeY = Math.cos(elapsed * 0.11) * amp * 0.8;
      }
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop Dim (Rich plum-lavender source-over wash for crisp Light UI contrast)
      // ---------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 160);
      const dimOut = elapsed > durationMs - 340 ? clamp01((durationMs - elapsed) / 340) : 1;
      const dimAlpha = 0.28 * dimIn * dimOut;
      if (dimAlpha > 0.005) {
        const bgGrad = ctx.createRadialGradient(
          primaryTarget.x,
          primaryTarget.y,
          40,
          viewW * 0.5,
          viewH * 0.5,
          Math.max(viewW, viewH) * 0.82
        );
        bgGrad.addColorStop(0, `rgba(126, 34, 206, ${dimAlpha * 0.92})`);
        bgGrad.addColorStop(0.55, `rgba(88, 28, 135, ${dimAlpha * 0.85})`);
        bgGrad.addColorStop(1, `rgba(59, 7, 100, ${dimAlpha})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-16, -16, viewW + 32, viewH + 32);
      }

      // ---------------------------------------------------------------------
      // ANGLE 1: Caster / Charge (0 - 420ms)
      // Playful lavender-plum aura, elastic jelly rings, liquid-magenta ribbons
      // ---------------------------------------------------------------------
      if (elapsed <= 440) {
        const chargeP = clamp01(elapsed / 260);
        const fadeOut = elapsed > 290 ? clamp01(1 - (elapsed - 290) / 150) : 1;
        const pulse = 1 + Math.sin(elapsed * 0.038) * 0.12;

        // Deep plum-lavender base aura (source-over)
        const auraSize = (96 + chargeP * 92) * pulse;
        ctx.save();
        ctx.globalAlpha = 0.88 * fadeOut;
        ctx.drawImage(
          plumAuraSprite,
          origin.x - auraSize * 0.5,
          origin.y - auraSize * 0.5,
          auraSize,
          auraSize
        );
        ctx.restore();

        // Elastic morphing jelly rings pulsing around origin
        drawJellyRing(
          ctx,
          origin.x,
          origin.y,
          (28 + chargeP * 40) * pulse,
          5,
          0.11,
          elapsed * 0.012,
          PALETTE.royalViolet,
          5.0,
          0.85 * fadeOut
        );
        drawJellyRing(
          ctx,
          origin.x,
          origin.y,
          (42 + chargeP * 54) * (1 + Math.cos(elapsed * 0.032) * 0.09),
          7,
          0.09,
          -elapsed * 0.016,
          PALETTE.magenta,
          3.4,
          0.82 * fadeOut
        );

        // Glowing liquid-magenta & orchid ribbons wobbling around origin
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalAlpha = fadeOut;
        for (let r = 0; r < 3; r++) {
          const baseAng = elapsed * 0.0085 + (r * Math.PI * 2) / 3;
          ctx.beginPath();
          const segs = 22;
          for (let s = 0; s <= segs; s++) {
            const frac = s / segs;
            const ang = baseAng + frac * 1.95;
            const rad =
              (22 + chargeP * 32) *
              (0.68 + frac * 0.52) *
              (1 + Math.sin(elapsed * 0.025 + frac * 7 + r * 2) * 0.14);
            const x = origin.x + Math.cos(ang) * rad;
            const y = origin.y + Math.sin(ang) * rad;
            if (s === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle = RIBBON_COLORS[r % RIBBON_COLORS.length];
          ctx.lineWidth = 7 - r * 1.1;
          ctx.stroke();

          ctx.strokeStyle = 'rgba(253, 244, 255, 0.78)';
          ctx.lineWidth = 2.2;
          ctx.stroke();
        }
        ctx.restore();

        // Central wobbling Ditto-like jelly blob
        const squash = 1 + Math.sin(elapsed * 0.045) * 0.14;
        const blobW = (46 + chargeP * 34) * squash;
        const blobH = (46 + chargeP * 34) / squash;
        stampRotated(
          ctx,
          jellyBlobSprite,
          origin.x,
          origin.y,
          blobW,
          blobH,
          Math.sin(elapsed * 0.022) * 0.16,
          0.95 * fadeOut
        );

        // Swirling inward morphing droplets
        for (const d of chargeDroplets) {
          const dist = Math.max(4, d.startDist * (1 - chargeP * d.pullSpeed * 0.92));
          const ang = d.angle + chargeP * d.swirlSpeed;
          const dx = origin.x + Math.cos(ang) * dist;
          const dy = origin.y + Math.sin(ang) * dist;
          const c = MORPH_FILL_COLORS[d.hueIndex];
          ctx.save();
          ctx.globalAlpha = fadeOut;
          drawMorphingShape(
            ctx,
            dx,
            dy,
            d.size * (0.55 + 0.45 * chargeP),
            d.morphOffset + elapsed * 0.008,
            ang,
            c.fill,
            c.stroke,
            1.8
          );
          ctx.restore();
        }

        // Additive pearl highlight burst on origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glowSz = (52 + chargeP * 68) * pulse;
        ctx.globalAlpha = (0.45 + 0.45 * chargeP) * fadeOut;
        ctx.drawImage(
          pearlGlowSprite,
          origin.x - glowSz * 0.5,
          origin.y - glowSz * 0.5,
          glowSz,
          glowSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // ANGLE 2: Trajectory Wave (195 - 700ms)
      // Iridescent morphing droplets, bubbles & pastel ribbons sweeping cards
      // ---------------------------------------------------------------------
      for (const p of morphWave) {
        if (elapsed < p.startTime) continue;
        const rawT = (elapsed - p.startTime) / p.duration;
        const t = clamp01(rawT);

        const pos = evalQuadBezier(
          { x: p.startX, y: p.startY },
          { x: p.ctrlX, y: p.ctrlY },
          { x: p.endX, y: p.endY },
          easeOutCubic(t)
        );

        if (t < 1) {
          p.trail.push(pos);
          if (p.trail.length > 14) p.trail.shift();

          // Occasional twinkle spark left behind along the joyful arc
          if (Math.random() < 0.28) {
            twinkleSparks.push({
              x: pos.x + (Math.random() - 0.5) * 10,
              y: pos.y + (Math.random() - 0.5) * 10,
              vx: (Math.random() - 0.5) * 0.06,
              vy: (Math.random() - 0.5) * 0.06 - 0.03,
              life: 0,
              maxLife: 240 + Math.random() * 180,
              size: 10 + Math.random() * 11,
              rot: Math.random() * Math.PI,
              rotSpeed: (Math.random() - 0.5) * 0.008,
              phase: Math.random() * Math.PI * 2,
            });
          }
        } else {
          if (!p.arrived) {
            p.arrived = true;
            triggerCardImpact(p.cardIndex, elapsed);
          }
          if (p.trail.length > 0) p.trail.shift();
        }

        // Draw pastel flowing ribbon trail (opaque outer + pearl inner)
        if (p.trail.length > 2) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          const col = RIBBON_COLORS[p.hueIndex % RIBBON_COLORS.length];
          for (let i = 1; i < p.trail.length; i++) {
            const frac = i / p.trail.length;
            ctx.beginPath();
            ctx.moveTo(p.trail[i - 1].x, p.trail[i - 1].y);
            ctx.lineTo(p.trail[i].x, p.trail[i].y);
            ctx.strokeStyle = col;
            ctx.lineWidth = 10 * frac;
            ctx.globalAlpha = 0.72 * frac;
            ctx.stroke();

            ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
            ctx.lineWidth = 3.2 * frac;
            ctx.globalAlpha = 0.75 * frac;
            ctx.stroke();
          }
          ctx.restore();
        }

        // Draw smoothly morphing circle -> diamond -> star silhouette
        if (t < 1) {
          const c = MORPH_FILL_COLORS[p.hueIndex];
          // Outer bubble sheen behind every other droplet
          if (p.hueIndex % 2 === 1) {
            const bsz = p.size * 2.3;
            ctx.drawImage(bubbleShellSprite, pos.x - bsz * 0.5, pos.y - bsz * 0.5, bsz, bsz);
          }
          drawMorphingShape(
            ctx,
            pos.x,
            pos.y,
            p.size * (0.85 + 0.25 * Math.sin(t * Math.PI)),
            p.morphPhase + elapsed * p.morphSpeed,
            elapsed * 0.006 + p.hueIndex,
            c.fill,
            c.stroke,
            2.1
          );
        }
      }

      // ---------------------------------------------------------------------
      // Safety fallback: ensure all cards trigger pop if somehow unarrived
      // ---------------------------------------------------------------------
      anchors.forEach((_, idx) => {
        if (cardPopTimes[idx] < 0 && elapsed >= 480 + idx * 35) {
          triggerCardImpact(idx, elapsed);
        }
      });

      // ---------------------------------------------------------------------
      // ANGLE 3: Target Impact / Climax
      // 1) Saturated plum/magenta base halo under source-over
      // 2) Concentric shimmering pastel rings
      // 3) Elastic jelly puffs & floating bubbles
      // 4) Cascading sakura petals & multicolored star confetti
      // 5) Lighter pearl-white pop flashes & twinkling star sparkles
      // ---------------------------------------------------------------------
      anchors.forEach((anchor, idx) => {
        const popT = cardPopTimes[idx];
        if (popT < 0) return;
        const local = elapsed - popT;
        if (local > 420) return;

        const p = clamp01(local / 420);
        const fade = Math.pow(1 - p, 1.5);
        const popScale = easeOutBack(clamp01(local / 120));

        // Saturated plum/violet contrast aura BEFORE additive flash
        const auraSz = (120 + p * 95) * popScale;
        ctx.save();
        ctx.globalAlpha = 0.78 * fade;
        ctx.drawImage(
          plumAuraSprite,
          anchor.x - auraSz * 0.5,
          anchor.y - auraSz * 0.5,
          auraSz,
          auraSz
        );
        ctx.restore();
      });

      // Concentric shimmering morphing rings
      for (const ring of expandingRings) {
        if (elapsed < ring.startTime) continue;
        const t = clamp01((elapsed - ring.startTime) / ring.duration);
        if (t >= 1) continue;
        const eased = easeOutCubic(t);
        const r = ring.startRadius + (ring.endRadius - ring.startRadius) * eased;
        const alpha = Math.pow(1 - t, 1.35);

        drawJellyRing(
          ctx,
          ring.cx,
          ring.cy,
          r,
          ring.lobes,
          ring.amp,
          ring.phase + elapsed * 0.008,
          ring.color,
          ring.lineWidth * (1 - t * 0.45),
          0.88 * alpha
        );
        drawJellyRing(
          ctx,
          ring.cx,
          ring.cy,
          r,
          ring.lobes,
          ring.amp,
          ring.phase + elapsed * 0.008,
          ring.innerColor,
          Math.max(1.2, ring.lineWidth * 0.36 * (1 - t * 0.4)),
          0.92 * alpha
        );
      }

      // Elastic jelly puffs (update + render)
      for (let i = jellyPuffs.length - 1; i >= 0; i--) {
        const pf = jellyPuffs[i];
        pf.life += dt;
        if (pf.life >= pf.maxLife) {
          jellyPuffs.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.992, dt);
        pf.vx *= drag;
        pf.vy *= drag;
        pf.vy -= 0.00008 * dt; // soft buoyancy
        pf.x += pf.vx * dt;
        pf.y += pf.vy * dt;
        pf.rot += pf.rotSpeed * dt;

        const t = pf.life / pf.maxLife;
        const grow = easeOutBack(clamp01(t * 2.8));
        const alpha = pf.alpha * Math.pow(1 - t, 1.5);
        const wobble = 1 + Math.sin(pf.life * pf.wobbleFreq + pf.wobblePhase) * 0.14;
        const w = pf.baseSize * grow * wobble;
        const h = pf.baseSize * grow / wobble;

        stampRotated(ctx, jellyPuffSprite, pf.x, pf.y, w, h, pf.rot, alpha);
      }

      // Glossy iridescent floating bubbles (update + render)
      for (let i = floatingBubbles.length - 1; i >= 0; i--) {
        const b = floatingBubbles[i];
        b.life += dt;
        if (b.life >= b.maxLife) {
          floatingBubbles.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.995, dt);
        b.vx *= drag;
        b.vy *= drag;
        b.vx += Math.sin(b.life * b.wobbleFreq + b.wobblePhase) * 0.00025 * dt;
        b.vy -= 0.00014 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        const t = b.life / b.maxLife;
        const scale = easeOutBack(clamp01(t * 3.5)) * (1 - Math.max(0, (t - 0.72) / 0.28) * 0.35);
        const alpha = t < 0.7 ? 0.94 : 0.94 * (1 - (t - 0.7) / 0.3);
        const wobble = 1 + Math.sin(b.life * b.wobbleFreq * 2 + b.wobblePhase) * 0.09;
        const szW = b.size * scale * wobble;
        const szH = b.size * scale / wobble;

        stampRotated(ctx, bubbleShellSprite, b.x, b.y, szW, szH, 0, alpha);
      }

      // Multicolored star confetti (update + render with short pastel trail)
      for (let i = confettiStars.length - 1; i >= 0; i--) {
        const s = confettiStars[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          confettiStars.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.994, dt);
        s.vx *= drag;
        s.vy *= drag;
        s.vy += 0.00048 * dt; // gravity
        s.vx += Math.sin(s.life * s.swayFreq + s.swayPhase) * s.swayAmp * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rot += s.rotSpeed * dt;

        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 6) s.trail.shift();

        const t = s.life / s.maxLife;
        const alpha = t < 0.65 ? 1 : (1 - t) / 0.35;

        if (s.trail.length > 1) {
          ctx.save();
          ctx.strokeStyle = RIBBON_COLORS[s.colorIdx % RIBBON_COLORS.length];
          ctx.lineCap = 'round';
          for (let j = 1; j < s.trail.length; j++) {
            const f = j / s.trail.length;
            ctx.beginPath();
            ctx.moveTo(s.trail[j - 1].x, s.trail[j - 1].y);
            ctx.lineTo(s.trail[j].x, s.trail[j].y);
            ctx.lineWidth = 3.2 * f;
            ctx.globalAlpha = 0.42 * f * alpha;
            ctx.stroke();
          }
          ctx.restore();
        }

        const sz = s.size * (0.78 + 0.35 * Math.sin(t * Math.PI));
        stampRotated(ctx, confettiStarSprites[s.colorIdx], s.x, s.y, sz, sz, s.rot, alpha);
      }

      // Cascading sakura petals (update + render with fluttering 3D-like flip)
      for (let i = sakuraPetals.length - 1; i >= 0; i--) {
        const pt = sakuraPetals[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          sakuraPetals.splice(i, 1);
          continue;
        }
        const drag = Math.pow(0.994, dt);
        pt.vx *= drag;
        pt.vy *= drag;
        pt.vy += 0.00028 * dt; // soft petal gravity
        pt.vx += Math.sin(pt.life * pt.swayFreq + pt.swayPhase) * pt.swayAmp * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.rotSpeed * dt;

        const t = pt.life / pt.maxLife;
        const alpha = t < 0.7 ? 0.96 : 0.96 * (1 - (t - 0.7) / 0.3);
        const flipScaleX = 0.35 + 0.65 * Math.abs(Math.cos(pt.life * pt.flipSpeed + pt.flipPhase));
        stampRotated(
          ctx,
          sakuraPetalSprite,
          pt.x,
          pt.y,
          pt.size * flipScaleX,
          pt.size,
          pt.rot,
          alpha
        );
      }

      // ---------------------------------------------------------------------
      // Additive Layer ('lighter'): Prismatic pop flashes & twinkling sparkles
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      anchors.forEach((anchor, idx) => {
        const popT = cardPopTimes[idx];
        if (popT < 0) return;
        const local = elapsed - popT;
        if (local > 280) return;

        const p = clamp01(local / 280);
        const flashAlpha = Math.pow(1 - p, 1.9);
        const flashSz = 96 + p * 145;
        ctx.globalAlpha = 0.92 * flashAlpha;
        ctx.drawImage(
          pearlGlowSprite,
          anchor.x - flashSz * 0.5,
          anchor.y - flashSz * 0.5,
          flashSz,
          flashSz
        );

        // Crisp central prismatic star pop
        const starSz = (48 + p * 76) * (1 - p * 0.25);
        stampRotated(ctx, starSparkSprite, anchor.x, anchor.y, starSz, starSz, p * 0.85, flashAlpha * 0.96);
      });

      for (let i = twinkleSparks.length - 1; i >= 0; i--) {
        const sp = twinkleSparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          twinkleSparks.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(0.992, dt);
        sp.vy *= Math.pow(0.992, dt);
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.rotSpeed * dt;

        const t = sp.life / sp.maxLife;
        const twinkle = 0.45 + 0.55 * Math.sin(sp.life * 0.025 + sp.phase);
        const alpha = (1 - t) * twinkle;
        const sz = sp.size * (0.65 + 0.5 * Math.sin(t * Math.PI));

        stampRotated(ctx, starSparkSprite, sp.x, sp.y, sz, sz, sp.rot, alpha);
      }

      ctx.restore();
      ctx.restore();

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);
      ctx.restore();
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
