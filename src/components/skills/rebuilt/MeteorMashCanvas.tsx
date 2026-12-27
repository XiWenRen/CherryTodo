import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeSpark {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  gold: boolean;
  phase: number;
}

interface CometMeteor {
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  launchMs: number;
  travelMs: number;
  scale: number;
  orbitRadius: number;
  orbitSpeed: number;
  orbitPhase: number;
  impacted: boolean;
  heavy: boolean;
  lastTrailEmitMs: number;
  trail: Point[];
}

interface MetalSpark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size: number;
  heat: number;
  gold: boolean;
  trail: Point[];
}

interface ShrapnelShard {
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  rot: number;
  rotSpeed: number;
  life: number;
  maxLife: number;
  size: number;
}

interface StarMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  rot: number;
  rotSpeed: number;
  phase: number;
  gold: boolean;
}

interface SteelSmoke {
  x: number;
  y: number;
  vx: number;
  vy: number;
  drag: number;
  life: number;
  maxLife: number;
  startSize: number;
  endSize: number;
  rot: number;
  rotSpeed: number;
  alpha: number;
}

interface ShockwaveRing {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  startR: number;
  endR: number;
  alpha: number;
  heavy: boolean;
}

interface ImpactFlash {
  x: number;
  y: number;
  age: number;
  maxAge: number;
  size: number;
  rot: number;
  heavy: boolean;
}

// ---------------------------------------------------------------------------
// Math & Color Helpers
// ---------------------------------------------------------------------------
const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3);
const easeInCubic = (t: number): number => t * t * t;
const easeOutQuint = (t: number): number => 1 - Math.pow(1 - t, 5);

function getRectCenter(r: RectBox): Point {
  return { x: r.x + r.width * 0.5, y: r.y + r.height * 0.5 };
}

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
  if (alpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// 9 Procedural Offscreen Sprite Pre-renderers (No blur filters used)
// ---------------------------------------------------------------------------

/** 1. Crisp chrome-blue & silver-white radial glow */
function createSteelGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 255, 1)');
  g.addColorStop(0.18, 'rgba(224, 242, 254, 0.94)'); // ice-silver
  g.addColorStop(0.42, 'rgba(56, 189, 248, 0.62)'); // bright steel-sky
  g.addColorStop(0.7, 'rgba(37, 99, 235, 0.28)'); // cobalt
  g.addColorStop(1, 'rgba(15, 23, 42, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 2. Warm incandescent gold-white star halo */
function createGoldStarGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const r = size * 0.5;
  const g = ctx.createRadialGradient(r, r, 0, r, r, r);
  g.addColorStop(0, 'rgba(255, 255, 240, 1)');
  g.addColorStop(0.22, 'rgba(254, 240, 138, 0.90)'); // pale gold
  g.addColorStop(0.5, 'rgba(250, 204, 21, 0.52)'); // vivid meteor gold
  g.addColorStop(0.78, 'rgba(249, 115, 22, 0.22)'); // heated amber
  g.addColorStop(1, 'rgba(180, 83, 9, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return c;
}

/** 3. Razor-sharp crossing metallic specular star blades (4 main + 4 diagonal) */
function createStarCrossSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const drawBlade = (angle: number, len: number, thick: number, color: string) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(-len, 0, len, 0);
    g.addColorStop(0, 'rgba(147, 197, 253, 0)');
    g.addColorStop(0.32, 'rgba(186, 230, 253, 0.58)');
    g.addColorStop(0.5, color);
    g.addColorStop(0.68, 'rgba(186, 230, 253, 0.58)');
    g.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.quadraticCurveTo(0, -thick, len, 0);
    ctx.quadraticCurveTo(0, thick, -len, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Subtle diagonal chrome glint blades
  drawBlade(Math.PI * 0.25, size * 0.34, size * 0.024, 'rgba(224, 242, 254, 0.85)');
  drawBlade(-Math.PI * 0.25, size * 0.34, size * 0.024, 'rgba(224, 242, 254, 0.85)');
  // Primary razor-sharp cross blades
  drawBlade(0, size * 0.49, size * 0.045, 'rgba(255, 255, 255, 1)');
  drawBlade(Math.PI * 0.5, size * 0.49, size * 0.045, 'rgba(255, 255, 255, 1)');
  // Crisp outer cobalt bloom core
  const cg = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.16);
  cg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  cg.addColorStop(0.45, 'rgba(186, 230, 253, 0.85)');
  cg.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = cg;
  ctx.fillRect(0, 0, size, size);

  return c;
}

/** 4. Orbiting gold faceted comet star */
function createGoldStarSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outer = size * 0.42;
  const inner = size * 0.16;

  // Soft gold rim aura
  const hg = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  hg.addColorStop(0, 'rgba(254, 240, 138, 0.65)');
  hg.addColorStop(0.55, 'rgba(245, 158, 11, 0.25)');
  hg.addColorStop(1, 'rgba(245, 158, 11, 0)');
  ctx.fillStyle = hg;
  ctx.fillRect(0, 0, size, size);

  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();

  const sg = ctx.createRadialGradient(cx, cy, 0, cx, cy, outer);
  sg.addColorStop(0, 'rgba(255, 255, 255, 1)');
  sg.addColorStop(0.32, 'rgba(254, 249, 195, 0.98)');
  sg.addColorStop(0.68, 'rgba(250, 204, 21, 0.96)');
  sg.addColorStop(1, 'rgba(234, 88, 12, 0.92)');
  ctx.fillStyle = sg;
  ctx.fill();

  return c;
}

/** 5. Armored steel-cobalt comet fist / nose cone (oriented pointing +X) */
function createCometHeadSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = height * 0.5;
  const noseX = width * 0.94;
  const backX = width * 0.08;

  // Mach shock-cone outer halo (steel-blue)
  const mg = ctx.createLinearGradient(backX, cy, noseX, cy);
  mg.addColorStop(0, 'rgba(30, 58, 138, 0)');
  mg.addColorStop(0.45, 'rgba(37, 99, 235, 0.58)');
  mg.addColorStop(0.84, 'rgba(186, 230, 253, 0.88)');
  mg.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
  ctx.fillStyle = mg;
  ctx.beginPath();
  ctx.moveTo(noseX + 4, cy);
  ctx.quadraticCurveTo(width * 0.62, height * 0.04, backX, height * 0.16);
  ctx.lineTo(backX + 12, cy);
  ctx.lineTo(backX, height * 0.84);
  ctx.quadraticCurveTo(width * 0.62, height * 0.96, noseX + 4, cy);
  ctx.closePath();
  ctx.fill();

  // Heavy metallic chrome armored shell (opaque dark-to-bright bevel for light UI contrast)
  const bodyG = ctx.createLinearGradient(width * 0.35, height * 0.18, width * 0.55, height * 0.84);
  bodyG.addColorStop(0, '#F8FAFC'); // top specular chrome
  bodyG.addColorStop(0.32, '#93C5FD'); // cobalt chrome
  bodyG.addColorStop(0.58, '#1E3A8A'); // deep steel-navy core
  bodyG.addColorStop(0.82, '#0F172A'); // dark iron underside
  bodyG.addColorStop(1, '#334155'); // rim bounce light
  ctx.fillStyle = bodyG;
  ctx.beginPath();
  ctx.moveTo(noseX - 6, cy);
  ctx.lineTo(width * 0.68, height * 0.2);
  ctx.lineTo(width * 0.26, height * 0.26);
  ctx.lineTo(width * 0.14, cy);
  ctx.lineTo(width * 0.26, height * 0.74);
  ctx.lineTo(width * 0.68, height * 0.8);
  ctx.closePath();
  ctx.fill();

  // Angular Metagross-inspired metallic knuckle crest / specular ridge
  ctx.strokeStyle = 'rgba(241, 245, 249, 0.92)';
  ctx.lineWidth = Math.max(1.5, height * 0.045);
  ctx.beginPath();
  ctx.moveTo(width * 0.32, height * 0.32);
  ctx.lineTo(width * 0.64, height * 0.28);
  ctx.lineTo(noseX - 10, cy - 2);
  ctx.stroke();

  // Blinding silver-white leading nose flare
  const tipG = ctx.createRadialGradient(noseX - 10, cy, 0, noseX - 10, cy, height * 0.44);
  tipG.addColorStop(0, 'rgba(255, 255, 255, 1)');
  tipG.addColorStop(0.35, 'rgba(224, 242, 254, 0.92)');
  tipG.addColorStop(0.7, 'rgba(56, 189, 248, 0.42)');
  tipG.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = tipG;
  ctx.beginPath();
  ctx.ellipse(noseX - 12, cy, height * 0.42, height * 0.36, 0, 0, Math.PI * 2);
  ctx.fill();

  // Sharp chrome glint lines flanking the nose
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(noseX - 4, cy);
  ctx.lineTo(width * 0.46, height * 0.14);
  ctx.moveTo(noseX - 4, cy);
  ctx.lineTo(width * 0.46, height * 0.86);
  ctx.stroke();

  return c;
}

/** 6. Tapered dense steel-cobalt plasma wake plume (oriented pointing +X) */
function createCometTailSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cy = height * 0.5;

  // Deep steel-navy outer wake for crisp light-UI contrast
  const outerG = ctx.createLinearGradient(0, cy, width, cy);
  outerG.addColorStop(0, 'rgba(15, 23, 42, 0)');
  outerG.addColorStop(0.35, 'rgba(30, 58, 138, 0.62)');
  outerG.addColorStop(0.75, 'rgba(37, 99, 235, 0.82)');
  outerG.addColorStop(1, 'rgba(186, 230, 253, 0.94)');
  ctx.fillStyle = outerG;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.quadraticCurveTo(width * 0.55, height * 0.08, width, height * 0.16);
  ctx.lineTo(width, height * 0.84);
  ctx.quadraticCurveTo(width * 0.55, height * 0.92, 0, cy);
  ctx.closePath();
  ctx.fill();

  // Inner bright chrome-silver velocity core streak
  const innerG = ctx.createLinearGradient(width * 0.18, cy, width, cy);
  innerG.addColorStop(0, 'rgba(56, 189, 248, 0)');
  innerG.addColorStop(0.55, 'rgba(147, 197, 253, 0.68)');
  innerG.addColorStop(1, 'rgba(255, 255, 255, 0.98)');
  ctx.fillStyle = innerG;
  ctx.beginPath();
  ctx.moveTo(width * 0.18, cy);
  ctx.quadraticCurveTo(width * 0.62, height * 0.34, width, height * 0.38);
  ctx.lineTo(width, height * 0.62);
  ctx.quadraticCurveTo(width * 0.62, height * 0.66, width * 0.18, cy);
  ctx.closePath();
  ctx.fill();

  return c;
}

/** 7. Multi-lobe steel-slate metallic impact smoke cloud (for source-over) */
function createSteelSmokeSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const lobe = (cx: number, cy: number, r: number, inner: string, mid: string) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    g.addColorStop(0, inner);
    g.addColorStop(0.56, mid);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  lobe(size * 0.5, size * 0.54, size * 0.44, 'rgba(30, 41, 59, 0.72)', 'rgba(15, 23, 42, 0.42)');
  lobe(size * 0.34, size * 0.42, size * 0.3, 'rgba(51, 65, 85, 0.58)', 'rgba(30, 41, 59, 0.28)');
  lobe(size * 0.66, size * 0.4, size * 0.28, 'rgba(71, 85, 105, 0.54)', 'rgba(30, 41, 59, 0.25)');
  lobe(size * 0.48, size * 0.3, size * 0.26, 'rgba(100, 116, 139, 0.44)', 'rgba(51, 65, 85, 0.18)');

  return c;
}

/** 8. Concentric bevelled chrome-steel shockwave ring */
function createChromeRingSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;
  const outer = size * 0.48;

  const rg = ctx.createRadialGradient(cx, cy, outer * 0.7, cx, cy, outer);
  rg.addColorStop(0, 'rgba(56, 189, 248, 0)');
  rg.addColorStop(0.26, 'rgba(147, 197, 253, 0.36)');
  rg.addColorStop(0.5, 'rgba(255, 255, 255, 0.96)');
  rg.addColorStop(0.68, 'rgba(59, 130, 246, 0.74)');
  rg.addColorStop(0.86, 'rgba(15, 23, 42, 0.65)');
  rg.addColorStop(1, 'rgba(15, 23, 42, 0)');

  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(cx, cy, outer, 0, Math.PI * 2);
  ctx.arc(cx, cy, outer * 0.68, 0, Math.PI * 2, true);
  ctx.fill();

  // Sharp specular crescent arcs on top-left and bottom-right
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = Math.max(1.5, size * 0.014);
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 0.84, Math.PI * 0.95, Math.PI * 1.55);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, outer * 0.84, -Math.PI * 0.05, Math.PI * 0.42);
  ctx.stroke();

  return c;
}

/** 9. Gleaming angular metallic shard / chrome splinter */
function createMetalShardSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size * 0.5;
  const cy = size * 0.5;

  const g = ctx.createLinearGradient(0, 0, size, size);
  g.addColorStop(0, '#FFFFFF');
  g.addColorStop(0.38, '#CBD5E1');
  g.addColorStop(0.7, '#334155');
  g.addColorStop(1, '#0F172A');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.42, cy - size * 0.04);
  ctx.lineTo(cx - size * 0.08, cy - size * 0.24);
  ctx.lineTo(cx - size * 0.42, cy + size * 0.08);
  ctx.lineTo(cx - size * 0.04, cy + size * 0.24);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(224, 242, 254, 0.95)';
  ctx.lineWidth = Math.max(1, size * 0.035);
  ctx.beginPath();
  ctx.moveTo(cx + size * 0.4, cy - size * 0.04);
  ctx.lineTo(cx - size * 0.08, cy - size * 0.22);
  ctx.stroke();

  return c;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------
export const MeteorMashCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1440,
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

    // Pre-bake all 9 procedural sprites once
    const steelGlowSprite = createSteelGlowSprite(128);
    const goldStarGlowSprite = createGoldStarGlowSprite(96);
    const starCrossSprite = createStarCrossSprite(160);
    const goldStarSprite = createGoldStarSprite(64);
    const cometHeadSprite = createCometHeadSprite(168, 86);
    const cometTailSprite = createCometTailSprite(260, 78);
    const steelSmokeSprite = createSteelSmokeSprite(128);
    const chromeRingSprite = createChromeRingSprite(256);
    const metalShardSprite = createMetalShardSprite(48);

    // Resolve anchors across cardRects (fallback around target)
    const primaryCenter = getRectCenter(target);
    const cardCenters: Point[] =
      cardRects.length > 0 ? cardRects.map(getRectCenter) : [primaryCenter];

    // Pick barrage landing points (7 high-velocity diagonal comet fists)
    const cometCount = 7;
    const comets: CometMeteor[] = [];
    const baseAngle = Math.atan2(primaryCenter.y - origin.y, primaryCenter.x - origin.x);
    // Ensure a dramatic high-speed diagonal slam angle
    const diagDirX = Math.cos(baseAngle) >= -0.15 ? 0.82 : -0.82;
    const diagDirY = 0.57;

    for (let i = 0; i < cometCount; i++) {
      const anchor = cardCenters[i % cardCenters.length];
      const isHeavy = i === 0 || i === 3 || i === cometCount - 1;
      const spreadX = (i === 0 ? 0 : (Math.random() - 0.5) * Math.min(180, target.width * 0.65));
      const spreadY = (i === 0 ? 0 : (Math.random() - 0.5) * Math.min(110, target.height * 0.55));
      const endX = i === 0 ? primaryCenter.x : anchor.x + spreadX;
      const endY = i === 0 ? primaryCenter.y : anchor.y + spreadY;

      const travelDist = isHeavy ? Math.max(520, width * 0.44) : Math.max(430, width * 0.36);
      const jitterAngle = (Math.random() - 0.5) * 0.14;
      const cosJ = Math.cos(jitterAngle);
      const sinJ = Math.sin(jitterAngle);
      const rx = diagDirX * cosJ - diagDirY * sinJ;
      const ry = diagDirX * sinJ + diagDirY * cosJ;

      const startX = endX - rx * travelDist;
      const startY = endY - ry * travelDist;

      // Primary heavy impact lands ~390ms, barrage continues through ~690ms
      const launchMs = 190 + i * 54 + (i === 0 ? 0 : Math.random() * 18);
      const travelMs = isHeavy ? 175 : 150 + Math.random() * 25;

      comets.push({
        startX,
        startY,
        endX,
        endY,
        launchMs,
        travelMs,
        scale: isHeavy ? 1.18 + Math.random() * 0.12 : 0.78 + Math.random() * 0.24,
        orbitRadius: isHeavy ? 34 : 24,
        orbitSpeed: 0.022 + Math.random() * 0.012,
        orbitPhase: Math.random() * Math.PI * 2,
        impacted: false,
        heavy: isHeavy,
        lastTrailEmitMs: -999,
        trail: [],
      });
    }

    // Angle 1 charge converging metallic sparks (28 sparks)
    const chargeSparks: ChargeSpark[] = [];
    for (let i = 0; i < 28; i++) {
      chargeSparks.push({
        angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.25,
        startDist: 64 + Math.random() * 128,
        swirlSpeed: (i % 2 === 0 ? 1 : -1) * (1.2 + Math.random() * 1.4),
        pullSpeed: 0.85 + Math.random() * 0.25,
        size: 10 + Math.random() * 16,
        gold: i % 4 === 0,
        phase: Math.random() * Math.PI * 2,
      });
    }

    // Stateful physics particle pools
    const sparks: MetalSpark[] = [];
    const shards: ShrapnelShard[] = [];
    const stars: StarMote[] = [];
    const smokes: SteelSmoke[] = [];
    const rings: ShockwaveRing[] = [];
    const flashes: ImpactFlash[] = [];

    // Camera shake state (strong damped impact shake)
    let shakeAmp = 0;
    let shakePhase = 0;

    // Trigger a heavy metallic comet impact burst
    const triggerImpact = (x: number, y: number, heavy: boolean) => {
      shakeAmp = Math.min(22, Math.max(shakeAmp, heavy ? 17 : 9.5));

      // Impact star cross flash
      flashes.push({
        x,
        y,
        age: 0,
        maxAge: heavy ? 280 : 190,
        size: heavy ? 250 : 155,
        rot: Math.random() * Math.PI * 0.5,
        heavy,
      });

      // Concentric chrome shockwave rings
      rings.push({
        x,
        y,
        age: 0,
        maxAge: heavy ? 460 : 320,
        startR: heavy ? 18 : 12,
        endR: heavy ? 225 : 138,
        alpha: heavy ? 0.96 : 0.78,
        heavy,
      });
      if (heavy) {
        rings.push({
          x,
          y,
          age: -45,
          maxAge: 520,
          startR: 10,
          endR: 162,
          alpha: 0.82,
          heavy: false,
        });
      }

      // Steel-slate impact smoke clouds (source-over contrast base)
      const smokeCount = heavy ? 9 : 4;
      for (let i = 0; i < smokeCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (heavy ? 1.4 : 0.9) + Math.random() * (heavy ? 3.2 : 2.1);
        smokes.push({
          x: x + (Math.random() - 0.5) * 26,
          y: y + (Math.random() - 0.5) * 20,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (0.6 + Math.random() * 1.1),
          drag: 0.93,
          life: 0,
          maxLife: 480 + Math.random() * 340,
          startSize: heavy ? 42 + Math.random() * 24 : 28 + Math.random() * 18,
          endSize: heavy ? 132 + Math.random() * 56 : 86 + Math.random() * 34,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.03,
          alpha: heavy ? 0.62 : 0.44,
        });
      }

      // Showering incandescent metal sparks with long velocity trails
      const sparkCount = heavy ? 38 : 18;
      for (let i = 0; i < sparkCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (heavy ? 5.5 : 4.0) + Math.random() * (heavy ? 14.5 : 9.5);
        sparks.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (1.8 + Math.random() * 3.0),
          gravity: 0.28 + Math.random() * 0.14,
          drag: 0.968,
          life: 0,
          maxLife: 340 + Math.random() * 390,
          size: heavy ? 2.4 + Math.random() * 2.8 : 1.8 + Math.random() * 2.0,
          heat: 1,
          gold: Math.random() < 0.36,
          trail: [{ x, y }],
        });
      }

      // Spinning angular chrome metal shards
      const shardCount = heavy ? 12 : 6;
      for (let i = 0; i < shardCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = (heavy ? 4.2 : 3.2) + Math.random() * 8.5;
        shards.push({
          x,
          y,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - 2.6,
          gravity: 0.36,
          drag: 0.978,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.32,
          life: 0,
          maxLife: 420 + Math.random() * 360,
          size: heavy ? 14 + Math.random() * 14 : 10 + Math.random() * 10,
        });
      }

      // Orbiting / rising cosmic & stat-boost gold star motes
      const starCount = heavy ? 11 : 5;
      for (let i = 0; i < starCount; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = 1.6 + Math.random() * (heavy ? 5.2 : 3.4);
        stars.push({
          x: x + (Math.random() - 0.5) * 28,
          y: y + (Math.random() - 0.5) * 22,
          vx: Math.cos(a) * spd,
          vy: Math.sin(a) * spd - (1.8 + Math.random() * 2.2),
          life: 0,
          maxLife: 540 + Math.random() * 440,
          size: heavy ? 16 + Math.random() * 18 : 11 + Math.random() * 13,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.14,
          phase: Math.random() * Math.PI * 2,
          gold: Math.random() < 0.62,
        });
      }
    };

    const startTime = performance.now();
    let prevTime = startTime;
    let rafId = 0;
    let cancelled = false;

    const frame = (now: number) => {
      if (cancelled) return;
      const elapsed = now - startTime;
      const dt = Math.min(40, Math.max(4, now - prevTime));
      const dtScale = dt / 16.667;
      prevTime = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      ctx.clearRect(0, 0, width, height);

      // Compute damped camera shake offset
      shakeAmp *= Math.pow(0.86, dtScale);
      if (shakeAmp < 0.15) shakeAmp = 0;
      shakePhase += dt * 0.085;
      const shakeX = shakeAmp > 0 ? Math.sin(shakePhase * 1.9) * shakeAmp : 0;
      const shakeY = shakeAmp > 0 ? Math.cos(shakePhase * 2.3) * shakeAmp * 0.78 : 0;

      // ---------------------------------------------------------------------
      // Backdrop: Cool Steel-Slate Sky Dim (source-over for LIGHT UI contrast)
      // ---------------------------------------------------------------------
      const dimIn = clamp01(elapsed / 160);
      const dimOut = elapsed > durationMs - 420 ? clamp01((durationMs - elapsed) / 420) : 1;
      const dimStrength = dimIn * dimOut;

      if (dimStrength > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const focalX = lerp(origin.x, primaryCenter.x, 0.55);
        const focalY = lerp(origin.y, primaryCenter.y, 0.55);
        const bgGrad = ctx.createRadialGradient(
          focalX,
          focalY,
          Math.min(width, height) * 0.08,
          focalX,
          focalY,
          Math.max(width, height) * 0.78
        );
        bgGrad.addColorStop(0, `rgba(15, 23, 42, ${0.42 * dimStrength})`);
        bgGrad.addColorStop(0.55, `rgba(15, 23, 42, ${0.58 * dimStrength})`);
        bgGrad.addColorStop(1, `rgba(9, 14, 28, ${0.72 * dimStrength})`);
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, width, height);
        ctx.restore();
      }

      // Apply camera shake transform for world VFX layers
      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Angle 1 — Caster / Charge: Chrome-Blue Star Gleam & Crossing Blades
      // (0 - 340ms)
      // ---------------------------------------------------------------------
      if (elapsed <= 380) {
        const chargeP = clamp01(elapsed / 240);
        const chargeFade = elapsed > 240 ? clamp01(1 - (elapsed - 240) / 140) : 1;
        const chargeEase = easeOutCubic(chargeP);

        // Opaque kinetic pressure ring (source-over)
        ctx.save();
        ctx.globalCompositeOperation = 'source-over';
        const ringSz = 42 + chargeEase * 110;
        drawRotatedSprite(
          ctx,
          chromeRingSprite,
          origin.x,
          origin.y,
          ringSz,
          ringSz,
          elapsed * 0.008,
          0.55 * chargeFade
        );
        ctx.restore();

        // Bright chrome glow, crossing specular blades & converging star sparks
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const haloSz = 68 + chargeEase * 96;
        ctx.globalAlpha = 0.88 * chargeFade;
        ctx.drawImage(
          steelGlowSprite,
          origin.x - haloSz * 0.5,
          origin.y - haloSz * 0.5,
          haloSz,
          haloSz
        );

        const crossSz = 78 + chargeEase * 135;
        drawRotatedSprite(
          ctx,
          starCrossSprite,
          origin.x,
          origin.y,
          crossSz,
          crossSz,
          elapsed * 0.0045,
          (0.6 + chargeEase * 0.4) * chargeFade
        );
        // Counter-rotating secondary glint blade
        drawRotatedSprite(
          ctx,
          starCrossSprite,
          origin.x,
          origin.y,
          crossSz * 0.68,
          crossSz * 0.68,
          -elapsed * 0.007 + Math.PI * 0.25,
          0.72 * chargeFade
        );

        // Converging metallic star sparks
        for (const cs of chargeSparks) {
          const dist = Math.max(0, cs.startDist * (1 - chargeP * cs.pullSpeed));
          const ang = cs.angle + chargeP * cs.swirlSpeed;
          const sx = origin.x + Math.cos(ang) * dist;
          const sy = origin.y + Math.sin(ang) * dist;
          const twinkle = 0.65 + 0.35 * Math.sin(elapsed * 0.04 + cs.phase);
          const sz = cs.size * (0.65 + 0.45 * chargeP) * twinkle;
          const spr = cs.gold ? goldStarSprite : starCrossSprite;
          ctx.globalAlpha = 0.92 * chargeFade;
          ctx.drawImage(spr, sx - sz * 0.5, sy - sz * 0.5, sz, sz);
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Update Stateful Particles (before rendering so fresh impacts appear)
      // ---------------------------------------------------------------------
      for (let i = smokes.length - 1; i >= 0; i--) {
        const s = smokes[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          smokes.splice(i, 1);
          continue;
        }
        const damp = Math.pow(s.drag, dtScale);
        s.vx *= damp;
        s.vy *= damp;
        s.x += s.vx * dtScale;
        s.y += s.vy * dtScale;
        s.rot += s.rotSpeed * dtScale;
      }

      for (let i = rings.length - 1; i >= 0; i--) {
        const r = rings[i];
        r.age += dt;
        if (r.age >= r.maxAge) {
          rings.splice(i, 1);
        }
      }

      for (let i = flashes.length - 1; i >= 0; i--) {
        const f = flashes[i];
        f.age += dt;
        if (f.age >= f.maxAge) {
          flashes.splice(i, 1);
        }
      }

      for (let i = shards.length - 1; i >= 0; i--) {
        const sh = shards[i];
        sh.life += dt;
        if (sh.life >= sh.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        const damp = Math.pow(sh.drag, dtScale);
        sh.vx *= damp;
        sh.vy = sh.vy * damp + sh.gravity * dtScale;
        sh.x += sh.vx * dtScale;
        sh.y += sh.vy * dtScale;
        sh.rot += sh.rotSpeed * dtScale;
      }

      for (let i = sparks.length - 1; i >= 0; i--) {
        const sp = sparks[i];
        sp.life += dt;
        if (sp.life >= sp.maxLife) {
          sparks.splice(i, 1);
          continue;
        }
        sp.trail.push({ x: sp.x, y: sp.y });
        if (sp.trail.length > 7) sp.trail.shift();
        const damp = Math.pow(sp.drag, dtScale);
        sp.vx *= damp;
        sp.vy = sp.vy * damp + sp.gravity * dtScale;
        sp.x += sp.vx * dtScale;
        sp.y += sp.vy * dtScale;
        sp.heat = clamp01(1 - sp.life / sp.maxLife);
      }

      for (let i = stars.length - 1; i >= 0; i--) {
        const st = stars[i];
        st.life += dt;
        if (st.life >= st.maxLife) {
          stars.splice(i, 1);
          continue;
        }
        st.vx *= Math.pow(0.955, dtScale);
        st.vy *= Math.pow(0.955, dtScale);
        st.vy -= 0.03 * dtScale; // gentle upward stat-boost float
        st.x += st.vx * dtScale;
        st.y += st.vy * dtScale;
        st.rot += st.rotSpeed * dtScale;
      }

      // ---------------------------------------------------------------------
      // Angle 2 — Update Comets & Paint Opaque Steel-Navy Contrasts First
      // ---------------------------------------------------------------------
      const activeComets: Array<{
        comet: CometMeteor;
        x: number;
        y: number;
        angle: number;
        progress: number;
      }> = [];

      for (const c of comets) {
        if (elapsed < c.launchMs) continue;
        const rawP = (elapsed - c.launchMs) / c.travelMs;

        if (rawP >= 1 && !c.impacted) {
          c.impacted = true;
          triggerImpact(c.endX, c.endY, c.heavy);
        }

        if (rawP <= 1) {
          const eased = easeInCubic(rawP) * 0.45 + rawP * 0.55;
          const x = lerp(c.startX, c.endX, eased);
          const y = lerp(c.startY, c.endY, eased);
          const angle = Math.atan2(c.endY - c.startY, c.endX - c.startX);

          c.trail.push({ x, y });
          if (c.trail.length > 10) c.trail.shift();

          // Shed metal sparks & dust along trajectory
          if (elapsed - c.lastTrailEmitMs > 16) {
            c.lastTrailEmitMs = elapsed;
            const bx = -Math.cos(angle);
            const by = -Math.sin(angle);
            sparks.push({
              x: x + bx * 18 * c.scale + (Math.random() - 0.5) * 14,
              y: y + by * 18 * c.scale + (Math.random() - 0.5) * 14,
              vx: bx * (2.5 + Math.random() * 4.2) + (Math.random() - 0.5) * 2.4,
              vy: by * (2.5 + Math.random() * 4.2) + (Math.random() - 0.5) * 2.4,
              gravity: 0.14,
              drag: 0.96,
              life: 0,
              maxLife: 220 + Math.random() * 190,
              size: 1.6 + Math.random() * 1.8,
              heat: 1,
              gold: Math.random() < 0.42,
              trail: [{ x, y }],
            });
            if (Math.random() < 0.55) {
              smokes.push({
                x: x + bx * 26 * c.scale,
                y: y + by * 26 * c.scale,
                vx: bx * 1.2 + (Math.random() - 0.5) * 1.0,
                vy: by * 1.2 + (Math.random() - 0.5) * 1.0,
                drag: 0.94,
                life: 0,
                maxLife: 260 + Math.random() * 180,
                startSize: 22 * c.scale,
                endSize: 64 * c.scale,
                rot: Math.random() * Math.PI * 2,
                rotSpeed: (Math.random() - 0.5) * 0.04,
                alpha: 0.34,
              });
            }
          }

          activeComets.push({ comet: c, x, y, angle, progress: rawP });
        }
      }

      // ---------------------------------------------------------------------
      // Layer A (source-over): Steel-Slate Impact Smoke Clouds
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'source-over';
      for (const s of smokes) {
        const p = s.life / s.maxLife;
        const size = lerp(s.startSize, s.endSize, easeOutCubic(p));
        const fade = p < 0.2 ? p / 0.2 : 1 - (p - 0.2) / 0.8;
        drawRotatedSprite(ctx, steelSmokeSprite, s.x, s.y, size, size, s.rot, s.alpha * fade);
      }

      // Layer B (source-over): Opaque Steel-Cobalt Comet Ribbons & Armored Heads
      for (const ac of activeComets) {
        const { comet: c, x, y, angle } = ac;
        const sc = c.scale;

        // Dense dark steel-cobalt contrail ribbon
        if (c.trail.length >= 2) {
          ctx.lineCap = 'round';
          for (let i = 1; i < c.trail.length; i++) {
            const p0 = c.trail[i - 1];
            const p1 = c.trail[i];
            const t = i / (c.trail.length - 1);
            ctx.strokeStyle = `rgba(15, 23, 42, ${0.52 * t})`;
            ctx.lineWidth = 28 * sc * t;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();

            ctx.strokeStyle = `rgba(37, 99, 235, ${0.72 * t})`;
            ctx.lineWidth = 17 * sc * t;
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
          }
        }

        // Tapered plasma wake sprite behind nose cone
        const tailW = 240 * sc;
        const tailH = 62 * sc;
        const tailCx = x - Math.cos(angle) * tailW * 0.42;
        const tailCy = y - Math.sin(angle) * tailW * 0.42;
        drawRotatedSprite(ctx, cometTailSprite, tailCx, tailCy, tailW, tailH, angle, 0.94);

        // Opaque armored chrome-steel comet fist / nose cone
        const headW = 112 * sc;
        const headH = 56 * sc;
        drawRotatedSprite(ctx, cometHeadSprite, x, y, headW, headH, angle, 0.98);
      }

      // Layer C (source-over): Spinning Angular Chrome Metal Shards
      for (const sh of shards) {
        const p = sh.life / sh.maxLife;
        const fade = p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3;
        drawRotatedSprite(
          ctx,
          metalShardSprite,
          sh.x,
          sh.y,
          sh.size,
          sh.size,
          sh.rot,
          0.95 * fade
        );
      }

      // Layer D (source-over): Outer Metallic Bevel of Chrome Shockwave Rings
      for (const r of rings) {
        if (r.age < 0) continue;
        const p = clamp01(r.age / r.maxAge);
        const rad = lerp(r.startR, r.endR, easeOutQuint(p));
        const fade = Math.pow(1 - p, 1.35);
        drawRotatedSprite(
          ctx,
          chromeRingSprite,
          r.x,
          r.y,
          rad * 2,
          rad * 2,
          p * 0.5,
          r.alpha * fade
        );
      }
      ctx.restore();

      // ---------------------------------------------------------------------
      // Layer E (lighter): Additive White-Blue Flashes, Comet Stars & Sparks
      // ---------------------------------------------------------------------
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';

      // Active comet blinding white-blue leading glints & orbiting gold stars
      for (const ac of activeComets) {
        const { comet: c, x, y, angle } = ac;
        const sc = c.scale;

        // Leading nose specular flash
        ctx.globalAlpha = 0.92;
        const noseGlow = 96 * sc;
        ctx.drawImage(
          steelGlowSprite,
          x - noseGlow * 0.5,
          y - noseGlow * 0.5,
          noseGlow,
          noseGlow
        );
        drawRotatedSprite(
          ctx,
          starCrossSprite,
          x,
          y,
          76 * sc,
          76 * sc,
          angle + Math.PI * 0.25,
          0.86
        );

        // 2 orbiting golden stars spiraling around the comet trajectory
        for (let sIdx = 0; sIdx < 2; sIdx++) {
          const phase = elapsed * c.orbitSpeed + c.orbitPhase + sIdx * Math.PI;
          const backOff = 24 * sc + sIdx * 36 * sc;
          const perp = Math.sin(phase) * c.orbitRadius * sc;
          const px = -Math.sin(angle);
          const py = Math.cos(angle);
          const sx = x - Math.cos(angle) * backOff + px * perp;
          const sy = y - Math.sin(angle) * backOff + py * perp;
          const starSz = (24 + Math.cos(phase) * 8) * sc;
          drawRotatedSprite(ctx, goldStarGlowSprite, sx, sy, starSz * 1.9, starSz * 1.9, 0, 0.72);
          drawRotatedSprite(ctx, goldStarSprite, sx, sy, starSz, starSz, phase * 1.3, 0.96);
        }
      }

      // Impact flashes: core chrome bloom + razor-sharp crossing specular blades
      for (const f of flashes) {
        const p = clamp01(f.age / f.maxAge);
        const fade = Math.pow(1 - p, 1.8);
        const grow = 0.72 + easeOutCubic(p) * 0.68;
        const coreSz = f.size * grow;

        ctx.globalAlpha = (f.heavy ? 0.96 : 0.78) * fade;
        ctx.drawImage(
          steelGlowSprite,
          f.x - coreSz * 0.5,
          f.y - coreSz * 0.5,
          coreSz,
          coreSz
        );

        drawRotatedSprite(
          ctx,
          starCrossSprite,
          f.x,
          f.y,
          coreSz * 1.35,
          coreSz * 1.35,
          f.rot + p * 0.25,
          fade
        );
        if (f.heavy) {
          drawRotatedSprite(
            ctx,
            starCrossSprite,
            f.x,
            f.y,
            coreSz * 0.9,
            coreSz * 0.9,
            f.rot - p * 0.35 + Math.PI * 0.25,
            fade * 0.85
          );
        }
      }

      // Additive inner highlight pass for shockwave rings
      for (const r of rings) {
        if (r.age < 0) continue;
        const p = clamp01(r.age / r.maxAge);
        const rad = lerp(r.startR, r.endR, easeOutQuint(p));
        const fade = Math.pow(1 - p, 2.0);
        ctx.strokeStyle = `rgba(224, 242, 254, ${0.72 * fade * r.alpha})`;
        ctx.lineWidth = Math.max(1.2, (r.heavy ? 6.5 : 3.8) * (1 - p * 0.72));
        ctx.beginPath();
        ctx.arc(r.x, r.y, rad * 0.88, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Showering incandescent metal sparks with long velocity trails
      ctx.lineCap = 'round';
      for (const sp of sparks) {
        const h = sp.heat;
        if (sp.trail.length >= 2) {
          ctx.beginPath();
          ctx.moveTo(sp.trail[0].x, sp.trail[0].y);
          for (let i = 1; i < sp.trail.length; i++) {
            ctx.lineTo(sp.trail[i].x, sp.trail[i].y);
          }
          ctx.lineTo(sp.x, sp.y);
          if (sp.gold) {
            ctx.strokeStyle = `rgba(251, 191, 36, ${0.88 * h})`;
          } else {
            ctx.strokeStyle = `rgba(125, 211, 252, ${0.84 * h})`;
          }
          ctx.lineWidth = sp.size * (0.65 + 0.55 * h);
          ctx.stroke();
        }

        // White-hot spark head
        ctx.fillStyle = sp.gold
          ? `rgba(254, 249, 195, ${0.98 * h})`
          : `rgba(248, 250, 252, ${0.98 * h})`;
        ctx.beginPath();
        ctx.arc(sp.x, sp.y, sp.size * 0.68, 0, Math.PI * 2);
        ctx.fill();
      }

      // Twinkling gold & chrome cosmic star motes (subtle stat-boost echo)
      for (const st of stars) {
        const p = st.life / st.maxLife;
        const fade = p < 0.16 ? p / 0.16 : 1 - (p - 0.16) / 0.84;
        const twinkle = 0.68 + 0.32 * Math.sin(elapsed * 0.028 + st.phase);
        const sz = st.size * twinkle;
        if (st.gold) {
          drawRotatedSprite(
            ctx,
            goldStarGlowSprite,
            st.x,
            st.y,
            sz * 1.65,
            sz * 1.65,
            0,
            0.56 * fade
          );
          drawRotatedSprite(ctx, goldStarSprite, st.x, st.y, sz, sz, st.rot, 0.96 * fade);
        } else {
          drawRotatedSprite(ctx, starCrossSprite, st.x, st.y, sz * 1.25, sz * 1.25, st.rot, 0.9 * fade);
        }
      }

      ctx.restore(); // end lighter
      ctx.restore(); // end camera shake

      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      ctx.clearRect(0, 0, width, height);
    };
  }, [origin, target, cardRects, durationMs]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      aria-hidden="true"
    />
  );
};
