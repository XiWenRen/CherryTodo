import React, { useEffect, useRef } from 'react';
import type { RectBox } from './PikachuThunderboltCanvas';

interface PsyduckPsychicCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

interface Point {
  x: number;
  y: number;
}

interface ChargeMote {
  angle: number;
  startDist: number;
  speed: number;
  swirl: number;
  size: number;
  tint: 'magenta' | 'cyan';
}

interface CurvedMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  curl: number;
  life: number;
  maxLife: number;
  size: number;
  tint: 'magenta' | 'cyan';
  trail: Point[];
}

interface PrismParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  size: number;
  phase: number;
  rot: number;
  rotSpeed: number;
  kind: 'prism' | 'sparkle';
}

interface PsiWisp {
  x: number;
  y: number;
  vx: number;
  vy: number;
  swayPhase: number;
  life: number;
  maxLife: number;
  size: number;
  alpha: number;
}

// ---------------------------------------------------------------------------
// Offscreen Sprite Pre-renderers (Zero-dependency, zero shadowBlur)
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
  const r = Math.max(1, size / 2);
  const grad = ctx.createRadialGradient(r, r, 0, r, r, r);
  for (const [offset, color] of stops) {
    grad.addColorStop(offset, color);
  }
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

function createPrismShardSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = Math.max(1, cx);

  // Soft outer magenta-violet crystal halo
  const halo = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  halo.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
  halo.addColorStop(0.28, 'rgba(240, 171, 252, 0.55)');
  halo.addColorStop(0.65, 'rgba(217, 70, 239, 0.2)');
  halo.addColorStop(1, 'rgba(126, 34, 206, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, size, size);

  // Sharp faceted crystal diamond shard
  const hLen = size * 0.43;
  const wLen = size * 0.22;

  // Left lit facet (pure white -> pale magenta)
  ctx.beginPath();
  ctx.moveTo(cx, cy - hLen);
  ctx.lineTo(cx - wLen, cy);
  ctx.lineTo(cx, cy + hLen);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.96)';
  ctx.fill();

  // Right facet (vivid magenta-pink)
  ctx.beginPath();
  ctx.moveTo(cx, cy - hLen);
  ctx.lineTo(cx + wLen, cy);
  ctx.lineTo(cx, cy + hLen);
  ctx.closePath();
  ctx.fillStyle = 'rgba(232, 121, 249, 0.92)';
  ctx.fill();

  // Upper highlight bevel
  ctx.beginPath();
  ctx.moveTo(cx, cy - hLen);
  ctx.lineTo(cx + wLen * 0.52, cy - hLen * 0.14);
  ctx.lineTo(cx, cy);
  ctx.lineTo(cx - wLen * 0.52, cy - hLen * 0.14);
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.98)';
  ctx.fill();

  // Crisp cyan-white edge rim
  ctx.strokeStyle = 'rgba(165, 243, 252, 0.85)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(cx, cy - hLen);
  ctx.lineTo(cx + wLen, cy);
  ctx.lineTo(cx, cy + hLen);
  ctx.lineTo(cx - wLen, cy);
  ctx.closePath();
  ctx.stroke();

  return c;
}

function createFourPointSparkleSprite(size: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return c;
  const cx = size / 2;
  const cy = size / 2;
  const r = Math.max(1, cx);

  const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.95)');
  grad.addColorStop(0.32, 'rgba(103, 232, 249, 0.52)');
  grad.addColorStop(0.7, 'rgba(217, 70, 239, 0.18)');
  grad.addColorStop(1, 'rgba(168, 85, 247, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  const outer = size * 0.44;
  const inner = size * 0.08;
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

// ---------------------------------------------------------------------------
// Volumetric 3D-Perspective Elliptical Psychic Ring Renderer
// ---------------------------------------------------------------------------
function drawTiltedPsychicEllipse(
  ctx: CanvasRenderingContext2D,
  center: Point,
  rx: number,
  ry: number,
  rotation: number,
  alpha: number,
  variant: 'magenta' | 'cyan'
) {
  if (rx <= 1 || ry <= 1 || alpha <= 0.01) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(rotation);
  ctx.globalCompositeOperation = 'lighter';

  // Pass 1: Wide ethereal violet-magenta aura
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle =
    variant === 'magenta'
      ? `rgba(168, 85, 247, ${alpha * 0.42})`
      : `rgba(99, 102, 241, ${alpha * 0.38})`;
  ctx.lineWidth = 7.5;
  ctx.stroke();

  // Pass 2: Vivid magenta-pink / psychic-cyan mid band
  ctx.beginPath();
  ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
  ctx.strokeStyle =
    variant === 'magenta'
      ? `rgba(232, 121, 249, ${alpha * 0.78})`
      : `rgba(103, 232, 249, ${alpha * 0.72})`;
  ctx.lineWidth = 3.2;
  ctx.stroke();

  // Pass 3: Crisp white energy rim
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.985, ry * 0.985, 0, 0, Math.PI * 2);
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  // Pass 4: Subtle inner harmonic echo ring for 3D tunnel depth
  ctx.beginPath();
  ctx.ellipse(0, 0, rx * 0.76, ry * 0.76, 0, 0, Math.PI * 2);
  ctx.strokeStyle =
    variant === 'magenta'
      ? `rgba(240, 171, 252, ${alpha * 0.34})`
      : `rgba(165, 243, 252, ${alpha * 0.3})`;
  ctx.lineWidth = 1.0;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Undulating High-Frequency Telekinetic Sine-Wave Ribbon
// ---------------------------------------------------------------------------
function drawTelekineticRibbon(
  ctx: CanvasRenderingContext2D,
  start: Point,
  end: Point,
  elapsed: number,
  freq: number,
  phaseOffset: number,
  amp: number,
  alpha: number,
  colorType: 'magenta' | 'violet' | 'cyan'
) {
  if (alpha <= 0.01) return;
  const dx = end.x - start.x;
  const dy = end.y - start.y;
  const dist = Math.hypot(dx, dy) || 1;
  const nx = -dy / dist;
  const ny = dx / dist;

  const steps = Math.max(24, Math.min(48, Math.floor(dist / 14)));
  const pts: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    // Envelope pins ribbon cleanly at origin and target card anchor
    const env = Math.sin(u * Math.PI);
    const wave =
      Math.sin(u * Math.PI * 2 * freq - elapsed * 0.022 + phaseOffset) *
      amp *
      env;
    pts.push({
      x: start.x + dx * u + nx * wave,
      y: start.y + dy * u + ny * wave,
    });
  }

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
  };

  const outerColor =
    colorType === 'magenta'
      ? `rgba(217, 70, 239, ${alpha * 0.42})`
      : colorType === 'violet'
      ? `rgba(168, 85, 247, ${alpha * 0.42})`
      : `rgba(103, 232, 249, ${alpha * 0.4})`;
  const midColor =
    colorType === 'magenta'
      ? `rgba(240, 171, 252, ${alpha * 0.82})`
      : colorType === 'violet'
      ? `rgba(232, 121, 249, ${alpha * 0.78})`
      : `rgba(165, 243, 252, ${alpha * 0.78})`;

  trace();
  ctx.strokeStyle = outerColor;
  ctx.lineWidth = 6.2;
  ctx.stroke();

  trace();
  ctx.strokeStyle = midColor;
  ctx.lineWidth = 2.6;
  ctx.stroke();

  trace();
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
  ctx.lineWidth = 1.05;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Concentric Psychic Distortion Ring (for Phase 3 Impact)
// ---------------------------------------------------------------------------
function drawPsychicDistortionRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  alpha: number,
  elapsed: number,
  variant: 'magenta' | 'cyan'
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 48;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineJoin = 'round';

  ctx.beginPath();
  for (let i = 0; i <= segments; i++) {
    const a = (i / segments) * Math.PI * 2;
    const warp =
      Math.sin(a * 6 + elapsed * 0.025) * 4.5 +
      Math.cos(a * 3 - elapsed * 0.018) * 2.5;
    const r = Math.max(2, radius + warp);
    const px = center.x + Math.cos(a) * r;
    const py = center.y + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();

  ctx.strokeStyle =
    variant === 'magenta'
      ? `rgba(217, 70, 239, ${alpha * 0.58})`
      : `rgba(103, 232, 249, ${alpha * 0.54})`;
  ctx.lineWidth = 5.2;
  ctx.stroke();

  ctx.strokeStyle =
    variant === 'magenta'
      ? `rgba(240, 171, 252, ${alpha * 0.85})`
      : `rgba(165, 243, 252, ${alpha * 0.82})`;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.92})`;
  ctx.lineWidth = 0.95;
  ctx.stroke();

  ctx.restore();
}

// ---------------------------------------------------------------------------
// Shimmering Telekinetic Lock-On Card Outline + Corner Arcs + Halo Nodes
// ---------------------------------------------------------------------------
function drawTelekineticCardLock(
  ctx: CanvasRenderingContext2D,
  rect: RectBox,
  alpha: number,
  elapsed: number,
  magentaSprite: HTMLCanvasElement,
  cyanSprite: HTMLCanvasElement
) {
  if (alpha <= 0.01) return;
  const pulse = Math.sin(elapsed * 0.026 + rect.x * 0.02) * 2.2;
  const pad = 4 + pulse;
  const x = rect.x - pad;
  const y = rect.y - pad;
  const rw = Math.max(12, rect.width + pad * 2);
  const rh = Math.max(12, rect.height + pad * 2);
  const cornerLen = Math.min(18, rw * 0.22, rh * 0.35);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // Soft outer full-perimeter psychic aura frame
  ctx.strokeStyle = `rgba(217, 70, 239, ${alpha * 0.34})`;
  ctx.lineWidth = 4.2;
  ctx.strokeRect(x, y, rw, rh);

  ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.56})`;
  ctx.lineWidth = 1.6;
  ctx.strokeRect(x, y, rw, rh);

  // Shimmering corner lock-on brackets / arcs
  const corners: Array<{ cx: number; cy: number; sx: number; sy: number }> = [
    { cx: x, cy: y, sx: 1, sy: 1 },
    { cx: x + rw, cy: y, sx: -1, sy: 1 },
    { cx: x + rw, cy: y + rh, sx: -1, sy: -1 },
    { cx: x, cy: y + rh, sx: 1, sy: -1 },
  ];

  // Outer cyan/magenta bracket glow
  ctx.strokeStyle = `rgba(103, 232, 249, ${alpha * 0.84})`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  for (const c of corners) {
    ctx.moveTo(c.cx + c.sx * cornerLen, c.cy);
    ctx.lineTo(c.cx, c.cy);
    ctx.lineTo(c.cx, c.cy + c.sy * cornerLen);
  }
  ctx.stroke();

  // Crisp white core corner lock
  ctx.strokeStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
  ctx.lineWidth = 1.25;
  ctx.stroke();

  // Pulsing corner halo nodes
  const nodeSize = 14 + Math.sin(elapsed * 0.03) * 3;
  ctx.globalAlpha = alpha * 0.85;
  corners.forEach((c, idx) => {
    const sprite = idx % 2 === 0 ? magentaSprite : cyanSprite;
    ctx.drawImage(
      sprite,
      c.cx - nodeSize * 0.5,
      c.cy - nodeSize * 0.5,
      nodeSize,
      nodeSize
    );
  });

  ctx.restore();
}

export const PsyduckPsychicCanvas: React.FC<PsyduckPsychicCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1520,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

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

    // Pre-render 4 core offscreen sprites + 4-point sparkle helper sprite
    const magentaGlowSprite = createRadialGlowSprite(48, [
      [0, 'rgba(255, 255, 255, 0.98)'],
      [0.24, 'rgba(240, 171, 252, 0.86)'],
      [0.55, 'rgba(217, 70, 239, 0.48)'],
      [0.82, 'rgba(126, 34, 206, 0.16)'],
      [1, 'rgba(126, 34, 206, 0)'],
    ]);
    const psychicCyanGlowSprite = createRadialGlowSprite(48, [
      [0, 'rgba(255, 255, 255, 0.96)'],
      [0.24, 'rgba(165, 243, 252, 0.82)'],
      [0.55, 'rgba(34, 211, 238, 0.45)'],
      [0.82, 'rgba(99, 102, 241, 0.16)'],
      [1, 'rgba(99, 102, 241, 0)'],
    ]);
    const prismShardSprite = createPrismShardSprite(32);
    const psiMistSprite = createRadialGlowSprite(48, [
      [0, 'rgba(240, 171, 252, 0.38)'],
      [0.45, 'rgba(192, 132, 252, 0.22)'],
      [0.78, 'rgba(168, 85, 247, 0.08)'],
      [1, 'rgba(126, 34, 206, 0)'],
    ]);
    const sparkleSprite = createFourPointSparkleSprite(32);

    // Geometry: origin -> primaryImpact & targetCenter
    const targetCenter: Point = {
      x: target.x + target.width * 0.5,
      y: target.y + target.height * 0.45,
    };

    const visibleCards = cardRects.slice(0, 6);
    const anchors: Point[] =
      visibleCards.length > 0
        ? visibleCards.map((r) => ({
            x: r.x + r.width * (0.28 + Math.random() * 0.44),
            y: r.y + r.height * (0.28 + Math.random() * 0.44),
          }))
        : [targetCenter];

    const lockTargets: RectBox[] =
      cardRects.length > 0 ? cardRects.slice(0, 8) : [target];

    const primaryImpact = anchors[0];
    const dirX = primaryImpact.x - origin.x;
    const dirY = primaryImpact.y - origin.y;
    const dirLen = Math.hypot(dirX, dirY) || 1;
    const ux = dirX / dirLen;
    const uy = dirY / dirLen;
    const beamAngle = Math.atan2(uy, ux);

    // Pre-seed 24 inward-spiraling telekinetic charge motes (0 - 280ms)
    const chargeMotes: ChargeMote[] = Array.from({ length: 24 }, (_, i) => ({
      angle: (i / 24) * Math.PI * 2 + Math.random() * 0.25,
      startDist: 38 + Math.random() * 54,
      speed: 0.8 + Math.random() * 0.45,
      swirl: (i % 2 === 0 ? 1 : -1) * (0.9 + Math.random() * 0.7),
      size: 10 + Math.random() * 12,
      tint: i % 3 === 0 ? 'cyan' : 'magenta',
    }));

    const motes: CurvedMote[] = [];
    const prisms: PrismParticle[] = [];
    const wisps: PsiWisp[] = [];

    let wave1Spawned = false;
    let wave2Spawned = false;
    let wispsSpawned = false;

    const spawnAftermathWave = (moteCount: number, prismCount: number) => {
      for (let i = 0; i < moteCount; i++) {
        const useCorridor = i % 4 === 0;
        const corridorT = 0.2 + Math.random() * 0.72;
        const anchor = useCorridor
          ? {
              x: origin.x + (primaryImpact.x - origin.x) * corridorT,
              y: origin.y + (primaryImpact.y - origin.y) * corridorT,
            }
          : anchors[i % anchors.length];

        const angle = Math.random() * Math.PI * 2;
        const speed = 1.4 + Math.random() * 3.8;
        motes.push({
          x: anchor.x + (Math.random() - 0.5) * 32,
          y: anchor.y + (Math.random() - 0.5) * 24,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.55,
          curl: (Math.random() - 0.5) * 0.14,
          life: 0,
          maxLife: 480 + Math.random() * 520,
          size: 9 + Math.random() * 11,
          tint: i % 3 === 0 ? 'cyan' : 'magenta',
          trail: [],
        });
      }

      for (let i = 0; i < prismCount; i++) {
        const useCorridor = i % 5 === 0;
        const corridorT = 0.25 + Math.random() * 0.7;
        const anchor = useCorridor
          ? {
              x: origin.x + (primaryImpact.x - origin.x) * corridorT,
              y: origin.y + (primaryImpact.y - origin.y) * corridorT,
            }
          : anchors[i % anchors.length];

        const angle = Math.random() * Math.PI * 2;
        const speed = 0.65 + Math.random() * 2.4;
        prisms.push({
          x: anchor.x + (Math.random() - 0.5) * 58,
          y: anchor.y + (Math.random() - 0.5) * 38,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 0.45,
          life: 0,
          maxLife: 540 + Math.random() * 520,
          size: 11 + Math.random() * 14,
          phase: Math.random() * Math.PI * 2,
          rot: Math.random() * Math.PI * 2,
          rotSpeed: (Math.random() - 0.5) * 0.1,
          kind: i % 2 === 0 ? 'prism' : 'sparkle',
        });
      }
    };

    const spawnPsiWisps = () => {
      for (let i = 0; i < 14; i++) {
        const anchor = anchors[i % anchors.length];
        wisps.push({
          x: anchor.x + (Math.random() - 0.5) * 64,
          y: anchor.y + (Math.random() - 0.5) * 28,
          vx: (Math.random() - 0.5) * 0.45,
          vy: -0.55 - Math.random() * 0.75,
          swayPhase: Math.random() * Math.PI * 2,
          life: 0,
          maxLife: 450 + Math.random() * 240,
          size: 28 + Math.random() * 26,
          alpha: 0.34 + Math.random() * 0.2,
        });
      }
    };

    const startTs = performance.now();
    let prevTs = startTs;
    let rafId = 0;

    const renderFrame = (now: number) => {
      const elapsed = Math.max(0, now - startTs);
      const dt = Math.min(34, Math.max(1, now - prevTs));
      prevTs = now;

      ctx.clearRect(0, 0, w, h);

      // ---------------------------------------------------------------------
      // Phase 1: Telekinetic Head-Pulse Charge (0 - 280ms, soft tail to 340ms)
      // ---------------------------------------------------------------------
      if (elapsed < 340) {
        const chargeP = Math.min(1, elapsed / 280);
        const fadeOut = elapsed > 280 ? Math.max(0, 1 - (elapsed - 280) / 60) : 1;
        // Rhythmic anime head-throb pulse (expands & contracts 2.5 cycles)
        const headPulse = 0.5 + 0.5 * Math.sin(chargeP * Math.PI * 5);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = (0.75 + 0.25 * chargeP) * fadeOut;

        // Surging magenta-violet core glow at origin
        const coreSize = 26 + chargeP * 32 + headPulse * 14;
        ctx.drawImage(
          magentaGlowSprite,
          origin.x - coreSize * 0.5,
          origin.y - coreSize * 0.5,
          coreSize,
          coreSize
        );
        const cyanCoreSize = 16 + chargeP * 18 + headPulse * 8;
        ctx.drawImage(
          psychicCyanGlowSprite,
          origin.x - cyanCoreSize * 0.5,
          origin.y - cyanCoreSize * 0.5,
          cyanCoreSize,
          cyanCoreSize
        );

        // 24 hovering psychic motes spiraling inward toward origin
        for (const m of chargeMotes) {
          const dist = Math.max(0, m.startDist * (1 - chargeP * m.speed));
          const ang = m.angle + chargeP * m.swirl;
          const mx = origin.x + Math.cos(ang) * dist;
          const my = origin.y + Math.sin(ang) * dist;
          const sprite =
            m.tint === 'magenta' ? magentaGlowSprite : psychicCyanGlowSprite;
          const sz = m.size * (0.65 + 0.45 * (1 - chargeP * 0.4));
          ctx.drawImage(sprite, mx - sz * 0.5, my - sz * 0.5, sz, sz);
        }
        ctx.restore();

        // 2 tilted glowing concentric aura halos pulsing around origin
        const haloScaleA = 16 + (1 - headPulse) * 14 + chargeP * 14;
        const haloScaleB = 22 + headPulse * 16 + chargeP * 16;
        drawTiltedPsychicEllipse(
          ctx,
          origin,
          haloScaleA * 0.55,
          haloScaleA,
          beamAngle + Math.sin(elapsed * 0.015) * 0.35,
          (0.45 + 0.5 * chargeP) * fadeOut,
          'magenta'
        );
        drawTiltedPsychicEllipse(
          ctx,
          origin,
          haloScaleB * 0.48,
          haloScaleB,
          beamAngle - 0.55 - Math.cos(elapsed * 0.014) * 0.3,
          (0.38 + 0.48 * chargeP) * fadeOut,
          'cyan'
        );
      }

      // ---------------------------------------------------------------------
      // Phase 2: 3D Perspective Psychic Wave Tunnel & Telekinetic Beams (220 - 980ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 220 && elapsed <= 980) {
        const beamP = elapsed - 220;
        const fadeIn = Math.min(1, beamP / 80);
        const fadeOut = elapsed > 780 ? Math.max(0, 1 - (elapsed - 780) / 200) : 1;
        const beamAlpha = fadeIn * fadeOut;

        // 3 undulating high-frequency telekinetic sine-wave ribbons per card anchor
        for (let aIdx = 0; aIdx < anchors.length; aIdx++) {
          const anchor = anchors[aIdx];
          const anchorMul = aIdx === 0 ? 1 : 0.78;
          drawTelekineticRibbon(
            ctx,
            origin,
            anchor,
            elapsed,
            3.6,
            aIdx * 1.1,
            13,
            beamAlpha * 0.9 * anchorMul,
            'magenta'
          );
          drawTelekineticRibbon(
            ctx,
            origin,
            anchor,
            elapsed,
            4.8,
            aIdx * 1.1 + 2.1,
            9.5,
            beamAlpha * 0.78 * anchorMul,
            'violet'
          );
          drawTelekineticRibbon(
            ctx,
            origin,
            anchor,
            elapsed,
            6.1,
            aIdx * 1.1 + 4.2,
            6.5,
            beamAlpha * 0.72 * anchorMul,
            'cyan'
          );
        }

        // 10 tilted 3D-perspective concentric elliptical psychic wave rings
        // surging cleanly from origin -> primaryImpact / target center
        const ringCount = 10;
        const travelSpeed = 0.0022; // ~454ms full corridor transit
        for (let r = 0; r < ringCount; r++) {
          const stagger = r / ringCount;
          const rawCycle = beamP * travelSpeed - stagger;
          if (rawCycle < 0) continue;
          const t = rawCycle % 1;

          // Cubic ease-out spacing feels like a kinetic psychic wave surge
          const posT = 0.04 + t * 0.96;
          const cx = origin.x + (primaryImpact.x - origin.x) * posT;
          const cy = origin.y + (primaryImpact.y - origin.y) * posT;

          // Perspective cone expansion + foreshortened depth axis (rx = 0.36 * ry)
          const ry = 14 + Math.pow(posT, 0.85) * 68;
          const rx = ry * 0.36;

          const edgeFade =
            Math.min(1, t * 5) * Math.min(1, (1 - t) * 4.5);
          const ringAlpha = beamAlpha * edgeFade * 0.95;

          drawTiltedPsychicEllipse(
            ctx,
            { x: cx, y: cy },
            rx,
            ry,
            beamAngle,
            ringAlpha,
            r % 3 === 0 ? 'cyan' : 'magenta'
          );
        }

        // Origin forehead emitter & anchor reception glow flares
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = beamAlpha * 0.85;
        ctx.drawImage(magentaGlowSprite, origin.x - 20, origin.y - 20, 40, 40);
        for (const anchor of anchors) {
          ctx.drawImage(
            psychicCyanGlowSprite,
            anchor.x - 18,
            anchor.y - 18,
            36,
            36
          );
          ctx.drawImage(magentaGlowSprite, anchor.x - 22, anchor.y - 22, 44, 44);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // Phase 3: Telekinetic Grip & Card Resonance (330 - 840ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 330 && elapsed <= 840) {
        const gripP = (elapsed - 330) / 510;
        const gripAlpha =
          Math.min(1, (elapsed - 330) / 80) *
          (elapsed > 680 ? Math.max(0, 1 - (elapsed - 680) / 160) : 1);

        // Subtle violet stage wash (0.14 peak alpha, guarded radius)
        if (elapsed <= 640) {
          const washP = (elapsed - 330) / 310;
          const washAlpha = Math.sin(washP * Math.PI) * 0.14;
          const washRadius = Math.max(
            1,
            Math.max(120, Math.max(target.width, target.height) * 0.78)
          );
          const washGrad = ctx.createRadialGradient(
            targetCenter.x,
            targetCenter.y,
            0,
            targetCenter.x,
            targetCenter.y,
            washRadius
          );
          washGrad.addColorStop(0, `rgba(217, 70, 239, ${washAlpha})`);
          washGrad.addColorStop(0.5, `rgba(168, 85, 247, ${washAlpha * 0.58})`);
          washGrad.addColorStop(1, 'rgba(126, 34, 206, 0)');
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = washGrad;
          ctx.fillRect(0, 0, w, h);
          ctx.restore();
        }

        // Shimmering telekinetic lock-on outlines around every task card
        for (const rect of lockTargets) {
          drawTelekineticCardLock(
            ctx,
            rect,
            gripAlpha,
            elapsed,
            magentaGlowSprite,
            psychicCyanGlowSprite
          );
        }

        // 8-ray lavender-cyan starburst at primaryImpact (330 - 540ms)
        if (elapsed <= 540) {
          const burstP = (elapsed - 330) / 210;
          const burstAlpha = Math.sin(burstP * Math.PI);
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = burstAlpha * 0.92;

          const flareR = Math.max(12, 92 * (0.45 + burstP * 0.7));
          ctx.drawImage(
            magentaGlowSprite,
            primaryImpact.x - flareR,
            primaryImpact.y - flareR,
            flareR * 2,
            flareR * 2
          );

          ctx.lineCap = 'round';
          for (let ray = 0; ray < 8; ray++) {
            const ang = (ray / 8) * Math.PI * 2 + gripP * 0.45;
            const len = ray % 2 === 0 ? 106 : 64;
            ctx.strokeStyle =
              ray % 2 === 0
                ? `rgba(240, 171, 252, ${burstAlpha * 0.85})`
                : `rgba(103, 232, 249, ${burstAlpha * 0.82})`;
            ctx.lineWidth = ray % 2 === 0 ? 2.4 : 1.7;
            ctx.beginPath();
            ctx.moveTo(primaryImpact.x, primaryImpact.y);
            ctx.lineTo(
              primaryImpact.x + Math.cos(ang) * len,
              primaryImpact.y + Math.sin(ang) * len
            );
            ctx.stroke();

            ctx.strokeStyle = `rgba(255, 255, 255, ${burstAlpha * 0.9})`;
            ctx.lineWidth = 0.85;
            ctx.stroke();
          }
          ctx.restore();
        }

        // 2 staggered expanding concentric psychic distortion rings
        if (elapsed >= 330 && elapsed <= 680) {
          const p1 = (elapsed - 330) / 350;
          drawPsychicDistortionRing(
            ctx,
            primaryImpact,
            18 + p1 * 145,
            (1 - p1) * 0.86,
            elapsed,
            'magenta'
          );
        }
        if (elapsed >= 420 && elapsed <= 790) {
          const p2 = (elapsed - 420) / 370;
          drawPsychicDistortionRing(
            ctx,
            primaryImpact,
            14 + p2 * 150,
            (1 - p2) * 0.76,
            elapsed,
            'cyan'
          );
        }
      }

      // ---------------------------------------------------------------------
      // Phase 4: Crystal Prism Shards & Mind-Dust (380 - 1520ms)
      // ---------------------------------------------------------------------
      if (elapsed >= 380 && !wave1Spawned) {
        wave1Spawned = true;
        spawnAftermathWave(40, 18); // Total after wave 2: 64 motes, 28 prism/sparkles
      }
      if (elapsed >= 560 && !wave2Spawned) {
        wave2Spawned = true;
        spawnAftermathWave(24, 10);
      }
      if (elapsed >= 850 && !wispsSpawned) {
        wispsSpawned = true;
        spawnPsiWisps(); // 14 rising lavender telekinetic aura wisps
      }

      // Update & draw 64 floating curved-trail motes (6-frame trail history)
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (let i = motes.length - 1; i >= 0; i--) {
        const m = motes[i];
        m.life += dt;
        if (m.life >= m.maxLife) {
          motes.splice(i, 1);
          continue;
        }
        m.trail.push({ x: m.x, y: m.y });
        if (m.trail.length > 6) m.trail.shift();

        // Gentle telekinetic swirl curl + float
        const vx = m.vx;
        const vy = m.vy;
        const turn = m.curl * (dt / 16);
        m.vx = vx * Math.cos(turn) - vy * Math.sin(turn);
        m.vy = vx * Math.sin(turn) + vy * Math.cos(turn) - 0.015 * (dt / 16);
        m.vx *= 0.972;
        m.vy *= 0.972;
        m.x += m.vx * (dt / 16);
        m.y += m.vy * (dt / 16);

        const alpha = 1 - m.life / m.maxLife;
        if (m.trail.length >= 2) {
          ctx.strokeStyle =
            m.tint === 'magenta'
              ? `rgba(240, 171, 252, ${alpha * 0.84})`
              : `rgba(103, 232, 249, ${alpha * 0.82})`;
          ctx.lineWidth = 1.5 * alpha;
          ctx.beginPath();
          ctx.moveTo(m.trail[0].x, m.trail[0].y);
          for (let j = 1; j < m.trail.length; j++) {
            ctx.lineTo(m.trail[j].x, m.trail[j].y);
          }
          ctx.lineTo(m.x, m.y);
          ctx.stroke();
        }

        const sprite =
          m.tint === 'magenta' ? magentaGlowSprite : psychicCyanGlowSprite;
        const sz = m.size * (0.52 + 0.48 * alpha);
        ctx.globalAlpha = alpha;
        ctx.drawImage(sprite, m.x - sz * 0.5, m.y - sz * 0.5, sz, sz);
      }

      // Update & draw 28 rotating crystal prism shards & 4-point sparkles
      for (let i = prisms.length - 1; i >= 0; i--) {
        const p = prisms[i];
        p.life += dt;
        if (p.life >= p.maxLife) {
          prisms.splice(i, 1);
          continue;
        }
        p.x += p.vx * (dt / 16);
        p.y += p.vy * (dt / 16);
        p.vx *= 0.975;
        p.vy *= 0.975;
        p.rot += p.rotSpeed * (dt / 16);

        const lifeRatio = p.life / p.maxLife;
        const twinkle = 0.6 + 0.4 * Math.sin(elapsed * 0.02 + p.phase);
        const alpha = Math.sin(lifeRatio * Math.PI) * twinkle;
        const sz = p.size * (0.78 + 0.3 * twinkle);

        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.globalAlpha = Math.max(0, alpha);
        const sprite = p.kind === 'prism' ? prismShardSprite : sparkleSprite;
        ctx.drawImage(sprite, -sz * 0.5, -sz * 0.5, sz, sz);
        ctx.restore();
      }
      ctx.restore();

      // Update & draw 14 rising lavender telekinetic aura wisps (850ms+)
      if (wisps.length > 0) {
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = wisps.length - 1; i >= 0; i--) {
          const wp = wisps[i];
          wp.life += dt;
          if (wp.life >= wp.maxLife) {
            wisps.splice(i, 1);
            continue;
          }
          wp.x +=
            (wp.vx + Math.sin(elapsed * 0.008 + wp.swayPhase) * 0.35) *
            (dt / 16);
          wp.y += wp.vy * (dt / 16);
          const p = wp.life / wp.maxLife;
          const alpha = Math.sin(p * Math.PI) * wp.alpha;
          const sz = wp.size * (0.78 + p * 0.68);
          ctx.globalAlpha = Math.max(0, alpha);
          ctx.drawImage(
            psiMistSprite,
            wp.x - sz * 0.5,
            wp.y - sz * 0.5,
            sz,
            sz
          );
        }
        ctx.restore();
      }

      if (elapsed < durationMs) {
        rafId = requestAnimationFrame(renderFrame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => {
      cancelAnimationFrame(rafId);
    };
  }, [
    origin.x,
    origin.y,
    target.x,
    target.y,
    target.width,
    target.height,
    cardRects,
    durationMs,
  ]);

  return (
    <canvas
      ref={canvasRef}
      className="fixed inset-0 w-screen h-screen z-[160] pointer-events-none"
      style={{ width: '100vw', height: '100vh' }}
      aria-hidden="true"
    />
  );
};
