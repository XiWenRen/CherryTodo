import React from 'react';
import {
  CanvasElement,
  Point,
  SkillCanvasProps,
  applyCameraShake,
  clamp01,
  drawBackdropDim,
  drawImpactFlash,
  drawPolyline,
  drawTaperedBeam,
  easeInOutCubic,
  easeInQuad,
  easeOutCubic,
  easeOutExpo,
  easeOutQuad,
  evalQuadBezier,
  getCardAnchors,
  getTargetCenter,
  getVfxSpriteAtlas,
  lerp,
  lerpPoint,
  useSkillCanvasLoop,
} from './skillVfxPrimitives';

// ---------------------------------------------------------------------------
// 1. AirSlashCanvas (flying_high, 空气斩)
// ---------------------------------------------------------------------------

interface AirBladeSpec {
  startTime: number;
  travelDur: number;
  hitTime: number;
  angle: number;
  crossAngle: number;
  anchor: Point;
  startPos: Point;
  endPos: Point;
  scale: number;
  curvature: number;
}

interface FeatherParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  swayPhase: number;
  swayFreq: number;
  swayAmp: number;
  spawnTime: number;
  life: number;
  active: boolean;
}

interface AirHitStreak {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  spawnTime: number;
  life: number;
}

function drawCrescentWindBlade(
  ctx: CanvasRenderingContext2D,
  pos: Point,
  angle: number,
  scale: number,
  alpha: number,
  curvature: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(pos.x, pos.y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Trailing sonic-boom vapor ribbons & curved air-distortion wake
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 3; i++) {
    const offset = (i - 1) * 18;
    const ribbonAlpha = alpha * (0.34 - Math.abs(i - 1) * 0.08);
    ctx.strokeStyle = `rgba(125, 211, 252, ${ribbonAlpha})`;
    ctx.lineWidth = 2.6 - Math.abs(i - 1) * 0.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12, offset);
    ctx.quadraticCurveTo(-56, offset + curvature * 14, -108 - i * 10, offset - curvature * 10);
    ctx.stroke();
  }

  // Outer translucent sky-blue wake
  ctx.fillStyle = `rgba(14, 165, 233, ${alpha * 0.36})`;
  ctx.beginPath();
  ctx.moveTo(42, 0);
  ctx.quadraticCurveTo(10, -56, -46, -68);
  ctx.quadraticCurveTo(-18, -22, -24, 0);
  ctx.quadraticCurveTo(-18, 22, -46, 68);
  ctx.quadraticCurveTo(10, 56, 42, 0);
  ctx.closePath();
  ctx.fill();

  // Mid sky-cyan aerodynamic body
  ctx.fillStyle = `rgba(125, 211, 252, ${alpha * 0.68})`;
  ctx.beginPath();
  ctx.moveTo(46, 0);
  ctx.quadraticCurveTo(16, -46, -32, -58);
  ctx.quadraticCurveTo(-2, -16, -6, 0);
  ctx.quadraticCurveTo(-2, 16, -32, 58);
  ctx.quadraticCurveTo(16, 46, 46, 0);
  ctx.closePath();
  ctx.fill();

  // Gleaming white-ice leading edge
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.96})`;
  ctx.beginPath();
  ctx.moveTo(48, 0);
  ctx.quadraticCurveTo(22, -40, -22, -52);
  ctx.quadraticCurveTo(8, -14, 6, 0);
  ctx.quadraticCurveTo(8, 14, -22, 52);
  ctx.quadraticCurveTo(22, 40, 48, 0);
  ctx.closePath();
  ctx.fill();

  // Razor-sharp leading edge highlight stroke
  ctx.strokeStyle = `rgba(224, 242, 254, ${alpha * 0.95})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-24, -53);
  ctx.quadraticCurveTo(22, -38, 48, 0);
  ctx.quadraticCurveTo(22, 38, -24, 53);
  ctx.stroke();

  ctx.restore();
}

function drawAnimeSlashScar(
  ctx: CanvasRenderingContext2D,
  center: Point,
  angle: number,
  length: number,
  width: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  const half = length * 0.5;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  const a: Point = { x: center.x - cos * half, y: center.y - sin * half };
  const b: Point = { x: center.x + cos * half, y: center.y + sin * half };

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Outer cyan cut flare
  drawTaperedBeam(ctx, a, center, 1, width * 1.9, `rgba(56, 189, 248, ${alpha * 0.55})`);
  drawTaperedBeam(ctx, center, b, width * 1.9, 1, `rgba(56, 189, 248, ${alpha * 0.55})`);

  // Crisp white needle core
  drawTaperedBeam(ctx, a, center, 0.5, width * 0.72, `rgba(255, 255, 255, ${alpha * 0.96})`);
  drawTaperedBeam(ctx, center, b, width * 0.72, 0.5, `rgba(255, 255, 255, ${alpha * 0.96})`);

  ctx.restore();
}

export const AirSlashCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1420,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const anchors = getCardAnchors(cardRects, target, 6);
    const targetCenter = getTargetCenter(target);
    const diagAngles = [-0.66, 0.58, -0.88, 0.45, -0.48, 0.82];

    const blades: AirBladeSpec[] = Array.from({ length: 6 }, (_, idx) => {
      const anchor = anchors[idx % anchors.length];
      const angle = diagAngles[idx % diagAngles.length];
      const dirX = Math.cos(angle);
      const dirY = Math.sin(angle);
      const startTime = 0.12 + idx * 0.072;
      const travelDur = 0.24;
      const hitTime = startTime + travelDur * 0.58;
      // Slice through anchor along the diagonal angle, originating near origin/upwind
      const startPos: Point = {
        x: lerp(origin.x, anchor.x - dirX * 210, 0.55),
        y: lerp(origin.y, anchor.y - dirY * 210, 0.55),
      };
      const endPos: Point = {
        x: anchor.x + dirX * 195,
        y: anchor.y + dirY * 195,
      };
      return {
        startTime,
        travelDur,
        hitTime,
        angle: Math.atan2(endPos.y - startPos.y, endPos.x - startPos.x),
        crossAngle: angle + (idx % 2 === 0 ? 1.32 : -1.32),
        anchor,
        startPos,
        endPos,
        scale: 0.88 + (idx % 3) * 0.14,
        curvature: idx % 2 === 0 ? 1 : -1,
      };
    });

    // 24 physics feathers: 6 released at origin wing-beat, 18+ fluttering from hits
    const feathers: FeatherParticle[] = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + 0.3;
      const spd = 120 + (i % 3) * 45;
      feathers.push({
        x: origin.x + Math.cos(a) * 14,
        y: origin.y + Math.sin(a) * 14,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 40,
        size: 20 + (i % 3) * 5,
        rot: a,
        vRot: (i % 2 === 0 ? 1 : -1) * 4.2,
        swayPhase: i * 1.1,
        swayFreq: 5.5 + (i % 3),
        swayAmp: 34,
        spawnTime: 0.03 + i * 0.02,
        life: 0.86,
        active: false,
      });
    }
    for (let i = 0; i < 20; i++) {
      const b = blades[i % blades.length];
      const spreadAngle = b.angle + ((i * 47) % 100 - 50) * 0.028;
      const spd = 75 + ((i * 29) % 140);
      feathers.push({
        x: b.anchor.x + ((i % 5) - 2) * 14,
        y: b.anchor.y + ((i % 3) - 1) * 12,
        vx: Math.cos(spreadAngle) * spd + ((i % 2 === 0 ? 1 : -1) * 35),
        vy: Math.sin(spreadAngle) * spd - 55 - (i % 4) * 18,
        size: 18 + (i % 4) * 5,
        rot: spreadAngle,
        vRot: (i % 2 === 0 ? 1 : -1) * (2.6 + (i % 3) * 0.9),
        swayPhase: i * 0.85,
        swayFreq: 4.5 + (i % 4) * 0.7,
        swayAmp: 42 + (i % 3) * 14,
        spawnTime: b.hitTime,
        life: 0.68,
        active: false,
      });
    }

    const streaks: AirHitStreak[] = [];
    for (let i = 0; i < blades.length; i++) {
      const b = blades[i];
      for (let j = 0; j < 5; j++) {
        const sa = b.angle + (j - 2) * 0.36;
        const spd = 340 + j * 65;
        streaks.push({
          x: b.anchor.x,
          y: b.anchor.y,
          vx: Math.cos(sa) * spd,
          vy: Math.sin(sa) * spd,
          len: 28 + j * 10,
          spawnTime: b.hitTime,
          life: 0.22,
        });
      }
    }

    return (ctx, progress, _elapsed, dt, w, h, atlas) => {
      const dtSec = dt / 1000;

      // Compute brief camera shake on blade hits
      let shakeIntensity = 0;
      for (const b of blades) {
        if (progress >= b.hitTime && progress <= b.hitTime + 0.1) {
          const t = (progress - b.hitTime) / 0.1;
          shakeIntensity = Math.max(shakeIntensity, (1 - t) * 5.2);
        }
      }

      ctx.save();
      applyCameraShake(ctx, shakeIntensity);

      // Stage 1 (0 - 18%): Wing-beat pressure rings & swirling sky-cyan slipstreams at origin
      if (progress <= 0.28) {
        const p1 = clamp01(progress / 0.24);
        const fade1 = progress < 0.18 ? 1 : 1 - clamp01((progress - 0.18) / 0.1);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = fade1 * 0.78;
        const glowSz = 110 + easeOutCubic(p1) * 70;
        ctx.drawImage(atlas.skyGlow, origin.x - glowSz * 0.5, origin.y - glowSz * 0.5, glowSz, glowSz);

        // Two elliptical aerodynamic pressure rings
        for (let rIdx = 0; rIdx < 2; rIdx++) {
          const rp = clamp01((p1 - rIdx * 0.18) / 0.82);
          if (rp <= 0) continue;
          const rx = 24 + easeOutExpo(rp) * (95 + rIdx * 36);
          const ry = rx * 0.48;
          ctx.save();
          ctx.translate(origin.x, origin.y);
          ctx.rotate(-0.35 + rIdx * 0.25);
          ctx.strokeStyle = `rgba(186, 230, 253, ${(1 - rp) * 0.72 * fade1})`;
          ctx.lineWidth = 3.2 - rp * 2;
          ctx.beginPath();
          ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Swirling sky-cyan slipstreams around origin
        for (let s = 0; s < 4; s++) {
          const baseAng = p1 * 5.2 + (s * Math.PI) / 2;
          const rad = 26 + easeOutCubic(p1) * 58;
          ctx.strokeStyle = `rgba(56, 189, 248, ${(1 - p1 * 0.65) * 0.7 * fade1})`;
          ctx.lineWidth = 2.4;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, rad, baseAng, baseAng + 1.35);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Stage 2 (12 - 68%): 6 staggered crescent vacuum wind blades
      for (const b of blades) {
        if (progress < b.startTime || progress > b.startTime + b.travelDur + 0.05) continue;
        const bt = clamp01((progress - b.startTime) / b.travelDur);
        const eased = easeOutCubic(bt);
        const pos = lerpPoint(b.startPos, b.endPos, eased);
        const bladeAlpha =
          bt < 0.16 ? bt / 0.16 : bt > 0.75 ? 1 - (bt - 0.75) / 0.25 : 1;

        // Curved air-distortion wake from origin/start toward current blade position
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const wakeStart = lerpPoint(b.startPos, pos, Math.max(0, eased - 0.45));
        const midCtrl: Point = {
          x: (wakeStart.x + pos.x) * 0.5 - Math.sin(b.angle) * 28 * b.curvature,
          y: (wakeStart.y + pos.y) * 0.5 + Math.cos(b.angle) * 28 * b.curvature,
        };
        const wakePts: Point[] = [];
        for (let k = 0; k <= 10; k++) {
          wakePts.push(evalQuadBezier(wakeStart, midCtrl, pos, k / 10));
        }
        ctx.strokeStyle = `rgba(56, 189, 248, ${bladeAlpha * 0.34})`;
        ctx.lineWidth = 10 * b.scale;
        ctx.lineCap = 'round';
        drawPolyline(ctx, wakePts);
        ctx.strokeStyle = `rgba(224, 242, 254, ${bladeAlpha * 0.55})`;
        ctx.lineWidth = 2.5;
        drawPolyline(ctx, wakePts);
        ctx.restore();

        drawCrescentWindBlade(ctx, pos, b.angle, b.scale, bladeAlpha, b.curvature);
      }

      // Stage 3 (36 - 100%): Hit flashes, X-cross slash scars, sonic-boom rings & wind streaks
      let totalFlash = 0;
      for (const b of blades) {
        if (progress < b.hitTime) continue;
        const age = progress - b.hitTime;

        // Crisp hit flash
        if (age < 0.09) {
          totalFlash = Math.max(totalFlash, (1 - age / 0.09) * 0.18);
        }

        // Expanding sonic-boom rings + star impact
        if (age < 0.34) {
          const rt = age / 0.34;
          const rAlpha = (1 - easeOutQuad(rt)) * 0.85;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          const glowSize = 90 + easeOutExpo(rt) * 70;
          ctx.globalAlpha = rAlpha * 0.72;
          ctx.drawImage(
            atlas.skyGlow,
            b.anchor.x - glowSize * 0.5,
            b.anchor.y - glowSize * 0.5,
            glowSize,
            glowSize
          );

          if (rt < 0.55) {
            const starSz = 62 * (1 - rt * 0.6);
            ctx.globalAlpha = (1 - rt / 0.55) * 0.95;
            ctx.drawImage(
              atlas.whiteStar,
              b.anchor.x - starSz * 0.5,
              b.anchor.y - starSz * 0.5,
              starSz,
              starSz
            );
          }

          // Sonic-boom ring
          const ringR = 16 + easeOutExpo(rt) * 74 * b.scale;
          ctx.globalAlpha = 1;
          ctx.strokeStyle = `rgba(186, 230, 253, ${rAlpha})`;
          ctx.lineWidth = 3.2 - rt * 2.2;
          ctx.beginPath();
          ctx.arc(b.anchor.x, b.anchor.y, ringR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.restore();
        }

        // Needle-sharp X-cross / diagonal anime slash scars
        if (age < 0.38) {
          const st = age / 0.38;
          const scarAlpha = st < 0.14 ? st / 0.14 : 1 - easeInQuad((st - 0.14) / 0.86);
          const scarLen = (115 + easeOutCubic(Math.min(1, st * 2.2)) * 55) * b.scale;
          drawAnimeSlashScar(ctx, b.anchor, b.angle, scarLen, 9.5, scarAlpha);
          if (age > 0.025) {
            drawAnimeSlashScar(ctx, b.anchor, b.crossAngle, scarLen * 0.78, 7.2, scarAlpha * 0.86);
          }
        }
      }

      if (totalFlash > 0.005) {
        drawImpactFlash(ctx, w, h, totalFlash, 'rgba(224, 242, 254, 1)');
      }

      // Wind streaks from hits
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      for (const s of streaks) {
        if (progress < s.spawnTime || progress > s.spawnTime + s.life) continue;
        const st = (progress - s.spawnTime) / s.life;
        const px = s.x + s.vx * (st * s.life * (durationMs / 1000));
        const py = s.y + s.vy * (st * s.life * (durationMs / 1000));
        const spd = Math.hypot(s.vx, s.vy) || 1;
        const nx = s.vx / spd;
        const ny = s.vy / spd;
        ctx.strokeStyle = `rgba(224, 242, 254, ${(1 - st) * 0.78})`;
        ctx.lineWidth = 2.1 * (1 - st * 0.5);
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(px - nx * s.len * (1 - st * 0.4), py - ny * s.len * (1 - st * 0.4));
        ctx.stroke();
      }
      ctx.restore();

      // Physics feathers fluttering downward with air drag and sinusoidal sway
      for (const f of feathers) {
        if (progress < f.spawnTime || progress > f.spawnTime + f.life) continue;
        if (!f.active) {
          f.active = true;
        }
        const ft = (progress - f.spawnTime) / f.life;
        // Air drag & gentle gravity
        const drag = Math.pow(0.14, dtSec);
        f.vx *= drag;
        f.vy = f.vy * drag + 88 * dtSec;
        const swayVx = Math.cos(ft * f.swayFreq * Math.PI * 2 + f.swayPhase) * f.swayAmp;
        f.x += (f.vx + swayVx) * dtSec;
        f.y += f.vy * dtSec;
        f.rot += f.vRot * dtSec * (0.4 + (1 - ft) * 0.6);

        const fAlpha = ft < 0.1 ? ft / 0.1 : ft > 0.72 ? 1 - (ft - 0.72) / 0.28 : 1;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.rot + Math.sin(ft * f.swayFreq * Math.PI * 2 + f.swayPhase) * 0.35);
        ctx.globalAlpha = clamp01(fAlpha) * 0.94;
        ctx.drawImage(atlas.feather, -f.size * 0.5, -f.size * 0.5, f.size, f.size);
        ctx.restore();
      }

      // Subtle center focus anchor accent at targetCenter during peak
      if (progress > 0.36 && progress < 0.78) {
        const pt = (progress - 0.36) / 0.42;
        const a = Math.sin(pt * Math.PI) * 0.26;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = a;
        ctx.drawImage(atlas.skyGlow, targetCenter.x - 85, targetCenter.y - 85, 170, 170);
        ctx.restore();
      }

      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 2. MoonblastCanvas (fairy_high, 月亮之力 / 魔法闪耀)
// ---------------------------------------------------------------------------

interface SpiralDust {
  angle0: number;
  radius0: number;
  speed: number;
  size: number;
  spriteKey: 'pinkStar' | 'violetStar' | 'goldStar';
}

interface ConfettiStar {
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  twinklePhase: number;
  spawnTime: number;
  life: number;
  spriteKey: 'pinkStar' | 'goldStar' | 'whiteStar';
}

export const MoonblastCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1480,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, (w, h) => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 8);

    // Moon rises in upper-center / origin sky
    const moonFinalPos: Point = {
      x: clamp01((origin.x * 0.45 + w * 0.5 * 0.55) / w) * w,
      y: Math.max(92, Math.min(origin.y - 110, h * 0.22)),
    };
    const moonStartPos: Point = { x: moonFinalPos.x, y: moonFinalPos.y + 42 };

    // Spiral stardust in Stage 1
    const spiralDust: SpiralDust[] = Array.from({ length: 22 }, (_, i) => ({
      angle0: (i / 22) * Math.PI * 2,
      radius0: 95 + (i % 4) * 26,
      speed: 3.4 + (i % 3) * 0.7,
      size: 16 + (i % 3) * 6,
      spriteKey: i % 3 === 0 ? 'pinkStar' : i % 3 === 1 ? 'violetStar' : 'goldStar',
    }));

    // Cascading starlight confetti for Stage 3
    const confetti: ConfettiStar[] = Array.from({ length: 34 }, (_, i) => {
      const anchor = i < 16 ? targetCenter : anchors[i % anchors.length];
      const ang = (i / 34) * Math.PI * 2 + (i % 5) * 0.25;
      const spd = 70 + (i % 6) * 42;
      return {
        x: anchor.x + ((i % 5) - 2) * 10,
        y: anchor.y + ((i % 3) - 1) * 8,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 65,
        size: 16 + (i % 4) * 5,
        rot: ang,
        vRot: (i % 2 === 0 ? 1 : -1) * (2.5 + (i % 3)),
        twinklePhase: i * 0.9,
        spawnTime: 0.48 + (i % 6) * 0.025,
        life: 0.5,
        spriteKey: i % 3 === 0 ? 'pinkStar' : i % 3 === 1 ? 'goldStar' : 'whiteStar',
      };
    });

    const trailHistory: Point[] = [];

    return (ctx, progress, _elapsed, dt, _w, _h, atlas) => {
      const dtSec = dt / 1000;

      // Dimming envelope (0 - 32% ramp in, sustained through impact, fades 78 - 100%)
      let dimAlpha = 0;
      if (progress < 0.22) {
        dimAlpha = easeOutCubic(progress / 0.22) * 0.46;
      } else if (progress < 0.76) {
        dimAlpha = 0.46;
      } else {
        dimAlpha = (1 - easeInQuad((progress - 0.76) / 0.24)) * 0.46;
      }
      drawBackdropDim(ctx, w, h, dimAlpha, '26, 10, 34');

      // Subtle camera shake right at Stage 3 impact
      let shake = 0;
      if (progress >= 0.5 && progress <= 0.64) {
        shake = (1 - (progress - 0.5) / 0.14) * 6.5;
      }
      ctx.save();
      applyCameraShake(ctx, shake);

      // Stage 1-2: Rising Full Moon & Soft Lunar Halo
      const moonRiseT = easeOutCubic(clamp01(progress / 0.28));
      const moonPos = lerpPoint(moonStartPos, moonFinalPos, moonRiseT);
      const moonFadeOut = progress > 0.74 ? 1 - clamp01((progress - 0.74) / 0.24) : 1;
      const moonAlpha = clamp01(progress / 0.16) * moonFadeOut;

      if (moonAlpha > 0.01) {
        ctx.save();
        // Soft lunar halo behind moon
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = moonAlpha * 0.68;
        const haloSz = 260 + Math.sin(progress * Math.PI * 3) * 10;
        ctx.drawImage(atlas.pinkMoonGlow, moonPos.x - haloSz * 0.5, moonPos.y - haloSz * 0.5, haloSz, haloSz);

        // Full Moon (~150px diameter)
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = moonAlpha * 0.92;
        const moonDia = 150;
        ctx.drawImage(atlas.moonDisc, moonPos.x - moonDia * 0.5, moonPos.y - moonDia * 0.5, moonDia, moonDia);
        ctx.restore();
      }

      // Stage 1 (0 - 32%): Pastel pink, lavender, and gold stardust spiraling into fairy orb at origin
      if (progress <= 0.36) {
        const s1 = clamp01(progress / 0.32);
        const fade1 = progress > 0.28 ? 1 - (progress - 0.28) / 0.08 : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const d of spiralDust) {
          const rad = lerp(d.radius0, 8, easeInQuad(s1));
          const ang = d.angle0 + s1 * d.speed * Math.PI;
          const dx = origin.x + Math.cos(ang) * rad;
          const dy = origin.y + Math.sin(ang) * rad;
          ctx.globalAlpha = clamp01(s1 * 2.2) * fade1 * 0.92;
          const sp = atlas[d.spriteKey];
          ctx.drawImage(sp, dx - d.size * 0.5, dy - d.size * 0.5, d.size, d.size);
        }

        // Gathering fairy orb at origin
        const orbSz = 42 + easeOutCubic(s1) * 58;
        ctx.globalAlpha = clamp01(s1 * 1.5) * fade1 * 0.9;
        ctx.drawImage(atlas.pinkMoonGlow, origin.x - orbSz * 0.5, origin.y - orbSz * 0.5, orbSz, orbSz);
        ctx.restore();
      }

      // Stage 2 (24 - 72%): Moonlight prism beams + radiant rose-gold orb rocketing into target
      if (progress >= 0.22 && progress <= 0.72) {
        const beamPhase = clamp01((progress - 0.22) / 0.48);
        const beamAlpha = Math.sin(beamPhase * Math.PI) * 0.52;

        // Soft moonlight prism beams from Moon down toward origin & target
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const beamTargets = [origin, targetCenter, { x: targetCenter.x - 70, y: targetCenter.y + 20 }];
        for (let i = 0; i < beamTargets.length; i++) {
          const bt = beamTargets[i];
          const color =
            i === 0
              ? `rgba(244, 114, 182, ${beamAlpha * 0.45})`
              : i === 1
                ? `rgba(253, 224, 71, ${beamAlpha * 0.38})`
                : `rgba(192, 132, 252, ${beamAlpha * 0.34})`;
          drawTaperedBeam(ctx, moonPos, bt, 22, 68 + i * 16, color);
        }
        ctx.restore();
      }

      // Projectile orb flight (0.26 -> 0.54)
      if (progress >= 0.26 && progress <= 0.56) {
        const ft = clamp01((progress - 0.26) / 0.27);
        const eased = easeInOutCubic(ft);
        const ctrl: Point = {
          x: (origin.x + targetCenter.x) * 0.5,
          y: Math.min(origin.y, targetCenter.y) - 65,
        };
        const orbPos = evalQuadBezier(origin, ctrl, targetCenter, eased);
        trailHistory.push(orbPos);
        if (trailHistory.length > 16) trailHistory.shift();

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Shimmering comet tail
        for (let i = 0; i < trailHistory.length; i++) {
          const tp = trailHistory[i];
          const ratio = (i + 1) / trailHistory.length;
          const sz = 28 + ratio * 54;
          ctx.globalAlpha = ratio * 0.55;
          ctx.drawImage(atlas.pinkMoonGlow, tp.x - sz * 0.5, tp.y - sz * 0.5, sz, sz);
        }

        // Orbiting fairy ribbons around the orb
        for (let r = 0; r < 2; r++) {
          ctx.strokeStyle =
            r === 0 ? 'rgba(244, 114, 182, 0.85)' : 'rgba(253, 224, 71, 0.82)';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          for (let k = 0; k <= 14; k++) {
            const u = k / 14;
            const ang = progress * 18 + r * Math.PI + u * 3.4;
            const rad = 18 + Math.sin(u * Math.PI) * 14;
            const rx = orbPos.x + Math.cos(ang) * rad;
            const ry = orbPos.y + Math.sin(ang) * rad * 0.65;
            if (k === 0) ctx.moveTo(rx, ry);
            else ctx.lineTo(rx, ry);
          }
          ctx.stroke();
        }

        // Radiant rose-gold orb core
        ctx.globalAlpha = 0.98;
        ctx.drawImage(atlas.pinkMoonGlow, orbPos.x - 56, orbPos.y - 56, 112, 112);
        ctx.drawImage(atlas.goldGlow, orbPos.x - 36, orbPos.y - 36, 72, 72);
        ctx.fillStyle = 'rgba(255, 250, 252, 0.96)';
        ctx.beginPath();
        ctx.arc(orbPos.x, orbPos.y, 14, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // Stage 3 (48 - 100%): Rose-gold impact flash, fairy-magic rings, starlight confetti, sakura-gold blooms
      if (progress >= 0.48) {
        const s3 = clamp01((progress - 0.48) / 0.52);

        // Rose-gold impact flash
        if (s3 < 0.24) {
          const fl = (1 - s3 / 0.24) * 0.34;
          drawImpactFlash(ctx, w, h, fl, 'rgba(253, 212, 232, 1)');
        }

        // Expanding concentric fairy-magic rings at target
        if (s3 < 0.72) {
          const rt = s3 / 0.72;
          const rAlpha = (1 - easeOutQuad(rt)) * 0.9;
          const outerR = 28 + easeOutExpo(rt) * 210;
          const innerR = outerR * 0.74;

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';

          // Pink outer halo ring
          ctx.strokeStyle = `rgba(244, 114, 182, ${rAlpha})`;
          ctx.lineWidth = 6 * (1 - rt * 0.6);
          ctx.beginPath();
          ctx.arc(targetCenter.x, targetCenter.y, outerR, 0, Math.PI * 2);
          ctx.stroke();

          // Golden inner filigree ring (dashed ornate ticks + fine gold circle)
          ctx.strokeStyle = `rgba(251, 191, 36, ${rAlpha * 0.92})`;
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.arc(targetCenter.x, targetCenter.y, innerR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.save();
          ctx.translate(targetCenter.x, targetCenter.y);
          ctx.rotate(rt * 1.4);
          ctx.setLineDash([7, 9]);
          ctx.strokeStyle = `rgba(253, 224, 71, ${rAlpha * 0.85})`;
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.arc(0, 0, innerR * 0.9, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          ctx.restore();
        }

        // Sakura-gold blooms across all cardRects
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < anchors.length; i++) {
          const anchor = anchors[i];
          const delay = (i % 4) * 0.05;
          const bt = clamp01((s3 - delay) / 0.65);
          if (bt <= 0 || bt >= 1) continue;
          const bloomAlpha = bt < 0.2 ? bt / 0.2 : 1 - easeInQuad((bt - 0.2) / 0.8);
          const sz = 75 + easeOutCubic(bt) * 85;
          ctx.globalAlpha = bloomAlpha * 0.72;
          ctx.drawImage(atlas.pinkMoonGlow, anchor.x - sz * 0.5, anchor.y - sz * 0.5, sz, sz);
          ctx.globalAlpha = bloomAlpha * 0.52;
          ctx.drawImage(atlas.goldGlow, anchor.x - sz * 0.36, anchor.y - sz * 0.36, sz * 0.72, sz * 0.72);

          // 5 rotating sakura-gold petals
          for (let p = 0; p < 5; p++) {
            const pAng = (p / 5) * Math.PI * 2 + bt * 1.6 + i;
            const pDist = 14 + easeOutCubic(bt) * 34;
            const px = anchor.x + Math.cos(pAng) * pDist;
            const py = anchor.y + Math.sin(pAng) * pDist;
            ctx.save();
            ctx.translate(px, py);
            ctx.rotate(pAng);
            ctx.fillStyle =
              p % 2 === 0
                ? `rgba(249, 168, 212, ${bloomAlpha * 0.78})`
                : `rgba(253, 224, 71, ${bloomAlpha * 0.72})`;
            ctx.beginPath();
            ctx.ellipse(0, 0, 8, 3.8, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.restore();
          }
        }
        ctx.restore();

        // Cascading starlight confetti
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const c of confetti) {
          if (progress < c.spawnTime || progress > c.spawnTime + c.life) continue;
          const ct = (progress - c.spawnTime) / c.life;
          c.vx *= Math.pow(0.32, dtSec);
          c.vy = c.vy * Math.pow(0.38, dtSec) + 125 * dtSec;
          c.x += c.vx * dtSec;
          c.y += c.vy * dtSec;
          c.rot += c.vRot * dtSec;

          const twinkle = 0.6 + 0.4 * Math.sin(ct * 16 + c.twinklePhase);
          const alpha = (ct < 0.12 ? ct / 0.12 : 1 - easeInQuad((ct - 0.12) / 0.88)) * twinkle;
          ctx.save();
          ctx.translate(c.x, c.y);
          ctx.rotate(c.rot);
          ctx.globalAlpha = clamp01(alpha);
          const sp = atlas[c.spriteKey];
          ctx.drawImage(sp, -c.size * 0.5, -c.size * 0.5, c.size, c.size);
          ctx.restore();
        }
        ctx.restore();
      }

      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ---------------------------------------------------------------------------
// 3. DarkPulseCanvas (dark_high, 恶之波动)
// ---------------------------------------------------------------------------

interface ShadowMote {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spawnTime: number;
  life: number;
}

function drawDarkPulseRing(
  ctx: CanvasRenderingContext2D,
  center: Point,
  radius: number,
  thickness: number,
  alpha: number,
  seed: number,
  phase: number
) {
  if (radius <= 2 || alpha <= 0.01) return;
  const segments = 48;
  const pts: Point[] = [];
  for (let i = 0; i <= segments; i++) {
    const ang = (i / segments) * Math.PI * 2;
    const ripple =
      Math.sin(ang * 6 + phase + seed) * (thickness * 0.16) +
      Math.cos(ang * 11 - phase * 1.4) * (thickness * 0.08);
    const r = radius + ripple;
    pts.push({
      x: center.x + Math.cos(ang) * r,
      y: center.y + Math.sin(ang) * r,
    });
  }

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // 1. Crackling electric-purple & crimson-magenta outer aura edge ('lighter')
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(168, 85, 247, ${alpha * 0.72})`;
  ctx.lineWidth = thickness + 10;
  drawPolyline(ctx, pts);

  ctx.strokeStyle = `rgba(232, 121, 249, ${alpha * 0.65})`;
  ctx.lineWidth = thickness + 4;
  drawPolyline(ctx, pts);

  // 2. Bold obsidian-black inner band ('source-over') so it reads unmistakably dark even on bright UI
  ctx.globalCompositeOperation = 'source-over';
  ctx.strokeStyle = `rgba(9, 3, 20, ${alpha * 0.96})`;
  ctx.lineWidth = thickness;
  drawPolyline(ctx, pts);

  // 3. Thin bright crimson-magenta inner crackle core ('lighter')
  ctx.globalCompositeOperation = 'lighter';
  ctx.strokeStyle = `rgba(232, 121, 249, ${alpha * 0.42})`;
  ctx.lineWidth = Math.max(1.5, thickness * 0.16);
  drawPolyline(ctx, pts);

  ctx.restore();
}

function drawShadowCrescent(
  ctx: CanvasRenderingContext2D,
  center: Point,
  angle: number,
  scale: number,
  alpha: number
) {
  if (alpha <= 0.01) return;
  ctx.save();
  ctx.translate(center.x, center.y);
  ctx.rotate(angle);
  ctx.scale(scale, scale);

  // Bright purple-magenta rim ('lighter')
  ctx.globalCompositeOperation = 'lighter';
  ctx.fillStyle = `rgba(168, 85, 247, ${alpha * 0.75})`;
  ctx.beginPath();
  ctx.moveTo(30, 0);
  ctx.quadraticCurveTo(6, -34, -28, -36);
  ctx.quadraticCurveTo(-8, -10, -10, 0);
  ctx.quadraticCurveTo(-8, 10, -28, 36);
  ctx.quadraticCurveTo(6, 34, 30, 0);
  ctx.closePath();
  ctx.fill();

  // Obsidian-black core ('source-over')
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = `rgba(9, 3, 20, ${alpha * 0.95})`;
  ctx.beginPath();
  ctx.moveTo(25, 0);
  ctx.quadraticCurveTo(4, -27, -23, -30);
  ctx.quadraticCurveTo(-5, -8, -7, 0);
  ctx.quadraticCurveTo(-5, 8, -23, 30);
  ctx.quadraticCurveTo(4, 27, 25, 0);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

export const DarkPulseCanvas: React.FC<SkillCanvasProps> = ({
  origin,
  target,
  cardRects,
  durationMs = 1460,
}) => {
  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, (w, h) => {
    const targetCenter = getTargetCenter(target);
    const anchors = getCardAnchors(cardRects, target, 8);
    const maxDist = Math.max(
      Math.hypot(targetCenter.x - origin.x, targetCenter.y - origin.y) + 220,
      ...anchors.map((a) => Math.hypot(a.x - origin.x, a.y - origin.y) + 140),
      260
    );

    const pulseTimes = [0.18, 0.28, 0.38, 0.48, 0.58];

    // Dissipating violet-black shadow motes for Stage 3
    const motes: ShadowMote[] = Array.from({ length: 28 }, (_, i) => {
      const anchor = anchors[i % anchors.length];
      const ang = (i / 28) * Math.PI * 2 + i * 0.4;
      const spd = 45 + (i % 5) * 28;
      return {
        x: anchor.x + ((i % 5) - 2) * 12,
        y: anchor.y + ((i % 3) - 1) * 10,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd - 52,
        radius: 5 + (i % 4) * 2.5,
        spawnTime: 0.46 + (i % 5) * 0.04,
        life: 0.48,
      };
    });

    return (ctx, progress, _elapsed, dt, _w, _h, atlas) => {
      const dtSec = dt / 1000;

      // Stage 1-3: Sinister dark-violet vignette dim
      let dimAlpha = 0;
      if (progress < 0.16) {
        dimAlpha = easeOutCubic(progress / 0.16) * 0.52;
      } else if (progress < 0.78) {
        dimAlpha = 0.52;
      } else {
        dimAlpha = (1 - easeInQuad((progress - 0.78) / 0.22)) * 0.52;
      }
      drawBackdropDim(ctx, w, h, dimAlpha, '10, 4, 22');

      // Subtle camera shake on each of the 5 Dark Pulse wave emissions
      let shake = 0;
      for (const pt of pulseTimes) {
        if (progress >= pt && progress <= pt + 0.09) {
          shake = Math.max(shake, (1 - (progress - pt) / 0.09) * 4.2);
        }
      }

      ctx.save();
      applyCameraShake(ctx, shake);

      // Stage 1 (0 - 24%): Jet-black core & neon-violet-rimmed shadow wisps spiraling into origin
      if (progress <= 0.3) {
        const s1 = clamp01(progress / 0.24);
        const fade1 = progress > 0.22 ? 1 - (progress - 0.22) / 0.08 : 1;

        // Spiraling shadow wisps
        for (let i = 0; i < 6; i++) {
          const baseAng = (i / 6) * Math.PI * 2 + s1 * 4.8;
          const outerR = lerp(120, 18, easeInQuad(s1));
          const innerR = Math.max(4, outerR - 42);
          const pts: Point[] = [];
          for (let k = 0; k <= 6; k++) {
            const u = k / 6;
            const r = lerp(outerR, innerR, u);
            const a = baseAng + u * 0.85;
            pts.push({ x: origin.x + Math.cos(a) * r, y: origin.y + Math.sin(a) * r });
          }

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.strokeStyle = `rgba(168, 85, 247, ${fade1 * 0.75})`;
          ctx.lineWidth = 7;
          ctx.lineCap = 'round';
          drawPolyline(ctx, pts);

          ctx.globalCompositeOperation = 'source-over';
          ctx.strokeStyle = `rgba(9, 3, 20, ${fade1 * 0.95})`;
          ctx.lineWidth = 4;
          drawPolyline(ctx, pts);
          ctx.restore();
        }

        // Jet-black core with purple aura at origin
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        const glowSz = 78 + easeOutCubic(s1) * 44;
        ctx.globalAlpha = fade1 * 0.85;
        ctx.drawImage(atlas.darkObsidianGlow, origin.x - glowSz * 0.5, origin.y - glowSz * 0.5, glowSz, glowSz);

        ctx.globalCompositeOperation = 'source-over';
        ctx.fillStyle = `rgba(9, 3, 20, ${fade1 * 0.96})`;
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 12 + s1 * 14, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      // Stage 2 (18 - 76%): 5 rapid iconic Dark Pulse concentric wave rings
      for (let idx = 0; idx < pulseTimes.length; idx++) {
        const start = pulseTimes[idx];
        const dur = 0.34;
        if (progress < start || progress > start + dur) continue;
        const pt = (progress - start) / dur;
        const radius = 18 + easeOutCubic(pt) * maxDist;
        const ringAlpha = pt < 0.1 ? pt / 0.1 : 1 - easeInQuad((pt - 0.1) / 0.9);
        const thickness = lerp(18, 9, pt);
        drawDarkPulseRing(ctx, origin, radius, thickness, ringAlpha, idx * 1.7, progress * 14);
      }

      // Stage 3 (46 - 100%): Card eruptions with shadow crescents, jagged tendrils, & shadow motes
      if (progress >= 0.46) {
        const s3 = clamp01((progress - 0.46) / 0.54);

        for (let i = 0; i < anchors.length; i++) {
          const anchor = anchors[i];
          const delay = (i % 4) * 0.05;
          const et = clamp01((s3 - delay) / 0.62);
          if (et <= 0 || et >= 1) continue;
          const alpha = et < 0.16 ? et / 0.16 : 1 - easeInQuad((et - 0.16) / 0.84);

          // Obsidian glow backing
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          const gSz = 80 + easeOutCubic(et) * 65;
          ctx.globalAlpha = alpha * 0.68;
          ctx.drawImage(atlas.darkObsidianGlow, anchor.x - gSz * 0.5, anchor.y - gSz * 0.5, gSz, gSz);
          ctx.restore();

          // Dark-core shadow crescents
          for (let c = 0; c < 3; c++) {
            const cAng = (c / 3) * Math.PI * 2 + i * 0.9 + et * 1.1;
            const cDist = 10 + easeOutCubic(et) * 42;
            const cPos: Point = {
              x: anchor.x + Math.cos(cAng) * cDist,
              y: anchor.y + Math.sin(cAng) * cDist,
            };
            drawShadowCrescent(ctx, cPos, cAng, 0.72 + (c % 2) * 0.25, alpha);
          }

          // Jagged obsidian-purple aura tendrils
          for (let t = 0; t < 4; t++) {
            const tAng = (t / 4) * Math.PI * 2 + i * 0.7;
            const len = 26 + easeOutExpo(et) * 52;
            const pts: Point[] = [];
            for (let k = 0; k <= 4; k++) {
              const u = k / 4;
              const jitter = (k === 0 || k === 4 ? 0 : (k % 2 === 0 ? 1 : -1) * 9);
              pts.push({
                x: anchor.x + Math.cos(tAng) * len * u - Math.sin(tAng) * jitter,
                y: anchor.y + Math.sin(tAng) * len * u + Math.cos(tAng) * jitter,
              });
            }
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.strokeStyle = `rgba(232, 121, 249, ${alpha * 0.78})`;
            ctx.lineWidth = 5.5;
            ctx.lineCap = 'round';
            drawPolyline(ctx, pts);

            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = `rgba(9, 3, 20, ${alpha * 0.95})`;
            ctx.lineWidth = 2.8;
            drawPolyline(ctx, pts);
            ctx.restore();
          }
        }

        // Dissipating violet-black shadow motes
        for (const m of motes) {
          if (progress < m.spawnTime || progress > m.spawnTime + m.life) continue;
          const mt = (progress - m.spawnTime) / m.life;
          m.vx *= Math.pow(0.25, dtSec);
          m.vy = m.vy * Math.pow(0.35, dtSec) - 24 * dtSec;
          m.x += m.vx * dtSec;
          m.y += m.vy * dtSec;
          const mAlpha = mt < 0.15 ? mt / 0.15 : 1 - easeInQuad((mt - 0.15) / 0.85);
          const r = m.radius * (1 - mt * 0.4);

          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.fillStyle = `rgba(168, 85, 247, ${mAlpha * 0.75})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, r + 2.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalCompositeOperation = 'source-over';
          ctx.fillStyle = `rgba(9, 3, 20, ${mAlpha * 0.95})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, r, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }

      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};
