import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from './TieredSkillCanvases';

export type { RectBox, SkillCanvasProps };

export interface Point {
  x: number;
  y: number;
}

// ---------------------------------------------------------------------------
// Math & Geometry Helpers
// ---------------------------------------------------------------------------

export function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

export function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

export function lerpPoint(a: Point, b: Point, t: number): Point {
  return { x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) };
}

export function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

export function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

export function easeOutQuad(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u;
}

export function easeInQuad(t: number): number {
  const x = clamp01(t);
  return x * x;
}

export function easeInCubic(t: number): number {
  const x = clamp01(t);
  return x * x * x;
}

export function easeOutExpo(t: number): number {
  const x = clamp01(t);
  return x === 1 ? 1 : 1 - Math.pow(2, -10 * x);
}

export function evalQuadBezier(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

export function evalCubicBezier(p0: Point, p1: Point, p2: Point, p3: Point, t: number): Point {
  const u = 1 - t;
  const u2 = u * u;
  const t2 = t * t;
  return {
    x: u2 * u * p0.x + 3 * u2 * t * p1.x + 3 * u * t2 * p2.x + t2 * t * p3.x,
    y: u2 * u * p0.y + 3 * u2 * t * p1.y + 3 * u * t2 * p2.y + t2 * t * p3.y,
  };
}

export function getTargetCenter(target: RectBox): Point {
  return {
    x: target.x + target.width * 0.5,
    y: target.y + target.height * 0.48,
  };
}

export function getCardAnchors(cardRects: RectBox[], target: RectBox, maxCount = 6): Point[] {
  if (cardRects.length === 0) {
    return [getTargetCenter(target)];
  }
  return cardRects.slice(0, maxCount).map((r, idx) => {
    const jx = ((idx * 37) % 100) / 100;
    const jy = ((idx * 53) % 100) / 100;
    return {
      x: r.x + r.width * (0.25 + jx * 0.5),
      y: r.y + r.height * (0.25 + jy * 0.5),
    };
  });
}

export function drawPolyline(ctx: CanvasRenderingContext2D, points: Point[]) {
  if (points.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y);
  }
  ctx.stroke();
}

export function generateFractalBolt(
  a: Point,
  b: Point,
  displacement: number,
  generations: number
): Point[] {
  let pts: Point[] = [a, b];
  let disp = displacement;
  for (let g = 0; g < generations; g++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const p0 = pts[i];
      const p1 = pts[i + 1];
      const mx = (p0.x + p1.x) * 0.5;
      const my = (p0.y + p1.y) * 0.5;
      const dx = p1.x - p0.x;
      const dy = p1.y - p0.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const offset = (Math.random() - 0.5) * 2 * disp;
      next.push({ x: mx + nx * offset, y: my + ny * offset }, p1);
    }
    pts = next;
    disp *= 0.54;
  }
  return pts;
}

export function drawTaperedBeam(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  wStart: number,
  wEnd: number,
  color: string
) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len;
  const ny = dx / len;
  const r1 = wStart * 0.5;
  const r2 = wEnd * 0.5;

  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(a.x + nx * r1, a.y + ny * r1);
  ctx.lineTo(b.x + nx * r2, b.y + ny * r2);
  ctx.lineTo(b.x - nx * r2, b.y - ny * r2);
  ctx.lineTo(a.x - nx * r1, a.y - ny * r1);
  ctx.closePath();
  ctx.fill();
}

// ---------------------------------------------------------------------------
// Screen-Space Cinematic Helpers
// ---------------------------------------------------------------------------

export function drawBackdropDim(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  rgb = '16, 8, 28'
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(${rgb}, ${clamp01(alpha)})`;
  ctx.fillRect(-32, -32, w + 64, h + 64);
  ctx.restore();
}

export function drawImpactFlash(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  alpha: number,
  color = 'rgba(255, 255, 255, 1)'
) {
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = clamp01(alpha);
  ctx.fillStyle = color;
  ctx.fillRect(-32, -32, w + 64, h + 64);
  ctx.restore();
}

export function applyCameraShake(
  ctx: CanvasRenderingContext2D,
  intensity: number
): Point {
  if (intensity <= 0.05) return { x: 0, y: 0 };
  const dx = (Math.random() - 0.5) * 2 * intensity;
  const dy = (Math.random() - 0.5) * 2 * intensity;
  ctx.translate(dx, dy);
  return { x: dx, y: dy };
}

// ---------------------------------------------------------------------------
// Procedural Offscreen Sprite Factories (Zero shadowBlur in RAF loop)
// ---------------------------------------------------------------------------

function createGlowSprite(
  size: number,
  innerColor: string,
  midColor: string,
  outerColor: string
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size / 2;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.3, midColor);
  grad.addColorStop(0.7, outerColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createStarSprite(size: number, haloColor: string, coreColor = '#FFFFFF'): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
  grad.addColorStop(0.32, haloColor);
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = coreColor;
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

function createFlamePlumeSprite(
  size: number,
  lobesPalette: {
    outer: string;
    mid: string;
    edge: string;
    hotCore: string;
    hotMid: string;
  }
): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const safeR = Math.max(1, rad);
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, safeR);
    g.addColorStop(0, c0);
    g.addColorStop(0.45, c1);
    g.addColorStop(0.82, c2);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.5, size * 0.54, size * 0.46, lobesPalette.outer, lobesPalette.mid, lobesPalette.edge);
  stampLobe(size * 0.35, size * 0.43, size * 0.3, lobesPalette.mid, lobesPalette.outer, lobesPalette.edge);
  stampLobe(size * 0.65, size * 0.41, size * 0.28, lobesPalette.mid, lobesPalette.outer, lobesPalette.edge);
  stampLobe(size * 0.48, size * 0.28, size * 0.24, lobesPalette.hotMid, lobesPalette.mid, lobesPalette.edge);
  stampLobe(size * 0.48, size * 0.55, size * 0.24, lobesPalette.hotCore, lobesPalette.hotMid, 'rgba(0,0,0,0)');
  return c;
}

function createSmokePuffSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const lobes = [
    { x: 0.5, y: 0.52, r: 0.42, a: 0.45 },
    { x: 0.36, y: 0.44, r: 0.28, a: 0.35 },
    { x: 0.64, y: 0.44, r: 0.28, a: 0.35 },
    { x: 0.48, y: 0.34, r: 0.25, a: 0.3 },
  ];
  for (const l of lobes) {
    const cx = size * l.x;
    const cy = size * l.y;
    const r = size * l.r;
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, `rgba(100, 116, 139, ${l.a})`);
    g.addColorStop(0.55, `rgba(71, 85, 105, ${l.a * 0.55})`);
    g.addColorStop(1, 'rgba(51, 65, 85, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  }
  return c;
}

function createMeteorRockSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  // Outer molten halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.3, cx, cy, size * 0.5);
  halo.addColorStop(0, 'rgba(251, 146, 60, 0.92)');
  halo.addColorStop(0.55, 'rgba(239, 68, 68, 0.52)');
  halo.addColorStop(1, 'rgba(220, 38, 38, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Jagged asteroid rock polygon
  const pts: Point[] = [];
  const verts = 9;
  const radii = [1.0, 0.78, 0.95, 0.82, 1.05, 0.76, 0.92, 0.85, 0.98];
  for (let i = 0; i < verts; i++) {
    const ang = (i / verts) * Math.PI * 2;
    const rr = r * radii[i];
    pts.push({ x: cx + Math.cos(ang) * rr, y: cy + Math.sin(ang) * rr });
  }

  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();

  const rockGrad = ctx.createRadialGradient(cx - r * 0.25, cy - r * 0.25, 2, cx, cy, r * 1.1);
  rockGrad.addColorStop(0, '#78350F');
  rockGrad.addColorStop(0.55, '#451A03');
  rockGrad.addColorStop(1, '#1C0A00');
  ctx.fillStyle = rockGrad;
  ctx.fill();

  ctx.strokeStyle = '#FB923C';
  ctx.lineWidth = Math.max(1.5, size * 0.03);
  ctx.stroke();

  // Glowing magma cracks
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = Math.max(1.2, size * 0.025);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx - r * 0.45, cy - r * 0.2);
  ctx.lineTo(cx - r * 0.05, cy + r * 0.05);
  ctx.lineTo(cx + r * 0.42, cy - r * 0.12);
  ctx.moveTo(cx - r * 0.05, cy + r * 0.05);
  ctx.lineTo(cx + r * 0.12, cy + r * 0.48);
  ctx.stroke();

  return c;
}

function createMoonDiscSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  // Soft pastel pink-gold lunar halo
  const halo = ctx.createRadialGradient(cx, cy, r * 0.7, cx, cy, size * 0.5);
  halo.addColorStop(0, 'rgba(255, 241, 242, 0.92)');
  halo.addColorStop(0.45, 'rgba(244, 114, 182, 0.42)');
  halo.addColorStop(0.75, 'rgba(253, 224, 71, 0.18)');
  halo.addColorStop(1, 'rgba(244, 114, 182, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Moon disc gradient
  const disc = ctx.createRadialGradient(cx - r * 0.28, cy - r * 0.28, r * 0.08, cx, cy, r);
  disc.addColorStop(0, '#FFFFFF');
  disc.addColorStop(0.58, '#FFF1F2');
  disc.addColorStop(0.88, '#FBCFE8');
  disc.addColorStop(1, '#F9A8D4');
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  // Delicate lunar craters
  const craters = [
    { dx: -0.28, dy: -0.18, cr: 0.16, a: 0.14 },
    { dx: 0.24, dy: -0.25, cr: 0.11, a: 0.12 },
    { dx: 0.15, dy: 0.26, cr: 0.2, a: 0.13 },
    { dx: -0.18, dy: 0.3, cr: 0.1, a: 0.11 },
  ];
  for (const cr of craters) {
    ctx.fillStyle = `rgba(219, 39, 119, ${cr.a})`;
    ctx.beginPath();
    ctx.arc(cx + cr.dx * r, cy + cr.dy * r, cr.cr * r, 0, Math.PI * 2);
    ctx.fill();
  }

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
  const h = size * 0.44;
  const w = size * 0.22;

  // Glow aura
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.46);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.72)');
  halo.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Left lit facet
  ctx.fillStyle = 'rgba(224, 242, 254, 0.94)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.lineTo(cx - w, cy + h * 0.12);
  ctx.lineTo(cx, cy + h * 0.75);
  ctx.closePath();
  ctx.fill();

  // Right shaded facet
  ctx.fillStyle = 'rgba(34, 211, 238, 0.85)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.lineTo(cx + w, cy + h * 0.12);
  ctx.lineTo(cx, cy + h * 0.75);
  ctx.closePath();
  ctx.fill();

  // Crisp white ridge
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.2, size * 0.03);
  ctx.beginPath();
  ctx.moveTo(cx, cy - h);
  ctx.lineTo(cx, cy + h * 0.75);
  ctx.stroke();

  return c;
}

function createCrystalSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, cx);
  grad.addColorStop(0, 'rgba(240, 253, 255, 0.95)');
  grad.addColorStop(0.4, 'rgba(103, 232, 249, 0.5)');
  grad.addColorStop(1, 'rgba(34, 211, 238, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.5, size * 0.055);
  ctx.lineCap = 'round';
  const arm = size * 0.38;
  for (let i = 0; i < 3; i++) {
    const ang = (i * Math.PI) / 3;
    const dx = Math.cos(ang) * arm;
    const dy = Math.sin(ang) * arm;
    ctx.beginPath();
    ctx.moveTo(cx - dx, cy - dy);
    ctx.lineTo(cx + dx, cy + dy);
    ctx.stroke();
  }
  return c;
}

function createWaterDropletSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const rx = size * 0.28;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(125, 211, 252, 0.48)');
  halo.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Pointing +X for velocity rotation
  ctx.beginPath();
  ctx.moveTo(cx - rx * 1.35, cy);
  ctx.quadraticCurveTo(cx - rx * 0.3, cy - rx * 1.05, cx + rx * 0.45, cy - rx * 0.92);
  ctx.arc(cx + rx * 0.35, cy, rx * 0.92, -Math.PI * 0.48, Math.PI * 0.48);
  ctx.quadraticCurveTo(cx - rx * 0.3, cy + rx * 1.05, cx - rx * 1.35, cy);
  ctx.closePath();

  const bodyGrad = ctx.createRadialGradient(cx + rx * 0.25, cy - rx * 0.25, 1, cx, cy, rx * 1.3);
  bodyGrad.addColorStop(0, '#7DD3FC');
  bodyGrad.addColorStop(0.55, '#0EA5E9');
  bodyGrad.addColorStop(1, '#0369A1');
  ctx.fillStyle = bodyGrad;
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx + rx * 0.36, cy - rx * 0.36, rx * 0.4, rx * 0.17, -0.5, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createBubbleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = size * 0.42;

  const grad = ctx.createRadialGradient(cx - r * 0.3, cy - r * 0.3, r * 0.08, cx, cy, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  grad.addColorStop(0.35, 'rgba(165, 243, 252, 0.35)');
  grad.addColorStop(0.82, 'rgba(56, 189, 248, 0.65)');
  grad.addColorStop(1, 'rgba(14, 165, 233, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.85)';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(cx - r * 0.34, cy - r * 0.34, r * 0.18, r * 0.11, -0.6, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createSplashPlumeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const lobes = [
    { dx: 0, dy: 0, r: size * 0.44 },
    { dx: -size * 0.14, dy: -size * 0.08, r: size * 0.3 },
    { dx: size * 0.15, dy: -size * 0.06, r: size * 0.28 },
    { dx: -size * 0.08, dy: size * 0.14, r: size * 0.26 },
    { dx: size * 0.11, dy: size * 0.12, r: size * 0.27 },
  ];
  for (const lobe of lobes) {
    const r = Math.max(1, lobe.r);
    const lx = cx + lobe.dx;
    const ly = cy + lobe.dy;
    const grad = ctx.createRadialGradient(lx, ly, 0, lx, ly, r);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.88)');
    grad.addColorStop(0.5, 'rgba(186, 230, 253, 0.55)');
    grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(lx, ly, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return c;
}

function createFeatherSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const grad = ctx.createLinearGradient(cx - size * 0.4, cy, cx + size * 0.4, cy);
  grad.addColorStop(0, '#E0F2FE');
  grad.addColorStop(0.55, '#FFFFFF');
  grad.addColorStop(1, '#BAE6FD');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.42, cy);
  ctx.quadraticCurveTo(cx - size * 0.05, cy - size * 0.22, cx + size * 0.42, cy - size * 0.04);
  ctx.quadraticCurveTo(cx + size * 0.05, cy + size * 0.2, cx - size * 0.42, cy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(125, 211, 252, 0.85)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.44, cy + size * 0.01);
  ctx.quadraticCurveTo(cx, cy - size * 0.02, cx + size * 0.4, cy - size * 0.04);
  ctx.stroke();

  return c;
}

function createRockShardSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const grad = ctx.createLinearGradient(cx - size * 0.25, cy - size * 0.4, cx + size * 0.25, cy + size * 0.4);
  grad.addColorStop(0, '#E7E5E4');
  grad.addColorStop(0.45, '#78716C');
  grad.addColorStop(1, '#292524');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.44);
  ctx.lineTo(cx + size * 0.24, cy - size * 0.05);
  ctx.lineTo(cx + size * 0.16, cy + size * 0.42);
  ctx.lineTo(cx - size * 0.18, cy + size * 0.40);
  ctx.lineTo(cx - size * 0.26, cy - size * 0.02);
  ctx.closePath();
  ctx.fill();

  // Lit left facet
  ctx.fillStyle = 'rgba(255, 251, 235, 0.35)';
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.44);
  ctx.lineTo(cx - size * 0.26, cy - size * 0.02);
  ctx.lineTo(cx - size * 0.02, cy + size * 0.41);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(163, 230, 53, 0.45)';
  ctx.lineWidth = Math.max(1, size * 0.025);
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.44);
  ctx.lineTo(cx - size * 0.02, cy + size * 0.41);
  ctx.stroke();
  return c;
}

function createGoldCoinSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.5);
  halo.addColorStop(0, 'rgba(254, 240, 138, 0.72)');
  halo.addColorStop(1, 'rgba(234, 179, 8, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const grad = ctx.createLinearGradient(cx - size * 0.24, cy - size * 0.36, cx + size * 0.24, cy + size * 0.36);
  grad.addColorStop(0, '#FEF9C3');
  grad.addColorStop(0.45, '#FACC15');
  grad.addColorStop(1, '#B45309');

  ctx.fillStyle = grad;
  ctx.strokeStyle = '#FEF08A';
  ctx.lineWidth = Math.max(1.2, size * 0.035);
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 0.24, size * 0.34, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Koban horizontal ridges
  ctx.strokeStyle = 'rgba(180, 83, 9, 0.5)';
  ctx.lineWidth = Math.max(1, size * 0.028);
  for (let i = -1; i <= 1; i++) {
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.14, cy + i * size * 0.11);
    ctx.lineTo(cx + size * 0.14, cy + i * size * 0.11);
    ctx.stroke();
  }
  return c;
}

function createEmeraldLeafSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const grad = ctx.createLinearGradient(cx - size * 0.28, cy - size * 0.35, cx + size * 0.28, cy + size * 0.35);
  grad.addColorStop(0, '#BBF7D0');
  grad.addColorStop(0.45, '#22C55E');
  grad.addColorStop(1, '#14532D');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.42);
  ctx.quadraticCurveTo(cx + size * 0.32, cy - size * 0.04, cx, cy + size * 0.42);
  ctx.quadraticCurveTo(cx - size * 0.32, cy - size * 0.04, cx, cy - size * 0.42);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#DCFCE7';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx, cy - size * 0.34);
  ctx.lineTo(cx, cy + size * 0.34);
  ctx.stroke();
  return c;
}

function createSakuraPetalSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const grad = ctx.createRadialGradient(cx, cy - size * 0.1, 1, cx, cy, size * 0.42);
  grad.addColorStop(0, '#FFFFFF');
  grad.addColorStop(0.45, '#FBCFE8');
  grad.addColorStop(1, '#EC4899');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx, cy + size * 0.34);
  ctx.quadraticCurveTo(cx - size * 0.34, cy, cx - size * 0.14, cy - size * 0.32);
  ctx.lineTo(cx, cy - size * 0.18);
  ctx.lineTo(cx + size * 0.14, cy - size * 0.32);
  ctx.quadraticCurveTo(cx + size * 0.34, cy, cx, cy + size * 0.34);
  ctx.closePath();
  ctx.fill();
  return c;
}

function createMusicNoteSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.45, 'rgba(244, 114, 182, 0.55)');
  halo.addColorStop(1, 'rgba(52, 211, 153, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(cx - size * 0.1, cy + size * 0.22, size * 0.14, size * 0.1, -0.3, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2, size * 0.065);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.02, cy + size * 0.20);
  ctx.lineTo(cx + size * 0.02, cy - size * 0.28);
  ctx.quadraticCurveTo(cx + size * 0.26, cy - size * 0.22, cx + size * 0.22, cy - size * 0.02);
  ctx.stroke();
  return c;
}

function createVoidOrbSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.34;

  const halo = ctx.createRadialGradient(cx, cy, r * 0.55, cx, cy, size * 0.5);
  halo.addColorStop(0, 'rgba(168, 85, 247, 0.95)');
  halo.addColorStop(0.5, 'rgba(126, 34, 206, 0.65)');
  halo.addColorStop(1, 'rgba(49, 16, 88, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const core = ctx.createRadialGradient(cx - r * 0.2, cy - r * 0.2, r * 0.05, cx, cy, r);
  core.addColorStop(0, '#3B0764');
  core.addColorStop(0.55, '#0F0424');
  core.addColorStop(1, '#02000A');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.92, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(216, 180, 254, 0.9)';
  ctx.lineWidth = Math.max(1.5, size * 0.035);
  ctx.beginPath();
  ctx.arc(cx, cy, r * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  return c;
}

// ---------------------------------------------------------------------------
// Singleton Atlas
// ---------------------------------------------------------------------------

export interface VfxSpriteAtlas {
  amberGlow: HTMLCanvasElement;
  crimsonGlow: HTMLCanvasElement;
  goldGlow: HTMLCanvasElement;
  violetGlow: HTMLCanvasElement;
  emeraldGlow: HTMLCanvasElement;
  tealGlow: HTMLCanvasElement;
  indigoGlow: HTMLCanvasElement;
  cyanGlow: HTMLCanvasElement;
  cobaltGlow: HTMLCanvasElement;
  magentaGlow: HTMLCanvasElement;
  frostGlow: HTMLCanvasElement;
  pinkMoonGlow: HTMLCanvasElement;
  skyGlow: HTMLCanvasElement;
  darkObsidianGlow: HTMLCanvasElement;
  goldStar: HTMLCanvasElement;
  crimsonStar: HTMLCanvasElement;
  violetStar: HTMLCanvasElement;
  emeraldStar: HTMLCanvasElement;
  cyanStar: HTMLCanvasElement;
  pinkStar: HTMLCanvasElement;
  whiteStar: HTMLCanvasElement;
  flamePlume: HTMLCanvasElement;
  emeraldFlamePlume: HTMLCanvasElement;
  smokePuff: HTMLCanvasElement;
  meteorRock: HTMLCanvasElement;
  moonDisc: HTMLCanvasElement;
  iceShard: HTMLCanvasElement;
  frostCrystal: HTMLCanvasElement;
  waterDroplet: HTMLCanvasElement;
  aquaBubble: HTMLCanvasElement;
  splashPlume: HTMLCanvasElement;
  feather: HTMLCanvasElement;
  rockShard: HTMLCanvasElement;
  goldCoin: HTMLCanvasElement;
  emeraldLeaf: HTMLCanvasElement;
  sakuraPetal: HTMLCanvasElement;
  musicNote: HTMLCanvasElement;
  voidOrb: HTMLCanvasElement;
}

let cachedAtlas: VfxSpriteAtlas | null = null;

export function getVfxSpriteAtlas(): VfxSpriteAtlas {
  if (cachedAtlas) return cachedAtlas;
  cachedAtlas = {
    amberGlow: createGlowSprite(96, 'rgba(255, 251, 235, 0.96)', 'rgba(245, 158, 11, 0.65)', 'rgba(217, 119, 6, 0.16)'),
    crimsonGlow: createGlowSprite(96, 'rgba(255, 241, 242, 0.96)', 'rgba(244, 63, 94, 0.64)', 'rgba(190, 18, 60, 0.18)'),
    goldGlow: createGlowSprite(96, 'rgba(255, 255, 255, 0.98)', 'rgba(250, 204, 21, 0.68)', 'rgba(234, 88, 12, 0.18)'),
    violetGlow: createGlowSprite(96, 'rgba(245, 243, 255, 0.94)', 'rgba(167, 139, 250, 0.60)', 'rgba(109, 40, 217, 0.16)'),
    emeraldGlow: createGlowSprite(96, 'rgba(236, 253, 245, 0.95)', 'rgba(16, 185, 129, 0.64)', 'rgba(5, 150, 105, 0.15)'),
    tealGlow: createGlowSprite(96, 'rgba(240, 253, 250, 0.95)', 'rgba(45, 212, 191, 0.62)', 'rgba(13, 148, 136, 0.14)'),
    indigoGlow: createGlowSprite(96, 'rgba(224, 231, 255, 0.94)', 'rgba(99, 102, 241, 0.60)', 'rgba(55, 48, 163, 0.16)'),
    cyanGlow: createGlowSprite(96, 'rgba(236, 254, 255, 0.96)', 'rgba(34, 211, 238, 0.62)', 'rgba(8, 145, 178, 0.14)'),
    cobaltGlow: createGlowSprite(96, 'rgba(239, 246, 255, 0.98)', 'rgba(59, 130, 246, 0.68)', 'rgba(29, 78, 216, 0.18)'),
    magentaGlow: createGlowSprite(96, 'rgba(253, 244, 255, 0.98)', 'rgba(217, 70, 239, 0.65)', 'rgba(134, 25, 143, 0.18)'),
    frostGlow: createGlowSprite(96, 'rgba(255, 255, 255, 0.98)', 'rgba(103, 232, 249, 0.64)', 'rgba(59, 130, 246, 0.15)'),
    pinkMoonGlow: createGlowSprite(112, 'rgba(255, 250, 252, 0.98)', 'rgba(244, 114, 182, 0.62)', 'rgba(251, 191, 36, 0.18)'),
    skyGlow: createGlowSprite(96, 'rgba(255, 255, 255, 0.95)', 'rgba(125, 211, 252, 0.58)', 'rgba(56, 189, 248, 0.12)'),
    darkObsidianGlow: createGlowSprite(96, 'rgba(192, 132, 252, 0.85)', 'rgba(107, 33, 168, 0.62)', 'rgba(24, 6, 48, 0.25)'),
    goldStar: createStarSprite(48, 'rgba(250, 204, 21, 0.84)'),
    crimsonStar: createStarSprite(48, 'rgba(251, 113, 133, 0.84)'),
    violetStar: createStarSprite(48, 'rgba(167, 139, 250, 0.82)'),
    emeraldStar: createStarSprite(48, 'rgba(52, 211, 153, 0.80)'),
    cyanStar: createStarSprite(48, 'rgba(34, 211, 238, 0.80)'),
    pinkStar: createStarSprite(48, 'rgba(244, 114, 182, 0.82)'),
    whiteStar: createStarSprite(44, 'rgba(186, 230, 253, 0.80)'),
    flamePlume: createFlamePlumeSprite(112, {
      outer: 'rgba(249, 115, 22, 0.86)',
      mid: 'rgba(220, 38, 38, 0.64)',
      edge: 'rgba(185, 28, 28, 0.18)',
      hotCore: 'rgba(255, 251, 235, 0.94)',
      hotMid: 'rgba(253, 224, 71, 0.78)',
    }),
    emeraldFlamePlume: createFlamePlumeSprite(112, {
      outer: 'rgba(16, 185, 129, 0.86)',
      mid: 'rgba(99, 102, 241, 0.58)',
      edge: 'rgba(67, 56, 202, 0.16)',
      hotCore: 'rgba(236, 253, 245, 0.95)',
      hotMid: 'rgba(110, 231, 183, 0.78)',
    }),
    smokePuff: createSmokePuffSprite(96),
    meteorRock: createMeteorRockSprite(96),
    moonDisc: createMoonDiscSprite(180),
    iceShard: createIceShardSprite(72),
    frostCrystal: createCrystalSprite(56),
    waterDroplet: createWaterDropletSprite(56),
    aquaBubble: createBubbleSprite(48),
    splashPlume: createSplashPlumeSprite(96),
    feather: createFeatherSprite(56),
    rockShard: createRockShardSprite(64),
    goldCoin: createGoldCoinSprite(56),
    emeraldLeaf: createEmeraldLeafSprite(56),
    sakuraPetal: createSakuraPetalSprite(48),
    musicNote: createMusicNoteSprite(56),
    voidOrb: createVoidOrbSprite(96),
  };
  return cachedAtlas;
}

// ---------------------------------------------------------------------------
// Shared High-FPS Canvas Loop Hook
// ---------------------------------------------------------------------------

export type FrameRenderer = (
  ctx: CanvasRenderingContext2D,
  progress: number,
  elapsed: number,
  dt: number,
  w: number,
  h: number,
  atlas: VfxSpriteAtlas
) => void;

export function useSkillCanvasLoop(
  origin: { x: number; y: number },
  target: RectBox,
  cardRects: RectBox[],
  durationMs: number,
  setupFactory: (w: number, h: number) => FrameRenderer
) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const setupRef = useRef(setupFactory);
  setupRef.current = setupFactory;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const atlas = getVfxSpriteAtlas();
    const render = setupRef.current(w, h);

    let rafId = 0;
    let startTime: number | null = null;
    let lastTime = 0;

    const frame = (now: number) => {
      if (startTime === null) {
        startTime = now;
        lastTime = now;
      }
      const elapsed = now - startTime;
      const dt = Math.min(48, Math.max(1, now - lastTime));
      lastTime = now;
      const progress = clamp01(elapsed / durationMs);

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, w, h);
      render(ctx, progress, elapsed, dt, w, h, atlas);

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [origin.x, origin.y, target.x, target.y, target.width, target.height, cardRects, durationMs]);

  return canvasRef;
}

export const CanvasElement: React.FC<{ canvasRef: React.RefObject<HTMLCanvasElement | null> }> = ({
  canvasRef,
}) =>
  React.createElement('canvas', {
    ref: canvasRef,
    className: 'fixed inset-0 w-screen h-screen z-[160] pointer-events-none',
    style: { width: '100vw', height: '100vh' },
    'aria-hidden': 'true',
  });
