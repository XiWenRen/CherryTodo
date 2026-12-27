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
  buoyancy: number;
  drag: number;
  crimson: boolean;
  trail: Point[];
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  buoyancy: number;
  drag: number;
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
  growRate: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
}

interface CardCombustion {
  x: number;
  y: number;
  w: number;
  h: number;
  igniteAt: number;
  intensity: number;
  scorchAlpha: number;
  seed: number;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (9 baked sprites, ZERO shadowBlur)
// ---------------------------------------------------------------------------
function createFireGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 252, 235, 0.98)');
  grad.addColorStop(0.22, 'rgba(254, 240, 138, 0.90)');
  grad.addColorStop(0.48, 'rgba(251, 146, 60, 0.56)');
  grad.addColorStop(0.78, 'rgba(220, 38, 38, 0.22)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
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
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(251, 191, 36, 0.88)');
  grad.addColorStop(0.32, 'rgba(234, 88, 12, 0.66)');
  grad.addColorStop(0.68, 'rgba(153, 27, 27, 0.34)');
  grad.addColorStop(1, 'rgba(127, 29, 29, 0)');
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
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.54, mid);
    g.addColorStop(1, 'rgba(127, 29, 29, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Rich dark crimson / burnt orange outer silhouette for high contrast on light UI
  stampLobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(185, 28, 28, 0.78)', 'rgba(127, 29, 29, 0.44)');
  stampLobe(size * 0.34, size * 0.44, size * 0.31, 'rgba(220, 38, 38, 0.58)', 'rgba(153, 27, 27, 0.28)');
  stampLobe(size * 0.66, size * 0.46, size * 0.29, 'rgba(194, 65, 12, 0.54)', 'rgba(127, 29, 29, 0.26)');
  stampLobe(size * 0.48, size * 0.30, size * 0.26, 'rgba(234, 88, 12, 0.48)', 'rgba(153, 27, 27, 0.20)');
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
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.46, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(185, 28, 28, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(
    size * 0.50,
    size * 0.54,
    size * 0.45,
    'rgba(249, 115, 22, 0.90)',
    'rgba(220, 38, 38, 0.68)',
    'rgba(153, 27, 27, 0.22)'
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
    size * 0.64,
    size * 0.42,
    size * 0.28,
    'rgba(249, 115, 22, 0.80)',
    'rgba(220, 38, 38, 0.48)',
    'rgba(185, 28, 28, 0.12)'
  );
  stampLobe(
    size * 0.48,
    size * 0.28,
    size * 0.24,
    'rgba(253, 224, 71, 0.78)',
    'rgba(249, 115, 22, 0.42)',
    'rgba(220, 38, 38, 0.08)'
  );
  // Off-center incandescent core pocket
  stampLobe(
    size * 0.48,
    size * 0.56,
    size * 0.22,
    'rgba(255, 252, 235, 0.95)',
    'rgba(253, 224, 71, 0.78)',
    'rgba(249, 115, 22, 0.22)'
  );
  return c;
}

function drawSculptedTonguePath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  hw: number,
  topY: number,
  baseY: number,
  tipOffsetX: number
) {
  const midY = (topY + baseY) * 0.52;
  const tipX = cx + tipOffsetX;
  ctx.beginPath();
  ctx.moveTo(cx, baseY);
  ctx.bezierCurveTo(
    cx - hw * 1.18,
    baseY - (baseY - midY) * 0.26,
    cx - hw * 0.84,
    midY + 3,
    tipX,
    topY
  );
  ctx.bezierCurveTo(
    cx + hw * 0.94,
    midY - 3,
    cx + hw * 1.14,
    baseY - (baseY - midY) * 0.24,
    cx,
    baseY
  );
  ctx.closePath();
}

function createOuterFlameLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const paintLayer = (scaleX: number, topY: number, baseY: number, tipX: number, stops: Array<[number, string]>) => {
    const g = ctx.createLinearGradient(cx, baseY, cx + tipX, topY);
    for (const [o, col] of stops) g.addColorStop(o, col);
    ctx.fillStyle = g;
    drawSculptedTonguePath(ctx, cx, width * 0.43 * scaleX, topY, baseY, tipX);
    ctx.fill();
  };

  paintLayer(1.0, height * 0.05, height * 0.93, width * 0.06, [
    [0, 'rgba(153, 27, 27, 0.90)'],
    [0.42, 'rgba(185, 28, 28, 0.86)'],
    [0.78, 'rgba(234, 88, 12, 0.64)'],
    [1, 'rgba(127, 29, 29, 0.14)'],
  ]);
  paintLayer(0.68, height * 0.16, height * 0.89, width * 0.03, [
    [0, 'rgba(234, 88, 12, 0.92)'],
    [0.52, 'rgba(249, 115, 22, 0.86)'],
    [1, 'rgba(185, 28, 28, 0.18)'],
  ]);
  return c;
}

function createCoreFlameLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const paintLayer = (scaleX: number, topY: number, baseY: number, tipX: number, stops: Array<[number, string]>) => {
    const g = ctx.createLinearGradient(cx, baseY, cx + tipX, topY);
    for (const [o, col] of stops) g.addColorStop(o, col);
    ctx.fillStyle = g;
    drawSculptedTonguePath(ctx, cx, width * 0.40 * scaleX, topY, baseY, tipX);
    ctx.fill();
  };

  paintLayer(0.95, height * 0.10, height * 0.90, width * 0.04, [
    [0, 'rgba(249, 115, 22, 0.90)'],
    [0.45, 'rgba(250, 204, 21, 0.94)'],
    [1, 'rgba(251, 146, 60, 0.12)'],
  ]);
  paintLayer(0.56, height * 0.24, height * 0.85, -width * 0.01, [
    [0, 'rgba(254, 249, 195, 0.98)'],
    [0.55, 'rgba(253, 224, 71, 0.92)'],
    [1, 'rgba(250, 204, 21, 0.18)'],
  ]);
  return c;
}

function createCharcoalSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, rad: number, a0: number, a1: number) => {
    const g = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, Math.max(1, rad));
    g.addColorStop(0, `rgba(41, 32, 28, ${a0})`);
    g.addColorStop(0.55, `rgba(68, 52, 46, ${a1})`);
    g.addColorStop(1, 'rgba(28, 25, 23, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(size * 0.50, size * 0.52, size * 0.44, 0.46, 0.22);
  lobe(size * 0.36, size * 0.42, size * 0.30, 0.34, 0.14);
  lobe(size * 0.65, size * 0.44, size * 0.29, 0.32, 0.14);
  return c;
}

function createScorchRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, r * 0.18, r, r, r * 0.96);
  g.addColorStop(0, 'rgba(28, 25, 23, 0)');
  g.addColorStop(0.45, 'rgba(68, 36, 26, 0.34)');
  g.addColorStop(0.68, 'rgba(153, 27, 27, 0.40)');
  g.addColorStop(0.84, 'rgba(28, 25, 23, 0.22)');
  g.addColorStop(1, 'rgba(28, 25, 23, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createEmberStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = cx;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(255, 252, 235, 0.98)');
  grad.addColorStop(0.30, 'rgba(253, 224, 71, 0.72)');
  grad.addColorStop(0.66, 'rgba(249, 115, 22, 0.28)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  const outer = size * 0.46;
  const inner = size * 0.09;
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
  return c;
}

// ---------------------------------------------------------------------------
// Draw Helpers
// ---------------------------------------------------------------------------
function stampRotatedSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.01 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function stampFlameLick(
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
  ctx.drawImage(sprite, -w * 0.5, -h * 0.84, w, h);
  ctx.restore();
}

function drawSupersonicNozzleRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  angle: number,
  radiusX: number,
  radiusY: number,
  alpha: number,
  isLighter: boolean
) {
  if (alpha <= 0.01 || radiusX <= 1 || radiusY <= 1) return;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(angle);
  if (isLighter) {
    ctx.globalCompositeOperation = 'lighter';
  }
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = isLighter ? '#FEF08A' : '#991B1B';
  ctx.lineWidth = isLighter ? 2.4 : 4.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

// ---------------------------------------------------------------------------
// Main Component — 喷射火焰 / Flamethrower (fire_mid)
// ---------------------------------------------------------------------------
export const FlamethrowerCanvas: React.FC<SkillCanvasProps> = ({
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 9 procedural sprites
    const fireGlowSprite = createFireGlowSprite(64);
    const crimsonGlowSprite = createCrimsonGlowSprite(64);
    const crimsonCloudSprite = createCrimsonCloudSprite(96);
    const flamePlumeSprite = createFlamePlumeSprite(84);
    const outerFlameLickSprite = createOuterFlameLickSprite(56, 88);
    const coreFlameLickSprite = createCoreFlameLickSprite(48, 80);
    const charcoalSmokeSprite = createCharcoalSmokeSprite(72);
    const scorchRingSprite = createScorchRingSprite(96);
    const emberStarSprite = createEmberStarSprite(32);

    // Resolve target cards sorted left-to-right for sweeping conical jet
    const sourceRects: RectBox[] =
      cardRects.length > 0
        ? [...cardRects]
        : [
            target.width > 0 && target.height > 0
              ? target
              : { x: w * 0.5 - 110, y: h * 0.42 - 44, width: 220, height: 88 },
          ];
    sourceRects.sort((a, b) => a.x + a.width * 0.5 - (b.x + b.width * 0.5));

    const combustions: CardCombustion[] = sourceRects.map((rect, idx) => {
      const igniteProgress =
        sourceRects.length === 1 ? 0 : idx / Math.max(1, sourceRects.length - 1);
      return {
        x: rect.x + rect.width * 0.5,
        y: rect.y + rect.height * 0.5,
        w: Math.max(84, rect.width),
        h: Math.max(48, rect.height),
        igniteAt: 340 + igniteProgress * 240,
        intensity: 0,
        scorchAlpha: 0,
        seed: idx * 2.13 + 0.7,
      };
    });

    const primaryTarget: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const baseDx = primaryTarget.x - origin.x;
    const baseDy = primaryTarget.y - origin.y;
    const baseDist = Math.max(1, Math.hypot(baseDx, baseDy));
    const baseUx = baseDx / baseDist;
    const baseUy = baseDy / baseDist;
    const muzzlePt: Point = {
      x: origin.x + baseUx * 26,
      y: origin.y + baseUy * 26,
    };

    // Charge vortex embers spiraling into nozzle
    const chargeEmbers: ChargeEmber[] = Array.from({ length: 28 }, (_, i) => ({
      angle: (i / 28) * Math.PI * 2 + Math.random() * 0.4,
      startDist: 42 + Math.random() * 44,
      swirlSpeed: (2.8 + Math.random() * 2.2) * (i % 2 === 0 ? 1 : -1),
      pullSpeed: 0.72 + Math.random() * 0.28,
      size: 10 + Math.random() * 14,
      crimson: i % 3 === 0,
    }));

    // Stateful physics arrays
    const embers: EmberParticle[] = [];
    const sparks: SparkParticle[] = [];
    const smokes: SmokePuff[] = [];

    let lastStreamEmitTs = 0;
    let lastMuzzleSmokeTs = 0;
    let lastImpactEmitTs = 0;
    let prevTs = performance.now();
    const startTs = prevTs;
    let rafId = 0;

    // Helper: compute sweeping jet target position across cardRects
    const getSweepTarget = (elapsed: number): Point => {
      if (combustions.length === 1) {
        const wobble = Math.sin(elapsed * 0.018) * 18;
        const wobbleY = Math.cos(elapsed * 0.014) * 10;
        return { x: combustions[0].x + wobble, y: combustions[0].y + wobbleY };
      }
      if (elapsed < 360) {
        return { x: combustions[0].x, y: combustions[0].y };
      }
      // Sweep left-to-right (360-580ms), then hold/sweep gently back (580-940ms)
      let sweepU: number;
      if (elapsed <= 580) {
        sweepU = clamp01((elapsed - 360) / 220);
      } else {
        const backU = clamp01((elapsed - 580) / 360);
        sweepU = 1 - Math.sin(backU * Math.PI) * 0.45;
      }
      const scaled = sweepU * (combustions.length - 1);
      const i0 = Math.floor(scaled);
      const i1 = Math.min(combustions.length - 1, i0 + 1);
      const frac = scaled - i0;
      const sway = Math.sin(elapsed * 0.024) * 14;
      return {
        x: lerp(combustions[i0].x, combustions[i1].x, frac),
        y: lerp(combustions[i0].y, combustions[i1].y, frac) + sway,
      };
    };

    const spawnEmber = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxLife: number,
      size: number,
      crimson: boolean
    ) => {
      if (embers.length >= 220) embers.shift();
      embers.push({
        x,
        y,
        vx,
        vy,
        life: 0,
        maxLife,
        size,
        swirlPhase: Math.random() * Math.PI * 2,
        swirlFreq: 0.008 + Math.random() * 0.01,
        swirlAmp: 0.06 + Math.random() * 0.09,
        buoyancy: 0.065 + Math.random() * 0.055,
        drag: 0.965 + Math.random() * 0.015,
        crimson,
        trail: [{ x, y }],
      });
    };

    const spawnSpark = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxLife: number,
      size: number
    ) => {
      if (sparks.length >= 140) sparks.shift();
      sparks.push({
        x,
        y,
        vx,
        vy,
        life: 0,
        maxLife,
        size,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.24,
        buoyancy: 0.045 + Math.random() * 0.04,
        drag: 0.955,
        trail: [{ x, y }],
      });
    };

    const spawnSmoke = (
      x: number,
      y: number,
      vx: number,
      vy: number,
      maxLife: number,
      size: number,
      alpha: number
    ) => {
      if (smokes.length >= 90) smokes.shift();
      smokes.push({
        x,
        y,
        vx,
        vy,
        life: 0,
        maxLife,
        size,
        growRate: 0.045 + Math.random() * 0.04,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.018,
        alpha,
      });
    };

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(8, now - prevTs));
      const dtScale = dt / 16.667;
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      if (elapsed >= durationMs) {
        return;
      }

      const globalFade = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Subtle damped camera shake peaking during impact climax (360-780ms)
      let shakeMag = 0;
      if (elapsed >= 320 && elapsed <= 920) {
        const peakEnv =
          elapsed < 420
            ? clamp01((elapsed - 320) / 100)
            : elapsed <= 760
              ? 0.85 + 0.15 * Math.sin(elapsed * 0.045)
              : clamp01((920 - elapsed) / 160);
        shakeMag = peakEnv * 4.8;
      }
      const shakeX = shakeMag > 0 ? Math.sin(elapsed * 0.075) * shakeMag : 0;
      const shakeY = shakeMag > 0 ? Math.cos(elapsed * 0.092) * shakeMag * 0.72 : 0;

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Subtle warm backdrop tint during peak roar so flames feel grounded on light UI
      const dimAlpha =
        elapsed < 220
          ? (elapsed / 220) * 0.08
          : elapsed <= 820
            ? 0.08 + Math.sin(elapsed * 0.025) * 0.012
            : Math.max(0, 0.08 * (1 - (elapsed - 820) / 420));
      if (dimAlpha > 0.004) {
        ctx.fillStyle = `rgba(54, 18, 12, ${dimAlpha.toFixed(3)})`;
        ctx.fillRect(-16, -16, w + 32, h + 32);
      }

      // Compute current dynamic aim vector
      const sweepTarget = getSweepTarget(elapsed);
      const aimDx = sweepTarget.x - muzzlePt.x;
      const aimDy = sweepTarget.y - muzzlePt.y;
      const aimDist = Math.max(1, Math.hypot(aimDx, aimDy));
      const ux = aimDx / aimDist;
      const uy = aimDy / aimDist;
      const px = -uy;
      const py = ux;
      const aimAngle = Math.atan2(uy, ux);

      // ---------------------------------------------------------------------
      // Phase 1: Caster Heat Charge & Swirling Ember Vortex (0 - 240ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 280) {
        const chargeP = easeOutCubic(elapsed / 200);
        const fadeOut = elapsed > 200 ? clamp01((280 - elapsed) / 80) : 1;

        if (elapsed - lastMuzzleSmokeTs > 36 && elapsed < 220) {
          lastMuzzleSmokeTs = elapsed;
          spawnSmoke(
            muzzlePt.x + (Math.random() - 0.5) * 20,
            muzzlePt.y + (Math.random() - 0.5) * 14,
            (Math.random() - 0.5) * 0.6,
            -0.9 - Math.random() * 0.8,
            420 + Math.random() * 220,
            26 + Math.random() * 14,
            0.34
          );
        }

        // Source-over dark crimson muzzle envelope first (light UI contrast)
        const outerSz = 48 + chargeP * 54;
        stampRotatedSprite(
          ctx,
          crimsonCloudSprite,
          muzzlePt.x,
          muzzlePt.y,
          outerSz * 1.15,
          outerSz * 1.15,
          aimAngle + elapsed * 0.008,
          0.66 * fadeOut
        );
        stampRotatedSprite(
          ctx,
          crimsonGlowSprite,
          origin.x + ux * 10,
          origin.y + uy * 10,
          outerSz,
          outerSz,
          aimAngle,
          0.74 * fadeOut
        );

        // Sculpted crimson outer tongues flaring toward target
        for (let t = 0; t < 5; t++) {
          const spread = (t - 2) * 0.24;
          const wobble = Math.sin(elapsed * 0.036 + t * 1.9) * 0.12;
          const lickH = (26 + chargeP * 38) * (t === 2 ? 1.28 : 0.84);
          stampFlameLick(
            ctx,
            outerFlameLickSprite,
            muzzlePt.x - ux * 6,
            muzzlePt.y - uy * 6,
            lickH * 0.66,
            lickH,
            aimAngle + Math.PI * 0.5 + spread + wobble,
            0.78 * fadeOut
          );
        }

        // Additive blazing yellow-white core + vortex embers
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const innerSz = 26 + chargeP * 36;
        stampRotatedSprite(
          ctx,
          fireGlowSprite,
          muzzlePt.x,
          muzzlePt.y,
          innerSz,
          innerSz,
          aimAngle,
          0.95 * fadeOut
        );

        for (const orb of chargeEmbers) {
          const dist = Math.max(0, orb.startDist * (1 - chargeP * orb.pullSpeed));
          const ang = orb.angle + chargeP * orb.swirlSpeed;
          const ox = muzzlePt.x + Math.cos(ang) * dist;
          const oy = muzzlePt.y + Math.sin(ang) * dist;
          const sz = orb.size * (0.65 + 0.45 * chargeP);
          ctx.globalAlpha = 0.92 * fadeOut;
          ctx.drawImage(
            orb.crimson ? crimsonGlowSprite : fireGlowSprite,
            ox - sz * 0.5,
            oy - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Card Scorch Rings (underneath flames, source-over for light UI)
      // ---------------------------------------------------------------------
      for (const card of combustions) {
        if (elapsed >= card.igniteAt) {
          const activeP = clamp01((elapsed - card.igniteAt) / 140);
          card.intensity =
            elapsed <= 920
              ? Math.max(card.intensity, activeP)
              : Math.max(0, card.intensity - 0.022 * dtScale);
          card.scorchAlpha =
            elapsed <= 1050
              ? Math.min(0.72, card.scorchAlpha + 0.06 * dtScale)
              : Math.max(0, card.scorchAlpha - 0.025 * dtScale);

          const scorchW = card.w * (0.95 + activeP * 0.35);
          const scorchH = card.h * (1.2 + activeP * 0.42);
          stampRotatedSprite(
            ctx,
            scorchRingSprite,
            card.x,
            card.y,
            scorchW,
            scorchH,
            Math.sin(card.seed) * 0.18,
            card.scorchAlpha * globalFade
          );
        }
      }

      // ---------------------------------------------------------------------
      // Phase 2: Continuous Roaring Conical Jet Stream (160 - 1020ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 160 && elapsed <= 1040) {
        const extendP = easeOutCubic((elapsed - 160) / 185);
        const jetFade =
          elapsed > 820 ? clamp01(1 - (elapsed - 820) / 220) : 1;
        const streamLen = aimDist * extendP;

        // Emit roaring embers & sparks from the turbulent cone shear edges
        if (elapsed - lastStreamEmitTs > 20 && elapsed < 880) {
          lastStreamEmitTs = elapsed;
          for (let k = 0; k < 3; k++) {
            const bt = 0.16 + Math.random() * 0.78 * extendP;
            const coneHalfW = lerp(10, 56, bt);
            const side = Math.random() < 0.5 ? -1 : 1;
            const lateral = side * coneHalfW * (0.55 + Math.random() * 0.65);
            const ex = muzzlePt.x + ux * (aimDist * bt) + px * lateral;
            const ey = muzzlePt.y + uy * (aimDist * bt) + py * lateral;
            const speed = 2.6 + Math.random() * 3.8;
            spawnEmber(
              ex,
              ey,
              ux * speed + px * side * (0.6 + Math.random() * 1.4),
              uy * speed + py * side * (0.6 + Math.random() * 1.4) - (0.7 + Math.random() * 1.0),
              420 + Math.random() * 360,
              9 + Math.random() * 12,
              k % 2 === 0
            );
          }
          if (Math.random() < 0.75) {
            const st = 0.25 + Math.random() * 0.72 * extendP;
            const lateral = (Math.random() - 0.5) * lerp(14, 72, st);
            spawnSpark(
              muzzlePt.x + ux * (aimDist * st) + px * lateral,
              muzzlePt.y + uy * (aimDist * st) + py * lateral,
              ux * (4.2 + Math.random() * 3.5) + (Math.random() - 0.5) * 2.5,
              uy * (4.2 + Math.random() * 3.5) - (1.4 + Math.random() * 1.8),
              300 + Math.random() * 240,
              10 + Math.random() * 12
            );
          }
        }

        const samples = 26;

        // PASS A (LIGHT UI CONTRAST): source-over deep crimson / burnt-orange billows & ash smoke
        for (let i = 0; i < samples; i++) {
          const u = i / (samples - 1);
          const distAlong = u * streamLen;
          // Helical roaring wave grows stronger down the cone
          const waveAmp = lerp(3, 22, u);
          const wave = Math.sin(u * Math.PI * 3.6 - elapsed * 0.044) * waveAmp;
          const cx = muzzlePt.x + ux * distAlong + px * wave;
          const cy = muzzlePt.y + uy * distAlong + py * wave;
          const coneSize = lerp(36, 128, Math.pow(u, 0.85));
          const pulse = 1 + Math.sin(elapsed * 0.052 + i * 0.9) * 0.14;

          if (i % 3 === 0) {
            stampRotatedSprite(
              ctx,
              charcoalSmokeSprite,
              cx + px * Math.cos(elapsed * 0.02 + i) * coneSize * 0.24,
              cy + py * Math.cos(elapsed * 0.02 + i) * coneSize * 0.24 - coneSize * 0.12,
              coneSize * 1.24,
              coneSize * 1.12,
              aimAngle + i * 0.65,
              0.24 * jetFade * (0.4 + 0.6 * u)
            );
          }

          stampRotatedSprite(
            ctx,
            crimsonCloudSprite,
            cx,
            cy,
            coneSize * 1.32 * pulse,
            coneSize * 1.08 * pulse,
            aimAngle + Math.sin(elapsed * 0.022 + i * 0.7) * 0.36,
            0.70 * jetFade
          );

          // Sculpted deep crimson flame licks peeling outward off the cone wall
          if (i >= 2 && i % 2 === 0) {
            const side = (i / 2) % 2 === 0 ? 1 : -1;
            const edgeOffset = side * coneSize * 0.24;
            const lickAng =
              aimAngle + Math.PI * 0.5 + side * 0.52 + Math.sin(elapsed * 0.04 + i) * 0.22;
            stampFlameLick(
              ctx,
              outerFlameLickSprite,
              cx + px * edgeOffset,
              cy + py * edgeOffset,
              coneSize * 0.48,
              coneSize * 0.88,
              lickAng,
              0.72 * jetFade
            );
          }
        }

        // Supersonic nozzle pressure rings (dark crimson silhouette first)
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const cycle = ((elapsed * 0.0042 + rIdx * 0.33) % 1);
          const rDist = cycle * Math.min(streamLen, aimDist * 0.55);
          const rAlpha = (1 - cycle) * 0.58 * jetFade;
          const rRad = lerp(12, 42, cycle);
          drawSupersonicNozzleRing(
            ctx,
            muzzlePt.x + ux * rDist,
            muzzlePt.y + uy * rDist,
            aimAngle,
            rRad * 0.36,
            rRad,
            rAlpha,
            false
          );
        }

        // PASS B: Rolling vibrant orange-gold plume body
        for (let i = 0; i < samples; i++) {
          const u = i / (samples - 1);
          const distAlong = u * streamLen;
          const wave =
            Math.sin(u * Math.PI * 3.8 - elapsed * 0.048) * lerp(2, 16, u);
          const cx = muzzlePt.x + ux * distAlong + px * wave;
          const cy = muzzlePt.y + uy * distAlong + py * wave;
          const plumeSz = lerp(26, 98, Math.pow(u, 0.82));
          const pulse = 1 + Math.sin(elapsed * 0.06 + i * 1.1) * 0.12;

          stampRotatedSprite(
            ctx,
            flamePlumeSprite,
            cx,
            cy,
            plumeSz * 1.18 * pulse,
            plumeSz * 0.94 * pulse,
            aimAngle + Math.sin(elapsed * 0.03 + i * 0.8) * 0.45,
            0.82 * jetFade
          );
        }

        // PASS C: Blazing white-yellow inner core & incandescent tongues ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < samples; i++) {
          const u = i / (samples - 1);
          const distAlong = u * streamLen;
          const wave =
            Math.sin(u * Math.PI * 4.0 - elapsed * 0.052) * lerp(1.5, 9, u);
          const cx = muzzlePt.x + ux * distAlong + px * wave;
          const cy = muzzlePt.y + uy * distAlong + py * wave;
          const coreSz = lerp(18, 66, Math.pow(u, 0.78));

          stampRotatedSprite(
            ctx,
            fireGlowSprite,
            cx,
            cy,
            coreSz * 1.16,
            coreSz * 0.82,
            aimAngle,
            (0.90 - u * 0.22) * jetFade
          );

          if (i % 2 === 1) {
            const side = i % 4 === 1 ? 1 : -1;
            const lickAng =
              aimAngle + Math.PI * 0.5 + side * 0.30 + Math.sin(elapsed * 0.045 + i) * 0.16;
            stampFlameLick(
              ctx,
              coreFlameLickSprite,
              cx,
              cy,
              coreSz * 0.52,
              coreSz * 1.04,
              lickAng,
              0.74 * jetFade
            );
          }
        }
        ctx.restore();

        // Supersonic golden inner pressure rings
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const cycle = ((elapsed * 0.0042 + rIdx * 0.33) % 1);
          const rDist = cycle * Math.min(streamLen, aimDist * 0.55);
          const rAlpha = (1 - cycle) * 0.72 * jetFade;
          const rRad = lerp(10, 38, cycle);
          drawSupersonicNozzleRing(
            ctx,
            muzzlePt.x + ux * rDist,
            muzzlePt.y + uy * rDist,
            aimAngle,
            rRad * 0.32,
            rRad,
            rAlpha,
            true
          );
        }

        // Nozzle flare anchor
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const nozzleSz = 56 + Math.sin(elapsed * 0.06) * 8;
        ctx.globalAlpha = 0.94 * jetFade;
        ctx.drawImage(
          fireGlowSprite,
          muzzlePt.x - nozzleSz * 0.5,
          muzzlePt.y - nozzleSz * 0.5,
          nozzleSz,
          nozzleSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Target Impact & Engulfing Combustion Plumes (340 - 1460ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 340 && elapsed <= 1060 && elapsed - lastImpactEmitTs > 26) {
        lastImpactEmitTs = elapsed;
        for (const card of combustions) {
          if (elapsed < card.igniteAt || card.intensity <= 0.12) continue;

          // Billowing dark charcoal smoke rising off burning cards
          if (Math.random() < 0.72) {
            spawnSmoke(
              card.x + (Math.random() - 0.5) * card.w * 0.78,
              card.y + (Math.random() - 0.5) * card.h * 0.45,
              (Math.random() - 0.5) * 1.1 + ux * 0.65,
              -(1.1 + Math.random() * 1.5),
              560 + Math.random() * 380,
              34 + Math.random() * 26,
              0.40 * card.intensity
            );
          }

          // Buoyant embers with long arcing trails
          const emberCount = elapsed <= 800 ? 3 : 1;
          for (let e = 0; e < emberCount; e++) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.9;
            const spd = 2.0 + Math.random() * 4.4;
            spawnEmber(
              card.x + (Math.random() - 0.5) * card.w * 0.72,
              card.y + (Math.random() - 0.5) * card.h * 0.48,
              Math.cos(ang) * spd + ux * 1.4,
              Math.sin(ang) * spd - 0.8,
              520 + Math.random() * 420,
              8 + Math.random() * 12,
              e % 2 === 0
            );
          }

          // Sharp incandescent sparks
          if (Math.random() < 0.85) {
            const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 2.2;
            const spd = 3.2 + Math.random() * 5.2;
            spawnSpark(
              card.x + (Math.random() - 0.5) * card.w * 0.65,
              card.y + (Math.random() - 0.5) * card.h * 0.45,
              Math.cos(ang) * spd + ux * 1.2,
              Math.sin(ang) * spd - 1.0,
              360 + Math.random() * 280,
              11 + Math.random() * 13
            );
          }
        }
      }

      // Render billowing dark charcoal smoke first (source-over)
      for (let i = smokes.length - 1; i >= 0; i--) {
        const s = smokes[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokes.splice(i, 1);
          continue;
        }
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.vx *= 0.985;
        s.vy -= 0.028 * dtScale; // thermal rise
        s.size += s.growRate * dt;
        s.rot += s.rotSpeed * dtScale;
        const p = s.life / s.maxLife;
        const a = Math.sin(p * Math.PI) * s.alpha * globalFade;
        stampRotatedSprite(ctx, charcoalSmokeSprite, s.x, s.y, s.size, s.size, s.rot, a);
      }

      // Render card combustion clouds (crimson source-over first, then orange plume, then lighter core)
      for (const card of combustions) {
        if (card.intensity <= 0.02) continue;
        const iAlpha = card.intensity * globalFade;
        const baseSz = Math.min(118, Math.max(64, card.w * 0.58));

        // 3 crimson engulfing billows
        for (let k = -1; k <= 1; k++) {
          const ox = k * card.w * 0.28 + Math.sin(elapsed * 0.028 + card.seed + k * 2) * 8;
          const oy = Math.cos(elapsed * 0.032 + card.seed + k) * 6;
          stampRotatedSprite(
            ctx,
            crimsonCloudSprite,
            card.x + ox,
            card.y + oy,
            baseSz * 1.32,
            baseSz * 1.18,
            Math.sin(elapsed * 0.015 + k) * 0.5,
            0.58 * iAlpha
          );
          stampFlameLick(
            ctx,
            outerFlameLickSprite,
            card.x + ox,
            card.y + card.h * 0.28 + oy,
            baseSz * 0.54,
            baseSz * (0.95 + Math.sin(elapsed * 0.04 + k * 1.7) * 0.16),
            Math.sin(elapsed * 0.035 + k * 2.1 + card.seed) * 0.22,
            0.78 * iAlpha
          );
        }

        // Mid orange plumes
        for (let k = -1; k <= 1; k++) {
          const ox = k * card.w * 0.24;
          const oy = -6 + Math.sin(elapsed * 0.04 + k * 1.5 + card.seed) * 7;
          stampRotatedSprite(
            ctx,
            flamePlumeSprite,
            card.x + ox,
            card.y + oy,
            baseSz * 0.96,
            baseSz * 0.90,
            elapsed * 0.004 * (k === 0 ? 1 : -1),
            0.74 * iAlpha
          );
        }

        // Additive blazing yellow-white inner flames
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let k = -1; k <= 1; k++) {
          const ox = k * card.w * 0.25;
          stampFlameLick(
            ctx,
            coreFlameLickSprite,
            card.x + ox,
            card.y + card.h * 0.22,
            baseSz * 0.42,
            baseSz * (0.82 + Math.cos(elapsed * 0.048 + k * 2.2) * 0.16),
            Math.sin(elapsed * 0.038 + k + card.seed) * 0.18,
            0.72 * iAlpha
          );
        }
        const glowSz = baseSz * 1.15;
        ctx.globalAlpha = 0.56 * iAlpha;
        ctx.drawImage(
          fireGlowSprite,
          card.x - glowSz * 0.5,
          card.y - glowSz * 0.5,
          glowSz,
          glowSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Stateful Ember Particles with Trailing Ribbons & Thermal Buoyancy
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
        e.vy -= e.buoyancy * dtScale;
        e.vx += Math.sin(e.swirlPhase + e.life * e.swirlFreq) * e.swirlAmp * dtScale;
        e.vx *= Math.pow(e.drag, dtScale);
        e.vy *= Math.pow(e.drag, dtScale);
        e.x += e.vx * dtScale;
        e.y += e.vy * dtScale;
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 7) e.trail.shift();

        const lifeP = e.life / e.maxLife;
        const alpha = (1 - lifeP * lifeP) * globalFade;

        if (e.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let t = 1; t < e.trail.length; t++) {
            ctx.lineTo(e.trail[t].x, e.trail[t].y);
          }
          ctx.strokeStyle = e.crimson
            ? `rgba(234, 88, 12, ${(alpha * 0.62).toFixed(3)})`
            : `rgba(253, 224, 71, ${(alpha * 0.68).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, e.size * 0.24 * (1 - lifeP * 0.6));
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const sz = e.size * (1 - lifeP * 0.42);
        ctx.globalAlpha = alpha * 0.92;
        ctx.drawImage(
          e.crimson ? crimsonGlowSprite : fireGlowSprite,
          e.x - sz * 0.5,
          e.y - sz * 0.5,
          sz,
          sz
        );
      }

      // Stateful Spark Star Particles with Trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vy -= sp.buoyancy * dtScale;
        sp.vx *= Math.pow(sp.drag, dtScale);
        sp.vy *= Math.pow(sp.drag, dtScale);
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.rot += sp.rotSpeed * dtScale;
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 5) sp.trail.shift();

        const p = sp.life / sp.maxLife;
        const alpha = (1 - p) * globalFade;

        if (sp.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let t = 1; t < sp.trail.length; t++) {
            ctx.lineTo(sp.trail[t].x, sp.trail[t].y);
          }
          ctx.strokeStyle = `rgba(255, 251, 235, ${(alpha * 0.72).toFixed(3)})`;
          ctx.lineWidth = Math.max(1, 2.2 * (1 - p * 0.5));
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        const sz = sp.size * (1 - p * 0.35);
        stampRotatedSprite(ctx, emberStarSprite, sp.x, sp.y, sz, sz, sp.rot, alpha * 0.94);
      }
      ctx.restore();

      ctx.restore(); // undo camera shake
      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);

    return () => {
      window.cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, w, h);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
