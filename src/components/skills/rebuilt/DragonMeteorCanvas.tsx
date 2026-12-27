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
  violet: boolean;
}

interface MeteorProjectile {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  delayMs: number;
  flightMs: number;
  radius: number;
  rotation: number;
  rotSpeed: number;
  impacted: boolean;
  isHero: boolean;
  trail: Point[];
  smokeAcc: number;
}

interface DebrisParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  gravity: number;
  trail: Point[];
}

interface EmberParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  swirlPhase: number;
  swirlFreq: number;
  swirlAmp: number;
  violet: boolean;
  trail: Point[];
}

interface SmokePuff {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
  rotation: number;
  rotSpeed: number;
  warm: boolean;
}

interface ShockwaveRing {
  x: number;
  y: number;
  life: number;
  maxLife: number;
  startR: number;
  endR: number;
  isHero: boolean;
}

interface SparkleParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rotSpeed: number;
}

interface MeteorSpriteCache {
  cosmicRift: HTMLCanvasElement;
  magmaMeteor: HTMLCanvasElement;
  debrisRock: HTMLCanvasElement;
  blastCloud: HTMLCanvasElement;
  ashSmoke: HTMLCanvasElement;
  plasmaGlow: HTMLCanvasElement;
  violetGlow: HTMLCanvasElement;
  cometStar: HTMLCanvasElement;
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprite Pre-renderers (Cached once, ZERO shadowBlur)
// ---------------------------------------------------------------------------
function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D | null] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

function createCosmicRiftSprite(w: number, h: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(w, h);
  if (!ctx) return c;
  const cx = w * 0.5;
  const cy = h * 0.5;

  // Outer violet-crimson nebula haze for contrast on light UI
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(1, h / w);
  const outer = ctx.createRadialGradient(0, 0, w * 0.08, 0, 0, w * 0.48);
  outer.addColorStop(0, 'rgba(15, 7, 36, 0.96)');
  outer.addColorStop(0.32, 'rgba(46, 16, 101, 0.90)');
  outer.addColorStop(0.56, 'rgba(126, 34, 206, 0.62)');
  outer.addColorStop(0.76, 'rgba(194, 65, 12, 0.34)');
  outer.addColorStop(1, 'rgba(88, 28, 135, 0)');
  ctx.fillStyle = outer;
  ctx.beginPath();
  ctx.arc(0, 0, w * 0.48, 0, Math.PI * 2);
  ctx.fill();

  // Jagged torn-sky rim shards
  const shardCount = 16;
  ctx.beginPath();
  for (let i = 0; i <= shardCount; i++) {
    const a = (i / shardCount) * Math.PI * 2;
    const jagged = i % 2 === 0 ? 0.37 : 0.27;
    const rx = Math.cos(a) * w * jagged;
    const ry = Math.sin(a) * w * jagged;
    if (i === 0) ctx.moveTo(rx, ry);
    else ctx.lineTo(rx, ry);
  }
  ctx.closePath();
  const voidGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, w * 0.36);
  voidGrad.addColorStop(0, 'rgba(9, 4, 22, 0.98)');
  voidGrad.addColorStop(0.68, 'rgba(30, 12, 70, 0.94)');
  voidGrad.addColorStop(1, 'rgba(168, 85, 247, 0.72)');
  ctx.fillStyle = voidGrad;
  ctx.fill();
  ctx.strokeStyle = 'rgba(251, 146, 60, 0.78)';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Inner bright energy tear arc
  ctx.strokeStyle = 'rgba(253, 224, 71, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 0, w * 0.21, w * 0.12, -0.06, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  return c;
}

function createMagmaMeteorSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.36;

  // Soft molten corona halo behind rock
  const halo = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, size * 0.49);
  halo.addColorStop(0, 'rgba(251, 146, 60, 0.65)');
  halo.addColorStop(0.55, 'rgba(194, 65, 12, 0.36)');
  halo.addColorStop(1, 'rgba(124, 45, 18, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Faceted jagged volcanic boulder silhouette
  const pts: Point[] = [
    { x: cx - r * 0.22, y: cy - r * 1.04 },
    { x: cx + r * 0.46, y: cy - r * 0.86 },
    { x: cx + r * 0.96, y: cy - r * 0.28 },
    { x: cx + r * 1.02, y: cy + r * 0.36 },
    { x: cx + r * 0.54, y: cy + r * 0.92 },
    { x: cx - r * 0.18, y: cy + r * 1.02 },
    { x: cx - r * 0.84, y: cy + r * 0.64 },
    { x: cx - r * 1.04, y: cy - r * 0.08 },
    { x: cx - r * 0.72, y: cy - r * 0.74 },
  ];

  ctx.save();
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
  ctx.closePath();

  const rockGrad = ctx.createRadialGradient(
    cx - r * 0.28,
    cy + r * 0.22,
    r * 0.1,
    cx,
    cy,
    r * 1.1
  );
  rockGrad.addColorStop(0, '#4C1D3D'); // deep heated violet-umber
  rockGrad.addColorStop(0.45, '#2E142C'); // basalt shadow
  rockGrad.addColorStop(0.82, '#1A0F22'); // dark volcanic crust
  rockGrad.addColorStop(1, '#7C2D12'); // scorched rim
  ctx.fillStyle = rockGrad;
  ctx.fill();

  // Scorched molten outer rim
  ctx.lineWidth = Math.max(2, size * 0.032);
  ctx.strokeStyle = 'rgba(249, 115, 22, 0.90)';
  ctx.stroke();

  // Clip glowing magma fissures inside boulder
  ctx.clip();
  const fissures: Point[][] = [
    [
      { x: cx - r * 0.68, y: cy - r * 0.28 },
      { x: cx - r * 0.16, y: cy + r * 0.06 },
      { x: cx + r * 0.34, y: cy - r * 0.14 },
      { x: cx + r * 0.82, y: cy + r * 0.28 },
    ],
    [
      { x: cx - r * 0.16, y: cy + r * 0.06 },
      { x: cx - r * 0.36, y: cy + r * 0.68 },
      { x: cx + r * 0.08, y: cy + r * 0.96 },
    ],
    [
      { x: cx + r * 0.24, y: cy - r * 0.84 },
      { x: cx + r * 0.12, y: cy - r * 0.32 },
      { x: cx + r * 0.34, y: cy - r * 0.14 },
    ],
  ];
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const line of fissures) {
    ctx.beginPath();
    ctx.moveTo(line[0].x, line[0].y);
    for (let i = 1; i < line.length; i++) ctx.lineTo(line[i].x, line[i].y);
    ctx.strokeStyle = 'rgba(234, 88, 12, 0.95)';
    ctx.lineWidth = Math.max(3, size * 0.068);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(253, 224, 71, 0.96)';
    ctx.lineWidth = Math.max(1.5, size * 0.032);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 251, 235, 0.98)';
    ctx.lineWidth = Math.max(0.8, size * 0.012);
    ctx.stroke();
  }
  ctx.restore();

  return c;
}

function createDebrisRockSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.36;

  ctx.beginPath();
  ctx.moveTo(cx - r * 0.1, cy - r * 0.95);
  ctx.lineTo(cx + r * 0.88, cy - r * 0.25);
  ctx.lineTo(cx + r * 0.55, cy + r * 0.86);
  ctx.lineTo(cx - r * 0.65, cy + r * 0.72);
  ctx.lineTo(cx - r * 0.92, cy - r * 0.18);
  ctx.closePath();

  const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
  grad.addColorStop(0, '#581C2F');
  grad.addColorStop(0.55, '#26142A');
  grad.addColorStop(1, '#140C1C');
  ctx.fillStyle = grad;
  ctx.fill();

  ctx.strokeStyle = 'rgba(249, 115, 22, 0.85)';
  ctx.lineWidth = Math.max(1.2, size * 0.055);
  ctx.stroke();
  return c;
}

function createBlastCloudSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;

  const stampLobe = (cx: number, cy: number, rad: number, c0: string, c1: string, c2: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, c0);
    g.addColorStop(0.48, c1);
    g.addColorStop(0.84, c2);
    g.addColorStop(1, 'rgba(124, 45, 18, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampLobe(size * 0.5, size * 0.54, size * 0.45, 'rgba(234, 88, 12, 0.88)', 'rgba(185, 28, 28, 0.66)', 'rgba(88, 28, 135, 0.20)');
  stampLobe(size * 0.34, size * 0.42, size * 0.31, 'rgba(249, 115, 22, 0.82)', 'rgba(194, 65, 12, 0.54)', 'rgba(153, 27, 27, 0.14)');
  stampLobe(size * 0.66, size * 0.40, size * 0.29, 'rgba(192, 38, 211, 0.52)', 'rgba(153, 27, 27, 0.42)', 'rgba(88, 28, 135, 0.10)');
  stampLobe(size * 0.49, size * 0.32, size * 0.24, 'rgba(253, 224, 71, 0.86)', 'rgba(249, 115, 22, 0.48)', 'rgba(185, 28, 28, 0.08)');

  return c;
}

function createAshSmokeSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;

  const stampPuff = (cx: number, cy: number, rad: number, a: number) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, `rgba(42, 26, 48, ${a})`);
    g.addColorStop(0.54, `rgba(58, 38, 62, ${a * 0.62})`);
    g.addColorStop(1, 'rgba(30, 18, 38, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  stampPuff(size * 0.5, size * 0.52, size * 0.42, 0.72);
  stampPuff(size * 0.34, size * 0.44, size * 0.28, 0.54);
  stampPuff(size * 0.65, size * 0.44, size * 0.27, 0.50);
  stampPuff(size * 0.48, size * 0.30, size * 0.22, 0.44);
  return c;
}

function createPlasmaGlowSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  g.addColorStop(0.22, 'rgba(253, 224, 71, 0.88)');
  g.addColorStop(0.48, 'rgba(249, 115, 22, 0.56)');
  g.addColorStop(0.76, 'rgba(168, 85, 247, 0.24)');
  g.addColorStop(1, 'rgba(126, 34, 206, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createVioletGlowSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(250, 232, 255, 0.96)');
  g.addColorStop(0.26, 'rgba(217, 70, 239, 0.78)');
  g.addColorStop(0.56, 'rgba(126, 34, 206, 0.46)');
  g.addColorStop(0.84, 'rgba(59, 7, 100, 0.18)');
  g.addColorStop(1, 'rgba(59, 7, 100, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createCometStarSprite(size: number): HTMLCanvasElement {
  const [c, ctx] = makeCanvas(size, size);
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const r = size * 0.44;

  const glow = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  glow.addColorStop(0, 'rgba(255, 251, 235, 0.98)');
  glow.addColorStop(0.32, 'rgba(253, 224, 71, 0.65)');
  glow.addColorStop(0.7, 'rgba(192, 38, 211, 0.25)');
  glow.addColorStop(1, 'rgba(126, 34, 206, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = 'rgba(255, 251, 235, 0.96)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rad = i % 2 === 0 ? r * 0.94 : r * 0.18;
    const px = cx + Math.cos(a) * rad;
    const py = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  return c;
}

let cachedSprites: MeteorSpriteCache | null = null;
function getSprites(): MeteorSpriteCache {
  if (!cachedSprites) {
    cachedSprites = {
      cosmicRift: createCosmicRiftSprite(360, 150),
      magmaMeteor: createMagmaMeteorSprite(128),
      debrisRock: createDebrisRockSprite(48),
      blastCloud: createBlastCloudSprite(160),
      ashSmoke: createAshSmokeSprite(128),
      plasmaGlow: createPlasmaGlowSprite(96),
      violetGlow: createVioletGlowSprite(96),
      cometStar: createCometStarSprite(64),
    };
  }
  return cachedSprites;
}

function drawRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  angle: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

function easeInQuad(t: number): number {
  return t * t;
}

function pickImpactPoints(target: RectBox, cardRects: RectBox[]): Point[] {
  const cx = target.x + target.width * 0.5;
  const cy = target.y + target.height * 0.5;
  const pts: Point[] = [{ x: cx, y: cy }];
  for (let i = 0; i < Math.min(cardRects.length, 6); i++) {
    const r = cardRects[i];
    if (r && r.width > 8 && r.height > 8) {
      pts.push({
        x: r.x + r.width * (0.35 + (i % 3) * 0.15),
        y: r.y + r.height * (0.4 + ((i + 1) % 2) * 0.18),
      });
    }
  }
  return pts;
}

export const DragonMeteorCanvas: React.FC<SkillCanvasProps> = ({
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

    const sprites = getSprites();
    let w = window.innerWidth;
    let h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.max(1, Math.floor(w * dpr));
      canvas.height = Math.max(1, Math.floor(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const targetCx = target.x + target.width * 0.5;
    const targetCy = target.y + target.height * 0.5;
    const impactPool = pickImpactPoints(target, cardRects);

    // Cosmic rift hangs high above and diagonally left of the target zone
    const riftX = Math.max(150, Math.min(w - 150, targetCx - Math.min(180, w * 0.14)));
    const riftY = Math.max(66, Math.min(h * 0.20, targetCy - Math.min(260, h * 0.34)));

    // Pre-build Angle 1 charge motes
    const chargeMotes: ChargeMote[] = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
      startDist: 38 + Math.random() * 58,
      swirlSpeed: (i % 2 === 0 ? 1 : -1) * (3.2 + Math.random() * 2.2),
      pullSpeed: 0.72 + Math.random() * 0.28,
      size: 10 + Math.random() * 14,
      violet: i % 2 === 0,
    }));

    // Pre-build Angle 2 meteor barrage (9 swarming + 1 colossal hero finale)
    const meteors: MeteorProjectile[] = [];
    for (let i = 0; i < 9; i++) {
      const anchor = impactPool[i % impactPool.length];
      const scatterX = (Math.random() - 0.5) * (i === 0 ? 28 : Math.min(170, Math.max(95, target.width * 0.65)));
      const scatterY = (Math.random() - 0.5) * (i === 0 ? 20 : Math.min(90, Math.max(50, target.height * 0.5)));
      const sx = riftX + (Math.random() - 0.5) * 200;
      const sy = riftY + (Math.random() - 0.5) * 32;
      const ex = anchor.x + scatterX;
      const ey = anchor.y + scatterY;
      meteors.push({
        startX: sx,
        startY: sy,
        endX: ex,
        endY: ey,
        x: sx,
        y: sy,
        prevX: sx,
        prevY: sy,
        delayMs: 210 + i * 44 + Math.random() * 18,
        flightMs: 175 + Math.random() * 55,
        radius: 17 + Math.random() * 10,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (0.09 + Math.random() * 0.08),
        impacted: false,
        isHero: false,
        trail: [],
        smokeAcc: 0,
      });
    }
    // Giant Hero Finale Meteor slamming dead center ~615ms
    meteors.push({
      startX: riftX + 12,
      startY: riftY - 12,
      endX: targetCx,
      endY: targetCy,
      x: riftX + 12,
      y: riftY - 12,
      prevX: riftX + 12,
      prevY: riftY - 12,
      delayMs: 410,
      flightMs: 205,
      radius: 40,
      rotation: 0.4,
      rotSpeed: 0.075,
      impacted: false,
      isHero: true,
      trail: [],
      smokeAcc: 0,
    });

    const debris: DebrisParticle[] = [];
    const embers: EmberParticle[] = [];
    const smokes: SmokePuff[] = [];
    const shockwaves: ShockwaveRing[] = [];
    const sparkles: SparkleParticle[] = [];

    let shakeMag = 0;
    let flashAlpha = 0;
    let startTs = 0;
    let lastTs = 0;
    let rafId = 0;

    const triggerImpact = (x: number, y: number, isHero: boolean) => {
      const power = isHero ? 1.85 : 1.0;
      shakeMag = Math.min(20, shakeMag + (isHero ? 12 : 4.5));
      flashAlpha = Math.max(flashAlpha, isHero ? 0.56 : 0.24);

      shockwaves.push({
        x,
        y,
        life: 0,
        maxLife: isHero ? 520 : 340,
        startR: isHero ? 18 : 10,
        endR: isHero ? 210 : 105,
        isHero,
      });

      // Heavy blast cloud puffs (source-over contrast layer)
      const blastCount = isHero ? 8 : 3;
      for (let i = 0; i < blastCount; i++) {
        const ang = (i / blastCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
        const spd = (isHero ? 1.8 : 1.1) + Math.random() * 2.4 * power;
        smokes.push({
          x: x + Math.cos(ang) * (isHero ? 12 : 6),
          y: y + Math.sin(ang) * (isHero ? 10 : 5),
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - (0.9 + Math.random() * 1.1),
          life: 0,
          maxLife: (isHero ? 640 : 420) + Math.random() * 220,
          size: (isHero ? 84 : 48) + Math.random() * 34,
          alpha: isHero ? 0.92 : 0.78,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.03,
          warm: true,
        });
      }

      // Billowing dark volcanic ash smoke
      const ashCount = isHero ? 10 : 3;
      for (let i = 0; i < ashCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (0.8 + Math.random() * 2.2) * power;
        smokes.push({
          x: x + (Math.random() - 0.5) * 20,
          y: y + (Math.random() - 0.5) * 14,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd * 0.65 - (1.2 + Math.random() * 1.4),
          life: 0,
          maxLife: (isHero ? 780 : 540) + Math.random() * 280,
          size: (isHero ? 92 : 56) + Math.random() * 44,
          alpha: isHero ? 0.76 : 0.60,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.025,
          warm: false,
        });
      }

      // Flying volcanic rock debris with gravity + drag + ember trail
      const rockCount = isHero ? 14 : 4;
      for (let i = 0; i < rockCount; i++) {
        const ang = -Math.PI * 0.9 + Math.random() * Math.PI * 0.8;
        const spd = (3.4 + Math.random() * 6.8) * (isHero ? 1.25 : 0.9);
        debris.push({
          x,
          y,
          vx: Math.cos(ang) * spd + (Math.random() - 0.5) * 2.4,
          vy: Math.sin(ang) * spd - 1.4,
          life: 0,
          maxLife: 480 + Math.random() * 340,
          size: (isHero ? 16 : 10) + Math.random() * 12,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.24,
          gravity: 0.24 + Math.random() * 0.14,
          trail: [],
        });
      }

      // Swirling orange-violet plasma embers
      const emberCount = isHero ? 26 : 8;
      for (let i = 0; i < emberCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = (2.0 + Math.random() * 6.2) * (isHero ? 1.25 : 0.85);
        embers.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 1.2,
          life: 0,
          maxLife: 460 + Math.random() * 380,
          size: (isHero ? 14 : 10) + Math.random() * 12,
          swirlPhase: Math.random() * Math.PI * 2,
          swirlFreq: 0.012 + Math.random() * 0.008,
          swirlAmp: 0.08 + Math.random() * 0.08,
          violet: i % 3 === 0,
          trail: [],
        });
      }

      // Crisp draconic impact sparkles
      const sparkCount = isHero ? 12 : 3;
      for (let i = 0; i < sparkCount; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * 4.5;
        sparkles.push({
          x,
          y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          life: 0,
          maxLife: 380 + Math.random() * 320,
          size: (isHero ? 22 : 14) + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.008,
        });
      }
    };

    const renderFrame = (ts: number) => {
      if (!startTs) {
        startTs = ts;
        lastTs = ts;
      }
      const elapsed = ts - startTs;
      const dt = Math.min(48, Math.max(8, ts - lastTs));
      lastTs = ts;
      const step = dt / 16;

      ctx.clearRect(0, 0, w, h);

      // Decay camera shake & impact flash
      shakeMag *= Math.pow(0.84, step);
      if (shakeMag < 0.15) shakeMag = 0;
      const shakeX = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 2 : 0;
      const shakeY = shakeMag > 0 ? (Math.random() - 0.5) * shakeMag * 1.8 : 0;
      flashAlpha = Math.max(0, flashAlpha - dt * 0.0022);

      // Subtle atmospheric dusk veil during climax so meteors pop fiercely on light UI
      const dimIn = clamp01(elapsed / 220);
      const dimOut = elapsed > 860 ? clamp01(1 - (elapsed - 860) / (durationMs - 860)) : 1;
      const dimAlpha = 0.24 * dimIn * dimOut;
      if (dimAlpha > 0.01) {
        const veil = ctx.createRadialGradient(
          targetCx,
          targetCy,
          40,
          targetCx,
          targetCy,
          Math.max(w, h) * 0.72
        );
        veil.addColorStop(0, `rgba(46, 16, 101, ${dimAlpha * 0.78})`);
        veil.addColorStop(0.55, `rgba(23, 12, 42, ${dimAlpha * 0.92})`);
        veil.addColorStop(1, `rgba(12, 6, 26, ${dimAlpha * 1.15})`);
        ctx.fillStyle = veil;
        ctx.fillRect(0, 0, w, h);
      }

      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1: Caster Charge & Sky-Piercing Beam Opening the Cosmic Rift
      // ---------------------------------------------------------------------
      if (elapsed < 340) {
        const chargeP = clamp01(elapsed / 190);
        const fadeOut = elapsed > 230 ? clamp01(1 - (elapsed - 230) / 110) : 1;

        // Caster energy aura (violet base + gold-white core)
        const auraSz = (52 + chargeP * 58) * (0.85 + Math.sin(elapsed * 0.04) * 0.12);
        drawRotated(ctx, sprites.violetGlow, origin.x, origin.y, auraSz * 1.3, auraSz * 1.3, 0, 0.72 * fadeOut);
        drawRotated(ctx, sprites.plasmaGlow, origin.x, origin.y, auraSz * 0.85, auraSz * 0.85, 0, 0.88 * fadeOut);

        // Swirling inward charge motes
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const m of chargeMotes) {
          const dist = Math.max(0, m.startDist * (1 - chargeP * m.pullSpeed));
          const ang = m.angle + chargeP * m.swirlSpeed;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const sz = m.size * (0.65 + 0.45 * chargeP);
          ctx.globalAlpha = 0.9 * fadeOut;
          ctx.drawImage(m.violet ? sprites.violetGlow : sprites.plasmaGlow, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        }
        ctx.restore();

        // Sky-piercing ascending draconic beam straight up toward the rift
        if (elapsed >= 70) {
          const beamP = easeOutCubic(clamp01((elapsed - 70) / 125));
          const endX = origin.x + (riftX - origin.x) * beamP * 0.35;
          const endY = origin.y + (riftY - origin.y) * beamP;
          const beamW = (18 + 12 * Math.sin(beamP * Math.PI)) * fadeOut;

          // Rich dark-violet outer sheath (source-over)
          ctx.save();
          ctx.lineCap = 'round';
          ctx.strokeStyle = `rgba(88, 28, 135, ${0.85 * fadeOut})`;
          ctx.lineWidth = beamW * 1.35;
          ctx.beginPath();
          ctx.moveTo(origin.x, origin.y);
          ctx.lineTo(endX, endY);
          ctx.stroke();

          // Additive plasma core
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(249, 115, 22, ${0.82 * fadeOut})`;
          ctx.lineWidth = beamW * 0.85;
          ctx.stroke();
          ctx.strokeStyle = `rgba(255, 251, 235, ${0.96 * fadeOut})`;
          ctx.lineWidth = Math.max(2, beamW * 0.34);
          ctx.stroke();

          const tipSz = 62 * (0.6 + 0.6 * beamP);
          drawRotated(ctx, sprites.plasmaGlow, endX, endY, tipSz, tipSz, elapsed * 0.01, 0.95 * fadeOut);
          ctx.restore();
        }
      }

      // Cosmic Rift Portal hanging above the target zone (opens 150ms, seals after 820ms)
      if (elapsed >= 150 && elapsed <= 1140) {
        const openP = easeOutCubic(clamp01((elapsed - 150) / 160));
        const closeP = elapsed > 820 ? clamp01(1 - (elapsed - 820) / 320) : 1;
        const riftScaleX = 0.25 + openP * 0.92 * (0.35 + closeP * 0.65);
        const riftScaleY = 0.2 + openP * 0.95 * (0.2 + closeP * 0.8);
        const pulse = 1 + Math.sin(elapsed * 0.022) * 0.04;
        drawRotated(
          ctx,
          sprites.cosmicRift,
          riftX,
          riftY,
          360 * riftScaleX * pulse,
          145 * riftScaleY * pulse,
          Math.sin(elapsed * 0.004) * 0.03 - 0.05,
          Math.min(1, openP * 1.1) * closeP
        );
      }

      // ---------------------------------------------------------------------
      // Angle 2: Jagged Volcanic Meteors Plunging Diagonally
      // ---------------------------------------------------------------------
      for (const m of meteors) {
        if (elapsed < m.delayMs || m.impacted) continue;
        const rawT = clamp01((elapsed - m.delayMs) / m.flightMs);
        const easedT = easeInQuad(rawT);

        m.prevX = m.x;
        m.prevY = m.y;
        m.x = m.startX + (m.endX - m.startX) * easedT;
        m.y = m.startY + (m.endY - m.startY) * easedT;
        m.rotation += m.rotSpeed * step;

        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > (m.isHero ? 14 : 10)) m.trail.shift();

        // Spawn deep crimson/ash comet wake smoke
        m.smokeAcc += dt;
        if (m.smokeAcc >= (m.isHero ? 16 : 26)) {
          m.smokeAcc = 0;
          smokes.push({
            x: m.x + (Math.random() - 0.5) * 10,
            y: m.y + (Math.random() - 0.5) * 10,
            vx: (Math.random() - 0.5) * 0.8,
            vy: -0.6 - Math.random() * 0.9,
            life: 0,
            maxLife: m.isHero ? 420 : 300,
            size: m.radius * (m.isHero ? 2.4 : 2.1),
            alpha: m.isHero ? 0.62 : 0.46,
            rotation: Math.random() * Math.PI * 2,
            rotSpeed: (Math.random() - 0.5) * 0.03,
            warm: Math.random() > 0.4,
          });
        }

        // Layer 1 (source-over): Dark crimson-violet plasma ribbon for sharp light-UI contrast
        if (m.trail.length >= 2) {
          ctx.save();
          ctx.lineCap = 'round';
          for (let i = 1; i < m.trail.length; i++) {
            const p0 = m.trail[i - 1];
            const p1 = m.trail[i];
            const f = i / (m.trail.length - 1);
            ctx.strokeStyle = `rgba(126, 34, 206, ${0.42 * f})`;
            ctx.lineWidth = Math.max(2, m.radius * 1.48 * f);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(220, 38, 38, ${0.65 * f})`;
            ctx.lineWidth = Math.max(1.5, m.radius * 1.0 * f);
            ctx.stroke();
          }

          // Layer 2 (lighter): Incandescent orange-gold comet streak
          ctx.globalCompositeOperation = 'lighter';
          for (let i = 1; i < m.trail.length; i++) {
            const p0 = m.trail[i - 1];
            const p1 = m.trail[i];
            const f = i / (m.trail.length - 1);
            ctx.strokeStyle = `rgba(249, 115, 22, ${0.78 * f})`;
            ctx.lineWidth = Math.max(1.2, m.radius * 0.72 * f);
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 251, 235, ${0.9 * f})`;
            ctx.lineWidth = Math.max(0.8, m.radius * 0.28 * f);
            ctx.stroke();
          }
          ctx.restore();
        }

        // Layer 3 (source-over): Spinning jagged volcanic magma rock core
        const spriteSz = m.radius * 2.85;
        drawRotated(ctx, sprites.magmaMeteor, m.x, m.y, spriteSz, spriteSz, m.rotation, 1);

        // Layer 4 (lighter): White-hot nose bow shock
        const moveAng = Math.atan2(m.y - m.prevY, m.x - m.prevX);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const bowX = m.x + Math.cos(moveAng) * m.radius * 0.35;
        const bowY = m.y + Math.sin(moveAng) * m.radius * 0.35;
        drawRotated(ctx, sprites.plasmaGlow, bowX, bowY, m.radius * 2.6, m.radius * 2.6, 0, 0.82);
        ctx.restore();

        if (rawT >= 1) {
          m.impacted = true;
          triggerImpact(m.endX, m.endY, m.isHero);
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Heavy Multi-Meteor Explosions, Shockwaves, Debris & Smoke
      // ---------------------------------------------------------------------

      // Expanding perspective shockwave rings
      for (let i = shockwaves.length - 1; i >= 0; i--) {
        const sw = shockwaves[i];
        sw.life += dt;
        if (sw.life >= sw.maxLife) {
          shockwaves.splice(i, 1);
          continue;
        }
        const p = easeOutCubic(clamp01(sw.life / sw.maxLife));
        const alpha = 1 - sw.life / sw.maxLife;
        const rx = sw.startR + (sw.endR - sw.startR) * p;
        const ry = rx * 0.42;

        // Opaque dark-violet/crimson pressure rim
        ctx.save();
        ctx.strokeStyle = `rgba(126, 34, 206, ${alpha * 0.72})`;
        ctx.lineWidth = Math.max(1.5, (sw.isHero ? 11 : 6) * alpha);
        ctx.beginPath();
        ctx.ellipse(sw.x, sw.y, rx, ry, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Additive incandescent edge
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = `rgba(253, 224, 71, ${alpha * 0.9})`;
        ctx.lineWidth = Math.max(1, (sw.isHero ? 4.2 : 2.5) * alpha);
        ctx.stroke();
        ctx.restore();
      }

      // Deep smoke & warm blast clouds (source-over BEFORE additive sparks)
      for (let i = smokes.length - 1; i >= 0; i--) {
        const sm = smokes[i];
        sm.life += dt;
        if (sm.life >= sm.maxLife) {
          smokes.splice(i, 1);
          continue;
        }
        sm.x += sm.vx * step;
        sm.y += sm.vy * step;
        sm.vx *= Math.pow(0.95, step);
        sm.vy *= Math.pow(0.96, step);
        sm.rotation += sm.rotSpeed * step;

        const p = sm.life / sm.maxLife;
        const alpha = Math.sin(p * Math.PI) * sm.alpha;
        const sz = sm.size * (0.72 + p * 0.95);
        drawRotated(
          ctx,
          sm.warm ? sprites.blastCloud : sprites.ashSmoke,
          sm.x,
          sm.y,
          sz,
          sz,
          sm.rotation,
          alpha
        );
      }

      // Flying volcanic rock debris with gravity, drag, rotation, & ember tails
      for (let i = debris.length - 1; i >= 0; i--) {
        const d = debris[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          debris.splice(i, 1);
          continue;
        }
        d.trail.push({ x: d.x, y: d.y });
        if (d.trail.length > 5) d.trail.shift();

        d.vy += d.gravity * step;
        d.vx *= Math.pow(0.98, step);
        d.x += d.vx * step;
        d.y += d.vy * step;
        d.rotation += d.rotSpeed * step;

        const alpha = clamp01((1 - d.life / d.maxLife) * 1.35);
        if (d.trail.length >= 2) {
          ctx.save();
          ctx.strokeStyle = `rgba(234, 88, 12, ${alpha * 0.68})`;
          ctx.lineWidth = Math.max(1, d.size * 0.24 * alpha);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(d.trail[0].x, d.trail[0].y);
          for (let j = 1; j < d.trail.length; j++) ctx.lineTo(d.trail[j].x, d.trail[j].y);
          ctx.stroke();
          ctx.restore();
        }
        drawRotated(ctx, sprites.debrisRock, d.x, d.y, d.size, d.size, d.rotation, alpha);
      }

      // Additive layer: Swirling embers & crisp draconic sparkles
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = embers.length - 1; i >= 0; i--) {
        const e = embers[i];
        e.life += dt;
        if (e.life >= e.maxLife) {
          embers.splice(i, 1);
          continue;
        }
        e.trail.push({ x: e.x, y: e.y });
        if (e.trail.length > 6) e.trail.shift();

        e.vy -= 0.055 * step;
        e.vx += Math.sin(e.life * e.swirlFreq + e.swirlPhase) * e.swirlAmp * step;
        e.vx *= Math.pow(0.96, step);
        e.vy *= Math.pow(0.96, step);
        e.x += e.vx * step;
        e.y += e.vy * step;

        const alpha = 1 - e.life / e.maxLife;
        if (e.trail.length >= 2) {
          ctx.strokeStyle = e.violet
            ? `rgba(217, 70, 239, ${alpha * 0.85})`
            : `rgba(249, 115, 22, ${alpha * 0.9})`;
          ctx.lineWidth = Math.max(0.7, 2.1 * alpha);
          ctx.beginPath();
          ctx.moveTo(e.trail[0].x, e.trail[0].y);
          for (let j = 1; j < e.trail.length; j++) ctx.lineTo(e.trail[j].x, e.trail[j].y);
          ctx.lineTo(e.x, e.y);
          ctx.stroke();
        }
        const sz = e.size * (0.5 + 0.5 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(e.violet ? sprites.violetGlow : sprites.plasmaGlow, e.x - sz * 0.5, e.y - sz * 0.5, sz, sz);
      }

      for (let i = sparkles.length - 1; i >= 0; i--) {
        const sp = sparkles[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparkles.splice(i, 1);
          continue;
        }
        sp.vy -= 0.02 * step;
        sp.x += sp.vx * step;
        sp.y += sp.vy * step;
        sp.vx *= Math.pow(0.97, step);
        sp.vy *= Math.pow(0.97, step);

        const ratio = sp.life / sp.maxLife;
        const twinkle = 0.52 + 0.48 * Math.sin(elapsed * 0.026 + sp.phase);
        const alpha = Math.sin(ratio * Math.PI) * twinkle;
        const sz = sp.size * (0.7 + 0.4 * twinkle);
        drawRotated(ctx, sprites.cometStar, sp.x, sp.y, sz, sz, sp.life * sp.rotSpeed, alpha);
      }
      ctx.restore();

      ctx.restore(); // End shake transform

      // Impact screen flash on hero/heavy meteor strikes
      if (flashAlpha > 0.01) {
        const flash = ctx.createRadialGradient(
          targetCx,
          targetCy,
          20,
          targetCx,
          targetCy,
          Math.max(w, h) * 0.65
        );
        flash.addColorStop(0, `rgba(255, 251, 235, ${flashAlpha * 0.72})`);
        flash.addColorStop(0.38, `rgba(249, 115, 22, ${flashAlpha * 0.34})`);
        flash.addColorStop(1, `rgba(126, 34, 206, 0)`);
        ctx.fillStyle = flash;
        ctx.fillRect(0, 0, w, h);
      }

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    window.addEventListener('resize', resize);
    rafId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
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
