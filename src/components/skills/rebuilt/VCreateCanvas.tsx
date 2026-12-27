import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeEmber {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  crimson: boolean;
}

interface EmberParticle {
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
  crimson: boolean;
  gravity: number;
  drag: number;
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
  rotSpeed: number;
  phase: number;
  drag: number;
}

interface AshSmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
  dark: boolean;
  drag: number;
}

interface DebrisShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  gravity: number;
  drag: number;
  hot: boolean;
  trail: Point[];
}

interface ShockRing {
  x: number;
  y: number;
  rx: number;
  ry: number;
  growX: number;
  growY: number;
  angle: number;
  life: number;
  maxLife: number;
  lineWidth: number;
  kind: 'gold' | 'crimson' | 'smoke';
}

interface AfterimageStamp {
  x: number;
  y: number;
  scale: number;
  angle: number;
  alpha: number;
}

interface SpriteBank {
  fireGlow: HTMLCanvasElement;
  crimsonGlow: HTMLCanvasElement;
  crimsonCloud: HTMLCanvasElement;
  flamePlume: HTMLCanvasElement;
  flameLick: HTMLCanvasElement;
  charcoalSmoke: HTMLCanvasElement;
  vCrest: HTMLCanvasElement;
  sparkleStar: HTMLCanvasElement;
  machCone: HTMLCanvasElement;
}

// ---------------------------------------------------------------------------
// Utility Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (9 custom sprites)
// ---------------------------------------------------------------------------
function createFireGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 253, 240, 1)');
  grad.addColorStop(0.22, 'rgba(254, 240, 138, 0.90)');
  grad.addColorStop(0.48, 'rgba(249, 115, 22, 0.58)');
  grad.addColorStop(0.78, 'rgba(185, 28, 28, 0.24)');
  grad.addColorStop(1, 'rgba(153, 27, 27, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrimsonGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(251, 146, 60, 0.90)');
  grad.addColorStop(0.32, 'rgba(220, 38, 38, 0.66)');
  grad.addColorStop(0.68, 'rgba(127, 29, 29, 0.34)');
  grad.addColorStop(1, 'rgba(69, 10, 10, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCrimsonCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(69, 10, 10, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.5, size * 0.54, size * 0.45, 'rgba(185, 28, 28, 0.80)', 'rgba(127, 29, 29, 0.46)');
  stampLobe(size * 0.34, size * 0.42, size * 0.31, 'rgba(234, 88, 12, 0.62)', 'rgba(153, 27, 27, 0.30)');
  stampLobe(size * 0.66, size * 0.43, size * 0.30, 'rgba(153, 27, 27, 0.68)', 'rgba(69, 10, 10, 0.34)');
  stampLobe(size * 0.5, size * 0.28, size * 0.26, 'rgba(220, 38, 38, 0.56)', 'rgba(127, 29, 29, 0.22)');
  return c;
}

function createFlamePlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (
    cx: number,
    cy: number,
    rad: number,
    c0: string,
    c1: string,
    c2: string
  ) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, c0);
    g.addColorStop(0.46, c1);
    g.addColorStop(0.8, c2);
    g.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(
    size * 0.5,
    size * 0.54,
    size * 0.46,
    'rgba(249, 115, 22, 0.90)',
    'rgba(220, 38, 38, 0.66)',
    'rgba(127, 29, 29, 0.24)'
  );
  stampLobe(
    size * 0.35,
    size * 0.42,
    size * 0.30,
    'rgba(251, 146, 60, 0.84)',
    'rgba(234, 88, 12, 0.50)',
    'rgba(185, 28, 28, 0.14)'
  );
  stampLobe(
    size * 0.65,
    size * 0.40,
    size * 0.28,
    'rgba(249, 115, 22, 0.80)',
    'rgba(185, 28, 28, 0.48)',
    'rgba(127, 29, 29, 0.12)'
  );
  stampLobe(
    size * 0.48,
    size * 0.30,
    size * 0.24,
    'rgba(253, 224, 71, 0.80)',
    'rgba(249, 115, 22, 0.46)',
    'rgba(185, 28, 28, 0.10)'
  );
  stampLobe(
    size * 0.47,
    size * 0.56,
    size * 0.23,
    'rgba(255, 251, 235, 0.96)',
    'rgba(253, 224, 71, 0.82)',
    'rgba(249, 115, 22, 0.26)'
  );
  return c;
}

function createFlameLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const haloGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.7,
    0,
    width * 0.5,
    height * 0.7,
    width * 0.46
  );
  haloGrad.addColorStop(0, 'rgba(249, 115, 22, 0.54)');
  haloGrad.addColorStop(0.6, 'rgba(185, 28, 28, 0.24)');
  haloGrad.addColorStop(1, 'rgba(153, 27, 27, 0)');
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, width, height);

  const drawTongue = (
    scaleX: number,
    topY: number,
    baseY: number,
    tipOffsetX: number,
    stops: Array<[number, string]>
  ) => {
    const cx = width * 0.5;
    const hw = width * 0.42 * scaleX;
    const midY = (topY + baseY) * 0.52;
    const tipX = cx + tipOffsetX;
    const grad = ctx.createLinearGradient(cx, baseY, tipX, topY);
    for (const [offset, color] of stops) grad.addColorStop(offset, color);
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(
      cx - hw * 1.15,
      baseY - (baseY - midY) * 0.28,
      cx - hw * 0.85,
      midY + 2,
      tipX,
      topY
    );
    ctx.bezierCurveTo(
      cx + hw * 0.75,
      midY - 2,
      cx + hw * 1.1,
      baseY - (baseY - midY) * 0.34,
      cx,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  };

  drawTongue(1.0, height * 0.05, height * 0.94, width * 0.06, [
    [0, 'rgba(127, 29, 29, 0.90)'],
    [0.35, 'rgba(220, 38, 38, 0.92)'],
    [0.75, 'rgba(249, 115, 22, 0.86)'],
    [1, 'rgba(253, 224, 71, 0.15)'],
  ]);
  drawTongue(0.68, height * 0.16, height * 0.90, -width * 0.03, [
    [0, 'rgba(234, 88, 12, 0.95)'],
    [0.45, 'rgba(251, 146, 60, 0.95)'],
    [0.85, 'rgba(253, 224, 71, 0.90)'],
    [1, 'rgba(255, 251, 235, 0.2)'],
  ]);
  drawTongue(0.38, height * 0.32, height * 0.86, 0, [
    [0, 'rgba(253, 224, 71, 0.98)'],
    [0.55, 'rgba(255, 251, 235, 0.98)'],
    [1, 'rgba(255, 251, 235, 0.15)'],
  ]);
  return c;
}

function createCharcoalSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(28, 25, 23, 0.82)', 'rgba(41, 37, 36, 0.48)');
  lobe(size * 0.34, size * 0.42, size * 0.30, 'rgba(41, 37, 36, 0.72)', 'rgba(28, 25, 23, 0.34)');
  lobe(size * 0.66, size * 0.44, size * 0.29, 'rgba(68, 36, 30, 0.64)', 'rgba(28, 25, 23, 0.30)');
  lobe(size * 0.50, size * 0.30, size * 0.24, 'rgba(120, 53, 15, 0.32)', 'rgba(41, 37, 36, 0.24)');
  return c;
}

function createVCrestSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const apexY = height * 0.86;
  const topY = height * 0.12;
  const halfSpan = width * 0.41;

  // Wide radial thermal bloom around the apex & arms
  const bloom = ctx.createRadialGradient(cx, height * 0.52, 0, cx, height * 0.52, width * 0.48);
  bloom.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  bloom.addColorStop(0.38, 'rgba(249, 115, 22, 0.42)');
  bloom.addColorStop(0.75, 'rgba(185, 28, 28, 0.18)');
  bloom.addColorStop(1, 'rgba(127, 29, 29, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, width, height);

  const traceArm = (
    side: -1 | 1,
    thickness: number,
    tipExtend: number,
    apexLift: number
  ) => {
    const tipX = cx + side * (halfSpan + tipExtend * 0.55);
    const tipY = topY - tipExtend;
    const baseY = apexY - apexLift;
    const midX = cx + side * halfSpan * 0.54;
    const midY = (baseY + tipY) * 0.52;

    ctx.beginPath();
    ctx.moveTo(cx, baseY + thickness * 0.56);
    ctx.quadraticCurveTo(
      midX + side * thickness * 0.78,
      midY + thickness * 0.25,
      tipX,
      tipY
    );
    ctx.quadraticCurveTo(
      midX - side * thickness * 0.44,
      midY - thickness * 0.22,
      cx,
      baseY - thickness * 0.44
    );
    ctx.closePath();
  };

  // Layer 1: Dark crimson fiery silhouette for high-contrast Light UI visibility
  const outerGrad = ctx.createLinearGradient(cx, apexY, cx, topY);
  outerGrad.addColorStop(0, 'rgba(127, 29, 29, 0.96)');
  outerGrad.addColorStop(0.45, 'rgba(185, 28, 28, 0.92)');
  outerGrad.addColorStop(0.85, 'rgba(234, 88, 12, 0.84)');
  outerGrad.addColorStop(1, 'rgba(249, 115, 22, 0.35)');
  ctx.fillStyle = outerGrad;
  traceArm(-1, width * 0.135, height * 0.05, 0);
  ctx.fill();
  traceArm(1, width * 0.135, height * 0.05, 0);
  ctx.fill();

  // Layer 2: Blazing orange body
  const midGrad = ctx.createLinearGradient(cx, apexY, cx, topY);
  midGrad.addColorStop(0, 'rgba(234, 88, 12, 0.98)');
  midGrad.addColorStop(0.4, 'rgba(249, 115, 22, 0.96)');
  midGrad.addColorStop(0.82, 'rgba(251, 191, 36, 0.92)');
  midGrad.addColorStop(1, 'rgba(254, 240, 138, 0.45)');
  ctx.fillStyle = midGrad;
  traceArm(-1, width * 0.09, height * 0.025, height * 0.015);
  ctx.fill();
  traceArm(1, width * 0.09, height * 0.025, height * 0.015);
  ctx.fill();

  // Layer 3: Golden-yellow blazing razor
  const goldGrad = ctx.createLinearGradient(cx, apexY, cx, topY + height * 0.04);
  goldGrad.addColorStop(0, 'rgba(254, 240, 138, 1)');
  goldGrad.addColorStop(0.55, 'rgba(253, 224, 71, 0.98)');
  goldGrad.addColorStop(1, 'rgba(251, 146, 60, 0.50)');
  ctx.fillStyle = goldGrad;
  traceArm(-1, width * 0.052, 0, height * 0.028);
  ctx.fill();
  traceArm(1, width * 0.052, 0, height * 0.028);
  ctx.fill();

  // Layer 4: White-hot inner core
  const coreGrad = ctx.createLinearGradient(cx, apexY, cx, topY + height * 0.14);
  coreGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreGrad.addColorStop(0.55, 'rgba(255, 251, 235, 0.96)');
  coreGrad.addColorStop(1, 'rgba(254, 240, 138, 0.20)');
  ctx.fillStyle = coreGrad;
  traceArm(-1, width * 0.024, -height * 0.08, height * 0.038);
  ctx.fill();
  traceArm(1, width * 0.024, -height * 0.08, height * 0.038);
  ctx.fill();

  // Incandescent apex heart
  const heart = ctx.createRadialGradient(cx, apexY - height * 0.02, 0, cx, apexY - height * 0.02, width * 0.12);
  heart.addColorStop(0, 'rgba(255, 255, 255, 1)');
  heart.addColorStop(0.35, 'rgba(254, 240, 138, 0.92)');
  heart.addColorStop(0.75, 'rgba(249, 115, 22, 0.45)');
  heart.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = heart;
  ctx.beginPath();
  ctx.arc(cx, apexY - height * 0.02, width * 0.12, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createSparkleStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.46;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.72);
  glow.addColorStop(0, 'rgba(255, 255, 255, 1)');
  glow.addColorStop(0.32, 'rgba(254, 240, 138, 0.85)');
  glow.addColorStop(0.7, 'rgba(249, 115, 22, 0.30)');
  glow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 253, 240, 0.98)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? r : r * 0.16;
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createMachConeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const tipX = width * 0.94;
  const cy = height * 0.5;

  const coneGrad = ctx.createLinearGradient(tipX, cy, width * 0.04, cy);
  coneGrad.addColorStop(0, 'rgba(255, 253, 240, 0.94)');
  coneGrad.addColorStop(0.18, 'rgba(253, 224, 71, 0.72)');
  coneGrad.addColorStop(0.55, 'rgba(249, 115, 22, 0.36)');
  coneGrad.addColorStop(1, 'rgba(185, 28, 28, 0)');

  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(tipX, cy);
  ctx.lineTo(width * 0.04, height * 0.06);
  ctx.quadraticCurveTo(width * 0.24, cy, width * 0.04, height * 0.94);
  ctx.closePath();
  ctx.fill();

  const rimGrad = ctx.createLinearGradient(tipX, cy, width * 0.10, cy);
  rimGrad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  rimGrad.addColorStop(0.45, 'rgba(254, 240, 138, 0.58)');
  rimGrad.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.strokeStyle = rimGrad;
  ctx.lineWidth = Math.max(2, height * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(width * 0.12, height * 0.12);
  ctx.lineTo(tipX, cy);
  ctx.lineTo(width * 0.12, height * 0.88);
  ctx.stroke();

  return c;
}

function buildSprites(): SpriteBank {
  return {
    fireGlow: createFireGlowSprite(128),
    crimsonGlow: createCrimsonGlowSprite(128),
    crimsonCloud: createCrimsonCloudSprite(144),
    flamePlume: createFlamePlumeSprite(144),
    flameLick: createFlameLickSprite(76, 128),
    charcoalSmoke: createCharcoalSmokeSprite(144),
    vCrest: createVCrestSprite(260, 220),
    sparkleStar: createSparkleStarSprite(64),
    machCone: createMachConeSprite(180, 120),
  };
}

// ---------------------------------------------------------------------------
// Sprite Stamping Helpers
// ---------------------------------------------------------------------------
function stampRotated(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(img, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function stampFlameLick(
  ctx: CanvasRenderingContext2D,
  img: HTMLCanvasElement,
  baseX: number,
  baseY: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);
  ctx.drawImage(img, -w * 0.5, -h * 0.86, w, h);
  ctx.restore();
}

/** Draw a sharp high-contrast vector V-crest silhouette (source-over backing + additive core). */
function drawDynamicVCrest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  angle: number,
  alpha: number,
  pulse: number,
  sprites: SpriteBank
) {
  if (alpha <= 0.005) return;
  const w = 230 * scale * (1 + pulse * 0.07);
  const h = 195 * scale * (1 + pulse * 0.08);

  // Layer 1: source-over dark smoky crimson halo so the V reads powerfully on light UI
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  stampRotated(ctx, sprites.charcoalSmoke, x, y + h * 0.06, w * 1.18, h * 0.92, angle, alpha * 0.52);
  stampRotated(ctx, sprites.crimsonCloud, x, y, w * 1.24, h * 1.12, angle, alpha * 0.72);
  stampRotated(ctx, sprites.vCrest, x, y, w * 1.06, h * 1.06, angle, alpha * 0.96);
  ctx.restore();

  // Layer 2: additive blazing solar-gold core & twin flame tongues off the tips
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  stampRotated(ctx, sprites.vCrest, x, y, w, h, angle, alpha * 0.92);
  stampRotated(ctx, sprites.fireGlow, x, y + h * 0.14, w * 0.72, h * 0.62, angle, alpha * 0.72);

  // Sculpted vector blazing inner V lines for ultra-crisp edge definition
  ctx.translate(x, y);
  ctx.rotate(angle);
  const tipSpan = w * 0.39;
  const topY = -h * 0.34;
  const apexY = h * 0.34;

  const coreStroke = ctx.createLinearGradient(0, apexY, 0, topY);
  coreStroke.addColorStop(0, `rgba(255, 255, 255, ${alpha})`);
  coreStroke.addColorStop(0.55, `rgba(254, 240, 138, ${alpha * 0.9})`);
  coreStroke.addColorStop(1, `rgba(249, 115, 22, ${alpha * 0.25})`);
  ctx.strokeStyle = coreStroke;
  ctx.lineWidth = Math.max(2, 7.5 * scale);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-tipSpan, topY);
  ctx.lineTo(0, apexY);
  ctx.lineTo(tipSpan, topY);
  ctx.stroke();

  // Wing-tip flaring embers
  ctx.drawImage(
    sprites.sparkleStar,
    -tipSpan - 22 * scale,
    topY - 22 * scale,
    44 * scale,
    44 * scale
  );
  ctx.drawImage(
    sprites.sparkleStar,
    tipSpan - 22 * scale,
    topY - 22 * scale,
    44 * scale,
    44 * scale
  );
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component: VCreateCanvas (V热焰 / V-create — fire_vcreate, Victini)
// ---------------------------------------------------------------------------
export const VCreateCanvas: React.FC<SkillCanvasProps> = ({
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

    const sprites = buildSprites();

    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      canvas.style.width = `${vw}px`;
      canvas.style.height = `${vh}px`;
    };
    resize();
    window.addEventListener('resize', resize);

    const targetCenter = rectCenter(target);
    const chargeAnchor: Point = {
      x: origin.x,
      y: origin.y - 34,
    };

    const dx = targetCenter.x - chargeAnchor.x;
    const dy = targetCenter.y - chargeAnchor.y;
    const dist = Math.max(1, Math.hypot(dx, dy));
    const ux = dx / dist;
    const uy = dy / dist;
    const px = -uy;
    const py = ux;
    const flightAngle = Math.atan2(dy, dx);
    // Align the V-crest apex to point forward along the trajectory
    const crestFlightRot = flightAngle - Math.PI * 0.5;

    const impactAnchors: Point[] =
      cardRects.length > 0
        ? [targetCenter, ...cardRects.slice(0, 6).map(rectCenter)]
        : [targetCenter];

    // Pre-seed swirling inward charge embers (Angle 1)
    const chargeEmbers: ChargeEmber[] = [];
    for (let i = 0; i < 34; i++) {
      chargeEmbers.push({
        angle: (Math.PI * 2 * i) / 34 + Math.random() * 0.25,
        startDist: 72 + Math.random() * 110,
        swirlSpeed: (2.2 + Math.random() * 1.8) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.78 + Math.random() * 0.34,
        size: 10 + Math.random() * 16,
        crimson: i % 3 === 0,
      });
    }

    // Stateful physics particle pools
    const embers: EmberParticle[] = [];
    const sparkles: SparkleParticle[] = [];
    const smokePuffs: AshSmokePuff[] = [];
    const shards: DebrisShard[] = [];
    const shockRings: ShockRing[] = [];
    const afterimages: AfterimageStamp[] = [];

    let hasTriggeredImpact = false;
    let hasTriggeredSecondary = false;
    let lastTrailTs = -999;
    let lastAfterimageTs = -999;
    let lastCardBurstTs = -999;

    const spawnBurst = (cx: number, cy: number, power: number) => {
      // Heavy charcoal & crimson ash smoke clouds FIRST for rich contrast
      const smokeCount = Math.round(14 * power);
      for (let i = 0; i < smokeCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (1.6 + Math.random() * 5.2) * power;
        smokePuffs.push({
          x: cx + (Math.random() - 0.5) * 32,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - (0.6 + Math.random() * 1.6),
          life: 0,
          maxLife: 620 + Math.random() * 480,
          size: (48 + Math.random() * 58) * (0.75 + 0.35 * power),
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.018,
          alpha: 0.48 + Math.random() * 0.28,
          dark: i % 3 !== 0,
          drag: 0.945,
        });
      }

      // Ballistic incandescent embers with ribbon trails
      const emberCount = Math.round(28 * power);
      for (let i = 0; i < emberCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (3.4 + Math.random() * 9.8) * power;
        embers.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.4,
          life: 0,
          maxLife: 480 + Math.random() * 460,
          size: 8 + Math.random() * 12,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.012 + Math.random() * 0.008,
          swirlAmp: 0.08 + Math.random() * 0.08,
          crimson: i % 3 === 0,
          gravity: 0.11 + Math.random() * 0.07,
          drag: 0.968,
          trail: [{ x: cx, y: cy }],
        });
      }

      // Solar-gold sparkles
      const sparkCount = Math.round(18 * power);
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (2.6 + Math.random() * 8.4) * power;
        sparkles.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 0.8,
          life: 0,
          maxLife: 420 + Math.random() * 380,
          size: 14 + Math.random() * 18,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          phase: Math.random() * Math.PI * 2,
          drag: 0.955,
        });
      }

      // Molten/charred diamond shards
      const shardCount = Math.round(14 * power);
      for (let i = 0; i < shardCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = (4.8 + Math.random() * 10.6) * power;
        shards.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 2.6,
          life: 0,
          maxLife: 520 + Math.random() * 440,
          size: 5 + Math.random() * 7,
          rot: a,
          rotSpeed: (Math.random() - 0.5) * 0.24,
          gravity: 0.24,
          drag: 0.975,
          hot: i % 2 === 0,
          trail: [{ x: cx, y: cy }],
        });
      }

      // Tilted shockwave ellipses
      shockRings.push(
        {
          x: cx,
          y: cy,
          rx: 26 * power,
          ry: 12 * power,
          growX: 7.4 * power,
          growY: 3.1 * power,
          angle: (Math.random() - 0.5) * 0.24,
          life: 0,
          maxLife: 460,
          lineWidth: 10 * power,
          kind: 'smoke',
        },
        {
          x: cx,
          y: cy,
          rx: 22 * power,
          ry: 11 * power,
          growX: 8.8 * power,
          growY: 3.6 * power,
          angle: -0.1,
          life: 0,
          maxLife: 420,
          lineWidth: 6.5 * power,
          kind: 'crimson',
        },
        {
          x: cx,
          y: cy,
          rx: 18 * power,
          ry: 9 * power,
          growX: 10.2 * power,
          growY: 4.1 * power,
          angle: 0.08,
          life: 0,
          maxLife: 340,
          lineWidth: 4.2 * power,
          kind: 'gold',
        }
      );
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(34, Math.max(8, now - lastTime));
      const dtFactor = dt / 16.666;
      lastTime = now;

      if (elapsed >= durationMs) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, vw, vh);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      // ---------------------------------------------------------------------
      // Camera Shake & Pan Offset
      // ---------------------------------------------------------------------
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 230 && elapsed < 360) {
        const panP = (elapsed - 230) / 130;
        shakeX = -ux * 6 * Math.sin(panP * Math.PI);
        shakeY = -uy * 6 * Math.sin(panP * Math.PI);
      } else if (elapsed >= 360 && elapsed <= 840) {
        const decay = 1 - clamp01((elapsed - 360) / 480);
        const amp = 16 * decay * decay;
        shakeX = Math.sin(elapsed * 0.085) * amp + Math.cos(elapsed * 0.14) * amp * 0.35;
        shakeY = Math.cos(elapsed * 0.095) * amp * 0.85 + Math.sin(elapsed * 0.17) * amp * 0.3;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop Dim (source-over for crisp LIGHT UI contrast)
      // ---------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 220) {
        dimAlpha = 0.38 * easeOutCubic(elapsed / 220);
      } else if (elapsed < 760) {
        dimAlpha = 0.38 + 0.18 * Math.sin(clamp01((elapsed - 220) / 220) * Math.PI);
      } else {
        dimAlpha = 0.38 * (1 - easeInOutCubic(clamp01((elapsed - 760) / (durationMs - 760))));
      }
      if (dimAlpha > 0.005) {
        const bgGrad = ctx.createRadialGradient(
          targetCenter.x,
          targetCenter.y,
          40,
          targetCenter.x,
          targetCenter.y,
          Math.max(vw, vh) * 0.85
        );
        bgGrad.addColorStop(0, `rgba(45, 14, 10, ${dimAlpha * 0.92})`);
        bgGrad.addColorStop(0.55, `rgba(28, 12, 12, ${dimAlpha * 1.05})`);
        bgGrad.addColorStop(1, `rgba(18, 8, 8, ${dimAlpha * 1.25})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(-30, -30, vw + 60, vh + 60);
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge — Colossal Glowing V-Crest (0 - 300ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 330) {
        const chargeP = clamp01(elapsed / 220);
        const easedC = easeOutCubic(chargeP);
        const fadeOut = elapsed > 235 ? 1 - clamp01((elapsed - 235) / 95) : 1;
        const pulse = Math.sin(elapsed * 0.045);

        // Dark crimson heat aura under the crest
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        stampRotated(
          ctx,
          sprites.crimsonCloud,
          chargeAnchor.x,
          chargeAnchor.y,
          170 + easedC * 130,
          140 + easedC * 110,
          pulse * 0.08,
          0.68 * fadeOut
        );

        // Expanding golden shock arcs around Victini's ignition point
        ctx.strokeStyle = `rgba(253, 224, 71, ${0.58 * (1 - chargeP * 0.45) * fadeOut})`;
        ctx.lineWidth = 3.5;
        const arcR = 46 + easedC * 95;
        ctx.beginPath();
        ctx.arc(chargeAnchor.x, chargeAnchor.y, arcR, Math.PI * 0.95, Math.PI * 2.05);
        ctx.stroke();

        ctx.strokeStyle = `rgba(234, 88, 12, ${0.65 * fadeOut})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(chargeAnchor.x, chargeAnchor.y, arcR * 0.78, Math.PI * 1.1, Math.PI * 1.9);
        ctx.stroke();
        ctx.restore();

        // Swirling inward charge embers
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const orb of chargeEmbers) {
          const d = Math.max(4, orb.startDist * (1 - chargeP * orb.pullSpeed));
          const a = orb.angle + chargeP * orb.swirlSpeed;
          const ox = chargeAnchor.x + Math.cos(a) * d;
          const oy = chargeAnchor.y + Math.sin(a) * d * 0.85;
          const img = orb.crimson ? sprites.crimsonGlow : sprites.fireGlow;
          const sz = orb.size * (0.65 + 0.45 * chargeP);
          ctx.globalAlpha = 0.92 * fadeOut;
          ctx.drawImage(img, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
        }
        ctx.restore();

        // Sculpted flame licks erupting upward behind origin
        for (let i = 0; i < 6; i++) {
          const spread = (i - 2.5) * 0.24;
          const lickH = (56 + easedC * 78) * (i === 2 || i === 3 ? 1.18 : 0.82);
          stampFlameLick(
            ctx,
            sprites.flameLick,
            chargeAnchor.x + Math.sin(spread) * 32,
            chargeAnchor.y + 18,
            lickH * 0.58,
            lickH,
            spread + Math.sin(elapsed * 0.036 + i) * 0.12,
            0.78 * fadeOut
          );
        }

        // Iconic colossal V-shaped flame crest pulsing above origin
        const crestScale = 0.35 + easedC * 0.88 + pulse * 0.04;
        drawDynamicVCrest(
          ctx,
          chargeAnchor.x,
          chargeAnchor.y - 12 - easedC * 16,
          crestScale,
          0,
          (0.45 + 0.55 * easedC) * fadeOut,
          pulse,
          sprites
        );
      }

      // ---------------------------------------------------------------------
      // Angle 2: Trajectory / Camera Pan — V-Crest Rockets Forward (220 - 460ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 470) {
        const travelP = clamp01((elapsed - 220) / 140);
        const easedT = easeOutQuint(travelP);
        const headX = chargeAnchor.x + dx * easedT;
        const headY = chargeAnchor.y + dy * easedT;
        const beamFade = elapsed > 365 ? 1 - clamp01((elapsed - 365) / 105) : 1;

        // Drop crimson-gold V afterimages along the diagonal flight path
        if (elapsed - lastAfterimageTs > 22 && travelP < 1) {
          lastAfterimageTs = elapsed;
          afterimages.push({
            x: headX,
            y: headY,
            scale: 0.92 + travelP * 0.25,
            angle: crestFlightRot,
            alpha: 0.72,
          });
        }

        // Emit billowing trail smoke + embers
        if (elapsed - lastTrailTs > 16 && elapsed < 410) {
          lastTrailTs = elapsed;
          for (let k = 0; k < 2; k++) {
            const bt = Math.max(0.05, easedT * (0.35 + Math.random() * 0.65));
            const bx = chargeAnchor.x + dx * bt + (Math.random() - 0.5) * 34;
            const by = chargeAnchor.y + dy * bt + (Math.random() - 0.5) * 34;
            smokePuffs.push({
              x: bx,
              y: by,
              vx: -ux * 0.9 + (Math.random() - 0.5) * 1.8,
              vy: -uy * 0.9 - (0.6 + Math.random() * 1.0),
              life: 0,
              maxLife: 420 + Math.random() * 260,
              size: 38 + Math.random() * 34,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.02,
              alpha: 0.42,
              dark: k === 0,
              drag: 0.95,
            });
            embers.push({
              x: bx,
              y: by,
              vx: ux * (1.2 + Math.random() * 2.2) + (Math.random() - 0.5) * 2.4,
              vy: uy * (1.2 + Math.random() * 2.2) - (0.8 + Math.random() * 1.4),
              life: 0,
              maxLife: 340 + Math.random() * 260,
              size: 8 + Math.random() * 10,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.012,
              swirlAmp: 0.08,
              crimson: k === 0,
              gravity: 0.06,
              drag: 0.97,
              trail: [{ x: bx, y: by }],
            });
          }
        }

        // Roaring billowing plume corridor (source-over first)
        const trailCount = 16;
        for (let i = 0; i < trailCount; i++) {
          const t = i / (trailCount - 1);
          const dAlong = t * easedT;
          const wave = Math.sin(t * Math.PI * 3.2 - elapsed * 0.04) * 18 * Math.sin(t * Math.PI);
          const cx = chargeAnchor.x + dx * dAlong + px * wave;
          const cy = chargeAnchor.y + dy * dAlong + py * wave;
          const sz = (44 + 46 * t) * (0.9 + Math.sin(elapsed * 0.05 + i) * 0.1);
          stampRotated(ctx, sprites.charcoalSmoke, cx, cy, sz * 1.25, sz * 1.25, flightAngle + i * 0.4, 0.34 * beamFade);
          stampRotated(ctx, sprites.crimsonCloud, cx, cy, sz * 1.32, sz * 1.32, flightAngle + i * 0.6, 0.56 * beamFade);
          stampRotated(ctx, sprites.flamePlume, cx, cy, sz * 0.96, sz * 0.96, flightAngle + i * 0.3, 0.78 * beamFade);
        }

        // Supersonic Mach shock cones trailing behind the V-crest projectile
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let m = 0; m < 3; m++) {
          const lag = m * 58;
          const mx = headX - ux * lag;
          const my = headY - uy * lag;
          const mScale = 1.05 - m * 0.18;
          stampRotated(
            ctx,
            sprites.machCone,
            mx,
            my,
            195 * mScale,
            132 * mScale,
            flightAngle,
            (0.84 - m * 0.22) * beamFade
          );
        }
        ctx.restore();

        // Flying projectile V-crest
        drawDynamicVCrest(
          ctx,
          headX,
          headY,
          1.12 + 0.18 * travelP,
          crestFlightRot,
          beamFade,
          Math.sin(elapsed * 0.07),
          sprites
        );
      }

      // Render fading V afterimages
      for (let i = afterimages.length - 1; i >= 0; i--) {
        const ai = afterimages[i];
        ai.alpha -= 0.048 * dtFactor;
        if (ai.alpha <= 0.01) {
          afterimages.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        stampRotated(ctx, sprites.vCrest, ai.x, ai.y, 200 * ai.scale, 170 * ai.scale, ai.angle, ai.alpha * 0.45);
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(ctx, sprites.vCrest, ai.x, ai.y, 185 * ai.scale, 156 * ai.scale, ai.angle, ai.alpha * 0.55);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Climax — Massive V-Explosion (360 - 780ms+)
      // ---------------------------------------------------------------------
      if (elapsed >= 360 && !hasTriggeredImpact) {
        hasTriggeredImpact = true;
        spawnBurst(targetCenter.x, targetCenter.y, 1.38);
      }
      if (elapsed >= 470 && !hasTriggeredSecondary) {
        hasTriggeredSecondary = true;
        impactAnchors.slice(1).forEach((pt, idx) => {
          if (idx < 4) spawnBurst(pt.x, pt.y, 0.72);
        });
      }

      // Secondary flickering embers across card rects during climax
      if (elapsed >= 440 && elapsed <= 760 && elapsed - lastCardBurstTs > 72) {
        lastCardBurstTs = elapsed;
        for (const pt of impactAnchors) {
          embers.push({
            x: pt.x + (Math.random() - 0.5) * 48,
            y: pt.y + (Math.random() - 0.5) * 28,
            vx: (Math.random() - 0.5) * 4.5,
            vy: -(2.5 + Math.random() * 4.2),
            life: 0,
            maxLife: 380 + Math.random() * 320,
            size: 7 + Math.random() * 9,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.015,
            swirlAmp: 0.08,
            crimson: Math.random() < 0.35,
            gravity: 0.14,
            drag: 0.96,
            trail: [],
          });
        }
      }

      // Climax V-shaped explosive detonation banner
      if (elapsed >= 360 && elapsed <= 960) {
        const impP = clamp01((elapsed - 360) / 420);
        const fadeP = elapsed > 620 ? 1 - clamp01((elapsed - 620) / 340) : 1;
        const flashP = 1 - clamp01((elapsed - 360) / 140);

        // Source-over charcoal & crimson fire base cloud FIRST
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const baseSz = 190 + easeOutCubic(impP) * 270;
        stampRotated(ctx, sprites.charcoalSmoke, targetCenter.x, targetCenter.y + 18, baseSz * 1.18, baseSz * 0.88, impP * 0.25, 0.58 * fadeP);
        stampRotated(ctx, sprites.crimsonCloud, targetCenter.x, targetCenter.y, baseSz * 1.12, baseSz * 0.96, -impP * 0.3, 0.72 * fadeP);
        stampRotated(ctx, sprites.flamePlume, targetCenter.x, targetCenter.y, baseSz * 0.92, baseSz * 0.92, impP * 0.4, 0.86 * fadeP);
        ctx.restore();

        // Sculpted flame licks erupting from impact ring
        const lickCount = 10;
        for (let i = 0; i < lickCount; i++) {
          const a = (Math.PI * 2 * i) / lickCount + Math.sin(elapsed * 0.02 + i) * 0.08;
          const r = 34 + easeOutCubic(impP) * 86;
          const lickH = (58 + (1 - impP * 0.3) * 84) * (i % 2 === 0 ? 1.15 : 0.82);
          stampFlameLick(
            ctx,
            sprites.flameLick,
            targetCenter.x + Math.cos(a) * r,
            targetCenter.y + Math.sin(a) * r * 0.7,
            lickH * 0.56,
            lickH,
            a + Math.PI * 0.5,
            0.78 * fadeP
          );
        }

        // Giant explosive V-crest detonation radiating across target
        const climaxScale = 1.05 + easeOutCubic(impP) * 1.18;
        drawDynamicVCrest(
          ctx,
          targetCenter.x,
          targetCenter.y - 16 - easeOutCubic(impP) * 18,
          climaxScale,
          Math.sin(impP * Math.PI) * 0.05,
          fadeP,
          Math.sin(elapsed * 0.06),
          sprites
        );

        // Initial blinding golden-white impact flash
        if (flashP > 0.01) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const fSz = 260 + (1 - flashP) * 280;
          ctx.globalAlpha = flashP * 0.95;
          ctx.drawImage(sprites.fireGlow, targetCenter.x - fSz * 0.5, targetCenter.y - fSz * 0.5, fSz, fSz);
          const starSz = 210 + (1 - flashP) * 180;
          stampRotated(ctx, sprites.sparkleStar, targetCenter.x, targetCenter.y, starSz, starSz, flashP * 0.4, flashP * 0.9);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Update & Draw Smoke Puffs (source-over)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const s = smokePuffs[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        const p = s.life / s.maxLife;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.vx *= s.drag;
        s.vy *= s.drag;
        s.vy -= 0.03 * dtFactor;
        s.rot += s.rotSpeed * dtFactor;
        const sz = s.size * (0.72 + p * 0.95);
        const alpha = s.alpha * Math.sin(p * Math.PI) * (1 - p * 0.25);
        stampRotated(
          ctx,
          s.dark ? sprites.charcoalSmoke : sprites.crimsonCloud,
          s.x,
          s.y,
          sz,
          sz,
          s.rot,
          alpha
        );
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Update & Draw Shockwave Ellipses
      // ---------------------------------------------------------------------
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const r = shockRings[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          shockRings.splice(i, 1);
          continue;
        }
        const p = r.life / r.maxLife;
        r.rx += r.growX * dtFactor * (1 - p * 0.45);
        r.ry += r.growY * dtFactor * (1 - p * 0.45);
        const alpha = (1 - p) * (1 - p * 0.2);

        ctx.save();
        ctx.translate(r.x, r.y);
        ctx.rotate(r.angle);
        ctx.globalCompositeOperation = r.kind === 'smoke' ? 'source-over' : 'lighter';
        ctx.strokeStyle =
          r.kind === 'smoke'
            ? `rgba(41, 37, 36, ${alpha * 0.65})`
            : r.kind === 'crimson'
              ? `rgba(220, 38, 38, ${alpha * 0.85})`
              : `rgba(254, 240, 138, ${alpha * 0.96})`;
        ctx.lineWidth = Math.max(1, r.lineWidth * (1 - p * 0.65));
        ctx.beginPath();
        ctx.ellipse(0, 0, Math.max(1, r.rx), Math.max(1, r.ry), 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Draw Debris Shards (source-over trail + glowing diamond)
      // ---------------------------------------------------------------------
      for (let i = shards.length - 1; i >= 0; i--) {
        const d = shards[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        const p = d.life / d.maxLife;
        d.x += d.vx * dtFactor;
        d.y += d.vy * dtFactor;
        d.vx *= d.drag;
        d.vy = d.vy * d.drag + d.gravity * dtFactor;
        d.rot += d.rotSpeed * dtFactor;
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 6) d.trail.shift();

        const alpha = 1 - p * p;
        if (d.trail.length >= 2) {
          ctx.save();
          ctx.strokeStyle = d.hot
            ? `rgba(249, 115, 22, ${alpha * 0.72})`
            : `rgba(68, 64, 60, ${alpha * 0.62})`;
          ctx.lineWidth = Math.max(1, d.size * 0.45 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          for (let t = 1; t < d.trail.length; t++) {
            ctx.lineTo(d.trail[t].x, d.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.translate(d.x, d.y);
        ctx.rotate(d.rot);
        ctx.fillStyle = d.hot
          ? `rgba(254, 240, 138, ${alpha})`
          : `rgba(41, 37, 36, ${alpha * 0.92})`;
        const s = d.size * (0.8 + 0.2 * (1 - p));
        ctx.beginPath();
        ctx.moveTo(s * 1.4, 0);
        ctx.lineTo(0, s * 0.6);
        ctx.lineTo(-s * 1.4, 0);
        ctx.lineTo(0, -s * 0.6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Draw Ballistic Embers (additive glow + ribbon trail)
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        const p = e.life / e.maxLife;
        const swirl = Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp;
        e.vx += swirl * dtFactor;
        e.x += e.vx * dtFactor;
        e.y += e.vy * dtFactor;
        e.vx *= e.drag;
        e.vy = e.vy * e.drag + e.gravity * dtFactor;
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 7) e.trail.shift();

        const alpha = (1 - p * p) * 0.95;
        if (e.trail.length >= 2) {
          ctx.strokeStyle = e.crimson
            ? `rgba(220, 38, 38, ${alpha * 0.65})`
            : `rgba(253, 224, 71, ${alpha * 0.72})`;
          ctx.lineWidth = Math.max(1.2, e.size * 0.32 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let t = 1; t < e.trail.length; t++) {
            ctx.lineTo(e.trail[t].x, e.trail[t].y);
          }
          ctx.stroke();
        }

        const sz = e.size * (1 - p * 0.35);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          e.crimson ? sprites.crimsonGlow : sprites.fireGlow,
          e.x - sz * 0.5,
          e.y - sz * 0.5,
          sz,
          sz
        );
      }

      // ---------------------------------------------------------------------
      // Update & Draw Solar Sparkles
      // ---------------------------------------------------------------------
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        const p = sp.life / sp.maxLife;
        sp.x += sp.vx * dtFactor;
        sp.y += sp.vy * dtFactor;
        sp.vx *= sp.drag;
        sp.vy *= sp.drag;
        sp.rot += sp.rotSpeed * dtFactor;
        const twinkle = 0.6 + 0.4 * Math.sin(sp.life * 0.03 + sp.phase);
        const alpha = (1 - p) * twinkle;
        const sz = sp.size * (1 - p * 0.25);
        stampRotated(ctx, sprites.sparkleStar, sp.x, sp.y, sz, sz, sp.rot, alpha);
      }
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      window.removeEventListener('resize', resize);
      cancelAnimationFrame(rafId);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);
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
