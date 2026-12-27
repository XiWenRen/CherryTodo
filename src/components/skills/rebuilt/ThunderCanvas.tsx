import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface StormCloud {
  xNorm: number;
  yOffset: number;
  width: number;
  height: number;
  speed: number;
  litPhase: number;
  scaleX: number;
  alpha: number;
}

interface LightningBranch {
  points: Point[];
  widthScale: number;
  alpha: number;
}

interface LightningPillar {
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  delayMs: number;
  widthBase: number;
  primary: boolean;
  trunk: Point[];
  sheathOffset: Point[];
  branches: LightningBranch[];
  impacted: boolean;
  lastRegenTs: number;
}

interface LeaderBolt {
  points: Point[];
  startX: number;
  targetX: number;
  targetY: number;
  phase: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  gold: boolean;
  trail: Point[];
}

interface SmokeParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
}

interface RainStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  length: number;
  alpha: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  maxRx: number;
  maxRy: number;
  thickness: number;
  phase: number;
}

interface CardArc {
  rect: RectBox;
  points: Point[];
  life: number;
  maxLife: number;
}

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------
function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  const c = clamp01(t);
  return 1 - Math.pow(1 - c, 3);
}

function easeInOutQuad(t: number): number {
  const c = clamp01(t);
  return c < 0.5 ? 2 * c * c : 1 - Math.pow(-2 * c + 2, 2) / 2;
}

function getCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

function buildFractalPath(
  sx: number,
  sy: number,
  ex: number,
  ey: number,
  generations: number,
  roughness: number,
  horizontalBias = 1
): Point[] {
  let pts: Point[] = [
    { x: sx, y: sy },
    { x: ex, y: ey },
  ];
  const totalDist = Math.hypot(ex - sx, ey - sy) || 1;
  let disp = totalDist * roughness;

  for (let g = 0; g < generations; g++) {
    const next: Point[] = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len;
      const ny = dx / len;
      const jitter = (Math.random() - 0.5) * 2 * disp;
      const mx = (a.x + b.x) * 0.5 + nx * jitter * horizontalBias;
      const my = (a.y + b.y) * 0.5 + ny * jitter * (horizontalBias > 1 ? 0.35 : 0.7);
      next.push({ x: mx, y: my }, b);
    }
    pts = next;
    disp *= 0.54;
  }
  return pts;
}

function generatePillarGeometry(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  primary: boolean
): { trunk: Point[]; sheathOffset: Point[]; branches: LightningBranch[] } {
  const trunk = buildFractalPath(sx, sy, tx, ty, primary ? 5 : 4, primary ? 0.13 : 0.15, 1.35);
  const sheathOffset = trunk.map((p, idx) => {
    const wobble = idx === 0 || idx === trunk.length - 1 ? 0 : (Math.random() - 0.5) * (primary ? 14 : 10);
    return { x: p.x + wobble, y: p.y };
  });

  const branches: LightningBranch[] = [];
  const branchCount = primary ? 7 : 5;
  for (let i = 0; i < branchCount; i++) {
    const tIdx = Math.max(
      2,
      Math.min(trunk.length - 3, Math.floor((0.14 + (i / branchCount) * 0.72) * trunk.length))
    );
    const origin = trunk[tIdx];
    const side = i % 2 === 0 ? -1 : 1;
    const reachX = side * (65 + Math.random() * (primary ? 145 : 95));
    const reachY = 55 + Math.random() * (primary ? 130 : 95);
    const mainFork = buildFractalPath(
      origin.x,
      origin.y,
      origin.x + reachX,
      origin.y + reachY,
      3,
      0.24,
      1.15
    );
    branches.push({
      points: mainFork,
      widthScale: primary ? 0.72 : 0.58,
      alpha: 0.78 + Math.random() * 0.22,
    });

    // Secondary twig sub-fork off longer branches
    if (mainFork.length > 4 && (primary || Math.random() > 0.4)) {
      const subOrigin = mainFork[Math.floor(mainFork.length * 0.55)];
      const subEnd = {
        x: subOrigin.x + side * (28 + Math.random() * 58),
        y: subOrigin.y + 24 + Math.random() * 52,
      };
      branches.push({
        points: buildFractalPath(subOrigin.x, subOrigin.y, subEnd.x, subEnd.y, 2, 0.28, 1.0),
        widthScale: 0.36,
        alpha: 0.62,
      });
    }
  }

  return { trunk, sheathOffset, branches };
}

function strokePolyline(ctx: CanvasRenderingContext2D, pts: Point[]) {
  if (pts.length < 2) return;
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) {
    ctx.lineTo(pts[i].x, pts[i].y);
  }
  ctx.stroke();
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (8 bespoke sprites, zero blur filter calls)
// ---------------------------------------------------------------------------

function createStormCloudDarkSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawLobe = (cx: number, cy: number, rx: number, ry: number, c0: string, c1: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / Math.max(1, rx));
    const g = ctx.createRadialGradient(0, -rx * 0.12, 0, 0, 0, rx);
    g.addColorStop(0, c0);
    g.addColorStop(0.58, c1);
    g.addColorStop(1, 'rgba(11, 16, 36, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  // Opaque brooding charcoal-indigo cumulonimbus canopy
  drawLobe(width * 0.24, height * 0.54, width * 0.26, height * 0.44, 'rgba(18, 24, 48, 0.96)', 'rgba(13, 18, 38, 0.80)');
  drawLobe(width * 0.50, height * 0.46, width * 0.34, height * 0.50, 'rgba(15, 21, 44, 0.98)', 'rgba(11, 16, 36, 0.84)');
  drawLobe(width * 0.76, height * 0.54, width * 0.26, height * 0.42, 'rgba(20, 26, 52, 0.95)', 'rgba(13, 18, 38, 0.78)');
  drawLobe(width * 0.38, height * 0.62, width * 0.24, height * 0.34, 'rgba(28, 34, 62, 0.92)', 'rgba(15, 21, 44, 0.68)');
  drawLobe(width * 0.64, height * 0.62, width * 0.24, height * 0.32, 'rgba(25, 31, 58, 0.90)', 'rgba(15, 21, 44, 0.66)');

  return c;
}

function createStormCloudLitSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawGlow = (cx: number, cy: number, rx: number, ry: number, c0: string, c1: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / Math.max(1, rx));
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
    g.addColorStop(0, c0);
    g.addColorStop(0.42, c1);
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawGlow(width * 0.50, height * 0.52, width * 0.36, height * 0.44, 'rgba(255, 255, 240, 0.92)', 'rgba(254, 240, 138, 0.46)');
  drawGlow(width * 0.32, height * 0.58, width * 0.22, height * 0.32, 'rgba(254, 240, 138, 0.72)', 'rgba(250, 204, 21, 0.28)');
  drawGlow(width * 0.68, height * 0.56, width * 0.22, height * 0.32, 'rgba(254, 240, 138, 0.68)', 'rgba(250, 204, 21, 0.24)');

  return c;
}

function createElectricGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.18, 'rgba(254, 249, 195, 0.94)');
  g.addColorStop(0.42, 'rgba(250, 204, 21, 0.62)');
  g.addColorStop(0.72, 'rgba(234, 179, 8, 0.22)');
  g.addColorStop(1, 'rgba(234, 179, 8, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCoreFlashSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawRay = (angle: number, len: number, thick: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(250, 204, 21, 0)');
    g.addColorStop(0.35, 'rgba(254, 240, 138, 0.68)');
    g.addColorStop(0.5, 'rgba(255, 255, 255, 0.98)');
    g.addColorStop(0.65, 'rgba(254, 240, 138, 0.68)');
    g.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, len, thick, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  drawRay(0, size * 0.49, size * 0.055);
  drawRay(Math.PI * 0.5, size * 0.49, size * 0.055);
  drawRay(Math.PI * 0.25, size * 0.34, size * 0.028);
  drawRay(-Math.PI * 0.25, size * 0.34, size * 0.028);

  const coreG = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.22);
  coreG.addColorStop(0, 'rgba(255, 255, 255, 1)');
  coreG.addColorStop(0.5, 'rgba(254, 249, 195, 0.85)');
  coreG.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = coreG;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.22, 0, Math.PI * 2);
  ctx.fill();

  return c;
}

function createScorchCraterSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = width * 0.5;
  const cy = height * 0.5;

  // Dark opaque charcoal blast crater for crisp contrast against light UI
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, height / Math.max(1, width));
  const r = width * 0.46;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
  g.addColorStop(0, 'rgba(9, 12, 24, 0.94)');
  g.addColorStop(0.38, 'rgba(20, 24, 42, 0.86)');
  g.addColorStop(0.68, 'rgba(30, 35, 58, 0.46)');
  g.addColorStop(1, 'rgba(15, 20, 36, 0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Radial fracture cracks with faint hot electric rim
  for (let i = 0; i < 11; i++) {
    const ang = (i / 11) * Math.PI * 2 + (i % 2 === 0 ? 0.14 : -0.1);
    const lenX = width * (0.26 + (i % 3) * 0.08);
    const lenY = height * (0.26 + (i % 3) * 0.08);
    const midX = cx + Math.cos(ang + 0.08) * lenX * 0.55;
    const midY = cy + Math.sin(ang + 0.08) * lenY * 0.55;
    const endX = cx + Math.cos(ang) * lenX;
    const endY = cy + Math.sin(ang) * lenY;

    ctx.strokeStyle = 'rgba(7, 10, 20, 0.92)';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(endX, endY);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(250, 204, 21, 0.52)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(midX, midY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  return c;
}

function createSparkStreakSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = height * 0.5;
  const g = ctx.createLinearGradient(0, cy, width, cy);
  g.addColorStop(0, 'rgba(250, 204, 21, 0)');
  g.addColorStop(0.55, 'rgba(250, 204, 21, 0.84)');
  g.addColorStop(0.86, 'rgba(254, 249, 195, 0.98)');
  g.addColorStop(1, 'rgba(255, 255, 255, 1)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.ellipse(width * 0.55, cy, width * 0.45, height * 0.24, 0, 0, Math.PI * 2);
  ctx.fill();
  return c;
}

function createOzoneSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const drawPuff = (cx: number, cy: number, rad: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, rad);
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(24, 30, 52, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  };

  drawPuff(size * 0.50, size * 0.54, size * 0.42, 'rgba(30, 38, 66, 0.72)', 'rgba(18, 24, 46, 0.40)');
  drawPuff(size * 0.36, size * 0.44, size * 0.28, 'rgba(48, 56, 88, 0.56)', 'rgba(24, 30, 52, 0.26)');
  drawPuff(size * 0.64, size * 0.46, size * 0.28, 'rgba(42, 50, 82, 0.52)', 'rgba(24, 30, 52, 0.24)');

  return c;
}

function createStaticRingSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = width * 0.5;
  const cy = height * 0.5;
  const rx = width * 0.42;
  const ry = height * 0.40;

  ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(254, 249, 195, 0.92)';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  for (let i = 0; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const w = 1 + Math.sin(a * 11) * 0.045;
    const x = cx + Math.cos(a) * rx * w;
    const y = cy + Math.sin(a) * ry * w;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  return c;
}

// ---------------------------------------------------------------------------
// Component: ThunderCanvas (electric_thunder, 打雷 — Zapdos)
// ---------------------------------------------------------------------------
export const ThunderCanvas: React.FC<SkillCanvasProps> = ({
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

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(vw * dpr);
    canvas.height = Math.floor(vh * dpr);
    canvas.style.width = `${vw}px`;
    canvas.style.height = `${vh}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake 8 custom offscreen sprites
    const stormCloudDarkSprite = createStormCloudDarkSprite(256, 140);
    const stormCloudLitSprite = createStormCloudLitSprite(256, 140);
    const electricGlowSprite = createElectricGlowSprite(160);
    const coreFlashSprite = createCoreFlashSprite(160);
    const scorchCraterSprite = createScorchCraterSprite(180, 90);
    const sparkStreakSprite = createSparkStreakSprite(64, 24);
    const ozoneSmokeSprite = createOzoneSmokeSprite(140);
    const staticRingSprite = createStaticRingSprite(180, 90);

    // Resolve strike targets: primary target + up to 2 flanking cardRects (3 colossal pillars total)
    const primaryCenter = getCenter(target);
    const otherRects = cardRects.filter((r) => {
      const c = getCenter(r);
      return Math.hypot(c.x - primaryCenter.x, c.y - primaryCenter.y) > 36;
    });

    const strikePoints: Point[] = [primaryCenter];
    if (otherRects.length >= 2) {
      strikePoints.push(getCenter(otherRects[0]), getCenter(otherRects[1]));
    } else if (otherRects.length === 1) {
      const oc = getCenter(otherRects[0]);
      const mirrorX = Math.max(80, Math.min(vw - 80, primaryCenter.x + (primaryCenter.x - oc.x) * 0.88));
      strikePoints.push(oc, { x: mirrorX, y: Math.min(vh - 70, primaryCenter.y + 18) });
    } else {
      const spread = Math.min(200, Math.max(115, vw * 0.14));
      strikePoints.push(
        { x: Math.max(70, primaryCenter.x - spread), y: Math.min(vh - 70, primaryCenter.y + 22) },
        { x: Math.min(vw - 70, primaryCenter.x + spread), y: Math.min(vh - 70, primaryCenter.y - 16) }
      );
    }

    const pillarDelays = [360, 445, 520];
    const pillars: LightningPillar[] = strikePoints.map((pt, idx) => {
      const startX = pt.x + (idx === 0 ? -18 : idx === 1 ? -46 : 46);
      const startY = -20;
      const geom = generatePillarGeometry(startX, startY, pt.x, pt.y, idx === 0);
      return {
        startX,
        startY,
        targetX: pt.x,
        targetY: pt.y,
        delayMs: pillarDelays[idx],
        widthBase: idx === 0 ? 18 : 13,
        primary: idx === 0,
        trunk: geom.trunk,
        sheathOffset: geom.sheathOffset,
        branches: geom.branches,
        impacted: false,
        lastRegenTs: 0,
      };
    });

    // Storm-cloud canopy covering top viewport edge
    const stormClouds: StormCloud[] = [];
    for (let i = 0; i < 11; i++) {
      stormClouds.push({
        xNorm: i / 10,
        yOffset: -18 + (i % 3) * 26,
        width: 280 + (i % 4) * 58,
        height: 150 + (i % 3) * 28,
        speed: (i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 6),
        litPhase: i * 1.35,
        scaleX: 1.0 + (i % 2) * 0.16,
        alpha: 0.88 + (i % 3) * 0.04,
      });
    }

    // Thin golden stepped-leader bolts probing down during charge phase
    const leaders: LeaderBolt[] = strikePoints.map((pt, idx) => {
      const startX = pt.x + (idx - 1) * 26;
      return {
        startX,
        targetX: pt.x,
        targetY: pt.y,
        points: buildFractalPath(startX, 34, pt.x, 34 + (pt.y - 34) * 0.65, 4, 0.18, 1.3),
        phase: idx * 0.9,
      };
    });

    // Energized rain streaks slanting through the storm
    const rain: RainStreak[] = [];
    for (let i = 0; i < 58; i++) {
      rain.push({
        x: Math.random() * vw,
        y: Math.random() * vh,
        vx: -2.4 - Math.random() * 1.4,
        vy: 17 + Math.random() * 9,
        length: 18 + Math.random() * 24,
        alpha: 0.18 + Math.random() * 0.24,
      });
    }

    // Stateful physics particle arrays
    const sparks: SparkParticle[] = [];
    const smoke: SmokeParticle[] = [];
    const shockwaves: ShockwaveRing[] = [];
    const cardArcs: CardArc[] = [];
    const craterAlphaByPillar = [0, 0, 0];

    let shakeAmp = 0;
    let strobeFlash = 0;
    let lastCardArcTs = 0;
    let lastLeaderRegenTs = 0;

    const spawnPillarImpact = (pillar: LightningPillar, pIdx: number) => {
      pillar.impacted = true;
      craterAlphaByPillar[pIdx] = 1;
      shakeAmp = Math.max(shakeAmp, pillar.primary ? 16 : 11);
      strobeFlash = Math.max(strobeFlash, pillar.primary ? 0.62 : 0.42);

      // Tilted shockwave ellipses
      shockwaves.push({
        x: pillar.targetX,
        y: pillar.targetY,
        life: 0,
        maxLife: pillar.primary ? 480 : 390,
        maxRx: pillar.primary ? 210 : 155,
        maxRy: pillar.primary ? 74 : 54,
        thickness: pillar.primary ? 18 : 13,
        phase: pIdx * 1.1,
      });
      shockwaves.push({
        x: pillar.targetX,
        y: pillar.targetY,
        life: 0,
        maxLife: pillar.primary ? 360 : 300,
        maxRx: pillar.primary ? 132 : 98,
        maxRy: pillar.primary ? 46 : 36,
        thickness: 9,
        phase: pIdx * 1.7 + 0.6,
      });

      // Showering electric sparks with velocity trails
      const sparkCount = pillar.primary ? 34 : 22;
      for (let i = 0; i < sparkCount; i++) {
        const ang = -Math.PI * (0.06 + Math.random() * 0.88);
        const speed = 3.8 + Math.random() * (pillar.primary ? 11.5 : 8.5);
        sparks.push({
          x: pillar.targetX + (Math.random() - 0.5) * 24,
          y: pillar.targetY + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * speed,
          vy: Math.sin(ang) * speed - 1.5,
          life: 0,
          maxLife: 360 + Math.random() * 340,
          size: 8 + Math.random() * 14,
          rotation: ang,
          rotSpeed: (Math.random() - 0.5) * 0.12,
          gold: Math.random() > 0.35,
          trail: [],
        });
      }

      // Billowing storm smoke & ozone clouds rising from scorched crater
      const smokeCount = pillar.primary ? 10 : 6;
      for (let i = 0; i < smokeCount; i++) {
        smoke.push({
          x: pillar.targetX + (Math.random() - 0.5) * 68,
          y: pillar.targetY + (Math.random() - 0.5) * 18,
          vx: (Math.random() - 0.5) * 2.2,
          vy: -0.9 - Math.random() * 1.9,
          life: 0,
          maxLife: 540 + Math.random() * 340,
          size: 46 + Math.random() * 48,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.03,
          alpha: 0.72 + Math.random() * 0.22,
        });
      }
    };

    const spawnCardArcs = () => {
      const rects = cardRects.length > 0 ? cardRects : [target];
      for (const rect of rects) {
        const edgeSide = Math.floor(Math.random() * 4);
        let sx = rect.x + Math.random() * rect.width;
        let sy = rect.y;
        let ex = rect.x + Math.random() * rect.width;
        let ey = rect.y + rect.height;
        if (edgeSide === 1) {
          sx = rect.x;
          sy = rect.y + Math.random() * rect.height;
          ex = rect.x + rect.width;
          ey = rect.y + Math.random() * rect.height;
        } else if (edgeSide === 2) {
          sy = rect.y;
          ey = rect.y + 6;
          sx = rect.x + Math.random() * rect.width * 0.45;
          ex = rect.x + rect.width * (0.55 + Math.random() * 0.45);
        } else if (edgeSide === 3) {
          sy = rect.y + rect.height;
          ey = rect.y + rect.height - 6;
          sx = rect.x + Math.random() * rect.width * 0.45;
          ex = rect.x + rect.width * (0.55 + Math.random() * 0.45);
        }
        cardArcs.push({
          rect,
          points: buildFractalPath(sx, sy, ex, ey, 3, 0.22, 1.0),
          life: 0,
          maxLife: 105 + Math.random() * 75,
        });
      }
    };

    let rafId = 0;
    let startTs = 0;
    let prevTs = 0;

    const frame = (ts: number) => {
      if (startTs === 0) {
        startTs = ts;
        prevTs = ts;
      }
      const elapsed = ts - startTs;
      const dt = Math.min(48, Math.max(8, ts - prevTs));
      prevTs = ts;
      const dtScale = dt / 16.67;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, vw, vh);

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, vw, vh);
        return;
      }

      const endFade = elapsed > durationMs - 280 ? clamp01((durationMs - elapsed) / 280) : 1;

      // Damped camera shake on pillar slams
      let shakeX = 0;
      let shakeY = 0;
      if (shakeAmp > 0.25) {
        shakeX = (Math.random() - 0.5) * 2 * shakeAmp;
        shakeY = (Math.random() - 0.5) * 2 * shakeAmp;
        shakeAmp *= Math.pow(0.84, dtScale);
      } else {
        shakeAmp = 0;
      }

      // ---------------------------------------------------------------------
      // LAYER 1: Deep Storm-Navy Sky Dim (source-over — LIGHT UI contrast!)
      // ---------------------------------------------------------------------
      const skyIn = easeOutCubic(elapsed / 260);
      const skyDim = (elapsed < 780 ? 0.54 : 0.42) * skyIn * endFade;
      const skyGrad = ctx.createLinearGradient(0, 0, 0, vh);
      skyGrad.addColorStop(0, `rgba(9, 13, 30, ${skyDim * 1.18})`);
      skyGrad.addColorStop(0.38, `rgba(12, 18, 40, ${skyDim * 0.92})`);
      skyGrad.addColorStop(1, `rgba(15, 22, 46, ${skyDim * 0.56})`);
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, vw, vh);

      // Slanting energized storm rain
      ctx.save();
      ctx.strokeStyle = 'rgba(203, 213, 245, 0.52)';
      ctx.lineWidth = 1.2;
      for (const r of rain) {
        r.x += r.vx * dtScale;
        r.y += r.vy * dtScale;
        if (r.y > vh + 30) {
          r.y = -30;
          r.x = Math.random() * (vw + 180);
        }
        if (r.x < -40) r.x = vw + 40;
        ctx.globalAlpha = r.alpha * skyIn * endFade;
        ctx.beginPath();
        ctx.moveTo(r.x, r.y);
        ctx.lineTo(r.x - r.vx * (r.length / 18), r.y - r.vy * (r.length / 18));
        ctx.stroke();
      }
      ctx.restore();

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // LAYER 2: Opaque Scorched Ground Craters (source-over before glow!)
      // ---------------------------------------------------------------------
      for (let i = 0; i < pillars.length; i++) {
        const cAlpha = craterAlphaByPillar[i];
        if (cAlpha <= 0.01) continue;
        const p = pillars[i];
        const cw = p.primary ? 220 : 165;
        const ch = p.primary ? 96 : 74;
        ctx.save();
        ctx.globalAlpha = cAlpha * endFade * 0.92;
        ctx.drawImage(scorchCraterSprite, p.targetX - cw * 0.5, p.targetY - ch * 0.5, cw, ch);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 3: Angle 1 — Charge: Telegraph rings & stepped-leader bolts (0-360ms)
      // ---------------------------------------------------------------------
      if (elapsed < 420) {
        const chargeP = clamp01(elapsed / 360);
        const chargeFade = elapsed > 340 ? clamp01(1 - (elapsed - 340) / 80) : 1;

        // Caster origin static halo (Zapdos charging the storm)
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const oSz = 68 + chargeP * 64;
        ctx.globalAlpha = (0.45 + chargeP * 0.45) * chargeFade;
        ctx.drawImage(electricGlowSprite, origin.x - oSz * 0.5, origin.y - oSz * 0.5, oSz, oSz);
        ctx.restore();

        // Upward storm-calling static arc from caster toward cloud deck
        if (elapsed - lastLeaderRegenTs > 55) {
          lastLeaderRegenTs = elapsed;
          for (const ld of leaders) {
            const reach = 0.28 + 0.72 * chargeP;
            ld.points = buildFractalPath(
              ld.startX,
              30,
              ld.startX + (ld.targetX - ld.startX) * reach,
              30 + (ld.targetY - 30) * reach,
              4,
              0.17,
              1.3
            );
          }
        }

        // Scarlet & Violet-style electric telegraph circles beneath targets
        for (let i = 0; i < strikePoints.length; i++) {
          const sp = strikePoints[i];
          const pulse = 0.8 + 0.2 * Math.sin(elapsed * 0.045 + i);
          const rx = (i === 0 ? 78 : 58) * (0.45 + 0.55 * easeOutCubic(chargeP)) * pulse;
          const ry = rx * 0.36;

          // Dark grounding ring for light UI clarity
          ctx.save();
          ctx.strokeStyle = `rgba(12, 18, 40, ${0.58 * chargeFade})`;
          ctx.lineWidth = 6.5;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // Glowing golden telegraph ring
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.86 * chargeFade})`;
          ctx.lineWidth = 2.6;
          ctx.beginPath();
          ctx.ellipse(sp.x, sp.y, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Thin golden stepped-leader bolts probing down from thunderclouds
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const ld of leaders) {
          ctx.lineWidth = 5.2;
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.32 * chargeP * chargeFade})`;
          strokePolyline(ctx, ld.points);
          ctx.lineWidth = 1.9;
          ctx.strokeStyle = `rgba(254, 249, 195, ${0.88 * chargeP * chargeFade})`;
          strokePolyline(ctx, ld.points);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 4: Angle 2 — 3 Colossal Sky-Piercing Vertical Lightning Pillars
      // ---------------------------------------------------------------------
      for (let i = 0; i < pillars.length; i++) {
        const p = pillars[i];
        if (elapsed < p.delayMs) continue;
        const pElapsed = elapsed - p.delayMs;
        if (pElapsed > 540) continue;

        if (!p.impacted) {
          spawnPillarImpact(p, i);
        }

        // Re-jitter fractal bolt periodically for electric flicker
        if (elapsed - p.lastRegenTs > 46 && pElapsed < 360) {
          p.lastRegenTs = elapsed;
          const g = generatePillarGeometry(p.startX, p.startY, p.targetX, p.targetY, p.primary);
          p.trunk = g.trunk;
          p.sheathOffset = g.sheathOffset;
          p.branches = g.branches;
        }

        const strikeFade = pElapsed < 120 ? 1 : clamp01(1 - (pElapsed - 120) / 420);
        const strobe = pElapsed < 220 ? (Math.sin(pElapsed * 0.085) > -0.25 ? 1 : 0.45) : 1;
        const intensity = strikeFade * strobe * endFade;
        const widthMul = (0.72 + 0.52 * strikeFade) * (p.primary ? 1.18 : 0.94);

        // 4A. Opaque dark storm-indigo outer sheath (source-over — razor sharp on light UI)
        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = `rgba(11, 16, 36, ${0.76 * intensity})`;
        ctx.lineWidth = (p.widthBase * 2.55) * widthMul;
        strokePolyline(ctx, p.trunk);
        ctx.strokeStyle = `rgba(26, 34, 68, ${0.64 * intensity})`;
        ctx.lineWidth = (p.widthBase * 1.95) * widthMul;
        strokePolyline(ctx, p.sheathOffset);
        ctx.restore();

        // 4B. Blazing yellow-white fractal core & sub-branches ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Outer amber corona
        ctx.strokeStyle = `rgba(250, 204, 21, ${0.48 * intensity})`;
        ctx.lineWidth = (p.widthBase * 2.4) * widthMul;
        strokePolyline(ctx, p.trunk);

        // Mid blazing gold body
        ctx.strokeStyle = `rgba(254, 240, 138, ${0.86 * intensity})`;
        ctx.lineWidth = (p.widthBase * 1.15) * widthMul;
        strokePolyline(ctx, p.trunk);

        // Pure incandescent white spine
        ctx.strokeStyle = `rgba(255, 255, 255, ${0.99 * intensity})`;
        ctx.lineWidth = (p.widthBase * 0.52) * widthMul;
        strokePolyline(ctx, p.trunk);

        // Forked jagged sub-branches
        for (const br of p.branches) {
          const ba = br.alpha * intensity;
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.38 * ba})`;
          ctx.lineWidth = Math.max(2, p.widthBase * 0.65 * br.widthScale * widthMul);
          strokePolyline(ctx, br.points);

          ctx.strokeStyle = `rgba(254, 249, 195, ${0.86 * ba})`;
          ctx.lineWidth = Math.max(1.2, p.widthBase * 0.28 * br.widthScale * widthMul);
          strokePolyline(ctx, br.points);

          ctx.strokeStyle = `rgba(255, 255, 255, ${0.96 * ba})`;
          ctx.lineWidth = Math.max(0.8, p.widthBase * 0.14 * br.widthScale * widthMul);
          strokePolyline(ctx, br.points);
        }

        // Cloud exit & ground impact flare bursts
        const burstSz = (p.primary ? 210 : 160) * (0.78 + 0.32 * strikeFade);
        ctx.globalAlpha = intensity * 0.92;
        ctx.drawImage(
          electricGlowSprite,
          p.targetX - burstSz * 0.5,
          p.targetY - burstSz * 0.5,
          burstSz,
          burstSz
        );
        ctx.drawImage(
          coreFlashSprite,
          p.targetX - burstSz * 0.62,
          p.targetY - burstSz * 0.62,
          burstSz * 1.24,
          burstSz * 1.24
        );

        const cloudExitSz = p.primary ? 180 : 136;
        ctx.globalAlpha = intensity * 0.78;
        ctx.drawImage(
          electricGlowSprite,
          p.startX - cloudExitSz * 0.5,
          18 - cloudExitSz * 0.35,
          cloudExitSz,
          cloudExitSz * 0.75
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 5: Tilted Shockwave Ellipses
      // ---------------------------------------------------------------------
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          shockwaves.splice(i, 1);
          continue;
        }
        const t = easeOutCubic(sw.life / sw.maxLife);
        const a = (1 - t) * endFade;
        const rx = sw.maxRx * (0.2 + 0.8 * t);
        const ry = sw.maxRy * (0.2 + 0.8 * t);

        // Dark outer ring for contrast
        ctx.save();
        ctx.strokeStyle = `rgba(11, 16, 36, ${0.48 * a})`;
        ctx.lineWidth = sw.thickness * (1 - 0.55 * t) * 1.25;
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();

        // Glowing electric static ring sprite
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a * 0.92;
        ctx.drawImage(staticRingSprite, sw.x - rx * 1.18, sw.y - ry * 1.18, rx * 2.36, ry * 2.36);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 6: Residual Crawling Static Arcs across every card
      // ---------------------------------------------------------------------
      if (elapsed >= 380 && elapsed < durationMs - 140 && elapsed - lastCardArcTs > 62) {
        lastCardArcTs = elapsed;
        spawnCardArcs();
      }
      if (cardArcs.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        for (let i = cardArcs.length - 1; i >= 0; i--) {
          const arc = cardArcs[i];
          arc.life += dt;
          if (arc.life >= arc.maxLife) {
            cardArcs.splice(i, 1);
            continue;
          }
          const a = (1 - arc.life / arc.maxLife) * endFade;
          ctx.strokeStyle = `rgba(250, 204, 21, ${0.45 * a})`;
          ctx.lineWidth = 4.6;
          strokePolyline(ctx, arc.points);
          ctx.strokeStyle = `rgba(254, 249, 195, ${0.9 * a})`;
          ctx.lineWidth = 1.9;
          strokePolyline(ctx, arc.points);
          ctx.strokeStyle = `rgba(255, 255, 255, ${0.98 * a})`;
          ctx.lineWidth = 0.9;
          strokePolyline(ctx, arc.points);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 7: Billowing Storm Smoke & Ozone Clouds (source-over)
      // ---------------------------------------------------------------------
      for (let i = smoke.length - 1; i >= 0; i--) {
        const sm = smoke[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) {
          smoke.splice(i, 1);
          continue;
        }
        sm.x += sm.vx * dtScale;
        sm.y += sm.vy * dtScale;
        sm.vx *= Math.pow(0.94, dtScale);
        sm.vy *= Math.pow(0.97, dtScale);
        sm.rotation += sm.rotSpeed * dtScale;
        const p = sm.life / sm.maxLife;
        const a = sm.alpha * Math.sin(clamp01(p) * Math.PI) * endFade;
        const sz = sm.size * (0.75 + p * 0.72);
        ctx.save();
        ctx.translate(sm.x, sm.y);
        ctx.rotate(sm.rotation);
        ctx.globalAlpha = a * 0.72;
        ctx.drawImage(ozoneSmokeSprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // LAYER 8: Showering Sparks with Velocity Trails ('lighter')
      // ---------------------------------------------------------------------
      if (sparks.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (let i = sparks.length - 1; i >= 0; i--) {
          const sp = sparks[i];
          sp.life += dt;
          if (sp.life >= sp.maxLife) {
            sparks.splice(i, 1);
            continue;
          }
          sp.trail.push({ x: sp.x, y: sp.y });
          if (sp.trail.length > 6) sp.trail.shift();

          sp.x += sp.vx * dtScale;
          sp.y += sp.vy * dtScale;
          sp.vy += 0.34 * dtScale; // Gravity
          sp.vx *= Math.pow(0.965, dtScale); // Air drag
          sp.rotation = Math.atan2(sp.vy, sp.vx);

          const p = sp.life / sp.maxLife;
          const a = (1 - p) * endFade;

          if (sp.trail.length > 1) {
            ctx.strokeStyle = sp.gold
              ? `rgba(250, 204, 21, ${0.56 * a})`
              : `rgba(254, 249, 195, ${0.68 * a})`;
            ctx.lineWidth = Math.max(1, sp.size * 0.16 * (1 - p * 0.5));
            strokePolyline(ctx, sp.trail);
          }

          ctx.save();
          ctx.translate(sp.x, sp.y);
          ctx.rotate(sp.rotation);
          ctx.globalAlpha = a;
          const sw = sp.size * 1.9;
          const sh = sp.size * 0.68;
          ctx.drawImage(sparkStreakSprite, -sw * 0.5, -sh * 0.5, sw, sh);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore(); // end camera shake transform

      // ---------------------------------------------------------------------
      // LAYER 9: Brooding Top Storm-Cloud Canopy + Internal Sheet Lightning
      // ---------------------------------------------------------------------
      const cloudSlideIn = easeInOutQuad(clamp01(elapsed / 290));
      const canopyYBase = -110 + cloudSlideIn * 114;

      // Dark opaque cumulonimbus deck
      for (const cl of stormClouds) {
        const cx = ((cl.xNorm * vw + (elapsed * 0.001) * cl.speed) % (vw + 260) + (vw + 260)) % (vw + 260) - 130;
        const cy = canopyYBase + cl.yOffset;
        const w = cl.width * cl.scaleX;
        const h = cl.height;
        ctx.save();
        ctx.globalAlpha = cl.alpha * cloudSlideIn * endFade;
        ctx.drawImage(stormCloudDarkSprite, cx - w * 0.5, cy - h * 0.35, w, h);
        ctx.restore();
      }

      // Internal sheet-lightning flashes pulsing inside clouds
      const sheetPulse =
        elapsed < 360
          ? 0.25 + 0.35 * Math.max(0, Math.sin(elapsed * 0.032))
          : elapsed < 820
          ? 0.5 + 0.45 * Math.max(0, Math.sin(elapsed * 0.055))
          : 0.16 * Math.max(0, Math.sin(elapsed * 0.028));

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const cl of stormClouds) {
        const localFlash = Math.pow(Math.max(0, Math.sin(elapsed * 0.02 + cl.litPhase)), 3);
        const a = (sheetPulse * 0.42 + localFlash * 0.65) * cloudSlideIn * endFade;
        if (a <= 0.04) continue;
        const cx = ((cl.xNorm * vw + (elapsed * 0.001) * cl.speed) % (vw + 260) + (vw + 260)) % (vw + 260) - 130;
        const cy = canopyYBase + cl.yOffset + 10;
        ctx.globalAlpha = Math.min(0.95, a);
        ctx.drawImage(stormCloudLitSprite, cx - cl.width * 0.44, cy - cl.height * 0.28, cl.width * 0.88, cl.height * 0.88);
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // LAYER 10: Blinding Impact Strobe Flash
      // ---------------------------------------------------------------------
      if (strobeFlash > 0.01) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = `rgba(254, 249, 195, ${strobeFlash * 0.52 * endFade})`;
        ctx.fillRect(0, 0, vw, vh);
        ctx.restore();
        strobeFlash *= Math.pow(0.76, dtScale);
      }

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, vw, vh);
    };
  }, [origin.x, origin.y, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};
