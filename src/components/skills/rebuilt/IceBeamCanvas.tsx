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
  sparkle: boolean;
  phase: number;
}

interface BeamShard {
  t: number;
  speed: number;
  offset: number;
  length: number;
  width: number;
  tilt: number;
  seed: number;
  bright: boolean;
}

interface CrystalSpike {
  cardIdx: number;
  anchorX: number;
  anchorY: number;
  angle: number;
  length: number;
  width: number;
  delayMs: number;
  growMs: number;
  shatterDelayMs: number;
  depthLayer: 'back' | 'front';
  hueVariant: number;
}

interface IceShardParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  size: number;
  stretch: number;
  life: number;
  maxLife: number;
  flipPhase: number;
  flipSpeed: number;
  bright: boolean;
  trail: Point[];
}

interface FrostMistPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  growRate: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  alpha: number;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rot: number;
  rotSpeed: number;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  lineWidth: number;
  hexagonal: boolean;
  rot: number;
}

// ---------------------------------------------------------------------------
// Math & Easing Helpers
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

function rectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function seededRandom(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

// ---------------------------------------------------------------------------
// 7 Custom Offscreen Procedural Sprites
// ---------------------------------------------------------------------------
function createIceGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(240, 253, 255, 0.98)');
  g.addColorStop(0.22, 'rgba(186, 230, 253, 0.86)');
  g.addColorStop(0.5, 'rgba(56, 189, 248, 0.48)');
  g.addColorStop(0.8, 'rgba(2, 132, 199, 0.18)');
  g.addColorStop(1, 'rgba(2, 132, 199, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createArcticHaloSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(12, 74, 110, 0.72)');
  g.addColorStop(0.42, 'rgba(14, 116, 144, 0.46)');
  g.addColorStop(0.75, 'rgba(8, 51, 68, 0.22)');
  g.addColorStop(1, 'rgba(8, 51, 68, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createFrostMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, rad: number, c0: string, c1: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.56, c1);
    g.addColorStop(1, 'rgba(14, 116, 144, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Multi-lobe glacial mist cloud with dark-teal base for light-UI readability
  lobe(size * 0.5, size * 0.54, size * 0.44, 'rgba(12, 74, 110, 0.45)', 'rgba(14, 116, 144, 0.22)');
  lobe(size * 0.36, size * 0.44, size * 0.3, 'rgba(125, 211, 252, 0.52)', 'rgba(56, 189, 248, 0.22)');
  lobe(size * 0.64, size * 0.42, size * 0.28, 'rgba(186, 230, 253, 0.48)', 'rgba(14, 165, 233, 0.2)');
  lobe(size * 0.48, size * 0.31, size * 0.24, 'rgba(224, 242, 254, 0.54)', 'rgba(125, 211, 252, 0.16)');
  return c;
}

function createCrystalSpikeSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = width * 0.5;
  const baseY = height * 0.96;
  const tipY = height * 0.04;
  const hw = width * 0.34;
  const midY = height * 0.56;
  const shoulderY = height * 0.72;

  // Outer silhouette path (faceted hexagonal spire)
  const buildOuter = () => {
    ctx.beginPath();
    ctx.moveTo(cx, tipY);
    ctx.lineTo(cx + hw * 0.78, midY * 0.92);
    ctx.lineTo(cx + hw, shoulderY);
    ctx.lineTo(cx + hw * 0.52, baseY);
    ctx.lineTo(cx - hw * 0.54, baseY);
    ctx.lineTo(cx - hw * 0.98, shoulderY);
    ctx.lineTo(cx - hw * 0.72, midY);
    ctx.closePath();
  };

  // Base fill: rich translucent arctic blue gradient
  const baseGrad = ctx.createLinearGradient(cx - hw, baseY, cx + hw, tipY);
  baseGrad.addColorStop(0, 'rgba(8, 76, 114, 0.92)');
  baseGrad.addColorStop(0.45, 'rgba(14, 165, 233, 0.86)');
  baseGrad.addColorStop(0.82, 'rgba(186, 230, 253, 0.9)');
  baseGrad.addColorStop(1, 'rgba(240, 253, 255, 0.96)');
  buildOuter();
  ctx.fillStyle = baseGrad;
  ctx.fill();

  // Left shaded facet
  ctx.beginPath();
  ctx.moveTo(cx, tipY);
  ctx.lineTo(cx - hw * 0.72, midY);
  ctx.lineTo(cx - hw * 0.98, shoulderY);
  ctx.lineTo(cx - hw * 0.54, baseY);
  ctx.lineTo(cx - hw * 0.08, baseY);
  ctx.lineTo(cx - hw * 0.14, midY * 0.98);
  ctx.closePath();
  const leftGrad = ctx.createLinearGradient(cx - hw, tipY, cx, baseY);
  leftGrad.addColorStop(0, 'rgba(12, 74, 110, 0.72)');
  leftGrad.addColorStop(0.55, 'rgba(3, 105, 161, 0.78)');
  leftGrad.addColorStop(1, 'rgba(7, 89, 133, 0.85)');
  ctx.fillStyle = leftGrad;
  ctx.fill();

  // Right bright specular facet
  ctx.beginPath();
  ctx.moveTo(cx, tipY);
  ctx.lineTo(cx + hw * 0.78, midY * 0.92);
  ctx.lineTo(cx + hw, shoulderY);
  ctx.lineTo(cx + hw * 0.52, baseY);
  ctx.lineTo(cx + hw * 0.12, baseY);
  ctx.lineTo(cx + hw * 0.08, midY * 0.94);
  ctx.closePath();
  const rightGrad = ctx.createLinearGradient(cx, tipY, cx + hw, baseY);
  rightGrad.addColorStop(0, 'rgba(240, 253, 255, 0.94)');
  rightGrad.addColorStop(0.45, 'rgba(125, 211, 252, 0.84)');
  rightGrad.addColorStop(1, 'rgba(14, 116, 144, 0.72)');
  ctx.fillStyle = rightGrad;
  ctx.fill();

  // Central highlight spine facet
  ctx.beginPath();
  ctx.moveTo(cx, tipY + 2);
  ctx.lineTo(cx + hw * 0.1, midY * 0.94);
  ctx.lineTo(cx + hw * 0.14, baseY - 2);
  ctx.lineTo(cx - hw * 0.1, baseY - 2);
  ctx.lineTo(cx - hw * 0.14, midY * 0.98);
  ctx.closePath();
  const spineGrad = ctx.createLinearGradient(cx, tipY, cx, baseY);
  spineGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  spineGrad.addColorStop(0.55, 'rgba(224, 242, 254, 0.78)');
  spineGrad.addColorStop(1, 'rgba(56, 189, 248, 0.35)');
  ctx.fillStyle = spineGrad;
  ctx.fill();

  // Internal frost fracture glints
  ctx.strokeStyle = 'rgba(240, 253, 255, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.48, shoulderY * 0.86);
  ctx.lineTo(cx + hw * 0.08, midY * 0.95);
  ctx.lineTo(cx + hw * 0.56, midY * 1.14);
  ctx.moveTo(cx - hw * 0.06, height * 0.32);
  ctx.lineTo(cx + hw * 0.28, height * 0.42);
  ctx.stroke();

  // Crisp dark-cyan bevel outline for razor clarity on light UI
  buildOuter();
  ctx.strokeStyle = 'rgba(8, 51, 68, 0.88)';
  ctx.lineWidth = 2.0;
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Secondary inner rim highlight
  ctx.strokeStyle = 'rgba(224, 242, 254, 0.68)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(cx - hw * 0.68, midY);
  ctx.lineTo(cx, tipY + 2.5);
  ctx.lineTo(cx + hw * 0.72, midY * 0.93);
  ctx.stroke();

  return c;
}

function createIceShardSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.4;

  // Jagged angular crystal fragment
  const pts: Point[] = [
    { x: cx, y: cy - r * 1.08 },
    { x: cx + r * 0.72, y: cy - r * 0.24 },
    { x: cx + r * 0.54, y: cy + r * 0.62 },
    { x: cx - r * 0.08, y: cy + r * 1.0 },
    { x: cx - r * 0.74, y: cy + r * 0.26 },
    { x: cx - r * 0.5, y: cy - r * 0.56 },
  ];

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath();
  };

  // Shaded base
  const g = ctx.createLinearGradient(cx - r, cy + r, cx + r, cy - r);
  g.addColorStop(0, 'rgba(3, 105, 161, 0.94)');
  g.addColorStop(0.48, 'rgba(56, 189, 248, 0.9)');
  g.addColorStop(1, 'rgba(224, 242, 254, 0.98)');
  trace();
  ctx.fillStyle = g;
  ctx.fill();

  // Bright facet wedge
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  ctx.lineTo(pts[1].x, pts[1].y);
  ctx.lineTo(cx + r * 0.05, cy);
  ctx.lineTo(pts[5].x, pts[5].y);
  ctx.closePath();
  ctx.fillStyle = 'rgba(240, 253, 255, 0.85)';
  ctx.fill();

  // Deep shadow facet wedge
  ctx.beginPath();
  ctx.moveTo(pts[2].x, pts[2].y);
  ctx.lineTo(pts[3].x, pts[3].y);
  ctx.lineTo(pts[4].x, pts[4].y);
  ctx.lineTo(cx + r * 0.05, cy);
  ctx.closePath();
  ctx.fillStyle = 'rgba(12, 74, 110, 0.68)';
  ctx.fill();

  // Crisp dark-cyan edge outline
  trace();
  ctx.strokeStyle = 'rgba(8, 51, 68, 0.9)';
  ctx.lineWidth = 1.8;
  ctx.lineJoin = 'round';
  ctx.stroke();

  return c;
}

function createFrostMandalaSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const R = size * 0.44;

  // Ambient frost disc backdrop
  const discGrad = ctx.createRadialGradient(cx, cy, R * 0.12, cx, cy, R);
  discGrad.addColorStop(0, 'rgba(224, 242, 254, 0.42)');
  discGrad.addColorStop(0.55, 'rgba(56, 189, 248, 0.24)');
  discGrad.addColorStop(0.88, 'rgba(12, 74, 110, 0.22)');
  discGrad.addColorStop(1, 'rgba(12, 74, 110, 0)');
  ctx.fillStyle = discGrad;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();

  const drawHex = (rad: number, rot: number, stroke: string, lw: number) => {
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = rot + (i * Math.PI) / 3;
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.stroke();
  };

  // Concentric dark-cyan contrast rings
  ctx.strokeStyle = 'rgba(8, 51, 68, 0.78)';
  ctx.lineWidth = 4.2;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.92)';
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.88, 0, Math.PI * 2);
  ctx.stroke();

  // Inner hexagram (dual interlocking triangles)
  drawHex(R * 0.72, 0, 'rgba(12, 74, 110, 0.82)', 3.6);
  drawHex(R * 0.72, 0, 'rgba(224, 242, 254, 0.94)', 1.5);
  drawHex(R * 0.72, Math.PI / 6, 'rgba(14, 116, 144, 0.74)', 2.4);
  drawHex(R * 0.72, Math.PI / 6, 'rgba(186, 230, 253, 0.9)', 1.1);

  // 6 dendritic snowflake arms + diamond vertex runes
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const cos = Math.cos(a);
    const sin = Math.sin(a);
    const px = -sin;
    const py = cos;

    // Dark-cyan arm backing
    ctx.strokeStyle = 'rgba(8, 51, 68, 0.76)';
    ctx.lineWidth = 4.0;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + cos * R * 0.98, cy + sin * R * 0.98);
    ctx.stroke();

    // Bright icy arm core + chevrons
    ctx.strokeStyle = 'rgba(240, 253, 255, 0.95)';
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx + cos * R * 0.98, cy + sin * R * 0.98);

    for (const frac of [0.38, 0.62, 0.8]) {
      const bx = cx + cos * R * frac;
      const by = cy + sin * R * frac;
      const blen = R * (0.16 - frac * 0.05);
      const tx = cx + cos * R * (frac + 0.14);
      const ty = cy + sin * R * (frac + 0.14);
      ctx.moveTo(bx, by);
      ctx.lineTo(tx + px * blen, ty + py * blen);
      ctx.moveTo(bx, by);
      ctx.lineTo(tx - px * blen, ty - py * blen);
    }
    ctx.stroke();

    // Outer diamond crystal node
    const nx = cx + cos * R * 0.88;
    const ny = cy + sin * R * 0.88;
    const nr = R * 0.068;
    ctx.beginPath();
    ctx.moveTo(nx + cos * nr, ny + sin * nr);
    ctx.lineTo(nx + px * nr * 0.65, ny + py * nr * 0.65);
    ctx.lineTo(nx - cos * nr, ny - sin * nr);
    ctx.lineTo(nx - px * nr * 0.65, ny - py * nr * 0.65);
    ctx.closePath();
    ctx.fillStyle = 'rgba(240, 253, 255, 0.96)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(8, 51, 68, 0.86)';
    ctx.lineWidth = 1.3;
    ctx.stroke();
  }

  return c;
}

function createSnowSparkleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  // Soft diamond halo
  const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r * 0.8);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  g.addColorStop(0.45, 'rgba(125, 211, 252, 0.55)');
  g.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  // Crisp 4-point star
  ctx.fillStyle = 'rgba(240, 253, 255, 0.98)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - r);
  ctx.quadraticCurveTo(cx + r * 0.14, cy - r * 0.14, cx + r, cy);
  ctx.quadraticCurveTo(cx + r * 0.14, cy + r * 0.14, cx, cy + r);
  ctx.quadraticCurveTo(cx - r * 0.14, cy + r * 0.14, cx - r, cy);
  ctx.quadraticCurveTo(cx - r * 0.14, cy - r * 0.14, cx, cy - r);
  ctx.closePath();
  ctx.fill();

  return c;
}

// ---------------------------------------------------------------------------
// Drawing Utilities
// ---------------------------------------------------------------------------
function drawRotatedSprite(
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
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function drawSpikeAnchored(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  ax: number,
  ay: number,
  angle: number,
  width: number,
  length: number,
  alpha: number
) {
  if (alpha <= 0.01 || length <= 1 || width <= 1) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(ax, ay);
  // Sprite tip points UP (-Y), so rotate by angle + PI/2
  ctx.rotate(angle + Math.PI * 0.5);
  ctx.drawImage(sprite, -width * 0.5, -length * 0.96, width, length);
  ctx.restore();
}

function drawJaggedFrostBeam(
  ctx: CanvasRenderingContext2D,
  from: Point,
  to: Point,
  widthScale: number,
  elapsed: number,
  alpha: number,
  progress: number,
  beamSeed: number
) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dist = Math.hypot(dx, dy);
  if (dist < 4 || alpha <= 0.01 || progress <= 0.01) return;

  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy;
  const py = ux;

  const endX = from.x + dx * progress;
  const endY = from.y + dy * progress;
  const activeDist = dist * progress;

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // --- LAYER 1: source-over deep arctic-blue & dark-cyan contrast sheath ---
  const pulse = 1 + Math.sin(elapsed * 0.055 + beamSeed) * 0.08;
  const baseW = 30 * widthScale * pulse;

  // Wide misty arctic outer envelope
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = `rgba(8, 51, 68, ${0.42 * alpha})`;
  ctx.lineWidth = baseW * 1.48;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Crisp deep cerulean / teal border edges for light UI readability
  ctx.strokeStyle = `rgba(12, 74, 110, ${0.76 * alpha})`;
  ctx.lineWidth = baseW * 1.06;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Solid glacier-blue beam body
  ctx.strokeStyle = `rgba(2, 132, 199, ${0.88 * alpha})`;
  ctx.lineWidth = baseW * 0.78;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Mid cyan beam channel
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.92 * alpha})`;
  ctx.lineWidth = baseW * 0.5;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // --- LAYER 2: Counter-phase sawtooth / jagged frost-lightning helix arcs ---
  const segCount = Math.max(10, Math.floor(activeDist / 26));
  const buildJaggedArc = (phaseOffset: number, ampMul: number, freq: number): Point[] => {
    const pts: Point[] = [];
    for (let i = 0; i <= segCount; i++) {
      const f = i / segCount;
      const d = f * activeDist;
      const envelope = Math.sin(Math.min(1, f * 1.02) * Math.PI);
      const rawWave = Math.sin(f * freq - elapsed * 0.038 + phaseOffset);
      // Sharpen sine into crisp sawtooth/jagged crystalline peaks
      const saw = Math.sign(rawWave) * Math.pow(Math.abs(rawWave), 0.65);
      const jitter = Math.sin(i * 17.3 + Math.floor(elapsed * 0.035) * 4.7 + beamSeed) * 0.34;
      const offset = (saw + jitter) * 20 * widthScale * ampMul * (0.28 + 0.72 * envelope);
      pts.push({
        x: from.x + ux * d + px * offset,
        y: from.y + uy * d + py * offset,
      });
    }
    return pts;
  };

  const arcA = buildJaggedArc(beamSeed, 1.05, Math.PI * 5.2);
  const arcB = buildJaggedArc(beamSeed + Math.PI, 0.96, Math.PI * 5.2);

  // Dark-cyan contrast backing behind both jagged arcs (source-over)
  for (const arc of [arcA, arcB]) {
    ctx.beginPath();
    ctx.moveTo(arc[0].x, arc[0].y);
    for (let i = 1; i < arc.length; i++) ctx.lineTo(arc[i].x, arc[i].y);
    ctx.strokeStyle = `rgba(8, 51, 68, ${0.72 * alpha})`;
    ctx.lineWidth = 6.2 * widthScale;
    ctx.stroke();

    ctx.strokeStyle = `rgba(14, 165, 233, ${0.88 * alpha})`;
    ctx.lineWidth = 3.2 * widthScale;
    ctx.stroke();
  }

  // --- LAYER 3: 'lighter' brilliant white-cyan energy core & frost lightning ---
  ctx.globalCompositeOperation = 'lighter';

  // Inner intense cyan core
  ctx.strokeStyle = `rgba(186, 230, 253, ${0.9 * alpha})`;
  ctx.lineWidth = baseW * 0.34;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Blinding white-cyan laser center
  ctx.strokeStyle = `rgba(240, 253, 255, ${0.98 * alpha})`;
  ctx.lineWidth = baseW * 0.16;
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(endX, endY);
  ctx.stroke();

  // Glowing jagged arc edges
  for (const arc of [arcA, arcB]) {
    ctx.beginPath();
    ctx.moveTo(arc[0].x, arc[0].y);
    for (let i = 1; i < arc.length; i++) ctx.lineTo(arc[i].x, arc[i].y);
    ctx.strokeStyle = `rgba(224, 242, 254, ${0.96 * alpha})`;
    ctx.lineWidth = 1.9 * widthScale;
    ctx.stroke();
  }

  ctx.restore();
}

function drawFrozenCardEncasement(
  ctx: CanvasRenderingContext2D,
  rect: RectBox,
  grow: number,
  shatterAlpha: number,
  elapsed: number
) {
  const a = grow * shatterAlpha;
  if (a <= 0.01) return;

  const pad = 5 * grow;
  const x = rect.x - pad;
  const y = rect.y - pad;
  const w = rect.width + pad * 2;
  const h = rect.height + pad * 2;

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';

  // Translucent shaded glacier frost glaze over the card
  const glaze = ctx.createLinearGradient(x, y, x + w, y + h);
  glaze.addColorStop(0, `rgba(186, 230, 253, ${0.42 * a})`);
  glaze.addColorStop(0.45, `rgba(56, 189, 248, ${0.32 * a})`);
  glaze.addColorStop(1, `rgba(12, 74, 110, ${0.48 * a})`);
  ctx.fillStyle = glaze;
  ctx.fillRect(x, y, w, h);

  // Diagonal ice sheen stripes
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const shimmer = Math.sin(elapsed * 0.014) * 14;
  ctx.fillStyle = `rgba(240, 253, 255, ${0.32 * a})`;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.1 + shimmer, y);
  ctx.lineTo(x + w * 0.28 + shimmer, y);
  ctx.lineTo(x - w * 0.08 + shimmer, y + h);
  ctx.lineTo(x - w * 0.24 + shimmer, y + h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = `rgba(224, 242, 254, ${0.24 * a})`;
  ctx.beginPath();
  ctx.moveTo(x + w * 0.56 - shimmer * 0.6, y);
  ctx.lineTo(x + w * 0.68 - shimmer * 0.6, y);
  ctx.lineTo(x + w * 0.34 - shimmer * 0.6, y + h);
  ctx.lineTo(x + w * 0.22 - shimmer * 0.6, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Sharp internal frost cracks spreading from center
  const cx = x + w * 0.5;
  const cy = y + h * 0.5;
  ctx.strokeStyle = `rgba(8, 51, 68, ${0.52 * a})`;
  ctx.lineWidth = 2.1;
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(x + w * 0.16, y + h * 0.22);
  ctx.moveTo(cx, cy);
  ctx.lineTo(x + w * 0.84, y + h * 0.18);
  ctx.moveTo(cx, cy);
  ctx.lineTo(x + w * 0.78, y + h * 0.84);
  ctx.moveTo(cx, cy);
  ctx.lineTo(x + w * 0.22, y + h * 0.78);
  ctx.stroke();

  ctx.strokeStyle = `rgba(240, 253, 255, ${0.78 * a})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  // Crisp dark-cyan bevel frame + ice-white highlight border
  ctx.strokeStyle = `rgba(8, 51, 68, ${0.86 * a})`;
  ctx.lineWidth = 3.2;
  ctx.strokeRect(x, y, w, h);

  ctx.strokeStyle = `rgba(224, 242, 254, ${0.9 * a})`;
  ctx.lineWidth = 1.25;
  ctx.strokeRect(x + 1.5, y + 1.5, Math.max(0, w - 3), Math.max(0, h - 3));

  ctx.restore();
}

function drawShockRing(ctx: CanvasRenderingContext2D, ring: ShockRing) {
  const p = clamp01(ring.life / ring.maxLife);
  const alpha = (1 - p) * (1 - p);
  if (alpha <= 0.01) return;

  ctx.save();
  ctx.translate(ring.x, ring.y);
  ctx.rotate(ring.rot);

  const buildPath = () => {
    ctx.beginPath();
    if (ring.hexagonal) {
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        const px = Math.cos(a) * ring.radius;
        const py = Math.sin(a) * ring.radius;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
    } else {
      ctx.arc(0, 0, ring.radius, 0, Math.PI * 2);
    }
  };

  // Dark-cyan contrast backing (source-over)
  buildPath();
  ctx.strokeStyle = `rgba(8, 51, 68, ${0.65 * alpha})`;
  ctx.lineWidth = ring.lineWidth * (1.35 - p * 0.55);
  ctx.stroke();

  // Luminous white-cyan front ring ('lighter')
  ctx.globalCompositeOperation = 'lighter';
  buildPath();
  ctx.strokeStyle = `rgba(224, 242, 254, ${0.94 * alpha})`;
  ctx.lineWidth = Math.max(1, ring.lineWidth * 0.45 * (1 - p * 0.5));
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const IceBeamCanvas: React.FC<SkillCanvasProps> = ({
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

    const scaleDpr = () => Math.min(2, window.devicePixelRatio || 1);
    let width = window.innerWidth;
    let height = window.innerHeight;
    let dpr = scaleDpr();

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      dpr = scaleDpr();
      canvas.width = Math.max(1, Math.floor(width * dpr));
      canvas.height = Math.max(1, Math.floor(height * dpr));
    };
    resize();
    window.addEventListener('resize', resize);

    // Pre-bake 7 custom offscreen procedural sprites once
    const iceGlowSprite = createIceGlowSprite(128);
    const arcticHaloSprite = createArcticHaloSprite(128);
    const frostMistSprite = createFrostMistSprite(160);
    const crystalSpikeSprite = createCrystalSpikeSprite(96, 160);
    const iceShardSprite = createIceShardSprite(64);
    const frostMandalaSprite = createFrostMandalaSprite(256);
    const snowSparkleSprite = createSnowSparkleSprite(64);

    // Resolve affected cards (fallback to target rect if cardRects is empty)
    const activeCards: RectBox[] =
      cardRects && cardRects.length > 0 ? cardRects.slice(0, 6) : [target];
    const cardCenters = activeCards.map(rectCenter);
    const primaryImpact = rectCenter(target);
    const aimAngle = Math.atan2(primaryImpact.y - origin.y, primaryImpact.x - origin.x);
    const ux = Math.cos(aimAngle);
    const uy = Math.sin(aimAngle);
    const px = -uy;
    const py = ux;

    const muzzlePt: Point = {
      x: origin.x + ux * 26,
      y: origin.y + uy * 26,
    };

    const rand = seededRandom(
      Math.floor(origin.x * 13 + origin.y * 7 + primaryImpact.x * 31 + activeCards.length * 97)
    );

    // Time scaling relative to default 1460ms choreography
    const ts = durationMs / 1460;
    const T_CHARGE_END = 270 * ts;
    const T_BEAM_START = 215 * ts;
    const T_BEAM_ARRIVE = 315 * ts;
    const T_IMPACT_START = 305 * ts;
    const T_BEAM_FADE_START = 635 * ts;
    const T_BEAM_END = 770 * ts;
    const T_SHATTER_BASE = 665 * ts;

    // -----------------------------------------------------------------------
    // Initialize Deterministic Scene Geometry & Stateful Particle Pools
    // -----------------------------------------------------------------------
    const chargeMotes: ChargeMote[] = [];
    for (let i = 0; i < 32; i++) {
      chargeMotes.push({
        angle: (i / 32) * Math.PI * 2 + (rand() - 0.5) * 0.25,
        startDist: 56 + rand() * 88,
        swirlSpeed: (rand() > 0.5 ? 1 : -1) * (1.8 + rand() * 1.9),
        pullSpeed: 0.72 + rand() * 0.42,
        size: 10 + rand() * 16,
        sparkle: i % 3 === 0,
        phase: rand() * Math.PI * 2,
      });
    }

    const beamShards: BeamShard[] = [];
    for (let i = 0; i < 24; i++) {
      beamShards.push({
        t: rand(),
        speed: 1.55 + rand() * 1.35,
        offset: (rand() - 0.5) * 34,
        length: 14 + rand() * 22,
        width: 5 + rand() * 7,
        tilt: (rand() - 0.5) * 0.26,
        seed: rand() * Math.PI * 2,
        bright: i % 2 === 0,
      });
    }

    const crystalSpikes: CrystalSpike[] = [];
    activeCards.forEach((card, cardIdx) => {
      const cx = card.x + card.width * 0.5;
      const cy = card.y + card.height * 0.5;
      const halfW = card.width * 0.5;
      const halfH = card.height * 0.5;
      const spikesPerCard = activeCards.length === 1 ? 14 : 9;

      for (let i = 0; i < spikesPerCard; i++) {
        const ringAngle = (i / spikesPerCard) * Math.PI * 2 + (rand() - 0.5) * 0.24;
        const cos = Math.cos(ringAngle);
        const sin = Math.sin(ringAngle);
        // Anchor near the card border so spikes visibly erupt outward around it
        const scaleToEdge = Math.min(
          Math.abs(cos) > 0.001 ? halfW / Math.abs(cos) : Infinity,
          Math.abs(sin) > 0.001 ? halfH / Math.abs(sin) : Infinity
        );
        const inset = 0.78 + rand() * 0.24;
        crystalSpikes.push({
          cardIdx,
          anchorX: cx + cos * scaleToEdge * inset,
          anchorY: cy + sin * scaleToEdge * inset,
          angle: ringAngle + (rand() - 0.5) * 0.28,
          length: 48 + rand() * 46,
          width: 22 + rand() * 16,
          delayMs: cardIdx * 28 * ts + rand() * 72 * ts,
          growMs: (95 + rand() * 55) * ts,
          shatterDelayMs: cardIdx * 22 * ts + rand() * 38 * ts,
          depthLayer: i % 2 === 0 ? 'back' : 'front',
          hueVariant: rand(),
        });
      }
    });

    const shards: IceShardParticle[] = [];
    const mistPuffs: FrostMistPuff[] = [];
    const sparkles: SparkleParticle[] = [];
    const shockRings: ShockRing[] = [];

    const cardImpacted = new Array(activeCards.length).fill(false);
    const cardShattered = new Array(activeCards.length).fill(false);
    let lastBeamEmitMs = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;
    let destroyed = false;

    const spawnMistBurst = (cx: number, cy: number, count: number, speedScale: number) => {
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const spd = (0.6 + rand() * 2.2) * speedScale;
        mistPuffs.push({
          x: cx + (rand() - 0.5) * 28,
          y: cy + (rand() - 0.5) * 24,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.35,
          drag: 0.94,
          size: 46 + rand() * 52,
          growRate: 0.65 + rand() * 0.7,
          rot: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.03,
          life: 0,
          maxLife: (420 + rand() * 320) * ts,
          alpha: 0.5 + rand() * 0.28,
        });
      }
    };

    const spawnSparkleBurst = (cx: number, cy: number, count: number, spread: number) => {
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const spd = (1.0 + rand() * 3.8) * spread;
        sparkles.push({
          x: cx + (rand() - 0.5) * 32,
          y: cy + (rand() - 0.5) * 26,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 0.6,
          drag: 0.955,
          life: 0,
          maxLife: (380 + rand() * 440) * ts,
          size: 10 + rand() * 14,
          phase: rand() * Math.PI * 2,
          rot: rand() * Math.PI,
          rotSpeed: (rand() - 0.5) * 0.09,
        });
      }
    };

    const triggerShatterForCard = (cardIdx: number) => {
      const card = activeCards[cardIdx];
      const cc = cardCenters[cardIdx];
      shockRings.push({
        x: cc.x,
        y: cc.y,
        radius: 18,
        maxRadius: Math.max(card.width, card.height) * 0.78 + 48,
        life: 0,
        maxLife: 340 * ts,
        lineWidth: 6.5,
        hexagonal: true,
        rot: rand() * Math.PI,
      });

      const count = activeCards.length === 1 ? 38 : 22;
      for (let i = 0; i < count; i++) {
        const a = rand() * Math.PI * 2;
        const spd = 3.2 + rand() * 8.4;
        const sx = cc.x + (rand() - 0.5) * card.width * 0.76;
        const sy = cc.y + (rand() - 0.5) * card.height * 0.72;
        shards.push({
          x: sx,
          y: sy,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (2.4 + rand() * 3.8),
          gravity: 0.28 + rand() * 0.12,
          drag: 0.978,
          rot: rand() * Math.PI * 2,
          rotSpeed: (rand() - 0.5) * 0.32,
          size: 11 + rand() * 17,
          stretch: 0.75 + rand() * 0.75,
          life: 0,
          maxLife: (520 + rand() * 280) * ts,
          flipPhase: rand() * Math.PI * 2,
          flipSpeed: 0.08 + rand() * 0.1,
          bright: i % 3 === 0,
          trail: [{ x: sx, y: sy }],
        });
      }
      spawnMistBurst(cc.x, cc.y, 7, 1.35);
      spawnSparkleBurst(cc.x, cc.y, 12, 1.35);
    };

    // -----------------------------------------------------------------------
    // Frame Loop (offscreen sprites only)
    // -----------------------------------------------------------------------
    const render = (now: number) => {
      if (destroyed) return;
      const elapsed = now - startTs;
      const dt = Math.min(40, Math.max(8, now - lastTs));
      const dtFactor = dt / 16.667;
      lastTs = now;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      if (elapsed >= durationMs) {
        return;
      }

      // Trigger per-card impact events at beam arrival
      if (elapsed >= T_IMPACT_START) {
        activeCards.forEach((card, idx) => {
          if (!cardImpacted[idx] && elapsed >= T_IMPACT_START + idx * 24 * ts) {
            cardImpacted[idx] = true;
            const cc = cardCenters[idx];
            shockRings.push({
              x: cc.x,
              y: cc.y,
              radius: 12,
              maxRadius: Math.max(card.width, card.height) * 0.62 + 34,
              life: 0,
              maxLife: 290 * ts,
              lineWidth: 7.5,
              hexagonal: true,
              rot: idx * 0.35,
            });
            spawnMistBurst(cc.x, cc.y, 6, 1.0);
            spawnSparkleBurst(cc.x, cc.y, 8, 1.05);
          }
        });
      }

      // Trigger staggered explosive shatter for each card
      activeCards.forEach((_, idx) => {
        if (!cardShattered[idx] && elapsed >= T_SHATTER_BASE + idx * 22 * ts) {
          cardShattered[idx] = true;
          triggerShatterForCard(idx);
        }
      });

      // Subtle camera shake during beam impact & shatter burst
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed >= T_IMPACT_START && elapsed <= T_BEAM_FADE_START) {
        const amp = 4.6 * (1 - clamp01((elapsed - T_IMPACT_START) / (320 * ts)));
        shakeX = Math.sin(elapsed * 0.14) * amp;
        shakeY = Math.cos(elapsed * 0.19) * amp;
      } else if (elapsed >= T_SHATTER_BASE && elapsed <= T_SHATTER_BASE + 160 * ts) {
        const amp = 5.4 * (1 - clamp01((elapsed - T_SHATTER_BASE) / (160 * ts)));
        shakeX = Math.sin(elapsed * 0.21) * amp;
        shakeY = Math.cos(elapsed * 0.17) * amp;
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // Cool arctic atmospheric backdrop dim for strong light-UI readability
      const dimIn = easeOutCubic(elapsed / (190 * ts));
      const dimOut =
        elapsed > 820 * ts ? 1 - easeInOutCubic((elapsed - 820 * ts) / (durationMs - 820 * ts)) : 1;
      const dimAlpha = 0.26 * dimIn * dimOut;
      if (dimAlpha > 0.005) {
        ctx.fillStyle = `rgba(8, 30, 52, ${dimAlpha})`;
        ctx.fillRect(-16, -16, width + 32, height + 32);
      }

      // ---------------------------------------------------------------------
      // Phase 1: Caster Charge — Frost Mandala & Converging Diamond Dust
      // ---------------------------------------------------------------------
      if (elapsed <= T_BEAM_END * 0.72) {
        const chargeP = clamp01(elapsed / T_CHARGE_END);
        const mandalaFade =
          elapsed <= T_CHARGE_END
            ? easeOutCubic(elapsed / (110 * ts))
            : Math.max(0, 1 - (elapsed - T_CHARGE_END) / (280 * ts));
        const scalePop = 0.42 + easeOutCubic(chargeP) * 0.68;

        // Deep arctic backdrop halo (source-over contrast)
        const haloSz = (92 + chargeP * 54) * scalePop;
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.85 * mandalaFade;
        ctx.drawImage(
          arcticHaloSprite,
          muzzlePt.x - haloSz * 0.5,
          muzzlePt.y - haloSz * 0.5,
          haloSz,
          haloSz
        );

        // Counter-rotating frost mandala crystals
        const mSz = 112 * scalePop;
        drawRotatedSprite(
          ctx,
          frostMandalaSprite,
          muzzlePt.x,
          muzzlePt.y,
          mSz,
          mSz,
          elapsed * 0.0045,
          0.92 * mandalaFade
        );
        drawRotatedSprite(
          ctx,
          frostMandalaSprite,
          muzzlePt.x,
          muzzlePt.y,
          mSz * 0.64,
          mSz * 0.64,
          -elapsed * 0.0072 + Math.PI / 6,
          0.74 * mandalaFade
        );

        // Bright converging core ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreSz = (28 + chargeP * 44) * (1 + Math.sin(elapsed * 0.06) * 0.08);
        ctx.globalAlpha = 0.94 * mandalaFade;
        ctx.drawImage(
          iceGlowSprite,
          muzzlePt.x - coreSz * 0.5,
          muzzlePt.y - coreSz * 0.5,
          coreSz,
          coreSz
        );

        // Inward spiraling diamond-dust motes during charge
        if (elapsed <= T_CHARGE_END + 45 * ts) {
          const moteFade =
            elapsed <= T_CHARGE_END
              ? 1
              : Math.max(0, 1 - (elapsed - T_CHARGE_END) / (45 * ts));
          for (const m of chargeMotes) {
            const dist = Math.max(0, m.startDist * (1 - chargeP * m.pullSpeed));
            const ang = m.angle + chargeP * m.swirlSpeed;
            const mx = muzzlePt.x + Math.cos(ang) * dist;
            const my = muzzlePt.y + Math.sin(ang) * dist;
            const spr = m.sparkle ? snowSparkleSprite : iceGlowSprite;
            const twinkle = 0.72 + 0.28 * Math.sin(elapsed * 0.04 + m.phase);
            const sz = m.size * (0.65 + 0.35 * chargeP) * twinkle;
            ctx.globalAlpha = 0.92 * moteFade;
            ctx.drawImage(spr, mx - sz * 0.5, my - sz * 0.5, sz, sz);
          }
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 2: Iconic Straight Cyan-Blue Beam + Counter-Phase Jagged Arcs
      // ---------------------------------------------------------------------
      if (elapsed >= T_BEAM_START && elapsed <= T_BEAM_END) {
        const travelP = easeOutCubic((elapsed - T_BEAM_START) / (T_BEAM_ARRIVE - T_BEAM_START));
        const beamFade =
          elapsed >= T_BEAM_FADE_START
            ? Math.max(0, 1 - (elapsed - T_BEAM_FADE_START) / (T_BEAM_END - T_BEAM_FADE_START))
            : 1;

        // Emit cold vapor mist & diamond-dust particles along the active beam
        if (elapsed - lastBeamEmitMs > 28 * ts && elapsed < T_BEAM_FADE_START) {
          lastBeamEmitMs = elapsed;
          const bt = 0.16 + rand() * 0.78;
          const bx = muzzlePt.x + (primaryImpact.x - muzzlePt.x) * bt * travelP;
          const by = muzzlePt.y + (primaryImpact.y - muzzlePt.y) * bt * travelP;
          mistPuffs.push({
            x: bx + (rand() - 0.5) * 20,
            y: by + (rand() - 0.5) * 20,
            vx: (rand() - 0.5) * 1.1,
            vy: -0.5 - rand() * 0.9,
            drag: 0.95,
            size: 30 + rand() * 26,
            growRate: 0.45,
            rot: rand() * Math.PI * 2,
            rotSpeed: (rand() - 0.5) * 0.04,
            life: 0,
            maxLife: (320 + rand() * 220) * ts,
            alpha: 0.44,
          });
          sparkles.push({
            x: bx + (rand() - 0.5) * 28,
            y: by + (rand() - 0.5) * 28,
            vx: ux * (1.2 + rand() * 2.0) + (rand() - 0.5) * 1.6,
            vy: uy * (1.2 + rand() * 2.0) + (rand() - 0.5) * 1.6,
            drag: 0.96,
            life: 0,
            maxLife: (240 + rand() * 220) * ts,
            size: 9 + rand() * 11,
            phase: rand() * Math.PI * 2,
            rot: rand() * Math.PI,
            rotSpeed: (rand() - 0.5) * 0.14,
          });
        }

        // Main Ice Beam to primary target
        drawJaggedFrostBeam(ctx, muzzlePt, primaryImpact, 1.0, elapsed, beamFade, travelP, 0);

        // Refracted secondary Ice Beams hitting every additional card
        if (activeCards.length > 1) {
          for (let i = 0; i < cardCenters.length; i++) {
            const cc = cardCenters[i];
            if (Math.hypot(cc.x - primaryImpact.x, cc.y - primaryImpact.y) < 12) continue;
            drawJaggedFrostBeam(
              ctx,
              primaryImpact,
              cc,
              0.58,
              elapsed,
              beamFade * 0.92,
              easeOutCubic((elapsed - T_BEAM_ARRIVE + 25 * ts) / (110 * ts)),
              i * 1.7 + 0.8
            );
          }
        }

        // Streaming faceted ice shards racing down the main beam corridor
        const beamLen = Math.hypot(primaryImpact.x - muzzlePt.x, primaryImpact.y - muzzlePt.y);
        for (const bs of beamShards) {
          const prog = (bs.t + (elapsed - T_BEAM_START) * 0.001 * bs.speed) % 1;
          if (prog > travelP) continue;
          const dist = prog * beamLen;
          const sx = muzzlePt.x + ux * dist + px * bs.offset;
          const sy = muzzlePt.y + uy * dist + py * bs.offset;
          drawRotatedSprite(
            ctx,
            iceShardSprite,
            sx,
            sy,
            bs.length * (bs.bright ? 1.15 : 0.92),
            bs.width * 1.5,
            aimAngle + bs.tilt + Math.PI * 0.5,
            beamFade * (bs.bright ? 0.92 : 0.72)
          );
        }

        // Impact muzzle & contact flare ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const muzzleFlare = (48 + Math.sin(elapsed * 0.07) * 8) * beamFade;
        ctx.globalAlpha = 0.9 * beamFade;
        ctx.drawImage(
          iceGlowSprite,
          muzzlePt.x - muzzleFlare * 0.5,
          muzzlePt.y - muzzleFlare * 0.5,
          muzzleFlare,
          muzzleFlare
        );

        if (travelP > 0.85) {
          const hitFlare = (88 + Math.sin(elapsed * 0.085) * 14) * beamFade;
          ctx.globalAlpha = 0.95 * beamFade;
          ctx.drawImage(
            iceGlowSprite,
            primaryImpact.x - hitFlare * 0.5,
            primaryImpact.y - hitFlare * 0.5,
            hitFlare,
            hitFlare
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Target Impact — Translucent Crystal Spike Encasement
      // ---------------------------------------------------------------------
      if (elapsed >= T_IMPACT_START) {
        // Back spikes behind card glaze
        for (const sp of crystalSpikes) {
          if (sp.depthLayer !== 'back') continue;
          const localStart = T_IMPACT_START + sp.delayMs;
          if (elapsed < localStart) continue;
          const shatterAt = T_SHATTER_BASE + sp.shatterDelayMs;
          const growP = easeOutCubic((elapsed - localStart) / sp.growMs);
          const shatterOut =
            elapsed >= shatterAt ? Math.max(0, 1 - (elapsed - shatterAt) / (65 * ts)) : 1;
          if (shatterOut <= 0.01) continue;
          drawSpikeAnchored(
            ctx,
            crystalSpikeSprite,
            sp.anchorX,
            sp.anchorY,
            sp.angle,
            sp.width * (0.75 + 0.25 * growP),
            sp.length * growP,
            0.9 * shatterOut
          );
        }

        // Translucent frosted ice glaze wrapping each affected card
        activeCards.forEach((card, idx) => {
          const localStart = T_IMPACT_START + idx * 24 * ts;
          if (elapsed < localStart) return;
          const shatterAt = T_SHATTER_BASE + idx * 22 * ts;
          const growP = easeOutCubic((elapsed - localStart) / (110 * ts));
          const shatterOut =
            elapsed >= shatterAt ? Math.max(0, 1 - (elapsed - shatterAt) / (75 * ts)) : 1;
          drawFrozenCardEncasement(ctx, card, growP, shatterOut, elapsed);
        });

        // Front crystal spikes overlapping card borders
        for (const sp of crystalSpikes) {
          if (sp.depthLayer !== 'front') continue;
          const localStart = T_IMPACT_START + sp.delayMs;
          if (elapsed < localStart) continue;
          const shatterAt = T_SHATTER_BASE + sp.shatterDelayMs;
          const growP = easeOutCubic((elapsed - localStart) / sp.growMs);
          const shatterOut =
            elapsed >= shatterAt ? Math.max(0, 1 - (elapsed - shatterAt) / (65 * ts)) : 1;
          if (shatterOut <= 0.01) continue;
          drawSpikeAnchored(
            ctx,
            crystalSpikeSprite,
            sp.anchorX,
            sp.anchorY,
            sp.angle,
            sp.width * (0.75 + 0.25 * growP),
            sp.length * growP,
            0.96 * shatterOut
          );
        }

        // Brief cold impact flash at climax (~305–430ms)
        if (elapsed >= T_IMPACT_START && elapsed <= T_IMPACT_START + 135 * ts) {
          const flashP = (elapsed - T_IMPACT_START) / (135 * ts);
          const flashAlpha = (1 - flashP) * (1 - flashP);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          for (const cc of cardCenters) {
            const fSz = 110 + flashP * 90;
            ctx.globalAlpha = 0.72 * flashAlpha;
            ctx.drawImage(iceGlowSprite, cc.x - fSz * 0.5, cc.y - fSz * 0.5, fSz, fSz);
          }
          ctx.restore();
        }
      }

      // ---------------------------------------------------------------------
      // Stateful Updates & Rendering: Mist, Shock Rings, Physics Shards, Sparkles
      // ---------------------------------------------------------------------
      // 1. Frost mist puffs (source-over billowing fog)
      for (let i = mistPuffs.length - 1; i >= 0; i--) {
        const p = mistPuffs[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          mistPuffs.splice(i, 1);
          continue;
        }
        p.vx *= Math.pow(p.drag, dtFactor);
        p.vy *= Math.pow(p.drag, dtFactor);
        p.x += p.vx * dtFactor;
        p.y += p.vy * dtFactor;
        p.size += p.growRate * dtFactor;
        p.rot += p.rotSpeed * dtFactor;
        const lifeP = p.life / p.maxLife;
        const env = lifeP < 0.22 ? lifeP / 0.22 : 1 - (lifeP - 0.22) / 0.78;
        drawRotatedSprite(ctx, frostMistSprite, p.x, p.y, p.size, p.size, p.rot, p.alpha * env);
      }

      // 2. Hexagonal crystal shock rings
      for (let i = shockRings.length - 1; i >= 0; i--) {
        const r = shockRings[i];
        r.life += dt;
        if (r.life >= r.maxLife) {
          shockRings.splice(i, 1);
          continue;
        }
        const p = easeOutCubic(r.life / r.maxLife);
        r.radius = 12 + (r.maxRadius - 12) * p;
        drawShockRing(ctx, r);
      }

      // 3. Explosive shatter physics ice shards (gravity + drag + rotation + motion trail)
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        s.vx *= Math.pow(s.drag, dtFactor);
        s.vy = s.vy * Math.pow(s.drag, dtFactor) + s.gravity * dtFactor;
        s.x += s.vx * dtFactor;
        s.y += s.vy * dtFactor;
        s.rot += s.rotSpeed * dtFactor;
        s.flipPhase += s.flipSpeed * dtFactor;

        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        const lifeP = s.life / s.maxLife;
        const alpha = lifeP < 0.68 ? 1 : 1 - (lifeP - 0.68) / 0.32;

        // Crisp ice-cyan motion trail
        if (s.trail.length >= 2) {
          ctx.save();
          ctx.strokeStyle = `rgba(125, 211, 252, ${0.42 * alpha})`;
          ctx.lineWidth = Math.max(1.2, s.size * 0.16);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let tIdx = 1; tIdx < s.trail.length; tIdx++) {
            ctx.lineTo(s.trail[tIdx].x, s.trail[tIdx].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        // Tumbling perspective width flip
        const flipScale = 0.35 + 0.65 * Math.abs(Math.cos(s.flipPhase));
        drawRotatedSprite(
          ctx,
          iceShardSprite,
          s.x,
          s.y,
          s.size * flipScale,
          s.size * s.stretch,
          s.rot,
          alpha * (s.bright ? 1 : 0.9)
        );
      }

      // 4. Diamond-dust sparkles ('lighter')
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(sp.drag, dtFactor);
        sp.vy *= Math.pow(sp.drag, dtFactor);
        sp.x += sp.vx * dtFactor;
        sp.y += sp.vy * dtFactor;
        sp.rot += sp.rotSpeed * dtFactor;
        const lifeP = sp.life / sp.maxLife;
        const env = Math.sin(lifeP * Math.PI);
        const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.032 + sp.phase);
        const sz = sp.size * twinkle;
        drawRotatedSprite(ctx, snowSparkleSprite, sp.x, sp.y, sz, sz, sp.rot, env * 0.95);
      }
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);

    return () => {
      destroyed = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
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
