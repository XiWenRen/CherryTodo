import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

// ---------------------------------------------------------------------------
// 3-Angle Official Game Animation Blueprint — Genesis Supernova (起源超新星)
// Signature Pokémon: Mew (梦幻) | Z-Move (Mewnium Z + Psychic)
//
// Angle 1 (Caster / Charge, 0 - 340ms):
//   Luminous twilight cosmic dim descends; a rotating psychic star mandala and
//   tilted Saturn-like orbital rings swell around Mew as miniature starlight
//   orbs converge into a radiant pearl-pink supernova core.
//
// Angle 2 (Trajectory / Camera Pan, 220 - 520ms):
//   Prismatic light-beams and expanding rainbow-aurora shock spheres blast
//   across the entire field from Mew to every target card, carrying dual
//   spiraling starlight ribbons and a blazing planetary energy sphere.
//
// Angle 3 (Target Impact / Climax, 380 - 1150ms, settle to 1480ms):
//   Dazzling supernova burst with concentric prismatic shockwave rings,
//   canonical Psychic Terrain geometric glow plates beneath the field,
//   cascading sakura petals & multicolored star confetti across every
//   cardRect, and a soft micro camera shake.
// ---------------------------------------------------------------------------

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
  tilt: number;
  eccentricity: number;
  tint: 'pearl' | 'magenta' | 'teal' | 'gold';
}

interface PrismBeam {
  angleOffset: number;
  width: number;
  lengthMul: number;
  speed: number;
  phase: number;
  hueColor: string;
  coreColor: string;
}

interface StarConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  variant: number;
  trail: Point[];
}

interface SakuraPetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  flipPhase: number;
  flipSpeed: number;
  alphaMul: number;
  trail: Point[];
}

interface PrismSparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  tint: 'pearl' | 'magenta' | 'teal' | 'gold';
  twinklePhase: number;
  trail: Point[];
}

interface AuroraPuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  growthRate: number;
  rot: number;
  rotSpeed: number;
  kind: 'magenta' | 'teal' | 'shell';
  alphaMul: number;
}

interface ShockRing {
  cx: number;
  cy: number;
  startDelay: number;
  duration: number;
  startRadius: number;
  endRadius: number;
  lineWidth: number;
  tilt: number; // 1 = circular, <1 = perspective ellipse
  rot: number;
  color: string;
  additive: boolean;
}

interface TerrainPlate {
  x: number;
  y: number;
  rx: number;
  ry: number;
  rot: number;
  phase: number;
  delay: number;
  hue: 'magenta' | 'violet' | 'cyan';
}

interface CardBurstAnchor {
  x: number;
  y: number;
  width: number;
  height: number;
  delay: number;
  phase: number;
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - clamp01(t), 3);
const easeOutQuart = (t: number): number => 1 - Math.pow(1 - clamp01(t), 4);
const easeInOutCubic = (t: number): number => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (9 sprites, pure gradients/paths)
// ---------------------------------------------------------------------------
function createPearlCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.16, 'rgba(255, 240, 248, 0.96)');
  grad.addColorStop(0.36, 'rgba(249, 168, 212, 0.72)');
  grad.addColorStop(0.58, 'rgba(192, 132, 252, 0.42)');
  grad.addColorStop(0.80, 'rgba(99, 102, 241, 0.16)');
  grad.addColorStop(1.0, 'rgba(99, 102, 241, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createAuroraShellSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size / 2);
  // Rich saturated source-over chromatic shell for crisp visibility on light UI
  const outer = ctx.createRadialGradient(r, r, r * 0.12, r, r, r);
  outer.addColorStop(0.0, 'rgba(254, 249, 195, 0.72)');
  outer.addColorStop(0.28, 'rgba(236, 72, 153, 0.68)');
  outer.addColorStop(0.52, 'rgba(126, 34, 206, 0.56)');
  outer.addColorStop(0.74, 'rgba(13, 148, 136, 0.34)');
  outer.addColorStop(0.9, 'rgba(67, 56, 202, 0.16)');
  outer.addColorStop(1.0, 'rgba(67, 56, 202, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Asymmetric prismatic rim sheen
  const sheen = ctx.createRadialGradient(
    r * 0.72,
    r * 0.68,
    0,
    r * 0.85,
    r * 0.85,
    r * 0.72
  );
  sheen.addColorStop(0.0, 'rgba(251, 191, 36, 0.42)');
  sheen.addColorStop(0.45, 'rgba(244, 114, 182, 0.24)');
  sheen.addColorStop(1.0, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, 0, size, size);

  return c;
}

function createMagentaNebulaSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, 'rgba(134, 25, 143, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.52, size * 0.45, 'rgba(219, 39, 119, 0.72)', 'rgba(134, 25, 143, 0.36)');
  drawLobe(size * 0.34, size * 0.42, size * 0.30, 'rgba(244, 114, 182, 0.56)', 'rgba(162, 28, 175, 0.26)');
  drawLobe(size * 0.67, size * 0.44, size * 0.29, 'rgba(192, 38, 211, 0.58)', 'rgba(88, 28, 135, 0.24)');
  drawLobe(size * 0.52, size * 0.30, size * 0.23, 'rgba(251, 207, 232, 0.48)', 'rgba(219, 39, 119, 0.18)');
  return c;
}

function createTealAuroraSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.52, c1);
    g.addColorStop(1, 'rgba(15, 118, 110, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.5, size * 0.44, 'rgba(20, 184, 166, 0.66)', 'rgba(67, 56, 202, 0.32)');
  drawLobe(size * 0.36, size * 0.58, size * 0.29, 'rgba(56, 189, 248, 0.52)', 'rgba(14, 116, 144, 0.22)');
  drawLobe(size * 0.64, size * 0.38, size * 0.28, 'rgba(94, 234, 212, 0.48)', 'rgba(79, 70, 229, 0.18)');
  return c;
}

function createGoldHaloSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = Math.max(1, size / 2);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0.0, 'rgba(255, 253, 240, 0.96)');
  g.addColorStop(0.24, 'rgba(253, 224, 71, 0.78)');
  g.addColorStop(0.56, 'rgba(245, 158, 11, 0.40)');
  g.addColorStop(0.84, 'rgba(217, 70, 239, 0.12)');
  g.addColorStop(1.0, 'rgba(217, 70, 239, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarburstSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size / 2;
  const cy = size / 2;

  // Soft diffraction glow
  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx * 0.55);
  glow.addColorStop(0.0, 'rgba(255, 255, 255, 0.95)');
  glow.addColorStop(0.32, 'rgba(251, 207, 232, 0.58)');
  glow.addColorStop(0.7, 'rgba(125, 211, 252, 0.22)');
  glow.addColorStop(1.0, 'rgba(125, 211, 252, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  const drawSpike = (angle: number, len: number, width: number, tint: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0.0, 'rgba(255, 255, 255, 0)');
    g.addColorStop(0.28, tint);
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.72, tint);
    g.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -width, len, 0);
    ctx.quadraticCurveTo(0, width, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Primary cardinal cross (longer) + secondary diagonal cross (rainbow prism tint)
  drawSpike(0, cx * 0.96, cx * 0.085, 'rgba(249, 168, 212, 0.65)');
  drawSpike(Math.PI / 2, cx * 0.96, cx * 0.085, 'rgba(103, 232, 249, 0.65)');
  drawSpike(Math.PI / 4, cx * 0.66, cx * 0.055, 'rgba(253, 224, 71, 0.62)');
  drawSpike(-Math.PI / 4, cx * 0.66, cx * 0.055, 'rgba(196, 181, 253, 0.62)');
  return c;
}

function createSakuraPetalSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const topY = size * 0.14;
  const botY = size * 0.88;
  const hw = size * 0.34;

  const grad = ctx.createLinearGradient(cx, botY, cx, topY);
  grad.addColorStop(0.0, 'rgba(244, 114, 182, 0.96)');
  grad.addColorStop(0.45, 'rgba(251, 207, 232, 0.98)');
  grad.addColorStop(0.85, 'rgba(255, 245, 250, 1.0)');
  grad.addColorStop(1.0, 'rgba(255, 255, 255, 1.0)');

  ctx.beginPath();
  ctx.moveTo(cx, botY);
  ctx.bezierCurveTo(cx - hw * 1.15, size * 0.64, cx - hw * 1.05, size * 0.24, cx - hw * 0.28, topY);
  // Subtle sakura tip notch
  ctx.lineTo(cx, topY + size * 0.10);
  ctx.lineTo(cx + hw * 0.28, topY);
  ctx.bezierCurveTo(cx + hw * 1.05, size * 0.24, cx + hw * 1.15, size * 0.64, cx, botY);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Crisp edge rim for legibility on both dim & bright UI
  ctx.strokeStyle = 'rgba(219, 39, 119, 0.45)';
  ctx.lineWidth = 1.4;
  ctx.stroke();

  // Delicate inner vein shimmer
  ctx.beginPath();
  ctx.moveTo(cx, botY - size * 0.08);
  ctx.quadraticCurveTo(cx - size * 0.02, size * 0.52, cx, size * 0.34);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  return c;
}

function createStarConfettiSprite(
  size: number,
  outerColor: string,
  midColor: string,
  edgeColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.44;
  const innerR = size * 0.19;

  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? outerR : innerR;
    const a = (i * Math.PI) / 5 - Math.PI / 2;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, outerR);
  grad.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  grad.addColorStop(0.42, midColor);
  grad.addColorStop(1.0, outerColor);
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = edgeColor;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  // Inner glossy specular diamond facet
  ctx.beginPath();
  ctx.arc(cx - size * 0.05, cy - size * 0.06, size * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.fill();

  return c;
}

function createMandalaSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const maxR = size * 0.46;

  ctx.translate(cx, cy);

  // Concentric zodiac/psychic rings
  const ringSpecs: Array<[number, number, string]> = [
    [maxR * 0.98, 2.2, 'rgba(249, 168, 212, 0.88)'],
    [maxR * 0.88, 1.3, 'rgba(103, 232, 249, 0.72)'],
    [maxR * 0.68, 2.0, 'rgba(253, 224, 71, 0.82)'],
    [maxR * 0.42, 1.5, 'rgba(255, 255, 255, 0.88)'],
  ];
  for (const [rad, lw, stroke] of ringSpecs) {
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  }

  // Dual overlapping sacred hexagrams (12-point psychic star)
  for (let offset = 0; offset < 2; offset++) {
    ctx.beginPath();
    for (let i = 0; i <= 6; i++) {
      const a = (i * Math.PI * 2) / 3 + (offset * Math.PI) / 6;
      const r = maxR * 0.84;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.strokeStyle =
      offset === 0 ? 'rgba(244, 114, 182, 0.78)' : 'rgba(56, 189, 248, 0.72)';
    ctx.lineWidth = 1.6;
    ctx.stroke();
  }

  // 12 orbital celestial nodes
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI * 2) / 12;
    const x = Math.cos(a) * maxR * 0.93;
    const y = Math.sin(a) * maxR * 0.93;
    ctx.beginPath();
    ctx.arc(x, y, i % 3 === 0 ? 4.2 : 2.6, 0, Math.PI * 2);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 255, 255, 0.95)' : 'rgba(253, 224, 71, 0.92)';
    ctx.fill();

    // Fine radial ticks
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * maxR * 0.68, Math.sin(a) * maxR * 0.68);
    ctx.lineTo(Math.cos(a) * maxR * 0.86, Math.sin(a) * maxR * 0.86);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.lineWidth = 1.1;
    ctx.stroke();
  }

  return c;
}

// ---------------------------------------------------------------------------
// Local Draw Helpers (Zero runtime allocations for gradients where avoidable)
// ---------------------------------------------------------------------------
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
  if (alpha <= 0.01 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawPlanetaryRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  rot: number,
  lineWidth: number,
  strokeStyle: string,
  alpha: number,
  half: 'full' | 'back' | 'front' = 'full'
) {
  if (alpha <= 0.01 || rx <= 1 || ry <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(cx, cy);
  ctx.rotate(rot);
  ctx.beginPath();
  if (half === 'back') {
    ctx.ellipse(0, 0, rx, ry, 0, Math.PI, Math.PI * 2);
  } else if (half === 'front') {
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI);
  } else {
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();
}

function drawStarlightRibbon(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  travelProgress: number,
  timeMs: number,
  strandOffset: number,
  color: string,
  width: number,
  alpha: number
) {
  if (alpha <= 0.01 || travelProgress <= 0.02) return;
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const segments = 26;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();

  const tailStart = Math.max(0, travelProgress - 0.58);
  for (let i = 0; i <= segments; i++) {
    const f = i / segments;
    const t = lerp(tailStart, travelProgress, f);
    const envelope = Math.sin(f * Math.PI);
    const wave =
      Math.sin(t * Math.PI * 5.2 - timeMs * 0.022 + strandOffset) *
      (22 + Math.min(28, dist * 0.055)) *
      envelope;
    const x = from.x + dx * t + nx * wave;
    const y = from.y + dy * t + ny * wave;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.restore();
}

function drawPsychicTerrainPlate(
  ctx: CanvasRenderingContext2D,
  plate: TerrainPlate,
  alpha: number,
  pulse: number
) {
  if (alpha <= 0.01) return;
  const palette =
    plate.hue === 'magenta'
      ? {
          fill: 'rgba(219, 39, 119, 0.28)',
          stroke: 'rgba(249, 168, 212, 0.78)',
          inner: 'rgba(255, 255, 255, 0.48)',
        }
      : plate.hue === 'violet'
      ? {
          fill: 'rgba(126, 34, 206, 0.26)',
          stroke: 'rgba(196, 181, 253, 0.74)',
          inner: 'rgba(253, 224, 71, 0.42)',
        }
      : {
          fill: 'rgba(14, 116, 144, 0.22)',
          stroke: 'rgba(103, 232, 249, 0.72)',
          inner: 'rgba(255, 255, 255, 0.45)',
        };

  ctx.save();
  ctx.translate(plate.x, plate.y);
  ctx.rotate(plate.rot);
  ctx.scale(1 + pulse * 0.08, 1 + pulse * 0.08);
  ctx.globalAlpha = alpha;

  // Perspective diamond / psychic floor tile
  const rx = plate.rx;
  const ry = plate.ry;
  ctx.beginPath();
  ctx.moveTo(0, -ry);
  ctx.lineTo(rx, 0);
  ctx.lineTo(0, ry);
  ctx.lineTo(-rx, 0);
  ctx.closePath();
  ctx.fillStyle = palette.fill;
  ctx.fill();
  ctx.strokeStyle = palette.stroke;
  ctx.lineWidth = 1.8;
  ctx.stroke();

  // Inner concentric diamond highlight
  ctx.beginPath();
  ctx.moveTo(0, -ry * 0.56);
  ctx.lineTo(rx * 0.56, 0);
  ctx.lineTo(0, ry * 0.56);
  ctx.lineTo(-rx * 0.56, 0);
  ctx.closePath();
  ctx.strokeStyle = palette.inner;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const GenesisSupernovaCanvas: React.FC<SkillCanvasProps> = ({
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

    // -----------------------------------------------------------------------
    // Bake 9 Offscreen Procedural Sprites
    // -----------------------------------------------------------------------
    const pearlCoreSprite = createPearlCoreSprite(192);
    const auroraShellSprite = createAuroraShellSprite(256);
    const magentaNebulaSprite = createMagentaNebulaSprite(220);
    const tealAuroraSprite = createTealAuroraSprite(220);
    const goldHaloSprite = createGoldHaloSprite(180);
    const starburstSprite = createStarburstSprite(192);
    const sakuraPetalSprite = createSakuraPetalSprite(64);
    const mandalaSprite = createMandalaSprite(256);

    const starConfettiSprites = [
      createStarConfettiSprite(
        64,
        'rgba(245, 158, 11, 0.96)',
        'rgba(253, 224, 71, 0.98)',
        'rgba(180, 83, 9, 0.52)'
      ),
      createStarConfettiSprite(
        64,
        'rgba(219, 39, 119, 0.96)',
        'rgba(249, 168, 212, 0.98)',
        'rgba(131, 24, 67, 0.48)'
      ),
      createStarConfettiSprite(
        64,
        'rgba(13, 148, 136, 0.96)',
        'rgba(103, 232, 249, 0.98)',
        'rgba(17, 94, 89, 0.48)'
      ),
      createStarConfettiSprite(
        64,
        'rgba(126, 34, 206, 0.96)',
        'rgba(216, 180, 254, 0.98)',
        'rgba(76, 29, 149, 0.5)'
      ),
    ];

    // -----------------------------------------------------------------------
    // Target Anchors & Trajectory Geometry
    // -----------------------------------------------------------------------
    const activeRects: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const primaryImpact: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const cardAnchors: CardBurstAnchor[] = activeRects.map((r, idx) => {
      const cx = r.x + r.width * 0.5;
      const cy = r.y + r.height * 0.5;
      const d = Math.hypot(cx - primaryImpact.x, cy - primaryImpact.y);
      return {
        x: cx,
        y: cy,
        width: r.width,
        height: r.height,
        delay: Math.min(200, d * 0.24) + (idx % 3) * 18,
        phase: idx * 1.17,
      };
    });

    const aimDx = primaryImpact.x - origin.x;
    const aimDy = primaryImpact.y - origin.y;
    const aimAngle = Math.atan2(aimDy, aimDx);
    const maxFieldRadius = Math.hypot(viewW, viewH) * 0.72;

    // -----------------------------------------------------------------------
    // Pre-seed Angle 1: Charge Motes & Angle 2: Prismatic Beams
    // -----------------------------------------------------------------------
    const chargeMotes: ChargeMote[] = [];
    const tintOrder: Array<'pearl' | 'magenta' | 'teal' | 'gold'> = [
      'pearl',
      'magenta',
      'teal',
      'gold',
    ];
    for (let i = 0; i < 34; i++) {
      chargeMotes.push({
        angle: (i / 34) * Math.PI * 2 + Math.random() * 0.35,
        startDist: 70 + Math.random() * 145,
        swirlSpeed: (2.2 + Math.random() * 2.4) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.72 + Math.random() * 0.36,
        size: 16 + Math.random() * 24,
        tilt: (Math.random() - 0.5) * 0.85,
        eccentricity: 0.42 + Math.random() * 0.48,
        tint: tintOrder[i % 4],
      });
    }

    const prismBeams: PrismBeam[] = [];
    const beamPalette: Array<[string, string]> = [
      ['rgba(219, 39, 119, 0.56)', 'rgba(255, 240, 248, 0.92)'],
      ['rgba(126, 34, 206, 0.52)', 'rgba(243, 232, 255, 0.90)'],
      ['rgba(13, 148, 136, 0.50)', 'rgba(204, 251, 241, 0.88)'],
      ['rgba(217, 119, 6, 0.46)', 'rgba(254, 249, 195, 0.92)'],
    ];
    for (let i = 0; i < 12; i++) {
      const [hueColor, coreColor] = beamPalette[i % beamPalette.length];
      prismBeams.push({
        angleOffset: (i / 12) * Math.PI * 2 + (Math.random() - 0.5) * 0.14,
        width: 24 + Math.random() * 34,
        lengthMul: 0.72 + Math.random() * 0.52,
        speed: 0.9 + Math.random() * 0.55,
        phase: Math.random() * Math.PI * 2,
        hueColor,
        coreColor,
      });
    }

    // Canonical Psychic Terrain plates placed around card anchors
    const terrainPlates: TerrainPlate[] = [];
    for (let i = 0; i < cardAnchors.length; i++) {
      const anchor = cardAnchors[i];
      const hues: Array<'magenta' | 'violet' | 'cyan'> = ['magenta', 'violet', 'cyan'];
      terrainPlates.push({
        x: anchor.x,
        y: anchor.y + anchor.height * 0.28,
        rx: Math.max(54, anchor.width * 0.58),
        ry: Math.max(24, anchor.height * 0.28),
        rot: (Math.random() - 0.5) * 0.14,
        phase: i * 0.9,
        delay: 420 + anchor.delay * 0.75,
        hue: hues[i % 3],
      });
    }
    // Add 3 extra wide cosmic field plates beneath the primary climax
    for (let j = 0; j < 3; j++) {
      const ang = (j / 3) * Math.PI * 2 + 0.35;
      terrainPlates.push({
        x: primaryImpact.x + Math.cos(ang) * 120,
        y: primaryImpact.y + Math.sin(ang) * 58 + 20,
        rx: 68 + j * 14,
        ry: 28 + j * 6,
        rot: (Math.random() - 0.5) * 0.2,
        phase: j * 1.6,
        delay: 400 + j * 45,
        hue: j === 0 ? 'magenta' : j === 1 ? 'violet' : 'cyan',
      });
    }

    // Concentric shockwave & tilted planetary rings for impact climax
    const shockRings: ShockRing[] = [
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        startDelay: 380,
        duration: 460,
        startRadius: 20,
        endRadius: Math.min(460, maxFieldRadius * 0.56),
        lineWidth: 26,
        tilt: 1,
        rot: 0,
        color: 'rgba(192, 38, 211, 0.72)',
        additive: false,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        startDelay: 395,
        duration: 520,
        startRadius: 16,
        endRadius: Math.min(540, maxFieldRadius * 0.68),
        lineWidth: 16,
        tilt: 0.38,
        rot: -0.28,
        color: 'rgba(253, 224, 71, 0.88)',
        additive: true,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        startDelay: 425,
        duration: 540,
        startRadius: 24,
        endRadius: Math.min(620, maxFieldRadius * 0.76),
        lineWidth: 14,
        tilt: 1,
        rot: 0,
        color: 'rgba(20, 184, 166, 0.68)',
        additive: false,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        startDelay: 455,
        duration: 560,
        startRadius: 20,
        endRadius: Math.min(500, maxFieldRadius * 0.62),
        lineWidth: 10,
        tilt: 0.42,
        rot: 0.34,
        color: 'rgba(255, 255, 255, 0.94)',
        additive: true,
      },
      {
        cx: primaryImpact.x,
        cy: primaryImpact.y,
        startDelay: 520,
        duration: 620,
        startRadius: 34,
        endRadius: Math.min(680, maxFieldRadius * 0.86),
        lineWidth: 12,
        tilt: 1,
        rot: 0,
        color: 'rgba(244, 114, 182, 0.76)',
        additive: true,
      },
    ];

    // -----------------------------------------------------------------------
    // Stateful Particle Physics Pools
    // -----------------------------------------------------------------------
    const starConfetti: StarConfettiParticle[] = [];
    const sakuraPetals: SakuraPetalParticle[] = [];
    const prismSparks: PrismSparkParticle[] = [];
    const auroraPuffs: AuroraPuffParticle[] = [];

    let climaxSpawned = false;
    const spawnedCardBursts = new Set<number>();
    let lastCascadeTs = 0;

    const spawnSupernovaBurst = (cx: number, cy: number, intensity: number) => {
      // Aurora nebula puffs (source-over chromatic density)
      const puffCount = Math.round(14 * intensity);
      for (let i = 0; i < puffCount; i++) {
        const a = (i / puffCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = (2.2 + Math.random() * 5.6) * (0.65 + 0.35 * intensity);
        auroraPuffs.push({
          x: cx + Math.cos(a) * 14,
          y: cy + Math.sin(a) * 14,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.945,
          life: 0,
          maxLife: 480 + Math.random() * 340,
          size: (44 + Math.random() * 56) * (0.7 + 0.3 * intensity),
          growthRate: 1.0 + Math.random() * 0.75,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.04,
          kind: i % 3 === 0 ? 'shell' : i % 2 === 0 ? 'magenta' : 'teal',
          alphaMul: 0.66 + Math.random() * 0.28,
        });
      }

      // Radiating high-speed prism sparks with trails
      const sparkCount = Math.round(32 * intensity);
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (4.5 + Math.random() * 11.5) * (0.68 + 0.32 * intensity);
        prismSparks.push({
          x: cx,
          y: cy,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed,
          drag: 0.955,
          life: 0,
          maxLife: 340 + Math.random() * 340,
          size: 12 + Math.random() * 16,
          tint: tintOrder[i % 4],
          twinklePhase: Math.random() * Math.PI * 2,
          trail: [{ x: cx, y: cy }],
        });
      }

      // Multicolored star confetti bursting outward then drifting with gravity
      const starCount = Math.round(24 * intensity);
      for (let i = 0; i < starCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (3.4 + Math.random() * 8.2) * (0.68 + 0.32 * intensity);
        starConfetti.push({
          x: cx + (Math.random() - 0.5) * 18,
          y: cy + (Math.random() - 0.5) * 18,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 2.2,
          gravity: 0.14 + Math.random() * 0.08,
          drag: 0.968,
          life: 0,
          maxLife: 580 + Math.random() * 440,
          size: 13 + Math.random() * 15,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.2,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.008 + Math.random() * 0.01,
          variant: i % starConfettiSprites.length,
          trail: [{ x: cx, y: cy }],
        });
      }

      // Cascading sakura petals
      const petalCount = Math.round(20 * intensity);
      for (let i = 0; i < petalCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const speed = (2.4 + Math.random() * 5.8) * (0.7 + 0.3 * intensity);
        sakuraPetals.push({
          x: cx + (Math.random() - 0.5) * 36,
          y: cy + (Math.random() - 0.5) * 24,
          vx: Math.cos(a) * speed,
          vy: Math.sin(a) * speed - 1.6,
          gravity: 0.055 + Math.random() * 0.04,
          drag: 0.974,
          life: 0,
          maxLife: 720 + Math.random() * 460,
          size: 14 + Math.random() * 14,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.11,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.006 + Math.random() * 0.006,
          swayAmp: 0.14 + Math.random() * 0.16,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.007 + Math.random() * 0.009,
          alphaMul: 0.85 + Math.random() * 0.15,
          trail: [],
        });
      }
    };

    // -----------------------------------------------------------------------
    // Animation Loop
    // -----------------------------------------------------------------------
    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const getTintSprite = (tint: 'pearl' | 'magenta' | 'teal' | 'gold') => {
      if (tint === 'magenta') return magentaNebulaSprite;
      if (tint === 'teal') return tealAuroraSprite;
      if (tint === 'gold') return goldHaloSprite;
      return pearlCoreSprite;
    };

    const tick = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(40, Math.max(8, now - prevTs));
      const dtFactor = dtMs / 16.6667;
      prevTs = now;

      if (elapsed >= durationMs) {
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        return;
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      // Global end fade-out
      const masterFade = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Soft micro camera shake during peak supernova climax (380 - 820ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 380 && elapsed <= 840) {
        const sp = 1 - (elapsed - 380) / 460;
        const amp = 7.5 * sp * sp;
        shakeX = Math.sin(elapsed * 0.19) * amp;
        shakeY = Math.cos(elapsed * 0.23 + 1.1) * amp * 0.78;
      }

      // ---------------------------------------------------------------------
      // Backdrop: Luminous twilight cosmic indigo-plum dim (source-over)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(elapsed / 260);
      const dimHold = elapsed < 820 ? 1 : clamp01(1 - (elapsed - 820) / (durationMs - 820));
      const dimAlpha = 0.56 * dimIn * dimHold;
      if (dimAlpha > 0.005) {
        ctx.save();
        const bgGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          Math.min(viewW, viewH) * 0.06,
          primaryImpact.x,
          primaryImpact.y,
          maxFieldRadius * 1.15
        );
        bgGrad.addColorStop(0.0, `rgba(112, 26, 117, ${dimAlpha * 0.72})`); // deep orchid plum
        bgGrad.addColorStop(0.45, `rgba(49, 46, 129, ${dimAlpha * 0.94})`); // luminous indigo
        bgGrad.addColorStop(1.0, `rgba(15, 23, 42, ${dimAlpha})`); // cosmic night
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Layer 0: Canonical Psychic Terrain floor plates (400ms -> end)
      // ---------------------------------------------------------------------
      if (elapsed >= 390) {
        for (const plate of terrainPlates) {
          if (elapsed < plate.delay) continue;
          const age = elapsed - plate.delay;
          const pIn = easeOutCubic(age / 240);
          const pOut = clamp01(1 - Math.max(0, elapsed - 940) / 500);
          const pulse = Math.sin(elapsed * 0.011 + plate.phase);
          drawPsychicTerrainPlate(ctx, plate, pIn * pOut * masterFade, pulse);
        }
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster / Charge (0 - 380ms) — Mandala + Saturn Rings + Core
      // ---------------------------------------------------------------------
      if (elapsed <= 410) {
        const chargeP = clamp01(elapsed / 310);
        const easedCharge = easeInOutCubic(chargeP);
        const fadeOut = elapsed > 290 ? clamp01(1 - (elapsed - 290) / 120) : 1;

        // Back half of Saturn-like orbital ring behind core
        const ringRx = 46 + easedCharge * 74;
        const ringRy = ringRx * 0.34;
        drawPlanetaryRing(
          ctx,
          origin.x,
          origin.y,
          ringRx,
          ringRy,
          -0.36 + elapsed * 0.0022,
          5.5,
          'rgba(244, 114, 182, 0.85)',
          0.78 * fadeOut,
          'back'
        );

        // Rotating star mandala (source-over first for strong light-UI legibility)
        const mandalaSz = 112 + easedCharge * 124;
        stampRotated(
          ctx,
          magentaNebulaSprite,
          origin.x,
          origin.y,
          mandalaSz * 1.15,
          mandalaSz * 1.15,
          elapsed * 0.002,
          0.55 * fadeOut
        );
        stampRotated(
          ctx,
          mandalaSprite,
          origin.x,
          origin.y,
          mandalaSz,
          mandalaSz,
          elapsed * 0.0038,
          0.88 * fadeOut
        );
        stampRotated(
          ctx,
          mandalaSprite,
          origin.x,
          origin.y,
          mandalaSz * 0.68,
          mandalaSz * 0.68,
          -elapsed * 0.0056,
          0.72 * fadeOut
        );

        // Swirling inward charge motes
        for (const mote of chargeMotes) {
          const dist = Math.max(0, mote.startDist * (1 - chargeP * mote.pullSpeed));
          const ang = mote.angle + chargeP * mote.swirlSpeed;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist * mote.eccentricity;
          const sprite = getTintSprite(mote.tint);
          const sz = mote.size * (0.55 + 0.55 * chargeP);
          ctx.save();
          ctx.globalAlpha = (0.58 + 0.36 * chargeP) * fadeOut;
          ctx.globalCompositeOperation = mote.tint === 'pearl' || mote.tint === 'gold' ? 'lighter' : 'source-over';
          ctx.drawImage(sprite, mx - sz * 0.5, my - sz * 0.5, sz, sz);
          ctx.restore();
        }

        // Rich source-over aurora shell behind additive pearl supernova core
        const coreSz = 42 + easedCharge * 64;
        stampRotated(
          ctx,
          auroraShellSprite,
          origin.x,
          origin.y,
          coreSz * 1.6,
          coreSz * 1.6,
          elapsed * 0.004,
          0.86 * fadeOut
        );

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          pearlCoreSprite,
          origin.x,
          origin.y,
          coreSz * 1.12,
          coreSz * 1.12,
          0,
          0.95 * fadeOut
        );
        stampRotated(
          ctx,
          starburstSprite,
          origin.x,
          origin.y,
          coreSz * 1.55,
          coreSz * 1.55,
          elapsed * 0.006,
          0.82 * fadeOut
        );
        ctx.restore();

        // Front half of tilted Saturn orbital ring overlapping the core
        drawPlanetaryRing(
          ctx,
          origin.x,
          origin.y,
          ringRx,
          ringRy,
          -0.36 + elapsed * 0.0022,
          4.2,
          'rgba(253, 224, 71, 0.92)',
          0.92 * fadeOut,
          'front'
        );
      }

      // ---------------------------------------------------------------------
      // Angle 2: Trajectory / Camera Pan (220 - 540ms)
      // Prismatic beams + traveling supernova sphere + spiraling ribbons
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 560) {
        const travelP = clamp01((elapsed - 220) / 180);
        const easedTravel = easeOutQuart(travelP);
        const trajFade = elapsed > 400 ? clamp01(1 - (elapsed - 400) / 160) : 1;

        const orbPos: Point = {
          x: lerp(origin.x, primaryImpact.x, easedTravel),
          y: lerp(origin.y, primaryImpact.y, easedTravel),
        };

        // Prismatic radial light-beams sweeping across the field
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const beam of prismBeams) {
          const bAngle = aimAngle + beam.angleOffset + Math.sin(elapsed * 0.009 + beam.phase) * 0.08;
          const bLen = maxFieldRadius * beam.lengthMul * (0.28 + easedTravel * 0.72);
          const halfW = beam.width * (0.45 + 0.55 * Math.sin(travelP * Math.PI));
          ctx.save();
          ctx.translate(orbPos.x, orbPos.y);
          ctx.rotate(bAngle);
          ctx.globalAlpha = 0.52 * trajFade;
          const bg = ctx.createLinearGradient(0, 0, bLen, 0);
          bg.addColorStop(0.0, beam.coreColor);
          bg.addColorStop(0.35, beam.hueColor);
          bg.addColorStop(1.0, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = bg;
          ctx.beginPath();
          ctx.moveTo(0, -halfW * 0.25);
          ctx.lineTo(bLen, -halfW);
          ctx.lineTo(bLen, halfW);
          ctx.lineTo(0, halfW * 0.25);
          ctx.closePath();
          ctx.fill();
          ctx.restore();
        }
        ctx.restore();

        // Dual counter-wound spiraling starlight ribbons (source-over base + additive shimmer)
        drawStarlightRibbon(ctx, origin, primaryImpact, easedTravel, elapsed, 0, 'rgba(219, 39, 119, 0.78)', 9.5, trajFade);
        drawStarlightRibbon(ctx, origin, primaryImpact, easedTravel, elapsed, Math.PI, 'rgba(13, 148, 136, 0.76)', 8.5, trajFade);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawStarlightRibbon(ctx, origin, primaryImpact, easedTravel, elapsed, 0, 'rgba(255, 240, 248, 0.92)', 3.2, trajFade);
        drawStarlightRibbon(ctx, origin, primaryImpact, easedTravel, elapsed, Math.PI, 'rgba(254, 249, 195, 0.92)', 2.8, trajFade);
        ctx.restore();

        // Nebula wake along trajectory corridor
        for (let i = 0; i < 6; i++) {
          const wt = Math.max(0.02, easedTravel - i * 0.11);
          const wx = lerp(origin.x, primaryImpact.x, wt);
          const wy = lerp(origin.y, primaryImpact.y, wt);
          const sz = (96 - i * 11) * (0.8 + 0.2 * easedTravel);
          stampRotated(
            ctx,
            i % 2 === 0 ? magentaNebulaSprite : tealAuroraSprite,
            wx,
            wy,
            sz,
            sz,
            elapsed * 0.004 + i,
            0.48 * trajFade * (1 - i * 0.12)
          );
        }

        // Traveling planetary supernova sphere
        const sphereSz = 90 + easedTravel * 68;
        drawPlanetaryRing(
          ctx,
          orbPos.x,
          orbPos.y,
          sphereSz * 0.92,
          sphereSz * 0.28,
          -0.32 + easedTravel * 0.4,
          7.5,
          'rgba(103, 232, 249, 0.88)',
          trajFade,
          'back'
        );
        stampRotated(ctx, auroraShellSprite, orbPos.x, orbPos.y, sphereSz * 1.45, sphereSz * 1.45, elapsed * 0.005, 0.92 * trajFade);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(ctx, pearlCoreSprite, orbPos.x, orbPos.y, sphereSz, sphereSz, 0, trajFade);
        stampRotated(ctx, starburstSprite, orbPos.x, orbPos.y, sphereSz * 1.5, sphereSz * 1.5, elapsed * 0.008, 0.85 * trajFade);
        ctx.restore();
        drawPlanetaryRing(
          ctx,
          orbPos.x,
          orbPos.y,
          sphereSz * 0.92,
          sphereSz * 0.28,
          -0.32 + easedTravel * 0.4,
          5.0,
          'rgba(255, 255, 255, 0.95)',
          trajFade,
          'front'
        );
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Supernova Climax (380 - 1150ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 380 && !climaxSpawned) {
        climaxSpawned = true;
        spawnSupernovaBurst(primaryImpact.x, primaryImpact.y, 1.35);
      }

      // Secondary resonance bursts on every cardRect
      for (let i = 0; i < cardAnchors.length; i++) {
        const anchor = cardAnchors[i];
        const triggerMs = 400 + anchor.delay;
        if (elapsed >= triggerMs && !spawnedCardBursts.has(i)) {
          spawnedCardBursts.add(i);
          const dist = Math.hypot(anchor.x - primaryImpact.x, anchor.y - primaryImpact.y);
          if (dist > 36) {
            spawnSupernovaBurst(anchor.x, anchor.y, 0.56);
          }
        }
      }

      // Ongoing sakura petal & starlight shower during mid climax (440 - 920ms)
      if (elapsed >= 440 && elapsed <= 920 && elapsed - lastCascadeTs > 56) {
        lastCascadeTs = elapsed;
        for (let k = 0; k < 2; k++) {
          const rx = Math.random() * viewW;
          const ry = -16 + Math.random() * viewH * 0.35;
          sakuraPetals.push({
            x: rx,
            y: ry,
            vx: (Math.random() - 0.5) * 2.2,
            vy: 1.6 + Math.random() * 2.4,
            gravity: 0.04,
            drag: 0.99,
            life: 0,
            maxLife: 760 + Math.random() * 400,
            size: 13 + Math.random() * 11,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.09,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 0.006 + Math.random() * 0.005,
            swayAmp: 0.12 + Math.random() * 0.12,
            flipPhase: Math.random() * Math.PI * 2,
            flipSpeed: 0.008 + Math.random() * 0.008,
            alphaMul: 0.88,
            trail: [],
          });
        }
        const pick = cardAnchors[Math.floor(Math.random() * cardAnchors.length)];
        starConfetti.push({
          x: pick.x + (Math.random() - 0.5) * pick.width * 0.9,
          y: pick.y - pick.height * 0.35,
          vx: (Math.random() - 0.5) * 3.0,
          vy: -1.8 - Math.random() * 2.2,
          gravity: 0.12,
          drag: 0.975,
          life: 0,
          maxLife: 560 + Math.random() * 320,
          size: 12 + Math.random() * 10,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.18,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.009,
          variant: Math.floor(Math.random() * starConfettiSprites.length),
          trail: [],
        });
      }

      // Climax supernova flash: saturated source-over shell FIRST, additive pearl SECOND
      if (elapsed >= 380 && elapsed <= 960) {
        const cp = clamp01((elapsed - 380) / 580);
        const swell = easeOutCubic(Math.min(1, cp * 2.2));
        const flashFade = cp < 0.2 ? 1 : clamp01(1 - (cp - 0.2) / 0.8);

        // Saturated chromatic aurora dome (source-over)
        const domeSz = 160 + swell * 420;
        stampRotated(
          ctx,
          auroraShellSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz,
          domeSz,
          elapsed * 0.0018,
          0.82 * flashFade
        );
        stampRotated(
          ctx,
          mandalaSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 0.92,
          domeSz * 0.92,
          -elapsed * 0.0024,
          0.62 * flashFade
        );

        // Additive pearl-white supernova flash & 8-point starburst
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          pearlCoreSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 0.95,
          domeSz * 0.95,
          0,
          0.95 * flashFade
        );
        stampRotated(
          ctx,
          starburstSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 1.42,
          domeSz * 1.42,
          elapsed * 0.0026,
          0.9 * flashFade
        );
        stampRotated(
          ctx,
          goldHaloSprite,
          primaryImpact.x,
          primaryImpact.y,
          domeSz * 0.62,
          domeSz * 0.62,
          0,
          0.74 * flashFade
        );
        ctx.restore();
      }

      // Per-card prismatic resonance rings & star glints
      for (const anchor of cardAnchors) {
        const start = 400 + anchor.delay;
        if (elapsed < start || elapsed > start + 520) continue;
        const p = clamp01((elapsed - start) / 520);
        const fade = 1 - p;
        const rBase = Math.max(anchor.width, anchor.height) * (0.45 + easeOutCubic(p) * 0.65);

        drawPlanetaryRing(
          ctx,
          anchor.x,
          anchor.y,
          rBase,
          rBase * 0.48,
          Math.sin(anchor.phase) * 0.28,
          5.5 * (1 - p * 0.6),
          'rgba(236, 72, 153, 0.78)',
          0.85 * fade,
          'full'
        );
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        stampRotated(
          ctx,
          starburstSprite,
          anchor.x,
          anchor.y,
          rBase * 1.15,
          rBase * 1.15,
          elapsed * 0.005 + anchor.phase,
          0.72 * fade
        );
        ctx.restore();
      }

      // Concentric prismatic shockwave rings
      for (const ring of shockRings) {
        if (elapsed < ring.startDelay || elapsed > ring.startDelay + ring.duration) continue;
        const p = clamp01((elapsed - ring.startDelay) / ring.duration);
        const eased = easeOutCubic(p);
        const rad = lerp(ring.startRadius, ring.endRadius, eased);
        const lw = Math.max(1, ring.lineWidth * (1 - p * 0.82));
        const alpha = (1 - p * p) * masterFade;

        ctx.save();
        if (ring.additive) ctx.globalCompositeOperation = 'lighter';
        drawPlanetaryRing(
          ctx,
          ring.cx,
          ring.cy,
          rad,
          rad * ring.tilt,
          ring.rot,
          lw,
          ring.color,
          alpha,
          'full'
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Render Stateful Particle Physics Arrays
      // ---------------------------------------------------------------------

      // 1. Aurora Nebula Puffs (source-over)
      for (let i = auroraPuffs.length - 1; i >= 0; i--) {
        const p = auroraPuffs[i];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          auroraPuffs.splice(i, 1);
          continue;
        }
        const damp = Math.pow(p.drag, dtFactor);
        p.vx *= damp;
        p.vy *= damp;
        p.x += p.vx * dtFactor;
        p.y += p.vy * dtFactor;
        p.size += p.growthRate * dtFactor;
        p.rot += p.rotSpeed * dtFactor;

        const lifeP = p.life / p.maxLife;
        const alpha = Math.sin(lifeP * Math.PI) * p.alphaMul * masterFade;
        const sprite =
          p.kind === 'shell'
            ? auroraShellSprite
            : p.kind === 'magenta'
            ? magentaNebulaSprite
            : tealAuroraSprite;
        stampRotated(ctx, sprite, p.x, p.y, p.size, p.size, p.rot, alpha);
      }

      // 2. High-velocity Prism Sparks with trails (additive)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = prismSparks.length - 1; i >= 0; i--) {
        const s = prismSparks[i];
        s.life += dtMs;
        if (s.life >= s.maxLife) {
          prismSparks.splice(i, 1);
          continue;
        }
        const damp = Math.pow(s.drag, dtFactor);
        s.vx *= damp;
        s.vy *= damp;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        const lifeP = s.life / s.maxLife;
        const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 0.028 + s.twinklePhase);
        const alpha = (1 - lifeP) * twinkle * masterFade;

        if (s.trail.length >= 2) {
          ctx.strokeStyle =
            s.tint === 'gold'
              ? `rgba(253, 224, 71, ${alpha * 0.72})`
              : s.tint === 'teal'
              ? `rgba(103, 232, 249, ${alpha * 0.72})`
              : `rgba(249, 168, 212, ${alpha * 0.72})`;
          ctx.lineWidth = 2.6 * (1 - lifeP * 0.65);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let t = 1; t < s.trail.length; t++) {
            ctx.lineTo(s.trail[t].x, s.trail[t].y);
          }
          ctx.stroke();
        }

        const sz = s.size * (1 - lifeP * 0.45);
        stampRotated(ctx, starburstSprite, s.x, s.y, sz, sz, s.twinklePhase + lifeP * 2.2, alpha);
      }
      ctx.restore();

      // 3. Multicolored Star Confetti (source-over with crisp edges + trails)
      for (let i = starConfetti.length - 1; i >= 0; i--) {
        const st = starConfetti[i];
        st.life += dtMs;
        if (st.life >= st.maxLife) {
          starConfetti.splice(i, 1);
          continue;
        }
        const damp = Math.pow(st.drag, dtFactor);
        st.vx *= damp;
        st.vy = st.vy * damp + st.gravity * dtFactor;
        st.x += st.vx * dtFactor;
        st.y += st.vy * dtFactor;
        st.rot += st.rotSpeed * dtFactor;
        st.trail.push({ x: st.x, y: st.y });
        if (st.trail.length > 4) st.trail.shift();

        const lifeP = st.life / st.maxLife;
        const alpha = (lifeP < 0.12 ? lifeP / 0.12 : 1 - (lifeP - 0.12) / 0.88) * masterFade;

        if (st.trail.length >= 2) {
          ctx.save();
          ctx.globalAlpha = alpha * 0.42;
          ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.lineWidth = 2.2;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(st.trail[0].x, st.trail[0].y);
          for (let t = 1; t < st.trail.length; t++) {
            ctx.lineTo(st.trail[t].x, st.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        const flipScale = 0.45 + 0.55 * Math.abs(Math.cos(elapsed * st.flipSpeed + st.flipPhase));
        const sz = st.size * (0.85 + 0.15 * Math.sin(lifeP * Math.PI));
        stampRotated(
          ctx,
          starConfettiSprites[st.variant],
          st.x,
          st.y,
          sz * flipScale,
          sz,
          st.rot,
          alpha
        );
      }

      // 4. Cascading Sakura Petals (source-over)
      for (let i = sakuraPetals.length - 1; i >= 0; i--) {
        const pt = sakuraPetals[i];
        pt.life += dtMs;
        if (pt.life >= pt.maxLife) {
          sakuraPetals.splice(i, 1);
          continue;
        }
        const damp = Math.pow(pt.drag, dtFactor);
        pt.vx = pt.vx * damp + Math.sin(elapsed * pt.swayFreq + pt.swayPhase) * pt.swayAmp * dtFactor;
        pt.vy = pt.vy * damp + pt.gravity * dtFactor;
        pt.x += pt.vx * dtFactor;
        pt.y += pt.vy * dtFactor;
        pt.rot += pt.rotSpeed * dtFactor;

        const lifeP = pt.life / pt.maxLife;
        const alpha =
          (lifeP < 0.1 ? lifeP / 0.1 : 1 - Math.pow((lifeP - 0.1) / 0.9, 1.4)) *
          pt.alphaMul *
          masterFade;
        const flipScale = 0.36 + 0.64 * Math.abs(Math.sin(elapsed * pt.flipSpeed + pt.flipPhase));

        stampRotated(
          ctx,
          sakuraPetalSprite,
          pt.x,
          pt.y,
          pt.size * flipScale,
          pt.size,
          pt.rot,
          alpha
        );
      }

      // Global soft pearl-pink aftermath vignette glint (peak 380-600ms)
      if (elapsed >= 380 && elapsed <= 620) {
        const flashP = clamp01((elapsed - 380) / 240);
        const fAlpha = Math.sin(flashP * Math.PI) * 0.24;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 240, 248, ${fAlpha})`;
        ctx.fillRect(-20, -20, viewW + 40, viewH + 40);
        ctx.restore();
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
