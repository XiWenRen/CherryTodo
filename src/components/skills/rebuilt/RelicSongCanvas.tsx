import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface Point {
  x: number;
  y: number;
}

type NoteKind = 'eighth_emerald' | 'eighth_rose' | 'beamed' | 'treble';

interface NoteParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  scale: number;
  life: number;
  maxLife: number;
  kind: NoteKind;
  trail: Point[];
}

interface PetalParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotSpeed: number;
  flipPhase: number;
  flipSpeed: number;
  scale: number;
  life: number;
  maxLife: number;
  variant: 'rose' | 'mint';
  trail: Point[];
}

interface BubbleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  size: number;
  wobblePhase: number;
  life: number;
  maxLife: number;
}

interface StarParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  size: number;
  twinklePhase: number;
  twinkleFreq: number;
  life: number;
  maxLife: number;
  trail: Point[];
}

interface VocalRing {
  x: number;
  y: number;
  startMs: number;
  maxLife: number;
  startR: number;
  endR: number;
  tilt: number;
  aspect: number;
  lineWidth: number;
  color: 'emerald' | 'rose' | 'gold';
  wobbleAmp: number;
  wobbleLobes: number;
}

interface StaffRibbonConfig {
  yFrac: number;
  amp: number;
  freq: number;
  phaseOffset: number;
  speed: number;
  staffSpacing: number;
  bodyFill: string;
  backingStroke: string;
  lineStroke: string;
  sheenStroke: string;
  accentNote: NoteKind;
  noteCount: number;
  delayMs: number;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------

function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeOutQuad(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k;
}

function easeInOutSine(t: number): number {
  return -(Math.cos(Math.PI * clamp01(t)) - 1) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function getCardCenters(cardRects: RectBox[], target: RectBox): Point[] {
  const source = cardRects.length > 0 ? cardRects : [target];
  return source.map((r) => ({
    x: r.x + r.width * 0.5,
    y: r.y + r.height * 0.5,
  }));
}

function evalRibbonPoint(
  rib: StaffRibbonConfig,
  u: number,
  w: number,
  h: number,
  elapsedSec: number,
  originY: number,
  targetY: number
): { x: number; y: number; dyDx: number } {
  const pad = 90;
  const x = -pad + u * (w + pad * 2);
  // Blend base ribbon center gently toward origin→target vertical flow so staves feel linked to the caster & cards
  const anchorY = lerp(originY, targetY, easeInOutSine(clamp01(u)));
  const baseY = lerp(h * rib.yFrac, anchorY, 0.28);
  const phase = u * Math.PI * 2 * rib.freq + rib.phaseOffset - elapsedSec * rib.speed;
  const envelope = 0.72 + 0.28 * Math.sin(u * Math.PI);
  const y =
    baseY +
    Math.sin(phase) * rib.amp * envelope +
    Math.cos(phase * 0.5 + rib.phaseOffset) * (rib.amp * 0.26);
  const dPhaseDu = Math.PI * 2 * rib.freq;
  const dYdu =
    Math.cos(phase) * rib.amp * envelope * dPhaseDu -
    Math.sin(phase * 0.5 + rib.phaseOffset) * (rib.amp * 0.26) * (dPhaseDu * 0.5);
  const dyDx = dYdu / Math.max(1, w + pad * 2);
  return { x, y, dyDx };
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (ZERO shadowBlur)
// ---------------------------------------------------------------------------

function createRadialGlowSprite(
  size: number,
  stops: Array<[number, string]>
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = Math.max(1, size * 0.5);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createEighthNoteSprite(
  size: number,
  coreColor: string,
  fillColor: string,
  rimColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = size / 64;
  ctx.save();
  ctx.translate(size * 0.45, size * 0.54);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawShape = () => {
    // Tilted note head
    ctx.beginPath();
    ctx.ellipse(-7, 13, 10.5, 7.5, -0.36, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // Stem
    ctx.beginPath();
    ctx.moveTo(2, 11);
    ctx.lineTo(2, -23);
    ctx.stroke();

    // Flowing curved flag
    ctx.beginPath();
    ctx.moveTo(2, -23);
    ctx.bezierCurveTo(14, -20, 21, -10, 14, 1);
    ctx.bezierCurveTo(15, -7, 10, -13, 2, -14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  // Dark outer rim for crisp legibility on bright UI
  ctx.strokeStyle = rimColor;
  ctx.fillStyle = rimColor;
  ctx.lineWidth = 7.2;
  drawShape();

  // Saturated body
  ctx.strokeStyle = fillColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = 3.6;
  drawShape();

  // Pearl highlight glint on head & flag
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.ellipse(-10, 10.5, 3.8, 2.2, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(4, -20);
  ctx.quadraticCurveTo(13, -17, 14.5, -9);
  ctx.stroke();

  ctx.restore();
  return c;
}

function createBeamedNoteSprite(
  size: number,
  coreColor: string,
  fillColor: string,
  rimColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = size / 72;
  ctx.save();
  ctx.translate(size * 0.5, size * 0.55);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawShape = () => {
    // Left head
    ctx.beginPath();
    ctx.ellipse(-15, 16, 9, 6.5, -0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Right head
    ctx.beginPath();
    ctx.ellipse(12, 10, 9, 6.5, -0.34, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Stems
    ctx.beginPath();
    ctx.moveTo(-7.5, 14);
    ctx.lineTo(-7.5, -18);
    ctx.moveTo(19.5, 8);
    ctx.lineTo(19.5, -23);
    ctx.stroke();
    // Thick slanted double beam
    ctx.beginPath();
    ctx.moveTo(-7.5, -18);
    ctx.lineTo(19.5, -23);
    ctx.lineTo(19.5, -15.5);
    ctx.lineTo(-7.5, -10.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  };

  ctx.strokeStyle = rimColor;
  ctx.fillStyle = rimColor;
  ctx.lineWidth = 6.8;
  drawShape();

  ctx.strokeStyle = fillColor;
  ctx.fillStyle = fillColor;
  ctx.lineWidth = 3.2;
  drawShape();

  // Inner pearl glint
  ctx.fillStyle = coreColor;
  ctx.beginPath();
  ctx.ellipse(-17.5, 13.8, 3.2, 1.8, -0.36, 0, Math.PI * 2);
  ctx.ellipse(9.5, 7.8, 3.2, 1.8, -0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = coreColor;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-5.5, -16);
  ctx.lineTo(17.5, -20.5);
  ctx.stroke();

  ctx.restore();
  return c;
}

function createTrebleClefSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = size / 84;
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);
  ctx.scale(s, s);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  const drawClef = () => {
    ctx.beginPath();
    // Bottom curl
    ctx.moveTo(-8, 29);
    ctx.bezierCurveTo(-13, 35, -3, 39, 3, 32);
    ctx.bezierCurveTo(6, 28, 5, 18, 2, -2);
    // Rising spine up to upper loop
    ctx.bezierCurveTo(0, -18, -3, -34, 5, -36);
    ctx.bezierCurveTo(13, -37, 13, -24, 3, -15);
    // Sweeping belly down around middle
    ctx.bezierCurveTo(-10, -4, -18, 7, -11, 18);
    ctx.bezierCurveTo(-4, 27, 14, 23, 15, 10);
    ctx.bezierCurveTo(16, -2, 3, -6, -4, 3);
    ctx.bezierCurveTo(-8, 8, -4, 15, 2, 13);
    ctx.stroke();

    // Terminal pearl dot
    ctx.beginPath();
    ctx.arc(-8, 29, 3.3, 0, Math.PI * 2);
    ctx.fill();
  };

  // Deep emerald-plum rim for contrast on light UI
  ctx.strokeStyle = 'rgba(20, 42, 35, 0.92)';
  ctx.fillStyle = 'rgba(20, 42, 35, 0.92)';
  ctx.lineWidth = 8.4;
  drawClef();

  // Warm gold-amber body gradient
  const grad = ctx.createLinearGradient(-14, -36, 14, 34);
  grad.addColorStop(0, '#FDE68A');
  grad.addColorStop(0.45, '#F59E0B');
  grad.addColorStop(0.8, '#EC4899');
  grad.addColorStop(1, '#10B981');
  ctx.strokeStyle = grad;
  ctx.fillStyle = '#FDE68A';
  ctx.lineWidth = 4.4;
  drawClef();

  // Crisp pearl center highlight
  ctx.strokeStyle = 'rgba(255, 251, 235, 0.88)';
  ctx.fillStyle = 'rgba(255, 251, 235, 0.95)';
  ctx.lineWidth = 1.6;
  drawClef();

  ctx.restore();
  return c;
}

function createPetalSprite(
  size: number,
  innerColor: string,
  outerColor: string,
  veinColor: string,
  rimColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const s = size / 44;
  ctx.save();
  ctx.translate(size * 0.5, size * 0.52);
  ctx.scale(s, s);

  const grad = ctx.createLinearGradient(0, 14, 0, -16);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.65, outerColor);
  grad.addColorStop(1, 'rgba(255, 250, 245, 0.96)');

  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.bezierCurveTo(-13, 8, -15, -10, -4, -15);
  ctx.lineTo(0, -10.5); // subtle sakura notch
  ctx.lineTo(4, -15);
  ctx.bezierCurveTo(15, -10, 13, 8, 0, 14);
  ctx.closePath();

  ctx.fillStyle = grad;
  ctx.fill();
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  // Delicate center vein
  ctx.strokeStyle = veinColor;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(0, 12);
  ctx.quadraticCurveTo(1, 0, 0, -9);
  ctx.stroke();

  ctx.restore();
  return c;
}

function createStarConfettiSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const outer = size * 0.44;
  const inner = size * 0.11;

  // Soft gold backing halo
  const halo = ctx.createRadialGradient(r, r, 0, r, r, outer * 1.05);
  halo.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
  halo.addColorStop(0.42, 'rgba(253, 224, 71, 0.56)');
  halo.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const ang = (i * Math.PI) / 4;
    const x = Math.cos(ang) * rad;
    const y = Math.sin(ang) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = '#FFFBEB';
  ctx.fill();
  ctx.strokeStyle = 'rgba(217, 119, 6, 0.55)';
  ctx.lineWidth = Math.max(0.8, size * 0.025);
  ctx.stroke();
  ctx.restore();
  return c;
}

function createHarmonyBubbleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const rad = size * 0.39;

  // Translucent iridescent fill
  const fillGrad = ctx.createRadialGradient(
    r - rad * 0.25,
    r - rad * 0.28,
    rad * 0.1,
    r,
    r,
    rad
  );
  fillGrad.addColorStop(0, 'rgba(255, 251, 235, 0.52)');
  fillGrad.addColorStop(0.55, 'rgba(167, 243, 208, 0.22)');
  fillGrad.addColorStop(0.82, 'rgba(249, 168, 212, 0.34)');
  fillGrad.addColorStop(1, 'rgba(251, 191, 36, 0.42)');

  ctx.beginPath();
  ctx.arc(r, r, rad, 0, Math.PI * 2);
  ctx.fillStyle = fillGrad;
  ctx.fill();

  // Subtle dark emerald-rose rim for bright UI contrast
  ctx.strokeStyle = 'rgba(15, 76, 58, 0.42)';
  ctx.lineWidth = Math.max(1.2, size * 0.045);
  ctx.stroke();

  // Inner bright rim arc
  ctx.beginPath();
  ctx.arc(r, r, rad * 0.9, 0.35, 2.25);
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.stroke();

  // Specular crescent highlight
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(r - rad * 0.36, r - rad * 0.38, rad * 0.22, rad * 0.12, -0.7, 0, Math.PI * 2);
  ctx.fill();

  ctx.beginPath();
  ctx.arc(r - rad * 0.52, r - rad * 0.14, rad * 0.07, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Drawing Helpers (Zero shadowBlur)
// ---------------------------------------------------------------------------

function drawWarpedVocalRing(
  ctx: CanvasRenderingContext2D,
  ring: VocalRing,
  radius: number,
  elapsedSec: number,
  alpha: number
) {
  const rx = radius;
  const ry = radius * ring.aspect;
  const steps = 64;

  ctx.save();
  ctx.translate(ring.x, ring.y);
  ctx.rotate(ring.tilt);

  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const warp = 1 + Math.sin(a * ring.wobbleLobes + elapsedSec * 4.5) * ring.wobbleAmp;
    const x = Math.cos(a) * rx * warp;
    const y = Math.sin(a) * ry * warp;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  // Dark subtle backing stroke first (source-over) for crisp visibility on light UI
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle =
    ring.color === 'emerald'
      ? `rgba(6, 78, 59, ${0.42 * alpha})`
      : ring.color === 'rose'
      ? `rgba(131, 24, 67, ${0.38 * alpha})`
      : `rgba(120, 53, 15, ${0.34 * alpha})`;
  ctx.lineWidth = ring.lineWidth * 2.1;
  ctx.stroke();

  // Saturated main ring stroke
  ctx.strokeStyle =
    ring.color === 'emerald'
      ? `rgba(16, 185, 129, ${0.88 * alpha})`
      : ring.color === 'rose'
      ? `rgba(244, 114, 182, ${0.86 * alpha})`
      : `rgba(245, 158, 11, ${0.9 * alpha})`;
  ctx.lineWidth = ring.lineWidth;
  ctx.stroke();

  // Pearl-gold additive shimmer ridge
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(255, 251, 235, ${0.62 * alpha})`;
  ctx.lineWidth = Math.max(1, ring.lineWidth * 0.42);
  ctx.stroke();

  ctx.restore();
}

function drawMusicalStaffRibbon(
  ctx: CanvasRenderingContext2D,
  rib: StaffRibbonConfig,
  w: number,
  h: number,
  elapsedMs: number,
  elapsedSec: number,
  originY: number,
  targetY: number,
  headU: number,
  fadeAlpha: number,
  noteSprites: Record<NoteKind, HTMLCanvasElement>,
  glowSprite: HTMLCanvasElement
) {
  if (headU <= 0.02 || fadeAlpha <= 0.01) return;

  const segments = 56;
  const maxIdx = Math.max(2, Math.floor(segments * clamp01(headU)));
  const pts: Array<{ x: number; y: number; dyDx: number }> = [];
  for (let i = 0; i <= maxIdx; i++) {
    const u = i / segments;
    pts.push(evalRibbonPoint(rib, u, w, h, elapsedSec, originY, targetY));
  }

  const halfHeight = rib.staffSpacing * 2.35;

  // 1) Translucent satin ribbon body (source-over)
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = fadeAlpha;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    if (i === 0) ctx.moveTo(p.x, p.y - halfHeight);
    else ctx.lineTo(p.x, p.y - halfHeight);
  }
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i];
    ctx.lineTo(p.x, p.y + halfHeight);
  }
  ctx.closePath();
  ctx.fillStyle = rib.bodyFill;
  ctx.fill();

  // Soft outer border backing for contrast against light task cards
  ctx.strokeStyle = rib.backingStroke;
  ctx.lineWidth = 2.6;
  for (const offsetIdx of [-2, 2]) {
    const offY = offsetIdx * rib.staffSpacing;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(p.x, p.y + offY);
      else ctx.lineTo(p.x, p.y + offY);
    }
    ctx.stroke();
  }

  // 2) Crisp 5 parallel musical staff lines (source-over)
  ctx.strokeStyle = rib.lineStroke;
  for (let lineIdx = -2; lineIdx <= 2; lineIdx++) {
    const offY = lineIdx * rib.staffSpacing;
    ctx.lineWidth = lineIdx === 0 ? 1.8 : 1.25;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (i === 0) ctx.moveTo(p.x, p.y + offY);
      else ctx.lineTo(p.x, p.y + offY);
    }
    ctx.stroke();
  }

  // 3) Luminous travelling sheen crest ('lighter')
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = rib.sheenStroke;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const wave = Math.sin(i * 0.35 - elapsedSec * 6.5) * (rib.staffSpacing * 0.65);
    if (i === 0) ctx.moveTo(p.x, p.y + wave);
    else ctx.lineTo(p.x, p.y + wave);
  }
  ctx.stroke();

  // Travelling leading pearl orb along staff tip
  const tip = pts[pts.length - 1];
  const tipSz = headU < 0.99 ? 76 : 44;
  ctx.globalAlpha = fadeAlpha * (headU < 0.99 ? 0.85 : 0.38);
  ctx.drawImage(glowSprite, tip.x - tipSz * 0.5, tip.y - tipSz * 0.5, tipSz, tipSz);

  // 4) Musical notes riding gracefully along the 5-line staff
  const scrollShift = ((elapsedMs - rib.delayMs) * 0.00024) % 1;
  for (let n = 0; n < rib.noteCount; n++) {
    const baseU = (n + 0.35) / rib.noteCount;
    const u = (baseU + scrollShift * 0.22) % 1;
    if (u > headU - 0.02 || u < 0.03) continue;

    const p = evalRibbonPoint(rib, u, w, h, elapsedSec, originY, targetY);
    const staffLine = ((n * 2) % 5) - 2; // -2..2
    const noteY = p.y + staffLine * rib.staffSpacing + Math.sin(elapsedSec * 5 + n * 1.4) * 3.5;
    const rot = Math.atan(p.dyDx) * 0.55 + Math.sin(elapsedSec * 3.2 + n * 1.9) * 0.14;
    const edgeFade = Math.min(clamp01(u / 0.08), clamp01((headU - u) / 0.08));
    const kind: NoteKind =
      n === 0
        ? 'treble'
        : n % 3 === 1
        ? 'beamed'
        : rib.accentNote;
    const sz = kind === 'treble' ? 50 : kind === 'beamed' ? 40 : 34;

    // Soft pearl glow behind note
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fadeAlpha * edgeFade * 0.45;
    ctx.drawImage(glowSprite, p.x - sz * 0.72, noteY - sz * 0.72, sz * 1.44, sz * 1.44);

    // Crisp dark-rimmed note sprite on top
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = fadeAlpha * edgeFade * 0.96;
    ctx.save();
    ctx.translate(p.x, noteY);
    ctx.rotate(rot);
    ctx.drawImage(noteSprites[kind], -sz * 0.5, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const RelicSongCanvas: React.FC<SkillCanvasProps> = ({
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

    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const viewW = window.innerWidth;
    const viewH = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(viewW * dpr));
    canvas.height = Math.max(1, Math.floor(viewH * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Bake 11 offscreen procedural sprites (ZERO shadowBlur)
    const emeraldGlow = createRadialGlowSprite(128, [
      [0, 'rgba(236, 253, 245, 0.95)'],
      [0.28, 'rgba(110, 231, 183, 0.72)'],
      [0.62, 'rgba(16, 185, 129, 0.32)'],
      [1, 'rgba(6, 78, 59, 0)'],
    ]);
    const roseGlow = createRadialGlowSprite(128, [
      [0, 'rgba(255, 241, 242, 0.94)'],
      [0.3, 'rgba(249, 168, 212, 0.70)'],
      [0.64, 'rgba(236, 72, 153, 0.30)'],
      [1, 'rgba(131, 24, 67, 0)'],
    ]);
    const pearlGoldGlow = createRadialGlowSprite(128, [
      [0, 'rgba(255, 251, 235, 0.98)'],
      [0.28, 'rgba(253, 224, 71, 0.78)'],
      [0.6, 'rgba(245, 158, 11, 0.34)'],
      [1, 'rgba(180, 83, 9, 0)'],
    ]);

    const noteSprites: Record<NoteKind, HTMLCanvasElement> = {
      eighth_emerald: createEighthNoteSprite(
        64,
        'rgba(236, 253, 245, 0.92)',
        '#10B981',
        'rgba(6, 44, 34, 0.92)'
      ),
      eighth_rose: createEighthNoteSprite(
        64,
        'rgba(255, 241, 242, 0.92)',
        '#EC4899',
        'rgba(76, 5, 42, 0.92)'
      ),
      beamed: createBeamedNoteSprite(
        72,
        'rgba(255, 251, 235, 0.95)',
        '#F59E0B',
        'rgba(55, 25, 10, 0.92)'
      ),
      treble: createTrebleClefSprite(84),
    };

    const petalSprites = {
      rose: createPetalSprite(
        48,
        'rgba(244, 114, 182, 0.95)',
        'rgba(251, 207, 232, 0.96)',
        'rgba(190, 24, 93, 0.45)',
        'rgba(131, 24, 67, 0.48)'
      ),
      mint: createPetalSprite(
        48,
        'rgba(52, 211, 153, 0.95)',
        'rgba(167, 243, 208, 0.95)',
        'rgba(4, 120, 87, 0.48)',
        'rgba(6, 78, 59, 0.45)'
      ),
    };

    const starSprite = createStarConfettiSprite(48);
    const bubbleSprite = createHarmonyBubbleSprite(56);

    const cardCenters = getCardCenters(cardRects, target);
    const primaryTarget: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.5,
    };

    // 3 flowing 5-line musical staff ribbons weaving across the viewport
    const ribbons: StaffRibbonConfig[] = [
      {
        yFrac: 0.42,
        amp: Math.min(72, viewH * 0.085),
        freq: 1.85,
        phaseOffset: 0.3,
        speed: 2.35,
        staffSpacing: 6.2,
        bodyFill: 'rgba(16, 185, 129, 0.16)',
        backingStroke: 'rgba(6, 78, 59, 0.32)',
        lineStroke: 'rgba(5, 150, 105, 0.78)',
        sheenStroke: 'rgba(253, 224, 71, 0.62)',
        accentNote: 'eighth_emerald',
        noteCount: 7,
        delayMs: 140,
      },
      {
        yFrac: 0.54,
        amp: Math.min(82, viewH * 0.098),
        freq: 1.55,
        phaseOffset: 2.15,
        speed: 1.95,
        staffSpacing: 6.8,
        bodyFill: 'rgba(236, 72, 153, 0.15)',
        backingStroke: 'rgba(131, 24, 67, 0.30)',
        lineStroke: 'rgba(219, 39, 119, 0.76)',
        sheenStroke: 'rgba(255, 241, 242, 0.64)',
        accentNote: 'eighth_rose',
        noteCount: 6,
        delayMs: 210,
      },
      {
        yFrac: 0.48,
        amp: Math.min(58, viewH * 0.068),
        freq: 2.15,
        phaseOffset: 4.1,
        speed: 2.75,
        staffSpacing: 5.2,
        bodyFill: 'rgba(245, 158, 11, 0.13)',
        backingStroke: 'rgba(120, 53, 15, 0.26)',
        lineStroke: 'rgba(217, 119, 6, 0.72)',
        sheenStroke: 'rgba(255, 251, 235, 0.68)',
        accentNote: 'beamed',
        noteCount: 6,
        delayMs: 270,
      },
    ];

    // Pre-schedule Angle 1 (Caster Vocal Rings) + Angle 3 (Target Acoustic Rings)
    const vocalRings: VocalRing[] = [
      {
        x: origin.x,
        y: origin.y,
        startMs: 10,
        maxLife: 560,
        startR: 16,
        endR: 165,
        tilt: -0.18,
        aspect: 0.62,
        lineWidth: 2.6,
        color: 'emerald',
        wobbleAmp: 0.055,
        wobbleLobes: 5,
      },
      {
        x: origin.x,
        y: origin.y,
        startMs: 95,
        maxLife: 580,
        startR: 14,
        endR: 195,
        tilt: 0.22,
        aspect: 0.56,
        lineWidth: 2.3,
        color: 'rose',
        wobbleAmp: 0.048,
        wobbleLobes: 6,
      },
      {
        x: origin.x,
        y: origin.y,
        startMs: 185,
        maxLife: 560,
        startR: 18,
        endR: 225,
        tilt: -0.06,
        aspect: 0.68,
        lineWidth: 2.1,
        color: 'gold',
        wobbleAmp: 0.04,
        wobbleLobes: 4,
      },
    ];

    // Target concentric acoustic resonance rings (staggered per card)
    const impactStartMs = 360;
    cardCenters.forEach((pt, idx) => {
      const baseDelay = impactStartMs + idx * 55;
      const colors: Array<'emerald' | 'rose' | 'gold'> = ['gold', 'emerald', 'rose'];
      for (let k = 0; k < 3; k++) {
        vocalRings.push({
          x: pt.x,
          y: pt.y,
          startMs: baseDelay + k * 95,
          maxLife: 560,
          startR: 22,
          endR: 135 + k * 38,
          tilt: (k - 1) * 0.14,
          aspect: 0.72 + k * 0.06,
          lineWidth: 2.5 - k * 0.45,
          color: colors[(idx + k) % 3],
          wobbleAmp: 0.036,
          wobbleLobes: 6,
        });
      }
    });

    // Stateful physics particle arrays
    const notes: NoteParticle[] = [];
    const petals: PetalParticle[] = [];
    const bubbles: BubbleParticle[] = [];
    const stars: StarParticle[] = [];

    let lastCasterSpawnMs = -999;
    let lastRibbonTrailMs = -999;
    let impactBurstFired = false;
    let lastSecondaryBurstMs = -999;

    const noteKinds: NoteKind[] = ['eighth_emerald', 'eighth_rose', 'beamed', 'treble'];

    const spawnCasterNotes = (count: number) => {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.6;
        const speed = 52 + Math.random() * 68;
        notes.push({
          x: origin.x + Math.cos(ang) * 14,
          y: origin.y + Math.sin(ang) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 38,
          drag: 0.96,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 4 + Math.random() * 2.5,
          swayAmp: 22 + Math.random() * 20,
          rot: (Math.random() - 0.5) * 0.5,
          rotSpeed: (Math.random() - 0.5) * 1.4,
          scale: 0.42 + Math.random() * 0.3,
          life: 0,
          maxLife: 620 + Math.random() * 340,
          kind: noteKinds[Math.floor(Math.random() * (i === 0 ? 4 : 3))],
          trail: [],
        });
      }
    };

    const spawnPetalShower = (cx: number, cy: number, count: number, burstSpeed: number) => {
      for (let i = 0; i < count; i++) {
        const ang = Math.random() * Math.PI * 2;
        const sp = burstSpeed * (0.35 + Math.random() * 0.9);
        petals.push({
          x: cx + (Math.random() - 0.5) * 28,
          y: cy + (Math.random() - 0.5) * 20,
          vx: Math.cos(ang) * sp,
          vy: Math.sin(ang) * sp - 28 - Math.random() * 26,
          drag: 0.955,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 2.8 + Math.random() * 2.2,
          swayAmp: 34 + Math.random() * 32,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 4.2,
          flipPhase: Math.random() * Math.PI * 2,
          flipSpeed: 3.5 + Math.random() * 3,
          scale: 0.48 + Math.random() * 0.45,
          life: 0,
          maxLife: 760 + Math.random() * 440,
          variant: Math.random() < 0.58 ? 'rose' : 'mint',
          trail: [],
        });
      }
    };

    const spawnImpactClimax = () => {
      cardCenters.forEach((pt, cIdx) => {
        // Rising harmony bubbles
        for (let i = 0; i < 6; i++) {
          const spreadX = (Math.random() - 0.5) * 90;
          bubbles.push({
            x: pt.x + spreadX,
            y: pt.y + (Math.random() - 0.2) * 34,
            vx: (Math.random() - 0.5) * 46,
            vy: -65 - Math.random() * 75,
            drag: 0.975,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 3.2 + Math.random() * 2,
            swayAmp: 24 + Math.random() * 18,
            size: 14 + Math.random() * 18,
            wobblePhase: Math.random() * Math.PI * 2,
            life: 0,
            maxLife: 740 + Math.random() * 420,
          });
        }

        // Rising joyful notes
        for (let i = 0; i < 4; i++) {
          const ang = -Math.PI * 0.5 + (Math.random() - 0.5) * 1.45;
          const sp = 75 + Math.random() * 85;
          notes.push({
            x: pt.x + (Math.random() - 0.5) * 52,
            y: pt.y + (Math.random() - 0.5) * 26,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp,
            drag: 0.955,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 4 + Math.random() * 2,
            swayAmp: 20 + Math.random() * 16,
            rot: (Math.random() - 0.5) * 0.4,
            rotSpeed: (Math.random() - 0.5) * 1.9,
            scale: 0.44 + Math.random() * 0.28,
            life: 0,
            maxLife: 680 + Math.random() * 340,
            kind: noteKinds[(cIdx + i) % noteKinds.length],
            trail: [],
          });
        }

        // Swirling sakura & mint petals
        spawnPetalShower(pt.x, pt.y, 10, 145);

        // Shimmering star confetti burst
        for (let i = 0; i < 9; i++) {
          const ang = Math.random() * Math.PI * 2;
          const sp = 85 + Math.random() * 165;
          stars.push({
            x: pt.x + (Math.random() - 0.5) * 24,
            y: pt.y + (Math.random() - 0.5) * 24,
            vx: Math.cos(ang) * sp,
            vy: Math.sin(ang) * sp - 35,
            drag: 0.94,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 5.2,
            size: 16 + Math.random() * 18,
            twinklePhase: Math.random() * Math.PI * 2,
            twinkleFreq: 10 + Math.random() * 7,
            life: 0,
            maxLife: 560 + Math.random() * 380,
            trail: [],
          });
        }
      });
    };

    const startTime = performance.now();
    let lastTime = startTime;
    let rafId = 0;

    const frame = (now: number) => {
      const elapsed = now - startTime;
      const dtMs = Math.min(40, Math.max(1, now - lastTime));
      const dt = dtMs / 1000;
      const elapsedSec = elapsed / 1000;
      lastTime = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, viewW, viewH);
        return;
      }

      ctx.clearRect(0, 0, viewW, viewH);

      // Master envelope: swift gentle entry, graceful dreamy fade out
      const enterEnv = easeOutCubic(clamp01(elapsed / 180));
      const exitEnv = elapsed > durationMs - 340 ? clamp01((durationMs - elapsed) / 340) : 1;
      const masterAlpha = enterEnv * easeOutQuad(exitEnv);

      // ---------------------------------------------------------------------
      // Backdrop: Dreamy Twilight Emerald-Rose Dim (source-over for LIGHT UI)
      // ---------------------------------------------------------------------
      const dimStrength = Math.sin(clamp01(elapsed / durationMs) * Math.PI * 0.96);
      const dimAlpha = 0.34 * Math.min(1, dimStrength * 1.35) * masterAlpha;
      if (dimAlpha > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const bgGrad = ctx.createLinearGradient(0, 0, viewW, viewH);
        bgGrad.addColorStop(0, `rgba(6, 44, 34, ${dimAlpha})`); // twilight emerald
        bgGrad.addColorStop(0.52, `rgba(24, 24, 42, ${dimAlpha * 0.88})`); // dreamy indigo dusk
        bgGrad.addColorStop(1, `rgba(68, 16, 42, ${dimAlpha})`); // twilight rose
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, viewW, viewH);

        // Soft glowing atmospheric spotlights at caster & primary target
        const vigCaster = ctx.createRadialGradient(
          origin.x,
          origin.y,
          10,
          origin.x,
          origin.y,
          280
        );
        vigCaster.addColorStop(0, `rgba(16, 185, 129, ${0.14 * masterAlpha})`);
        vigCaster.addColorStop(1, 'rgba(16, 185, 129, 0)');
        ctx.fillStyle = vigCaster;
        ctx.fillRect(0, 0, viewW, viewH);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Singing Cocoon & Emerging Notes (0 - 520ms)
      // ---------------------------------------------------------------------
      if (elapsed < 600) {
        const chargeP = clamp01(elapsed / 320);
        const fade = elapsed > 360 ? clamp01(1 - (elapsed - 360) / 240) : 1;
        const cocoonScale = 0.72 + Math.sin(chargeP * Math.PI * 0.85) * 0.65;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const szE = 180 * cocoonScale;
        ctx.globalAlpha = 0.62 * fade;
        ctx.drawImage(emeraldGlow, origin.x - szE * 0.5, origin.y - szE * 0.5, szE, szE);

        const szR = 138 * (0.85 + Math.sin(elapsedSec * 7) * 0.12);
        ctx.globalAlpha = 0.48 * fade;
        ctx.drawImage(roseGlow, origin.x - szR * 0.5, origin.y - szR * 0.5, szR, szR);

        const szG = 96 + Math.sin(elapsedSec * 11) * 14;
        ctx.globalAlpha = 0.72 * fade;
        ctx.drawImage(pearlGoldGlow, origin.x - szG * 0.5, origin.y - szG * 0.5, szG, szG);
        ctx.restore();

        if (elapsed - lastCasterSpawnMs >= 78 && elapsed < 360) {
          lastCasterSpawnMs = elapsed;
          spawnCasterNotes(3);
        }
      }

      // ---------------------------------------------------------------------
      // Angle 2: Undulating 5-Line Musical Staff Ribbons (140 - 1180ms)
      // ---------------------------------------------------------------------
      for (const rib of ribbons) {
        const localMs = elapsed - rib.delayMs;
        if (localMs < 0) continue;
        const headU = easeOutCubic(clamp01(localMs / 440));
        const ribFade =
          localMs > 680 ? clamp01(1 - (localMs - 680) / 400) : clamp01(localMs / 120);
        drawMusicalStaffRibbon(
          ctx,
          rib,
          viewW,
          viewH,
          elapsed,
          elapsedSec,
          origin.y,
          primaryTarget.y,
          headU,
          ribFade * masterAlpha,
          noteSprites,
          pearlGoldGlow
        );
      }

      // Periodic petal & sparkle trail peeling off the sweeping staff ribbons
      if (elapsed >= 190 && elapsed <= 820 && elapsed - lastRibbonTrailMs >= 58) {
        lastRibbonTrailMs = elapsed;
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const rib = ribbons[rIdx];
          const localMs = elapsed - rib.delayMs;
          if (localMs < 0) continue;
          const u = Math.min(0.96, easeOutCubic(clamp01(localMs / 440)));
          const pt = evalRibbonPoint(rib, u, viewW, viewH, elapsedSec, origin.y, primaryTarget.y);
          petals.push({
            x: pt.x,
            y: pt.y + (Math.random() - 0.5) * 18,
            vx: (Math.random() - 0.5) * 55 - 18,
            vy: 14 + Math.random() * 44,
            drag: 0.97,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 3.1 + Math.random() * 2,
            swayAmp: 28 + Math.random() * 24,
            rot: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 3.8,
            flipPhase: Math.random() * Math.PI * 2,
            flipSpeed: 4 + Math.random() * 2.5,
            scale: 0.42 + Math.random() * 0.34,
            life: 0,
            maxLife: 680 + Math.random() * 340,
            variant: rIdx === 0 ? 'mint' : 'rose',
            trail: [],
          });
          stars.push({
            x: pt.x + (Math.random() - 0.5) * 20,
            y: pt.y + (Math.random() - 0.5) * 16,
            vx: (Math.random() - 0.5) * 42,
            vy: -18 + (Math.random() - 0.5) * 34,
            drag: 0.96,
            rot: Math.random() * Math.PI,
            rotSpeed: (Math.random() - 0.5) * 4,
            size: 13 + Math.random() * 11,
            twinklePhase: Math.random() * Math.PI * 2,
            twinkleFreq: 12,
            life: 0,
            maxLife: 480 + Math.random() * 240,
            trail: [],
          });
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Target Impact / Climax (360 - 780ms peak, fade to end)
      // ---------------------------------------------------------------------
      if (elapsed >= impactStartMs && !impactBurstFired) {
        impactBurstFired = true;
        spawnImpactClimax();
      }
      if (elapsed >= 520 && elapsed <= 760 && elapsed - lastSecondaryBurstMs >= 115) {
        lastSecondaryBurstMs = elapsed;
        for (const pt of cardCenters) {
          spawnPetalShower(pt.x, pt.y, 3, 95);
        }
      }

      // Soft warm pearl-gold form-change flash over target cards (peak ~420ms)
      if (elapsed >= 340 && elapsed <= 780) {
        const flashP = clamp01((elapsed - 340) / 440);
        const flashEnv = Math.sin(flashP * Math.PI);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const pt of cardCenters) {
          const haloSz = 160 + flashP * 95;
          ctx.globalAlpha = 0.42 * flashEnv;
          ctx.drawImage(pearlGoldGlow, pt.x - haloSz * 0.5, pt.y - haloSz * 0.5, haloSz, haloSz);
          const roseSz = 128 + flashP * 60;
          ctx.globalAlpha = 0.28 * flashEnv;
          ctx.drawImage(roseGlow, pt.x - roseSz * 0.5, pt.y - roseSz * 0.5, roseSz, roseSz);
        }
        ctx.restore();
      }

      // Render all concentric vocal & target acoustic rings
      for (const ring of vocalRings) {
        const age = elapsed - ring.startMs;
        if (age < 0 || age > ring.maxLife) continue;
        const p = age / ring.maxLife;
        const eased = easeOutCubic(p);
        const radius = lerp(ring.startR, ring.endR, eased);
        const alpha = (1 - Math.pow(p, 1.45)) * masterAlpha;
        drawWarpedVocalRing(ctx, ring, radius, elapsedSec, alpha);
      }

      // ---------------------------------------------------------------------
      // Stateful Physics Updates & Rendering
      // ---------------------------------------------------------------------

      // 1) Harmony Bubbles
      for (let i = bubbles.length - 1; i >= 0; i--) {
        const b = bubbles[i];
        b.life += dtMs;
        if (b.life >= b.maxLife) {
          bubbles.splice(i, 1);
          continue;
        }
        const dragPow = Math.pow(b.drag, dt * 60);
        b.vx *= dragPow;
        b.vy *= dragPow;
        b.vy -= 14 * dt; // gentle buoyant lift
        b.x += (b.vx + Math.sin(elapsedSec * b.swayFreq + b.swayPhase) * b.swayAmp) * dt;
        b.y += b.vy * dt;

        const p = b.life / b.maxLife;
        const alpha = Math.min(1, p * 4) * (1 - Math.pow(p, 1.8)) * masterAlpha;
        const squash = 1 + Math.sin(elapsedSec * 7 + b.wobblePhase) * 0.08;
        const bw = b.size * squash;
        const bh = b.size / squash;

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha * 0.92;
        ctx.drawImage(bubbleSprite, b.x - bw * 0.5, b.y - bh * 0.5, bw, bh);
        ctx.restore();
      }

      // 2) Musical Notes with soft glowing trails
      for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i];
        n.life += dtMs;
        if (n.life >= n.maxLife) {
          notes.splice(i, 1);
          continue;
        }
        n.trail.push({ x: n.x, y: n.y });
        if (n.trail.length > 6) n.trail.shift();

        const dragPow = Math.pow(n.drag, dt * 60);
        n.vx *= dragPow;
        n.vy *= dragPow;
        n.x += (n.vx + Math.sin(elapsedSec * n.swayFreq + n.swayPhase) * n.swayAmp) * dt;
        n.y += n.vy * dt;
        n.rot += n.rotSpeed * dt;

        const p = n.life / n.maxLife;
        const alpha = Math.min(1, p * 5) * (1 - Math.pow(p, 1.65)) * masterAlpha;
        const sprite = noteSprites[n.kind];
        const baseSz = n.kind === 'treble' ? 56 : n.kind === 'beamed' ? 46 : 40;
        const sz = baseSz * n.scale * (0.85 + 0.15 * Math.sin(elapsedSec * 6 + n.swayPhase));

        // Soft sparkle trail
        if (n.trail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle =
            n.kind === 'eighth_emerald'
              ? `rgba(110, 231, 183, ${0.32 * alpha})`
              : n.kind === 'eighth_rose'
              ? `rgba(249, 168, 212, ${0.32 * alpha})`
              : `rgba(253, 224, 71, ${0.36 * alpha})`;
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(n.trail[0].x, n.trail[0].y);
          for (let t = 1; t < n.trail.length; t++) {
            ctx.lineTo(n.trail[t].x, n.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Glow halo + dark-rimmed note sprite
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.36 * alpha;
        const gSprite =
          n.kind === 'eighth_emerald'
            ? emeraldGlow
            : n.kind === 'eighth_rose'
            ? roseGlow
            : pearlGoldGlow;
        ctx.drawImage(gSprite, n.x - sz * 0.78, n.y - sz * 0.78, sz * 1.56, sz * 1.56);

        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.translate(n.x, n.y);
        ctx.rotate(n.rot);
        ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 3) Swirling Sakura & Mint Petals (3D tumble illusion via scaleX flip)
      for (let i = petals.length - 1; i >= 0; i--) {
        const pt = petals[i];
        pt.life += dtMs;
        if (pt.life >= pt.maxLife) {
          petals.splice(i, 1);
          continue;
        }
        pt.trail.push({ x: pt.x, y: pt.y });
        if (pt.trail.length > 5) pt.trail.shift();

        const dragPow = Math.pow(pt.drag, dt * 60);
        pt.vx *= dragPow;
        pt.vy *= dragPow;
        pt.vy += 42 * dt; // soft fluttering gravity
        pt.x += (pt.vx + Math.sin(elapsedSec * pt.swayFreq + pt.swayPhase) * pt.swayAmp) * dt;
        pt.y += pt.vy * dt;
        pt.rot += pt.rotSpeed * dt;
        pt.flipPhase += pt.flipSpeed * dt;

        const p = pt.life / pt.maxLife;
        const alpha = Math.min(1, p * 4.5) * (1 - Math.pow(p, 1.7)) * masterAlpha;
        const sz = 28 * pt.scale;
        const flipX = 0.25 + 0.75 * Math.abs(Math.cos(pt.flipPhase));

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = alpha;
        ctx.translate(pt.x, pt.y);
        ctx.rotate(pt.rot);
        ctx.scale(flipX, 1);
        ctx.drawImage(petalSprites[pt.variant], -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // 4) Shimmering Star Confetti with crisp sparkle trails
      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dtMs;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.trail.push({ x: st.x, y: st.y });
        if (st.trail.length > 5) st.trail.shift();

        const dragPow = Math.pow(st.drag, dt * 60);
        st.vx *= dragPow;
        st.vy *= dragPow;
        st.vy += 28 * dt;
        st.x += st.vx * dt;
        st.y += st.vy * dt;
        st.rot += st.rotSpeed * dt;

        const p = st.life / st.maxLife;
        const twinkle = 0.55 + 0.45 * Math.sin(elapsedSec * st.twinkleFreq + st.twinklePhase);
        const alpha = Math.min(1, p * 6) * (1 - Math.pow(p, 1.5)) * twinkle * masterAlpha;

        if (st.trail.length > 1) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(253, 224, 71, ${0.4 * alpha})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(st.trail[0].x, st.trail[0].y);
          for (let t = 1; t < st.trail.length; t++) {
            ctx.lineTo(st.trail[t].x, st.trail[t].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = alpha;
        ctx.translate(st.x, st.y);
        ctx.rotate(st.rot);
        ctx.drawImage(starSprite, -st.size * 0.5, -st.size * 0.5, st.size, st.size);
        ctx.restore();
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, viewW, viewH);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
    />
  );
};
