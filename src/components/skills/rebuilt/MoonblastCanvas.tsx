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
  gold: boolean;
  lavender: boolean;
}

interface DustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  drag: number;
  swirlPhase: number;
  swirlAmp: number;
  tint: 'rose' | 'gold' | 'pearl';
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
  rotSpeed: number;
  flutterPhase: number;
  flutterFreq: number;
  drag: number;
  gravity: number;
  variant: 'rose' | 'blush' | 'lavender';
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
  gravity: number;
  isDiamond: boolean;
}

interface ShockwaveRing {
  cx: number;
  cy: number;
  startRadius: number;
  endRadius: number;
  delay: number;
  duration: number;
  lineWidth: number;
  filigree: boolean;
  ticks: number;
  rotOffset: number;
  color: 'rose' | 'gold' | 'pearl';
}

interface CardPop {
  x: number;
  y: number;
  delay: number;
  size: number;
  triggered: boolean;
}

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number): number => Math.max(0, Math.min(1, v));
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeOutQuart = (t: number): number => 1 - Math.pow(1 - t, 4);
const easeInOutSine = (t: number): number => -(Math.cos(Math.PI * t) - 1) / 2;

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const mt = 1 - t;
  return {
    x: mt * mt * p0.x + 2 * mt * t * p1.x + t * t * p2.x,
    y: mt * mt * p0.y + 2 * mt * t * p1.y + t * t * p2.y,
  };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (7 custom sprites, zero external deps)
// ---------------------------------------------------------------------------
function createFullMoonSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const discR = size * 0.30;

  // Outer twilight-lavender & champagne corona baked onto sprite
  const corona = ctx.createRadialGradient(cx, cy, discR * 0.72, cx, cy, size * 0.5);
  corona.addColorStop(0, 'rgba(255, 244, 250, 0.90)');
  corona.addColorStop(0.28, 'rgba(244, 114, 182, 0.44)');
  corona.addColorStop(0.62, 'rgba(167, 139, 250, 0.20)');
  corona.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = corona;
  ctx.fillRect(0, 0, size, size);

  // Clip to moon disc for shaded surface & craters
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.clip();

  const base = ctx.createRadialGradient(
    cx - discR * 0.28,
    cy - discR * 0.28,
    discR * 0.08,
    cx,
    cy,
    discR * 1.08
  );
  base.addColorStop(0, '#FFFDF7');
  base.addColorStop(0.45, '#FCE7F3');
  base.addColorStop(0.78, '#E9D5FF');
  base.addColorStop(1, '#A78BFA');
  ctx.fillStyle = base;
  ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);

  // Lunar maria (soft plum-lavender surface patches)
  const maria: Array<[number, number, number, number, number]> = [
    [-0.28, -0.18, 0.34, 0.24, 0.20],
    [0.24, -0.22, 0.28, 0.22, 0.18],
    [0.18, 0.22, 0.36, 0.25, 0.22],
    [-0.20, 0.30, 0.26, 0.18, 0.16],
    [-0.04, -0.34, 0.20, 0.14, 0.15],
  ];
  for (const [ox, oy, rx, ry, a] of maria) {
    ctx.save();
    ctx.translate(cx + ox * discR, cy + oy * discR);
    ctx.rotate(ox * 1.4);
    const mg = ctx.createRadialGradient(0, 0, 0, 0, 0, Math.max(rx, ry) * discR);
    mg.addColorStop(0, `rgba(139, 92, 246, ${a})`);
    mg.addColorStop(0.65, `rgba(192, 132, 252, ${a * 0.55})`);
    mg.addColorStop(1, 'rgba(192, 132, 252, 0)');
    ctx.fillStyle = mg;
    ctx.scale(rx / Math.max(rx, ry), ry / Math.max(rx, ry));
    ctx.beginPath();
    ctx.arc(0, 0, Math.max(rx, ry) * discR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Subtle rimmed craters
  const craters: Array<[number, number, number]> = [
    [-0.38, 0.08, 0.10],
    [0.36, -0.04, 0.085],
    [0.06, 0.42, 0.11],
    [-0.12, -0.08, 0.07],
    [0.28, 0.34, 0.065],
    [-0.26, -0.36, 0.06],
    [0.08, -0.26, 0.055],
    [-0.05, 0.18, 0.08],
  ];
  for (const [ox, oy, rr] of craters) {
    const crx = cx + ox * discR;
    const cry = cy + oy * discR;
    const rad = rr * discR;
    ctx.fillStyle = 'rgba(126, 34, 206, 0.11)';
    ctx.beginPath();
    ctx.arc(crx, cry, rad, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.48)';
    ctx.lineWidth = Math.max(1, size * 0.006);
    ctx.beginPath();
    ctx.arc(crx - rad * 0.08, cry - rad * 0.08, rad * 0.88, Math.PI * 0.9, Math.PI * 1.9);
    ctx.stroke();
  }

  // Subtle lower-right crescent terminator shading for dimensional depth
  const shade = ctx.createRadialGradient(
    cx - discR * 0.35,
    cy - discR * 0.35,
    discR * 0.45,
    cx + discR * 0.18,
    cy + discR * 0.18,
    discR * 1.15
  );
  shade.addColorStop(0, 'rgba(88, 28, 135, 0)');
  shade.addColorStop(0.75, 'rgba(88, 28, 135, 0.12)');
  shade.addColorStop(1, 'rgba(59, 7, 100, 0.32)');
  ctx.fillStyle = shade;
  ctx.fillRect(cx - discR, cy - discR, discR * 2, discR * 2);
  ctx.restore();

  // Crisp luminous pearl-gold rim
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.82)';
  ctx.lineWidth = Math.max(1.5, size * 0.011);
  ctx.beginPath();
  ctx.arc(cx, cy, discR, 0, Math.PI * 2);
  ctx.stroke();

  return c;
}

function createFairyOrbSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.48;

  // Saturated rose-magenta outer shell for strong Light UI contrast
  const outer = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  outer.addColorStop(0, 'rgba(255, 253, 245, 0.99)');
  outer.addColorStop(0.24, 'rgba(254, 240, 138, 0.90)');
  outer.addColorStop(0.42, 'rgba(244, 114, 182, 0.86)');
  outer.addColorStop(0.68, 'rgba(219, 39, 119, 0.62)');
  outer.addColorStop(0.88, 'rgba(147, 51, 234, 0.24)');
  outer.addColorStop(1, 'rgba(147, 51, 234, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Double-shell celestial ring inside the orb
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.72)';
  ctx.lineWidth = Math.max(1.2, size * 0.02);
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.27, 0, Math.PI * 2);
  ctx.stroke();

  // Crescent specular gleam (top-left)
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.09, cy - size * 0.10, size * 0.09, size * 0.048, -0.65, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createLunarGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 245, 0.96)');
  g.addColorStop(0.26, 'rgba(249, 168, 212, 0.78)');
  g.addColorStop(0.56, 'rgba(219, 39, 119, 0.36)');
  g.addColorStop(0.84, 'rgba(126, 34, 206, 0.14)');
  g.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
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
  g.addColorStop(0, 'rgba(255, 254, 240, 0.98)');
  g.addColorStop(0.28, 'rgba(253, 224, 71, 0.74)');
  g.addColorStop(0.58, 'rgba(244, 114, 182, 0.36)');
  g.addColorStop(0.88, 'rgba(192, 132, 252, 0.12)');
  g.addColorStop(1, 'rgba(192, 132, 252, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSakuraPetalSprite(
  width: number,
  height: number,
  baseColor: string,
  midColor: string,
  tipColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const top = height * 0.10;
  const bottom = height * 0.92;
  const hw = width * 0.40;

  const grad = ctx.createLinearGradient(cx, bottom, cx, top);
  grad.addColorStop(0, baseColor);
  grad.addColorStop(0.55, midColor);
  grad.addColorStop(1, tipColor);

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, bottom);
  ctx.bezierCurveTo(cx - hw * 1.15, height * 0.66, cx - hw * 1.05, height * 0.24, cx - hw * 0.26, top);
  // Characteristic sakura petal notch
  ctx.lineTo(cx, top + height * 0.10);
  ctx.lineTo(cx + hw * 0.26, top);
  ctx.bezierCurveTo(cx + hw * 1.05, height * 0.24, cx + hw * 1.15, height * 0.66, cx, bottom);
  ctx.closePath();
  ctx.fill();

  // Crisp luminous rim for readability against twilight sky & light cards
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.70)';
  ctx.lineWidth = Math.max(1, width * 0.032);
  ctx.stroke();

  // Delicate center vein
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = Math.max(0.8, width * 0.024);
  ctx.beginPath();
  ctx.moveTo(cx, bottom - height * 0.08);
  ctx.quadraticCurveTo(cx - width * 0.02, height * 0.52, cx, top + height * 0.22);
  ctx.stroke();

  return c;
}

function createStarSparkleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const outer = size * 0.46;
  const inner = size * 0.11;

  // Soft blush-gold halo behind star
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer);
  halo.addColorStop(0, 'rgba(255, 253, 240, 0.86)');
  halo.addColorStop(0.35, 'rgba(253, 224, 71, 0.44)');
  halo.addColorStop(0.75, 'rgba(244, 114, 182, 0.18)');
  halo.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // 4-point star
  ctx.fillStyle = '#FFFDF5';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    const rad = i % 2 === 0 ? outer : inner;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

function createConfettiDiamondSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.36;

  // Faceted champagne-gold / rose diamond
  ctx.fillStyle = '#FDE68A';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.72, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath();
  ctx.fill();

  // Bright top-left facet
  ctx.fillStyle = '#FFFBEB';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.72, cy);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(219, 39, 119, 0.55)';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.lineTo(cx + r * 0.72, cy);
  ctx.lineTo(cx, cy + r);
  ctx.lineTo(cx - r * 0.72, cy);
  ctx.closePath();
  ctx.stroke();

  return c;
}

// ---------------------------------------------------------------------------
// Drawing Helpers
// ---------------------------------------------------------------------------
function drawRibbonCurve(
  ctx: CanvasRenderingContext2D,
  p0: Point,
  ctrl: Point,
  p2: Point,
  progress: number,
  amp: number,
  freq: number,
  phase: number,
  width: number,
  strokeStyle: string,
  steps = 28
) {
  if (progress <= 0.02) return;
  const startT = Math.max(0, progress - 0.58);
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const t = startT + (progress - startT) * u;
    const p = evalQuadBezier(p0, ctrl, p2, t);
    const tangent = evalQuadBezier(p0, ctrl, p2, Math.min(1, t + 0.02));
    const dx = tangent.x - p.x;
    const dy = tangent.y - p.y;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const env = Math.sin(u * Math.PI);
    const wave = Math.sin(t * Math.PI * freq + phase) * amp * env;
    pts.push({ x: p.x + nx * wave, y: p.y + ny * wave });
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

function drawFiligreeRing(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  alpha: number,
  lineWidth: number,
  ticks: number,
  rotOffset: number,
  color: 'rose' | 'gold' | 'pearl',
  filigree: boolean
) {
  if (alpha <= 0.01 || radius <= 1) return;
  const strokeRgb =
    color === 'gold'
      ? `rgba(253, 224, 71, ${alpha})`
      : color === 'pearl'
        ? `rgba(255, 251, 245, ${alpha})`
        : `rgba(236, 72, 153, ${alpha})`;

  ctx.save();
  ctx.strokeStyle = strokeRgb;
  ctx.lineWidth = lineWidth;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.stroke();

  if (filigree && ticks > 0) {
    ctx.lineWidth = Math.max(1, lineWidth * 0.55);
    ctx.beginPath();
    for (let i = 0; i <= ticks; i++) {
      const a = rotOffset + (i / ticks) * Math.PI * 2;
      const rMod = radius + (i % 2 === 0 ? lineWidth * 2.1 : -lineWidth * 1.4);
      const x = cx + Math.cos(a) * rMod;
      const y = cy + Math.sin(a) * rMod;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    // Orbiting filigree beads at cardinal points
    ctx.fillStyle = color === 'gold' ? `rgba(255, 251, 235, ${alpha})` : `rgba(254, 240, 138, ${alpha})`;
    for (let i = 0; i < 8; i++) {
      const a = rotOffset * 1.2 + (i / 8) * Math.PI * 2;
      const bx = cx + Math.cos(a) * (radius + lineWidth * 1.8);
      const by = cy + Math.sin(a) * (radius + lineWidth * 1.8);
      ctx.beginPath();
      ctx.arc(bx, by, Math.max(1.8, lineWidth * 0.9), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const MoonblastCanvas: React.FC<SkillCanvasProps> = ({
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

    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 7 procedural offscreen sprites
    const fullMoonSprite = createFullMoonSprite(240);
    const fairyOrbSprite = createFairyOrbSprite(180);
    const lunarGlowSprite = createLunarGlowSprite(160);
    const goldHaloSprite = createGoldHaloSprite(180);
    const petalRoseSprite = createSakuraPetalSprite(44, 62, '#BE185D', '#F472B6', '#FCE7F3');
    const petalBlushSprite = createSakuraPetalSprite(44, 62, '#EC4899', '#FBCFE8', '#FFFDF7');
    const petalLavenderSprite = createSakuraPetalSprite(44, 62, '#7E22CE', '#C084FC', '#F3E8FF');
    const starSparkleSprite = createStarSparkleSprite(64);
    const diamondSprite = createConfettiDiamondSprite(48);

    // Anchors & trajectory geometry
    const targetCenter = getRectCenter(target);
    const dirX = targetCenter.x - origin.x;
    const dirY = targetCenter.y - origin.y;
    const dist = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dist;
    const uy = dirY / dist;
    const nx = -uy;
    const ny = ux;

    const muzzlePt: Point = {
      x: origin.x + ux * 36,
      y: origin.y + uy * 36 - 10,
    };
    const moonBasePt: Point = {
      x: Math.max(96, Math.min(width - 96, origin.x - ux * 24)),
      y: Math.max(92, origin.y - 98),
    };
    // Graceful celestial arc curving slightly upward
    const arcLift = Math.min(130, dist * 0.24) * (nx * 0 + ny < 0 ? 1 : -1);
    const ctrlPt: Point = {
      x: (muzzlePt.x + targetCenter.x) * 0.5 + nx * arcLift * 0.45,
      y: Math.min(muzzlePt.y, targetCenter.y) - Math.max(46, Math.abs(arcLift) * 0.55),
    };

    // Charge phase timing constants
    const IMPACT_TIME = 460;
    const LAUNCH_TIME = 290;

    // 1. Inward swirling lunar motes (Angle 1)
    const chargeMotes: ChargeMote[] = [];
    for (let i = 0; i < 30; i++) {
      chargeMotes.push({
        angle: (i / 30) * Math.PI * 2 + Math.random() * 0.4,
        startDist: 64 + Math.random() * 115,
        swirlSpeed: (1.8 + Math.random() * 1.9) * (i % 2 === 0 ? 1 : -1),
        pullSpeed: 0.72 + Math.random() * 0.34,
        size: 10 + Math.random() * 18,
        gold: i % 3 === 0,
        lavender: i % 3 === 1,
      });
    }

    // 2. Stateful physics arrays
    const lunarDust: DustParticle[] = [];
    const petals: PetalParticle[] = [];
    const sparkles: SparkleParticle[] = [];
    const shockwaves: ShockwaveRing[] = [];
    const cardPops: CardPop[] = cardRects.slice(0, 12).map((rect, idx) => {
      const c = getRectCenter(rect);
      return {
        x: c.x,
        y: c.y,
        delay: IMPACT_TIME + 45 + idx * 42,
        size: Math.min(rect.width, rect.height) * 0.65 + 48,
        triggered: false,
      };
    });

    // Launch ripple at muzzle
    shockwaves.push({
      cx: muzzlePt.x,
      cy: muzzlePt.y,
      startRadius: 14,
      endRadius: 96,
      delay: LAUNCH_TIME,
      duration: 280,
      lineWidth: 3.5,
      filigree: true,
      ticks: 24,
      rotOffset: 0.2,
      color: 'pearl',
    });

    // Concentric fairy filigree shockwave rings at target impact
    shockwaves.push(
      {
        cx: targetCenter.x,
        cy: targetCenter.y,
        startRadius: 18,
        endRadius: Math.max(150, Math.min(width, height) * 0.25),
        delay: IMPACT_TIME,
        duration: 540,
        lineWidth: 5.5,
        filigree: true,
        ticks: 36,
        rotOffset: 0,
        color: 'rose',
      },
      {
        cx: targetCenter.x,
        cy: targetCenter.y,
        startRadius: 12,
        endRadius: Math.max(195, Math.min(width, height) * 0.31),
        delay: IMPACT_TIME + 55,
        duration: 620,
        lineWidth: 3.2,
        filigree: true,
        ticks: 28,
        rotOffset: Math.PI / 14,
        color: 'gold',
      },
      {
        cx: targetCenter.x,
        cy: targetCenter.y,
        startRadius: 10,
        endRadius: Math.max(115, Math.min(width, height) * 0.19),
        delay: IMPACT_TIME + 120,
        duration: 460,
        lineWidth: 2.6,
        filigree: false,
        ticks: 0,
        rotOffset: 0,
        color: 'pearl',
      }
    );

    let impactSpawned = false;
    let lastTrailTs = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;

    const spawnBurst = (bx: number, by: number, petalCount: number, sparkleCount: number, dustCount: number, speedMul = 1) => {
      for (let i = 0; i < petalCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.1 + Math.random() * 5.8) * speedMul;
        petals.push({
          x: bx + (Math.random() - 0.5) * 26,
          y: by + (Math.random() - 0.5) * 26,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (1.2 + Math.random() * 2.2),
          life: 0,
          maxLife: 620 + Math.random() * 520,
          size: 14 + Math.random() * 18,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.18,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterFreq: 0.008 + Math.random() * 0.008,
          drag: 0.962,
          gravity: 0.075 + Math.random() * 0.045,
          variant: i % 3 === 0 ? 'rose' : i % 3 === 1 ? 'blush' : 'lavender',
          trail: [],
        });
      }

      for (let i = 0; i < sparkleCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.6 + Math.random() * 6.8) * speedMul;
        sparkles.push({
          x: bx + (Math.random() - 0.5) * 20,
          y: by + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          life: 0,
          maxLife: 480 + Math.random() * 440,
          size: 11 + Math.random() * 20,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.22,
          phase: Math.random() * Math.PI * 2,
          drag: 0.952,
          gravity: 0.032,
          isDiamond: i % 3 === 0,
        });
      }

      for (let i = 0; i < dustCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (1.6 + Math.random() * 4.2) * speedMul;
        lunarDust.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          life: 0,
          maxLife: 440 + Math.random() * 380,
          size: 12 + Math.random() * 20,
          drag: 0.945,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlAmp: 0.08 + Math.random() * 0.14,
          tint: i % 3 === 0 ? 'gold' : i % 3 === 1 ? 'rose' : 'pearl',
          trail: [],
        });
      }
    };

    const render = (now: number) => {
      const elapsed = now - startTs;
      const dtMs = Math.min(48, Math.max(4, now - lastTs));
      const dt = dtMs / 16.6667;
      lastTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Camera micro-shake on impact climax (460-720ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= IMPACT_TIME && elapsed <= IMPACT_TIME + 240) {
        const sEnv = 1 - (elapsed - IMPACT_TIME) / 240;
        const amp = 7.5 * sEnv * sEnv;
        shakeX = Math.sin(elapsed * 0.11) * amp;
        shakeY = Math.cos(elapsed * 0.14) * amp * 0.8;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // Global Twilight-Plum Sky Dim (source-over for crisp LIGHT UI contrast)
      // -------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 190);
      const dimOut = elapsed > durationMs - 380 ? clamp01((durationMs - elapsed) / 380) : 1;
      const dimAlpha = 0.50 * easeOutCubic(dimIn) * easeInOutSine(dimOut);
      if (dimAlpha > 0.005) {
        const sky = ctx.createRadialGradient(
          moonBasePt.x,
          moonBasePt.y,
          20,
          width * 0.5,
          height * 0.5,
          Math.max(width, height) * 0.86
        );
        sky.addColorStop(0, `rgba(91, 33, 182, ${dimAlpha * 0.86})`);
        sky.addColorStop(0.45, `rgba(59, 7, 100, ${dimAlpha * 0.94})`);
        sky.addColorStop(1, `rgba(24, 9, 44, ${dimAlpha})`);
        ctx.fillStyle = sky;
        ctx.fillRect(-16, -16, width + 32, height + 32);
      }

      // -------------------------------------------------------------------
      // Angle 1: Caster / Charge — Rising Full Moon & Prism Shafts (0-900ms)
      // -------------------------------------------------------------------
      if (elapsed < 920) {
        const riseP = clamp01(elapsed / 260);
        const moonFade = elapsed > 540 ? clamp01(1 - (elapsed - 540) / 380) : 1;
        const moonY = moonBasePt.y + (1 - easeOutCubic(riseP)) * 46;
        const moonSize = (156 + easeOutCubic(riseP) * 34) * (0.94 + Math.sin(elapsed * 0.008) * 0.03);

        // Luminous cratered Full Moon (source-over so details stay crisp)
        ctx.save();
        ctx.globalAlpha = 0.96 * riseP * moonFade;
        ctx.drawImage(
          fullMoonSprite,
          moonBasePt.x - moonSize * 0.5,
          moonY - moonSize * 0.5,
          moonSize,
          moonSize
        );
        ctx.restore();

        // Shimmering lunar prism shafts pouring down into charging orb
        if (elapsed < 480) {
          const shaftP = clamp01(elapsed / 180);
          const shaftFade = elapsed > 310 ? clamp01(1 - (elapsed - 310) / 170) : 1;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 0; i < 5; i++) {
            const spread = (i - 2) * 26;
            const pulse = 0.65 + 0.35 * Math.sin(elapsed * 0.022 + i * 1.4);
            const sx = moonBasePt.x + spread;
            const sy = moonY + moonSize * 0.14;
            const sg = ctx.createLinearGradient(sx, sy, muzzlePt.x, muzzlePt.y);
            sg.addColorStop(0, `rgba(255, 251, 235, ${0.26 * shaftP * shaftFade * pulse})`);
            sg.addColorStop(0.45, `rgba(244, 114, 182, ${0.22 * shaftP * shaftFade * pulse})`);
            sg.addColorStop(1, `rgba(192, 132, 252, ${0.06 * shaftP * shaftFade})`);
            ctx.fillStyle = sg;
            ctx.beginPath();
            ctx.moveTo(sx - 9, sy);
            ctx.lineTo(sx + 9, sy);
            ctx.lineTo(muzzlePt.x + spread * 0.16 + 10, muzzlePt.y);
            ctx.lineTo(muzzlePt.x + spread * 0.16 - 10, muzzlePt.y);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
      }

      // Charging orb & inward swirling stardust motes (0-340ms)
      if (elapsed < 340) {
        const chargeP = clamp01(elapsed / LAUNCH_TIME);
        const orbFade = elapsed > LAUNCH_TIME ? clamp01(1 - (elapsed - LAUNCH_TIME) / 50) : 1;
        const orbR = 26 + easeOutCubic(chargeP) * 68;

        // Subtle fairy rune circle behind charging orb
        drawFiligreeRing(
          ctx,
          muzzlePt.x,
          muzzlePt.y,
          24 + chargeP * 38,
          0.62 * chargeP * orbFade,
          2.2,
          20,
          elapsed * 0.004,
          'gold',
          true
        );

        // Saturated rose-magenta orb shell (source-over first)
        ctx.save();
        ctx.globalAlpha = 0.96 * orbFade;
        ctx.drawImage(fairyOrbSprite, muzzlePt.x - orbR, muzzlePt.y - orbR, orbR * 2, orbR * 2);
        ctx.restore();

        // Swirling inward motes
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const m of chargeMotes) {
          const distM = Math.max(4, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const mx = muzzlePt.x + Math.cos(ang) * distM;
          const my = muzzlePt.y + Math.sin(ang) * distM;
          const spr = m.gold ? goldHaloSprite : m.lavender ? lunarGlowSprite : starSparkleSprite;
          const sz = m.size * (0.65 + 0.35 * chargeP);
          ctx.globalAlpha = 0.85 * orbFade;
          ctx.drawImage(spr, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Angle 2: Trajectory / Camera Pan — Spiraling Fairy Orb & Ribbons
      // -------------------------------------------------------------------
      if (elapsed >= LAUNCH_TIME && elapsed <= IMPACT_TIME + 120) {
        const travelP = clamp01((elapsed - LAUNCH_TIME) / (IMPACT_TIME - LAUNCH_TIME));
        const easedP = easeOutQuart(travelP);
        const trailFade =
          elapsed > IMPACT_TIME ? clamp01(1 - (elapsed - IMPACT_TIME) / 120) : 1;

        const orbPos = evalQuadBezier(muzzlePt, ctrlPt, targetCenter, easedP);

        // Emit lunar dust trail particles along trajectory
        if (elapsed - lastTrailTs > 14 && elapsed <= IMPACT_TIME) {
          lastTrailTs = elapsed;
          for (let k = 0; k < 3; k++) {
            lunarDust.push({
              x: orbPos.x + (Math.random() - 0.5) * 24,
              y: orbPos.y + (Math.random() - 0.5) * 24,
              vx: (Math.random() - 0.5) * 1.8 - ux * 0.7,
              vy: (Math.random() - 0.5) * 1.8 - uy * 0.7,
              life: 0,
              maxLife: 320 + Math.random() * 260,
              size: 12 + Math.random() * 14,
              drag: 0.94,
              swirlPhase: Math.random() * Math.PI * 2,
              swirlAmp: 0.11,
              tint: k === 0 ? 'gold' : k === 1 ? 'rose' : 'pearl',
              trail: [],
            });
          }
          sparkles.push({
            x: orbPos.x + (Math.random() - 0.5) * 32,
            y: orbPos.y + (Math.random() - 0.5) * 32,
            vx: (Math.random() - 0.5) * 2.1,
            vy: (Math.random() - 0.5) * 2.1 - 0.6,
            life: 0,
            maxLife: 340 + Math.random() * 240,
            size: 14 + Math.random() * 16,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 0.25,
            phase: Math.random() * Math.PI * 2,
            drag: 0.95,
            gravity: 0.02,
            isDiamond: Math.random() > 0.5,
          });
        }

        // Spiraling pastel ribbons (source-over saturated rose/lavender first)
        ctx.save();
        drawRibbonCurve(
          ctx,
          muzzlePt,
          ctrlPt,
          targetCenter,
          easedP,
          30,
          4.2,
          elapsed * 0.018,
          10 * trailFade,
          `rgba(219, 39, 119, ${0.72 * trailFade})`
        );
        drawRibbonCurve(
          ctx,
          muzzlePt,
          ctrlPt,
          targetCenter,
          easedP,
          30,
          4.2,
          elapsed * 0.018 + Math.PI,
          9 * trailFade,
          `rgba(167, 139, 250, ${0.68 * trailFade})`
        );
        ctx.globalCompositeOperation = 'lighter';
        drawRibbonCurve(
          ctx,
          muzzlePt,
          ctrlPt,
          targetCenter,
          easedP,
          24,
          4.2,
          elapsed * 0.018 + Math.PI * 0.5,
          4.5 * trailFade,
          `rgba(255, 251, 235, ${0.88 * trailFade})`
        );
        drawRibbonCurve(
          ctx,
          muzzlePt,
          ctrlPt,
          targetCenter,
          easedP,
          18,
          4.2,
          elapsed * 0.018 + Math.PI * 1.5,
          3.8 * trailFade,
          `rgba(253, 224, 71, ${0.78 * trailFade})`
        );
        ctx.restore();

        // Flying fairy moon orb
        if (elapsed <= IMPACT_TIME + 24) {
          const flyR = 62 + travelP * 20;
          ctx.save();
          ctx.globalAlpha = 0.98 * trailFade;
          ctx.drawImage(fairyOrbSprite, orbPos.x - flyR, orbPos.y - flyR, flyR * 2, flyR * 2);
          ctx.globalCompositeOperation = 'lighter';
          ctx.drawImage(
            starSparkleSprite,
            orbPos.x - flyR * 0.85,
            orbPos.y - flyR * 0.85,
            flyR * 1.7,
            flyR * 1.7
          );
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // Angle 3: Target Impact / Climax — Flash, Filigree Rings & Cascade
      // -------------------------------------------------------------------
      if (elapsed >= IMPACT_TIME && !impactSpawned) {
        impactSpawned = true;
        spawnBurst(targetCenter.x, targetCenter.y, 46, 38, 28, 1.15);
      }

      // Delayed miniature pops on each cardRect
      for (const pop of cardPops) {
        if (!pop.triggered && elapsed >= pop.delay) {
          pop.triggered = true;
          spawnBurst(pop.x, pop.y, 5, 6, 4, 0.72);
        }
        if (elapsed >= pop.delay && elapsed <= pop.delay + 280) {
          const p = clamp01((elapsed - pop.delay) / 280);
          const sz = pop.size * (0.4 + easeOutCubic(p) * 0.9);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = (1 - p) * 0.72;
          ctx.drawImage(goldHaloSprite, pop.x - sz * 0.5, pop.y - sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // Rose-gold impact flash bloom
      if (elapsed >= IMPACT_TIME && elapsed <= IMPACT_TIME + 360) {
        const fp = clamp01((elapsed - IMPACT_TIME) / 360);
        const flashR = 110 + easeOutQuart(fp) * 195;
        ctx.save();
        // Saturated rose halo underneath first (Light UI contrast)
        ctx.globalAlpha = (1 - fp) * 0.82;
        ctx.drawImage(
          lunarGlowSprite,
          targetCenter.x - flashR,
          targetCenter.y - flashR,
          flashR * 2,
          flashR * 2
        );
        // Pearl-gold hot core on top
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = Math.pow(1 - fp, 1.4) * 0.95;
        ctx.drawImage(
          goldHaloSprite,
          targetCenter.x - flashR * 0.82,
          targetCenter.y - flashR * 0.82,
          flashR * 1.64,
          flashR * 1.64
        );
        ctx.restore();

        // Screen-wide subtle rose-gold tint pulse at peak impact
        if (fp < 0.45) {
          const sAlpha = (1 - fp / 0.45) * 0.22;
          ctx.fillStyle = `rgba(255, 241, 242, ${sAlpha})`;
          ctx.fillRect(-16, -16, width + 32, height + 32);
        }
      }

      // Concentric fairy filigree shockwave rings
      for (const sw of shockwaves) {
        if (elapsed < sw.delay || elapsed > sw.delay + sw.duration) continue;
        const p = clamp01((elapsed - sw.delay) / sw.duration);
        const rad = sw.startRadius + (sw.endRadius - sw.startRadius) * easeOutCubic(p);
        const alpha = (1 - p) * (sw.color === 'pearl' ? 0.92 : 0.84);
        drawFiligreeRing(
          ctx,
          sw.cx,
          sw.cy,
          rad,
          alpha,
          sw.lineWidth * (1 - p * 0.45),
          sw.ticks,
          sw.rotOffset + p * 0.65,
          sw.color,
          sw.filigree
        );
      }

      // -------------------------------------------------------------------
      // Physics Update & Render: Lunar Dust with Trails
      // -------------------------------------------------------------------
      for (let i = lunarDust.length - 1; i >= 0; i--) {
        const d = lunarDust[i];
        d.life += dtMs;
        if (d.life >= d.maxLife) {
          lunarDust.splice(i, 1);
          continue;
        }
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 5) d.trail.shift();

        d.vx *= Math.pow(d.drag, dt);
        d.vy *= Math.pow(d.drag, dt);
        d.vx += Math.cos(elapsed * 0.01 + d.swirlPhase) * d.swirlAmp * dt;
        d.vy += Math.sin(elapsed * 0.01 + d.swirlPhase) * d.swirlAmp * dt - 0.02 * dt;
        d.x += d.vx * dt;
        d.y += d.vy * dt;

        const lr = d.life / d.maxLife;
        const alpha = Math.sin(lr * Math.PI) * 0.86;
        if (d.trail.length >= 2) {
          ctx.strokeStyle =
            d.tint === 'gold'
              ? `rgba(253, 224, 71, ${alpha * 0.5})`
              : d.tint === 'rose'
                ? `rgba(244, 114, 182, ${alpha * 0.5})`
                : `rgba(255, 251, 245, ${alpha * 0.55})`;
          ctx.lineWidth = Math.max(1.2, d.size * 0.16 * (1 - lr));
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          for (let j = 1; j < d.trail.length; j++) {
            ctx.lineTo(d.trail[j].x, d.trail[j].y);
          }
          ctx.stroke();
        }

        const spr = d.tint === 'gold' ? goldHaloSprite : lunarGlowSprite;
        const sz = d.size * (0.7 + 0.5 * (1 - lr));
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.drawImage(spr, d.x - sz * 0.5, d.y - sz * 0.5, sz, sz);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Physics Update & Render: Cascading Sakura / Fairy Petals
      // -------------------------------------------------------------------
      for (let i = petals.length - 1; i >= 0; i--) {
        const pt = petals[i];
        pt.life += dtMs;
        if (pt.life >= pt.maxLife) {
          petals.splice(i, 1);
          continue;
        }
        pt.trail.push({ x: pt.x, y: pt.y });
        if (pt.trail.length > 4) pt.trail.shift();

        pt.vx *= Math.pow(pt.drag, dt);
        pt.vy *= Math.pow(pt.drag, dt);
        pt.vy += pt.gravity * dt;
        // Soft aerodynamic flutter sway
        pt.vx += Math.sin(elapsed * pt.flutterFreq + pt.flutterPhase) * 0.14 * dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.rotSpeed * dt;

        const lr = pt.life / pt.maxLife;
        const alpha = lr < 0.12 ? lr / 0.12 : clamp01(1 - (lr - 0.12) / 0.88);
        const tumbleX = 0.42 + 0.58 * Math.abs(Math.cos(elapsed * pt.flutterFreq * 1.3 + pt.flutterPhase));

        const spr =
          pt.variant === 'rose'
            ? petalRoseSprite
            : pt.variant === 'blush'
              ? petalBlushSprite
              : petalLavenderSprite;

        ctx.save();
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.scale(tumbleX, 1);
        ctx.globalAlpha = alpha * 0.96;
        ctx.drawImage(spr, -pt.size * 0.36, -pt.size * 0.5, pt.size * 0.72, pt.size);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Physics Update & Render: Starlight Sparkles & Diamond Confetti
      // -------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dtMs;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(sp.drag, dt);
        sp.vy *= Math.pow(sp.drag, dt);
        sp.vy += sp.gravity * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.rotSpeed * dt;

        const lr = sp.life / sp.maxLife;
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.025 + sp.phase);
        const alpha = (1 - lr) * twinkle;
        const sz = sp.size * (0.65 + 0.45 * (1 - lr));
        const spr = sp.isDiamond ? diamondSprite : starSparkleSprite;

        ctx.save();
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        ctx.globalAlpha = alpha;
        ctx.drawImage(spr, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      ctx.restore(); // undo shake

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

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
