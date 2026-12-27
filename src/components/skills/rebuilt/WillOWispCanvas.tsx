import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

interface WispOrb {
  id: number;
  orbitAngle: number;
  orbitRadiusX: number;
  orbitRadiusY: number;
  orbitSpeed: number;
  launchAt: number;
  flightDur: number;
  launched: boolean;
  impacted: boolean;
  p0: Point;
  p1: Point;
  p2: Point;
  p3: Point;
  targetCenter: Point;
  targetRect: RectBox;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  size: number;
  flickerPhase: number;
  flickerFreq: number;
  trail: TrailPoint[];
  lastEmitTs: number;
}

interface GhostFlameParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  buoyancy: number;
  drag: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  width: number;
  height: number;
  life: number;
  maxLife: number;
  alpha: number;
  additive: boolean;
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  rot: number;
  rotSpeed: number;
  sizeStart: number;
  sizeEnd: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface SpiritMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  size: number;
  life: number;
  maxLife: number;
  isCyan: boolean;
  trail: Point[];
}

interface RuneShockwave {
  x: number;
  y: number;
  startSize: number;
  endSize: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  ringCount: number;
  isPrimary: boolean;
}

interface ChargeSwirl {
  angle: number;
  startRadius: number;
  swirlSpeed: number;
  pullFactor: number;
  size: number;
  isCyan: boolean;
}

interface SpriteBank {
  spectralHalo: HTMLCanvasElement;
  wispCore: HTMLCanvasElement;
  foxFireTeardrop: HTMLCanvasElement;
  ghostTongue: HTMLCanvasElement;
  smokeWisp: HTMLCanvasElement;
  runeRing: HTMLCanvasElement;
  spiritMote: HTMLCanvasElement;
  burnScorch: HTMLCanvasElement;
}

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInOutQuad(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
}

function easeOutQuint(t: number): number {
  return 1 - Math.pow(1 - t, 5);
}

function evalCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const tt = t * t;
  const uu = u * u;
  const uuu = uu * u;
  const ttt = tt * t;
  return {
    x: uuu * p0.x + 3 * uu * t * p1.x + 3 * u * tt * p2.x + ttt * p3.x,
    y: uuu * p0.y + 3 * uu * t * p1.y + 3 * u * tt * p2.y + ttt * p3.y,
  };
}

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprite Bakers (8 custom sprites, zero blur filter)
// ---------------------------------------------------------------------------

function bakeSpectralHalo(size = 128): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0.0, 'rgba(76, 29, 149, 0.88)'); // deep royal violet
  g.addColorStop(0.32, 'rgba(49, 46, 129, 0.72)'); // twilight indigo
  g.addColorStop(0.58, 'rgba(13, 148, 136, 0.36)'); // eerie spectral teal
  g.addColorStop(0.82, 'rgba(30, 27, 75, 0.14)'); // dark veil
  g.addColorStop(1.0, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeWispCore(size = 128): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0.0, 'rgba(240, 249, 255, 0.99)'); // bluish-white hot soul
  g.addColorStop(0.18, 'rgba(165, 243, 252, 0.92)'); // pale spectral cyan
  g.addColorStop(0.42, 'rgba(56, 189, 248, 0.56)'); // ghostly sky-blue
  g.addColorStop(0.68, 'rgba(139, 92, 246, 0.28)'); // mystic violet halo
  g.addColorStop(1.0, 'rgba(109, 40, 217, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function bakeFoxFireTeardrop(width = 96, height = 128): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(width, height);
  if (!ctx) return c;
  const cx = width * 0.5;
  const baseY = height * 0.80;

  // Soft dark indigo-teal outer aura for crisp light-UI contrast
  const aura = ctx.createRadialGradient(cx, height * 0.62, 0, cx, height * 0.62, width * 0.48);
  aura.addColorStop(0.0, 'rgba(67, 56, 202, 0.65)');
  aura.addColorStop(0.55, 'rgba(15, 118, 110, 0.28)');
  aura.addColorStop(1.0, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = aura;
  ctx.fillRect(0, 0, width, height);

  const drawDrop = (
    halfW: number,
    topY: number,
    bottomY: number,
    tipDriftX: number,
    stops: Array<[number, string]>
  ) => {
    const g = ctx.createLinearGradient(cx, bottomY, cx + tipDriftX, topY);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, bottomY);
    ctx.bezierCurveTo(
      cx - halfW * 1.18,
      bottomY - (bottomY - topY) * 0.14,
      cx - halfW * 0.92,
      topY + (bottomY - topY) * 0.36,
      cx + tipDriftX,
      topY
    );
    ctx.bezierCurveTo(
      cx + halfW * 0.58,
      topY + (bottomY - topY) * 0.28,
      cx + halfW * 1.18,
      bottomY - (bottomY - topY) * 0.14,
      cx,
      bottomY
    );
    ctx.closePath();
    ctx.fill();
  };

  // Outer royal-violet kitsune shell
  drawDrop(width * 0.34, height * 0.08, baseY, width * 0.06, [
    [0.0, 'rgba(76, 29, 149, 0.96)'],
    [0.38, 'rgba(109, 40, 217, 0.90)'],
    [0.72, 'rgba(13, 148, 136, 0.72)'],
    [1.0, 'rgba(56, 189, 248, 0.28)'],
  ]);

  // Mid teal-cyan ghost flame
  drawDrop(width * 0.24, height * 0.22, baseY - height * 0.05, -width * 0.04, [
    [0.0, 'rgba(56, 189, 248, 0.95)'],
    [0.52, 'rgba(103, 232, 249, 0.88)'],
    [1.0, 'rgba(196, 181, 253, 0.30)'],
  ]);

  // Inner bluish-white flickering teardrop core
  drawDrop(width * 0.14, height * 0.40, baseY - height * 0.10, width * 0.015, [
    [0.0, 'rgba(255, 255, 255, 0.98)'],
    [0.55, 'rgba(207, 250, 254, 0.94)'],
    [1.0, 'rgba(103, 232, 249, 0.35)'],
  ]);

  return c;
}

function bakeGhostTongue(width = 96, height = 160): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(width, height);
  if (!ctx) return c;
  const cx = width * 0.5;

  const paintRibbon = (
    hw: number,
    topY: number,
    baseY: number,
    curlX: number,
    stops: Array<[number, string]>
  ) => {
    const midY = (topY + baseY) * 0.52;
    const g = ctx.createLinearGradient(cx, baseY, cx + curlX, topY);
    for (const [offset, color] of stops) g.addColorStop(offset, color);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(cx, baseY);
    ctx.bezierCurveTo(
      cx - hw * 1.2,
      baseY - (baseY - midY) * 0.35,
      cx + hw * 0.4,
      midY + 6,
      cx + curlX,
      topY
    );
    ctx.bezierCurveTo(
      cx + hw * 1.15,
      midY - 8,
      cx + hw * 1.05,
      baseY - (baseY - midY) * 0.30,
      cx,
      baseY
    );
    ctx.closePath();
    ctx.fill();
  };

  paintRibbon(width * 0.30, height * 0.05, height * 0.94, width * 0.14, [
    [0.0, 'rgba(59, 7, 100, 0.0)'],
    [0.18, 'rgba(88, 28, 135, 0.85)'],
    [0.54, 'rgba(124, 58, 237, 0.72)'],
    [0.82, 'rgba(20, 184, 166, 0.52)'],
    [1.0, 'rgba(165, 243, 252, 0.0)'],
  ]);

  paintRibbon(width * 0.17, height * 0.16, height * 0.88, -width * 0.06, [
    [0.0, 'rgba(56, 189, 248, 0.0)'],
    [0.24, 'rgba(56, 189, 248, 0.84)'],
    [0.62, 'rgba(165, 243, 252, 0.92)'],
    [1.0, 'rgba(240, 249, 255, 0.0)'],
  ]);

  return c;
}

function bakeSmokeWisp(size = 128): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0.0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1.0, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.50, size * 0.54, size * 0.42, 'rgba(30, 27, 75, 0.62)', 'rgba(46, 16, 101, 0.32)');
  stampLobe(size * 0.35, size * 0.43, size * 0.28, 'rgba(49, 46, 129, 0.48)', 'rgba(30, 27, 75, 0.20)');
  stampLobe(size * 0.65, size * 0.40, size * 0.27, 'rgba(76, 29, 149, 0.42)', 'rgba(30, 27, 75, 0.18)');
  stampLobe(size * 0.48, size * 0.28, size * 0.22, 'rgba(17, 94, 89, 0.34)', 'rgba(30, 27, 75, 0.12)');

  return c;
}

function bakeRuneRing(size = 256): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outerR = size * 0.43;
  const innerR = size * 0.34;

  // Soft twilight glow band behind crisp rune ink
  const band = ctx.createRadialGradient(cx, cy, innerR * 0.85, cx, cy, outerR * 1.12);
  band.addColorStop(0.0, 'rgba(109, 40, 217, 0)');
  band.addColorStop(0.45, 'rgba(109, 40, 217, 0.32)');
  band.addColorStop(0.75, 'rgba(45, 212, 191, 0.24)');
  band.addColorStop(1.0, 'rgba(45, 212, 191, 0)');
  ctx.fillStyle = band;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);

  // Outer dashed arcane ring
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.90)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, outerR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(103, 232, 249, 0.78)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([10, 7]);
  ctx.beginPath();
  ctx.arc(0, 0, (outerR + innerR) * 0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  // Inner seal ring
  ctx.strokeStyle = 'rgba(167, 139, 250, 0.88)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(0, 0, innerR, 0, Math.PI * 2);
  ctx.stroke();

  // 6-point hexagram star / occult ward geometry
  ctx.strokeStyle = 'rgba(103, 232, 249, 0.48)';
  ctx.lineWidth = 1.5;
  for (let pass = 0; pass < 2; pass++) {
    ctx.beginPath();
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3 + pass * (Math.PI / 3);
      const px = Math.cos(a) * innerR;
      const py = Math.sin(a) * innerR;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
  }

  // 8 cardinal & ordinal kitsune diamond glyphs along the ring band
  const midR = (outerR + innerR) * 0.5;
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(224, 242, 254, 0.96)' : 'rgba(196, 181, 253, 0.90)';
    ctx.beginPath();
    ctx.moveTo(midR, -5.5);
    ctx.lineTo(midR + 4.5, 0);
    ctx.lineTo(midR, 5.5);
    ctx.lineTo(midR - 4.5, 0);
    ctx.closePath();
    ctx.fill();

    // Small outer needle tick
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(outerR + 2, 0);
    ctx.lineTo(outerR + (i % 2 === 0 ? 11 : 6), 0);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
  return c;
}

function bakeSpiritMote(size = 64): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;

  const halo = ctx.createRadialGradient(r, r, 0, r, r, r * 0.85);
  halo.addColorStop(0.0, 'rgba(240, 249, 255, 0.95)');
  halo.addColorStop(0.28, 'rgba(103, 232, 249, 0.72)');
  halo.addColorStop(0.62, 'rgba(139, 92, 246, 0.25)');
  halo.addColorStop(1.0, 'rgba(76, 29, 149, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point spectral sparkle
  ctx.fillStyle = 'rgba(240, 249, 255, 0.98)';
  ctx.beginPath();
  ctx.moveTo(r, size * 0.14);
  ctx.quadraticCurveTo(r * 1.12, r * 0.88, size * 0.86, r);
  ctx.quadraticCurveTo(r * 1.12, r * 1.12, r, size * 0.86);
  ctx.quadraticCurveTo(r * 0.88, r * 1.12, size * 0.14, r);
  ctx.quadraticCurveTo(r * 0.88, r * 0.88, r, size * 0.14);
  ctx.closePath();
  ctx.fill();

  return c;
}

function bakeBurnScorch(size = 160): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.46;

  // Spectral indigo-violet burn ring on card surface (light-UI readable)
  const g = ctx.createRadialGradient(cx, cy, r * 0.08, cx, cy, r);
  g.addColorStop(0.0, 'rgba(165, 243, 252, 0.78)');
  g.addColorStop(0.28, 'rgba(109, 40, 217, 0.74)');
  g.addColorStop(0.60, 'rgba(49, 46, 129, 0.54)');
  g.addColorStop(0.84, 'rgba(13, 148, 136, 0.22)');
  g.addColorStop(1.0, 'rgba(30, 27, 75, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Subtle radial flame spikes baked into the scorch flare
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 + (i % 2) * 0.14;
    const len = r * (i % 2 === 0 ? 0.96 : 0.74);
    ctx.save();
    ctx.rotate(a);
    const sg = ctx.createLinearGradient(0, 0, len, 0);
    sg.addColorStop(0.0, 'rgba(224, 242, 254, 0.72)');
    sg.addColorStop(0.45, 'rgba(139, 92, 246, 0.42)');
    sg.addColorStop(1.0, 'rgba(49, 46, 129, 0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.moveTo(0, -4.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  return c;
}

function createSpriteBank(): SpriteBank {
  return {
    spectralHalo: bakeSpectralHalo(128),
    wispCore: bakeWispCore(128),
    foxFireTeardrop: bakeFoxFireTeardrop(96, 128),
    ghostTongue: bakeGhostTongue(96, 160),
    smokeWisp: bakeSmokeWisp(128),
    runeRing: bakeRuneRing(256),
    spiritMote: bakeSpiritMote(64),
    burnScorch: bakeBurnScorch(160),
  };
}

// ---------------------------------------------------------------------------
// Sprite Drawing Helpers
// ---------------------------------------------------------------------------

function drawRotatedCentered(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawTongueAnchored(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  baseX: number,
  baseY: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(baseX, baseY);
  ctx.rotate(angle);
  // Base of tongue sits near y = 0.88 * h
  ctx.drawImage(sprite, -w * 0.5, -h * 0.88, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component: WillOWispCanvas (鬼火 / Will-O-Wisp — fire_willowisp)
// ---------------------------------------------------------------------------

export const WillOWispCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const sprites = createSpriteBank();

    // Normalize target list so every cardRect gets hunted; fallback to target
    const effectiveRects: RectBox[] = cardRects.length > 0 ? cardRects : [target];
    const wispCount = Math.max(8, Math.min(9, effectiveRects.length >= 9 ? 9 : 8));

    // Angle 1 charge swirl wisps pulled into the mystic ring
    const chargeSwirls: ChargeSwirl[] = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2 + Math.random() * 0.25,
      startRadius: 88 + Math.random() * 96,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (1.8 + Math.random() * 1.4),
      pullFactor: 0.72 + Math.random() * 0.26,
      size: 14 + Math.random() * 18,
      isCyan: i % 3 === 0,
    }));

    // Build 8-9 spectral fox-fire orbs orbiting origin, peeling off sequentially
    const wisps: WispOrb[] = Array.from({ length: wispCount }, (_, i) => {
      const assignedRect = effectiveRects[i % effectiveRects.length];
      const baseCenter = rectCenter(assignedRect);
      // Slight spread if multiple wisps strike the same card
      const dupIndex = Math.floor(i / effectiveRects.length);
      const spreadAngle = dupIndex * 2.1 + (i % 2 === 0 ? 0.5 : -0.5);
      const spreadDist = dupIndex > 0 ? Math.min(assignedRect.width, assignedRect.height) * 0.28 : 0;
      const targetPt: Point = {
        x: baseCenter.x + Math.cos(spreadAngle) * spreadDist,
        y: baseCenter.y + Math.sin(spreadAngle) * spreadDist,
      };

      const orbitAngle = (i / wispCount) * Math.PI * 2 - Math.PI * 0.5;
      const orbitRadiusX = 64 + (i % 2) * 14;
      const orbitRadiusY = 42 + (i % 2) * 10;
      // Launch sequentially so orbs peel off in a graceful hunting wave
      // Impact climax lands between ~360ms and ~780ms
      const launchAt = 210 + i * 32;
      const flightDur = 210 + (i % 3) * 32 + Math.min(90, Math.hypot(targetPt.x - origin.x, targetPt.y - origin.y) * 0.08);

      const initX = origin.x + Math.cos(orbitAngle) * orbitRadiusX;
      const initY = origin.y + Math.sin(orbitAngle) * orbitRadiusY;

      return {
        id: i,
        orbitAngle,
        orbitRadiusX,
        orbitRadiusY,
        orbitSpeed: 0.0052 + (i % 2) * 0.0008,
        launchAt,
        flightDur,
        launched: false,
        impacted: false,
        p0: { x: initX, y: initY },
        p1: { x: initX, y: initY },
        p2: { x: targetPt.x, y: targetPt.y },
        p3: targetPt,
        targetCenter: targetPt,
        targetRect: assignedRect,
        x: initX,
        y: initY,
        prevX: initX,
        prevY: initY,
        size: 36 + (i % 3) * 5,
        flickerPhase: i * 1.37,
        flickerFreq: 0.018 + (i % 3) * 0.004,
        trail: [],
        lastEmitTs: 0,
      };
    });

    // Stateful particle physics pools
    const flameParticles: GhostFlameParticle[] = [];
    const smokeParticles: SmokeParticle[] = [];
    const motes: SpiritMote[] = [];
    const shockwaves: RuneShockwave[] = [];

    // Seed an arcane summoning rune ring at origin right at launch
    shockwaves.push({
      x: origin.x,
      y: origin.y,
      startSize: 96,
      endSize: 215,
      rot: 0,
      rotSpeed: 0.0022,
      life: 0,
      maxLife: 540,
      ringCount: 1,
      isPrimary: true,
    });

    const spawnImpactClimax = (wisp: WispOrb) => {
      const { x, y } = wisp.targetCenter;
      const rect = wisp.targetRect;
      const cardSpan = Math.max(76, Math.min(200, Math.max(rect.width, rect.height)));

      // Expanding double counter-rotating mystic rune ring
      shockwaves.push({
        x,
        y,
        startSize: cardSpan * 0.28,
        endSize: cardSpan * 1.42,
        rot: Math.random() * Math.PI * 2,
        rotSpeed: 0.0036 * (wisp.id % 2 === 0 ? 1 : -1),
        life: 0,
        maxLife: 580 + Math.random() * 140,
        ringCount: 2,
        isPrimary: wisp.id < effectiveRects.length,
      });

      // Rising ethereal ghost-flame tongues licking up from the burn flare
      const tongueCount = 8;
      for (let t = 0; t < tongueCount; t++) {
        const spread = (t / (tongueCount - 1) - 0.5) * Math.min(rect.width * 0.85, 110);
        const angleOut = (t / tongueCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.3;
        flameParticles.push({
          x: x + spread * 0.72 + (Math.random() - 0.5) * 14,
          y: y + (Math.random() - 0.5) * 26 + 10,
          vx: Math.cos(angleOut) * (0.55 + Math.random() * 0.9),
          vy: -(1.25 + Math.random() * 1.85),
          buoyancy: -0.0055 - Math.random() * 0.0035,
          drag: 0.982,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.009 + Math.random() * 0.005,
          swayAmp: 0.055 + Math.random() * 0.04,
          rot: (Math.random() - 0.5) * 0.35,
          rotSpeed: (Math.random() - 0.5) * 0.0012,
          width: 26 + Math.random() * 20,
          height: 54 + Math.random() * 44,
          life: 0,
          maxLife: 480 + Math.random() * 340,
          alpha: 0.82 + Math.random() * 0.16,
          additive: t % 3 === 0,
        });
      }

      // Billowing dark indigo/violet smoke puffs framing the cyan core on light UI
      for (let s = 0; s < 6; s++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 0.6 + Math.random() * 1.6;
        smokeParticles.push({
          x: x + Math.cos(a) * 12,
          y: y + Math.sin(a) * 12,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.75,
          drag: 0.968,
          buoyancy: -0.0022,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.0022,
          sizeStart: 28 + Math.random() * 22,
          sizeEnd: 78 + Math.random() * 44,
          life: 0,
          maxLife: 540 + Math.random() * 360,
          alpha: 0.44 + Math.random() * 0.22,
        });
      }

      // Drifting cyan embers & spirit motes erupting radially with upward buoyancy
      for (let m = 0; m < 16; m++) {
        const a = (m / 16) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        const spd = 1.4 + Math.random() * 3.4;
        motes.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.9,
          drag: 0.966,
          buoyancy: -0.0038 - Math.random() * 0.0025,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.01 + Math.random() * 0.006,
          swayAmp: 0.08 + Math.random() * 0.06,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.008,
          size: 10 + Math.random() * 14,
          life: 0,
          maxLife: 520 + Math.random() * 460,
          isCyan: m % 3 !== 0,
          trail: [{ x, y }],
        });
      }
    };

    let rafId = 0;
    const startTs = performance.now();
    let lastTs = startTs;
    let lastOriginSmokeTs = 0;
    let lastCardEmberTs = 0;

    const renderFrame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(50, Math.max(4, now - lastTs));
      lastTs = now;

      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        return;
      }

      // ---------------------------------------------------------------------
      // Backdrop: Eerie twilight-indigo dim (light-UI contrast foundation)
      // ---------------------------------------------------------------------
      const dimIn = easeOutCubic(clamp01(elapsed / 220));
      const dimOut = elapsed > durationMs - 420 ? clamp01((durationMs - elapsed) / 420) : 1;
      const dimAlpha = 0.28 * dimIn * dimOut;

      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(15, 16, 42, ${dimAlpha.toFixed(3)})`;
        ctx.fillRect(0, 0, width, height);

        // Focused spectral vignette centered softly around the caster -> targets axis
        const vig = ctx.createRadialGradient(
          width * 0.5,
          height * 0.5,
          Math.min(width, height) * 0.24,
          width * 0.5,
          height * 0.5,
          Math.hypot(width, height) * 0.58
        );
        vig.addColorStop(0.0, 'rgba(30, 27, 75, 0)');
        vig.addColorStop(1.0, `rgba(12, 10, 34, ${(dimAlpha * 0.95).toFixed(3)})`);
        ctx.fillStyle = vig;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 1: Origin Summoning Rune & Swirling Spirit Aura (0 - 440ms)
      // ---------------------------------------------------------------------
      if (elapsed < 460) {
        const chargeP = clamp01(elapsed / 250);
        const fadeOut = elapsed > 280 ? clamp01(1 - (elapsed - 280) / 180) : 1;
        const originRingSize = lerp(84, 178, easeOutCubic(chargeP));

        // Base dark indigo halo for crisp light-UI contrast
        drawRotatedCentered(
          ctx,
          sprites.spectralHalo,
          origin.x,
          origin.y,
          originRingSize * 1.45,
          originRingSize * 1.45,
          0,
          0.72 * fadeOut
        );

        // Mystic rotating summoning rune ring
        drawRotatedCentered(
          ctx,
          sprites.runeRing,
          origin.x,
          origin.y,
          originRingSize * 1.15,
          originRingSize * 1.15,
          elapsed * 0.0024,
          0.86 * fadeOut * chargeP
        );

        // Subtle counter-rotating inner rune ring
        drawRotatedCentered(
          ctx,
          sprites.runeRing,
          origin.x,
          origin.y,
          originRingSize * 0.72,
          originRingSize * 0.72,
          -elapsed * 0.0038,
          0.55 * fadeOut * chargeP
        );

        // Inward spiraling spirit wisps gathering into the fox-fire ring
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const sw of chargeSwirls) {
          const r = Math.max(12, sw.startRadius * (1 - chargeP * sw.pullFactor));
          const a = sw.angle + chargeP * sw.swirlSpeed;
          const sx = origin.x + Math.cos(a) * r;
          const sy = origin.y + Math.sin(a) * r * 0.72;
          const sz = sw.size * (0.6 + 0.45 * chargeP);
          ctx.globalAlpha = (0.35 + 0.55 * chargeP) * fadeOut;
          ctx.drawImage(
            sw.isCyan ? sprites.wispCore : sprites.spiritMote,
            sx - sz * 0.5,
            sy - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();

        // Ambient curling smoke around caster
        if (elapsed - lastOriginSmokeTs > 42 && elapsed < 360) {
          lastOriginSmokeTs = elapsed;
          const sa = Math.random() * Math.PI * 2;
          smokeParticles.push({
            x: origin.x + Math.cos(sa) * 58,
            y: origin.y + Math.sin(sa) * 36,
            vx: Math.cos(sa) * 0.35,
            vy: -0.55 - Math.random() * 0.5,
            drag: 0.975,
            buoyancy: -0.0018,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.002,
            sizeStart: 24,
            sizeEnd: 62,
            life: 0,
            maxLife: 460 + Math.random() * 200,
            alpha: 0.38,
          });
        }
      }

      // ---------------------------------------------------------------------
      // Update & Render Expanding Rune Shockwaves / Spectral Burn Flares
      // ---------------------------------------------------------------------
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          shockwaves.splice(i, 1);
          continue;
        }
        const p = sw.life / sw.maxLife;
        const eased = easeOutQuint(p);
        const size = lerp(sw.startSize, sw.endSize, eased);
        const fade = Math.pow(1 - p, 1.55);
        sw.rot += sw.rotSpeed * dt;

        // Spectral scorch flare stamped behind the rune rings (source-over contrast)
        if (sw.ringCount >= 2) {
          drawRotatedCentered(
            ctx,
            sprites.burnScorch,
            sw.x,
            sw.y,
            size * 0.92,
            size * 0.92,
            sw.rot * 0.4,
            0.78 * fade
          );
        }

        // Primary mystic rune ring
        drawRotatedCentered(
          ctx,
          sprites.runeRing,
          sw.x,
          sw.y,
          size,
          size,
          sw.rot,
          (sw.isPrimary ? 0.94 : 0.72) * fade
        );

        // Counter-rotating inner additive rune ring
        if (sw.ringCount >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawRotatedCentered(
            ctx,
            sprites.runeRing,
            sw.x,
            sw.y,
            size * 0.68,
            size * 0.68,
            -sw.rot * 1.45,
            0.66 * fade
          );
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Update & Render Dark Indigo Smoke Puffs (source-over, BEFORE lighter)
      // ---------------------------------------------------------------------
      for (let i = smokeParticles.length - 1; i >= 0; i--) {
        const sp = smokeParticles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          smokeParticles.splice(i, 1);
          continue;
        }
        sp.vx *= sp.drag;
        sp.vy = sp.vy * sp.drag + sp.buoyancy * dt;
        sp.x += sp.vx * (dt / 16.67);
        sp.y += sp.vy * (dt / 16.67);
        sp.rot += sp.rotSpeed * dt;

        const p = sp.life / sp.maxLife;
        const size = lerp(sp.sizeStart, sp.sizeEnd, easeOutCubic(p));
        const alpha = sp.alpha * Math.sin(p * Math.PI);
        drawRotatedCentered(ctx, sprites.smokeWisp, sp.x, sp.y, size, size, sp.rot, alpha);
      }

      // ---------------------------------------------------------------------
      // Update & Render Spectral Wisp Orbs (Angle 1 Orbit -> Angle 2 Bezier)
      // ---------------------------------------------------------------------
      for (const wisp of wisps) {
        wisp.prevX = wisp.x;
        wisp.prevY = wisp.y;

        if (elapsed < wisp.launchAt) {
          // Orbit gracefully in a tilted mystic ring around origin
          const curAngle = wisp.orbitAngle + elapsed * wisp.orbitSpeed;
          const materialize = easeOutCubic(clamp01((elapsed - wisp.id * 16) / 150));
          const bob = Math.sin(elapsed * 0.012 + wisp.flickerPhase) * 6;
          wisp.x = origin.x + Math.cos(curAngle) * wisp.orbitRadiusX * materialize;
          wisp.y = origin.y + Math.sin(curAngle) * wisp.orbitRadiusY * materialize + bob;

          if (elapsed - wisp.lastEmitTs > 55 && materialize > 0.4) {
            wisp.lastEmitTs = elapsed;
            motes.push({
              x: wisp.x + (Math.random() - 0.5) * 10,
              y: wisp.y + (Math.random() - 0.5) * 10,
              vx: (Math.random() - 0.5) * 0.7,
              vy: -0.7 - Math.random() * 0.8,
              drag: 0.975,
              buoyancy: -0.0025,
              swayPhase: Math.random() * Math.PI * 2,
              swayFreq: 0.011,
              swayAmp: 0.05,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.006,
              size: 8 + Math.random() * 7,
              life: 0,
              maxLife: 320 + Math.random() * 180,
              isCyan: Math.random() > 0.35,
              trail: [],
            });
          }
        } else if (!wisp.impacted) {
          // Initialize graceful swirling cubic-Bezier control points on peel-off
          if (!wisp.launched) {
            wisp.launched = true;
            wisp.p0 = { x: wisp.x, y: wisp.y };
            const dx = wisp.targetCenter.x - wisp.p0.x;
            const dy = wisp.targetCenter.y - wisp.p0.y;
            const dist = Math.max(80, Math.hypot(dx, dy));
            const nx = -dy / dist;
            const ny = dx / dist;
            // Alternate left/right sweeping arcs for an enchanting fox-fire barrage
            const side = wisp.id % 2 === 0 ? 1 : -1;
            const swing1 = Math.min(200, Math.max(76, dist * 0.38)) * side;
            const swing2 = Math.min(165, Math.max(58, dist * 0.28)) * -side * 0.75;

            wisp.p1 = {
              x: wisp.p0.x + dx * 0.28 + nx * swing1,
              y: wisp.p0.y + dy * 0.28 + ny * swing1 - 36,
            };
            wisp.p2 = {
              x: wisp.p0.x + dx * 0.72 + nx * swing2,
              y: wisp.p0.y + dy * 0.72 + ny * swing2 - 18,
            };
            wisp.p3 = { x: wisp.targetCenter.x, y: wisp.targetCenter.y };
          }

          const rawT = clamp01((elapsed - wisp.launchAt) / wisp.flightDur);
          const easedT = easeInOutQuad(rawT);
          const pos = evalCubicBezier(wisp.p0, wisp.p1, wisp.p2, wisp.p3, easedT);
          wisp.x = pos.x;
          wisp.y = pos.y;

          // Record curved trail points
          wisp.trail.push({ x: wisp.x, y: wisp.y, age: 0 });
          if (wisp.trail.length > 20) wisp.trail.shift();

          // Emit trailing ghost smoke & cyan spirit motes along the Bezier path
          if (elapsed - wisp.lastEmitTs > 22) {
            wisp.lastEmitTs = elapsed;
            smokeParticles.push({
              x: wisp.x + (Math.random() - 0.5) * 10,
              y: wisp.y + (Math.random() - 0.5) * 10,
              vx: (Math.random() - 0.5) * 0.45,
              vy: -0.35 - Math.random() * 0.45,
              drag: 0.96,
              buoyancy: -0.0018,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.0028,
              sizeStart: 18 + Math.random() * 10,
              sizeEnd: 46 + Math.random() * 18,
              life: 0,
              maxLife: 340 + Math.random() * 180,
              alpha: 0.36,
            });
            motes.push({
              x: wisp.x + (Math.random() - 0.5) * 14,
              y: wisp.y + (Math.random() - 0.5) * 14,
              vx: (wisp.prevX - wisp.x) * 0.08 + (Math.random() - 0.5) * 0.9,
              vy: (wisp.prevY - wisp.y) * 0.08 - 0.55 - Math.random() * 0.65,
              drag: 0.97,
              buoyancy: -0.0028,
              swayPhase: Math.random() * Math.PI * 2,
              swayFreq: 0.012,
              swayAmp: 0.06,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.009,
              size: 9 + Math.random() * 9,
              life: 0,
              maxLife: 320 + Math.random() * 240,
              isCyan: Math.random() > 0.25,
              trail: [],
            });
          }

          if (rawT >= 1) {
            wisp.impacted = true;
            spawnImpactClimax(wisp);
          }
        }

        // Age trail points even after impact so tails gracefully dissolve
        for (let tIdx = wisp.trail.length - 1; tIdx >= 0; tIdx--) {
          wisp.trail[tIdx].age += dt;
          if (wisp.trail[tIdx].age > 260) {
            wisp.trail.splice(tIdx, 1);
          }
        }

        // Draw ribbon trail: dark royal-violet outer stroke first, then lighter cyan core
        if (wisp.trail.length >= 2) {
          ctx.save();
          ctx.lineCap = 'round';
          ctx.lineJoin = 'round';
          for (let i = 1; i < wisp.trail.length; i++) {
            const a = wisp.trail[i - 1];
            const b = wisp.trail[i];
            const segT = i / wisp.trail.length;
            const ageFade = clamp01(1 - b.age / 260);
            const alpha = segT * ageFade;
            if (alpha <= 0.02) continue;

            // Source-over royal violet outer wake for light-UI readability
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(76, 29, 149, ${(0.56 * alpha).toFixed(3)})`;
            ctx.lineWidth = 14 * segT;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();

            // Lighter cyan spectral center stream
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(103, 232, 249, ${(0.68 * alpha).toFixed(3)})`;
            ctx.lineWidth = 5.5 * segT;
            ctx.beginPath();
            ctx.moveTo(a.x, a.y);
            ctx.lineTo(b.x, b.y);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Render active fox-fire wisp orb
        if (!wisp.impacted) {
          const appear = wisp.launched ? 1 : easeOutCubic(clamp01((elapsed - wisp.id * 16) / 140));
          const flicker = 0.92 + Math.sin(elapsed * wisp.flickerFreq + wisp.flickerPhase) * 0.12;
          const sz = wisp.size * appear * flicker;
          const vx = wisp.x - wisp.prevX;
          const vy = wisp.y - wisp.prevY;
          const tilt = wisp.launched
            ? clamp01(Math.hypot(vx, vy) / 18) * Math.atan2(vx, -Math.max(4, Math.abs(vy))) * 0.55
            : Math.sin(elapsed * 0.01 + wisp.flickerPhase) * 0.16;

          // Layer 1: Dark indigo-teal halo (source-over)
          drawRotatedCentered(ctx, sprites.spectralHalo, wisp.x, wisp.y, sz * 1.9, sz * 1.9, 0, 0.72 * appear);

          // Layer 2: Sculpted royal-violet/cyan teardrop body (source-over)
          drawRotatedCentered(
            ctx,
            sprites.foxFireTeardrop,
            wisp.x,
            wisp.y - sz * 0.14,
            sz * 1.05,
            sz * 1.42,
            tilt,
            0.96 * appear
          );

          // Layer 3: Incandescent bluish-white inner core ('lighter')
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          drawRotatedCentered(ctx, sprites.wispCore, wisp.x, wisp.y, sz * 1.08, sz * 1.08, 0, 0.90 * appear);
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Subtle Lingering Ghost-Burn Flicker on Struck Cards (500 - 1150ms)
      // ---------------------------------------------------------------------
      if (elapsed > 480 && elapsed < 1180 && elapsed - lastCardEmberTs > 68) {
        lastCardEmberTs = elapsed;
        for (const rect of effectiveRects) {
          const rx = rect.x + rect.width * (0.15 + Math.random() * 0.70);
          const ry = rect.y + rect.height * (0.25 + Math.random() * 0.60);
          flameParticles.push({
            x: rx,
            y: ry,
            vx: (Math.random() - 0.5) * 0.55,
            vy: -0.95 - Math.random() * 1.1,
            buoyancy: -0.0042,
            drag: 0.985,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 0.011,
            swayAmp: 0.045,
            rot: (Math.random() - 0.5) * 0.28,
            rotSpeed: (Math.random() - 0.5) * 0.001,
            width: 18 + Math.random() * 14,
            height: 36 + Math.random() * 28,
            life: 0,
            maxLife: 340 + Math.random() * 200,
            alpha: 0.66,
            additive: Math.random() > 0.6,
          });
        }
      }

      // ---------------------------------------------------------------------
      // Update & Render Rising Ethereal Ghost-Flame Tongues
      // ---------------------------------------------------------------------
      for (let i = flameParticles.length - 1; i >= 0; i--) {
        const fp = flameParticles[i];
        fp.life += dt;
        if (fp.life >= fp.maxLife) {
          flameParticles.splice(i, 1);
          continue;
        }
        fp.swayPhase += fp.swayFreq * dt;
        fp.vx = fp.vx * fp.drag + Math.sin(fp.swayPhase) * fp.swayAmp;
        fp.vy = fp.vy * fp.drag + fp.buoyancy * dt;
        fp.x += fp.vx * (dt / 16.67);
        fp.y += fp.vy * (dt / 16.67);
        fp.rot += fp.rotSpeed * dt;

        const p = fp.life / fp.maxLife;
        const grow = p < 0.2 ? easeOutCubic(p / 0.2) : 1 - (p - 0.2) * 0.35;
        const alpha = fp.alpha * (p < 0.16 ? p / 0.16 : Math.pow(1 - (p - 0.16) / 0.84, 1.35));

        ctx.save();
        if (fp.additive) ctx.globalCompositeOperation = 'lighter';
        drawTongueAnchored(
          ctx,
          sprites.ghostTongue,
          fp.x,
          fp.y,
          fp.width * grow,
          fp.height * grow,
          fp.rot + Math.sin(fp.swayPhase) * 0.14,
          alpha
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update & Render Drifting Cyan Spirit Motes & Embers ('lighter')
      // ---------------------------------------------------------------------
      ctx.save();
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.swayPhase += m.swayFreq * dt;
        m.vx = m.vx * m.drag + Math.sin(m.swayPhase) * m.swayAmp;
        m.vy = m.vy * m.drag + m.buoyancy * dt;
        m.x += m.vx * (dt / 16.67);
        m.y += m.vy * (dt / 16.67);
        m.rot += m.rotSpeed * dt;

        if (m.trail.length > 0) {
          m.trail.push({ x: m.x, y: m.y });
          if (m.trail.length > 7) m.trail.shift();
        }

        const p = m.life / m.maxLife;
        const alpha = p < 0.14 ? p / 0.14 : Math.pow(1 - (p - 0.14) / 0.86, 1.45);
        const sz = m.size * (0.8 + Math.sin(p * Math.PI) * 0.35);

        // Short ember streak for burst motes
        if (m.trail.length >= 2) {
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = m.isCyan
            ? `rgba(103, 232, 249, ${(0.45 * alpha).toFixed(3)})`
            : `rgba(167, 139, 250, ${(0.42 * alpha).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, sz * 0.18);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let k = 1; k < m.trail.length; k++) {
            ctx.lineTo(m.trail[k].x, m.trail[k].y);
          }
          ctx.stroke();
        }

        // Subtle dark backing dot on cyan embers so they stay razor sharp on white UI
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.28 * alpha;
        ctx.drawImage(sprites.spectralHalo, m.x - sz * 0.72, m.y - sz * 0.72, sz * 1.44, sz * 1.44);

        // Bright spirit diamond / wisp core
        ctx.globalCompositeOperation = 'lighter';
        drawRotatedCentered(
          ctx,
          m.isCyan ? sprites.spiritMote : sprites.wispCore,
          m.x,
          m.y,
          sz * 1.25,
          sz * 1.25,
          m.rot,
          0.95 * alpha
        );
      }
      ctx.restore();

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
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
