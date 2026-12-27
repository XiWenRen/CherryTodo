import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeMote {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  golden: boolean;
  phase: number;
}

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  flipPhase: number;
  flipSpeed: number;
  gravity: number;
  drag: number;
  golden: boolean;
  trail: Point[];
}

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  flipPhase: number;
  flipSpeed: number;
  gravity: number;
  drag: number;
}

interface PollenParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  gravity: number;
  drag: number;
  swayPhase: number;
  emerald: boolean;
  trail: Point[];
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  vRot: number;
  phase: number;
}

interface ShockDome {
  x: number;
  y: number;
  startMs: number;
  durationMs: number;
  maxRadius: number;
  aspectY: number;
  rot: number;
  petalLobes: number;
  phase: number;
  emeraldShell: boolean;
  lineWidth: number;
}

interface CardBurst {
  cx: number;
  cy: number;
  width: number;
  height: number;
  startMs: number;
  durationMs: number;
  seed: number;
  spawned: boolean;
}

interface TornadoRibbon {
  angleOffset: number;
  radiusMul: number;
  heightOffset: number;
  speed: number;
  golden: boolean;
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x;
}

function easeOutQuart(t: number): number {
  const x = 1 - clamp01(t);
  return 1 - x * x * x * x;
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function getBoxCenter(box: RectBox): Point {
  return {
    x: box.x + box.width * 0.5,
    y: box.y + box.height * 0.5,
  };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (Baked once — zero shadowBlur anywhere)
// ---------------------------------------------------------------------------
function createEmeraldGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 253, 235, 0.98)');
  g.addColorStop(0.2, 'rgba(217, 249, 157, 0.88)');
  g.addColorStop(0.45, 'rgba(52, 211, 153, 0.58)');
  g.addColorStop(0.75, 'rgba(5, 150, 105, 0.24)');
  g.addColorStop(1, 'rgba(4, 120, 87, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createGoldenPollenGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 1)');
  g.addColorStop(0.26, 'rgba(254, 240, 138, 0.9)');
  g.addColorStop(0.56, 'rgba(250, 204, 21, 0.48)');
  g.addColorStop(0.84, 'rgba(132, 204, 22, 0.16)');
  g.addColorStop(1, 'rgba(132, 204, 22, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createForestAuraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(6, 95, 70, 0.85)');
  g.addColorStop(0.42, 'rgba(4, 120, 87, 0.56)');
  g.addColorStop(0.75, 'rgba(6, 78, 59, 0.25)');
  g.addColorStop(1, 'rgba(4, 47, 36, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSeedOrbSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.46;

  // Saturated jade shell halo
  const halo = ctx.createRadialGradient(cx, cy, outerR * 0.3, cx, cy, outerR);
  halo.addColorStop(0, 'rgba(16, 185, 129, 0.72)');
  halo.addColorStop(0.55, 'rgba(5, 150, 105, 0.36)');
  halo.addColorStop(1, 'rgba(6, 78, 59, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR, 0, Math.PI * 2);
  ctx.fill();

  // Solid botanical seed body (teardrop/almond core)
  const coreR = size * 0.26;
  const coreGrad = ctx.createRadialGradient(
    cx - coreR * 0.25,
    cy - coreR * 0.25,
    coreR * 0.08,
    cx,
    cy,
    coreR * 1.15
  );
  coreGrad.addColorStop(0, '#FFFBEB');
  coreGrad.addColorStop(0.28, '#FEF08A');
  coreGrad.addColorStop(0.62, '#34D399');
  coreGrad.addColorStop(0.88, '#059669');
  coreGrad.addColorStop(1, '#065F46');

  ctx.fillStyle = coreGrad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - coreR * 1.15);
  ctx.bezierCurveTo(
    cx + coreR * 1.12,
    cy - coreR * 0.42,
    cx + coreR * 1.05,
    cy + coreR * 0.88,
    cx,
    cy + coreR * 1.05
  );
  ctx.bezierCurveTo(
    cx - coreR * 1.05,
    cy + coreR * 0.88,
    cx - coreR * 1.12,
    cy - coreR * 0.42,
    cx,
    cy - coreR * 1.15
  );
  ctx.closePath();
  ctx.fill();

  // Crisp gold specular veins inside seed
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.82)';
  ctx.lineWidth = Math.max(1.5, size * 0.018);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, cy - coreR * 0.9);
  ctx.quadraticCurveTo(cx + coreR * 0.16, cy, cx, cy + coreR * 0.85);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(217, 249, 157, 0.65)';
  ctx.lineWidth = Math.max(1, size * 0.012);
  ctx.beginPath();
  ctx.moveTo(cx, cy - coreR * 0.2);
  ctx.quadraticCurveTo(cx - coreR * 0.42, cy + coreR * 0.08, cx - coreR * 0.56, cy + coreR * 0.36);
  ctx.moveTo(cx, cy - coreR * 0.2);
  ctx.quadraticCurveTo(cx + coreR * 0.42, cy + coreR * 0.08, cx + coreR * 0.56, cy + coreR * 0.36);
  ctx.stroke();

  return c;
}

function createLeafSprite(width: number, height: number, golden: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const x0 = width * 0.1;
  const x1 = width * 0.92;
  const halfH = height * 0.38;

  // Saturated leaf body gradient
  const grad = ctx.createLinearGradient(x0, cy - halfH * 0.5, x1, cy + halfH * 0.5);
  if (golden) {
    grad.addColorStop(0, '#047857');
    grad.addColorStop(0.32, '#22C55E');
    grad.addColorStop(0.7, '#BEF264');
    grad.addColorStop(1, '#FEF08A');
  } else {
    grad.addColorStop(0, '#064E3B');
    grad.addColorStop(0.35, '#15803D');
    grad.addColorStop(0.72, '#22C55E');
    grad.addColorStop(1, '#86EFAC');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(x0, cy);
  ctx.bezierCurveTo(
    width * 0.3,
    cy - halfH * 1.18,
    width * 0.68,
    cy - halfH * 0.92,
    x1,
    cy - height * 0.03
  );
  ctx.bezierCurveTo(
    width * 0.68,
    cy + halfH * 0.96,
    width * 0.3,
    cy + halfH * 1.14,
    x0,
    cy
  );
  ctx.closePath();
  ctx.fill();

  // Crisp sunlit edge highlight
  ctx.strokeStyle = golden ? 'rgba(255, 251, 235, 0.85)' : 'rgba(217, 249, 157, 0.7)';
  ctx.lineWidth = Math.max(1.2, height * 0.032);
  ctx.stroke();

  // Central midrib
  ctx.strokeStyle = golden ? 'rgba(255, 251, 235, 0.92)' : 'rgba(220, 252, 231, 0.82)';
  ctx.lineWidth = Math.max(1.4, height * 0.036);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0 * 0.82, cy);
  ctx.quadraticCurveTo(width * 0.48, cy - height * 0.05, x1 * 0.94, cy - height * 0.02);
  ctx.stroke();

  // Lateral veins
  ctx.strokeStyle = golden ? 'rgba(254, 240, 138, 0.65)' : 'rgba(187, 247, 208, 0.55)';
  ctx.lineWidth = Math.max(0.9, height * 0.02);
  const veinXs = [0.32, 0.48, 0.64];
  for (const vx of veinXs) {
    const px = width * vx;
    ctx.beginPath();
    ctx.moveTo(px, cy - height * 0.02);
    ctx.quadraticCurveTo(px + width * 0.05, cy - halfH * 0.42, px + width * 0.1, cy - halfH * 0.56);
    ctx.moveTo(px, cy - height * 0.02);
    ctx.quadraticCurveTo(px + width * 0.05, cy + halfH * 0.42, px + width * 0.1, cy + halfH * 0.56);
    ctx.stroke();
  }

  return c;
}

function createGracideaPetalSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const baseX = width * 0.14;
  const tipX = width * 0.9;
  const halfH = height * 0.4;

  // Saturated pink-to-cream Gracidea petal body (pops brilliantly over forest dim)
  const g = ctx.createLinearGradient(baseX, cy, tipX, cy);
  g.addColorStop(0, '#FEF08A');
  g.addColorStop(0.18, '#FCE7F3');
  g.addColorStop(0.58, '#F472B6');
  g.addColorStop(1, '#DB2777');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(baseX, cy);
  ctx.bezierCurveTo(
    width * 0.28,
    cy - halfH * 1.15,
    width * 0.72,
    cy - halfH * 1.18,
    tipX,
    cy - height * 0.06
  );
  // Subtle Gracidea notched rounded tip
  ctx.quadraticCurveTo(width * 0.85, cy, tipX, cy + height * 0.06);
  ctx.bezierCurveTo(
    width * 0.72,
    cy + halfH * 1.18,
    width * 0.28,
    cy + halfH * 1.15,
    baseX,
    cy
  );
  ctx.closePath();
  ctx.fill();

  // Soft pearl rim
  ctx.strokeStyle = 'rgba(255, 241, 242, 0.88)';
  ctx.lineWidth = Math.max(1.2, height * 0.03);
  ctx.stroke();

  // Inner satin sheen
  const sheen = ctx.createRadialGradient(
    width * 0.45,
    cy - height * 0.06,
    0,
    width * 0.45,
    cy - height * 0.06,
    width * 0.28
  );
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.55)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fill();

  return c;
}

function createFloralBloomSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.47;

  // Soft outer emerald halo
  const bg = ctx.createRadialGradient(cx, cy, outerR * 0.15, cx, cy, outerR);
  bg.addColorStop(0, 'rgba(254, 240, 138, 0.55)');
  bg.addColorStop(0.45, 'rgba(16, 185, 129, 0.34)');
  bg.addColorStop(0.8, 'rgba(5, 150, 105, 0.12)');
  bg.addColorStop(1, 'rgba(4, 120, 87, 0)');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  const drawPetalRing = (
    count: number,
    len: number,
    w: number,
    angleOffset: number,
    stops: Array<[number, string]>,
    strokeColor: string
  ) => {
    for (let i = 0; i < count; i++) {
      const a = angleOffset + (i / count) * Math.PI * 2;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(a);
      const grad = ctx.createLinearGradient(0, 0, len, 0);
      for (const [stop, color] of stops) {
        grad.addColorStop(stop, color);
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.bezierCurveTo(len * 0.25, -w * 1.1, len * 0.78, -w * 0.85, len, 0);
      ctx.bezierCurveTo(len * 0.78, w * 0.85, len * 0.25, w * 1.1, 0, 0);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = Math.max(1.2, size * 0.008);
      ctx.stroke();
      ctx.restore();
    }
  };

  // Layer 1: 8 outer deep-emerald floral lobes
  drawPetalRing(
    8,
    outerR * 0.94,
    outerR * 0.24,
    0,
    [
      [0, 'rgba(217, 249, 157, 0.92)'],
      [0.32, 'rgba(16, 185, 129, 0.84)'],
      [0.78, 'rgba(5, 150, 105, 0.72)'],
      [1, 'rgba(6, 78, 59, 0.15)'],
    ],
    'rgba(217, 249, 157, 0.6)'
  );

  // Layer 2: 8 offset mid lime-gold petals
  drawPetalRing(
    8,
    outerR * 0.7,
    outerR * 0.19,
    Math.PI / 8,
    [
      [0, 'rgba(255, 251, 235, 0.98)'],
      [0.42, 'rgba(253, 224, 71, 0.86)'],
      [0.82, 'rgba(132, 204, 22, 0.65)'],
      [1, 'rgba(16, 185, 129, 0.08)'],
    ],
    'rgba(255, 251, 235, 0.78)'
  );

  // Layer 3: Subtle rose-pink Gracidea crown ring
  drawPetalRing(
    6,
    outerR * 0.48,
    outerR * 0.15,
    Math.PI / 6,
    [
      [0, 'rgba(255, 251, 235, 0.95)'],
      [0.45, 'rgba(251, 207, 232, 0.82)'],
      [0.88, 'rgba(244, 114, 182, 0.58)'],
      [1, 'rgba(219, 39, 119, 0.08)'],
    ],
    'rgba(255, 241, 242, 0.7)'
  );

  // Luminous stamen core
  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR * 0.24);
  core.addColorStop(0, 'rgba(255, 255, 255, 1)');
  core.addColorStop(0.45, 'rgba(254, 240, 138, 0.92)');
  core.addColorStop(0.85, 'rgba(52, 211, 153, 0.52)');
  core.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, outerR * 0.24, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createSparkleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.7);
  halo.addColorStop(0, 'rgba(255, 255, 240, 0.95)');
  halo.addColorStop(0.4, 'rgba(254, 240, 138, 0.58)');
  halo.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.14, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.14, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx, cy - r);
  ctx.closePath();
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Sprite Stamping Helpers
// ---------------------------------------------------------------------------
function stampSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rot: number,
  alpha: number,
  scaleY = 1
) {
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  if (rot !== 0) ctx.rotate(rot);
  if (scaleY !== 1) ctx.scale(1, scaleY);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawWarpedShockRing(
  ctx: CanvasRenderingContext2D,
  dome: ShockDome,
  progress: number,
  fade: number
) {
  if (progress <= 0 || progress >= 1 || fade <= 0.005) return;
  const eased = easeOutCubic(progress);
  const rx = Math.max(4, dome.maxRadius * eased);
  const ry = rx * dome.aspectY;
  const steps = 60;

  const trace = (scale: number, phaseShift: number, amp: number) => {
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const warp = 1 + Math.sin(a * dome.petalLobes + dome.phase + phaseShift) * amp;
      const px = Math.cos(a) * rx * scale * warp;
      const py = Math.sin(a) * ry * scale * warp;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.translate(dome.x, dome.y);
  ctx.rotate(dome.rot);

  // Layer A (source-over): Saturated jade/forest shell for crisp light-UI contrast
  if (dome.emeraldShell) {
    ctx.globalCompositeOperation = 'source-over';
    trace(1, 0, 0.045);
    ctx.strokeStyle = `rgba(6, 95, 70, ${0.68 * fade})`;
    ctx.lineWidth = dome.lineWidth * (1.7 - 0.6 * eased);
    ctx.stroke();

    trace(0.96, 0.3, 0.032);
    ctx.strokeStyle = `rgba(16, 185, 129, ${0.78 * fade})`;
    ctx.lineWidth = dome.lineWidth * (1.1 - 0.4 * eased);
    ctx.stroke();
  }

  // Layer B (lighter): Radiant lime-gold luminous crest
  ctx.globalCompositeOperation = 'lighter';
  trace(1.01, -0.25, 0.04);
  ctx.strokeStyle = `rgba(217, 249, 157, ${0.72 * fade})`;
  ctx.lineWidth = Math.max(1.5, dome.lineWidth * 0.56 * (1 - 0.45 * eased));
  ctx.stroke();

  trace(0.985, 0.5, 0.028);
  ctx.strokeStyle = `rgba(254, 240, 138, ${0.82 * fade})`;
  ctx.lineWidth = Math.max(1, dome.lineWidth * 0.28 * (1 - 0.35 * eased));
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Component: Seed Flare (种子闪光 — Shaymin / Celebi)
// ---------------------------------------------------------------------------
export const SeedFlareCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1460,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let width = window.innerWidth;
    let height = window.innerHeight;

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 9 custom offscreen procedural sprites (zero shadowBlur!)
    const emeraldGlowSprite = createEmeraldGlowSprite(160);
    const goldenPollenGlowSprite = createGoldenPollenGlowSprite(96);
    const forestAuraSprite = createForestAuraSprite(160);
    const seedOrbSprite = createSeedOrbSprite(140);
    const greenLeafSprite = createLeafSprite(96, 64, false);
    const goldLeafSprite = createLeafSprite(96, 64, true);
    const gracideaPetalSprite = createGracideaPetalSprite(96, 72);
    const floralBloomSprite = createFloralBloomSprite(256);
    const sparkleSprite = createSparkleSprite(72);

    // Geometry anchors
    const primaryImpact = getBoxCenter(target);
    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const travelDist = Math.max(120, Math.hypot(dx, dy));
    const ux = dx / travelDist;
    const uy = dy / travelDist;
    const aimAngle = Math.atan2(dy, dx);
    const px = -uy;
    const py = ux;

    const effectiveCards: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const cardBursts: CardBurst[] = effectiveCards.map((rect, idx) => {
      const c = getBoxCenter(rect);
      const distFromOrigin = Math.hypot(c.x - origin.x, c.y - origin.y);
      const normDist = clamp01(distFromOrigin / Math.max(travelDist * 1.15, 280));
      return {
        cx: c.x,
        cy: c.y,
        width: rect.width,
        height: rect.height,
        startMs: 365 + normDist * 135 + (idx % 3) * 26,
        durationMs: 560,
        seed: idx * 2.13 + 0.7,
        spawned: false,
      };
    });

    // Angle 1: Inward-spiraling golden pollen motes during charge
    const chargeMotes: ChargeMote[] = Array.from({ length: 30 }, (_, i) => ({
      angle: (i / 30) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
      startDist: 64 + Math.random() * 98,
      swirlSpeed: 2.8 + Math.random() * 2.1,
      pullSpeed: 0.78 + Math.random() * 0.25,
      size: 11 + Math.random() * 14,
      golden: i % 3 !== 0,
      phase: Math.random() * Math.PI * 2,
    }));

    // Angle 2: Swirling botanical tornado ribbons between origin and target
    const tornadoRibbons: TornadoRibbon[] = Array.from({ length: 6 }, (_, i) => ({
      angleOffset: (i / 6) * Math.PI * 2,
      radiusMul: 0.72 + (i % 3) * 0.28,
      heightOffset: ((i % 2 === 0 ? 1 : -1) * 0.14),
      speed: 0.011 + (i % 3) * 0.0025,
      golden: i % 2 === 0,
    }));

    // Multi-layered shockwave domes (Angle 2 & 3)
    const maxScreenSpan = Math.hypot(width, height);
    const shockDomes: ShockDome[] = [
      // Origin bloom ring
      {
        x: origin.x,
        y: origin.y,
        startMs: 225,
        durationMs: 420,
        maxRadius: Math.min(340, Math.max(190, travelDist * 0.75)),
        aspectY: 0.88,
        rot: aimAngle * 0.2,
        petalLobes: 8,
        phase: 0.2,
        emeraldShell: true,
        lineWidth: 13,
      },
      // Primary impact outer sweeping floral dome
      {
        x: primaryImpact.x,
        y: primaryImpact.y,
        startMs: 385,
        durationMs: 560,
        maxRadius: Math.min(maxScreenSpan * 0.52, 540),
        aspectY: 0.68,
        rot: -0.06,
        petalLobes: 8,
        phase: 0.4,
        emeraldShell: true,
        lineWidth: 18,
      },
      // Secondary crisp wind ring
      {
        x: primaryImpact.x,
        y: primaryImpact.y,
        startMs: 435,
        durationMs: 520,
        maxRadius: Math.min(maxScreenSpan * 0.42, 420),
        aspectY: 0.56,
        rot: 0.08,
        petalLobes: 6,
        phase: 1.5,
        emeraldShell: true,
        lineWidth: 11,
      },
      // High-altitude golden botanical halo wave
      {
        x: primaryImpact.x,
        y: primaryImpact.y,
        startMs: 500,
        durationMs: 600,
        maxRadius: Math.min(maxScreenSpan * 0.6, 620),
        aspectY: 0.82,
        rot: -0.14,
        petalLobes: 10,
        phase: 2.3,
        emeraldShell: false,
        lineWidth: 9,
      },
    ];

    // Stateful physics particle arrays
    const leaves: LeafParticle[] = [];
    const petals: PetalParticle[] = [];
    const pollen: PollenParticle[] = [];
    const sparkles: SparkleParticle[] = [];

    const spawnLeafBurst = (cx: number, cy: number, count: number, speedMin: number, speedMax: number, goldenRatio = 0.38) => {
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        leaves.push({
          x: cx + (Math.random() - 0.5) * 26,
          y: cy + (Math.random() - 0.5) * 26,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1.2 + Math.random() * 2.2),
          life: 0,
          maxLife: 620 + Math.random() * 480,
          size: 20 + Math.random() * 20,
          rot: angle + (Math.random() - 0.5) * 1.2,
          vRot: (Math.random() - 0.5) * 0.16,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.006 + Math.random() * 0.005,
          swayAmp: 0.09 + Math.random() * 0.12,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.008 + Math.random() * 0.009,
          gravity: 0.065 + Math.random() * 0.045,
          drag: 0.962 + Math.random() * 0.015,
          golden: Math.random() < goldenRatio,
          trail: [],
        });
      }
    };

    const spawnPetalBurst = (cx: number, cy: number, count: number, speedMin: number, speedMax: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        petals.push({
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 32,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (1.8 + Math.random() * 2.5),
          life: 0,
          maxLife: 700 + Math.random() * 520,
          size: 16 + Math.random() * 16,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.13,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.005 + Math.random() * 0.004,
          swayAmp: 0.11 + Math.random() * 0.13,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.007 + Math.random() * 0.008,
          gravity: 0.048 + Math.random() * 0.032,
          drag: 0.966 + Math.random() * 0.012,
        });
      }
    };

    const spawnPollenBurst = (cx: number, cy: number, count: number, speedMin: number, speedMax: number) => {
      for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = speedMin + Math.random() * (speedMax - speedMin);
        pollen.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 28,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - (0.8 + Math.random() * 2.4),
          life: 0,
          maxLife: 540 + Math.random() * 520,
          size: 8 + Math.random() * 12,
          gravity: 0.055 + Math.random() * 0.04,
          drag: 0.955 + Math.random() * 0.02,
          swayPhase: Math.random() * Math.PI * 2,
          emerald: i % 4 === 0,
          trail: [],
        });
      }
    };

    const spawnSparkles = (cx: number, cy: number, spread: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const dist = Math.random() * spread;
        sparkles.push({
          x: cx + Math.cos(a) * dist,
          y: cy + Math.sin(a) * dist,
          vx: Math.cos(a) * (0.4 + Math.random() * 1.4),
          vy: Math.sin(a) * (0.4 + Math.random() * 1.4) - 0.8,
          life: 0,
          maxLife: 380 + Math.random() * 440,
          size: 16 + Math.random() * 22,
          rot: Math.random() * Math.PI,
          vRot: (Math.random() - 0.5) * 0.06,
          phase: Math.random() * Math.PI * 2,
        });
      }
    };

    let bloomTriggered = false;
    let climaxTriggered = false;
    let lastTrailTs = 0;
    let lastPollenRainTs = 0;
    let rafId = 0;
    const startTs = performance.now();
    let prevTs = startTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(48, Math.max(8, now - prevTs));
      const dtScale = dtMs / 16.67;
      prevTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Subtle camera shake during climax impact (380-660ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 375 && elapsed <= 680) {
        const sp = 1 - (elapsed - 375) / 305;
        const amp = 8.5 * sp * sp;
        shakeX = Math.sin(elapsed * 0.095) * amp + Math.cos(elapsed * 0.14) * amp * 0.4;
        shakeY = Math.cos(elapsed * 0.115) * amp * 0.85;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop Dim (LIGHT UI contrast: deep forest-emerald source-over veil)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 190);
      const dimOut = elapsed > durationMs - 440 ? 1 - easeInOutCubic((elapsed - (durationMs - 440)) / 440) : 1;
      const dimClimaxBoost =
        elapsed >= 360 && elapsed <= 820
          ? 0.12 * Math.sin(((elapsed - 360) / 460) * Math.PI)
          : 0;
      const dimAlpha = clamp01((0.36 * dimIn + dimClimaxBoost) * dimOut);
      if (dimAlpha > 0.005) {
        ctx.globalCompositeOperation = 'source-over';
        const bgGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          40,
          primaryImpact.x,
          primaryImpact.y,
          Math.max(width, height) * 0.85
        );
        bgGrad.addColorStop(0, `rgba(6, 56, 36, ${dimAlpha * 0.72})`);
        bgGrad.addColorStop(0.55, `rgba(4, 34, 22, ${dimAlpha * 0.94})`);
        bgGrad.addColorStop(1, `rgba(2, 22, 14, ${dimAlpha})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-20, -20, width + 40, height + 40);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Charge — Condensing Emerald Seed Orb & Pollen (0-320ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 340) {
        const chargeP = clamp01(elapsed / 250);
        const chargeFade = elapsed > 240 ? Math.max(0, 1 - (elapsed - 240) / 100) : 1;
        const pulse = 1 + Math.sin(elapsed * 0.045) * 0.08;

        // Saturated forest aura base (source-over)
        ctx.globalCompositeOperation = 'source-over';
        stampSprite(
          ctx,
          forestAuraSprite,
          origin.x,
          origin.y,
          (90 + chargeP * 110) * pulse,
          (90 + chargeP * 110) * pulse,
          elapsed * 0.003,
          0.78 * chargeFade
        );

        // Sprouting energy leaves unfurling in a crown around origin
        const frondCount = 6;
        for (let i = 0; i < frondCount; i++) {
          const a = (i / frondCount) * Math.PI * 2 + elapsed * 0.0055;
          const grow = easeOutCubic(clamp01((chargeP - 0.1) / 0.85));
          const rad = 18 + grow * 34;
          const lx = origin.x + Math.cos(a) * rad;
          const ly = origin.y + Math.sin(a) * rad;
          const lw = (24 + grow * 30);
          const lh = lw * 0.66;
          stampSprite(
            ctx,
            i % 2 === 0 ? goldLeafSprite : greenLeafSprite,
            lx,
            ly,
            lw,
            lh,
            a,
            (0.65 + 0.3 * grow) * chargeFade
          );
        }

        // Solid glowing emerald seed core
        const orbSz = (44 + easeOutCubic(chargeP) * 52) * pulse;
        stampSprite(
          ctx,
          seedOrbSprite,
          origin.x,
          origin.y,
          orbSz,
          orbSz,
          Math.sin(elapsed * 0.02) * 0.18,
          0.95 * chargeFade
        );

        // Additive luminous golden-emerald charge flare
        ctx.globalCompositeOperation = 'lighter';
        stampSprite(
          ctx,
          emeraldGlowSprite,
          origin.x,
          origin.y,
          (64 + chargeP * 86) * pulse,
          (64 + chargeP * 86) * pulse,
          0,
          0.86 * chargeFade
        );

        // Inward-spiraling golden pollen motes
        for (const m of chargeMotes) {
          const dist = Math.max(0, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const sz = m.size * (0.65 + 0.45 * chargeP + 0.1 * Math.sin(elapsed * 0.03 + m.phase));
          stampSprite(
            ctx,
            m.golden ? goldenPollenGlowSprite : emeraldGlowSprite,
            mx,
            my,
            sz,
            sz,
            0,
            0.9 * chargeFade
          );
        }
      }

      // Trigger one-shot origin bloom burst
      if (!bloomTriggered && elapsed >= 220) {
        bloomTriggered = true;
        spawnLeafBurst(origin.x, origin.y, 16, 4.5, 11.5, 0.5);
        spawnPetalBurst(origin.x, origin.y, 12, 3.0, 8.5);
        spawnPollenBurst(origin.x, origin.y, 24, 2.5, 9.5);
        spawnSparkles(origin.x, origin.y, 65, 10);
      }

      // ---------------------------------------------------------------------
      // Angle 2: Blooming Energy Flower & Botanical Tornado Sweep (210-650ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 200 && elapsed <= 680) {
        const bloomP = clamp01((elapsed - 200) / 380);
        const easedBloom = easeOutQuart(bloomP);
        const bloomFade = elapsed > 460 ? Math.max(0, 1 - (elapsed - 460) / 220) : 1;

        // Expanding multi-layered energy flower at origin
        ctx.globalCompositeOperation = 'source-over';
        const originFlowerSz = 54 + easedBloom * 240;
        stampSprite(
          ctx,
          floralBloomSprite,
          origin.x,
          origin.y,
          originFlowerSz,
          originFlowerSz,
          elapsed * 0.0022,
          0.9 * bloomFade
        );

        ctx.globalCompositeOperation = 'lighter';
        stampSprite(
          ctx,
          emeraldGlowSprite,
          origin.x,
          origin.y,
          originFlowerSz * 1.12,
          originFlowerSz * 1.12,
          0,
          0.54 * bloomFade
        );

        // Sweeping travel pulse from origin to primaryImpact (225-445ms)
        const travelP = clamp01((elapsed - 220) / 185);
        const easedTravel = easeOutCubic(travelP);
        const headX = origin.x + dx * easedTravel;
        const headY = origin.y + dy * easedTravel;
        const waveFade = elapsed > 480 ? Math.max(0, 1 - (elapsed - 480) / 180) : 1;

        // Spawn tornado leaves & petals along sweeping corridor
        if (elapsed - lastTrailTs > 22 && elapsed <= 510) {
          lastTrailTs = elapsed;
          const bt = Math.max(0.1, easedTravel * (0.35 + Math.random() * 0.65));
          const sx = origin.x + dx * bt + px * (Math.random() - 0.5) * 68;
          const sy = origin.y + dy * bt + py * (Math.random() - 0.5) * 68;
          leaves.push({
            x: sx,
            y: sy,
            vx: ux * (2.6 + Math.random() * 4.2) + px * (Math.random() - 0.5) * 3.8,
            vy: uy * (2.6 + Math.random() * 4.2) + py * (Math.random() - 0.5) * 3.8 - 1.2,
            life: 0,
            maxLife: 520 + Math.random() * 380,
            size: 18 + Math.random() * 18,
            rot: aimAngle + (Math.random() - 0.5) * 1.4,
            vRot: (Math.random() - 0.5) * 0.22,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 0.008,
            swayAmp: 0.1,
            flipPhase: Math.random() * Math.PI * 2,
            flipSpeed: 0.012,
            gravity: 0.04,
            drag: 0.96,
            golden: Math.random() < 0.45,
            trail: [],
          });
          if (Math.random() < 0.72) {
            petals.push({
              x: sx,
              y: sy,
              vx: ux * (2.2 + Math.random() * 3.5) + px * (Math.random() - 0.5) * 4.2,
              vy: uy * (2.2 + Math.random() * 3.5) + py * (Math.random() - 0.5) * 4.2 - 1.5,
              life: 0,
              maxLife: 620 + Math.random() * 420,
              size: 15 + Math.random() * 14,
              rot: Math.random() * Math.PI * 2,
              vRot: (Math.random() - 0.5) * 0.16,
              swayPhase: Math.random() * Math.PI * 2,
              swayFreq: 0.007,
              swayAmp: 0.12,
              flipPhase: Math.random() * Math.PI * 2,
              flipSpeed: 0.01,
              gravity: 0.038,
              drag: 0.968,
            });
          }
        }

        // Swirling emerald/gold tornado ribbons wrapping around the travel path
        ctx.save();
        for (const rib of tornadoRibbons) {
          ctx.globalCompositeOperation = 'source-over';
          ctx.beginPath();
          const steps = 26;
          for (let s = 0; s <= steps; s++) {
            const t = (s / steps) * easedTravel;
            const envelope = Math.sin(t * Math.PI);
            const swirlAng = t * Math.PI * 3.8 - elapsed * rib.speed + rib.angleOffset;
            const rad = (24 + envelope * 78) * rib.radiusMul;
            const offset = Math.sin(swirlAng) * rad + rib.heightOffset * envelope * 90;
            const rx = origin.x + dx * t + px * offset;
            const ry = origin.y + dy * t + py * offset;
            if (s === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.strokeStyle = rib.golden
            ? `rgba(16, 185, 129, ${0.58 * waveFade})`
            : `rgba(5, 150, 105, ${0.56 * waveFade})`;
          ctx.lineWidth = rib.golden ? 11 * waveFade : 8 * waveFade;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = rib.golden
            ? `rgba(254, 240, 138, ${0.68 * waveFade})`
            : `rgba(167, 243, 208, ${0.54 * waveFade})`;
          ctx.lineWidth = rib.golden ? 4.2 * waveFade : 3 * waveFade;
          ctx.stroke();
        }
        ctx.restore();

        // Leading radiant seed-flower comet head
        if (elapsed <= 460) {
          ctx.globalCompositeOperation = 'source-over';
          stampSprite(
            ctx,
            floralBloomSprite,
            headX,
            headY,
            108,
            108,
            elapsed * 0.009,
            0.94 * waveFade
          );
          stampSprite(
            ctx,
            seedOrbSprite,
            headX,
            headY,
            52,
            52,
            aimAngle + Math.PI * 0.5,
            0.95 * waveFade
          );
          ctx.globalCompositeOperation = 'lighter';
          stampSprite(
            ctx,
            emeraldGlowSprite,
            headX,
            headY,
            150,
            150,
            0,
            0.78 * waveFade
          );
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact Climax & Per-Card Floral Bursts (375-1020ms)
      // ---------------------------------------------------------------------
      if (!climaxTriggered && elapsed >= 380) {
        climaxTriggered = true;
        spawnLeafBurst(primaryImpact.x, primaryImpact.y, 28, 5.2, 15.5, 0.46);
        spawnPetalBurst(primaryImpact.x, primaryImpact.y, 24, 3.8, 12.2);
        spawnPollenBurst(primaryImpact.x, primaryImpact.y, 44, 3.0, 14.0);
        spawnSparkles(primaryImpact.x, primaryImpact.y, 175, 18);
      }

      // Continuous gentle golden pollen rain after climax (420-1120ms)
      if (elapsed >= 420 && elapsed <= 1120 && elapsed - lastPollenRainTs > 28) {
        lastPollenRainTs = elapsed;
        for (let k = 0; k < 3; k++) {
          pollen.push({
            x: Math.random() * width,
            y: -14 - Math.random() * 24,
            vx: (Math.random() - 0.5) * 1.4,
            vy: 2.2 + Math.random() * 2.8,
            life: 0,
            maxLife: 560 + Math.random() * 440,
            size: 7 + Math.random() * 9,
            gravity: 0.025,
            drag: 0.992,
            swayPhase: Math.random() * Math.PI * 2,
            emerald: k === 0,
            trail: [],
          });
        }
      }

      // Primary Impact Giant Radiant Floral Detonation
      if (elapsed >= 370 && elapsed <= 1060) {
        const ip = clamp01((elapsed - 370) / 690);
        const flowerExpand = easeOutQuart(clamp01((elapsed - 370) / 280));
        const flashFade = elapsed < 440
          ? easeOutCubic((elapsed - 370) / 70)
          : Math.max(0, 1 - (elapsed - 440) / 380);
        const bloomFade = Math.max(0, 1 - Math.pow(ip, 1.45));

        // Saturated forest aura base behind flower (source-over)
        ctx.globalCompositeOperation = 'source-over';
        const auraSz = 160 + flowerExpand * 360;
        stampSprite(
          ctx,
          forestAuraSprite,
          primaryImpact.x,
          primaryImpact.y,
          auraSz,
          auraSz,
          elapsed * 0.001,
          0.68 * bloomFade
        );

        // Counter-rotating multi-layered emerald-gold blossoms
        const mainFlowerSz = 90 + flowerExpand * 330;
        stampSprite(
          ctx,
          floralBloomSprite,
          primaryImpact.x,
          primaryImpact.y,
          mainFlowerSz,
          mainFlowerSz,
          elapsed * 0.0028,
          0.95 * bloomFade
        );
        stampSprite(
          ctx,
          floralBloomSprite,
          primaryImpact.x,
          primaryImpact.y,
          mainFlowerSz * 0.68,
          mainFlowerSz * 0.68,
          -elapsed * 0.0042 + 0.4,
          0.86 * bloomFade
        );

        // Blinding emerald-gold core flash (lighter)
        ctx.globalCompositeOperation = 'lighter';
        const flareSz = 120 + easeOutCubic(clamp01((elapsed - 370) / 160)) * 340;
        stampSprite(
          ctx,
          emeraldGlowSprite,
          primaryImpact.x,
          primaryImpact.y,
          flareSz,
          flareSz,
          0,
          0.95 * flashFade
        );
        stampSprite(
          ctx,
          goldenPollenGlowSprite,
          primaryImpact.x,
          primaryImpact.y,
          flareSz * 0.64,
          flareSz * 0.64,
          0,
          0.92 * flashFade
        );

        // Radiant botanical sunbeam rays at climax peak (380-660ms)
        if (elapsed >= 375 && elapsed <= 680) {
          const rayP = (elapsed - 375) / 305;
          const rayAlpha = Math.sin(rayP * Math.PI) * 0.62;
          const rayLen = 140 + easeOutCubic(rayP) * 290;
          ctx.save();
          ctx.translate(primaryImpact.x, primaryImpact.y);
          ctx.rotate(elapsed * 0.0012);
          for (let r = 0; r < 12; r++) {
            const ra = (r / 12) * Math.PI * 2;
            const len = rayLen * (r % 2 === 0 ? 1 : 0.72);
            const g = ctx.createLinearGradient(0, 0, Math.cos(ra) * len, Math.sin(ra) * len);
            g.addColorStop(0, `rgba(255, 251, 235, ${rayAlpha})`);
            g.addColorStop(0.35, `rgba(217, 249, 157, ${rayAlpha * 0.7})`);
            g.addColorStop(1, 'rgba(16, 185, 129, 0)');
            ctx.strokeStyle = g;
            ctx.lineWidth = r % 2 === 0 ? 9 * (1 - rayP * 0.5) : 5 * (1 - rayP * 0.5);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(Math.cos(ra) * 18, Math.sin(ra) * 18);
            ctx.lineTo(Math.cos(ra) * len, Math.sin(ra) * len);
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      // Per-card staggered botanical bloom bursts across cardRects
      for (const cb of cardBursts) {
        if (elapsed < cb.startMs || elapsed > cb.startMs + cb.durationMs) continue;
        if (!cb.spawned) {
          cb.spawned = true;
          spawnLeafBurst(cb.cx, cb.cy, 7, 3.0, 7.6, 0.4);
          spawnPetalBurst(cb.cx, cb.cy, 6, 2.2, 6.2);
          spawnPollenBurst(cb.cx, cb.cy, 10, 2.0, 7.5);
        }
        const cp = clamp01((elapsed - cb.startMs) / cb.durationMs);
        const fade = Math.max(0, 1 - Math.pow(cp, 1.35));
        const sz = Math.max(cb.width, cb.height) * (0.45 + easeOutCubic(cp) * 0.95);

        ctx.globalCompositeOperation = 'source-over';
        stampSprite(
          ctx,
          floralBloomSprite,
          cb.cx,
          cb.cy,
          sz * 0.82,
          sz * 0.82,
          cb.seed + elapsed * 0.0025,
          0.62 * fade
        );

        ctx.globalCompositeOperation = 'lighter';
        stampSprite(
          ctx,
          emeraldGlowSprite,
          cb.cx,
          cb.cy,
          sz * 0.92,
          sz * 0.92,
          0,
          0.52 * fade
        );
      }

      // Sweeping Multi-Layered Shockwave Domes
      for (const dome of shockDomes) {
        const dp = (elapsed - dome.startMs) / dome.durationMs;
        if (dp > 0 && dp < 1) {
          const fade = Math.pow(1 - dp, 1.25);
          drawWarpedShockRing(ctx, dome, dp, fade);
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Particles Update & Render
      // ---------------------------------------------------------------------
      // 1. Emerald & Golden Leaves (source-over first for crisp dark-on-light saturation)
      ctx.globalCompositeOperation = 'source-over';
      for (let i = leaves.length - 1; i >= 0; i--) {
        const p = leaves[i];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          leaves.splice(i, 1);
          continue;
        }
        const lp = p.life / p.maxLife;
        p.vx *= Math.pow(p.drag, dtScale);
        p.vy *= Math.pow(p.drag, dtScale);
        p.vx += Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp * dtScale;
        p.vy += p.gravity * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.rot += p.vRot * dtScale;
        p.flipPhase += p.flipSpeed * dtMs;

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 5) p.trail.shift();

        const alpha = lp < 0.12 ? lp / 0.12 : Math.max(0, 1 - (lp - 0.12) / 0.88);
        if (p.golden && p.trail.length >= 2) {
          ctx.strokeStyle = `rgba(217, 249, 157, ${0.42 * alpha})`;
          ctx.lineWidth = Math.max(1.2, p.size * 0.1 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t++) {
            ctx.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx.stroke();
        }

        const flipScaleY = 0.28 + 0.72 * Math.abs(Math.cos(p.flipPhase));
        stampSprite(
          ctx,
          p.golden ? goldLeafSprite : greenLeafSprite,
          p.x,
          p.y,
          p.size,
          p.size * 0.66,
          p.rot,
          alpha * 0.96,
          flipScaleY
        );
      }

      // 2. Gracidea Petals (source-over with gentle 3D tumble + sway)
      for (let i = petals.length - 1; i >= 0; i--) {
        const p = petals[i];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          petals.splice(i, 1);
          continue;
        }
        const lp = p.life / p.maxLife;
        p.vx *= Math.pow(p.drag, dtScale);
        p.vy *= Math.pow(p.drag, dtScale);
        p.vx += Math.sin(p.life * p.swayFreq + p.swayPhase) * p.swayAmp * dtScale;
        p.vy += p.gravity * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        p.rot += p.vRot * dtScale;
        p.flipPhase += p.flipSpeed * dtMs;

        const alpha = lp < 0.1 ? lp / 0.1 : Math.max(0, 1 - (lp - 0.1) / 0.9);
        const flipScaleY = 0.3 + 0.7 * Math.abs(Math.cos(p.flipPhase));
        stampSprite(
          ctx,
          gracideaPetalSprite,
          p.x,
          p.y,
          p.size,
          p.size * 0.75,
          p.rot,
          alpha * 0.95,
          flipScaleY
        );
      }

      // 3. Golden Pollen Rain & Burst Sparks (lighter with trailing streaks)
      ctx.globalCompositeOperation = 'lighter';
      for (let i = pollen.length - 1; i >= 0; i--) {
        const p = pollen[i];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          pollen.splice(i, 1);
          continue;
        }
        const lp = p.life / p.maxLife;
        p.vx *= Math.pow(p.drag, dtScale);
        p.vy *= Math.pow(p.drag, dtScale);
        p.vx += Math.sin(p.life * 0.008 + p.swayPhase) * 0.05 * dtScale;
        p.vy += p.gravity * dtScale;
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;

        p.trail.push({ x: p.x, y: p.y });
        if (p.trail.length > 6) p.trail.shift();

        const alpha = lp < 0.12 ? lp / 0.12 : Math.max(0, 1 - (lp - 0.12) / 0.88);
        if (p.trail.length >= 2) {
          ctx.strokeStyle = p.emerald
            ? `rgba(110, 231, 183, ${0.52 * alpha})`
            : `rgba(254, 240, 138, ${0.56 * alpha})`;
          ctx.lineWidth = Math.max(1, p.size * 0.22 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p.trail[0].x, p.trail[0].y);
          for (let t = 1; t < p.trail.length; t++) {
            ctx.lineTo(p.trail[t].x, p.trail[t].y);
          }
          ctx.stroke();
        }

        stampSprite(
          ctx,
          p.emerald ? emeraldGlowSprite : goldenPollenGlowSprite,
          p.x,
          p.y,
          p.size * 1.4,
          p.size * 1.4,
          0,
          alpha * 0.92
        );
      }

      // 4. Twinkling Botanical 4-Point Sparkles (lighter)
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const s = sparkles[i];
        s.life += dtMs;
        if (s.life >= s.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        const lp = s.life / s.maxLife;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rot += s.vRot * dtScale;
        const twinkle = 0.45 + 0.55 * Math.abs(Math.sin(s.life * 0.015 + s.phase));
        const alpha = (lp < 0.2 ? lp / 0.2 : Math.max(0, 1 - (lp - 0.2) / 0.8)) * twinkle;
        const sz = s.size * (0.65 + 0.45 * twinkle);
        stampSprite(ctx, sparkleSprite, s.x, s.y, sz, sz, s.rot, alpha);
      }

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin.x, origin.y, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};
