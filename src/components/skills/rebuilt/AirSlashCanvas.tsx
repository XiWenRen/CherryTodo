import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeStream {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  slate: boolean;
  arcLen: number;
}

interface AirBlade {
  id: number;
  launchMs: number;
  arriveMs: number;
  fadeEndMs: number;
  startOffset: number; // lateral offset from caster
  arcBend: number; // bezier curve bend lateral to aim
  targetOffsetX: number;
  targetOffsetY: number;
  slashAngle: number; // final X-cross angle
  scale: number;
  hasHit: boolean;
  history: Point[];
}

interface SlashScar {
  x: number;
  y: number;
  angle: number;
  length: number;
  thickness: number;
  startMs: number;
  durationMs: number;
  isPrimary: boolean;
}

interface SonicRing {
  x: number;
  y: number;
  angle: number;
  rxStart: number;
  rxEnd: number;
  ryRatio: number;
  startMs: number;
  durationMs: number;
  lineWeight: number;
  tint: 'slate' | 'cyan' | 'ice';
}

interface WindWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  slate: boolean;
  trail: Point[];
}

interface FeatherParticle {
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
  tinted: boolean;
}

interface VaporPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  grow: number;
  alpha: number;
  rot: number;
  rotSpeed: number;
}

interface CutSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  width: number;
  slate: boolean;
  trail: Point[];
}

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeOutQuint(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u * u * u;
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function getTargetCenter(rect: RectBox): Point {
  return {
    x: rect.x + rect.width * 0.5,
    y: rect.y + rect.height * 0.5,
  };
}

function getCardAnchors(cardRects: RectBox[], fallback: Point): Point[] {
  if (!cardRects.length) return [fallback];
  return cardRects.slice(0, 6).map((r) => ({
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.5,
  }));
}

function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

// ---------------------------------------------------------------------------
// 7 Custom Offscreen Procedural Sprites (Pure Gradients & Bezier Paths)
// ---------------------------------------------------------------------------

/** 1. Aerodynamic swirling sky-slate pressure vortex ring for caster & impact */
function createWindVortexSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.42;

  // Subtle base pressure disk
  const baseGrad = ctx.createRadialGradient(cx, cy, r * 0.15, cx, cy, r * 1.1);
  baseGrad.addColorStop(0, 'rgba(224, 242, 254, 0)');
  baseGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.16)');
  baseGrad.addColorStop(0.82, 'rgba(30, 58, 95, 0.24)');
  baseGrad.addColorStop(1, 'rgba(30, 58, 95, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  // 4 tapered sweeping spiral arms
  ctx.lineCap = 'round';
  for (let i = 0; i < 4; i++) {
    const startA = (i * Math.PI) / 2;
    const steps = 26;
    for (let s = 0; s < steps - 1; s++) {
      const t0 = s / (steps - 1);
      const t1 = (s + 1) / (steps - 1);
      const a0 = startA + t0 * Math.PI * 0.88;
      const a1 = startA + t1 * Math.PI * 0.88;
      const rad0 = r * (0.28 + 0.68 * t0);
      const rad1 = r * (0.28 + 0.68 * t1);
      const taper = Math.sin(t0 * Math.PI);

      // Steel-slate contrast back edge
      ctx.strokeStyle =
        i % 2 === 0
          ? `rgba(15, 41, 66, ${0.58 * taper})`
          : `rgba(3, 105, 161, ${0.52 * taper})`;
      ctx.lineWidth = (2.5 + 11 * taper) * (size / 256);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * rad0, cy + Math.sin(a0) * rad0);
      ctx.lineTo(cx + Math.cos(a1) * rad1, cy + Math.sin(a1) * rad1);
      ctx.stroke();

      // Bright ice-cyan leading filament
      ctx.strokeStyle = `rgba(224, 242, 254, ${0.72 * taper})`;
      ctx.lineWidth = (1 + 4.2 * taper) * (size / 256);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * (rad0 + 2), cy + Math.sin(a0) * (rad0 + 2));
      ctx.lineTo(cx + Math.cos(a1) * (rad1 + 2), cy + Math.sin(a1) * (rad1 + 2));
      ctx.stroke();
    }
  }

  return c;
}

/** 2. Dense steel-slate / sky-cyan crescent wake body (source-over for Light UI) */
function createBladeWakeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Outer atmospheric drag halo
  const halo = ctx.createRadialGradient(cx + size * 0.08, cy, size * 0.05, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(14, 165, 233, 0.36)');
  halo.addColorStop(0.55, 'rgba(30, 58, 95, 0.18)');
  halo.addColorStop(1, 'rgba(30, 58, 95, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Main crescent silhouette pointing RIGHT (+X)
  const drawCrescent = (
    frontX: number,
    backX: number,
    halfH: number,
    ctrlPullFront: number,
    ctrlPullBack: number,
    stops: Array<[number, string]>
  ) => {
    const grad = ctx.createLinearGradient(cx + backX, cy, cx + frontX, cy);
    for (const [off, col] of stops) {
      grad.addColorStop(off, col);
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(cx + backX - size * 0.16, cy - halfH);
    ctx.quadraticCurveTo(
      cx + frontX + ctrlPullFront,
      cy,
      cx + backX - size * 0.16,
      cy + halfH
    );
    ctx.quadraticCurveTo(
      cx + backX + ctrlPullBack,
      cy,
      cx + backX - size * 0.16,
      cy - halfH
    );
    ctx.closePath();
    ctx.fill();
  };

  // Deep slate-navy shadow wake for razor-sharp pop on light backgrounds
  drawCrescent(size * 0.24, -size * 0.02, size * 0.46, size * 0.22, size * 0.04, [
    [0, 'rgba(15, 23, 42, 0.0)'],
    [0.24, 'rgba(15, 41, 66, 0.62)'],
    [0.58, 'rgba(3, 105, 161, 0.82)'],
    [0.88, 'rgba(56, 189, 248, 0.90)'],
    [1, 'rgba(186, 230, 253, 0.95)'],
  ]);

  // Mid compressed vacuum band (vivid sky cyan)
  drawCrescent(size * 0.26, size * 0.05, size * 0.42, size * 0.19, size * 0.07, [
    [0, 'rgba(2, 132, 199, 0.0)'],
    [0.35, 'rgba(14, 165, 233, 0.78)'],
    [0.72, 'rgba(125, 211, 252, 0.92)'],
    [1, 'rgba(240, 249, 255, 0.98)'],
  ]);

  // Trailing air-shear fin lines inside the wake
  ctx.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const oy = i * size * 0.095;
    const len = size * (0.28 - Math.abs(i) * 0.055);
    const xEnd = cx + size * 0.12 - Math.abs(i) * size * 0.07;
    const xStart = xEnd - len;
    const g = ctx.createLinearGradient(xStart, cy + oy, xEnd, cy + oy);
    g.addColorStop(0, 'rgba(15, 41, 66, 0)');
    g.addColorStop(0.65, 'rgba(14, 116, 144, 0.45)');
    g.addColorStop(1, 'rgba(224, 242, 254, 0.65)');
    ctx.strokeStyle = g;
    ctx.lineWidth = (2.8 - Math.abs(i) * 0.45) * (size / 256);
    ctx.beginPath();
    ctx.moveTo(xStart, cy + oy * 1.15);
    ctx.quadraticCurveTo((xStart + xEnd) * 0.5, cy + oy * 0.92, xEnd, cy + oy);
    ctx.stroke();
  }

  return c;
}

/** 3. Gleaming white-ice razor leading edge (layered with 'lighter') */
function createBladeEdgeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft cyan bloom right behind the razor apex
  const bloom = ctx.createRadialGradient(cx + size * 0.24, cy, 0, cx + size * 0.2, cy, size * 0.30);
  bloom.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  bloom.addColorStop(0.32, 'rgba(186, 230, 253, 0.62)');
  bloom.addColorStop(0.7, 'rgba(56, 189, 248, 0.22)');
  bloom.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = bloom;
  ctx.fillRect(0, 0, size, size);

  // Razor-thin specular crescent crest pointing RIGHT (+X)
  const g = ctx.createLinearGradient(cx - size * 0.04, cy, cx + size * 0.36, cy);
  g.addColorStop(0, 'rgba(56, 189, 248, 0)');
  g.addColorStop(0.45, 'rgba(186, 230, 253, 0.72)');
  g.addColorStop(0.82, 'rgba(240, 249, 255, 0.96)');
  g.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.17, cy - size * 0.45);
  ctx.quadraticCurveTo(cx + size * 0.46, cy, cx - size * 0.17, cy + size * 0.45);
  ctx.quadraticCurveTo(cx + size * 0.34, cy, cx - size * 0.17, cy - size * 0.45);
  ctx.closePath();
  ctx.fill();

  // Sharp glint star centered right on the nose of the crescent
  const noseX = cx + size * 0.27;
  const starG = ctx.createLinearGradient(noseX, cy - size * 0.14, noseX, cy + size * 0.14);
  starG.addColorStop(0, 'rgba(255,255,255,0)');
  starG.addColorStop(0.5, 'rgba(255,255,255,0.95)');
  starG.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = starG;
  ctx.beginPath();
  ctx.moveTo(noseX, cy - size * 0.16);
  ctx.lineTo(noseX + size * 0.025, cy);
  ctx.lineTo(noseX, cy + size * 0.16);
  ctx.lineTo(noseX - size * 0.025, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

/** 4. Tapered anime X-cross slash scar sprite */
function createSlashScarSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const cy = height * 0.5;

  // Wide atmospheric air-shear band
  const bandG = ctx.createLinearGradient(0, cy, width, cy);
  bandG.addColorStop(0, 'rgba(15, 41, 66, 0)');
  bandG.addColorStop(0.18, 'rgba(15, 41, 66, 0.55)');
  bandG.addColorStop(0.5, 'rgba(2, 132, 199, 0.72)');
  bandG.addColorStop(0.82, 'rgba(15, 41, 66, 0.55)');
  bandG.addColorStop(1, 'rgba(15, 41, 66, 0)');
  ctx.fillStyle = bandG;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(cx, cy - height * 0.44, width, cy);
  ctx.quadraticCurveTo(cx, cy + height * 0.44, 0, cy);
  ctx.closePath();
  ctx.fill();

  // Vivid cyan inner blade gash
  const midG = ctx.createLinearGradient(0, cy, width, cy);
  midG.addColorStop(0, 'rgba(56, 189, 248, 0)');
  midG.addColorStop(0.16, 'rgba(56, 189, 248, 0.85)');
  midG.addColorStop(0.5, 'rgba(186, 230, 253, 0.98)');
  midG.addColorStop(0.84, 'rgba(56, 189, 248, 0.85)');
  midG.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = midG;
  ctx.beginPath();
  ctx.moveTo(width * 0.04, cy);
  ctx.quadraticCurveTo(cx, cy - height * 0.24, width * 0.96, cy);
  ctx.quadraticCurveTo(cx, cy + height * 0.24, width * 0.04, cy);
  ctx.closePath();
  ctx.fill();

  // Razor-white incandescent core needle
  const coreG = ctx.createLinearGradient(0, cy, width, cy);
  coreG.addColorStop(0, 'rgba(255, 255, 255, 0)');
  coreG.addColorStop(0.22, 'rgba(255, 255, 255, 0.95)');
  coreG.addColorStop(0.5, 'rgba(255, 255, 255, 1)');
  coreG.addColorStop(0.78, 'rgba(255, 255, 255, 0.95)');
  coreG.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.moveTo(width * 0.08, cy);
  ctx.quadraticCurveTo(cx, cy - height * 0.09, width * 0.92, cy);
  ctx.quadraticCurveTo(cx, cy + height * 0.09, width * 0.08, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

/** 5. Crisp concentric sonic-boom shockwave ring sprite */
function createSonicRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.42;

  const grad = ctx.createRadialGradient(cx, cy, r * 0.62, cx, cy, r * 1.12);
  grad.addColorStop(0, 'rgba(186, 230, 253, 0)');
  grad.addColorStop(0.45, 'rgba(14, 165, 233, 0.36)');
  grad.addColorStop(0.66, 'rgba(240, 249, 255, 0.88)');
  grad.addColorStop(0.78, 'rgba(30, 58, 95, 0.56)');
  grad.addColorStop(0.92, 'rgba(56, 189, 248, 0.16)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 1.12, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

/** 6. Sculpted aerodynamic wing feather (slate underside + white-ice vane + shaft) */
function createFeatherSprite(width: number, height: number, tinted: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cy = height * 0.5;
  const grad = ctx.createLinearGradient(width * 0.12, 0, width * 0.92, height);
  if (tinted) {
    grad.addColorStop(0, 'rgba(224, 242, 254, 0.98)');
    grad.addColorStop(0.55, 'rgba(125, 211, 252, 0.95)');
    grad.addColorStop(1, 'rgba(30, 58, 95, 0.86)');
  } else {
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.99)');
    grad.addColorStop(0.58, 'rgba(226, 232, 240, 0.96)');
    grad.addColorStop(1, 'rgba(100, 116, 139, 0.82)');
  }

  // Feather vane silhouette with a crisp wind notch
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(width * 0.10, cy);
  ctx.bezierCurveTo(width * 0.25, cy - height * 0.42, width * 0.68, cy - height * 0.36, width * 0.94, cy - height * 0.04);
  ctx.bezierCurveTo(width * 0.72, cy + height * 0.18, width * 0.58, cy + height * 0.36, width * 0.48, cy + height * 0.34);
  // Subtle aerodynamic barb notch
  ctx.lineTo(width * 0.44, cy + height * 0.16);
  ctx.lineTo(width * 0.39, cy + height * 0.34);
  ctx.bezierCurveTo(width * 0.25, cy + height * 0.30, width * 0.15, cy + height * 0.12, width * 0.10, cy);
  ctx.closePath();
  ctx.fill();

  // Slate contour rim so feathers stay crisp on pure white UI
  ctx.strokeStyle = tinted ? 'rgba(15, 41, 66, 0.55)' : 'rgba(51, 65, 85, 0.48)';
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Central quill shaft
  ctx.strokeStyle = tinted ? 'rgba(240, 249, 255, 0.95)' : 'rgba(148, 163, 184, 0.9)';
  ctx.lineWidth = 1.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(width * 0.04, cy + height * 0.04);
  ctx.quadraticCurveTo(width * 0.48, cy - height * 0.05, width * 0.90, cy - height * 0.03);
  ctx.stroke();

  return c;
}

/** 7. Soft slate-cyan atmospheric vapor puff sprite */
function createVaporGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(240, 249, 255, 0.82)');
  grad.addColorStop(0.32, 'rgba(125, 211, 252, 0.50)');
  grad.addColorStop(0.68, 'rgba(14, 116, 144, 0.22)');
  grad.addColorStop(1, 'rgba(15, 41, 66, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const AirSlashCanvas: React.FC<SkillCanvasProps> = ({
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

    // Pre-bake offscreen procedural sprites once per mount
    const windVortexSprite = createWindVortexSprite(256);
    const bladeWakeSprite = createBladeWakeSprite(256);
    const bladeEdgeSprite = createBladeEdgeSprite(256);
    const slashScarSprite = createSlashScarSprite(320, 92);
    const sonicRingSprite = createSonicRingSprite(256);
    const featherLightSprite = createFeatherSprite(64, 32, false);
    const featherTintSprite = createFeatherSprite(64, 32, true);
    const vaporGlowSprite = createVaporGlowSprite(128);

    // Spatial vectors
    const primaryImpact = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, primaryImpact);
    const dx = primaryImpact.x - origin.x;
    const dy = primaryImpact.y - origin.y;
    const totalDist = Math.max(60, Math.hypot(dx, dy));
    const ux = dx / totalDist;
    const uy = dy / totalDist;
    const px = -uy; // perpendicular normal
    const py = ux;
    const aimAngle = Math.atan2(dy, dx);

    // Phase 1: swirling charge air streams around caster
    const chargeStreams: ChargeStream[] = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      startDist: 44 + Math.random() * 88,
      swirlSpeed: 2.8 + Math.random() * 2.4,
      pullSpeed: 0.72 + Math.random() * 0.24,
      size: 16 + Math.random() * 24,
      slate: i % 3 !== 0,
      arcLen: 0.4 + Math.random() * 0.45,
    }));

    // Phase 2: 3 staggered razor crescent vacuum blades forming a diagonal cross volley
    const blades: AirBlade[] = [
      {
        id: 0,
        launchMs: 185,
        arriveMs: 365,
        fadeEndMs: 560,
        startOffset: -18,
        arcBend: -52,
        targetOffsetX: -6,
        targetOffsetY: -6,
        slashAngle: aimAngle + 0.42, // diagonal downward slash
        scale: 1.08,
        hasHit: false,
        history: [],
      },
      {
        id: 1,
        launchMs: 255,
        arriveMs: 455,
        fadeEndMs: 650,
        startOffset: 22,
        arcBend: 58,
        targetOffsetX: 8,
        targetOffsetY: 5,
        slashAngle: aimAngle - 0.52, // intersecting X-cross slash
        scale: 1.02,
        hasHit: false,
        history: [],
      },
      {
        id: 2,
        launchMs: 330,
        arriveMs: 545,
        fadeEndMs: 740,
        startOffset: 0,
        arcBend: -18,
        targetOffsetX: 0,
        targetOffsetY: 0,
        slashAngle: aimAngle + 0.06, // finishing horizontal cleave
        scale: 1.24,
        hasHit: false,
        history: [],
      },
    ];

    // Stateful physics particle arrays
    const windWisps: WindWisp[] = [];
    const feathers: FeatherParticle[] = [];
    const vaporPuffs: VaporPuff[] = [];
    const cutSparks: CutSpark[] = [];
    const sonicRings: SonicRing[] = [];
    const slashScars: SlashScar[] = [];

    // Seed initial wing-beat feathers released at cast start
    for (let i = 0; i < 10; i++) {
      const spread = (Math.random() - 0.5) * 1.9;
      const spd = 2.4 + Math.random() * 4.4;
      feathers.push({
        x: origin.x + (Math.random() - 0.5) * 26,
        y: origin.y + (Math.random() - 0.5) * 26,
        vx: Math.cos(aimAngle + spread) * spd,
        vy: Math.sin(aimAngle + spread) * spd - 0.9,
        gravity: 0.045 + Math.random() * 0.035,
        drag: 0.952,
        life: 0,
        maxLife: 880 + Math.random() * 520,
        size: 16 + Math.random() * 14,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.11,
        swayPhase: Math.random() * Math.PI * 2,
        swayFreq: 0.008 + Math.random() * 0.005,
        swayAmp: 0.14 + Math.random() * 0.12,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: 0.011 + Math.random() * 0.008,
        tinted: i % 3 === 0,
      });
    }

    // Track timed camera shake impulses
    let shakePower = 0;
    let shakeDirX = px;
    let shakeDirY = py;
    let castRingSpawned = false;
    let climaxHitFlash = 0;
    let lastTrailEmit = 0;

    let rafId = 0;
    let startTs = 0;
    let lastTs = 0;

    const triggerBladeImpact = (blade: AirBlade, elapsed: number) => {
      const ix = primaryImpact.x + blade.targetOffsetX;
      const iy = primaryImpact.y + blade.targetOffsetY;
      const isFinisher = blade.id === 2;

      // Hit-flash & micro camera shake
      climaxHitFlash = Math.max(climaxHitFlash, isFinisher ? 0.92 : 0.62);
      shakePower = Math.max(shakePower, isFinisher ? 9.5 : 5.8);
      shakeDirX = Math.cos(blade.slashAngle);
      shakeDirY = Math.sin(blade.slashAngle);

      // Sharp X-cross anime slash scar on primary target
      slashScars.push({
        x: ix,
        y: iy,
        angle: blade.slashAngle,
        length: isFinisher ? 270 : 215,
        thickness: isFinisher ? 54 : 38,
        startMs: elapsed,
        durationMs: isFinisher ? 560 : 440,
        isPrimary: true,
      });

      // Secondary grazing scars on nearby card anchors for AoE feel
      if (anchors.length > 1) {
        const anchor = anchors[blade.id % anchors.length];
        slashScars.push({
          x: anchor.x,
          y: anchor.y,
          angle: blade.slashAngle + (blade.id % 2 === 0 ? 0.14 : -0.14),
          length: 135,
          thickness: 26,
          startMs: elapsed + 16,
          durationMs: 360,
          isPrimary: false,
        });
      }

      // Sonic-boom shockwave rings (tilted along cut plane)
      sonicRings.push({
        x: ix,
        y: iy,
        angle: blade.slashAngle,
        rxStart: 16,
        rxEnd: isFinisher ? 215 : 155,
        ryRatio: 0.36,
        startMs: elapsed,
        durationMs: isFinisher ? 440 : 350,
        lineWeight: isFinisher ? 1.15 : 0.85,
        tint: isFinisher ? 'ice' : 'cyan',
      });
      if (isFinisher) {
        sonicRings.push({
          x: ix,
          y: iy,
          angle: blade.slashAngle + Math.PI * 0.5,
          rxStart: 14,
          rxEnd: 175,
          ryRatio: 0.68,
          startMs: elapsed + 28,
          durationMs: 480,
          lineWeight: 0.9,
          tint: 'slate',
        });
      }

      // Directional high-speed cut sparks along the slash vector
      const sparkCount = isFinisher ? 22 : 14;
      for (let i = 0; i < sparkCount; i++) {
        const dirSign = i % 2 === 0 ? 1 : -1;
        const spread = (Math.random() - 0.5) * 0.42;
        const ang = blade.slashAngle + (dirSign === -1 ? Math.PI : 0) + spread;
        const spd = 6.5 + Math.random() * (isFinisher ? 11.5 : 8.2);
        cutSparks.push({
          x: ix + (Math.random() - 0.5) * 18,
          y: iy + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 0.895,
          life: 0,
          maxLife: 240 + Math.random() * 220,
          width: 1.8 + Math.random() * 2.4,
          slate: i % 3 === 0,
          trail: [{ x: ix, y: iy }],
        });
      }

      // Expanding vapor puffs around the cut seam
      const puffCount = isFinisher ? 12 : 7;
      for (let i = 0; i < puffCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 4.2;
        vaporPuffs.push({
          x: ix + Math.cos(ang) * 12,
          y: iy + Math.sin(ang) * 12,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 0.92,
          life: 0,
          maxLife: 420 + Math.random() * 340,
          size: 28 + Math.random() * 34,
          grow: 0.14 + Math.random() * 0.12,
          alpha: 0.38 + Math.random() * 0.24,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.03,
        });
      }

      // Burst of fluttering feathers scattered by the shockwave
      const featherCount = isFinisher ? 14 : 8;
      for (let i = 0; i < featherCount; i++) {
        const ang = blade.slashAngle + (Math.random() - 0.5) * 2.6;
        const spd = 2.8 + Math.random() * 6.8;
        feathers.push({
          x: ix + (Math.random() - 0.5) * 22,
          y: iy + (Math.random() - 0.5) * 22,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.4,
          gravity: 0.05 + Math.random() * 0.04,
          drag: 0.945,
          life: 0,
          maxLife: 760 + Math.random() * 520,
          size: 16 + Math.random() * 18,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.007 + Math.random() * 0.005,
          swayAmp: 0.16 + Math.random() * 0.14,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 0.01 + Math.random() * 0.009,
          tinted: i % 2 === 0,
        });
      }

      // Swirling residual wind wisps orbiting away from impact
      for (let i = 0; i < (isFinisher ? 10 : 6); i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 3.2 + Math.random() * 5.2;
        windWisps.push({
          x: ix,
          y: iy,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          drag: 0.94,
          life: 0,
          maxLife: 380 + Math.random() * 260,
          size: 2.2 + Math.random() * 2.6,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.018 + Math.random() * 0.012,
          swayAmp: 0.45 + Math.random() * 0.45,
          slate: i % 2 === 0,
          trail: [{ x: ix, y: iy }],
        });
      }
    };

    const drawFrame = (ts: number) => {
      if (!startTs) {
        startTs = ts;
        lastTs = ts;
      }
      const elapsed = ts - startTs;
      const dtMs = Math.min(40, Math.max(1, ts - lastTs));
      const dtScale = dtMs / 16.6667;
      lastTs = ts;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }

      // Global subtle cool slate-sky vignette so light UI stays readable while blades pop
      const fadeIn = clamp01(elapsed / 120);
      const fadeOut = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;
      const envAlpha = fadeIn * fadeOut;

      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      const vignette = ctx.createRadialGradient(
        primaryImpact.x,
        primaryImpact.y,
        Math.min(viewW, viewH) * 0.14,
        viewW * 0.5,
        viewH * 0.5,
        Math.max(viewW, viewH) * 0.72
      );
      vignette.addColorStop(0, `rgba(14, 116, 144, ${0.06 * envAlpha})`);
      vignette.addColorStop(0.55, `rgba(15, 41, 66, ${0.11 * envAlpha})`);
      vignette.addColorStop(1, `rgba(15, 23, 42, ${0.22 * envAlpha})`);
      ctx.fillStyle = vignette;
      ctx.fillRect(0, 0, viewW, viewH);
      ctx.restore();

      // Update & apply micro camera shake
      shakePower *= Math.pow(0.84, dtScale);
      climaxHitFlash = Math.max(0, climaxHitFlash - dtMs / 145);
      const shakeFreq = elapsed * 0.085;
      const shakeX = Math.sin(shakeFreq) * shakePower * (0.65 * shakeDirX + 0.35);
      const shakeY = Math.cos(shakeFreq * 1.13) * shakePower * (0.65 * shakeDirY + 0.35);

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // ANGLE 1: Caster Wing-Beat Pressure Vortex (0 - 340ms)
      // -------------------------------------------------------------------
      if (elapsed <= 380) {
        const chargeP = clamp01(elapsed / 220);
        const chargeFade = elapsed > 210 ? clamp01(1 - (elapsed - 210) / 170) : 1;

        if (!castRingSpawned && elapsed > 165) {
          castRingSpawned = true;
          sonicRings.push({
            x: origin.x + ux * 18,
            y: origin.y + uy * 18,
            angle: aimAngle + Math.PI * 0.5,
            rxStart: 18,
            rxEnd: 112,
            ryRatio: 0.42,
            startMs: elapsed,
            durationMs: 280,
            lineWeight: 0.78,
            tint: 'slate',
          });
        }

        // Dual counter-rotating wind vortex sprites
        const vortexOuter = 96 + chargeP * 92;
        ctx.save();
        ctx.translate(origin.x, origin.y);
        ctx.rotate(elapsed * 0.0085);
        ctx.globalAlpha = 0.72 * chargeFade;
        ctx.drawImage(
          windVortexSprite,
          -vortexOuter * 0.5,
          -vortexOuter * 0.5,
          vortexOuter,
          vortexOuter
        );
        ctx.restore();

        const vortexInner = 64 + chargeP * 54;
        ctx.save();
        ctx.translate(origin.x, origin.y);
        ctx.rotate(-elapsed * 0.012);
        ctx.globalAlpha = 0.62 * chargeFade;
        ctx.drawImage(
          windVortexSprite,
          -vortexInner * 0.5,
          -vortexInner * 0.5,
          vortexInner,
          vortexInner
        );
        ctx.restore();

        // Swirling inward pressure ribbons (slate wake + ice filament)
        ctx.save();
        ctx.lineCap = 'round';
        for (const s of chargeStreams) {
          const dist = Math.max(8, s.startDist * (1 - chargeP * s.pullSpeed));
          const a0 = s.angle + chargeP * s.swirlSpeed;
          const a1 = a0 + s.arcLen;
          ctx.strokeStyle = s.slate
            ? `rgba(15, 41, 66, ${0.52 * chargeFade})`
            : `rgba(14, 165, 233, ${0.64 * chargeFade})`;
          ctx.lineWidth = s.size * 0.16;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, dist, a0, a1);
          ctx.stroke();

          ctx.strokeStyle = `rgba(224, 242, 254, ${0.78 * chargeFade})`;
          ctx.lineWidth = s.size * 0.055;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, dist + 1.5, a0 + 0.08, a1);
          ctx.stroke();
        }
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 2: Multi-Layered Crescent Vacuum Blades (185 - 740ms)
      // -------------------------------------------------------------------
      for (const blade of blades) {
        if (elapsed < blade.launchMs) continue;

        const travelT = clamp01((elapsed - blade.launchMs) / (blade.arriveMs - blade.launchMs));
        const easedT = easeOutCubic(travelT);

        const startPt: Point = {
          x: origin.x + px * blade.startOffset,
          y: origin.y + py * blade.startOffset,
        };
        const endPt: Point = {
          x: primaryImpact.x + blade.targetOffsetX,
          y: primaryImpact.y + blade.targetOffsetY,
        };
        const ctrlPt: Point = {
          x: (startPt.x + endPt.x) * 0.5 + px * blade.arcBend,
          y: (startPt.y + endPt.y) * 0.5 + py * blade.arcBend,
        };

        const pos = evalQuadBezier(startPt, ctrlPt, endPt, easedT);
        const ahead = evalQuadBezier(startPt, ctrlPt, endPt, Math.min(1, easedT + 0.04));
        const velAngle = Math.atan2(ahead.y - pos.y, ahead.x - pos.x) || aimAngle;

        if (travelT < 1) {
          blade.history.push(pos);
          if (blade.history.length > 12) blade.history.shift();
        }

        // Trigger arrival impact once
        if (travelT >= 1 && !blade.hasHit) {
          blade.hasHit = true;
          triggerBladeImpact(blade, elapsed);
        }

        // Emit aerodynamic trail wisps while in flight
        if (travelT < 1 && elapsed - lastTrailEmit > 16) {
          lastTrailEmit = elapsed;
          for (let k = 0; k < 2; k++) {
            const side = k === 0 ? -1 : 1;
            const perpA = velAngle + Math.PI * 0.5;
            windWisps.push({
              x: pos.x + Math.cos(perpA) * side * (22 + Math.random() * 14),
              y: pos.y + Math.sin(perpA) * side * (22 + Math.random() * 14),
              vx: -Math.cos(velAngle) * (1.8 + Math.random() * 2.2),
              vy: -Math.sin(velAngle) * (1.8 + Math.random() * 2.2),
              drag: 0.93,
              life: 0,
              maxLife: 240 + Math.random() * 150,
              size: 1.8 + Math.random() * 2.2,
              swayPhase: Math.random() * Math.PI * 2,
              swayFreq: 0.025,
              swayAmp: 0.25,
              slate: k === 0,
              trail: [{ x: pos.x, y: pos.y }],
            });
          }
        }

        if (elapsed <= blade.fadeEndMs) {
          const postHitFade =
            elapsed > blade.arriveMs
              ? clamp01(1 - (elapsed - blade.arriveMs) / (blade.fadeEndMs - blade.arriveMs))
              : 1;
          const growth = 0.65 + 0.52 * easeOutQuint(travelT);
          const bladeSize = 148 * blade.scale * growth;
          const overShootDist =
            elapsed > blade.arriveMs
              ? (elapsed - blade.arriveMs) * 0.42
              : 0;
          const drawX = pos.x + Math.cos(velAngle) * overShootDist;
          const drawY = pos.y + Math.sin(velAngle) * overShootDist;

          // Tapered vapor slipstream ribbon trailing the crescent
          if (blade.history.length >= 2) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            // Outer steel-slate wake ribbon (source-over)
            for (let i = 1; i < blade.history.length; i++) {
              const p0 = blade.history[i - 1];
              const p1 = blade.history[i];
              const t = i / (blade.history.length - 1);
              ctx.strokeStyle = `rgba(15, 41, 66, ${0.38 * t * postHitFade})`;
              ctx.lineWidth = 22 * blade.scale * t;
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();

              ctx.strokeStyle = `rgba(56, 189, 248, ${0.55 * t * postHitFade})`;
              ctx.lineWidth = 11 * blade.scale * t;
              ctx.beginPath();
              ctx.moveTo(p0.x, p0.y);
              ctx.lineTo(p1.x, p1.y);
              ctx.stroke();
            }
            ctx.restore();
          }

          // Layer 1: source-over dense steel-slate/cyan wake body
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.rotate(velAngle);
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = 0.94 * postHitFade;
          ctx.drawImage(
            bladeWakeSprite,
            -bladeSize * 0.56,
            -bladeSize * 0.5,
            bladeSize * 1.12,
            bladeSize
          );

          // Layer 2: 'lighter' gleaming white-ice razor leading edge
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = 0.96 * postHitFade;
          ctx.drawImage(
            bladeEdgeSprite,
            -bladeSize * 0.52,
            -bladeSize * 0.5,
            bladeSize * 1.12,
            bladeSize
          );
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // ANGLE 3: Sonic-Boom Shockwave Rings
      // -------------------------------------------------------------------
      for (const ring of sonicRings) {
        const t = (elapsed - ring.startMs) / ring.durationMs;
        if (t < 0 || t > 1) continue;
        const p = easeOutQuint(t);
        const alpha = (1 - t) * (1 - t * 0.25);
        const rx = ring.rxStart + (ring.rxEnd - ring.rxStart) * p;
        const ry = rx * ring.ryRatio;

        ctx.save();
        ctx.translate(ring.x, ring.y);
        ctx.rotate(ring.angle);

        // Source-over crisp slate/cyan pressure ring
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.72 * alpha;
        ctx.drawImage(sonicRingSprite, -rx, -ry, rx * 2, ry * 2);

        // Crisp hard Mach outline for anime readability on light UI
        ctx.strokeStyle =
          ring.tint === 'slate'
            ? `rgba(15, 41, 66, ${0.55 * alpha})`
            : `rgba(2, 132, 199, ${0.65 * alpha})`;
        ctx.lineWidth = (3.8 * (1 - t) + 0.9) * ring.lineWeight;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.88, ry * 0.88, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Ice-white specular crescent
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(240, 249, 255, ${0.88 * alpha})`;
        ctx.lineWidth = (1.8 * (1 - t) + 0.6) * ring.lineWeight;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx * 0.88, ry * 0.88, 0, -Math.PI * 0.35, Math.PI * 0.35);
        ctx.stroke();

        ctx.restore();
      }

      // -------------------------------------------------------------------
      // ANGLE 3: Sharp X-Cross Anime Slash Scars
      // -------------------------------------------------------------------
      for (const scar of slashScars) {
        const t = (elapsed - scar.startMs) / scar.durationMs;
        if (t < 0 || t > 1) continue;
        const stretch = t < 0.16 ? easeOutCubic(t / 0.16) : 1 + (t - 0.16) * 0.24;
        const pinch = t < 0.14 ? 1 : clamp01(1 - (t - 0.14) / 0.86);
        const alpha = t < 0.12 ? 1 : clamp01(1 - (t - 0.12) / 0.88);
        const w = scar.length * stretch;
        const h = scar.thickness * (0.28 + 0.72 * pinch);

        ctx.save();
        ctx.translate(scar.x, scar.y);
        ctx.rotate(scar.angle);

        // Source-over contrast scar
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = (scar.isPrimary ? 0.95 : 0.72) * alpha;
        ctx.drawImage(slashScarSprite, -w * 0.5, -h * 0.5, w, h);

        // 'lighter' blinding razor-white highlight pulse at birth
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (scar.isPrimary ? 0.88 : 0.58) * Math.pow(alpha, 1.35);
        ctx.drawImage(slashScarSprite, -w * 0.54, -h * 0.32, w * 1.08, h * 0.64);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Update & Draw Vapor Puffs (Atmospheric mist)
      // -------------------------------------------------------------------
      for (let i = vaporPuffs.length - 1; i >= 0; i--) {
        const p = vaporPuffs[i];
        p.life += dtMs;
        if (p.life >= p.maxLife) {
          vaporPuffs.splice(i, 1);
          continue;
        }
        p.x += p.vx * dtScale;
        p.y += p.vy * dtScale;
        const damp = Math.pow(p.drag, dtScale);
        p.vx *= damp;
        p.vy *= damp;
        p.size += p.grow * dtMs * 0.08;
        p.rot += p.rotSpeed * dtScale;
        const t = p.life / p.maxLife;
        const alpha = p.alpha * (1 - t) * (t < 0.2 ? t / 0.2 : 1);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.drawImage(vaporGlowSprite, -p.size * 0.5, -p.size * 0.5, p.size, p.size);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Update & Draw Wind Wisps (with live trail arrays)
      // -------------------------------------------------------------------
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = windWisps.length - 1; i >= 0; i--) {
        const w = windWisps[i];
        w.life += dtMs;
        if (w.life >= w.maxLife) {
          windWisps.splice(i, 1);
          continue;
        }
        const sway = Math.sin(w.life * w.swayFreq + w.swayPhase) * w.swayAmp;
        w.vx += -uy * sway * 0.22 * dtScale;
        w.vy += ux * sway * 0.22 * dtScale;
        w.x += w.vx * dtScale;
        w.y += w.vy * dtScale;
        const damp = Math.pow(w.drag, dtScale);
        w.vx *= damp;
        w.vy *= damp;
        w.trail.push({ x: w.x, y: w.y });
        if (w.trail.length > 9) w.trail.shift();

        const alpha = clamp01(1 - w.life / w.maxLife);
        if (w.trail.length >= 2) {
          for (let j = 1; j < w.trail.length; j++) {
            const p0 = w.trail[j - 1];
            const p1 = w.trail[j];
            const segT = j / (w.trail.length - 1);
            ctx.strokeStyle = w.slate
              ? `rgba(15, 41, 66, ${0.46 * alpha * segT})`
              : `rgba(14, 165, 233, ${0.62 * alpha * segT})`;
            ctx.lineWidth = w.size * segT;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }
      }
      ctx.restore();

      // -------------------------------------------------------------------
      // Update & Draw Directional Cut Sparks
      // -------------------------------------------------------------------
      ctx.save();
      ctx.lineCap = 'round';
      for (let i = cutSparks.length - 1; i >= 0; i--) {
        const sp = cutSparks[i];
        sp.life += dtMs;
        if (sp.life >= sp.maxLife) {
          cutSparks.splice(i, 1);
          continue;
        }
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        const damp = Math.pow(sp.drag, dtScale);
        sp.vx *= damp;
        sp.vy *= damp;
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        const alpha = Math.pow(clamp01(1 - sp.life / sp.maxLife), 1.15);
        if (sp.trail.length >= 2) {
          ctx.globalCompositeOperation = sp.slate ? 'source-over' : 'lighter';
          ctx.strokeStyle = sp.slate
            ? `rgba(15, 41, 66, ${0.72 * alpha})`
            : `rgba(224, 242, 254, ${0.95 * alpha})`;
          ctx.lineWidth = sp.width * (0.4 + 0.6 * alpha);
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let j = 1; j < sp.trail.length; j++) {
            ctx.lineTo(sp.trail[j].x, sp.trail[j].y);
          }
          ctx.stroke();
        }
      }
      ctx.restore();

      // -------------------------------------------------------------------
      // Update & Draw Fluttering Feathers (gravity + air sway + foreshortening)
      // -------------------------------------------------------------------
      for (let i = feathers.length - 1; i >= 0; i--) {
        const f = feathers[i];
        f.life += dtMs;
        if (f.life >= f.maxLife) {
          feathers.splice(i, 1);
          continue;
        }
        const swayForce = Math.sin(f.life * f.swayFreq + f.swayPhase) * f.swayAmp;
        f.vx += swayForce * dtScale;
        f.vy += f.gravity * dtScale;
        const damp = Math.pow(f.drag, dtScale);
        f.vx *= damp;
        f.vy *= damp;
        f.x += f.vx * dtScale;
        f.y += f.vy * dtScale;
        f.rot += (f.rotSpeed + swayForce * 0.18) * dtScale;

        const lifeT = f.life / f.maxLife;
        const alpha = lifeT > 0.72 ? clamp01(1 - (lifeT - 0.72) / 0.28) : 1;
        const flipScaleY = 0.28 + 0.72 * Math.abs(Math.cos(f.life * f.flipSpeed + f.flipPhase));
        const sprite = f.tinted ? featherTintSprite : featherLightSprite;

        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot);
        ctx.scale(1, flipScaleY);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.94 * alpha;
        ctx.drawImage(sprite, -f.size * 0.5, -f.size * 0.25, f.size, f.size * 0.5);
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Localized Climax Hit-Flash (cool ice-cyan burst on target)
      // -------------------------------------------------------------------
      if (climaxHitFlash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const flashR = 145 + (1 - climaxHitFlash) * 90;
        const fGrad = ctx.createRadialGradient(
          primaryImpact.x,
          primaryImpact.y,
          0,
          primaryImpact.x,
          primaryImpact.y,
          flashR
        );
        fGrad.addColorStop(0, `rgba(255, 255, 255, ${0.78 * climaxHitFlash})`);
        fGrad.addColorStop(0.35, `rgba(186, 230, 253, ${0.46 * climaxHitFlash})`);
        fGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
        ctx.fillStyle = fGrad;
        ctx.beginPath();
        ctx.arc(primaryImpact.x, primaryImpact.y, flashR, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      ctx.restore(); // end camera shake transform

      // Very brief tasteful full-screen sky sheen on peak finisher impact
      if (climaxHitFlash > 0.55) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const washAlpha = (climaxHitFlash - 0.55) * 0.28 * easeInOutQuad(1);
        ctx.fillStyle = `rgba(224, 242, 254, ${washAlpha})`;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      rafId = requestAnimationFrame(drawFrame);
    };

    rafId = requestAnimationFrame(drawFrame);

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
