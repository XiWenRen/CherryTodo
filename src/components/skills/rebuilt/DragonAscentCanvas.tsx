import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface AscentWisp {
  angle: number;
  radius: number;
  yOffset: number;
  riseSpeed: number;
  swirlSpeed: number;
  helix: 0 | 1;
  size: number;
  gold: boolean;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface CometParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  size: number;
  growth: number;
  life: number;
  maxLife: number;
  kind: 'cloud' | 'plume' | 'glow';
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  size: number;
  growth: number;
  alpha: number;
  emeraldTint: boolean;
  life: number;
  maxLife: number;
}

interface WindStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  len: number;
  width: number;
  gold: boolean;
  life: number;
  maxLife: number;
}

interface StarEmber {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  buoyancy: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  rot: number;
  rotSpeed: number;
  size: number;
  gold: boolean;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface GlyphRing {
  x: number;
  y: number;
  angle: number;
  tilt: number;
  radius: number;
  maxRadius: number;
  spin: number;
  spinSpeed: number;
  alpha: number;
  life: number;
  maxLife: number;
}

// ---------------------------------------------------------------------------
// Math Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInCubic(t: number): number {
  const c = clamp01(t);
  return c * c * c;
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function getTargetCenter(target: RectBox): Point {
  return {
    x: target.x + target.width * 0.5,
    y: target.y + target.height * 0.5,
  };
}

function getSecondaryAnchors(cardRects: RectBox[], target: RectBox, maxCount = 5): Point[] {
  const tc = getTargetCenter(target);
  const pts: Point[] = [];
  for (let i = 0; i < cardRects.length && pts.length < maxCount; i++) {
    const r = cardRects[i];
    if (r.width <= 0 || r.height <= 0) continue;
    const cx = r.x + r.width * 0.5;
    const cy = r.y + r.height * 0.5;
    const d = Math.hypot(cx - tc.x, cy - tc.y);
    if (d > 24) {
      pts.push({ x: cx, y: cy });
    }
  }
  return pts;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (8 sprites, zero external deps)
// ---------------------------------------------------------------------------
function createEmeraldGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(236, 253, 245, 0.98)');
  g.addColorStop(0.22, 'rgba(110, 231, 183, 0.86)');
  g.addColorStop(0.48, 'rgba(16, 185, 129, 0.52)');
  g.addColorStop(0.76, 'rgba(13, 148, 136, 0.22)');
  g.addColorStop(1, 'rgba(6, 78, 59, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createJadeGoldCoreSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 254, 240, 1)');
  g.addColorStop(0.2, 'rgba(253, 230, 138, 0.94)');
  g.addColorStop(0.46, 'rgba(52, 211, 153, 0.62)');
  g.addColorStop(0.78, 'rgba(5, 150, 105, 0.22)');
  g.addColorStop(1, 'rgba(4, 120, 87, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createEmeraldCloudSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.55, c1);
    g.addColorStop(1, 'rgba(2, 44, 34, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  drawLobe(size * 0.5, size * 0.54, size * 0.45, 'rgba(6, 78, 59, 0.78)', 'rgba(4, 47, 46, 0.44)');
  drawLobe(size * 0.34, size * 0.44, size * 0.31, 'rgba(13, 148, 136, 0.56)', 'rgba(6, 78, 59, 0.28)');
  drawLobe(size * 0.66, size * 0.42, size * 0.29, 'rgba(5, 150, 105, 0.54)', 'rgba(4, 47, 46, 0.26)');
  drawLobe(size * 0.48, size * 0.28, size * 0.26, 'rgba(16, 185, 129, 0.42)', 'rgba(6, 95, 70, 0.2)');
  return c;
}

function createDragonFlamePlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.45, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(5, 150, 105, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(size * 0.5, size * 0.53, size * 0.46, 'rgba(16, 185, 129, 0.88)', 'rgba(13, 148, 136, 0.64)', 'rgba(6, 78, 59, 0.2)');
  lobe(size * 0.35, size * 0.42, size * 0.3, 'rgba(52, 211, 153, 0.8)', 'rgba(5, 150, 105, 0.46)', 'rgba(6, 78, 59, 0.12)');
  lobe(size * 0.65, size * 0.4, size * 0.28, 'rgba(45, 212, 191, 0.72)', 'rgba(13, 148, 136, 0.44)', 'rgba(6, 78, 59, 0.1)');
  lobe(size * 0.48, size * 0.27, size * 0.22, 'rgba(250, 204, 21, 0.68)', 'rgba(52, 211, 153, 0.36)', 'rgba(16, 185, 129, 0.08)');
  lobe(size * 0.47, size * 0.55, size * 0.22, 'rgba(254, 249, 195, 0.94)', 'rgba(110, 231, 183, 0.76)', 'rgba(16, 185, 129, 0.22)');
  return c;
}

function createDarkSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const puff = (cx: number, cy: number, rad: number, a: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, `rgba(10, 28, 25, ${a})`);
    g.addColorStop(0.5, `rgba(15, 38, 34, ${a * 0.58})`);
    g.addColorStop(1, 'rgba(10, 22, 20, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  puff(size * 0.5, size * 0.5, size * 0.46, 0.72);
  puff(size * 0.36, size * 0.4, size * 0.3, 0.52);
  puff(size * 0.64, size * 0.44, size * 0.28, 0.48);
  puff(size * 0.52, size * 0.64, size * 0.28, 0.44);
  return c;
}

function createDraconicGlyphRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rOuter = size * 0.45;
  const rMid = size * 0.37;
  const rInner = size * 0.29;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft emerald ring wash
  const wash = ctx.createRadialGradient(0, 0, rInner * 0.78, 0, 0, rOuter * 1.08);
  wash.addColorStop(0, 'rgba(16, 185, 129, 0)');
  wash.addColorStop(0.55, 'rgba(52, 211, 153, 0.28)');
  wash.addColorStop(0.85, 'rgba(250, 204, 21, 0.2)');
  wash.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = wash;
  ctx.beginPath();
  ctx.arc(0, 0, rOuter * 1.08, 0, Math.PI * 2);
  ctx.fill();

  // Outer golden segmented arc
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.92)';
  ctx.lineWidth = size * 0.016;
  for (let i = 0; i < 6; i++) {
    const a0 = (i / 6) * Math.PI * 2 + 0.08;
    const a1 = a0 + (Math.PI * 2) / 6 - 0.16;
    ctx.beginPath();
    ctx.arc(0, 0, rOuter, a0, a1);
    ctx.stroke();
  }

  // Middle emerald solid ring
  ctx.strokeStyle = 'rgba(110, 231, 183, 0.9)';
  ctx.lineWidth = size * 0.012;
  ctx.beginPath();
  ctx.arc(0, 0, rMid, 0, Math.PI * 2);
  ctx.stroke();

  // Inner sharp white-gold ring
  ctx.strokeStyle = 'rgba(254, 249, 195, 0.78)';
  ctx.lineWidth = size * 0.008;
  ctx.beginPath();
  ctx.arc(0, 0, rInner, 0, Math.PI * 2);
  ctx.stroke();

  // Radial ancient ticks & Rayquaza diamond rune motifs
  const runeCount = 12;
  for (let i = 0; i < runeCount; i++) {
    const a = (i / runeCount) * Math.PI * 2;
    ctx.save();
    ctx.rotate(a);

    // Tick between inner and mid
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(253, 224, 71, 0.92)' : 'rgba(52, 211, 153, 0.75)';
    ctx.lineWidth = size * (i % 2 === 0 ? 0.012 : 0.008);
    ctx.beginPath();
    ctx.moveTo(rInner, 0);
    ctx.lineTo(rMid, 0);
    ctx.stroke();

    // Diamond chevron glyph between mid and outer on major nodes
    if (i % 3 === 0) {
      const dm = (rMid + rOuter) * 0.5;
      const dSize = size * 0.028;
      ctx.fillStyle = 'rgba(254, 240, 138, 0.96)';
      ctx.beginPath();
      ctx.moveTo(dm + dSize, 0);
      ctx.lineTo(dm, -dSize * 0.6);
      ctx.lineTo(dm - dSize, 0);
      ctx.lineTo(dm, dSize * 0.6);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.fillStyle = 'rgba(110, 231, 183, 0.8)';
      ctx.beginPath();
      ctx.arc((rMid + rOuter) * 0.5, 0, size * 0.01, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  ctx.restore();
  return c;
}

function createStarSparkSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;

  const halo = ctx.createRadialGradient(r, r, 0, r, r, r);
  halo.addColorStop(0, 'rgba(255, 255, 240, 1)');
  halo.addColorStop(0.22, 'rgba(253, 224, 71, 0.86)');
  halo.addColorStop(0.5, 'rgba(52, 211, 153, 0.42)');
  halo.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);
  const drawSpike = (len: number, w: number, rot: number, color: string) => {
    ctx.save();
    ctx.rotate(rot);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(len, 0);
    ctx.lineTo(0, w);
    ctx.lineTo(-len, 0);
    ctx.lineTo(0, -w);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  drawSpike(r * 0.94, r * 0.14, 0, 'rgba(255, 255, 245, 0.95)');
  drawSpike(r * 0.94, r * 0.14, Math.PI * 0.5, 'rgba(255, 255, 245, 0.95)');
  drawSpike(r * 0.56, r * 0.09, Math.PI * 0.25, 'rgba(110, 231, 183, 0.85)');
  drawSpike(r * 0.56, r * 0.09, -Math.PI * 0.25, 'rgba(253, 224, 71, 0.85)');
  ctx.restore();
  return c;
}

function createWindRibbonSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const g = ctx.createLinearGradient(0, 0, width, 0);
  g.addColorStop(0, 'rgba(16, 185, 129, 0)');
  g.addColorStop(0.28, 'rgba(52, 211, 153, 0.65)');
  g.addColorStop(0.68, 'rgba(236, 253, 245, 0.95)');
  g.addColorStop(0.88, 'rgba(253, 224, 71, 0.85)');
  g.addColorStop(1, 'rgba(253, 224, 71, 0)');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(0, height * 0.5);
  ctx.quadraticCurveTo(width * 0.5, height * 0.08, width, height * 0.5);
  ctx.quadraticCurveTo(width * 0.5, height * 0.92, 0, height * 0.5);
  ctx.closePath();
  ctx.fill();
  return c;
}

// ---------------------------------------------------------------------------
// Local Draw Helpers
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
  if (alpha <= 0.005 || w <= 0.5 || h <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawGlyphRing(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  ring: GlyphRing
) {
  const p = clamp01(ring.life / ring.maxLife);
  const fade = Math.sin(p * Math.PI);
  const a = ring.alpha * Math.pow(fade, 0.65);
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  ctx.translate(ring.x, ring.y);
  ctx.rotate(ring.angle);
  ctx.scale(ring.tilt, 1);
  ctx.rotate(ring.spin);
  const d = ring.radius * 2;
  ctx.drawImage(sprite, -ring.radius, -ring.radius, d, d);
  ctx.restore();
}

function drawDragonHead(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number,
  scale: number,
  alpha: number,
  emeraldGlow: HTMLCanvasElement,
  goldCore: HTMLCanvasElement
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);

  // Back halo
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.78;
  const hs = 140 * scale;
  ctx.drawImage(emeraldGlow, -hs * 0.55, -hs * 0.5, hs, hs);

  // Dark obsidian-emerald body silhouette for bold Light-UI legibility
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha * 0.92;
  ctx.fillStyle = '#064e3b';
  ctx.beginPath();
  ctx.moveTo(46 * scale, 0);
  ctx.quadraticCurveTo(18 * scale, -22 * scale, -26 * scale, -20 * scale);
  ctx.lineTo(-54 * scale, -40 * scale); // upper horn crest
  ctx.lineTo(-32 * scale, -10 * scale);
  ctx.lineTo(-44 * scale, 0);
  ctx.lineTo(-32 * scale, 10 * scale);
  ctx.lineTo(-54 * scale, 40 * scale); // lower horn crest
  ctx.lineTo(-26 * scale, 20 * scale);
  ctx.quadraticCurveTo(18 * scale, 22 * scale, 46 * scale, 0);
  ctx.closePath();
  ctx.fill();

  // Jade armor edge
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.95)';
  ctx.lineWidth = 3.2 * scale;
  ctx.stroke();

  // Sweeping gold Rayquaza whisker/horn arcs
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.95)';
  ctx.lineWidth = 3.6 * scale;
  ctx.beginPath();
  ctx.moveTo(14 * scale, -14 * scale);
  ctx.quadraticCurveTo(-18 * scale, -34 * scale, -66 * scale, -44 * scale);
  ctx.moveTo(14 * scale, 14 * scale);
  ctx.quadraticCurveTo(-18 * scale, 34 * scale, -66 * scale, 44 * scale);
  ctx.stroke();

  // Luminous emerald-gold snout core
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = alpha * 0.95;
  const cs = 84 * scale;
  ctx.drawImage(goldCore, -cs * 0.3, -cs * 0.5, cs, cs);

  // Fierce blazing golden eyes
  ctx.fillStyle = 'rgba(255, 251, 235, 0.98)';
  ctx.beginPath();
  ctx.moveTo(18 * scale, -7 * scale);
  ctx.lineTo(2 * scale, -12 * scale);
  ctx.lineTo(6 * scale, -5 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(18 * scale, 7 * scale);
  ctx.lineTo(2 * scale, 12 * scale);
  ctx.lineTo(6 * scale, 5 * scale);
  ctx.closePath();
  ctx.fill();

  // Speed prow spearhead
  const prow = ctx.createLinearGradient(58 * scale, 0, -28 * scale, 0);
  prow.addColorStop(0, 'rgba(255, 255, 240, 0.98)');
  prow.addColorStop(0.38, 'rgba(253, 224, 71, 0.88)');
  prow.addColorStop(0.75, 'rgba(16, 185, 129, 0.45)');
  prow.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = prow;
  ctx.beginPath();
  ctx.moveTo(64 * scale, 0);
  ctx.lineTo(0, -18 * scale);
  ctx.lineTo(-28 * scale, 0);
  ctx.lineTo(0, 18 * scale);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const DragonAscentCanvas: React.FC<SkillCanvasProps> = ({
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
    let vw = window.innerWidth;
    let vh = window.innerHeight;

    const resize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(vw * dpr));
      canvas.height = Math.max(1, Math.floor(vh * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 8 procedural offscreen sprites
    const emeraldGlow = createEmeraldGlowSprite(128);
    const goldCore = createJadeGoldCoreSprite(128);
    const emeraldCloud = createEmeraldCloudSprite(160);
    const dragonPlume = createDragonFlamePlumeSprite(140);
    const darkSmoke = createDarkSmokeSprite(140);
    const glyphRingSprite = createDraconicGlyphRingSprite(256);
    const starSpark = createStarSparkSprite(64);
    const windRibbon = createWindRibbonSprite(180, 44);

    // Spatial setup
    const tc = getTargetCenter(target);
    const secondaryAnchors = getSecondaryAnchors(cardRects, target, 5);
    const tScale = durationMs / 1480;

    // Diagonal dive start from upper sky opposite target side for cinematic sweep
    const fromRight = origin.x >= tc.x;
    const diveStart: Point = {
      x: clamp01((fromRight ? tc.x + Math.max(280, vw * 0.34) : tc.x - Math.max(280, vw * 0.34)) / vw) * vw,
      y: -Math.max(140, vh * 0.16),
    };
    // Overshoot slightly past target so comet plunges straight through
    const dxDive = tc.x - diveStart.x;
    const dyDive = tc.y - diveStart.y;
    const diveLen = Math.max(1, Math.hypot(dxDive, dyDive));
    const duX = dxDive / diveLen;
    const duY = dyDive / diveLen;
    const dpX = -duY;
    const dpY = duX;
    const diveAngle = Math.atan2(duY, duX);
    const diveEnd: Point = {
      x: tc.x + duX * 190,
      y: tc.y + duY * 190,
    };

    // Stateful physics arrays
    const ascentWisps: AscentWisp[] = [];
    const cometParticles: CometParticle[] = [];
    const smokePuffs: SmokePuff[] = [];
    const windStreaks: WindStreak[] = [];
    const starEmbers: StarEmber[] = [];
    const glyphRings: GlyphRing[] = [];

    // Seed initial twin-helix ascent wisps
    for (let i = 0; i < 30; i++) {
      const helix = (i % 2) as 0 | 1;
      ascentWisps.push({
        angle: helix * Math.PI + (i / 30) * Math.PI * 3.5,
        radius: 26 + Math.random() * 44,
        yOffset: (Math.random() - 0.5) * 40,
        riseSpeed: 0.48 + Math.random() * 0.58,
        swirlSpeed: 0.009 + Math.random() * 0.008,
        helix,
        size: 20 + Math.random() * 24,
        gold: i % 3 === 0,
        life: 0,
        maxLife: 340 + Math.random() * 220,
        trail: [],
      });
    }

    // Track one-shot milestones
    let ascentRingSpawned = false;
    let diveRingsSpawned = false;
    let impactTriggered = false;
    let lastCometEmit = 0;
    let lastWindEmit = 0;
    let lastFrameTs = performance.now();
    const startTs = lastFrameTs;
    let rafId = 0;

    const triggerImpact = () => {
      if (impactTriggered) return;
      impactTriggered = true;

      // Giant impact glyph rings
      glyphRings.push({
        x: tc.x,
        y: tc.y,
        angle: diveAngle,
        tilt: 0.88,
        radius: 36,
        maxRadius: Math.max(210, Math.min(vw, vh) * 0.34),
        spin: 0,
        spinSpeed: 0.0028,
        alpha: 0.96,
        life: 0,
        maxLife: 620,
      });
      glyphRings.push({
        x: tc.x,
        y: tc.y,
        angle: -0.22,
        tilt: 1.0,
        radius: 24,
        maxRadius: Math.max(270, Math.min(vw, vh) * 0.42),
        spin: 0.5,
        spinSpeed: -0.0022,
        alpha: 0.78,
        life: 0,
        maxLife: 760,
      });

      // Heavy billowing dark & emerald storm smoke
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const spd = 0.14 + Math.random() * 0.38;
        smokePuffs.push({
          x: tc.x + Math.cos(ang) * (10 + Math.random() * 26),
          y: tc.y + Math.sin(ang) * (10 + Math.random() * 22),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.04,
          drag: 0.955,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.0025,
          size: 72 + Math.random() * 68,
          growth: 0.12 + Math.random() * 0.14,
          alpha: 0.52 + Math.random() * 0.28,
          emeraldTint: i % 2 === 0,
          life: 0,
          maxLife: 620 + Math.random() * 340,
        });
      }

      // Radial sonic wind streaks bursting out of target
      for (let i = 0; i < 24; i++) {
        const ang = (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.14;
        const spd = 0.58 + Math.random() * 0.78;
        windStreaks.push({
          x: tc.x + Math.cos(ang) * 18,
          y: tc.y + Math.sin(ang) * 18,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          angle: ang,
          len: 95 + Math.random() * 145,
          width: 14 + Math.random() * 16,
          gold: i % 3 === 0,
          life: 0,
          maxLife: 320 + Math.random() * 210,
        });
      }

      // Soaring emerald-gold star embers with swirl physics
      for (let i = 0; i < 42; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 0.12 + Math.random() * 0.48;
        starEmbers.push({
          x: tc.x + (Math.random() - 0.5) * 38,
          y: tc.y + (Math.random() - 0.5) * 38,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (0.08 + Math.random() * 0.18),
          drag: 0.968,
          buoyancy: -0.00022 - Math.random() * 0.00028,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.008 + Math.random() * 0.008,
          swirlAmp: 0.02 + Math.random() * 0.03,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.007,
          size: 16 + Math.random() * 24,
          gold: i % 2 === 0,
          life: 0,
          maxLife: 560 + Math.random() * 380,
          trail: [],
        });
      }

      // Secondary anchor impact puffs
      for (const anchor of secondaryAnchors) {
        for (let k = 0; k < 5; k++) {
          const ang = Math.random() * Math.PI * 2;
          const spd = 0.14 + Math.random() * 0.24;
          starEmbers.push({
            x: anchor.x,
            y: anchor.y,
            vx: Math.cos(ang) * spd,
            vy: Math.sin(ang) * spd - 0.06,
            drag: 0.96,
            buoyancy: -0.00018,
            swirlPhase: Math.random() * Math.PI * 2,
            swirlFreq: 0.009,
            swirlAmp: 0.018,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.006,
            size: 14 + Math.random() * 14,
            gold: k % 2 === 0,
            life: 0,
            maxLife: 420 + Math.random() * 220,
            trail: [],
          });
        }
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(40, Math.max(8, now - lastFrameTs));
      lastFrameTs = now;
      const elapsedRaw = now - startTs;
      const elapsed = elapsedRaw / tScale;

      if (elapsedRaw >= durationMs) {
        ctx.clearRect(0, 0, vw, vh);
        return;
      }

      ctx.clearRect(0, 0, vw, vh);

      // Camera shake around impact climax (560 - 940ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= 560 && elapsed <= 960) {
        const sp = 1 - (elapsed - 560) / 400;
        const mag = 16 * sp * sp;
        shakeX = (Math.sin(elapsed * 0.19) * 0.65 + (Math.random() - 0.5) * 0.7) * mag;
        shakeY = (Math.cos(elapsed * 0.23) * 0.65 + (Math.random() - 0.5) * 0.7) * mag;
      } else if (elapsed >= 120 && elapsed <= 380) {
        const chargeMag = 3.2 * Math.sin(((elapsed - 120) / 260) * Math.PI);
        shakeX = (Math.random() - 0.5) * chargeMag;
        shakeY = (Math.random() - 0.5) * chargeMag;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // -------------------------------------------------------------------
      // 0. Dramatic Forest-Obsidian Sky Dim (source-over for Light UI pop)
      // -------------------------------------------------------------------
      let dimAlpha = 0;
      if (elapsed < 190) {
        dimAlpha = easeOutCubic(elapsed / 190) * 0.62;
      } else if (elapsed < 900) {
        dimAlpha = 0.62;
      } else {
        dimAlpha = 0.62 * (1 - easeInOutQuad((elapsed - 900) / 580));
      }

      if (dimAlpha > 0.005) {
        ctx.globalCompositeOperation = 'source-over';
        const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
        skyGrad.addColorStop(0, `rgba(2, 16, 14, ${dimAlpha * 1.12})`);
        skyGrad.addColorStop(0.52, `rgba(4, 24, 20, ${dimAlpha * 0.96})`);
        skyGrad.addColorStop(1, `rgba(6, 36, 29, ${dimAlpha * 0.78})`);
        ctx.fillStyle = skyGrad;
        ctx.fillRect(-30, -30, vw + 60, vh + 60);

        // Subtle atmospheric teal mist bands drifting diagonally
        const mistAlpha = dimAlpha * 0.22;
        const mistGrad = ctx.createRadialGradient(tc.x, tc.y * 0.45, 20, tc.x, tc.y * 0.45, Math.max(vw, vh) * 0.62);
        mistGrad.addColorStop(0, `rgba(13, 148, 136, ${mistAlpha})`);
        mistGrad.addColorStop(0.55, `rgba(6, 78, 59, ${mistAlpha * 0.55})`);
        mistGrad.addColorStop(1, 'rgba(2, 16, 14, 0)');
        ctx.fillStyle = mistGrad;
        ctx.fillRect(-30, -30, vw + 60, vh + 60);
      }

      // -------------------------------------------------------------------
      // Angle 1: Caster Charge & Stratosphere Ascent (0 - 440ms)
      // -------------------------------------------------------------------
      if (elapsed >= 0 && elapsed <= 460) {
        const pAsc = clamp01(elapsed / 380);
        const fadeAsc = elapsed > 300 ? clamp01(1 - (elapsed - 300) / 160) : 1;

        if (!ascentRingSpawned && elapsed > 30) {
          ascentRingSpawned = true;
          glyphRings.push({
            x: origin.x,
            y: origin.y + 8,
            angle: 0,
            tilt: 0.42,
            radius: 26,
            maxRadius: 128,
            spin: 0,
            spinSpeed: 0.0055,
            alpha: 0.9,
            life: 0,
            maxLife: 430,
          });
        }

        // Rising emerald-obsidian ground column into stratosphere
        const pillarH = Math.min(vh + 160, easeInCubic(pAsc * 1.15) * (vh + 220));
        const pillarW = lerp(74, 42, pAsc) * (0.75 + fadeAsc * 0.35);

        ctx.globalCompositeOperation = 'source-over';
        const darkCol = ctx.createLinearGradient(origin.x - pillarW, origin.y, origin.x + pillarW, origin.y);
        darkCol.addColorStop(0, 'rgba(2, 44, 34, 0)');
        darkCol.addColorStop(0.3, `rgba(4, 78, 59, ${0.46 * fadeAsc})`);
        darkCol.addColorStop(0.5, `rgba(13, 148, 136, ${0.58 * fadeAsc})`);
        darkCol.addColorStop(0.7, `rgba(4, 78, 59, ${0.46 * fadeAsc})`);
        darkCol.addColorStop(1, 'rgba(2, 44, 34, 0)');
        ctx.fillStyle = darkCol;
        ctx.fillRect(origin.x - pillarW, origin.y - pillarH, pillarW * 2, pillarH + 34);

        // Twin-helix emerald & gold draconic aura ribbons
        ctx.globalCompositeOperation = 'lighter';
        for (let h = 0; h < 2; h++) {
          ctx.beginPath();
          const steps = 38;
          for (let i = 0; i <= steps; i++) {
            const st = i / steps;
            const y = origin.y - st * pillarH;
            const rad = (24 + Math.sin(st * Math.PI) * 32) * (1 - st * 0.25);
            const theta = st * Math.PI * 5.2 - elapsed * 0.022 + h * Math.PI;
            const x = origin.x + Math.cos(theta) * rad;
            if (i === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.strokeStyle =
            h === 0
              ? `rgba(52, 211, 153, ${0.88 * fadeAsc})`
              : `rgba(253, 224, 71, ${0.86 * fadeAsc})`;
          ctx.lineWidth = h === 0 ? 7.5 : 4.2;
          ctx.lineCap = 'round';
          ctx.stroke();

          ctx.strokeStyle = `rgba(255, 255, 240, ${0.8 * fadeAsc})`;
          ctx.lineWidth = 1.6;
          ctx.stroke();
        }

        // Core launch glow at origin
        const oSz = 92 + pAsc * 64;
        ctx.globalAlpha = 0.9 * fadeAsc;
        ctx.drawImage(emeraldGlow, origin.x - oSz * 0.5, origin.y - oSz * 0.5, oSz, oSz);
        const cSz = 56 + pAsc * 36;
        ctx.globalAlpha = 0.92 * fadeAsc;
        ctx.drawImage(goldCore, origin.x - cSz * 0.5, origin.y - cSz * 0.5, cSz, cSz);

        // Update & draw swirling ascent wisps
        for (const w of ascentWisps) {
          w.life += dt;
          if (w.life > w.maxLife) continue;
          w.angle += w.swirlSpeed * dt;
          w.yOffset -= w.riseSpeed * dt;
          const x = origin.x + Math.cos(w.angle) * w.radius;
          const y = origin.y + w.yOffset;
          w.trail.push({ x, y });
          if (w.trail.length > 6) w.trail.shift();

          const wp = w.life / w.maxLife;
          const wa = Math.sin(wp * Math.PI) * fadeAsc;
          if (w.trail.length > 1) {
            ctx.beginPath();
            ctx.moveTo(w.trail[0].x, w.trail[0].y);
            for (let ti = 1; ti < w.trail.length; ti++) {
              ctx.lineTo(w.trail[ti].x, w.trail[ti].y);
            }
            ctx.strokeStyle = w.gold
              ? `rgba(253, 224, 71, ${0.56 * wa})`
              : `rgba(52, 211, 153, ${0.58 * wa})`;
            ctx.lineWidth = Math.max(1.5, w.size * 0.16);
            ctx.stroke();
          }

          ctx.globalAlpha = 0.92 * wa;
          const sp = w.gold ? goldCore : emeraldGlow;
          ctx.drawImage(sp, x - w.size * 0.5, y - w.size * 0.5, w.size, w.size);
        }

        // Apex ozone breach flash near upper dive entry
        if (elapsed >= 280) {
          const ap = clamp01((elapsed - 280) / 140);
          const flashA = Math.sin(ap * Math.PI) * 0.86;
          const ax = clamp01(diveStart.x / vw) * vw;
          const ay = Math.max(18, Math.min(vh * 0.16, 70));
          const asz = 160 + ap * 120;
          ctx.globalAlpha = flashA;
          ctx.drawImage(emeraldGlow, ax - asz * 0.5, ay - asz * 0.5, asz, asz);
          ctx.drawImage(goldCore, ax - asz * 0.32, ay - asz * 0.32, asz * 0.64, asz * 0.64);
        }
      }

      // -------------------------------------------------------------------
      // Angle 2: Serpentine Dragon Comet Dive (360 - 800ms)
      // -------------------------------------------------------------------
      if (elapsed >= 360 && elapsed <= 820) {
        if (!diveRingsSpawned) {
          diveRingsSpawned = true;
          for (let i = 0; i < 3; i++) {
            const rt = 0.24 + i * 0.24;
            glyphRings.push({
              x: lerp(diveStart.x, tc.x, rt),
              y: lerp(diveStart.y, tc.y, rt),
              angle: diveAngle,
              tilt: 0.36,
              radius: 58 + i * 18,
              maxRadius: 150 + i * 32,
              spin: i * 0.7,
              spinSpeed: (i % 2 === 0 ? 1 : -1) * 0.004,
              alpha: 0.86,
              life: 0,
              maxLife: 430,
            });
          }
        }

        // Comet head progress: hits tc at ~580ms, continues through diveEnd by ~760ms
        const diveP = clamp01((elapsed - 360) / 220);
        const easedHead = 0.25 * diveP + 0.75 * easeInCubic(diveP);
        const extraTail = elapsed > 580 ? clamp01((elapsed - 580) / 180) : 0;
        const headParam = easedHead + extraTail * 0.22;
        const bodyFade = elapsed > 660 ? clamp01(1 - (elapsed - 660) / 160) : 1;

        const evalCometPoint = (s: number): Point => {
          const bx = lerp(diveStart.x, diveEnd.x, s);
          const by = lerp(diveStart.y, diveEnd.y, s);
          const wave = Math.sin(s * Math.PI * 3.1 - elapsed * 0.018) * 34 * Math.sin(clamp01(s) * Math.PI);
          return { x: bx + dpX * wave, y: by + dpY * wave };
        };

        const headPt = evalCometPoint(Math.min(1.05, headParam));

        // Trigger impact right when comet strikes target
        if (elapsed >= 572 && !impactTriggered) {
          triggerImpact();
        }

        // Emit roaring trail clouds & embers along comet corridor
        if (elapsed - lastCometEmit > 16 && elapsed < 710) {
          lastCometEmit = elapsed;
          for (let k = 0; k < 3; k++) {
            const bt = Math.max(0.02, headParam - Math.random() * 0.36);
            const bp = evalCometPoint(bt);
            const spread = (Math.random() - 0.5) * 44;
            const kind: CometParticle['kind'] = k === 0 ? 'cloud' : k === 1 ? 'plume' : 'glow';
            cometParticles.push({
              x: bp.x + dpX * spread,
              y: bp.y + dpY * spread,
              vx: -duX * (0.08 + Math.random() * 0.14) + dpX * (Math.random() - 0.5) * 0.2,
              vy: -duY * (0.08 + Math.random() * 0.14) + dpY * (Math.random() - 0.5) * 0.2,
              drag: 0.96,
              rot: Math.random() * Math.PI * 2,
              rotSpeed: (Math.random() - 0.5) * 0.004,
              size: kind === 'cloud' ? 88 + Math.random() * 42 : kind === 'plume' ? 68 + Math.random() * 34 : 36 + Math.random() * 24,
              growth: kind === 'cloud' ? 0.14 : 0.07,
              life: 0,
              maxLife: kind === 'cloud' ? 380 : 290,
              kind,
              trail: [],
            });
          }
        }

        // Diagonal atmospheric sonic speed lines
        if (elapsed - lastWindEmit > 24 && elapsed < 660) {
          lastWindEmit = elapsed;
          for (let s = 0; s < 2; s++) {
            const offsetSide = (Math.random() - 0.5) * Math.max(vw, vh) * 0.55;
            windStreaks.push({
              x: diveStart.x + dpX * offsetSide - duX * 80,
              y: diveStart.y + dpY * offsetSide - duY * 80,
              vx: duX * (1.2 + Math.random() * 0.8),
              vy: duY * (1.2 + Math.random() * 0.8),
              angle: diveAngle,
              len: 140 + Math.random() * 190,
              width: 12 + Math.random() * 12,
              gold: Math.random() < 0.35,
              life: 0,
              maxLife: 240 + Math.random() * 120,
            });
          }
        }

        // Pass A: Deep source-over emerald-teal roaring flame clouds (Light UI contrast!)
        ctx.globalCompositeOperation = 'source-over';
        const segCount = 24;
        for (let i = 0; i < segCount; i++) {
          const frac = i / (segCount - 1);
          const s = Math.max(0, headParam - (1 - frac) * 0.68);
          if (s <= 0) continue;
          const pt = evalCometPoint(s);
          const taper = 0.42 + frac * 0.88;
          const cloudSz = 112 * taper;
          stampRotatedSprite(ctx, emeraldCloud, pt.x, pt.y, cloudSz, cloudSz, diveAngle + i * 0.4, 0.58 * bodyFade);
        }

        // Pass B: Luminous emerald-gold dragon flame plumes & spine
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < segCount; i++) {
          const frac = i / (segCount - 1);
          const s = Math.max(0, headParam - (1 - frac) * 0.68);
          if (s <= 0) continue;
          const pt = evalCometPoint(s);
          const taper = 0.35 + frac * 0.85;
          const plSz = 82 * taper;
          stampRotatedSprite(ctx, dragonPlume, pt.x, pt.y, plSz, plSz, diveAngle + Math.sin(elapsed * 0.03 + i) * 0.4, 0.72 * bodyFade);
        }

        // Golden draconic spine line running down the sinuous tail
        ctx.beginPath();
        let started = false;
        for (let i = 0; i <= 32; i++) {
          const frac = i / 32;
          const s = headParam - (1 - frac) * 0.66;
          if (s < 0) continue;
          const pt = evalCometPoint(s);
          if (!started) {
            ctx.moveTo(pt.x, pt.y);
            started = true;
          } else {
            ctx.lineTo(pt.x, pt.y);
          }
        }
        ctx.strokeStyle = `rgba(52, 211, 153, ${0.72 * bodyFade})`;
        ctx.lineWidth = 22;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.strokeStyle = `rgba(253, 224, 71, ${0.88 * bodyFade})`;
        ctx.lineWidth = 8.5;
        ctx.stroke();

        ctx.strokeStyle = `rgba(255, 255, 240, ${0.95 * bodyFade})`;
        ctx.lineWidth = 3.2;
        ctx.stroke();

        // Sculpted colossal serpentine dragon head at leading tip
        if (elapsed <= 740) {
          const prevPt = evalCometPoint(Math.min(1.03, Math.max(0, headParam - 0.03)));
          const localAngle = Math.atan2(headPt.y - prevPt.y, headPt.x - prevPt.x);
          drawDragonHead(ctx, headPt.x, headPt.y, localAngle, 1.38, bodyFade, emeraldGlow, goldCore);
        }
      }

      // -------------------------------------------------------------------
      // Stateful Particles: Comet Wake (clouds source-over first, then glow)
      // -------------------------------------------------------------------
      for (let i = cometParticles.length - 1; i >= 0; i--) {
        const p = cometParticles[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          cometParticles.splice(i, 1);
          continue;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.vx *= Math.pow(p.drag, dt / 16);
        p.vy *= Math.pow(p.drag, dt / 16);
        p.rot += p.rotSpeed * dt;
        p.size += p.growth * dt;
        const lifeP = p.life / p.maxLife;
        const a = Math.sin(lifeP * Math.PI) * (p.kind === 'cloud' ? 0.56 : 0.8);

        ctx.globalCompositeOperation = p.kind === 'cloud' ? 'source-over' : 'lighter';
        const sprite = p.kind === 'cloud' ? emeraldCloud : p.kind === 'plume' ? dragonPlume : goldCore;
        stampRotatedSprite(ctx, sprite, p.x, p.y, p.size, p.size, p.rot, a);
      }

      // -------------------------------------------------------------------
      // Stateful Particles: Heavy Impact Smoke (source-over)
      // -------------------------------------------------------------------
      ctx.globalCompositeOperation = 'source-over';
      for (let i = smokePuffs.length - 1; i >= 0; i--) {
        const sm = smokePuffs[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) {
          smokePuffs.splice(i, 1);
          continue;
        }
        sm.x += sm.vx * dt;
        sm.y += sm.vy * dt;
        sm.vx *= Math.pow(sm.drag, dt / 16);
        sm.vy *= Math.pow(sm.drag, dt / 16);
        sm.rot += sm.rotSpeed * dt;
        sm.size += sm.growth * dt;
        const lp = sm.life / sm.maxLife;
        const a = sm.alpha * Math.sin(lp * Math.PI);
        stampRotatedSprite(ctx, sm.emeraldTint ? emeraldCloud : darkSmoke, sm.x, sm.y, sm.size, sm.size, sm.rot, a);
      }

      // -------------------------------------------------------------------
      // Stateful Draconic Glyph Rings (lighter)
      // -------------------------------------------------------------------
      ctx.globalCompositeOperation = 'lighter';
      for (let i = glyphRings.length - 1; i >= 0; i--) {
        const gr = glyphRings[i];
        gr.life += dt;
        if (gr.life >= gr.maxLife) {
          glyphRings.splice(i, 1);
          continue;
        }
        const gp = easeOutCubic(gr.life / gr.maxLife);
        gr.radius = lerp(gr.radius, gr.maxRadius, Math.min(1, gp * 0.28 + 0.04));
        gr.spin += gr.spinSpeed * dt;
        drawGlyphRing(ctx, glyphRingSprite, gr);
      }

      // -------------------------------------------------------------------
      // Angle 3: Target Impact Detonation & Shockwaves (570 - 1150ms)
      // -------------------------------------------------------------------
      if (elapsed >= 570 && elapsed <= 1180) {
        const ip = clamp01((elapsed - 570) / 610);
        const burstFade = 1 - easeOutCubic(ip);

        // Sky-rending impact flash (brief & punchy)
        if (elapsed <= 740) {
          const fp = clamp01((elapsed - 570) / 170);
          const fa = (1 - easeOutCubic(fp)) * 0.44;
          ctx.globalCompositeOperation = 'lighter';
          const flash = ctx.createRadialGradient(tc.x, tc.y, 0, tc.x, tc.y, Math.max(vw, vh) * 0.72);
          flash.addColorStop(0, `rgba(255, 255, 245, ${fa})`);
          flash.addColorStop(0.28, `rgba(253, 224, 71, ${fa * 0.8})`);
          flash.addColorStop(0.62, `rgba(16, 185, 129, ${fa * 0.42})`);
          flash.addColorStop(1, 'rgba(6, 78, 59, 0)');
          ctx.fillStyle = flash;
          ctx.fillRect(-30, -30, vw + 60, vh + 60);
        }

        // Expanding sky-rending shockwave rings
        ctx.globalCompositeOperation = 'lighter';
        for (let r = 0; r < 3; r++) {
          const rp = clamp01((elapsed - 570 - r * 55) / 460);
          if (rp <= 0 || rp >= 1) continue;
          const rad = 28 + easeOutCubic(rp) * (240 + r * 95);
          const ra = (1 - rp) * (r === 0 ? 0.92 : 0.65);
          ctx.strokeStyle = r === 1 ? `rgba(253, 224, 71, ${ra})` : `rgba(52, 211, 153, ${ra})`;
          ctx.lineWidth = (1 - rp) * (18 - r * 4) + 2;
          ctx.beginPath();
          ctx.ellipse(tc.x, tc.y, rad, rad * 0.56, diveAngle * 0.2, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Detonation plume core
        const coreSz = (210 + easeOutCubic(ip) * 190) * (0.65 + burstFade * 0.4);
        stampRotatedSprite(ctx, dragonPlume, tc.x, tc.y, coreSz, coreSz, elapsed * 0.002, burstFade * 0.84);
        stampRotatedSprite(ctx, goldCore, tc.x, tc.y, coreSz * 0.72, coreSz * 0.72, 0, burstFade * 0.92);

        // Secondary card anchor emerald-gold flare bursts
        for (const anchor of secondaryAnchors) {
          const asz = 92 * (0.55 + burstFade * 0.45);
          ctx.globalAlpha = burstFade * 0.7;
          ctx.drawImage(emeraldGlow, anchor.x - asz * 0.5, anchor.y - asz * 0.5, asz, asz);
          ctx.drawImage(starSpark, anchor.x - asz * 0.35, anchor.y - asz * 0.35, asz * 0.7, asz * 0.7);
        }
      }

      // -------------------------------------------------------------------
      // Stateful Sonic Wind Streaks (lighter)
      // -------------------------------------------------------------------
      ctx.globalCompositeOperation = 'lighter';
      for (let i = windStreaks.length - 1; i >= 0; i--) {
        const ws = windStreaks[i];
        ws.life += dt;
        if (ws.life >= ws.maxLife) {
          windStreaks.splice(i, 1);
          continue;
        }
        ws.x += ws.vx * dt;
        ws.y += ws.vy * dt;
        const lp = ws.life / ws.maxLife;
        const a = Math.sin(lp * Math.PI) * (ws.gold ? 0.88 : 0.72);
        stampRotatedSprite(ctx, windRibbon, ws.x, ws.y, ws.len, ws.width, ws.angle, a);
      }

      // -------------------------------------------------------------------
      // Stateful Soaring Emerald-Gold Star Embers (lighter)
      // -------------------------------------------------------------------
      ctx.globalCompositeOperation = 'lighter';
      for (let i = starEmbers.length - 1; i >= 0; i--) {
        const em = starEmbers[i];
        em.life += dt;
        if (em.life >= em.maxLife) {
          starEmbers.splice(i, 1);
          continue;
        }
        em.vx *= Math.pow(em.drag, dt / 16);
        em.vy *= Math.pow(em.drag, dt / 16);
        em.vy += em.buoyancy * dt;
        const swirl = Math.sin(em.life * em.swirlFreq + em.swirlPhase) * em.swirlAmp;
        em.x += (em.vx + swirl) * dt;
        em.y += em.vy * dt;
        em.rot += em.rotSpeed * dt;

        em.trail.push({ x: em.x, y: em.y });
        if (em.trail.length > 6) em.trail.shift();

        const lp = em.life / em.maxLife;
        const a = Math.sin(lp * Math.PI) * 0.94;

        if (em.trail.length > 1) {
          ctx.beginPath();
          ctx.moveTo(em.trail[0].x, em.trail[0].y);
          for (let ti = 1; ti < em.trail.length; ti++) {
            ctx.lineTo(em.trail[ti].x, em.trail[ti].y);
          }
          ctx.strokeStyle = em.gold
            ? `rgba(253, 224, 71, ${a * 0.55})`
            : `rgba(52, 211, 153, ${a * 0.55})`;
          ctx.lineWidth = Math.max(1.2, em.size * 0.1);
          ctx.stroke();
        }

        const sz = em.size * (0.75 + 0.35 * Math.sin(em.life * 0.025 + em.swirlPhase));
        stampRotatedSprite(ctx, em.gold ? starSpark : emeraldGlow, em.x, em.y, sz, sz, em.rot, a);
      }

      ctx.restore();
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      ctx.clearRect(0, 0, vw, vh);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
