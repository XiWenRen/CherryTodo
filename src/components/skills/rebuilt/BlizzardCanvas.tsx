import React, { useEffect, useRef } from 'react';
import type { RectBox, SkillCanvasProps } from '../TieredSkillCanvases';

interface Point {
  x: number;
  y: number;
}

interface ChargeCrystal {
  angle: number;
  startDist: number;
  swirlSpeed: number;
  pullSpeed: number;
  size: number;
  rotOffset: number;
  rotSpeed: number;
  variant: 0 | 1 | 2;
}

interface WindRibbon {
  baseX: number;
  baseY: number;
  length: number;
  thickness: number;
  speed: number;
  waveAmp: number;
  waveFreq: number;
  phase: number;
  depth: number; // 0 = deep dark slate, 1 = mid frost blue, 2 = bright cyan/white highlight
  alpha: number;
}

interface MistCloud {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  alpha: number;
  layer: 'back' | 'front';
}

interface BlizzardFlake {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rotation: number;
  rotSpeed: number;
  turbulencePhase: number;
  turbulenceFreq: number;
  turbulenceAmp: number;
  depth: 0 | 1 | 2; // 0 far soft, 1 mid dendritic snowflake, 2 near fast ice sliver
  life: number;
  maxLife: number;
  trail: Point[];
  spriteKind: 'flakeA' | 'flakeB' | 'sliver' | 'glow';
}

interface CardFrostState {
  rect: RectBox;
  cx: number;
  cy: number;
  shatterAt: number;
  shattered: boolean;
  seed: number;
  spires: Array<{
    dx: number;
    dy: number;
    scale: number;
    angle: number;
    delay: number;
  }>;
}

interface IceShardParticle {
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
  drag: number;
  windBiasX: number;
  windBiasY: number;
  trail: Point[];
}

interface DiamondDustParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  twinkleFreq: number;
  rotation: number;
  rotSpeed: number;
  drag: number;
  turbulenceAmp: number;
}

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function easeOutCubic(t: number): number {
  const u = 1 - clamp01(t);
  return 1 - u * u * u;
}

function easeInOutQuad(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2;
}

function easeOutBack(t: number): number {
  const x = clamp01(t);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

// ---------------------------------------------------------------------------
// Offscreen Procedural Sprites (Pure Canvas 2D)
// ---------------------------------------------------------------------------

function createFrostMistSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const stampLobe = (
    cx: number,
    cy: number,
    rad: number,
    inner: string,
    mid: string
  ) => {
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(1, rad));
    g.addColorStop(0, inner);
    g.addColorStop(0.55, mid);
    g.addColorStop(1, 'rgba(15, 42, 72, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
  };

  // Shaded arctic-slate mist base for crisp contrast over light UIs
  stampLobe(
    size * 0.5,
    size * 0.52,
    size * 0.46,
    'rgba(22, 68, 108, 0.56)',
    'rgba(14, 42, 74, 0.28)'
  );
  stampLobe(
    size * 0.34,
    size * 0.46,
    size * 0.32,
    'rgba(56, 132, 184, 0.42)',
    'rgba(20, 62, 102, 0.18)'
  );
  stampLobe(
    size * 0.66,
    size * 0.44,
    size * 0.30,
    'rgba(14, 116, 168, 0.38)',
    'rgba(18, 52, 88, 0.16)'
  );
  // Subtle icy-white crest inside the fog bank
  stampLobe(
    size * 0.47,
    size * 0.40,
    size * 0.24,
    'rgba(214, 240, 255, 0.34)',
    'rgba(125, 211, 252, 0.14)'
  );
  return c;
}

function createIceGlowSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const r = size * 0.5;
  const grad = ctx.createRadialGradient(r, r, 0, r, r, Math.max(1, r));
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
  grad.addColorStop(0.22, 'rgba(224, 242, 254, 0.85)');
  grad.addColorStop(0.52, 'rgba(56, 189, 248, 0.46)');
  grad.addColorStop(0.82, 'rgba(3, 105, 161, 0.18)');
  grad.addColorStop(1, 'rgba(3, 105, 161, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createSnowflakeSprite(size: number, ornate: boolean): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;
  const radius = size * 0.41;

  // Soft arctic backing halo so crisp white arms stay visible on light surfaces
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius * 1.15);
  halo.addColorStop(0, 'rgba(14, 116, 168, 0.36)');
  halo.addColorStop(0.58, 'rgba(14, 116, 168, 0.14)');
  halo.addColorStop(1, 'rgba(14, 116, 168, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  ctx.save();
  ctx.translate(cx, cy);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const drawPass = (strokeColor: string, widthMul: number) => {
    ctx.strokeStyle = strokeColor;
    for (let i = 0; i < 6; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / 3);

      // Main spine
      ctx.lineWidth = Math.max(1.2, size * 0.052 * widthMul);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(0, -radius);
      ctx.stroke();

      // Primary chevron branches
      const b1 = radius * 0.42;
      const b1Len = radius * (ornate ? 0.30 : 0.24);
      ctx.lineWidth = Math.max(1, size * 0.038 * widthMul);
      ctx.beginPath();
      ctx.moveTo(-b1Len, -b1 - b1Len * 0.72);
      ctx.lineTo(0, -b1);
      ctx.lineTo(b1Len, -b1 - b1Len * 0.72);
      ctx.stroke();

      if (ornate) {
        // Outer fine chevron branches
        const b2 = radius * 0.70;
        const b2Len = radius * 0.21;
        ctx.lineWidth = Math.max(0.8, size * 0.030 * widthMul);
        ctx.beginPath();
        ctx.moveTo(-b2Len, -b2 - b2Len * 0.76);
        ctx.lineTo(0, -b2);
        ctx.lineTo(b2Len, -b2 - b2Len * 0.76);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Inner hexagonal facet ring
    const hexR = radius * (ornate ? 0.28 : 0.34);
    ctx.lineWidth = Math.max(1, size * 0.036 * widthMul);
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3 - Math.PI / 6;
      const hx = Math.cos(a) * hexR;
      const hy = Math.sin(a) * hexR;
      if (i === 0) ctx.moveTo(hx, hy);
      else ctx.lineTo(hx, hy);
    }
    ctx.closePath();
    ctx.stroke();
  };

  // Shaded slate-blue outline pass for contrast, then crisp glacial white core
  drawPass('rgba(12, 74, 110, 0.72)', 1.55);
  drawPass('rgba(240, 249, 255, 0.98)', 0.92);

  // Faceted bright center core
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.beginPath();
  ctx.arc(0, 0, size * 0.06, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
  return c;
}

function createIceSliverSprite(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const midY = height * 0.5;
  const shoulderX = width * 0.32;

  // Shaded bottom bevel facet
  ctx.fillStyle = 'rgba(14, 92, 148, 0.86)';
  ctx.beginPath();
  ctx.moveTo(width * 0.03, midY);
  ctx.lineTo(shoulderX, height * 0.84);
  ctx.lineTo(width * 0.97, midY);
  ctx.closePath();
  ctx.fill();

  // Mid cyan facet
  ctx.fillStyle = 'rgba(125, 211, 252, 0.92)';
  ctx.beginPath();
  ctx.moveTo(width * 0.03, midY);
  ctx.lineTo(shoulderX, height * 0.16);
  ctx.lineTo(width * 0.97, midY);
  ctx.closePath();
  ctx.fill();

  // Specular top ridge
  const ridgeGrad = ctx.createLinearGradient(0, height * 0.18, width, midY);
  ridgeGrad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  ridgeGrad.addColorStop(0.55, 'rgba(224, 242, 254, 0.88)');
  ridgeGrad.addColorStop(1, 'rgba(255, 255, 255, 0.96)');
  ctx.strokeStyle = ridgeGrad;
  ctx.lineWidth = Math.max(1.2, height * 0.14);
  ctx.beginPath();
  ctx.moveTo(width * 0.05, midY);
  ctx.lineTo(width * 0.95, midY);
  ctx.stroke();

  // Crisp outer rim
  ctx.strokeStyle = 'rgba(12, 74, 110, 0.58)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(width * 0.03, midY);
  ctx.lineTo(shoulderX, height * 0.16);
  ctx.lineTo(width * 0.97, midY);
  ctx.lineTo(shoulderX, height * 0.84);
  ctx.closePath();
  ctx.stroke();

  return c;
}

function createIceCrystalClusterSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const baseY = size * 0.86;
  const cx = size * 0.5;

  // Ambient arctic frost shadow puddle beneath the cluster
  const baseGrad = ctx.createRadialGradient(cx, baseY, 0, cx, baseY, size * 0.36);
  baseGrad.addColorStop(0, 'rgba(12, 74, 110, 0.52)');
  baseGrad.addColorStop(0.65, 'rgba(14, 116, 168, 0.20)');
  baseGrad.addColorStop(1, 'rgba(12, 74, 110, 0)');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, size, size);

  const drawSpire = (
    offsetX: number,
    height: number,
    halfW: number,
    tilt: number
  ) => {
    ctx.save();
    ctx.translate(cx + offsetX, baseY);
    ctx.rotate(tilt);

    // Left sunlit crystal facet
    const leftGrad = ctx.createLinearGradient(-halfW, -height, 0, 0);
    leftGrad.addColorStop(0, 'rgba(240, 249, 255, 0.95)');
    leftGrad.addColorStop(0.42, 'rgba(125, 211, 252, 0.88)');
    leftGrad.addColorStop(1, 'rgba(14, 116, 168, 0.82)');
    ctx.fillStyle = leftGrad;
    ctx.beginPath();
    ctx.moveTo(0, -height);
    ctx.lineTo(-halfW, -height * 0.26);
    ctx.lineTo(-halfW * 0.72, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Right shaded crystal facet
    const rightGrad = ctx.createLinearGradient(0, -height, halfW, 0);
    rightGrad.addColorStop(0, 'rgba(56, 189, 248, 0.88)');
    rightGrad.addColorStop(0.55, 'rgba(3, 105, 161, 0.86)');
    rightGrad.addColorStop(1, 'rgba(12, 54, 92, 0.90)');
    ctx.fillStyle = rightGrad;
    ctx.beginPath();
    ctx.moveTo(0, -height);
    ctx.lineTo(halfW, -height * 0.30);
    ctx.lineTo(halfW * 0.72, 0);
    ctx.lineTo(0, 0);
    ctx.closePath();
    ctx.fill();

    // Internal specular bevel ridge
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)';
    ctx.lineWidth = Math.max(1.2, size * 0.018);
    ctx.beginPath();
    ctx.moveTo(0, -height + 1.5);
    ctx.lineTo(-halfW * 0.06, -height * 0.14);
    ctx.stroke();

    // Crisp outer silhouette edge
    ctx.strokeStyle = 'rgba(12, 74, 110, 0.72)';
    ctx.lineWidth = Math.max(1, size * 0.013);
    ctx.beginPath();
    ctx.moveTo(0, -height);
    ctx.lineTo(-halfW, -height * 0.26);
    ctx.lineTo(-halfW * 0.72, 0);
    ctx.lineTo(halfW * 0.72, 0);
    ctx.lineTo(halfW, -height * 0.30);
    ctx.closePath();
    ctx.stroke();

    // Diagonal bright sheen notch
    ctx.fillStyle = 'rgba(255, 255, 255, 0.52)';
    ctx.beginPath();
    ctx.moveTo(-halfW * 0.72, -height * 0.38);
    ctx.lineTo(-halfW * 0.05, -height * 0.66);
    ctx.lineTo(-halfW * 0.05, -height * 0.46);
    ctx.lineTo(-halfW * 0.66, -height * 0.20);
    ctx.closePath();
    ctx.fill();

    ctx.restore();
  };

  drawSpire(-size * 0.17, size * 0.48, size * 0.11, -0.42);
  drawSpire(size * 0.18, size * 0.42, size * 0.10, 0.46);
  drawSpire(-size * 0.06, size * 0.62, size * 0.12, -0.14);
  drawSpire(size * 0.08, size * 0.55, size * 0.11, 0.20);
  drawSpire(0, size * 0.74, size * 0.14, 0.02);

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

  // Bright top-left face
  ctx.fillStyle = 'rgba(224, 242, 254, 0.96)';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.40, cy - size * 0.08);
  ctx.lineTo(cx + size * 0.08, cy - size * 0.36);
  ctx.lineTo(cx + size * 0.38, cy - size * 0.02);
  ctx.lineTo(cx - size * 0.04, cy + size * 0.10);
  ctx.closePath();
  ctx.fill();

  // Deep cerulean shadow face
  ctx.fillStyle = 'rgba(2, 132, 199, 0.90)';
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.40, cy - size * 0.08);
  ctx.lineTo(cx - size * 0.04, cy + size * 0.10);
  ctx.lineTo(cx + size * 0.38, cy - size * 0.02);
  ctx.lineTo(cx - size * 0.08, cy + size * 0.36);
  ctx.closePath();
  ctx.fill();

  // Dark outline for visibility on light backgrounds
  ctx.strokeStyle = 'rgba(12, 74, 110, 0.75)';
  ctx.lineWidth = Math.max(1, size * 0.04);
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.40, cy - size * 0.08);
  ctx.lineTo(cx + size * 0.08, cy - size * 0.36);
  ctx.lineTo(cx + size * 0.38, cy - size * 0.02);
  ctx.lineTo(cx - size * 0.08, cy + size * 0.36);
  ctx.closePath();
  ctx.stroke();

  // Specular ridge
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.lineWidth = Math.max(1, size * 0.05);
  ctx.beginPath();
  ctx.moveTo(cx - size * 0.32, cy - size * 0.06);
  ctx.lineTo(cx + size * 0.28, cy - size * 0.02);
  ctx.stroke();

  return c;
}

function createDiamondDustSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;

  const cx = size * 0.5;
  const cy = size * 0.5;

  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.48);
  halo.addColorStop(0, 'rgba(224, 242, 254, 0.85)');
  halo.addColorStop(0.38, 'rgba(56, 189, 248, 0.36)');
  halo.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  const outer = size * 0.44;
  const inner = size * 0.11;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const rad = i % 2 === 0 ? outer : inner;
    const a = (i * Math.PI) / 4;
    const x = cx + Math.cos(a) * rad;
    const y = cy + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.fill();

  return c;
}

function stampRotated(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  w: number,
  h: number,
  rotation: number,
  alpha: number
): void {
  if (alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rotation);
  ctx.drawImage(sprite, -w * 0.5, -h * 0.5, w, h);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

export const BlizzardCanvas: React.FC<SkillCanvasProps> = ({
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
    const width = window.innerWidth;
    const height = window.innerHeight;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Pre-bake all 8 procedural offscreen sprites
    const frostMistSprite = createFrostMistSprite(180);
    const iceGlowSprite = createIceGlowSprite(128);
    const snowflakeOrnateSprite = createSnowflakeSprite(96, true);
    const snowflakeStarSprite = createSnowflakeSprite(72, false);
    const iceSliverSprite = createIceSliverSprite(84, 22);
    const crystalClusterSprite = createIceCrystalClusterSprite(128);
    const iceShardSprite = createIceShardSprite(48);
    const diamondDustSprite = createDiamondDustSprite(48);

    // Derive wind vector from origin -> target, strongly biased into a fierce diagonal gale
    const tcx = target.x + target.width * 0.5;
    const tcy = target.y + target.height * 0.5;
    const rawDx = tcx - origin.x;
    const dirSign = rawDx >= -20 ? 1 : -1;
    const windAngle = dirSign > 0 ? 0.30 : Math.PI - 0.30; // Dramatic howling diagonal slope
    const wx = Math.cos(windAngle);
    const wy = Math.sin(windAngle);
    const px = -wy;
    const py = wx;

    const activeRects: RectBox[] =
      cardRects && cardRects.length > 0 ? cardRects : [target];

    // Angle 1: Inward swirling charge crystals around caster origin
    const chargeCrystals: ChargeCrystal[] = [];
    for (let i = 0; i < 28; i++) {
      chargeCrystals.push({
        angle: (i / 28) * Math.PI * 2 + (Math.random() - 0.5) * 0.35,
        startDist: 75 + Math.random() * 145,
        swirlSpeed: (2.8 + Math.random() * 2.4) * dirSign,
        pullSpeed: 0.72 + Math.random() * 0.38,
        size: 14 + Math.random() * 22,
        rotOffset: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 8,
        variant: (i % 3) as 0 | 1 | 2,
      });
    }

    // Angle 2: Multi-layered fast diagonal wind ribbons
    const windRibbons: WindRibbon[] = [];
    for (let i = 0; i < 16; i++) {
      const depth = i < 6 ? 0 : i < 11 ? 1 : 2;
      windRibbons.push({
        baseX: Math.random() * (width + 400) - 200,
        baseY: Math.random() * (height + 240) - 120,
        length: 280 + Math.random() * 340 + depth * 90,
        thickness: depth === 0 ? 26 + Math.random() * 18 : depth === 1 ? 14 + Math.random() * 10 : 4 + Math.random() * 5,
        speed: 1.55 + Math.random() * 0.95 + depth * 0.45,
        waveAmp: 16 + Math.random() * 28,
        waveFreq: 0.008 + Math.random() * 0.008,
        phase: Math.random() * Math.PI * 2,
        depth,
        alpha: depth === 0 ? 0.36 : depth === 1 ? 0.48 : 0.78,
      });
    }

    // Angle 2: Swirling snow-mist cloud banks
    const mistClouds: MistCloud[] = [];
    for (let i = 0; i < 18; i++) {
      const layer = i < 11 ? 'back' : 'front';
      const speed = (layer === 'back' ? 0.55 : 0.95) + Math.random() * 0.45;
      mistClouds.push({
        x: Math.random() * (width + 400) - 200,
        y: Math.random() * (height + 200) - 100,
        vx: wx * speed,
        vy: wy * speed,
        size: (layer === 'back' ? 240 : 190) + Math.random() * 180,
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 0.0018,
        alpha: layer === 'back' ? 0.34 + Math.random() * 0.16 : 0.24 + Math.random() * 0.14,
        layer,
      });
    }

    // Angle 2: 88 layered spinning faceted snowflakes & ice slivers across viewport
    const flakes: BlizzardFlake[] = [];
    for (let i = 0; i < 88; i++) {
      const depth = (i < 26 ? 0 : i < 64 ? 1 : 2) as 0 | 1 | 2;
      const speed =
        depth === 0
          ? 0.55 + Math.random() * 0.35
          : depth === 1
          ? 0.95 + Math.random() * 0.55
          : 1.55 + Math.random() * 0.85;
      const spriteKind: BlizzardFlake['spriteKind'] =
        depth === 0
          ? 'glow'
          : depth === 1
          ? i % 2 === 0
            ? 'flakeA'
            : 'flakeB'
          : i % 3 === 0
          ? 'flakeA'
          : 'sliver';

      flakes.push({
        x: Math.random() * (width + 260) - 130,
        y: Math.random() * (height + 260) - 130,
        vx: wx * speed,
        vy: wy * speed,
        size:
          depth === 0
            ? 14 + Math.random() * 16
            : depth === 1
            ? 18 + Math.random() * 20
            : spriteKind === 'sliver'
            ? 28 + Math.random() * 28
            : 22 + Math.random() * 18,
        rotation: spriteKind === 'sliver' ? windAngle + (Math.random() - 0.5) * 0.22 : Math.random() * Math.PI * 2,
        rotSpeed: spriteKind === 'sliver' ? (Math.random() - 0.5) * 0.002 : (Math.random() - 0.5) * 0.011,
        turbulencePhase: Math.random() * Math.PI * 2,
        turbulenceFreq: 0.005 + Math.random() * 0.007,
        turbulenceAmp: (depth === 0 ? 0.14 : depth === 1 ? 0.24 : 0.18) + Math.random() * 0.12,
        depth,
        life: 0,
        maxLife: durationMs,
        trail: [],
        spriteKind,
      });
    }

    // Angle 3: Frost buildup & crystal cluster state per target cardRect
    const cardStates: CardFrostState[] = activeRects.map((rect, idx) => {
      const cx = rect.x + rect.width * 0.5;
      const cy = rect.y + rect.height * 0.5;
      const count = Math.min(6, Math.max(3, Math.round(rect.width / 82)));
      const spires: CardFrostState['spires'] = [];
      for (let i = 0; i < count; i++) {
        const frac = count === 1 ? 0.5 : i / (count - 1);
        spires.push({
          dx: (frac - 0.5) * rect.width * 0.82 + (Math.random() - 0.5) * 18,
          dy: rect.height * (0.28 + (Math.random() - 0.5) * 0.28),
          scale: 0.65 + Math.random() * 0.52,
          angle: (Math.random() - 0.5) * 0.34,
          delay: i * 28 + idx * 35,
        });
      }
      return {
        rect,
        cx,
        cy,
        shatterAt: 640 + idx * 45,
        shattered: false,
        seed: idx * 17.3 + 1.1,
        spires,
      };
    });

    const shards: IceShardParticle[] = [];
    const diamondDust: DiamondDustParticle[] = [];

    // Seed gentle ambient diamond dust during peak storm
    const spawnDiamondDust = (x: number, y: number, count: number, burstSpeed: number) => {
      for (let i = 0; i < count; i++) {
        const a = Math.random() * Math.PI * 2;
        const spd = burstSpeed * (0.25 + Math.random() * 0.85);
        diamondDust.push({
          x,
          y,
          vx: Math.cos(a) * spd + wx * 0.28,
          vy: Math.sin(a) * spd + wy * 0.16 - 0.08,
          life: 0,
          maxLife: 480 + Math.random() * 420,
          size: 10 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          twinkleFreq: 0.014 + Math.random() * 0.016,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.008,
          drag: 0.96,
          turbulenceAmp: 0.04 + Math.random() * 0.05,
        });
      }
    };

    const spawnCardShatter = (state: CardFrostState) => {
      const { rect, cx, cy } = state;
      const shardCount = 18;
      for (let i = 0; i < shardCount; i++) {
        const rx = rect.x + Math.random() * rect.width;
        const ry = rect.y + Math.random() * rect.height;
        const outAngle = Math.atan2(ry - cy, rx - cx) + (Math.random() - 0.5) * 0.7;
        const spd = 0.22 + Math.random() * 0.52;
        shards.push({
          x: rx,
          y: ry,
          vx: Math.cos(outAngle) * spd + wx * 0.24,
          vy: Math.sin(outAngle) * spd - 0.22 + wy * 0.10,
          life: 0,
          maxLife: 460 + Math.random() * 320,
          size: 13 + Math.random() * 17,
          rotation: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.022,
          gravity: 0.00125,
          drag: 0.982,
          windBiasX: wx * 0.00042,
          windBiasY: wy * 0.00022,
          trail: [],
        });
      }
      spawnDiamondDust(cx, cy, 20, 0.34);
    };

    let rafId = 0;
    const startTs = performance.now();
    let lastTs = startTs;

    const frame = (now: number) => {
      const elapsed = now - startTs;
      const dt = Math.min(34, Math.max(8, now - lastTs));
      lastTs = now;

      if (elapsed >= durationMs) {
        ctx.clearRect(0, 0, width, height);
        return;
      }

      const norm = elapsed / durationMs;
      const envIn = easeOutCubic(elapsed / 200);
      const envOut = elapsed > durationMs - 340 ? clamp01((durationMs - elapsed) / 340) : 1;
      const globalFade = envIn * envOut;

      // Subtle icy gale shake during peak battering phase (320 - 820ms)
      let shakeX = 0;
      let shakeY = 0;
      if (elapsed > 300 && elapsed < 840) {
        const shakeP = Math.sin(clamp01((elapsed - 300) / 540) * Math.PI);
        const amp = 4.2 * shakeP;
        shakeX = Math.sin(elapsed * 0.095) * amp + Math.cos(elapsed * 0.16) * amp * 0.5;
        shakeY = Math.cos(elapsed * 0.115) * amp * 0.8;
      }

      ctx.clearRect(0, 0, width, height);
      ctx.save();
      ctx.translate(shakeX, shakeY);

      // ---------------------------------------------------------------------
      // Backdrop: Deep Arctic Navy-Teal Sky Dim (source-over for light UI)
      // ---------------------------------------------------------------------
      const dimStrength = 0.52 * globalFade * (0.65 + 0.35 * Math.sin(clamp01((norm - 0.05) / 0.72) * Math.PI));
      const bgGrad = ctx.createRadialGradient(
        origin.x * 0.4 + tcx * 0.6,
        height * 0.38,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.85
      );
      bgGrad.addColorStop(0, `rgba(18, 52, 86, ${(dimStrength * 0.72).toFixed(3)})`);
      bgGrad.addColorStop(0.55, `rgba(11, 34, 60, ${(dimStrength * 0.92).toFixed(3)})`);
      bgGrad.addColorStop(1, `rgba(6, 20, 38, ${(dimStrength * 1.08).toFixed(3)})`);
      ctx.fillStyle = bgGrad;
      ctx.fillRect(-16, -16, width + 32, height + 32);

      // ---------------------------------------------------------------------
      // Angle 2 (Back Layer): Swirling Frost-Blue Mist Banks
      // ---------------------------------------------------------------------
      const stormIntensity =
        clamp01((elapsed - 130) / 220) *
        (elapsed > durationMs - 400 ? clamp01((durationMs - elapsed) / 400) : 1);

      const wrapMargin = 260;
      for (const cloud of mistClouds) {
        if (cloud.layer !== 'back') continue;
        cloud.x += cloud.vx * dt * (0.6 + stormIntensity * 0.9);
        cloud.y += cloud.vy * dt * (0.6 + stormIntensity * 0.9);
        cloud.rotation += cloud.rotSpeed * dt;
        if (dirSign > 0 && cloud.x > width + wrapMargin) cloud.x = -wrapMargin;
        if (dirSign < 0 && cloud.x < -wrapMargin) cloud.x = width + wrapMargin;
        if (cloud.y > height + wrapMargin) cloud.y = -wrapMargin;
        if (cloud.y < -wrapMargin) cloud.y = height + wrapMargin;

        stampRotated(
          ctx,
          frostMistSprite,
          cloud.x,
          cloud.y,
          cloud.size,
          cloud.size * 0.72,
          cloud.rotation,
          cloud.alpha * (0.32 + stormIntensity * 0.78) * globalFade
        );
      }

      // ---------------------------------------------------------------------
      // Angle 1: Caster Charge — Rising Gale Arcs & Inward Snow Vortex (0-420ms)
      // ---------------------------------------------------------------------
      if (elapsed < 440) {
        const chargeP = clamp01(elapsed / 320);
        const chargeFade = elapsed > 290 ? clamp01(1 - (elapsed - 290) / 150) : 1;
        const cAlpha = chargeFade * envIn;

        // Deep arctic vortex shadow base behind origin
        stampRotated(
          ctx,
          frostMistSprite,
          origin.x,
          origin.y,
          170 + chargeP * 110,
          170 + chargeP * 110,
          elapsed * 0.004 * dirSign,
          0.62 * cAlpha
        );

        // Swirling icy gale current arcs around origin
        ctx.save();
        ctx.lineCap = 'round';
        for (let r = 0; r < 5; r++) {
          const rad = 34 + r * 20 + Math.sin(elapsed * 0.014 + r) * 6;
          const startA = elapsed * (0.009 + r * 0.0018) * dirSign + r * 1.25;
          const sweep = 1.4 + (r % 2) * 0.6;
          // Under-stroke deep cyan-slate for contrast
          ctx.strokeStyle = `rgba(12, 74, 110, ${(0.48 * cAlpha).toFixed(3)})`;
          ctx.lineWidth = 7 - r * 0.7;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, rad, startA, startA + sweep);
          ctx.stroke();

          // Upper icy highlight arc
          ctx.strokeStyle = `rgba(186, 230, 253, ${(0.76 * cAlpha).toFixed(3)})`;
          ctx.lineWidth = 3 - r * 0.35;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, rad, startA + 0.06, startA + sweep - 0.12);
          ctx.stroke();
        }
        ctx.restore();

        // Inward pulling snow crystals
        for (const c of chargeCrystals) {
          const dist = Math.max(8, c.startDist * (1 - chargeP * c.pullSpeed));
          const ang = c.angle + chargeP * c.swirlSpeed;
          const cx = origin.x + Math.cos(ang) * dist;
          const cy = origin.y + Math.sin(ang) * dist;
          const sz = c.size * (0.65 + 0.45 * chargeP);
          const sprite =
            c.variant === 0
              ? snowflakeOrnateSprite
              : c.variant === 1
              ? snowflakeStarSprite
              : iceGlowSprite;
          stampRotated(
            ctx,
            sprite,
            cx,
            cy,
            sz,
            sz,
            c.rotOffset + elapsed * 0.004 * c.rotSpeed,
            (0.45 + 0.55 * chargeP) * cAlpha
          );
        }

        // Crisp glacial additive core bloom at origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const coreSz = 64 + chargeP * 92;
        ctx.globalAlpha = 0.76 * cAlpha;
        ctx.drawImage(
          iceGlowSprite,
          origin.x - coreSz * 0.5,
          origin.y - coreSz * 0.5,
          coreSz,
          coreSz
        );
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 2 (Mid Layer): Multi-Layered Howling Diagonal Wind Ribbons
      // ---------------------------------------------------------------------
      if (stormIntensity > 0.01) {
        const spanW = width + 520;
        const spanH = height + 360;

        // First pass: dark slate & frost-blue wind bands (source-over)
        ctx.save();
        ctx.lineCap = 'round';
        for (const rib of windRibbons) {
          const dist = (elapsed * rib.speed + rib.baseX) % spanW;
          const headX = dirSign > 0 ? dist - 260 : width + 260 - dist;
          const headY =
            ((rib.baseY + elapsed * rib.speed * wy * 0.55) % spanH) - 180;

          const startX = headX - wx * rib.length;
          const startY = headY - wy * rib.length;
          const midX = (startX + headX) * 0.5 + px * Math.sin(elapsed * rib.waveFreq + rib.phase) * rib.waveAmp;
          const midY = (startY + headY) * 0.5 + py * Math.sin(elapsed * rib.waveFreq + rib.phase) * rib.waveAmp;

          const grad = ctx.createLinearGradient(startX, startY, headX, headY);
          if (rib.depth === 0) {
            grad.addColorStop(0, 'rgba(12, 74, 110, 0)');
            grad.addColorStop(0.45, `rgba(12, 74, 110, ${(rib.alpha * stormIntensity).toFixed(3)})`);
            grad.addColorStop(0.85, `rgba(14, 116, 168, ${(rib.alpha * 0.7 * stormIntensity).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(14, 116, 168, 0)');
          } else if (rib.depth === 1) {
            grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
            grad.addColorStop(0.4, `rgba(56, 189, 248, ${(rib.alpha * stormIntensity).toFixed(3)})`);
            grad.addColorStop(0.85, `rgba(186, 230, 253, ${(rib.alpha * stormIntensity).toFixed(3)})`);
            grad.addColorStop(1, 'rgba(186, 230, 253, 0)');
          } else {
            continue;
          }
          ctx.strokeStyle = grad;
          ctx.lineWidth = rib.thickness;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(midX, midY, headX, headY);
          ctx.stroke();
        }
        ctx.restore();

        // Second pass: crisp white howling wind streaks ('lighter')
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.lineCap = 'round';
        for (const rib of windRibbons) {
          if (rib.depth !== 2) continue;
          const dist = (elapsed * rib.speed + rib.baseX) % spanW;
          const headX = dirSign > 0 ? dist - 260 : width + 260 - dist;
          const headY =
            ((rib.baseY + elapsed * rib.speed * wy * 0.55) % spanH) - 180;

          const startX = headX - wx * rib.length;
          const startY = headY - wy * rib.length;
          const midX = (startX + headX) * 0.5 + px * Math.sin(elapsed * rib.waveFreq + rib.phase) * rib.waveAmp;
          const midY = (startY + headY) * 0.5 + py * Math.sin(elapsed * rib.waveFreq + rib.phase) * rib.waveAmp;

          const grad = ctx.createLinearGradient(startX, startY, headX, headY);
          grad.addColorStop(0, 'rgba(224, 242, 254, 0)');
          grad.addColorStop(0.5, `rgba(224, 242, 254, ${(rib.alpha * 0.65 * stormIntensity).toFixed(3)})`);
          grad.addColorStop(0.86, `rgba(255, 255, 255, ${(rib.alpha * stormIntensity).toFixed(3)})`);
          grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = rib.thickness;
          ctx.beginPath();
          ctx.moveTo(startX, startY);
          ctx.quadraticCurveTo(midX, midY, headX, headY);
          ctx.stroke();
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Angle 3: Card Frost Buildup, Faceted Crystal Clusters & Shatter
      // ---------------------------------------------------------------------
      if (elapsed >= 290) {
        for (const state of cardStates) {
          const { rect, cx, cy } = state;

          // Trigger shatter burst at peak shiver
          if (!state.shattered && elapsed >= state.shatterAt) {
            state.shattered = true;
            spawnCardShatter(state);
          }

          const freezeIn = easeOutCubic((elapsed - 290) / 210);
          const frostDecay = state.shattered
            ? clamp01(1 - (elapsed - state.shatterAt) / 560)
            : 1;
          const frostAlpha = freezeIn * frostDecay * envOut;

          if (frostAlpha > 0.01) {
            // Shaded frost glaze wash over cardRect
            const pad = 4;
            const fx = rect.x - pad;
            const fy = rect.y - pad;
            const fw = rect.width + pad * 2;
            const fh = rect.height + pad * 2;

            ctx.save();
            const glaze = ctx.createLinearGradient(fx, fy, fx + fw, fy + fh);
            glaze.addColorStop(0, `rgba(186, 230, 253, ${(0.56 * frostAlpha).toFixed(3)})`);
            glaze.addColorStop(0.45, `rgba(56, 189, 248, ${(0.34 * frostAlpha).toFixed(3)})`);
            glaze.addColorStop(1, `rgba(12, 74, 110, ${(0.52 * frostAlpha).toFixed(3)})`);
            ctx.fillStyle = glaze;
            ctx.beginPath();
            ctx.roundRect(fx, fy, fw, fh, 12);
            ctx.fill();

            // Crisp frozen border rim
            ctx.strokeStyle = `rgba(224, 242, 254, ${(0.92 * frostAlpha).toFixed(3)})`;
            ctx.lineWidth = 2.6;
            ctx.stroke();

            // Corner frost crust triangles growing inward
            const cSize = Math.min(rect.width, rect.height) * 0.44 * freezeIn;
            ctx.fillStyle = `rgba(224, 242, 254, ${(0.58 * frostAlpha).toFixed(3)})`;
            ctx.beginPath();
            ctx.moveTo(fx, fy);
            ctx.lineTo(fx + cSize * 1.15, fy);
            ctx.lineTo(fx, fy + cSize * 0.9);
            ctx.closePath();
            ctx.moveTo(fx + fw, fy);
            ctx.lineTo(fx + fw - cSize * 1.0, fy);
            ctx.lineTo(fx + fw, fy + cSize * 1.05);
            ctx.closePath();
            ctx.moveTo(fx, fy + fh);
            ctx.lineTo(fx + cSize * 0.95, fy + fh);
            ctx.lineTo(fx, fy + fh - cSize * 0.85);
            ctx.closePath();
            ctx.moveTo(fx + fw, fy + fh);
            ctx.lineTo(fx + fw - cSize * 1.1, fy + fh);
            ctx.lineTo(fx + fw, fy + fh - cSize * 0.95);
            ctx.closePath();
            ctx.fill();
            ctx.restore();
          }

          // Translucent faceted ice crystal clusters erupting & shivering before shatter
          if (!state.shattered) {
            const shiver =
              elapsed > state.shatterAt - 180
                ? Math.sin(elapsed * 0.22 + state.seed) * 3.4
                : 0;
            for (const sp of state.spires) {
              const growT = clamp01((elapsed - (320 + sp.delay)) / 185);
              if (growT <= 0) continue;
              const sc = sp.scale * easeOutBack(growT);
              const size = 96 * sc;
              stampRotated(
                ctx,
                crystalClusterSprite,
                cx + sp.dx + shiver,
                cy + sp.dy - size * 0.24,
                size,
                size,
                sp.angle,
                clamp01(growT * 1.3) * 0.96
              );
            }
          } else {
            // Brief blinding cold shatter flash right after break
            const flashAge = elapsed - state.shatterAt;
            if (flashAge < 220) {
              const fP = 1 - flashAge / 220;
              ctx.save();
              ctx.globalCompositeOperation = 'lighter';
              const fSz = Math.max(rect.width, rect.height) * (0.95 + (1 - fP) * 0.65);
              ctx.globalAlpha = fP * 0.78;
              ctx.drawImage(iceGlowSprite, cx - fSz * 0.5, cy - fSz * 0.5, fSz, fSz);
              ctx.restore();
            }
          }
        }
      }

      // ---------------------------------------------------------------------
      // Angle 2 (Foreground): 88 Stateful Faceted Snowflakes & Ice Slivers
      // ---------------------------------------------------------------------
      for (const f of flakes) {
        const turb = Math.sin(elapsed * f.turbulenceFreq + f.turbulencePhase) * f.turbulenceAmp;
        const speedMul = 0.55 + stormIntensity * 0.95;
        f.x += (f.vx + px * turb * 0.45) * dt * speedMul;
        f.y += (f.vy + py * turb * 0.45) * dt * speedMul;
        f.rotation += f.rotSpeed * dt;

        let wrapped = false;
        const pad = 120;
        if (dirSign > 0 && f.x > width + pad) {
          f.x = -pad;
          wrapped = true;
        } else if (dirSign < 0 && f.x < -pad) {
          f.x = width + pad;
          wrapped = true;
        }
        if (f.y > height + pad) {
          f.y = -pad;
          wrapped = true;
        } else if (f.y < -pad) {
          f.y = height + pad;
          wrapped = true;
        }

        if (wrapped) {
          f.trail.length = 0;
        } else if (f.depth === 2) {
          f.trail.push({ x: f.x, y: f.y });
          if (f.trail.length > 5) f.trail.shift();
        }

        const flakeAlpha =
          (f.depth === 0 ? 0.46 : f.depth === 1 ? 0.86 : 0.94) *
          (0.25 + 0.75 * stormIntensity) *
          globalFade;

        // Motion trail for near fast slivers
        if (f.depth === 2 && f.trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(224, 242, 254, ${(flakeAlpha * 0.45).toFixed(3)})`;
          ctx.lineWidth = 2.1;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(f.trail[0].x, f.trail[0].y);
          for (let ti = 1; ti < f.trail.length; ti++) {
            ctx.lineTo(f.trail[ti].x, f.trail[ti].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        if (f.spriteKind === 'glow') {
          stampRotated(ctx, iceGlowSprite, f.x, f.y, f.size, f.size, 0, flakeAlpha);
        } else if (f.spriteKind === 'flakeA') {
          stampRotated(
            ctx,
            snowflakeOrnateSprite,
            f.x,
            f.y,
            f.size,
            f.size,
            f.rotation,
            flakeAlpha
          );
        } else if (f.spriteKind === 'flakeB') {
          stampRotated(
            ctx,
            snowflakeStarSprite,
            f.x,
            f.y,
            f.size,
            f.size,
            f.rotation,
            flakeAlpha
          );
        } else {
          stampRotated(
            ctx,
            iceSliverSprite,
            f.x,
            f.y,
            f.size * 1.65,
            f.size * 0.44,
            f.rotation,
            flakeAlpha
          );
        }
      }

      // ---------------------------------------------------------------------
      // Angle 3: Stateful Shattered Ice Shards (Gravity + Drag + Wind + Trail)
      // ---------------------------------------------------------------------
      for (let i = shards.length - 1; i >= 0; i--) {
        const s = shards[i];
        s.life += dt;
        if (s.life >= s.maxLife) {
          shards.splice(i, 1);
          continue;
        }
        const damp = Math.pow(s.drag, dt / 16);
        s.vx = s.vx * damp + s.windBiasX * dt;
        s.vy = s.vy * damp + (s.gravity + s.windBiasY) * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.rotation += s.rotSpeed * dt;
        s.trail.push({ x: s.x, y: s.y });
        if (s.trail.length > 5) s.trail.shift();

        const lifeP = s.life / s.maxLife;
        const alpha = (1 - easeInOutQuad(lifeP)) * envOut;

        if (s.trail.length >= 2) {
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(186, 230, 253, ${(alpha * 0.45).toFixed(3)})`;
          ctx.lineWidth = Math.max(1.2, s.size * 0.14);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(s.trail[0].x, s.trail[0].y);
          for (let ti = 1; ti < s.trail.length; ti++) {
            ctx.lineTo(s.trail[ti].x, s.trail[ti].y);
          }
          ctx.stroke();
          ctx.restore();
        }

        stampRotated(ctx, iceShardSprite, s.x, s.y, s.size, s.size, s.rotation, alpha);
      }

      // ---------------------------------------------------------------------
      // Front Swirling Mist Veil + Sparkling Diamond Dust
      // ---------------------------------------------------------------------
      for (const cloud of mistClouds) {
        if (cloud.layer !== 'front') continue;
        cloud.x += cloud.vx * dt * (0.75 + stormIntensity * 1.1);
        cloud.y += cloud.vy * dt * (0.75 + stormIntensity * 1.1);
        cloud.rotation += cloud.rotSpeed * dt;
        if (dirSign > 0 && cloud.x > width + wrapMargin) cloud.x = -wrapMargin;
        if (dirSign < 0 && cloud.x < -wrapMargin) cloud.x = width + wrapMargin;
        if (cloud.y > height + wrapMargin) cloud.y = -wrapMargin;
        if (cloud.y < -wrapMargin) cloud.y = height + wrapMargin;

        stampRotated(
          ctx,
          frostMistSprite,
          cloud.x,
          cloud.y,
          cloud.size,
          cloud.size * 0.65,
          cloud.rotation,
          cloud.alpha * stormIntensity * globalFade * 0.82
        );
      }

      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (let i = diamondDust.length - 1; i >= 0; i--) {
        const d = diamondDust[i];
        d.life += dt;
        if (d.life >= d.maxLife) {
          diamondDust.splice(i, 1);
          continue;
        }
        const damp = Math.pow(d.drag, dt / 16);
        d.vx = d.vx * damp;
        d.vy = d.vy * damp - 0.00018 * dt;
        d.x += (d.vx + Math.sin(elapsed * 0.01 + d.phase) * d.turbulenceAmp) * dt;
        d.y += d.vy * dt;
        d.rotation += d.rotSpeed * dt;

        const lifeP = d.life / d.maxLife;
        const twinkle = 0.45 + 0.55 * Math.sin(elapsed * d.twinkleFreq + d.phase);
        const alpha = (1 - lifeP) * twinkle * envOut;
        const sz = d.size * (0.7 + 0.4 * twinkle);
        stampRotated(ctx, diamondDustSprite, d.x, d.y, sz, sz, d.rotation, alpha);
      }
      ctx.restore();

      ctx.restore();
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => {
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
