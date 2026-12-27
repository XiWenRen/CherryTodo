import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface LeafParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  rot: number;
  rotVel: number;
  flipPhase: number;
  flipFreq: number;
  scale: number;
  life: number;
  maxLife: number;
  variant: 0 | 1 | 2;
  trail: Point[];
}

interface SparkMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  gravity: number;
  size: number;
  rot: number;
  rotVel: number;
  life: number;
  maxLife: number;
  bright: boolean;
  trail: Point[];
}

interface WindArcParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  angularVel: number;
  scale: number;
  alpha: number;
  life: number;
  maxLife: number;
  flip: number;
}

interface DustPuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  size: number;
  grow: number;
  life: number;
  maxLife: number;
  mist: boolean;
}

interface CrackRing {
  x: number;
  y: number;
  angle: number;
  maxRx: number;
  maxRy: number;
  life: number;
  maxLife: number;
  seed: number;
}

interface ChargeMote {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  isLeaf: boolean;
}

interface VineSpec {
  id: number;
  startDelay: number;
  extendDur: number;
  holdDur: number;
  retractDur: number;
  target: Point;
  side: number; // -1 or 1 arch direction
  archScale: number;
  baseWidth: number;
  waveFreq: number;
  waveAmp: number;
  budOffsets: Array<{ s: number; side: number; scale: number; variant: 0 | 1 }>;
  cracked: boolean;
  crackAt: number;
  history: Point[][];
}

// ---------------------------------------------------------------------------
// Math / Geometry Helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return v <= 0 ? 0 : v >= 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const k = 1 - clamp01(t);
  return 1 - k * k * k;
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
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

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function computeVineTargets(target: RectBox, cardRects: RectBox[]): Point[] {
  const fallbackCenter = getRectCenter(target);
  const w = Math.max(96, target.width || 160);
  const h = Math.max(60, target.height || 100);

  if (cardRects.length >= 4) {
    return [
      getRectCenter(cardRects[0]),
      getRectCenter(cardRects[1]),
      getRectCenter(cardRects[2]),
      getRectCenter(cardRects[3]),
    ];
  }
  if (cardRects.length === 3) {
    const c0 = getRectCenter(cardRects[0]);
    const c1 = getRectCenter(cardRects[1]);
    const c2 = getRectCenter(cardRects[2]);
    return [
      c1,
      c0,
      c2,
      { x: (c0.x + c2.x) * 0.5, y: (c0.y + c2.y) * 0.5 - 12 },
    ];
  }
  if (cardRects.length === 2) {
    const c0 = getRectCenter(cardRects[0]);
    const c1 = getRectCenter(cardRects[1]);
    return [
      c0,
      c1,
      { x: c0.x + 28, y: c0.y - 22 },
      { x: c1.x - 24, y: c1.y + 18 },
    ];
  }
  if (cardRects.length === 1) {
    const c = getRectCenter(cardRects[0]);
    const cw = Math.max(80, cardRects[0].width);
    const ch = Math.max(48, cardRects[0].height);
    return [
      { x: c.x - cw * 0.22, y: c.y - ch * 0.14 },
      { x: c.x + cw * 0.24, y: c.y + ch * 0.12 },
      { x: c.x + cw * 0.08, y: c.y - ch * 0.22 },
      { x: c.x - cw * 0.06, y: c.y + ch * 0.08 },
    ];
  }
  return [
    { x: fallbackCenter.x, y: fallbackCenter.y },
    { x: fallbackCenter.x - w * 0.3, y: fallbackCenter.y + h * 0.18 },
    { x: fallbackCenter.x + w * 0.32, y: fallbackCenter.y - h * 0.18 },
    { x: fallbackCenter.x + w * 0.08, y: fallbackCenter.y + h * 0.12 },
  ];
}

// ---------------------------------------------------------------------------
// 8 Custom Offscreen Procedural Sprites (Pure Canvas2D, Zero Filter Blur)
// ---------------------------------------------------------------------------
function createVeinedLeafSprite(
  size: number,
  palette: {
    outline: string;
    dark: string;
    mid: string;
    light: string;
    vein: string;
    spec: string;
  },
  curled = false
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const len = size * 0.41;
  const wid = curled ? size * 0.14 : size * 0.22;

  ctx.save();
  ctx.translate(cx, cy);

  // Leaf silhouette
  ctx.beginPath();
  ctx.moveTo(-len, 2);
  if (curled) {
    ctx.bezierCurveTo(-len * 0.45, -wid * 1.65, len * 0.32, -wid * 1.35, len, -size * 0.1);
    ctx.bezierCurveTo(len * 0.4, wid * 0.55, -len * 0.35, wid * 0.45, -len, 2);
  } else {
    ctx.bezierCurveTo(-len * 0.52, -wid * 1.32, len * 0.28, -wid * 1.15, len, 0);
    ctx.bezierCurveTo(len * 0.28, wid * 1.15, -len * 0.52, wid * 1.32, -len, 2);
  }
  ctx.closePath();

  const bodyGrad = ctx.createLinearGradient(-len, -wid, len, wid);
  bodyGrad.addColorStop(0, palette.dark);
  bodyGrad.addColorStop(0.45, palette.mid);
  bodyGrad.addColorStop(1, palette.light);
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  // Top-half sunlit highlight facet
  ctx.save();
  ctx.clip();
  ctx.fillStyle = palette.spec;
  ctx.beginPath();
  ctx.moveTo(-len, 0);
  ctx.bezierCurveTo(-len * 0.4, -wid * 1.28, len * 0.25, -wid * 1.05, len, -2);
  ctx.lineTo(-len * 0.1, 0);
  ctx.closePath();
  ctx.fill();

  // Lateral veins
  ctx.strokeStyle = palette.vein;
  ctx.lineWidth = Math.max(1, size * 0.022);
  ctx.lineCap = 'round';
  const veinCount = curled ? 3 : 4;
  for (let i = 0; i < veinCount; i++) {
    const t = -0.58 + (i / (veinCount - 1)) * 1.12;
    const vx = t * len;
    const vy = curled ? -size * 0.03 * (i - 1) : 0;
    const span = (1 - Math.abs(t) * 0.65) * wid * 0.85;
    ctx.beginPath();
    ctx.moveTo(vx, vy);
    ctx.quadraticCurveTo(vx + len * 0.12, vy - span * 0.62, vx + len * 0.22, vy - span);
    ctx.stroke();
    if (!curled) {
      ctx.beginPath();
      ctx.moveTo(vx, vy);
      ctx.quadraticCurveTo(vx + len * 0.1, vy + span * 0.58, vx + len * 0.2, vy + span * 0.92);
      ctx.stroke();
    }
  }

  // Central midrib
  ctx.strokeStyle = palette.vein;
  ctx.lineWidth = Math.max(1.2, size * 0.036);
  ctx.beginPath();
  ctx.moveTo(-len * 1.02, 2);
  ctx.quadraticCurveTo(0, curled ? -size * 0.05 : -1, len * 0.88, curled ? -size * 0.08 : 0);
  ctx.stroke();
  ctx.restore();

  // Crisp botanical ink outline for light UI contrast
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = Math.max(1.4, size * 0.036);
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Short petiole stem
  ctx.beginPath();
  ctx.moveTo(-len, 2);
  ctx.lineTo(-len - size * 0.06, 4);
  ctx.strokeStyle = palette.outline;
  ctx.lineWidth = Math.max(1.4, size * 0.032);
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
  return c;
}

function createWhipCrackFlashSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;

  // Soft outer lime aura
  const halo = ctx.createRadialGradient(r, r, 0, r, r, r);
  halo.addColorStop(0, 'rgba(247, 254, 231, 0.95)');
  halo.addColorStop(0.22, 'rgba(134, 239, 172, 0.72)');
  halo.addColorStop(0.55, 'rgba(34, 197, 94, 0.28)');
  halo.addColorStop(1, 'rgba(22, 163, 74, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);

  // Outer emerald kinetic star spikes
  const spikeCount = 12;
  ctx.beginPath();
  for (let i = 0; i < spikeCount * 2; i++) {
    const a = (i / (spikeCount * 2)) * Math.PI * 2;
    const isOuter = i % 2 === 0;
    const longAxis = i % 4 === 0 ? 1.0 : 0.76;
    const rad = isOuter ? r * 0.92 * longAxis : r * 0.17;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  const starGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.92);
  starGrad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  starGrad.addColorStop(0.32, 'rgba(217, 249, 157, 0.96)');
  starGrad.addColorStop(0.68, 'rgba(74, 222, 128, 0.78)');
  starGrad.addColorStop(1, 'rgba(22, 163, 74, 0.12)');
  ctx.fillStyle = starGrad;
  ctx.fill();

  // Sharp inner anime cross flash
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI * 0.125;
    const rad = i % 2 === 0 ? r * 0.62 : r * 0.12;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();

  ctx.restore();
  return c;
}

function createRadialGlowSprite(
  size: number,
  stops: Array<[number, string]>
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) {
    g.addColorStop(offset, color);
  }
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createWindCurlSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  ctx.save();
  ctx.translate(r, r);

  const grad = ctx.createLinearGradient(-r * 0.8, 0, r * 0.8, 0);
  grad.addColorStop(0, 'rgba(22, 163, 74, 0)');
  grad.addColorStop(0.28, 'rgba(22, 163, 74, 0.55)');
  grad.addColorStop(0.62, 'rgba(134, 239, 172, 0.85)');
  grad.addColorStop(0.86, 'rgba(240, 253, 244, 0.92)');
  grad.addColorStop(1, 'rgba(240, 253, 244, 0)');

  // Tapered sweeping wind crescent
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.78, Math.PI * 0.92, Math.PI * 1.98, false);
  ctx.arc(0, 4, r * 0.62, Math.PI * 1.94, Math.PI * 0.96, true);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Secondary dark-forest trailing edge line for light UI contrast
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.79, Math.PI * 1.05, Math.PI * 1.88, false);
  ctx.strokeStyle = 'rgba(20, 83, 45, 0.34)';
  ctx.lineWidth = Math.max(1.2, size * 0.018);
  ctx.lineCap = 'round';
  ctx.stroke();

  ctx.restore();
  return c;
}

function createSparkMoteSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.28, 'rgba(217, 249, 157, 0.92)');
  g.addColorStop(0.62, 'rgba(34, 197, 94, 0.45)');
  g.addColorStop(1, 'rgba(21, 128, 61, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(r, r);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r * 0.64 : r * 0.14;
    const x = Math.cos(a) * rad;
    const y = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  return c;
}

// ---------------------------------------------------------------------------
// Organic Tapered Vine Geometry & Rendering
// ---------------------------------------------------------------------------
function buildVineSpine(
  origin: Point,
  target: Point,
  side: number,
  archScale: number,
  waveFreq: number,
  waveAmp: number,
  phase: number,
  reach: number,
  retractWhip: number,
  segments = 36
): Point[] {
  const dx = target.x - origin.x;
  const dy = target.y - origin.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;
  const px = -uy * side;
  const py = ux * side;

  const arch = Math.min(220, Math.max(68, dist * 0.34)) * archScale;
  const sway = Math.sin(phase * 1.15) * (18 + retractWhip * 26);

  const p0 = origin;
  const p1: Point = {
    x: origin.x + ux * dist * 0.24 + px * (arch * 0.92 + sway),
    y: origin.y + uy * dist * 0.24 + py * (arch * 0.92 + sway),
  };
  const p2: Point = {
    x: origin.x + ux * dist * 0.72 - px * (arch * 0.36 - sway * 0.6),
    y: origin.y + uy * dist * 0.72 - py * (arch * 0.36 - sway * 0.6),
  };
  const p3: Point = {
    x: target.x + px * retractWhip * 22,
    y: target.y + py * retractWhip * 22,
  };

  const maxT = Math.max(0.02, reach);
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const s = i / segments;
    const t = s * maxT;
    const base = evalCubicBezier(p0, p1, p2, p3, t);

    // Compute approximate tangent for organic traveling whip wave
    const tNext = Math.min(1, t + 0.018);
    const next = evalCubicBezier(p0, p1, p2, p3, tNext);
    const tx = next.x - base.x;
    const ty = next.y - base.y;
    const tLen = Math.hypot(tx, ty) || 1;
    const nx = -ty / tLen;
    const ny = tx / tLen;

    const envelope = Math.sin(s * Math.PI);
    const tipCurl = Math.pow(s, 3.2) * (1 - reach * 0.35) * 14 * side;
    const wave =
      Math.sin(s * waveFreq - phase * 1.65) * waveAmp * envelope * (1 + retractWhip * 0.55) +
      tipCurl;

    pts.push({
      x: base.x + nx * wave,
      y: base.y + ny * wave,
    });
  }
  return pts;
}

function drawTaperedVine(
  ctx: CanvasRenderingContext2D,
  spine: Point[],
  baseWidth: number,
  alpha: number,
  budOffsets: VineSpec['budOffsets'],
  leafEmerald: HTMLCanvasElement,
  leafChartreuse: HTMLCanvasElement,
  elapsed: number,
  budBloom: number
) {
  const n = spine.length;
  if (n < 3 || alpha <= 0.01) return;

  const leftPts: Point[] = [];
  const rightPts: Point[] = [];
  const highlightPts: Point[] = [];
  const normals: Point[] = [];

  for (let i = 0; i < n; i++) {
    const s = i / (n - 1);
    const prev = spine[Math.max(0, i - 1)];
    const next = spine[Math.min(n - 1, i + 1)];
    const tx = next.x - prev.x;
    const ty = next.y - prev.y;
    const len = Math.hypot(tx, ty) || 1;
    const nx = -ty / len;
    const ny = tx / len;
    normals.push({ x: nx, y: ny });

    // Organic tapered botanical silhouette: thick fibrous root, slender whipping tip
    const taper = Math.pow(1 - s, 0.72);
    const nodeBulge = 1 + Math.sin(s * Math.PI * 10) * 0.08 * (1 - s);
    const halfW = Math.max(1.2, baseWidth * 0.5 * taper * nodeBulge);

    leftPts.push({ x: spine[i].x + nx * halfW, y: spine[i].y + ny * halfW });
    rightPts.push({ x: spine[i].x - nx * halfW, y: spine[i].y - ny * halfW });
    highlightPts.push({
      x: spine[i].x + nx * (halfW * 0.42),
      y: spine[i].y + ny * (halfW * 0.42),
    });
  }

  const traceBody = () => {
    ctx.beginPath();
    ctx.moveTo(leftPts[0].x, leftPts[0].y);
    for (let i = 1; i < n; i++) {
      ctx.lineTo(leftPts[i].x, leftPts[i].y);
    }
    for (let i = n - 1; i >= 0; i--) {
      ctx.lineTo(rightPts[i].x, rightPts[i].y);
    }
    ctx.closePath();
  };

  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;

  // 1. Deep forest-green ink outline (light UI readability first)
  traceBody();
  ctx.fillStyle = '#14532D';
  ctx.fill();
  ctx.strokeStyle = '#052E16';
  ctx.lineWidth = 3.2;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.stroke();

  // 2. Emerald upper/core gradient body clipped to tapered trunk
  ctx.save();
  traceBody();
  ctx.clip();

  // Vibrant emerald stroke down the center-upper side for rounded cylindrical volume
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = spine[i];
    const nr = normals[i];
    const off = (1 - i / (n - 1)) * baseWidth * 0.12;
    const x = p.x + nr.x * off;
    const y = p.y + nr.y * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = '#16A34A';
  ctx.lineWidth = baseWidth * 0.72;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Lighter emerald-lime sunlit upper ridge
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = highlightPts[i];
    if (i === 0) ctx.moveTo(p.x, p.y);
    else ctx.lineTo(p.x, p.y);
  }
  ctx.strokeStyle = '#4ADE80';
  ctx.lineWidth = Math.max(2, baseWidth * 0.34);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.stroke();

  // Crisp pale-lime specular edge near the whipping tip
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const p = spine[i];
    const nr = normals[i];
    const off = (1 - i / (n - 1)) * baseWidth * 0.28 + 0.6;
    const x = p.x + nr.x * off;
    const y = p.y + nr.y * off;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.strokeStyle = 'rgba(220, 252, 231, 0.85)';
  ctx.lineWidth = Math.max(1.2, baseWidth * 0.14);
  ctx.lineCap = 'round';
  ctx.stroke();

  // Diagonal fibrous bark striations / growth nodes
  ctx.strokeStyle = 'rgba(5, 46, 22, 0.42)';
  ctx.lineWidth = 1.5;
  for (let i = 3; i < n - 3; i += 3) {
    const l = leftPts[i];
    const r = rightPts[Math.min(n - 1, i + 1)];
    ctx.beginPath();
    ctx.moveTo(l.x, l.y);
    ctx.lineTo(r.x, r.y);
    ctx.stroke();
  }
  ctx.restore();

  // 3. Sprouting veined leaf buds along the spline
  for (const bud of budOffsets) {
    const idx = Math.min(n - 2, Math.max(1, Math.floor(bud.s * (n - 1))));
    const p = spine[idx];
    const prev = spine[idx - 1];
    const next = spine[idx + 1];
    const angle = Math.atan2(next.y - prev.y, next.x - prev.x);
    const flutter = Math.sin(elapsed * 0.018 + bud.s * 12) * 0.18;
    const leafAngle = angle + bud.side * (0.85 + flutter);
    const sz = (18 + bud.scale * 12) * clamp01(budBloom * 1.15);
    if (sz < 2) continue;

    ctx.save();
    ctx.translate(p.x + normals[idx].x * bud.side * 4, p.y + normals[idx].y * bud.side * 4);
    ctx.rotate(leafAngle);
    const sprite = bud.variant === 0 ? leafEmerald : leafChartreuse;
    ctx.drawImage(sprite, -sz * 0.15, -sz * 0.5, sz, sz);
    ctx.restore();
  }

  ctx.restore();
}

function drawGhostMotionTrail(
  ctx: CanvasRenderingContext2D,
  history: Point[][],
  baseWidth: number,
  alpha: number
) {
  for (let h = 0; h < history.length; h++) {
    const pts = history[h];
    if (pts.length < 3) continue;
    const ageFrac = (h + 1) / (history.length + 1);
    const trailAlpha = alpha * ageFrac * 0.24;
    if (trailAlpha <= 0.01) continue;

    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = trailAlpha;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = h % 2 === 0 ? '#16A34A' : '#86EFAC';
    ctx.lineWidth = Math.max(2, baseWidth * (0.48 + ageFrac * 0.35));
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();

    // Crisp outer wind-streak edge at tip half
    const tipStart = Math.floor(pts.length * 0.45);
    ctx.beginPath();
    ctx.moveTo(pts[tipStart].x, pts[tipStart].y);
    for (let i = tipStart + 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.strokeStyle = 'rgba(240, 253, 244, 0.72)';
    ctx.lineWidth = 2.4 * ageFrac;
    ctx.stroke();
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Main Component
// ---------------------------------------------------------------------------
export const VineWhipCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // -----------------------------------------------------------------------
    // Pre-bake 8 offscreen procedural sprites (Zero runtime shadow filters)
    // -----------------------------------------------------------------------
    const leafEmeraldSprite = createVeinedLeafSprite(76, {
      outline: '#052E16',
      dark: '#14532D',
      mid: '#16A34A',
      light: '#4ADE80',
      vein: 'rgba(220, 252, 231, 0.72)',
      spec: 'rgba(187, 247, 208, 0.24)',
    });

    const leafChartreuseSprite = createVeinedLeafSprite(68, {
      outline: '#14532D',
      dark: '#15803D',
      mid: '#65A30D',
      light: '#BEF264',
      vein: 'rgba(247, 254, 231, 0.78)',
      spec: 'rgba(236, 252, 203, 0.28)',
    });

    const leafCurledSprite = createVeinedLeafSprite(
      68,
      {
        outline: '#052E16',
        dark: '#064E3B',
        mid: '#059669',
        light: '#34D399',
        vein: 'rgba(209, 250, 229, 0.65)',
        spec: 'rgba(167, 243, 208, 0.2)',
      },
      true
    );

    const whipCrackFlashSprite = createWhipCrackFlashSprite(168);

    const emeraldGlowSprite = createRadialGlowSprite(128, [
      [0, 'rgba(247, 254, 231, 0.96)'],
      [0.24, 'rgba(134, 239, 172, 0.76)'],
      [0.58, 'rgba(22, 163, 74, 0.34)'],
      [1, 'rgba(20, 83, 45, 0)'],
    ]);

    const deepAuraSprite = createRadialGlowSprite(140, [
      [0, 'rgba(20, 83, 45, 0.56)'],
      [0.45, 'rgba(6, 78, 59, 0.32)'],
      [0.78, 'rgba(5, 46, 22, 0.12)'],
      [1, 'rgba(5, 46, 22, 0)'],
    ]);

    const windCurlSprite = createWindCurlSprite(136);
    const sparkMoteSprite = createSparkMoteSprite(48);

    const leafSprites = [leafEmeraldSprite, leafChartreuseSprite, leafCurledSprite];

    // -----------------------------------------------------------------------
    // Scale timeline ratios relative to default 1420ms
    // -----------------------------------------------------------------------
    const durScale = Math.max(0.5, durationMs / 1420);
    const ms = (v: number) => v * durScale;

    const targets = computeVineTargets(target, cardRects);

    const vines: VineSpec[] = [
      {
        id: 0,
        startDelay: ms(165),
        extendDur: ms(205),
        holdDur: ms(270),
        retractDur: ms(340),
        target: targets[0],
        side: -1,
        archScale: 1.05,
        baseWidth: 18,
        waveFreq: 9.2,
        waveAmp: 15,
        budOffsets: [
          { s: 0.22, side: -1, scale: 0.9, variant: 0 },
          { s: 0.44, side: 1, scale: 1.05, variant: 1 },
          { s: 0.66, side: -1, scale: 0.85, variant: 0 },
          { s: 0.82, side: 1, scale: 0.65, variant: 1 },
        ],
        cracked: false,
        crackAt: 0,
        history: [],
      },
      {
        id: 1,
        startDelay: ms(235),
        extendDur: ms(215),
        holdDur: ms(250),
        retractDur: ms(330),
        target: targets[1],
        side: 1,
        archScale: 0.95,
        baseWidth: 16,
        waveFreq: 10.4,
        waveAmp: 13,
        budOffsets: [
          { s: 0.26, side: 1, scale: 0.82, variant: 1 },
          { s: 0.5, side: -1, scale: 0.96, variant: 0 },
          { s: 0.74, side: 1, scale: 0.72, variant: 1 },
        ],
        cracked: false,
        crackAt: 0,
        history: [],
      },
      {
        id: 2,
        startDelay: ms(305),
        extendDur: ms(210),
        holdDur: ms(230),
        retractDur: ms(320),
        target: targets[2],
        side: -1,
        archScale: 1.24,
        baseWidth: 15,
        waveFreq: 11.2,
        waveAmp: 16,
        budOffsets: [
          { s: 0.28, side: -1, scale: 0.88, variant: 0 },
          { s: 0.54, side: 1, scale: 0.92, variant: 1 },
          { s: 0.78, side: -1, scale: 0.66, variant: 0 },
        ],
        cracked: false,
        crackAt: 0,
        history: [],
      },
      {
        id: 3,
        startDelay: ms(385),
        extendDur: ms(215),
        holdDur: ms(210),
        retractDur: ms(310),
        target: targets[3],
        side: 1,
        archScale: 1.15,
        baseWidth: 14,
        waveFreq: 12.0,
        waveAmp: 14,
        budOffsets: [
          { s: 0.3, side: 1, scale: 0.8, variant: 0 },
          { s: 0.58, side: -1, scale: 0.88, variant: 1 },
          { s: 0.8, side: 1, scale: 0.62, variant: 1 },
        ],
        cracked: false,
        crackAt: 0,
        history: [],
      },
    ];

    // Pre-seeded Angle 1 charge motes
    const chargeMotes: ChargeMote[] = Array.from({ length: 18 }, (_, i) => ({
      angle: (i / 18) * Math.PI * 2 + Math.random() * 0.35,
      startDist: 46 + Math.random() * 58,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (2.6 + Math.random() * 1.4),
      pullSpeed: 0.75 + Math.random() * 0.25,
      size: 14 + Math.random() * 14,
      isLeaf: i % 3 === 0,
    }));

    // Real stateful particle arrays
    const leaves: LeafParticle[] = [];
    const sparks: SparkMote[] = [];
    const windArcs: WindArcParticle[] = [];
    const dustPuffs: DustPuff[] = [];
    const crackRings: CrackRing[] = [];

    // Seed a couple of initial sprouting wind curls around caster
    for (let i = 0; i < 4; i++) {
      windArcs.push({
        x: origin.x,
        y: origin.y,
        vx: (Math.random() - 0.5) * 0.04,
        vy: -0.02 - Math.random() * 0.03,
        angle: (i / 4) * Math.PI * 2,
        angularVel: (i % 2 === 0 ? 1 : -1) * (0.008 + Math.random() * 0.004),
        scale: 0.55 + Math.random() * 0.35,
        alpha: 0.82,
        life: 0,
        maxLife: ms(380 + Math.random() * 160),
        flip: i % 2 === 0 ? 1 : -1,
      });
    }

    let shakeMag = 0;
    let lastTs = performance.now();
    const startTs = lastTs;
    let rafId = 0;
    let lastLeafTrailTs = 0;

    const spawnCrackImpact = (pt: Point, impactAngle: number, seed: number) => {
      shakeMag = Math.min(11, shakeMag + 5.2);

      // Shockwave ellipse ring
      crackRings.push({
        x: pt.x,
        y: pt.y,
        angle: impactAngle,
        maxRx: 68 + (seed % 3) * 14,
        maxRy: 26 + (seed % 2) * 10,
        life: 0,
        maxLife: ms(340),
        seed,
      });

      // Wind-curl gust kicked outward at impact
      for (let w = 0; w < 2; w++) {
        windArcs.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(impactAngle + (w === 0 ? 0.5 : -0.5)) * 0.09,
          vy: Math.sin(impactAngle + (w === 0 ? 0.5 : -0.5)) * 0.09,
          angle: impactAngle + w * Math.PI,
          angularVel: (w === 0 ? 1 : -1) * 0.011,
          scale: 0.72 + Math.random() * 0.32,
          alpha: 0.88,
          life: 0,
          maxLife: ms(360 + Math.random() * 120),
          flip: w === 0 ? 1 : -1,
        });
      }

      // Scattering veined emerald & chartreuse leaves (gravity + sway + 3D flip)
      const leafCount = 9;
      for (let i = 0; i < leafCount; i++) {
        const ang = (i / leafCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.55;
        const speed = 0.16 + Math.random() * 0.32;
        leaves.push({
          x: pt.x + (Math.random() - 0.5) * 14,
          y: pt.y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed + Math.cos(impactAngle) * 0.07,
          vy: Math.sin(ang) * speed - 0.14 - Math.random() * 0.1,
          gravity: 0.00042 + Math.random() * 0.00024,
          drag: 0.992,
          swayPhase: Math.random() * Math.PI * 2,
          swayFreq: 0.007 + Math.random() * 0.005,
          swayAmp: 0.00045 + Math.random() * 0.0004,
          rot: Math.random() * Math.PI * 2,
          rotVel: (Math.random() - 0.5) * 0.012,
          flipPhase: Math.random() * Math.PI * 2,
          flipFreq: 0.009 + Math.random() * 0.007,
          scale: 0.34 + Math.random() * 0.36,
          life: 0,
          maxLife: ms(640 + Math.random() * 340),
          variant: (i % 3) as 0 | 1 | 2,
          trail: [],
        });
      }

      // Crisp green spark motes with short trails
      const sparkCount = 12;
      for (let i = 0; i < sparkCount; i++) {
        const ang = (i / sparkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
        const speed = 0.24 + Math.random() * 0.38;
        sparks.push({
          x: pt.x,
          y: pt.y,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.05,
          drag: 0.96,
          gravity: 0.00018,
          size: 10 + Math.random() * 14,
          rot: Math.random() * Math.PI,
          rotVel: (Math.random() - 0.5) * 0.01,
          life: 0,
          maxLife: ms(260 + Math.random() * 210),
          bright: i % 2 === 0,
          trail: [],
        });
      }

      // Soft botanical mist / dust puffs behind the crack
      for (let i = 0; i < 4; i++) {
        const ang = Math.random() * Math.PI * 2;
        const speed = 0.05 + Math.random() * 0.1;
        dustPuffs.push({
          x: pt.x + (Math.random() - 0.5) * 18,
          y: pt.y + (Math.random() - 0.5) * 18,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 0.04,
          drag: 0.97,
          size: 26 + Math.random() * 22,
          grow: 0.08 + Math.random() * 0.06,
          life: 0,
          maxLife: ms(360 + Math.random() * 200),
          mist: i % 2 === 0,
        });
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(34, Math.max(8, now - lastTs));
      lastTs = now;
      const elapsed = now - startTs;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Update brief micro camera shake
      shakeMag *= Math.pow(0.84, dt / 16.67);
      const sx = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const sy = shakeMag > 0.2 ? (Math.random() - 0.5) * shakeMag * 2 : 0;

      ctx.save();
      ctx.translate(sx, sy);

      // ---------------------------------------------------------------------
      // Subtle ambient botanical contrast wash during climax (light UI safe)
      // ---------------------------------------------------------------------
      const climaxIn = clamp01((elapsed - ms(160)) / ms(180));
      const climaxOut = clamp01((elapsed - ms(740)) / ms(540));
      const washAlpha = climaxIn * (1 - climaxOut) * 0.09;
      if (washAlpha > 0.002) {
        ctx.fillStyle = `rgba(6, 78, 59, ${washAlpha.toFixed(4)})`;
        ctx.fillRect(-16, -16, width + 32, height + 32);
      }

      // ---------------------------------------------------------------------
      // ANGLE 1: Caster / Charge — coiling emerald tendrils & bulb glow (0-360ms)
      // ---------------------------------------------------------------------
      if (elapsed < ms(420)) {
        const chargeP = clamp01(elapsed / ms(280));
        const chargeFade = elapsed > ms(260) ? 1 - clamp01((elapsed - ms(260)) / ms(160)) : 1;

        // Deep forest aura first (source-over) for crisp contrast
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 0.85 * chargeFade;
        const auraSz = 90 + easeOutCubic(chargeP) * 90;
        ctx.drawImage(
          deepAuraSprite,
          origin.x - auraSz * 0.5,
          origin.y - auraSz * 0.5,
          auraSz,
          auraSz
        );

        // 4 coiling emerald botanical whips unfurling from origin
        const coilCount = 4;
        for (let c = 0; c < coilCount; c++) {
          const baseAng = (c / coilCount) * Math.PI * 2 + chargeP * 2.2;
          const coilPts: Point[] = [];
          const steps = 16;
          const coilReach = (28 + easeOutBack(chargeP) * 58) * (0.86 + (c % 2) * 0.16);
          for (let i = 0; i <= steps; i++) {
            const s = i / steps;
            const ang = baseAng + s * 2.35 * (c % 2 === 0 ? 1 : -1);
            const rad = s * coilReach;
            coilPts.push({
              x: origin.x + Math.cos(ang) * rad,
              y: origin.y + Math.sin(ang) * rad,
            });
          }
          drawTaperedVine(
            ctx,
            coilPts,
            9.5 * (0.65 + 0.35 * chargeP),
            0.88 * chargeFade,
            [
              { s: 0.48, side: c % 2 === 0 ? 1 : -1, scale: 0.52, variant: 1 },
              { s: 0.78, side: c % 2 === 0 ? -1 : 1, scale: 0.42, variant: 0 },
            ],
            leafEmeraldSprite,
            leafChartreuseSprite,
            elapsed,
            chargeP
          );
        }

        // Inward swirling charge leaves
        for (const m of chargeMotes) {
          if (!m.isLeaf) continue;
          const dist = Math.max(4, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const lx = origin.x + Math.cos(ang) * dist;
          const ly = origin.y + Math.sin(ang) * dist;
          ctx.save();
          ctx.globalAlpha = 0.86 * chargeFade;
          ctx.translate(lx, ly);
          ctx.rotate(ang + Math.PI * 0.5);
          ctx.drawImage(leafChartreuseSprite, -m.size * 0.5, -m.size * 0.5, m.size, m.size);
          ctx.restore();
        }
        ctx.restore();

        // Additive bright emerald bulb core glow layered AFTER source-over coils
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (0.45 + chargeP * 0.5) * chargeFade;
        const glowSz = 56 + chargeP * 68;
        ctx.drawImage(
          emeraldGlowSprite,
          origin.x - glowSz * 0.5,
          origin.y - glowSz * 0.5,
          glowSz,
          glowSz
        );
        for (const m of chargeMotes) {
          if (m.isLeaf) continue;
          const dist = Math.max(4, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const sz = m.size * 0.9;
          ctx.drawImage(sparkMoteSprite, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Dust / Chlorophyll Mist Puffs (behind vines)
      // ---------------------------------------------------------------------
      for (let i = dustPuffs.length - 1; i >= 0; i--) {
        const d = dustPuffs[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          dustPuffs.splice(i, 1);
          continue;
        }
        d.x += d.vx * dt;
        d.y += d.vy * dt;
        d.vx *= Math.pow(d.drag, dt / 16.67);
        d.vy *= Math.pow(d.drag, dt / 16.67);
        d.size += d.grow * dt;

        const p = d.life / d.maxLife;
        const a = Math.sin(p * Math.PI) * 0.48;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
        ctx.drawImage(
          d.mist ? emeraldGlowSprite : deepAuraSprite,
          d.x - d.size * 0.5,
          d.y - d.size * 0.5,
          d.size,
          d.size
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // ANGLE 2: Trajectory — 4 Tapered Organic Snapping Emerald Vines
      // ---------------------------------------------------------------------
      const pendingFlashes: Array<{ pt: Point; p: number; rot: number; scale: number }> = [];

      for (const vine of vines) {
        const localT = elapsed - vine.startDelay;
        if (localT < 0) continue;

        const totalVineDur = vine.extendDur + vine.holdDur + vine.retractDur;
        if (localT > totalVineDur) continue;

        let reach = 1;
        let alpha = 1;
        let retractWhip = 0;
        let budBloom = 1;

        if (localT < vine.extendDur) {
          const ep = localT / vine.extendDur;
          reach = easeOutCubic(ep);
          budBloom = clamp01((ep - 0.18) / 0.65);
          alpha = clamp01(ep / 0.18);
        } else if (localT < vine.extendDur + vine.holdDur) {
          reach = 1;
          retractWhip = Math.sin(((localT - vine.extendDur) / vine.holdDur) * Math.PI) * 0.45;
          if (!vine.cracked) {
            vine.cracked = true;
            vine.crackAt = elapsed;
            const impactAng = Math.atan2(vine.target.y - origin.y, vine.target.x - origin.x);
            spawnCrackImpact(vine.target, impactAng, vine.id + 1);
          }
        } else {
          const rp = (localT - vine.extendDur - vine.holdDur) / vine.retractDur;
          reach = 1 - easeInCubic(rp);
          retractWhip = Math.sin(rp * Math.PI) * 0.9;
          alpha = 1 - clamp01((rp - 0.45) / 0.55);
          budBloom = 1 - rp * 0.5;
        }

        const spine = buildVineSpine(
          origin,
          vine.target,
          vine.side,
          vine.archScale,
          vine.waveFreq,
          vine.waveAmp,
          localT * 0.014 + vine.id * 1.3,
          reach,
          retractWhip,
          36
        );

        // Motion-blur ghost trail
        drawGhostMotionTrail(ctx, vine.history, vine.baseWidth, alpha);

        // Keep short rolling history for crisp smear trail during rapid whip
        vine.history.push(spine);
        if (vine.history.length > 4) vine.history.shift();

        // Main organic tapered vine trunk + outline + highlight + sprouting buds
        drawTaperedVine(
          ctx,
          spine,
          vine.baseWidth,
          alpha,
          vine.budOffsets,
          leafEmeraldSprite,
          leafChartreuseSprite,
          elapsed,
          budBloom
        );

        // Emit subtle airborne leaves right off the moving vine tip
        if (elapsed - lastLeafTrailTs > 36 && reach > 0.3 && localT < vine.extendDur + 60) {
          lastLeafTrailTs = elapsed;
          const tip = spine[spine.length - 1];
          leaves.push({
            x: tip.x,
            y: tip.y,
            vx: (Math.random() - 0.5) * 0.14,
            vy: -0.05 + (Math.random() - 0.5) * 0.09,
            gravity: 0.00038,
            drag: 0.992,
            swayPhase: Math.random() * Math.PI * 2,
            swayFreq: 0.008,
            swayAmp: 0.00045,
            rot: Math.random() * Math.PI * 2,
            rotVel: (Math.random() - 0.5) * 0.014,
            flipPhase: Math.random() * Math.PI * 2,
            flipFreq: 0.01,
            scale: 0.28 + Math.random() * 0.22,
            life: 0,
            maxLife: ms(520 + Math.random() * 240),
            variant: (vine.id % 2 === 0 ? 0 : 1) as 0 | 1,
            trail: [],
          });
        }

        // Queue whip-crack flash burst to render AFTER all source-over vines
        if (vine.cracked) {
          const flashAge = elapsed - vine.crackAt;
          const flashDur = ms(230);
          if (flashAge >= 0 && flashAge < flashDur) {
            pendingFlashes.push({
              pt: vine.target,
              p: flashAge / flashDur,
              rot: vine.id * 0.72 + flashAge * 0.004,
              scale: 0.85 + vine.id * 0.06,
            });
          }
        }
      }

      // ---------------------------------------------------------------------
      // Swirling Wind-Curl Arcs (source-over for readability)
      // ---------------------------------------------------------------------
      for (let i = windArcs.length - 1; i >= 0; i--) {
        const w = windArcs[i];
        w.life += dt;
        if (w.life >= w.maxLife) {
          windArcs.splice(i, 1);
          continue;
        }
        w.x += w.vx * dt;
        w.y += w.vy * dt;
        w.angle += w.angularVel * dt;
        const p = w.life / w.maxLife;
        const sz = 112 * w.scale * (0.65 + easeOutCubic(p) * 0.78);
        const a = Math.sin(p * Math.PI) * w.alpha;
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a;
        ctx.translate(w.x, w.y);
        ctx.rotate(w.angle);
        ctx.scale(1, w.flip);
        ctx.drawImage(windCurlSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Scattering Veined Emerald Leaves (gravity, drag, sway, 3D flip)
      // ---------------------------------------------------------------------
      for (let i = leaves.length - 1; i >= 0; i--) {
        const lf = leaves[i];
        lf.life += dt;
        if (lf.life >= lf.maxLife) {
          leaves.splice(i, 1);
          continue;
        }

        lf.swayPhase += lf.swayFreq * dt;
        lf.vx += Math.sin(lf.swayPhase) * lf.swayAmp * dt;
        lf.vy += lf.gravity * dt;
        const dragStep = Math.pow(lf.drag, dt / 16.67);
        lf.vx *= dragStep;
        lf.vy *= dragStep;
        lf.x += lf.vx * dt;
        lf.y += lf.vy * dt;
        lf.rot += lf.rotVel * dt;
        lf.flipPhase += lf.flipFreq * dt;

        lf.trail.push({ x: lf.x, y: lf.y });
        if (lf.trail.length > 4) lf.trail.shift();

        const p = lf.life / lf.maxLife;
        const alpha = p < 0.12 ? p / 0.12 : 1 - easeInOutCubic((p - 0.55) / 0.45);
        const sz = 44 * lf.scale;
        const flipScaleX = Math.max(0.24, Math.abs(Math.cos(lf.flipPhase)));

        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = clamp01(alpha);
        ctx.translate(lf.x, lf.y);
        ctx.rotate(lf.rot);
        ctx.scale(flipScaleX, 1);
        const sprite = leafSprites[lf.variant];
        ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // ANGLE 3: Impact Climax — Shockwave Rings & Additive Whip-Crack Flashes
      // ---------------------------------------------------------------------
      for (let i = crackRings.length - 1; i >= 0; i--) {
        const ring = crackRings[i];
        ring.life += dt;
        if (ring.life >= ring.maxLife) {
          crackRings.splice(i, 1);
          continue;
        }
        const p = ring.life / ring.maxLife;
        const ep = easeOutCubic(p);
        const rx = 14 + ring.maxRx * ep;
        const ry = 8 + ring.maxRy * ep;
        const a = (1 - p) * 0.9;

        // Dark-emerald crisp outer shockwave ring first (light UI contrast)
        ctx.save();
        ctx.translate(ring.x, ring.y);
        ctx.rotate(ring.angle);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = a * 0.72;
        ctx.beginPath();
        ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
        ctx.strokeStyle = '#14532D';
        ctx.lineWidth = Math.max(1.4, (1 - p) * 5.2);
        ctx.stroke();

        // Radial anime speed ticks
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ECFCCB';
        ctx.lineWidth = Math.max(1.2, (1 - p) * 3.0);
        ctx.lineCap = 'round';
        const ticks = 8;
        for (let k = 0; k < ticks; k++) {
          const ta = (k / ticks) * Math.PI * 2 + ring.seed * 0.4;
          const r0 = rx * 0.78;
          const r1 = rx * (1.08 + 0.18 * (k % 2));
          ctx.beginPath();
          ctx.moveTo(Math.cos(ta) * r0, Math.sin(ta) * r0 * 0.58);
          ctx.lineTo(Math.cos(ta) * r1, Math.sin(ta) * r1 * 0.58);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Additive bright lime-white whip-crack star bursts (strictly AFTER source-over)
      if (pendingFlashes.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const f of pendingFlashes) {
          const fade = 1 - f.p;
          const sz = 112 * f.scale * (0.48 + easeOutCubic(f.p) * 0.92);
          ctx.save();
          ctx.translate(f.pt.x, f.pt.y);
          ctx.rotate(f.rot);
          ctx.globalAlpha = fade * 0.96;
          ctx.drawImage(whipCrackFlashSprite, -sz * 0.5, -sz * 0.5, sz, sz);
          ctx.globalAlpha = fade * 0.65;
          ctx.drawImage(emeraldGlowSprite, -sz * 0.65, -sz * 0.65, sz * 1.3, sz * 1.3);
          ctx.restore();
        }
        ctx.restore();
      }

      // Crisp green spark motes with short velocity trails
      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.vx *= Math.pow(sp.drag, dt / 16.67);
        sp.vy *= Math.pow(sp.drag, dt / 16.67);
        sp.vy += sp.gravity * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.rotVel * dt;

        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 5) sp.trail.shift();

        const p = sp.life / sp.maxLife;
        const a = 1 - p * p;

        // Contrast tail streak (source-over dark green) + bright head (lighter)
        if (sp.trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = 'source-over';
          ctx.globalAlpha = a * 0.5;
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let j = 1; j < sp.trail.length; j++) {
            ctx.lineTo(sp.trail[j].x, sp.trail[j].y);
          }
          ctx.strokeStyle = sp.bright ? '#16A34A' : '#14532D';
          ctx.lineWidth = Math.max(1.2, (1 - p) * 2.8);
          ctx.lineCap = 'round';
          ctx.stroke();
          ctx.restore();
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * (sp.bright ? 0.96 : 0.78);
        ctx.translate(sp.x, sp.y);
        ctx.rotate(sp.rot);
        const sz = sp.size * (1 - p * 0.35);
        ctx.drawImage(sparkMoteSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      ctx.restore(); // undo micro shake
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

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
