import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeBead {
  baseAngle: number;
  startDist: number;
  spinSpeed: number;
  pullSpeed: number;
  size: number;
  phase: number;
}

interface StreamDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  life: number;
  maxLife: number;
  trail: Point[];
  isHighlight: boolean;
}

interface SplashPlume {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  grow: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  alpha: number;
  isFoamCrest: boolean;
}

interface BounceDroplet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  bounceY: number;
  bouncesLeft: number;
  size: number;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  wobbleAmp: number;
  wobbleFreq: number;
  wobblePhase: number;
  size: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface WaterGlint {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  life: number;
  maxLife: number;
}

interface MistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  grow: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface RippleRing {
  x: number;
  y: number;
  rx: number;
  maxRx: number;
  aspect: number;
  life: number;
  maxLife: number;
  lineWidth: number;
  isCrest: boolean;
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeOutQuad(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u;
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function rand(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 baked textures, zero runtime blur filters)
// ---------------------------------------------------------------------------
function createHydroGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.24, 'rgba(186, 230, 253, 0.88)');
  grad.addColorStop(0.54, 'rgba(56, 189, 248, 0.48)');
  grad.addColorStop(0.82, 'rgba(2, 132, 199, 0.14)');
  grad.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createDropletSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rx = size * 0.27;

  // Deep azure halo for crisp visibility on light UI backgrounds
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, size * 0.47));
  halo.addColorStop(0, 'rgba(14, 165, 233, 0.42)');
  halo.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Velocity-aligned teardrop pointing toward +X
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.48, cy);
  ctx.quadraticCurveTo(cx - rx * 0.35, cy - rx * 1.02, cx + rx * 0.42, cy - rx * 0.86);
  ctx.arc(cx + rx * 0.38, cy, rx * 0.86, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.35, cy + rx * 1.02, cx - rx * 1.48, cy);
  ctx.closePath();

  const body = ctx.createRadialGradient(
    cx + rx * 0.24,
    cy - rx * 0.26,
    1,
    cx,
    cy,
    Math.max(1, rx * 1.45)
  );
  body.addColorStop(0, '#BAE6FD');
  body.addColorStop(0.32, '#38BDF8');
  body.addColorStop(0.7, '#0284C7');
  body.addColorStop(1, '#075985');
  ctx.fillStyle = body;
  ctx.fill();

  // Subtle dark cerulean contour edge
  ctx.strokeStyle = 'rgba(7, 89, 133, 0.55)';
  ctx.lineWidth = Math.max(0.8, size * 0.025);
  ctx.stroke();

  // Glossy white specular crescent
  ctx.beginPath();
  ctx.ellipse(
    cx + rx * 0.42,
    cy - rx * 0.34,
    rx * 0.44,
    rx * 0.17,
    -Math.PI * 0.2,
    0,
    Math.PI * 2
  );
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Secondary lower rim reflection dot
  ctx.beginPath();
  ctx.arc(cx + rx * 0.84, cy + rx * 0.14, Math.max(0.8, size * 0.04), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.92)';
  ctx.fill();

  return c;
}

function createMicroBeadSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  const body = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.28, 0.5, cx, cy, r);
  body.addColorStop(0, '#FFFFFF');
  body.addColorStop(0.45, '#7DD3FC');
  body.addColorStop(0.85, '#0284C7');
  body.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createDeepSplashBaseSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const lobes = [
    { dx: 0, dy: 0, r: size * 0.38 },
    { dx: -size * 0.15, dy: -size * 0.06, r: size * 0.26 },
    { dx: size * 0.16, dy: -size * 0.08, r: size * 0.24 },
    { dx: -size * 0.09, dy: size * 0.14, r: size * 0.22 },
    { dx: size * 0.1, dy: size * 0.13, r: size * 0.25 },
  ];

  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r);
    const grad = ctx.createRadialGradient(cx + lobe.dx, cy + lobe.dy, 0, cx + lobe.dx, cy + lobe.dy, r);
    grad.addColorStop(0, 'rgba(56, 189, 248, 0.88)');
    grad.addColorStop(0.55, 'rgba(2, 132, 199, 0.72)');
    grad.addColorStop(1, 'rgba(7, 89, 133, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createFoamCrestSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const lobes = [
    { dx: 0, dy: 0, r: size * 0.36 },
    { dx: -size * 0.14, dy: -size * 0.07, r: size * 0.25 },
    { dx: size * 0.14, dy: -size * 0.04, r: size * 0.24 },
    { dx: -size * 0.06, dy: size * 0.12, r: size * 0.2 },
    { dx: size * 0.09, dy: size * 0.1, r: size * 0.22 },
  ];

  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r);
    const grad = ctx.createRadialGradient(cx + lobe.dx, cy + lobe.dy, 0, cx + lobe.dx, cy + lobe.dy, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.94)');
    grad.addColorStop(0.5, 'rgba(224, 242, 254, 0.65)');
    grad.addColorStop(1, 'rgba(125, 211, 252, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx + lobe.dx, cy + lobe.dy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return c;
}

function createBubbleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.4;

  const fill = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.1, cx, cy, r);
  fill.addColorStop(0, 'rgba(255, 255, 255, 0.52)');
  fill.addColorStop(0.68, 'rgba(125, 211, 252, 0.18)');
  fill.addColorStop(0.92, 'rgba(2, 132, 199, 0.52)');
  fill.addColorStop(1, 'rgba(3, 105, 161, 0.08)');
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Crisp cyan outer rim
  ctx.strokeStyle = 'rgba(2, 132, 199, 0.68)';
  ctx.lineWidth = Math.max(1, size * 0.036);
  ctx.stroke();

  // Double glossy window highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.34, r * 0.24, r * 0.13, -Math.PI * 0.25, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(cx + r * 0.36, cy + r * 0.32, r * 0.09, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.fill();

  return c;
}

function createWaterGlintSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = Math.max(1, cx);

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  halo.addColorStop(0.32, 'rgba(125, 211, 252, 0.62)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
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

function createSeaMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, r * 0.08, r, r, r);
  grad.addColorStop(0, 'rgba(240, 249, 255, 0.56)');
  grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.28)');
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

// ---------------------------------------------------------------------------
// Stream Geometry Helpers
// ---------------------------------------------------------------------------
function drawPressurizedStreamLayer(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  startRatio: number,
  endRatio: number,
  baseWidth: number,
  tipFlare: number,
  waveAmp: number,
  waveFreq: number,
  timePhase: number,
  fillStyle: string | CanvasGradient,
  segments = 24
): void {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;

  const upper: Point[] = [];
  const lower: Point[] = [];

  for (let i = 0; i <= segments; i++) {
    const localT = i / segments;
    const t = startRatio + (endRatio - startRatio) * localT;
    const cx = start.x + dx * t;
    const cy = start.y + dy * t;

    const ripple =
      Math.sin(t * waveFreq * Math.PI - timePhase) * waveAmp +
      Math.sin(t * (waveFreq * 2.15) * Math.PI - timePhase * 1.45) * (waveAmp * 0.42);
    const sway = Math.sin(t * 2.6 * Math.PI - timePhase * 0.72) * (waveAmp * 0.45) * Math.sin(t * Math.PI);

    const taper = 0.66 + 0.34 * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5) + tipFlare * t * t;
    const halfW = Math.max(1.2, (baseWidth * taper + ripple * 0.55) * 0.5);

    upper.push({
      x: cx + px * (sway + halfW),
      y: cy + py * (sway + halfW),
    });
    lower.push({
      x: cx + px * (sway - halfW),
      y: cy + py * (sway - halfW),
    });
  }

  ctx.beginPath();
  ctx.moveTo(upper[0].x, upper[0].y);
  for (let i = 1; i < upper.length; i++) {
    ctx.lineTo(upper[i].x, upper[i].y);
  }
  for (let i = lower.length - 1; i >= 0; i--) {
    ctx.lineTo(lower[i].x, lower[i].y);
  }
  ctx.closePath();
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function drawCurvedJetRibbon(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  arcLift: number,
  progress: number,
  width: number,
  waveAmp: number,
  elapsed: number,
  strokeStyle: string,
  segments = 16
): void {
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const len = Math.hypot(dx, dy) || 1;
  const px = -dy / len;
  const py = dx / len;
  const ctrlX = (start.x + end.x) * 0.5 + px * arcLift;
  const ctrlY = (start.y + end.y) * 0.5 + py * arcLift;

  ctx.beginPath();
  const maxStep = Math.max(2, Math.floor(segments * clamp01(progress)));
  for (let i = 0; i <= maxStep; i++) {
    const t = i / segments;
    const inv = 1 - t;
    const bx = inv * inv * start.x + 2 * inv * t * ctrlX + t * t * end.x;
    const by = inv * inv * start.y + 2 * inv * t * ctrlY + t * t * end.y;
    const env = Math.sin(t * Math.PI);
    const wave = Math.sin(t * 14 - elapsed * 0.042) * waveAmp * env;
    const x = bx + px * wave;
    const y = by + py * wave;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Water Gun Canvas Component (water_low)
// ---------------------------------------------------------------------------
export const WaterGunCanvas: React.FC<SkillCanvasProps> = ({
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
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(w * dpr));
    canvas.height = Math.max(1, Math.floor(h * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 8 offscreen procedural sprites (zero runtime blur filters)
    const hydroGlowSprite = createHydroGlowSprite(96);
    const dropletSprite = createDropletSprite(48);
    const microBeadSprite = createMicroBeadSprite(24);
    const deepSplashSprite = createDeepSplashBaseSprite(72);
    const foamCrestSprite = createFoamCrestSprite(68);
    const bubbleSprite = createBubbleSprite(38);
    const waterGlintSprite = createWaterGlintSprite(44);
    const seaMistSprite = createSeaMistSprite(88);

    // Build per-card impact anchors
    const targetBoxes: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const anchors: { pt: Point; box: RectBox }[] = targetBoxes.map((box) => ({
      pt: {
        x: box.x + box.width * 0.5,
        y: box.y + box.height * 0.52,
      },
      box,
    }));

    // Order anchors from closest to origin so primary stream leads cleanly
    anchors.sort((a, b) => {
      const da = Math.hypot(a.pt.x - origin.x, a.pt.y - origin.y);
      const db = Math.hypot(b.pt.x - origin.x, b.pt.y - origin.y);
      return da - db;
    });

    const primaryAnchor = anchors[0]?.pt ?? {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    const mainDX = primaryAnchor.x - origin.x;
    const mainDY = primaryAnchor.y - origin.y;
    const mainLen = Math.hypot(mainDX, mainDY) || 1;
    const mainUX = mainDX / mainLen;
    const mainUY = mainDY / mainLen;
    const mainPX = -mainUY;
    const mainPY = mainUX;
    const mainAngle = Math.atan2(mainDY, mainDX);

    const muzzlePt: Point = {
      x: origin.x + mainUX * 10,
      y: origin.y + mainUY * 10,
    };

    // Charge-phase converging beads (Angle 1)
    const chargeBeads: ChargeBead[] = Array.from({ length: 14 }, (_, i) => ({
      baseAngle: (i / 14) * Math.PI * 2 + rand(-0.2, 0.2),
      startDist: rand(34, 62),
      spinSpeed: rand(0.008, 0.014) * (i % 2 === 0 ? 1 : -1),
      pullSpeed: rand(0.82, 1.18),
      size: rand(8, 15),
      phase: rand(0, Math.PI * 2),
    }));

    // Stateful particle pools
    const streamDroplets: StreamDroplet[] = [];
    const splashPlumes: SplashPlume[] = [];
    const bounceDroplets: BounceDroplet[] = [];
    const bubbles: BubbleParticle[] = [];
    const glints: WaterGlint[] = [];
    const mists: MistPuff[] = [];
    const ripples: RippleRing[] = [];

    // Event flags
    let preSpraySpawned = false;
    let streamBurstSpawned = false;
    let midStreamEmitAccum = 0;
    let impactClimaxSpawned = false;
    let secondaryRippleSpawned = false;

    const spawnStreamDroplet = (tAlongJet: number, speedScale = 1, peelForce = 1) => {
      const spawnX = muzzlePt.x + mainDX * tAlongJet + mainPX * rand(-12, 12);
      const spawnY = muzzlePt.y + mainDY * tAlongJet + mainPY * rand(-12, 12);
      const forwardSpeed = rand(11, 18.5) * speedScale;
      const sideSpeed = rand(-3.6, 3.6) * peelForce;
      streamDroplets.push({
        x: spawnX,
        y: spawnY,
        vx: mainUX * forwardSpeed + mainPX * sideSpeed,
        vy: mainUY * forwardSpeed + mainPY * sideSpeed,
        drag: rand(0.968, 0.986),
        gravity: rand(0.11, 0.24),
        size: rand(14, 27),
        life: 0,
        maxLife: rand(260, 460),
        trail: [],
        isHighlight: Math.random() > 0.58,
      });
    };

    const spawnCardImpact = (anchor: Point, box: RectBox, intensity = 1) => {
      const floorY = box.y + box.height * 0.92;

      // Concentric elliptical water ripples (deep cerulean base + white foam crest)
      ripples.push({
        x: anchor.x,
        y: anchor.y + box.height * 0.06,
        rx: 12,
        maxRx: Math.max(54, Math.min(box.width * 0.62, 118)) * intensity,
        aspect: 0.42,
        life: 0,
        maxLife: rand(440, 620),
        lineWidth: 4.4,
        isCrest: false,
      });
      ripples.push({
        x: anchor.x,
        y: anchor.y + box.height * 0.06,
        rx: 7,
        maxRx: Math.max(42, Math.min(box.width * 0.48, 92)) * intensity,
        aspect: 0.42,
        life: 0,
        maxLife: rand(360, 520),
        lineWidth: 2.2,
        isCrest: true,
      });

      // Foamy deep-blue base splash plumes
      const basePlumeCount = Math.round(6 * intensity);
      for (let i = 0; i < basePlumeCount; i++) {
        const ang = -Math.PI * 0.5 + rand(-Math.PI * 0.72, Math.PI * 0.72);
        const spd = rand(1.9, 5.2) * intensity;
        splashPlumes.push({
          x: anchor.x + rand(-14, 14),
          y: anchor.y + rand(-8, 10),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - rand(0.6, 1.8),
          drag: 0.925,
          gravity: 0.08,
          size: rand(30, 54) * intensity,
          grow: rand(0.45, 0.92),
          rot: rand(0, Math.PI * 2),
          rotSpeed: rand(-0.025, 0.025),
          life: 0,
          maxLife: rand(360, 580),
          alpha: rand(0.72, 0.92),
          isFoamCrest: false,
        });
      }

      // Crisp white foam crest plumes layered on top
      const crestCount = Math.round(5 * intensity);
      for (let i = 0; i < crestCount; i++) {
        const ang = -Math.PI * 0.5 + rand(-Math.PI * 0.65, Math.PI * 0.65);
        const spd = rand(2.2, 5.8) * intensity;
        splashPlumes.push({
          x: anchor.x + rand(-12, 12),
          y: anchor.y + rand(-10, 6),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - rand(0.9, 2.2),
          drag: 0.92,
          gravity: 0.075,
          size: rand(24, 44) * intensity,
          grow: rand(0.38, 0.78),
          rot: rand(0, Math.PI * 2),
          rotSpeed: rand(-0.03, 0.03),
          life: 0,
          maxLife: rand(300, 500),
          alpha: rand(0.78, 0.96),
          isFoamCrest: true,
        });
      }

      // Bouncing gravity droplets
      const dropletCount = Math.round(11 * intensity);
      for (let i = 0; i < dropletCount; i++) {
        const spread = -Math.PI * 0.5 + rand(-1.35, 1.35);
        const spd = rand(3.2, 9.2) * intensity;
        bounceDroplets.push({
          x: anchor.x + rand(-10, 10),
          y: anchor.y + rand(-8, 8),
          vx: Math.cos(spread) * spd,
          vy: Math.sin(spread) * spd - rand(1.0, 2.8),
          drag: 0.985,
          gravity: rand(0.32, 0.48),
          bounceY: floorY + rand(-6, 8),
          bouncesLeft: Math.random() > 0.35 ? 1 : 0,
          size: rand(12, 24),
          life: 0,
          maxLife: rand(520, 860),
          trail: [],
        });
      }

      // Rising buoyant bubbles
      const bubbleCount = Math.round(4 * intensity);
      for (let i = 0; i < bubbleCount; i++) {
        bubbles.push({
          x: anchor.x + rand(-24, 24),
          y: anchor.y + rand(-10, 14),
          vx: rand(-1.2, 1.2),
          vy: rand(-1.6, -0.7),
          drag: 0.98,
          buoyancy: rand(0.035, 0.065),
          wobbleAmp: rand(0.6, 1.5),
          wobbleFreq: rand(0.008, 0.015),
          wobblePhase: rand(0, Math.PI * 2),
          size: rand(12, 22),
          life: 0,
          maxLife: rand(520, 880),
          alpha: rand(0.75, 0.95),
        });
      }

      // Sparkling sunlit water glints
      const glintCount = Math.round(6 * intensity);
      for (let i = 0; i < glintCount; i++) {
        const ang = rand(0, Math.PI * 2);
        const spd = rand(1.1, 4.2) * intensity;
        glints.push({
          x: anchor.x + rand(-22, 22),
          y: anchor.y + rand(-18, 18),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - rand(0.3, 1.1),
          drag: 0.955,
          size: rand(16, 30),
          rot: rand(0, Math.PI),
          rotSpeed: rand(-0.005, 0.005),
          phase: rand(0, Math.PI * 2),
          life: 0,
          maxLife: rand(340, 680),
        });
      }

      // Fine sea mist puffs
      const mistCount = Math.round(3 * intensity);
      for (let i = 0; i < mistCount; i++) {
        mists.push({
          x: anchor.x + rand(-18, 18),
          y: anchor.y + rand(-8, 8),
          vx: rand(-0.8, 0.8),
          vy: rand(-1.2, -0.45),
          size: rand(46, 76) * intensity,
          grow: rand(0.55, 1.05),
          life: 0,
          maxLife: rand(480, 780),
          alpha: rand(0.45, 0.68),
        });
      }
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = now - startTime;
      const dt = Math.min(34, Math.max(8, now - prevTime));
      prevTime = now;
      const step = dt / 16;

      ctx.clearRect(0, 0, w, h);

      // ---------------------------------------------------------------------
      // Angle 1: Caster Charge / Compact Muzzle Swell (0 - 250ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 250) {
        const p = clamp01(elapsed / 250);
        const swell = easeOutCubic(Math.min(1, p * 1.45));
        const fade = p < 0.8 ? 1 : 1 - (p - 0.8) / 0.2;

        // Pre-spray micro beads spitting forward right before launch
        if (elapsed >= 135 && !preSpraySpawned) {
          preSpraySpawned = true;
          for (let i = 0; i < 8; i++) {
            const spread = rand(-0.42, 0.42);
            const spd = rand(4.5, 9.2);
            const ang = mainAngle + spread;
            streamDroplets.push({
              x: muzzlePt.x,
              y: muzzlePt.y,
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd,
              drag: 0.96,
              gravity: 0.14,
              size: rand(9, 15),
              life: 0,
              maxLife: rand(180, 290),
              trail: [],
              isHighlight: true,
            });
          }
        }

        // Deep cerulean muzzle core (source-over for light UI legibility)
        ctx.save();
        const coreR = 11 + 14 * swell;
        const coreGrad = ctx.createRadialGradient(muzzlePt.x, muzzlePt.y, 1, muzzlePt.x, muzzlePt.y, coreR);
        coreGrad.addColorStop(0, `rgba(224, 242, 254, ${0.95 * fade})`);
        coreGrad.addColorStop(0.42, `rgba(14, 165, 233, ${0.86 * fade})`);
        coreGrad.addColorStop(0.82, `rgba(3, 105, 161, ${0.42 * fade})`);
        coreGrad.addColorStop(1, 'rgba(3, 105, 161, 0)');
        ctx.fillStyle = coreGrad;
        ctx.beginPath();
        ctx.arc(muzzlePt.x, muzzlePt.y, coreR, 0, Math.PI * 2);
        ctx.fill();

        // Compact elliptical pressure collar ring at muzzle
        const collarRx = 9 + 18 * swell;
        const collarRy = collarRx * 0.42;
        ctx.save();
        ctx.translate(muzzlePt.x + mainUX * 4, muzzlePt.y + mainUY * 4);
        ctx.rotate(mainAngle + Math.PI / 2);
        ctx.strokeStyle = `rgba(2, 132, 199, ${0.82 * fade})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, collarRx, collarRy, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 255, ${0.92 * fade})`;
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, collarRx * 0.9, collarRy * 0.9, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Converging inward water beads
        for (const cb of chargeBeads) {
          const pullP = clamp01(p * cb.pullSpeed);
          const dist = cb.startDist * (1 - easeInOutQuad(pullP));
          const ang = cb.baseAngle + elapsed * cb.spinSpeed;
          const bx = muzzlePt.x + Math.cos(ang) * dist;
          const by = muzzlePt.y + Math.sin(ang) * dist;
          const bAlpha = Math.sin(pullP * Math.PI) * fade;
          const sz = cb.size * (0.7 + 0.35 * (1 - pullP));
          ctx.globalAlpha = bAlpha;
          ctx.drawImage(microBeadSprite, bx - sz * 0.5, by - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2: Pressurized Water Gun Stream & Whipping Droplets (180 - 760ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 180 && elapsed <= 760) {
        const streamElapsed = elapsed - 180;
        const streamDur = 580;
        const extendP = easeOutCubic(Math.min(1, streamElapsed / 170));
        const tailRetractP = streamElapsed > 370 ? easeInOutQuad((streamElapsed - 370) / (streamDur - 370)) : 0;
        const streamAlpha = streamElapsed < 440 ? 1 : 1 - clamp01((streamElapsed - 440) / 140);

        if (!streamBurstSpawned) {
          streamBurstSpawned = true;
          // Initial burst of 18 glossy velocity-oriented teardrop droplets
          for (let i = 0; i < 18; i++) {
            spawnStreamDroplet(rand(0.02, 0.28), rand(0.95, 1.25), rand(0.8, 1.5));
          }
        }

        // Continuously shed whipping teardrop droplets while jet is active (total ~32-40)
        if (tailRetractP < 0.72) {
          midStreamEmitAccum += dt;
          while (midStreamEmitAccum >= 24) {
            midStreamEmitAccum -= 24;
            spawnStreamDroplet(rand(0.04, Math.max(0.14, extendP * 0.88)), rand(0.85, 1.22), rand(0.75, 1.65));
          }
        }

        if (extendP > tailRetractP + 0.02) {
          const timePhase = elapsed * 0.038;

          // LAYER 1 (source-over): Deep cerulean/cobalt jet silhouette for crisp contrast on light UI
          ctx.save();
          ctx.globalAlpha = streamAlpha;
          drawPressurizedStreamLayer(
            ctx,
            muzzlePt,
            primaryAnchor,
            tailRetractP,
            extendP,
            26,
            0.34,
            4.6,
            5.4,
            timePhase,
            'rgba(3, 105, 161, 0.88)',
            26
          );

          // LAYER 2 (source-over): Vibrant cerulean main stream body
          drawPressurizedStreamLayer(
            ctx,
            muzzlePt,
            primaryAnchor,
            tailRetractP,
            extendP,
            19,
            0.26,
            3.8,
            6.2,
            timePhase + 0.7,
            'rgba(2, 132, 199, 0.94)',
            24
          );

          // LAYER 3 (source-over): Bright sky-azure pressurized core
          drawPressurizedStreamLayer(
            ctx,
            muzzlePt,
            primaryAnchor,
            tailRetractP,
            extendP,
            10.5,
            0.16,
            2.4,
            7.4,
            timePhase + 1.4,
            'rgba(125, 211, 252, 0.96)',
            22
          );

          // Secondary split splash jets onto every additional card anchor
          if (elapsed >= 340 && anchors.length > 1) {
            const splitP = easeOutQuad(Math.min(1, (elapsed - 340) / 115));
            const splitFade = tailRetractP > 0 ? 1 - tailRetractP : 1;
            ctx.globalAlpha = streamAlpha * splitFade;
            for (let i = 1; i < anchors.length; i++) {
              const dst = anchors[i].pt;
              const lift = (i % 2 === 0 ? 1 : -1) * Math.min(46, Math.hypot(dst.x - primaryAnchor.x, dst.y - primaryAnchor.y) * 0.2);
              drawCurvedJetRibbon(ctx, primaryAnchor, dst, lift, splitP, 11, 3.2, elapsed + i * 31, 'rgba(3, 105, 161, 0.8)');
              drawCurvedJetRibbon(ctx, primaryAnchor, dst, lift, splitP, 6.5, 2.5, elapsed + i * 31, 'rgba(14, 165, 233, 0.92)');
              drawCurvedJetRibbon(ctx, primaryAnchor, dst, lift, splitP, 2.6, 1.8, elapsed + i * 31, 'rgba(224, 242, 254, 0.95)');
            }
          }
          ctx.restore();

          // LAYER 4 (lighter): Shimmering white specular highlight ribbon + helical sheen + Mach rings
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = streamAlpha;

          drawPressurizedStreamLayer(
            ctx,
            muzzlePt,
            primaryAnchor,
            tailRetractP,
            extendP,
            4.8,
            0.08,
            1.7,
            8.2,
            timePhase + 2.1,
            'rgba(255, 255, 255, 0.92)',
            22
          );

          // Single playful helical shimmer ribbon twisting down the stream
          ctx.beginPath();
          let started = false;
          const helixSteps = 26;
          for (let i = 0; i <= helixSteps; i++) {
            const t = tailRetractP + (extendP - tailRetractP) * (i / helixSteps);
            const amp = (8 + t * 7) * Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.65);
            const phi = t * Math.PI * 5.2 - elapsed * 0.044;
            const x = muzzlePt.x + mainDX * t + mainPX * Math.sin(phi) * amp;
            const y = muzzlePt.y + mainDY * t + mainPY * Math.sin(phi) * amp;
            if (!started) {
              ctx.moveTo(x, y);
              started = true;
            } else {
              ctx.lineTo(x, y);
            }
          }
          ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
          ctx.lineWidth = 2.6;
          ctx.lineCap = 'round';
          ctx.stroke();

          // 3 traveling conical pressure rings sliding along the water gun jet
          for (let r = 0; r < 3; r++) {
            const cycle = ((streamElapsed * 0.0028 + r * 0.33) % 1);
            if (cycle < tailRetractP || cycle > extendP) continue;
            const rx = 12 + cycle * 14;
            const ry = rx * 0.36;
            const ringAlpha = Math.sin(cycle * Math.PI) * 0.82 * streamAlpha;
            const cx = muzzlePt.x + mainDX * cycle;
            const cy = muzzlePt.y + mainDY * cycle;
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(mainAngle + Math.PI / 2);
            ctx.globalAlpha = ringAlpha;
            ctx.strokeStyle = 'rgba(186, 230, 253, 0.9)';
            ctx.lineWidth = 2.8;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.1;
            ctx.beginPath();
            ctx.ellipse(0, 0, rx * 0.94, ry * 0.94, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }

          // Active muzzle glow while firing
          const muzzleSz = 40 + 8 * Math.sin(elapsed * 0.045);
          ctx.globalAlpha = streamAlpha * 0.85;
          ctx.drawImage(hydroGlowSprite, muzzlePt.x - muzzleSz * 0.5, muzzlePt.y - muzzleSz * 0.5, muzzleSz, muzzleSz);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact & Climax (360 - 1420ms, peak ~360 - 720ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 360 && !impactClimaxSpawned) {
        impactClimaxSpawned = true;
        anchors.forEach((a, idx) => {
          spawnCardImpact(a.pt, a.box, idx === 0 ? 1.18 : 0.9);
        });
      }

      if (elapsed >= 520 && !secondaryRippleSpawned) {
        secondaryRippleSpawned = true;
        anchors.forEach((a, idx) => {
          const floorY = a.box.y + a.box.height * 0.92;
          ripples.push({
            x: a.pt.x,
            y: a.pt.y + a.box.height * 0.08,
            rx: 10,
            maxRx: Math.max(58, Math.min(a.box.width * 0.68, 128)) * (idx === 0 ? 1.12 : 0.86),
            aspect: 0.4,
            life: 0,
            maxLife: rand(460, 620),
            lineWidth: 3.4,
            isCrest: false,
          });
          // Second lively splash wave on every card
          for (let i = 0; i < 4; i++) {
            const ang = -Math.PI * 0.5 + rand(-1.25, 1.25);
            const spd = rand(2.6, 6.2);
            bounceDroplets.push({
              x: a.pt.x + rand(-12, 12),
              y: a.pt.y + rand(-6, 6),
              vx: Math.cos(ang) * spd,
              vy: Math.sin(ang) * spd - 0.8,
              drag: 0.985,
              gravity: 0.36,
              bounceY: floorY + rand(-5, 6),
              bouncesLeft: 1,
              size: rand(10, 19),
              life: 0,
              maxLife: rand(440, 680),
              trail: [],
            });
          }
        });
      }

      // Brief cool impact flash across hit cards (360 - 540ms)
      if (elapsed >= 360 && elapsed <= 540) {
        const flashP = (elapsed - 360) / 180;
        const flashAlpha = Math.sin(flashP * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < anchors.length; i++) {
          const a = anchors[i];
          const sz = (i === 0 ? 118 : 88) * (0.72 + 0.45 * flashP);
          ctx.globalAlpha = flashAlpha * (i === 0 ? 0.82 : 0.62);
          ctx.drawImage(hydroGlowSprite, a.pt.x - sz * 0.5, a.pt.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Ripples (source-over cerulean -> lighter crest)
      // ---------------------------------------------------------------------
      if (ripples.length > 0) {
        for (let i = ripples.length - 1; i >= 0; i--) {
          const rp = ripples[i];
          rp.life += dt;
          if (rp.life >= rp.maxLife) {
            ripples.splice(i, 1);
            continue;
          }
          const t = rp.life / rp.maxLife;
          const ease = easeOutCubic(t);
          const rx = rp.rx + (rp.maxRx - rp.rx) * ease;
          const ry = rx * rp.aspect;
          const alpha = (1 - t) * (1 - t * 0.35);

          ctx.save();
          if (rp.isCrest) {
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
            ctx.lineWidth = Math.max(0.9, rp.lineWidth * (1 - t * 0.55));
          } else {
            ctx.strokeStyle = `rgba(2, 132, 199, ${alpha * 0.78})`;
            ctx.lineWidth = Math.max(1.2, rp.lineWidth * (1 - t * 0.45));
          }
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Splash Plumes (deep base -> white foam crest)
      // ---------------------------------------------------------------------
      if (splashPlumes.length > 0) {
        // Pass 1: Deep cerulean base plumes (source-over)
        ctx.save();
        for (let i = splashPlumes.length - 1; i >= 0; i--) {
          const sp = splashPlumes[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            splashPlumes.splice(i, 1);
            continue;
          }
          sp.x += sp.vx * step;
          sp.y += sp.vy * step;
          sp.vx *= Math.pow(sp.drag, step);
          sp.vy = sp.vy * Math.pow(sp.drag, step) + sp.gravity * step;
          sp.rot += sp.rotSpeed * step;
          sp.size += sp.grow * step;

          if (!sp.isFoamCrest) {
            const p = sp.life / sp.maxLife;
            const alpha = Math.sin(clamp01(p * 1.15) * Math.PI) * sp.alpha;
            if (alpha > 0.01) {
              ctx.save();
              ctx.translate(sp.x, sp.y);
              ctx.rotate(sp.rot);
              ctx.globalAlpha = alpha;
              ctx.drawImage(deepSplashSprite, -sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size);
              ctx.restore();
            }
          }
        }
        ctx.restore();

        // Pass 2: White foam crest plumes (source-over for crisp edge, high alpha)
        ctx.save();
        for (let i = 0; i < splashPlumes.length; i++) {
          const sp = splashPlumes[i];
          if (!sp.isFoamCrest) continue;
          const p = sp.life / sp.maxLife;
          const alpha = Math.sin(clamp01(p * 1.15) * Math.PI) * sp.alpha;
          if (alpha <= 0.01) continue;
          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rot);
          ctx.globalAlpha = alpha;
          ctx.drawImage(foamCrestSprite, -sp.size * 0.5, -sp.size * 0.5, sp.size, sp.size);
          ctx.restore();
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Stream Teardrop Droplets
      // ---------------------------------------------------------------------
      if (streamDroplets.length > 0) {
        for (let i = streamDroplets.length - 1; i >= 0; i--) {
          const d = streamDroplets[i];
          d.life += dt;
          if (d.life >= d.maxLife) {
            streamDroplets.splice(i, 1);
            continue;
          }
          d.trail.push({ x: d.x, y: d.y });
          if (d.trail.length > 6) d.trail.shift();

          d.x += d.vx * step;
          d.y += d.vy * step;
          d.vx *= Math.pow(d.drag, step);
          d.vy = d.vy * Math.pow(d.drag, step) + d.gravity * step;

          const p = d.life / d.maxLife;
          const alpha = 1 - easeInOutQuad(Math.max(0, (p - 0.55) / 0.45));

          // Cerulean motion trail (source-over)
          if (d.trail.length > 1) {
            ctx.save();
            ctx.strokeStyle = d.isHighlight
              ? `rgba(186, 230, 253, ${alpha * 0.72})`
              : `rgba(2, 132, 199, ${alpha * 0.56})`;
            ctx.lineWidth = Math.max(1.2, d.size * 0.16 * alpha);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(d.trail[0].x, d.trail[0].y);
            for (let j = 1; j < d.trail.length; j++) {
              ctx.lineTo(d.trail[j].x, d.trail[j].y);
            }
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
            ctx.restore();
          }

          const velAngle = Math.atan2(d.vy, d.vx);
          const sz = d.size * (0.65 + 0.35 * alpha);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(velAngle);
          ctx.globalAlpha = alpha * 0.96;
          ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Bouncing Gravity Droplets
      // ---------------------------------------------------------------------
      if (bounceDroplets.length > 0) {
        for (let i = bounceDroplets.length - 1; i >= 0; i--) {
          const d = bounceDroplets[i];
          d.life += dt;
          if (d.life >= d.maxLife) {
            bounceDroplets.splice(i, 1);
            continue;
          }
          d.trail.push({ x: d.x, y: d.y });
          if (d.trail.length > 5) d.trail.shift();

          d.x += d.vx * step;
          d.y += d.vy * step;
          d.vx *= Math.pow(d.drag, step);
          d.vy += d.gravity * step;

          if (d.bouncesLeft > 0 && d.y >= d.bounceY && d.vy > 0) {
            d.y = d.bounceY;
            d.vy = -d.vy * rand(0.36, 0.48);
            d.vx *= 0.72;
            d.bouncesLeft -= 1;
          }

          const p = d.life / d.maxLife;
          const alpha = 1 - Math.pow(p, 1.8);

          if (d.trail.length > 1) {
            ctx.save();
            ctx.strokeStyle = `rgba(14, 165, 233, ${alpha * 0.48})`;
            ctx.lineWidth = Math.max(1, d.size * 0.14 * alpha);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(d.trail[0].x, d.trail[0].y);
            for (let j = 1; j < d.trail.length; j++) {
              ctx.lineTo(d.trail[j].x, d.trail[j].y);
            }
            ctx.lineTo(d.x, d.y);
            ctx.stroke();
            ctx.restore();
          }

          const velAngle = Math.atan2(d.vy, d.vx);
          const sz = d.size * (0.62 + 0.38 * alpha);
          ctx.save();
          ctx.translate(d.x, d.y);
          ctx.rotate(velAngle);
          ctx.globalAlpha = alpha * 0.96;
          ctx.drawImage(dropletSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Buoyant Bubbles
      // ---------------------------------------------------------------------
      if (bubbles.length > 0) {
        ctx.save();
        for (let i = bubbles.length - 1; i >= 0; i--) {
          const b = bubbles[i];
          b.life += dt;
          if (b.life >= b.maxLife) {
            bubbles.splice(i, 1);
            continue;
          }
          b.vx *= Math.pow(b.drag, step);
          b.vy -= b.buoyancy * step;
          const wobble = Math.sin(b.life * b.wobbleFreq + b.wobblePhase) * b.wobbleAmp;
          b.x += (b.vx + wobble) * step;
          b.y += b.vy * step;

          const p = b.life / b.maxLife;
          const alpha = Math.sin(clamp01(p * 1.1) * Math.PI) * b.alpha;
          const sz = b.size * (0.72 + 0.42 * p);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(bubbleSprite, b.x - sz * 0.5, b.y - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Sea Mist Puffs
      // ---------------------------------------------------------------------
      if (mists.length > 0) {
        ctx.save();
        for (let i = mists.length - 1; i >= 0; i--) {
          const m = mists[i];
          m.life += dt;
          if (m.life >= m.maxLife) {
            mists.splice(i, 1);
            continue;
          }
          m.x += m.vx * step;
          m.y += m.vy * step;
          m.size += m.grow * step;
          const p = m.life / m.maxLife;
          const alpha = Math.sin(p * Math.PI) * m.alpha;
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(seaMistSprite, m.x - m.size * 0.5, m.y - m.size * 0.5, m.size, m.size);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Physics Update & Render: Sunlit Water Glints (lighter)
      // ---------------------------------------------------------------------
      if (glints.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = glints.length - 1; i >= 0; i--) {
          const g = glints[i];
          g.life += dt;
          if (g.life >= g.maxLife) {
            glints.splice(i, 1);
            continue;
          }
          g.x += g.vx * step;
          g.y += g.vy * step;
          g.vx *= Math.pow(g.drag, step);
          g.vy *= Math.pow(g.drag, step);
          g.rot += g.rotSpeed * dt;

          const p = g.life / g.maxLife;
          const twinkle = 0.55 + 0.45 * Math.sin(elapsed * 0.026 + g.phase);
          const alpha = Math.sin(p * Math.PI) * twinkle;
          const sz = g.size * (0.72 + 0.36 * twinkle);
          ctx.save();
          ctx.translate(g.x, g.y);
          ctx.rotate(g.rot);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(waterGlintSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.restore();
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
