import React, { useEffect, useRef } from 'react';
import { RectBox } from './PikachuThunderboltCanvas';

interface CharmanderFireBlastCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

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

interface FireCell {
  x: number;
  y: number;
  strokeIdx: number;
  t: number;
  seed: number;
  scaleMul: number;
  tiltBias: number;
  plumeRotSpeed: number;
  hasTallCrest: boolean;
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
  phase: number;
  rotSpeed: number;
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
}

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderers (Zero external deps, zero shadowBlur)
// ---------------------------------------------------------------------------
function createFireGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 251, 235, 0.98)'); // #FFFBEB white-hot
  grad.addColorStop(0.24, 'rgba(253, 224, 71, 0.84)'); // #FDE047 blazing gold
  grad.addColorStop(0.54, 'rgba(249, 115, 22, 0.50)'); // #F97316 fiery orange
  grad.addColorStop(0.84, 'rgba(220, 38, 38, 0.20)'); // #DC2626 crimson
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
  grad.addColorStop(0, 'rgba(253, 224, 71, 0.92)'); // #FDE047 warm core
  grad.addColorStop(0.36, 'rgba(234, 88, 12, 0.62)'); // #EA580C burnt orange
  grad.addColorStop(0.74, 'rgba(185, 28, 28, 0.28)'); // #B91C1C deep crimson
  grad.addColorStop(1, 'rgba(185, 28, 28, 0)');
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

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(153, 27, 27, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.54, size * 0.44, 'rgba(220, 38, 38, 0.66)', 'rgba(185, 28, 28, 0.36)');
  drawLobe(size * 0.36, size * 0.44, size * 0.30, 'rgba(234, 88, 12, 0.44)', 'rgba(185, 28, 28, 0.22)');
  drawLobe(size * 0.64, size * 0.42, size * 0.28, 'rgba(220, 38, 38, 0.48)', 'rgba(153, 27, 27, 0.22)');
  drawLobe(size * 0.49, size * 0.30, size * 0.25, 'rgba(234, 88, 12, 0.40)', 'rgba(185, 28, 28, 0.16)');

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
    g.addColorStop(0.45, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(220, 38, 38, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Asymmetric billowing roaring fire cloud: deep crimson edge -> orange body -> gold/white hot spot
  stampLobe(
    size * 0.50,
    size * 0.54,
    size * 0.46,
    'rgba(249, 115, 22, 0.86)',
    'rgba(220, 38, 38, 0.64)',
    'rgba(185, 28, 28, 0.22)'
  );
  stampLobe(
    size * 0.35,
    size * 0.43,
    size * 0.30,
    'rgba(251, 146, 60, 0.80)',
    'rgba(234, 88, 12, 0.48)',
    'rgba(220, 38, 38, 0.12)'
  );
  stampLobe(
    size * 0.65,
    size * 0.41,
    size * 0.28,
    'rgba(249, 115, 22, 0.78)',
    'rgba(220, 38, 38, 0.46)',
    'rgba(220, 38, 38, 0.10)'
  );
  stampLobe(
    size * 0.48,
    size * 0.28,
    size * 0.24,
    'rgba(253, 224, 71, 0.74)',
    'rgba(249, 115, 22, 0.42)',
    'rgba(220, 38, 38, 0.08)'
  );
  // Incandescent off-center hot pocket
  stampLobe(
    size * 0.47,
    size * 0.56,
    size * 0.24,
    'rgba(255, 251, 235, 0.94)',
    'rgba(253, 224, 71, 0.78)',
    'rgba(249, 115, 22, 0.24)'
  );

  return c;
}

function createFlameLickSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  // Soft base ember halo
  const haloR = Math.max(1, width * 0.48);
  const haloGrad = ctx.createRadialGradient(
    width * 0.5,
    height * 0.68,
    0,
    width * 0.5,
    height * 0.68,
    haloR
  );
  haloGrad.addColorStop(0, 'rgba(249, 115, 22, 0.48)');
  haloGrad.addColorStop(0.6, 'rgba(220, 38, 38, 0.22)');
  haloGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = haloGrad;
  ctx.fillRect(0, 0, width, height);

  const drawSculptedTongue = (
    scaleX: number,
    topY: number,
    baseY: number,
    tipOffsetX: number,
    gradStops: Array<[number, string]>
  ) => {
    const cx = width * 0.5;
    const hw = width * 0.42 * scaleX;
    const midY = (topY + baseY) * 0.52;
    const tipX = cx + tipOffsetX;

    const grad = ctx.createLinearGradient(cx, baseY, tipX, topY);
    for (const [offset, color] of gradStops) {
      grad.addColorStop(offset, color);
    }

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    // Left curving flame wall with subtle S-lick
    ctx.bezierCurveTo(
      cx - hw * 1.15,
      baseY - (baseY - midY) * 0.28,
      cx - hw * 0.85,
      midY + 2,
      tipX,
      topY
    );
    // Right curving flame wall
    ctx.bezierCurveTo(
      cx + hw * 0.92,
      midY - 3,
      cx + hw * 1.12,
      baseY - (baseY - midY) * 0.25,
      cx,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  };

  // Outer crimson flame tongue
  drawSculptedTongue(1.0, height * 0.06, height * 0.92, width * 0.05, [
    [0, 'rgba(220, 38, 38, 0.88)'],
    [0.45, 'rgba(234, 88, 12, 0.82)'],
    [0.82, 'rgba(220, 38, 38, 0.56)'],
    [1, 'rgba(220, 38, 38, 0.14)'],
  ]);

  // Mid vivid orange-gold flame body
  drawSculptedTongue(0.68, height * 0.16, height * 0.88, width * 0.03, [
    [0, 'rgba(250, 204, 21, 0.94)'],
    [0.42, 'rgba(249, 115, 22, 0.90)'],
    [0.85, 'rgba(249, 115, 22, 0.48)'],
    [1, 'rgba(234, 88, 12, 0.12)'],
  ]);

  // Inner white-hot gold flame core
  drawSculptedTongue(0.36, height * 0.34, height * 0.83, -width * 0.01, [
    [0, 'rgba(255, 251, 235, 0.98)'],
    [0.5, 'rgba(253, 224, 71, 0.92)'],
    [1, 'rgba(250, 204, 21, 0.22)'],
  ]);

  return c;
}

function createEmberStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = Math.max(1, size / 2);
  const cy = cx;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(255, 251, 235, 0.96)');
  grad.addColorStop(0.32, 'rgba(250, 204, 21, 0.68)');
  grad.addColorStop(0.68, 'rgba(249, 115, 22, 0.26)');
  grad.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  const outer = size * 0.45;
  const inner = size * 0.085;
  for (let i = 0; i < 8; i++) {
    const angle = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const px = cx + Math.cos(angle) * rad;
    const py = cy + Math.sin(angle) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

function createVolcanicSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(68, 42, 34, 0.42)');
  grad.addColorStop(0.54, 'rgba(28, 25, 23, 0.16)');
  grad.addColorStop(1, 'rgba(28, 25, 23, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Curve & VFX Helpers
// ---------------------------------------------------------------------------
function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

function drawHeatShockwaveRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  isPrimary: boolean
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 40;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const wave =
      i === segments
        ? 0
        : Math.sin(i * 6.5 + radius * 0.14) * 6.4 +
          Math.cos(i * 11.2 - radius * 0.1) * 3.4;
    const r = Math.max(2, radius + wave);
    const px = center.x + Math.cos(a) * r;
    const py = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle = isPrimary
    ? `rgba(220, 38, 38, ${alpha * 0.54})`
    : `rgba(234, 88, 12, ${alpha * 0.48})`;
  ctx.lineWidth = isPrimary ? 10 : 7.5;
  ctx.stroke();

  ctx.strokeStyle = isPrimary
    ? `rgba(249, 115, 22, ${alpha * 0.78})`
    : `rgba(250, 204, 21, ${alpha * 0.72})`;
  ctx.lineWidth = isPrimary ? 4.2 : 3;
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 251, 235, ${alpha * 0.86})`;
  ctx.lineWidth = 1.3;
  ctx.stroke();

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
  // Anchor near bottom-center of the upward flame tongue (0.5, 0.82)
  ctx.drawImage(sprite, -w * 0.5, -h * 0.82, w, h);
  ctx.restore();
}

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

export const CharmanderFireBlastCanvas: React.FC<CharmanderFireBlastCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1520,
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

    // Pre-render volcanic fire & sculpted flame sprites
    const fireGlowSprite = createFireGlowSprite(64);
    const crimsonGlowSprite = createCrimsonGlowSprite(64);
    const crimsonCloudSprite = createCrimsonCloudSprite(84);
    const flamePlumeSprite = createFlamePlumeSprite(72);
    const flameLickSprite = createFlameLickSprite(48, 72);
    const emberStarSprite = createEmberStarSprite(32);
    const smokeSprite = createVolcanicSmokeSprite(60);

    // Monumental 「大」 scale filling the task stage
    const kanjiWidth = Math.max(120, Math.min(target.width * 0.84, 340));
    const kanjiHeight = Math.max(120, Math.min(target.height * 0.66, 330));
    const halfW = kanjiWidth * 0.5;
    const halfH = kanjiHeight * 0.5;

    // Center 「大」 nicely over the visible task stage
    const daimonjiCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + Math.min(target.height * 0.48, Math.max(halfH + 18, 210)),
    };

    // Anchors on task cards (with daimonjiCenter fallback)
    const anchors: Point[] =
      cardRects.length > 0
        ? cardRects.slice(0, 6).map((r) => ({
            x: r.x + r.width * (0.24 + Math.random() * 0.52),
            y: r.y + r.height * (0.26 + Math.random() * 0.48),
          }))
        : [daimonjiCenter];

    const primaryImpact = daimonjiCenter;

    const dirX = primaryImpact.x - origin.x;
    const dirY = primaryImpact.y - origin.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(uy, ux);
    const muzzlePt: Point = { x: origin.x + ux * 18, y: origin.y + uy * 18 };

    // Pre-seed 26 swirling inward hot embers for Phase 1 Charge (0 - 280ms)
    const chargeEmbers: ChargeEmber[] = Array.from({ length: 26 }, (_, i) => ({
      angle: (i / 26) * Math.PI * 2 + Math.random() * 0.25,
      startDist: 46 + Math.random() * 58,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (3.8 + Math.random() * 2.5),
      pullSpeed: 0.85 + Math.random() * 0.4,
      size: 12 + Math.random() * 14,
      crimson: i % 3 === 0,
    }));

    // Monumental 「大」 Kanji stroke curves (up to 340px wide x 330px tall)
    const tx = daimonjiCenter.x;
    const ty = daimonjiCenter.y;
    const kanjiStrokes: Array<[Point, Point, Point]> = [
      // Stroke 1: Sweeping horizontal bar (left -> right)
      [
        { x: tx - halfW * 0.96, y: ty - halfH * 0.24 },
        { x: tx + halfW * 0.02, y: ty - halfH * 0.30 },
        { x: tx + halfW * 0.98, y: ty - halfH * 0.34 },
      ],
      // Stroke 2: Vertical-left sweeping stroke (top peak -> down-left sweep)
      [
        { x: tx - halfW * 0.02, y: ty - halfH },
        { x: tx - halfW * 0.09, y: ty - halfH * 0.08 },
        { x: tx - halfW, y: ty + halfH },
      ],
      // Stroke 3: Vertical-right sweeping stroke (intersection -> down-right flare)
      [
        { x: tx + halfW * 0.02, y: ty - halfH * 0.28 },
        { x: tx + halfW * 0.34, y: ty + halfH * 0.44 },
        { x: tx + halfW, y: ty + halfH * 0.98 },
      ],
    ];

    // Sample 56 living flame anchor nodes (18 + 20 + 18) across the 3「大」strokes
    const strokeNodeCounts = [18, 20, 18];
    const fireCells: FireCell[] = [];
    for (let sIdx = 0; sIdx < kanjiStrokes.length; sIdx++) {
      const [p0, p1, p2] = kanjiStrokes[sIdx];
      const count = strokeNodeCounts[sIdx];
      for (let i = 0; i < count; i++) {
        const t = i / (count - 1);
        const pt = evalQuadBezier(p0, p1, p2, t);
        // Slightly fuller flame density near stroke roots & intersection, crisp taper at stroke tips
        const tipTaper = 1 - Math.abs(t - 0.5) * 0.24;
        const sizeScale = (0.86 + Math.random() * 0.34) * tipTaper;
        fireCells.push({
          x: pt.x + (Math.random() - 0.5) * 8,
          y: pt.y + (Math.random() - 0.5) * 7,
          strokeIdx: sIdx,
          t,
          seed: Math.random() * Math.PI * 2,
          scaleMul: sizeScale,
          tiltBias: (Math.random() - 0.5) * 0.38,
          plumeRotSpeed: (Math.random() - 0.5) * 0.008,
          hasTallCrest: i % 3 === 1 || i === 0 || i === count - 1,
        });
      }
    }

    const embers: EmberParticle[] = [];
    const sparkles: SparkleParticle[] = [];
    const smokes: SmokePuff[] = [];

    let wave1Spawned = false;
    let wave2Spawned = false;
    let smokeSpawned = false;
    let lastTrailEmberTs = 0;

    const spawnEmberStorm = (emberCount: number, sparkleCount: number) => {
      for (let i = 0; i < emberCount; i++) {
        const mode = i % 3;
        let sx = tx;
        let sy = ty;
        if (mode === 0) {
          const stroke = kanjiStrokes[i % kanjiStrokes.length];
          const pt = evalQuadBezier(stroke[0], stroke[1], stroke[2], Math.random());
          sx = pt.x + (Math.random() - 0.5) * 38;
          sy = pt.y + (Math.random() - 0.5) * 34;
        } else if (mode === 1) {
          const anchor = anchors[i % anchors.length];
          sx = anchor.x + (Math.random() - 0.5) * 52;
          sy = anchor.y + (Math.random() - 0.5) * 30;
        } else {
          sx = tx + (Math.random() - 0.5) * kanjiWidth * 0.92;
          sy = ty + (Math.random() - 0.5) * kanjiHeight * 0.88;
        }

        const outAngle = Math.atan2(sy - ty, sx - tx) + (Math.random() - 0.5) * 0.95;
        const speed = 1.6 + Math.random() * 4.6;
        embers.push({
          x: sx,
          y: sy,
          vx: Math.cos(outAngle) * speed,
          vy: Math.sin(outAngle) * speed * 0.65 - (1.1 + Math.random() * 2.4),
          life: 0,
          maxLife: 500 + Math.random() * 540,
          size: 10 + Math.random() * 14,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.008 + Math.random() * 0.011,
          swirlAmp: 0.09 + Math.random() * 0.15,
          crimson: i % 3 === 0,
          trail: [],
        });
      }

      for (let i = 0; i < sparkleCount; i++) {
        const useAnchor = i % 3 === 0;
        const basePt = useAnchor
          ? anchors[i % anchors.length]
          : evalQuadBezier(
              kanjiStrokes[i % 3][0],
              kanjiStrokes[i % 3][1],
              kanjiStrokes[i % 3][2],
              Math.random()
            );
        const angle = Math.random() * Math.PI * 2;
        const speed = 0.7 + Math.random() * 2.2;
        sparkles.push({
          x: basePt.x + (Math.random() - 0.5) * 68,
          y: basePt.y + (Math.random() - 0.5) * 52,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.6,
          life: 0,
          maxLife: 560 + Math.random() * 520,
          size: 12 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.08,
        });
      }
    };

    const spawnVolcanicSmoke = () => {
      for (let i = 0; i < 24; i++) {
        const useKanji = i % 3 !== 0;
        const pt = useKanji
          ? evalQuadBezier(
              kanjiStrokes[i % 3][0],
              kanjiStrokes[i % 3][1],
              kanjiStrokes[i % 3][2],
              0.12 + Math.random() * 0.78
            )
          : anchors[i % anchors.length];

        smokes.push({
          x: pt.x + (Math.random() - 0.5) * 64,
          y: pt.y + (Math.random() - 0.5) * 34,
          vx: (Math.random() - 0.5) * 0.72,
          vy: -0.55 - Math.random() * 0.95,
          life: 0,
          maxLife: 480 + Math.random() * 300,
          size: 32 + Math.random() * 32,
          alpha: 0.42 + Math.random() * 0.24,
        });
      }
    };

    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTs);
      const dt = Math.min(34, Math.max(1, now - prevTs));
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      // ---------------------------------------------------------------------
      // Phase 1: Charge at Origin (0 - 280ms)
      // ---------------------------------------------------------------------
      if (elapsed < 280) {
        const chargeP = Math.min(1, elapsed / 245);
        const fadeOut = elapsed > 235 ? Math.max(0, 1 - (elapsed - 235) / 45) : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Expanding orange heat ring around origin
        const ringR = 14 + chargeP * 48;
        ctx.strokeStyle = `rgba(249, 115, 22, ${(1 - chargeP * 0.7) * 0.75 * fadeOut})`;
        ctx.lineWidth = 2.8 - ringPWidth(chargeP);
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, ringR, 0, Math.PI * 2);
        ctx.stroke();

        // Roaring flame plume + incandescent core at muzzle
        const outerSz = 42 + chargeP * 48;
        const innerSz = 24 + chargeP * 32;
        ctx.globalAlpha = 0.85 * fadeOut;
        ctx.drawImage(
          crimsonGlowSprite,
          origin.x - outerSz * 0.5,
          origin.y - outerSz * 0.5,
          outerSz,
          outerSz
        );
        stampRotatedSprite(
          ctx,
          flamePlumeSprite,
          muzzlePt.x,
          muzzlePt.y,
          outerSz * 0.85,
          outerSz * 0.85,
          aimAngle + Math.sin(elapsed * 0.03) * 0.25,
          0.78 * fadeOut
        );
        ctx.globalAlpha = 0.92 * fadeOut;
        ctx.drawImage(
          fireGlowSprite,
          muzzlePt.x - innerSz * 0.5,
          muzzlePt.y - innerSz * 0.5,
          innerSz,
          innerSz
        );

        // Sculpted flame licks flaring toward target
        const tongueAlpha = (0.4 + chargeP * 0.6) * fadeOut;
        for (let tIdx = 0; tIdx < 5; tIdx++) {
          const spread = (tIdx - 2) * 0.26;
          const wobble = Math.sin(elapsed * 0.032 + tIdx * 1.7) * 0.14;
          const lickH = (28 + chargeP * 36) * (tIdx === 2 ? 1.24 : 0.86);
          const lickW = lickH * 0.64;
          stampFlameLick(
            ctx,
            flameLickSprite,
            origin.x + ux * 8,
            origin.y + uy * 8,
            lickW,
            lickH,
            aimAngle + Math.PI * 0.5 + spread + wobble,
            tongueAlpha * 0.88
          );
        }

        // 26 swirling inward hot embers
        ctx.globalAlpha = 0.92 * fadeOut;
        for (const orb of chargeEmbers) {
          const dist = Math.max(0, orb.startDist * (1 - chargeP * orb.pullSpeed));
          const ang = orb.angle + chargeP * orb.swirlSpeed;
          const ox = muzzlePt.x + Math.cos(ang) * dist;
          const oy = muzzlePt.y + Math.sin(ang) * dist;
          const sprite = orb.crimson ? crimsonGlowSprite : fireGlowSprite;
          const sz = orb.size * (0.6 + 0.4 * chargeP);
          ctx.drawImage(sprite, ox - sz * 0.5, oy - sz * 0.5, sz, sz);
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 2: Surging Fireball & Flame Plume Torrent (200 - 460ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 200 && elapsed <= 460) {
        const travelP = Math.min(1, (elapsed - 200) / 145);
        const easedTravel = 1 - Math.pow(1 - travelP, 2.2);
        const beamFade = elapsed > 365 ? Math.max(0, 1 - (elapsed - 365) / 95) : 1;

        const headPos: Point = {
          x: muzzlePt.x + (primaryImpact.x - muzzlePt.x) * easedTravel,
          y: muzzlePt.y + (primaryImpact.y - muzzlePt.y) * easedTravel,
        };

        // Emit roaring trail embers along the fireball corridor
        if (elapsed - lastTrailEmberTs > 18 && elapsed < 420) {
          lastTrailEmberTs = elapsed;
          for (let k = 0; k < 3; k++) {
            const bt = Math.max(0.08, Math.min(1, easedTravel * (0.25 + Math.random() * 0.75)));
            const bx =
              muzzlePt.x + (primaryImpact.x - muzzlePt.x) * bt + (Math.random() - 0.5) * 28;
            const by =
              muzzlePt.y + (primaryImpact.y - muzzlePt.y) * bt + (Math.random() - 0.5) * 28;
            embers.push({
              x: bx,
              y: by,
              vx: ux * (0.9 + Math.random() * 1.5) + (Math.random() - 0.5) * 2.0,
              vy: uy * (0.9 + Math.random() * 1.5) - (0.8 + Math.random() * 1.4),
              life: 0,
              maxLife: 360 + Math.random() * 280,
              size: 9 + Math.random() * 11,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlFreq: 0.01,
              swirlAmp: 0.09,
              crimson: k % 2 === 0,
              trail: [],
            });
          }
        }

        // Surging trail of billowing flame plumes & sweeping flame licks (NO thin neon lines)
        const trailCount = 20;
        for (let i = 0; i < trailCount; i++) {
          const t = i / (trailCount - 1);
          const distAlong = t * easedTravel;
          const waveOffset =
            Math.sin(t * Math.PI * 3.4 - elapsed * 0.036) * 18 * Math.sin(t * Math.PI);
          const cx = muzzlePt.x + (primaryImpact.x - muzzlePt.x) * distAlong + px * waveOffset;
          const cy = muzzlePt.y + (primaryImpact.y - muzzlePt.y) * distAlong + py * waveOffset;

          const taper = 0.52 + 0.65 * t;
          const plumeSz = (38 + Math.sin(elapsed * 0.04 + i) * 7) * taper;

          // Deep crimson & fiery orange plume clouds
          stampRotatedSprite(
            ctx,
            crimsonCloudSprite,
            cx,
            cy,
            plumeSz * 1.35,
            plumeSz * 1.35,
            aimAngle + i * 0.5,
            0.54 * beamFade
          );
          stampRotatedSprite(
            ctx,
            flamePlumeSprite,
            cx,
            cy,
            plumeSz,
            plumeSz,
            aimAngle + Math.sin(elapsed * 0.025 + i) * 0.6,
            0.78 * beamFade
          );

          // Flame licks streaming backward/outward off the surging fireball wake
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const lickAngle =
            aimAngle - Math.PI * 0.5 + Math.sin(elapsed * 0.035 + i * 1.4) * 0.42;
          stampFlameLick(
            ctx,
            flameLickSprite,
            cx,
            cy,
            plumeSz * 0.62,
            plumeSz * 1.05,
            lickAngle,
            0.66 * beamFade
          );
          ctx.restore();
        }

        // Massive roaring comet head made of overlapping plumes, flame licks & hot core
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const headSize = (78 + Math.sin(elapsed * 0.08) * 9) * (0.72 + 0.28 * beamFade);
        ctx.globalAlpha = beamFade * 0.92;
        ctx.drawImage(
          crimsonGlowSprite,
          headPos.x - headSize * 0.72,
          headPos.y - headSize * 0.72,
          headSize * 1.44,
          headSize * 1.44
        );
        stampRotatedSprite(
          ctx,
          flamePlumeSprite,
          headPos.x,
          headPos.y,
          headSize * 1.08,
          headSize * 1.08,
          aimAngle + elapsed * 0.015,
          beamFade * 0.92
        );
        for (let f = -2; f <= 2; f++) {
          stampFlameLick(
            ctx,
            flameLickSprite,
            headPos.x,
            headPos.y,
            headSize * 0.46,
            headSize * 0.86,
            aimAngle - Math.PI * 0.5 + f * 0.34 + Math.sin(elapsed * 0.04 + f) * 0.16,
            beamFade * 0.8
          );
        }
        ctx.globalAlpha = beamFade;
        ctx.drawImage(
          fireGlowSprite,
          headPos.x - headSize * 0.46,
          headPos.y - headSize * 0.46,
          headSize * 0.92,
          headSize * 0.92
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Monumental Living-Fire 「大」 Eruption (320 - 1120ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 320 && elapsed <= 1120) {
        const erupElapsed = elapsed - 320;
        const fadeIn = Math.min(1, erupElapsed / 75);
        const fadeOut = elapsed > 900 ? Math.max(0, 1 - (elapsed - 900) / 220) : 1;
        const strobe = 0.92 + 0.08 * Math.sin(elapsed * 0.045);
        const kanjiAlpha = fadeIn * fadeOut * strobe;

        // Trigger Phase 4 Ember Storm Waves (88+ curved-trail embers total)
        if (!wave1Spawned) {
          wave1Spawned = true;
          spawnEmberStorm(52, 18);
        }
        if (elapsed >= 540 && !wave2Spawned) {
          wave2Spawned = true;
          spawnEmberStorm(36, 12);
        }

        // 3a. Warm crimson-orange stage ambient flash (320 - 650ms)
        if (elapsed <= 650) {
          const ambP = (elapsed - 320) / 330;
          const ambAlpha = Math.sin(ambP * Math.PI) * 0.25;
          const ambR = Math.max(1, Math.max(220, Math.max(target.width, target.height) * 0.9));
          const ambGrad = ctx.createRadialGradient(
            daimonjiCenter.x,
            daimonjiCenter.y,
            0,
            daimonjiCenter.x,
            daimonjiCenter.y,
            ambR
          );
          ambGrad.addColorStop(0, `rgba(250, 204, 21, ${ambAlpha * 0.85})`);
          ambGrad.addColorStop(0.38, `rgba(249, 115, 22, ${ambAlpha * 0.65})`);
          ambGrad.addColorStop(0.76, `rgba(220, 38, 38, ${ambAlpha * 0.36})`);
          ambGrad.addColorStop(1, 'rgba(220, 38, 38, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = ambGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // 3b. 2 staggered jagged heat-blast shockwave rings across the stage
        if (elapsed >= 320 && elapsed <= 680) {
          const r1P = (elapsed - 320) / 360;
          drawHeatShockwaveRing(
            ctx,
            daimonjiCenter,
            32 + r1P * (Math.max(kanjiWidth, kanjiHeight) * 0.72),
            (1 - r1P) * 0.84,
            true
          );
        }
        if (elapsed >= 400 && elapsed <= 760) {
          const r2P = (elapsed - 400) / 360;
          drawHeatShockwaveRing(
            ctx,
            daimonjiCenter,
            26 + r2P * (Math.max(kanjiWidth, kanjiHeight) * 0.76),
            (1 - r2P) * 0.7,
            false
          );
        }

        // 3c. Secondary flame inferno bursts hitting every cardRects anchor (320 - 800ms)
        if (elapsed <= 800) {
          const cardP = (elapsed - 320) / 480;
          const cardAlpha = Math.sin(Math.min(1, cardP) * Math.PI) * 0.9;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
            const anchor = anchors[aIdx];
            const bloomSz = 48 + Math.sin(cardP * Math.PI) * 38;
            ctx.globalAlpha = cardAlpha * 0.85;
            ctx.drawImage(
              crimsonGlowSprite,
              anchor.x - bloomSz * 0.72,
              anchor.y - bloomSz * 0.72,
              bloomSz * 1.44,
              bloomSz * 1.44
            );
            stampRotatedSprite(
              ctx,
              flamePlumeSprite,
              anchor.x,
              anchor.y,
              bloomSz * 1.15,
              bloomSz * 1.15,
              elapsed * 0.008 + aIdx,
              cardAlpha * 0.78
            );
            ctx.globalAlpha = cardAlpha * 0.88;
            ctx.drawImage(
              fireGlowSprite,
              anchor.x - bloomSz * 0.42,
              anchor.y - bloomSz * 0.42,
              bloomSz * 0.84,
              bloomSz * 0.84
            );

            // 5 radial roaring flame licks bursting off each card
            for (let f = 0; f < 5; f++) {
              const ang =
                (f / 5) * Math.PI * 2 +
                aIdx * 0.7 +
                Math.sin(elapsed * 0.02 + f) * 0.18;
              const fH = (26 + Math.sin(cardP * Math.PI) * 30) * (f % 2 === 0 ? 1.18 : 0.82);
              stampFlameLick(
                ctx,
                flameLickSprite,
                anchor.x,
                anchor.y,
                fH * 0.62,
                fH,
                ang,
                cardAlpha * 0.84
              );
            }
          }
          ctx.restore();
        }

        // 3d. Monumental 「大」 Assembled Entirely Out of Roaring Living Fire (56 Fire Cells)
        const igniteT = Math.min(1, erupElapsed / 120);
        const igniteScale = 0.68 + 0.32 * (1 - Math.pow(1 - igniteT, 2));

        // Precompute animated positions & turbulence for all 56 fire cells
        const cellPositions: Array<{
          cx: number;
          cy: number;
          breath: number;
          cell: FireCell;
        }> = new Array(fireCells.length);

        for (let i = 0; i < fireCells.length; i++) {
          const cell = fireCells[i];
          const sx = tx + (cell.x - tx) * igniteScale;
          const sy = ty + (cell.y - ty) * igniteScale;

          // Roaring upward-rising fire turbulence
          const danceX =
            Math.sin(elapsed * 0.017 + cell.seed + cell.strokeIdx * 1.6) * 6.2 +
            Math.cos(elapsed * 0.029 + cell.t * 10 + cell.seed) * 2.8;
          const danceY =
            Math.cos(elapsed * 0.02 + cell.seed * 1.3) * 4.4 -
            Math.abs(Math.sin(elapsed * 0.015 + cell.seed)) * 7.2;
          const breath = 0.86 + 0.22 * Math.sin(elapsed * 0.025 + cell.seed * 1.9);

          cellPositions[i] = {
            cx: sx + danceX,
            cy: sy + danceY,
            breath,
            cell,
          };
        }

        // Layer 1: Deep crimson outer fire clouds (normal blend preserves rich dark-red silhouette)
        ctx.save();
        for (let i = 0; i < cellPositions.length; i++) {
          const { cx, cy, breath, cell } = cellPositions[i];
          const cloudSz = 74 * cell.scaleMul * breath;
          stampRotatedSprite(
            ctx,
            crimsonCloudSprite,
            cx,
            cy - 4,
            cloudSz,
            cloudSz,
            cell.seed + elapsed * cell.plumeRotSpeed,
            kanjiAlpha * 0.68
          );
        }

        // Layer 2: Dense overlapping billowing orange flame plumes (normal blend for rich fire contrast)
        for (let i = 0; i < cellPositions.length; i++) {
          const { cx, cy, breath, cell } = cellPositions[i];
          const plumeSz = 58 * cell.scaleMul * breath;
          stampRotatedSprite(
            ctx,
            flamePlumeSprite,
            cx,
            cy - 3,
            plumeSz,
            plumeSz * 1.08,
            Math.sin(elapsed * 0.014 + cell.seed) * 0.42 + cell.tiltBias * 0.5,
            kanjiAlpha * 0.82
          );
        }
        ctx.restore();

        // Layer 3: Upward-licking roaring flame tongues & glowing incandescent inner fire cores
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        for (let i = 0; i < cellPositions.length; i++) {
          const { cx, cy, breath, cell } = cellPositions[i];
          const lickFlicker = 0.82 + 0.34 * Math.sin(elapsed * 0.032 + cell.seed * 2.3);
          const lickW = 36 * cell.scaleMul * breath;
          const lickH = 56 * cell.scaleMul * lickFlicker;
          const lickAngle =
            cell.tiltBias * 0.72 + Math.sin(elapsed * 0.024 + cell.seed) * 0.24;

          stampFlameLick(
            ctx,
            flameLickSprite,
            cx,
            cy + 8,
            lickW,
            lickH,
            lickAngle,
            kanjiAlpha * 0.76
          );

          // Extra tall leaping flame crests along upper ridges & stroke extremities
          if (cell.hasTallCrest) {
            const crestH = lickH * (1.28 + 0.25 * Math.cos(elapsed * 0.028 + cell.seed));
            stampFlameLick(
              ctx,
              flameLickSprite,
              cx + Math.sin(elapsed * 0.02 + cell.seed) * 5,
              cy - 4,
              lickW * 0.82,
              crestH,
              lickAngle * 0.65 - Math.sin(elapsed * 0.021 + cell.seed) * 0.16,
              kanjiAlpha * 0.58
            );
          }
        }

        // Layer 4: Scattered incandescent inner fire cores along the flame spine
        for (let i = 0; i < cellPositions.length; i += 2) {
          const { cx, cy, cell } = cellPositions[i];
          const corePulse = 0.74 + 0.32 * Math.sin(elapsed * 0.036 + cell.seed * 3.1);
          const coreSz = 34 * cell.scaleMul * corePulse;
          ctx.globalAlpha = kanjiAlpha * 0.54 * corePulse;
          ctx.drawImage(
            fireGlowSprite,
            cx - coreSz * 0.5,
            cy - coreSz * 0.5,
            coreSz,
            coreSz
          );
        }

        // Blazing heart at the 「大」 intersection
        const heartR = (58 + Math.sin(elapsed * 0.055) * 7) * (kanjiWidth / 340);
        const safeHeartR = Math.max(18, heartR);
        ctx.globalAlpha = kanjiAlpha * 0.72;
        ctx.drawImage(
          fireGlowSprite,
          tx - safeHeartR,
          ty - halfH * 0.28 - safeHeartR,
          safeHeartR * 2,
          safeHeartR * 2
        );

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 4: Ember Storm (88+ curved-trail embers), 30 Sparkles & 24 Smoke
      // ---------------------------------------------------------------------
      if (elapsed >= 760 && !smokeSpawned) {
        smokeSpawned = true;
        spawnVolcanicSmoke();
      }

      // Update & draw rising swirling embers with 6-frame curved heat trails
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 6) e.trail.shift();

        // Upward thermal buoyancy + sinusoidal curl
        const step = dt / 16;
        e.vy -= 0.068 * step;
        e.vx += Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp * step;
        e.vx *= 0.968;
        e.vy *= 0.968;
        e.x += e.vx * step;
        e.y += e.vy * step;

        const alpha = 1 - e.life / e.maxLife;
        if (e.trail.length >= 2) {
          ctx.strokeStyle = e.crimson
            ? `rgba(249, 115, 22, ${alpha * 0.85})`
            : `rgba(250, 204, 21, ${alpha * 0.9})`;
          ctx.lineWidth = Math.max(0.6, 1.9 * alpha);
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let j = 1; j < e.trail.length; j++) {
            ctx.lineTo(e.trail[j].x, e.trail[j].y);
          }
          ctx.lineTo(e.x, e.y);
          ctx.stroke();
        }

        const sprite = e.crimson ? crimsonGlowSprite : fireGlowSprite;
        const sz = e.size * (0.45 + 0.55 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, e.x - sz * 0.5, e.y - sz * 0.5, sz, sz);
      }

      // Update & draw 30 flickering incandescent sparkles
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        const step = dt / 16;
        sp.vy -= 0.025 * step;
        sp.x += sp.vx * step;
        sp.y += sp.vy * step;
        sp.vx *= 0.97;
        sp.vy *= 0.97;

        const lifeRatio = sp.life / sp.maxLife;
        const twinkle = 0.52 + 0.48 * Math.sin(elapsed * 0.024 + sp.phase);
        const alpha = Math.sin(lifeRatio * Math.PI) * twinkle;
        const sz = sp.size * (0.72 + 0.38 * twinkle);

        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.life * sp.rotSpeed);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(emberStarSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // Update & draw 24 billowing volcanic smoke puffs (normal composite)
      if (smokes.length > 0) {
        ctx.save();
        for (let i = smokes.length - 1; i >= 0; i--) {
          const sm = smokes[i];
          sm.life += dt;
          if (sm.life >= sm.maxLife) {
            smokes.splice(i, 1);
            continue;
          }
          const step = dt / 16;
          sm.x += sm.vx * step;
          sm.y += sm.vy * step;
          const p = sm.life / sm.maxLife;
          const alpha = Math.sin(p * Math.PI) * sm.alpha;
          const sz = sm.size * (0.85 + p * 0.9);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(smokeSprite, sm.x - sz * 0.5, sm.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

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

function ringPWidth(chargeP: number): number {
  return chargeP * 1.4;
}
