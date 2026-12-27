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
  isPetal: boolean;
  isEmerald: boolean;
}

interface SunShaft {
  offsetX: number;
  width: number;
  angle: number;
  alpha: number;
  phase: number;
}

interface PollenParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  emerald: boolean;
  trail: Point[];
}

interface LeafPetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  width: number;
  height: number;
  angle: number;
  rotSpeed: number;
  flutterPhase: number;
  flutterFreq: number;
  swayAmp: number;
  kind: 'leaf' | 'petal';
}

interface StarSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  angle: number;
  rotSpeed: number;
  phase: number;
  trail: Point[];
}

interface MistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  growRate: number;
  rotation: number;
  rotSpeed: number;
  emerald: boolean;
  alpha: number;
}

interface BeamRing {
  t: number;
  speed: number;
  radius: number;
  tilt: number;
  gold: boolean;
  phase: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  startTime: number;
  duration: number;
  maxRadius: number;
  color: 'emerald' | 'gold' | 'white';
  lineWidth: number;
  ellipticalY: number;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (ZERO shadowBlur)
// ---------------------------------------------------------------------------

function createSolarCoreGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 245, 1)');
  g.addColorStop(0.22, 'rgba(254, 240, 138, 0.92)');
  g.addColorStop(0.48, 'rgba(163, 230, 53, 0.58)');
  g.addColorStop(0.76, 'rgba(16, 185, 129, 0.24)');
  g.addColorStop(1, 'rgba(5, 150, 105, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createEmeraldCoronaSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.52, c1);
    g.addColorStop(0.84, c2);
    g.addColorStop(1, 'rgba(6, 78, 59, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(
    size * 0.5,
    size * 0.52,
    size * 0.46,
    'rgba(52, 211, 153, 0.72)',
    'rgba(5, 150, 105, 0.48)',
    'rgba(6, 95, 70, 0.16)'
  );
  drawLobe(
    size * 0.34,
    size * 0.44,
    size * 0.3,
    'rgba(132, 204, 22, 0.5)',
    'rgba(16, 185, 129, 0.3)',
    'rgba(6, 78, 59, 0.08)'
  );
  drawLobe(
    size * 0.66,
    size * 0.4,
    size * 0.28,
    'rgba(16, 185, 129, 0.58)',
    'rgba(4, 120, 87, 0.32)',
    'rgba(6, 78, 59, 0.08)'
  );
  drawLobe(
    size * 0.48,
    size * 0.32,
    size * 0.24,
    'rgba(217, 249, 157, 0.56)',
    'rgba(52, 211, 153, 0.28)',
    'rgba(6, 95, 70, 0.06)'
  );
  return c;
}

function createGoldenMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(180, 83, 9, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.5, size * 0.45, 'rgba(253, 224, 71, 0.68)', 'rgba(245, 158, 11, 0.34)');
  drawLobe(size * 0.36, size * 0.45, size * 0.31, 'rgba(254, 249, 195, 0.6)', 'rgba(234, 179, 8, 0.28)');
  drawLobe(size * 0.64, size * 0.54, size * 0.29, 'rgba(250, 204, 21, 0.5)', 'rgba(217, 119, 6, 0.22)');
  drawLobe(size * 0.52, size * 0.34, size * 0.24, 'rgba(255, 251, 235, 0.54)', 'rgba(250, 204, 21, 0.22)');
  return c;
}

function createLeafSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const grad = ctx.createLinearGradient(0, height, width, 0);
  grad.addColorStop(0, '#047857');
  grad.addColorStop(0.45, '#10B981');
  grad.addColorStop(0.82, '#84CC16');
  grad.addColorStop(1, '#FEF08A');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.94);
  ctx.bezierCurveTo(width * 0.08, height * 0.68, width * 0.14, height * 0.22, cx, height * 0.06);
  ctx.bezierCurveTo(width * 0.86, height * 0.22, width * 0.92, height * 0.68, cx, height * 0.94);
  ctx.closePath();
  ctx.fill();

  // Midrib vein
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.82)';
  ctx.lineWidth = Math.max(1, width * 0.045);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.88);
  ctx.quadraticCurveTo(cx * 1.04, height * 0.5, cx, height * 0.12);
  ctx.stroke();

  // Subtle rim highlight
  ctx.strokeStyle = 'rgba(6, 78, 59, 0.35)';
  ctx.lineWidth = Math.max(0.8, width * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.94);
  ctx.bezierCurveTo(width * 0.08, height * 0.68, width * 0.14, height * 0.22, cx, height * 0.06);
  ctx.bezierCurveTo(width * 0.86, height * 0.22, width * 0.92, height * 0.68, cx, height * 0.94);
  ctx.stroke();

  return c;
}

function createPetalSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const g = ctx.createRadialGradient(cx, height * 0.68, width * 0.04, cx, height * 0.4, height * 0.6);
  g.addColorStop(0, '#FEF08A');
  g.addColorStop(0.28, '#FDA4AF');
  g.addColorStop(0.7, '#F43F5E');
  g.addColorStop(1, '#BE123C');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx, height * 0.92);
  ctx.bezierCurveTo(width * 0.06, height * 0.65, width * 0.08, height * 0.18, cx * 0.86, height * 0.09);
  ctx.quadraticCurveTo(cx, height * 0.22, cx * 1.14, height * 0.09);
  ctx.bezierCurveTo(width * 0.92, height * 0.18, width * 0.94, height * 0.65, cx, height * 0.92);
  ctx.closePath();
  ctx.fill();

  // Delicate center highlight
  ctx.fillStyle = 'rgba(255, 251, 235, 0.55)';
  ctx.beginPath();
  ctx.ellipse(cx, height * 0.56, width * 0.14, height * 0.22, 0, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createPollenSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 240, 1)');
  g.addColorStop(0.32, 'rgba(253, 224, 71, 0.92)');
  g.addColorStop(0.66, 'rgba(245, 158, 11, 0.45)');
  g.addColorStop(1, 'rgba(217, 119, 6, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarFlareSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  // Soft solar halo
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255, 255, 250, 0.95)');
  halo.addColorStop(0.28, 'rgba(254, 240, 138, 0.58)');
  halo.addColorStop(0.62, 'rgba(132, 204, 22, 0.22)');
  halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const drawSpikes = (outer: number, inner: number, rotation: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      const rad = i % 2 === 0 ? outer : inner;
      const px = Math.cos(a) * rad;
      const py = Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpikes(size * 0.48, size * 0.055, 0, 'rgba(255, 255, 245, 0.96)');
  drawSpikes(size * 0.26, size * 0.035, Math.PI * 0.25, 'rgba(254, 240, 138, 0.85)');
  return c;
}

function createSunbeamShaftSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const hGrad = ctx.createLinearGradient(0, 0, width, 0);
  hGrad.addColorStop(0, 'rgba(254, 240, 138, 0)');
  hGrad.addColorStop(0.28, 'rgba(254, 240, 138, 0.28)');
  hGrad.addColorStop(0.5, 'rgba(255, 253, 230, 0.72)');
  hGrad.addColorStop(0.72, 'rgba(250, 204, 21, 0.28)');
  hGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, width, height);

  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, height);
  vGrad.addColorStop(0, 'rgba(0,0,0,0)');
  vGrad.addColorStop(0.18, 'rgba(0,0,0,0.9)');
  vGrad.addColorStop(0.72, 'rgba(0,0,0,0.75)');
  vGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, width, height);
  ctx.globalCompositeOperation = 'source-over';

  return c;
}

// ---------------------------------------------------------------------------
// Drawing & Math Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha = 1
) {
  if (alpha <= 0.005 || w <= 0 || h <= 0) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = alpha;
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawTaperedBand(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  px: number,
  py: number,
  wStart: number,
  wEnd: number,
  fillStyle: string | CanvasGradient
) {
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(start.x + px * wStart, start.y + py * wStart);
  ctx.lineTo(end.x + px * wEnd, end.y + py * wEnd);
  ctx.lineTo(end.x - px * wEnd, end.y - py * wEnd);
  ctx.lineTo(start.x - px * wStart, start.y - py * wStart);
  ctx.closePath();
  ctx.fill();
}

function getCardAnchors(cardRects: RectBox[], target: RectBox): Point[] {
  const list = cardRects.length > 0 ? cardRects : [target];
  return list.map((r) => ({
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.5,
  }));
}

// ---------------------------------------------------------------------------
// SolarBeamCanvas Component (日光束 / grass_high)
// ---------------------------------------------------------------------------

export const SolarBeamCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 8 procedural offscreen sprites
    const solarCoreSprite = createSolarCoreGlowSprite(192);
    const emeraldCoronaSprite = createEmeraldCoronaSprite(192);
    const goldenMistSprite = createGoldenMistSprite(192);
    const leafSprite = createLeafSprite(48, 72);
    const petalSprite = createPetalSprite(48, 64);
    const pollenSprite = createPollenSprite(48);
    const starFlareSprite = createStarFlareSprite(160);
    const sunbeamShaftSprite = createSunbeamShaftSprite(128, 512);

    // Geometry
    const primaryImpact: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };
    const anchors = getCardAnchors(cardRects, target);
    const rawDx = primaryImpact.x - origin.x;
    const rawDy = primaryImpact.y - origin.y;
    const rawLen = Math.hypot(rawDx, rawDy) || 1;
    const ux = rawDx / rawLen;
    const uy = rawDy / rawLen;
    const px = -uy;
    const py = ux;
    const aimAngle = Math.atan2(uy, ux);

    const muzzlePt: Point = {
      x: origin.x + ux * 22,
      y: origin.y + uy * 22,
    };
    const beamOvershootEnd: Point = {
      x: primaryImpact.x + ux * 88,
      y: primaryImpact.y + uy * 88,
    };

    // Angle 1: Charge motes & diagonal sunlight shafts
    const chargeMotes: ChargeMote[] = Array.from({ length: 34 }, (_, i) => ({
      angle: (i / 34) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
      startDist: 84 + Math.random() * 140,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 1.9),
      pullSpeed: 0.78 + Math.random() * 0.32,
      size: 10 + Math.random() * 18,
      isPetal: i % 5 === 0,
      isEmerald: i % 3 === 0,
    }));

    const sunShafts: SunShaft[] = Array.from({ length: 7 }, (_, i) => ({
      offsetX: (i - 3) * 62 + (Math.random() - 0.5) * 28,
      width: 58 + Math.random() * 72,
      angle: 0.42 + (Math.random() - 0.5) * 0.14,
      alpha: 0.28 + Math.random() * 0.24,
      phase: Math.random() * Math.PI * 2,
    }));

    // Angle 2: Swirling botanical rings along beam
    const beamRings: BeamRing[] = Array.from({ length: 8 }, (_, i) => ({
      t: i / 8,
      speed: 0.0022 + (i % 3) * 0.00045,
      radius: 38 + (i % 3) * 14,
      tilt: (i % 2 === 0 ? 1 : -1) * 0.18,
      gold: i % 2 === 0,
      phase: Math.random() * Math.PI * 2,
    }));

    // Stateful Particle Physics Arrays
    const pollen: PollenParticle[] = [];
    const foliage: LeafPetalParticle[] = [];
    const sparks: StarSpark[] = [];
    const mistPuffs: MistPuff[] = [];
    const shockwaves: ShockwaveRing[] = [];

    let impactTriggered = false;
    let secondaryWaveTriggered = false;
    let lastBeamSpawnTs = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;
    let disposed = false;

    const spawnBeamFoliage = (progress: number) => {
      for (let i = 0; i < 3; i++) {
        const bt = 0.08 + Math.random() * Math.max(0.15, progress * 0.9);
        const side = Math.random() < 0.5 ? -1 : 1;
        const bx = muzzlePt.x + (primaryImpact.x - muzzlePt.x) * bt + px * side * (16 + Math.random() * 34);
        const by = muzzlePt.y + (primaryImpact.y - muzzlePt.y) * bt + py * side * (16 + Math.random() * 34);
        const speed = 2.4 + Math.random() * 4.2;
        foliage.push({
          x: bx,
          y: by,
          vx: ux * speed * 0.65 + px * side * (1.2 + Math.random() * 2.2),
          vy: uy * speed * 0.65 + py * side * (1.2 + Math.random() * 2.2) - 0.8,
          life: 0,
          maxLife: 540 + Math.random() * 420,
          width: 14 + Math.random() * 14,
          height: 20 + Math.random() * 18,
          angle: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.22,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterFreq: 0.011 + Math.random() * 0.008,
          swayAmp: 0.14 + Math.random() * 0.14,
          kind: Math.random() < 0.62 ? 'leaf' : 'petal',
        });
      }
      for (let i = 0; i < 4; i++) {
        const bt = Math.random() * Math.max(0.15, progress);
        const side = Math.random() < 0.5 ? -1 : 1;
        const bx = muzzlePt.x + (primaryImpact.x - muzzlePt.x) * bt + px * side * (Math.random() * 28);
        const by = muzzlePt.y + (primaryImpact.y - muzzlePt.y) * bt + py * side * (Math.random() * 28);
        pollen.push({
          x: bx,
          y: by,
          vx: ux * (2.6 + Math.random() * 3.8) + px * side * (0.8 + Math.random() * 1.8),
          vy: uy * (2.6 + Math.random() * 3.8) + py * side * (0.8 + Math.random() * 1.8) - 0.5,
          life: 0,
          maxLife: 380 + Math.random() * 320,
          size: 8 + Math.random() * 11,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.012,
          swayAmp: 0.1,
          emerald: i % 2 === 0,
          trail: [],
        });
      }
    };

    const spawnImpactClimax = (nowElapsed: number) => {
      // Primary concentric shockwave domes
      shockwaves.push(
        {
          x: primaryImpact.x,
          y: primaryImpact.y,
          startTime: nowElapsed,
          duration: 460,
          maxRadius: 230,
          color: 'emerald',
          lineWidth: 11,
          ellipticalY: 0.82,
        },
        {
          x: primaryImpact.x,
          y: primaryImpact.y,
          startTime: nowElapsed + 35,
          duration: 420,
          maxRadius: 195,
          color: 'gold',
          lineWidth: 7,
          ellipticalY: 0.78,
        },
        {
          x: primaryImpact.x,
          y: primaryImpact.y,
          startTime: nowElapsed + 10,
          duration: 300,
          maxRadius: 145,
          color: 'white',
          lineWidth: 5,
          ellipticalY: 0.86,
        }
      );

      // Billowing golden & emerald mist
      for (let i = 0; i < 20; i++) {
        const a = Math.random() * Math.PI * 2;
        const dist = Math.random() * 68;
        const sp = 0.8 + Math.random() * 2.6;
        mistPuffs.push({
          x: primaryImpact.x + Math.cos(a) * dist,
          y: primaryImpact.y + Math.sin(a) * dist * 0.75,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp * 0.75 - 0.65,
          life: 0,
          maxLife: 620 + Math.random() * 440,
          size: 56 + Math.random() * 64,
          growRate: 0.14 + Math.random() * 0.14,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.015,
          emerald: i % 2 === 0,
          alpha: 0.58 + Math.random() * 0.25,
        });
      }

      // Showering leaf & flower petal burst across target & cards
      for (let i = 0; i < 36; i++) {
        const anchor = anchors[i % anchors.length];
        const a = Math.random() * Math.PI * 2;
        const sp = 2.6 + Math.random() * 6.4;
        foliage.push({
          x: anchor.x + (Math.random() - 0.5) * 44,
          y: anchor.y + (Math.random() - 0.5) * 32,
          vx: Math.cos(a) * sp + ux * 1.6,
          vy: Math.sin(a) * sp - 1.8 - Math.random() * 2.2,
          life: 0,
          maxLife: 680 + Math.random() * 460,
          width: 15 + Math.random() * 17,
          height: 22 + Math.random() * 20,
          angle: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.26,
          flutterPhase: Math.random() * Math.PI * 2,
          flutterFreq: 0.01 + Math.random() * 0.01,
          swayAmp: 0.18 + Math.random() * 0.16,
          kind: i % 3 === 0 ? 'petal' : 'leaf',
        });
      }

      // Radiant 4-point star sparks
      for (let i = 0; i < 28; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 3.2 + Math.random() * 8.2;
        sparks.push({
          x: primaryImpact.x + (Math.random() - 0.5) * 26,
          y: primaryImpact.y + (Math.random() - 0.5) * 22,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.2,
          life: 0,
          maxLife: 380 + Math.random() * 420,
          size: 16 + Math.random() * 26,
          angle: Math.random() * Math.PI,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          phase: Math.random() * Math.PI * 2,
          trail: [],
        });
      }

      // Glowing golden pollen scatter across cardRects
      for (let i = 0; i < 42; i++) {
        const anchor = anchors[i % anchors.length];
        const a = Math.random() * Math.PI * 2;
        const sp = 1.6 + Math.random() * 5.8;
        pollen.push({
          x: anchor.x + (Math.random() - 0.5) * 60,
          y: anchor.y + (Math.random() - 0.5) * 40,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - 1.4,
          life: 0,
          maxLife: 560 + Math.random() * 480,
          size: 9 + Math.random() * 14,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.009 + Math.random() * 0.006,
          swayAmp: 0.12,
          emerald: i % 3 === 0,
          trail: [],
        });
      }
    };

    const spawnSecondaryCardWaves = (nowElapsed: number) => {
      for (let i = 0; i < Math.min(anchors.length, 6); i++) {
        const a = anchors[i];
        shockwaves.push({
          x: a.x,
          y: a.y,
          startTime: nowElapsed + i * 28,
          duration: 380,
          maxRadius: 118 + (i % 2) * 32,
          color: i % 2 === 0 ? 'gold' : 'emerald',
          lineWidth: 6.5,
          ellipticalY: 0.72,
        });
      }
    };

    const render = (now: number) => {
      if (disposed) return;
      const elapsed = now - startTs;
      const dt = Math.min(48, Math.max(8, now - lastTs));
      const dtScale = dt / 16.67;
      lastTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Global envelope
      const masterFadeOut = elapsed > durationMs - 260 ? clamp01((durationMs - elapsed) / 260) : 1;

      // Trigger climax bursts
      if (!impactTriggered && elapsed >= 360) {
        impactTriggered = true;
        spawnImpactClimax(elapsed);
      }
      if (!secondaryWaveTriggered && elapsed >= 470) {
        secondaryWaveTriggered = true;
        spawnSecondaryCardWaves(elapsed);
      }

      // Camera shake during impact climax (360 - 860ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 360 && elapsed <= 860) {
        const shakeP = (elapsed - 360) / 500;
        const amp = (1 - easeOutCubic(shakeP)) * (elapsed < 600 ? 11.5 : 7.5);
        shakeX = (Math.sin(elapsed * 0.115) * 0.65 + Math.cos(elapsed * 0.23) * 0.35) * amp;
        shakeY = (Math.cos(elapsed * 0.145) * 0.65 + Math.sin(elapsed * 0.27) * 0.35) * amp;
      }

      // -------------------------------------------------------------------
      // Layer 0: Deep Forest-Amber Atmosphere Dim (Light-UI Contrast Anchor)
      // -------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 180) {
        dimAlpha = easeOutCubic(elapsed / 180) * 0.52;
      } else if (elapsed < 860) {
        dimAlpha = 0.52 + Math.sin(((elapsed - 180) / 680) * Math.PI) * 0.12;
      } else {
        dimAlpha = 0.52 * clamp01(1 - (elapsed - 860) / (durationMs - 860));
      }

      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const midX = (origin.x + primaryImpact.x) * 0.5;
        const midY = (origin.y + primaryImpact.y) * 0.5;
        const bgGrad = ctx.createRadialGradient(
          midX,
          midY,
          40,
          midX,
          midY,
          Math.max(width, height) * 0.85
        );
        bgGrad.addColorStop(0, `rgba(6, 78, 59, ${dimAlpha * 0.62})`);
        bgGrad.addColorStop(0.52, `rgba(20, 48, 30, ${dimAlpha * 0.78})`);
        bgGrad.addColorStop(1, `rgba(48, 30, 8, ${dimAlpha * 0.92})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // Angle 1: Caster / Charge — Sunlight Shafts & Solar Corona (0 - 440ms)
      // -------------------------------------------------------------------
      if (elapsed <= 520) {
        const chargeP = clamp01(elapsed / 320);
        const chargeFade = elapsed > 360 ? clamp01(1 - (elapsed - 360) / 160) : 1;

        // Diagonal golden sunlight beams pouring from top sky toward origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const shaft of sunShafts) {
          const pulse = 0.75 + 0.25 * Math.sin(elapsed * 0.015 + shaft.phase);
          const sAlpha = shaft.alpha * pulse * Math.sin(clamp01(elapsed / 480) * Math.PI) * 1.15;
          if (sAlpha <= 0.01) continue;
          const sx = origin.x + shaft.offsetX - Math.sin(shaft.angle) * 260;
          const sy = origin.y - Math.cos(shaft.angle) * 260;
          stampRotated(
            ctx,
            sunbeamShaftSprite,
            sx,
            sy,
            shaft.width * (0.85 + chargeP * 0.35),
            640,
            shaft.angle,
            sAlpha
          );
        }
        ctx.restore();

        // Saturated emerald corona cloud (source-over for crisp light-UI edge)
        const coronaSz = (92 + chargeP * 116) * (1 + Math.sin(elapsed * 0.04) * 0.05);
        stampRotated(
          ctx,
          emeraldCoronaSprite,
          origin.x,
          origin.y,
          coronaSz,
          coronaSz,
          elapsed * 0.0022,
          0.78 * chargeFade
        );

        // Rotating botanical solar halo ring
        ctx.save();
        ctx.translate(origin.x, origin.y);
        ctx.rotate(elapsed * 0.005);
        const haloR = 34 + chargeP * 28;
        ctx.strokeStyle = `rgba(16, 185, 129, ${0.72 * chargeFade})`;
        ctx.lineWidth = 3.2;
        ctx.beginPath();
        ctx.arc(0, 0, haloR, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = `rgba(254, 240, 138, ${0.88 * chargeFade})`;
        ctx.lineWidth = 2;
        ctx.setLineDash([12, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, haloR * 1.24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();

        // Inward-pulling golden pollen & emerald light motes
        for (const mote of chargeMotes) {
          const dist = Math.max(0, mote.startDist * (1 - Math.pow(chargeP, 1.35) * mote.pullSpeed));
          const ang = mote.angle + chargeP * mote.swirlSpeed;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const sprite = mote.isPetal ? petalSprite : mote.isEmerald ? emeraldCoronaSprite : pollenSprite;
          const sz = mote.size * (0.65 + 0.5 * chargeP);
          stampRotated(
            ctx,
            sprite,
            mx,
            my,
            sz,
            mote.isPetal ? sz * 1.25 : sz,
            ang + Math.PI * 0.5,
            0.9 * chargeFade
          );
        }

        // Blinding solar sphere blooming at origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const sphereSz = 42 + easeOutCubic(chargeP) * 96;
        ctx.globalAlpha = (0.6 + 0.4 * chargeP) * chargeFade;
        ctx.drawImage(
          solarCoreSprite,
          origin.x - sphereSz * 0.5,
          origin.y - sphereSz * 0.5,
          sphereSz,
          sphereSz
        );
        stampRotated(
          ctx,
          starFlareSprite,
          origin.x,
          origin.y,
          sphereSz * 1.35,
          sphereSz * 1.35,
          elapsed * 0.008,
          0.72 * chargeFade
        );
        ctx.restore();
      }

      // -------------------------------------------------------------------
      // Angle 2: Trajectory / Colossal Emerald-Gold-White Beam (290 - 940ms)
      // -------------------------------------------------------------------
      if (elapsed >= 290 && elapsed <= 960) {
        const travelP = clamp01((elapsed - 290) / 90);
        const easedTravel = easeOutCubic(travelP);
        const beamFade = elapsed > 760 ? clamp01(1 - (elapsed - 760) / 200) : 1;
        const sustainPulse = 1 + Math.sin(elapsed * 0.045) * 0.1 + Math.cos(elapsed * 0.072) * 0.05;

        const currentEnd: Point = {
          x: muzzlePt.x + (beamOvershootEnd.x - muzzlePt.x) * easedTravel,
          y: muzzlePt.y + (beamOvershootEnd.y - muzzlePt.y) * easedTravel,
        };

        // Emit dynamic foliage & pollen along the beam
        if (elapsed - lastBeamSpawnTs > 22 && elapsed < 760) {
          lastBeamSpawnTs = elapsed;
          spawnBeamFoliage(easedTravel);
        }

        // Layer A (source-over): Saturated deep forest-emerald outer sheath & corona clouds
        const sheathGrad = ctx.createLinearGradient(muzzlePt.x, muzzlePt.y, currentEnd.x, currentEnd.y);
        sheathGrad.addColorStop(0, `rgba(4, 120, 87, ${0.86 * beamFade})`);
        sheathGrad.addColorStop(0.5, `rgba(5, 150, 105, ${0.82 * beamFade})`);
        sheathGrad.addColorStop(1, `rgba(16, 185, 129, ${0.7 * beamFade})`);

        const baseHalf = 22 * sustainPulse * beamFade;
        const endHalf = 48 * sustainPulse * beamFade;
        drawTaperedBand(ctx, muzzlePt, currentEnd, px, py, baseHalf * 1.48, endHalf * 1.45, sheathGrad);

        // Rolling emerald corona cloud stamps along the beam corridor
        const cloudSteps = 12;
        for (let i = 0; i < cloudSteps; i++) {
          const t = i / (cloudSteps - 1);
          const bx = muzzlePt.x + (currentEnd.x - muzzlePt.x) * t;
          const by = muzzlePt.y + (currentEnd.y - muzzlePt.y) * t;
          const wave = Math.sin(t * 7 - elapsed * 0.032) * 9;
          const sz = (54 + t * 44) * sustainPulse;
          stampRotated(
            ctx,
            emeraldCoronaSprite,
            bx + px * wave,
            by + py * wave,
            sz,
            sz,
            aimAngle + i * 0.45 + elapsed * 0.002,
            0.48 * beamFade
          );
        }

        // Layer B (source-over): Vibrant lime-gold mid column
        const midGrad = ctx.createLinearGradient(muzzlePt.x, muzzlePt.y, currentEnd.x, currentEnd.y);
        midGrad.addColorStop(0, `rgba(132, 204, 22, ${0.9 * beamFade})`);
        midGrad.addColorStop(0.55, `rgba(217, 249, 157, ${0.92 * beamFade})`);
        midGrad.addColorStop(1, `rgba(253, 224, 71, ${0.88 * beamFade})`);
        drawTaperedBand(ctx, muzzlePt, currentEnd, px, py, baseHalf * 0.94, endHalf * 0.9, midGrad);

        // Layer C (lighter): Incandescent gold-white laser core + parallel sunlight rays
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        const coreGrad = ctx.createLinearGradient(muzzlePt.x, muzzlePt.y, currentEnd.x, currentEnd.y);
        coreGrad.addColorStop(0, `rgba(255, 255, 255, ${0.98 * beamFade})`);
        coreGrad.addColorStop(0.6, `rgba(255, 253, 232, ${0.96 * beamFade})`);
        coreGrad.addColorStop(1, `rgba(254, 240, 138, ${0.88 * beamFade})`);
        drawTaperedBand(ctx, muzzlePt, currentEnd, px, py, baseHalf * 0.48, endHalf * 0.42, coreGrad);

        // Parallel high-speed golden sunlight streaks
        for (let s = -2; s <= 2; s++) {
          if (s === 0) continue;
          const off = s * 19 * sustainPulse;
          const flowShift = ((elapsed * 1.45 + s * 95) % 240) / 240;
          const t0 = Math.max(0, flowShift - 0.34);
          const t1 = Math.min(1, flowShift + 0.08);
          if (t1 <= t0) continue;
          const p0x = muzzlePt.x + (currentEnd.x - muzzlePt.x) * t0 + px * off;
          const p0y = muzzlePt.y + (currentEnd.y - muzzlePt.y) * t0 + py * off;
          const p1x = muzzlePt.x + (currentEnd.x - muzzlePt.x) * t1 + px * off;
          const p1y = muzzlePt.y + (currentEnd.y - muzzlePt.y) * t1 + py * off;
          ctx.strokeStyle =
            Math.abs(s) === 1
              ? `rgba(255, 251, 235, ${0.85 * beamFade})`
              : `rgba(250, 204, 21, ${0.65 * beamFade})`;
          ctx.lineWidth = Math.abs(s) === 1 ? 3.8 : 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(p0x, p0y);
          ctx.lineTo(p1x, p1y);
          ctx.stroke();
        }

        // Dual counter-rotating helical botanical ribbons
        for (let h = 0; h < 2; h++) {
          ctx.strokeStyle =
            h === 0
              ? `rgba(254, 240, 138, ${0.82 * beamFade})`
              : `rgba(110, 231, 183, ${0.76 * beamFade})`;
          ctx.lineWidth = h === 0 ? 4.2 : 3.2;
          ctx.beginPath();
          const segs = 32;
          for (let i = 0; i <= segs; i++) {
            const t = i / segs;
            const bx = muzzlePt.x + (currentEnd.x - muzzlePt.x) * t;
            const by = muzzlePt.y + (currentEnd.y - muzzlePt.y) * t;
            const amp = (20 + t * 28) * sustainPulse;
            const ang = t * Math.PI * 5.2 - elapsed * 0.03 + h * Math.PI;
            const rx = bx + px * Math.sin(ang) * amp;
            const ry = by + py * Math.sin(ang) * amp;
            if (i === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.stroke();
        }

        // Muzzle flare at origin
        const mFlareSz = (96 + 22 * sustainPulse) * beamFade;
        ctx.globalAlpha = 0.92 * beamFade;
        ctx.drawImage(
          solarCoreSprite,
          muzzlePt.x - mFlareSz * 0.5,
          muzzlePt.y - mFlareSz * 0.5,
          mFlareSz,
          mFlareSz
        );
        stampRotated(
          ctx,
          starFlareSprite,
          muzzlePt.x,
          muzzlePt.y,
          mFlareSz * 1.15,
          mFlareSz * 1.15,
          elapsed * 0.01,
          0.78 * beamFade
        );
        ctx.restore();

        // Swirling foreshortened botanical energy rings racing down the beam
        for (const ring of beamRings) {
          ring.t = (ring.t + ring.speed * dt) % 1;
          const rt = ring.t * easedTravel;
          const rx = muzzlePt.x + (currentEnd.x - muzzlePt.x) * rt;
          const ry = muzzlePt.y + (currentEnd.y - muzzlePt.y) * rt;
          const rScale = 0.68 + rt * 0.95;
          const ringAlpha = Math.sin(ring.t * Math.PI) * 0.92 * beamFade;
          if (ringAlpha <= 0.02) continue;

          ctx.save();
          ctx.translate(rx, ry);
          ctx.rotate(aimAngle + ring.tilt * Math.sin(elapsed * 0.02 + ring.phase));
          ctx.strokeStyle = ring.gold
            ? `rgba(254, 240, 138, ${ringAlpha})`
            : `rgba(52, 211, 153, ${ringAlpha})`;
          ctx.lineWidth = (ring.gold ? 4.4 : 5.2) * (0.75 + rt * 0.45);
          ctx.beginPath();
          ctx.ellipse(0, 0, ring.radius * 0.34 * rScale, ring.radius * rScale, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 245, ${ringAlpha * 0.65})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.ellipse(0, 0, ring.radius * 0.34 * rScale, ring.radius * rScale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      // -------------------------------------------------------------------
      // Angle 3: Target Impact Flash, Shockwave Domes & Physics Particles
      // -------------------------------------------------------------------

      // Expanding emerald-gold shockwave domes
      for (const sw of shockwaves) {
        const swElapsed = elapsed - sw.startTime;
        if (swElapsed < 0 || swElapsed > sw.duration) continue;
        const p = clamp01(swElapsed / sw.duration);
        const eased = easeOutCubic(p);
        const rad = Math.max(4, sw.maxRadius * eased);
        const alpha = (1 - p) * (sw.color === 'white' ? 0.92 : 0.85) * masterFadeOut;
        ctx.save();
        ctx.strokeStyle =
          sw.color === 'emerald'
            ? `rgba(16, 185, 129, ${alpha})`
            : sw.color === 'gold'
              ? `rgba(250, 204, 21, ${alpha})`
              : `rgba(255, 255, 250, ${alpha})`;
        ctx.lineWidth = Math.max(1, sw.lineWidth * (1 - p * 0.72));
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, rad, rad * sw.ellipticalY, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw billowing golden & emerald mist (source-over first)
      for (let i = mistPuffs.length - 1; i >= 0; i--) {
        const m = mistPuffs[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          mistPuffs.splice(i, 1);
          continue;
        }
        m.x += m.vx * dtScale;
        m.y += m.vy * dtScale;
        m.vx *= 0.965;
        m.vy = m.vy * 0.965 - 0.015 * dtScale;
        m.size += m.growRate * dt;
        m.rotation += m.rotSpeed * dtScale;

        const lp = m.life / m.maxLife;
        const alpha = Math.sin(lp * Math.PI) * m.alpha * masterFadeOut;
        stampRotated(
          ctx,
          m.emerald ? emeraldCoronaSprite : goldenMistSprite,
          m.x,
          m.y,
          m.size,
          m.size,
          m.rotation,
          alpha
        );
      }

      // Dazzling solar impact flash & lens star burst on primary target
      if (elapsed >= 355 && elapsed <= 820) {
        const flashP = clamp01((elapsed - 355) / 465);
        const flashIntensity =
          flashP < 0.16 ? easeOutCubic(flashP / 0.16) : clamp01(1 - (flashP - 0.16) / 0.84);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const fSz = (160 + easeOutCubic(flashP) * 190) * (0.9 + flashIntensity * 0.35);
        ctx.globalAlpha = flashIntensity * 0.96;
        ctx.drawImage(
          solarCoreSprite,
          primaryImpact.x - fSz * 0.5,
          primaryImpact.y - fSz * 0.5,
          fSz,
          fSz
        );
        stampRotated(
          ctx,
          starFlareSprite,
          primaryImpact.x,
          primaryImpact.y,
          fSz * 1.28,
          fSz * 1.28,
          elapsed * 0.004,
          flashIntensity * 0.92
        );
        ctx.restore();
      }

      // Brief screen-wide solar flash peak at moment of impact (360 - 520ms)
      if (elapsed >= 360 && elapsed <= 540) {
        const wp = (elapsed - 360) / 180;
        const wAlpha = Math.sin(wp * Math.PI) * 0.34;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(255, 253, 224, ${wAlpha})`;
        ctx.fillRect(-20, -20, width + 40, height + 40);
        ctx.restore();
      }

      // Update & draw stateful leaf & flower petal physics
      for (let i = foliage.length - 1; i >= 0; i--) {
        const f = foliage[i];
        f.life += dt;
        if (f.life >= f.maxLife) {
          foliage.splice(i, 1);
          continue;
        }
        const sway = Math.sin(elapsed * f.flutterFreq + f.flutterPhase) * f.swayAmp;
        f.vx = f.vx * 0.972 + sway * dtScale;
        f.vy = f.vy * 0.975 + 0.095 * dtScale;
        f.x += f.vx * dtScale;
        f.y += f.vy * dtScale;
        f.angle += f.rotSpeed * dtScale;

        const lp = f.life / f.maxLife;
        const alpha = (lp < 0.12 ? lp / 0.12 : 1 - easeInOutCubic((lp - 0.12) / 0.88)) * masterFadeOut;
        const scaleX = 0.42 + 0.58 * Math.abs(Math.cos(elapsed * 0.012 + f.flutterPhase));
        stampRotated(
          ctx,
          f.kind === 'leaf' ? leafSprite : petalSprite,
          f.x,
          f.y,
          f.width * scaleX,
          f.height,
          f.angle,
          alpha
        );
      }

      // Update & draw stateful golden/emerald pollen motes with trails
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = pollen.length - 1; i >= 0; i--) {
        const pt = pollen[i];
        pt.life += dt;
        if (pt.life >= pt.maxLife) {
          pollen.splice(i, 1);
          continue;
        }
        pt.trail.push({ x: pt.x, y: pt.y });
        if (pt.trail.length > 5) pt.trail.shift();

        const sway = Math.sin(elapsed * pt.swayFreq + pt.swayPhase) * pt.swayAmp;
        pt.vx = pt.vx * 0.968 + sway * dtScale;
        pt.vy = pt.vy * 0.972 + 0.032 * dtScale;
        pt.x += pt.vx * dtScale;
        pt.y += pt.vy * dtScale;

        const lp = pt.life / pt.maxLife;
        const alpha = (1 - easeInOutCubic(lp)) * masterFadeOut;

        if (pt.trail.length > 1) {
          ctx.strokeStyle = pt.emerald
            ? `rgba(110, 231, 183, ${alpha * 0.45})`
            : `rgba(253, 224, 71, ${alpha * 0.5})`;
          ctx.lineWidth = Math.max(1, pt.size * 0.24);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pt.trail[0].x, pt.trail[0].y);
          for (let j = 1; j < pt.trail.length; j++) {
            ctx.lineTo(pt.trail[j].x, pt.trail[j].y);
          }
          ctx.stroke();
        }

        const sz = pt.size * (1 - lp * 0.35);
        ctx.globalAlpha = alpha;
        ctx.drawImage(
          pt.emerald ? emeraldCoronaSprite : pollenSprite,
          pt.x - sz * 0.5,
          pt.y - sz * 0.5,
          sz,
          sz
        );
      }

      // Update & draw 4-point star sparks with streak trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 6) sp.trail.shift();

        sp.vx *= 0.952;
        sp.vy = sp.vy * 0.952 + 0.08 * dtScale;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.angle += sp.rotSpeed * dtScale;

        const lp = sp.life / sp.maxLife;
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.04 + sp.phase);
        const alpha = (1 - easeOutCubic(lp)) * twinkle * masterFadeOut;

        if (sp.trail.length > 1) {
          ctx.strokeStyle = `rgba(255, 251, 235, ${alpha * 0.55})`;
          ctx.lineWidth = Math.max(1, sp.size * 0.12);
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let j = 1; j < sp.trail.length; j++) {
            ctx.lineTo(sp.trail[j].x, sp.trail[j].y);
          }
          ctx.stroke();
        }

        const sz = sp.size * (1 - lp * 0.3);
        stampRotated(ctx, starFlareSprite, sp.x, sp.y, sz, sz, sp.angle, alpha);
      }
      ctx.restore();

      ctx.restore(); // undo shake translate

      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      disposed = true;
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
