import React from 'react';
import {
  applyCameraShake,
  CanvasElement,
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
  Point,
  RectBox,
  SkillCanvasProps,
  useSkillCanvasLoop,
} from './skillVfxPrimitives';

// Warm the singleton sprite atlas on module load if in browser
if (typeof document !== 'undefined') {
  getVfxSpriteAtlas();
}

function drawCenteredSprite(
  ctx: CanvasRenderingContext2D,
  sprite: HTMLCanvasElement,
  x: number,
  y: number,
  size: number,
  alpha = 1,
  rotation = 0,
  scaleX = 1,
  scaleY = 1
) {
  if (alpha <= 0.004 || size <= 0.5) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  if (scaleX !== 1 || scaleY !== 1) ctx.scale(scaleX, scaleY);
  ctx.drawImage(sprite, -size * 0.5, -size * 0.5, size, size);
  ctx.restore();
}

function drawStrokeBeamLayer(
  ctx: CanvasRenderingContext2D,
  a: Point,
  b: Point,
  width: number,
  color: string,
  alpha = 1
) {
  if (width <= 0.5 || alpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = clamp01(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
  ctx.restore();
}

// ===========================================================================
// 1. HyperBeamCanvas (hyper_beam, 破坏光线, durationMs = 1480)
// ===========================================================================

export const HyperBeamCanvas: React.FC<SkillCanvasProps> = ({ origin, target, cardRects }) => {
  const durationMs = 1480;

  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, (w, h) => {
    const targetCenter = getTargetCenter(target);
    const rects = cardRects.length > 0 ? cardRects : [target];
    const cardAnchors = getCardAnchors(cardRects, target, 8);

    const dx = targetCenter.x - origin.x;
    const dy = targetCenter.y - origin.y;
    const targetDist = Math.hypot(dx, dy) || 1;
    const ux = dx / targetDist;
    const uy = dy / targetDist;
    const nx = -uy;
    const ny = ux;
    const beamAngle = Math.atan2(dy, dx);
    const spanDist = targetDist + Math.max(w, h) * 0.85;
    const fullBeamEnd: Point = {
      x: origin.x + ux * spanDist,
      y: origin.y + uy * spanDist,
    };

    // Stage 1: 42 golden-crimson suction particles
    const suctionParticles = Array.from({ length: 42 }, (_, i) => {
      const baseAngle = (i / 42) * Math.PI * 2 + (i % 3) * 0.21;
      const startRadius = 90 + ((i * 37) % 145);
      const swirlSign = i % 2 === 0 ? 1 : -1;
      const delay = (i % 7) * 0.025;
      const isCrimson = i % 3 === 0;
      const size = 16 + (i % 5) * 4;
      return { baseAngle, startRadius, swirlSign, delay, isCrimson, size };
    });

    // Stage 1: 14 curved suction energy filaments
    const suctionFilaments = Array.from({ length: 14 }, (_, i) => {
      const ang = (i / 14) * Math.PI * 2 + 0.18;
      const rad = 125 + ((i * 43) % 95);
      const curveAngle = ang + (i % 2 === 0 ? 0.85 : -0.85);
      const width = 2.2 + (i % 3) * 0.9;
      const isGold = i % 2 === 0;
      return { ang, rad, curveAngle, width, isGold };
    });

    // Stage 2: 10 travelling 3D elliptical shock-rings
    const shockRings = Array.from({ length: 10 }, (_, i) => ({
      phaseOffset: i / 10,
      radiusY: 44 + (i % 3) * 11,
      radiusX: 11 + (i % 2) * 4,
      isGold: i % 2 === 0,
    }));

    // Stage 2: 20 parallel high-velocity speed streaks
    const speedStreaks = Array.from({ length: 20 }, (_, i) => ({
      offsetN: ((i % 10) - 4.5) * 11 + ((i * 13) % 7) - 3,
      phaseOffset: (i * 0.17) % 1,
      speed: 2.8 + (i % 4) * 0.65,
      len: 75 + (i % 5) * 32,
      width: 1.6 + (i % 3) * 0.9,
      isWhite: i % 4 === 0,
    }));

    // Stage 2: Impact radiating shock cones
    const impactCones = Array.from({ length: 12 }, (_, i) => {
      const spread = (i / 11 - 0.5) * Math.PI * 1.45;
      const ang = beamAngle + Math.PI + spread;
      const len = 85 + ((i * 29) % 80);
      const wBase = 10 + (i % 3) * 5;
      return { ang, len, wBase };
    });

    // Stage 3: Billowing heat smoke puffs & drifting incandescent embers
    const smokePuffs = Array.from({ length: 14 }, (_, i) => {
      const anchor = cardAnchors[i % cardAnchors.length];
      return {
        x: anchor.x + ((i * 31) % 70) - 35,
        y: anchor.y + ((i * 19) % 50) - 25,
        vx: (((i * 23) % 40) - 20) * 0.9,
        vy: -38 - (i % 5) * 14,
        size: 62 + (i % 4) * 22,
        rot: (i * 0.9) % (Math.PI * 2),
        delay: (i % 5) * 0.04,
      };
    });

    const embers = Array.from({ length: 30 }, (_, i) => {
      const anchor = cardAnchors[i % cardAnchors.length];
      return {
        x: anchor.x + ((i * 41) % 110) - 55,
        y: anchor.y + ((i * 29) % 80) - 40,
        vx: (((i * 37) % 80) - 40) * 1.15,
        vy: -65 - (i % 6) * 24,
        swayFreq: 4 + (i % 4) * 1.6,
        swayAmp: 10 + (i % 3) * 6,
        size: 14 + (i % 4) * 5,
        isCrimson: i % 3 === 0,
      };
    });

    return (ctx, progress, elapsed, _dt, _w, _h, atlas) => {
      // Backdrop dim: Stage 1 ramp-up -> Stage 2 sustain -> Stage 3 fade-out
      let dimAlpha = 0;
      if (progress < 0.28) {
        dimAlpha = 0.58 * easeOutCubic(progress / 0.28);
      } else if (progress < 0.74) {
        dimAlpha = 0.58;
      } else {
        dimAlpha = 0.58 * (1 - easeInOutCubic((progress - 0.74) / 0.26));
      }
      drawBackdropDim(ctx, w, h, dimAlpha, '14, 5, 16');

      ctx.save();
      // Camera shake during Stage 2 beam fire & impact
      if (progress >= 0.24 && progress <= 0.82) {
        const sProg = (progress - 0.24) / 0.58;
        const burst = sProg < 0.18 ? lerp(15, 9, sProg / 0.18) : lerp(9, 2, (sProg - 0.18) / 0.82);
        applyCameraShake(ctx, burst);
      } else if (progress > 0.76 && progress < 0.88) {
        applyCameraShake(ctx, 4 * (1 - (progress - 0.76) / 0.12));
      }

      // ---------------------------------------------------------------------
      // STAGE 1 (0 - 28%): Implosion singularity & contracting pressure rings
      // ---------------------------------------------------------------------
      if (progress <= 0.30) {
        const t1 = clamp01(progress / 0.28);
        const fadeOut = progress > 0.24 ? 1 - clamp01((progress - 0.24) / 0.06) : 1;

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 14 curved suction energy filaments
        for (const f of suctionFilaments) {
          const p0: Point = {
            x: origin.x + Math.cos(f.ang + t1 * 0.7) * f.rad * (1 - easeInQuad(t1) * 0.75),
            y: origin.y + Math.sin(f.ang + t1 * 0.7) * f.rad * (1 - easeInQuad(t1) * 0.75),
          };
          const ctrl: Point = {
            x: origin.x + Math.cos(f.curveAngle + t1 * 1.1) * f.rad * 0.48 * (1 - t1 * 0.5),
            y: origin.y + Math.sin(f.curveAngle + t1 * 1.1) * f.rad * 0.48 * (1 - t1 * 0.5),
          };
          const pts: Point[] = [];
          for (let s = 0; s <= 10; s++) {
            pts.push(evalQuadBezier(p0, ctrl, origin, s / 10));
          }
          ctx.globalAlpha = clamp01(Math.sin(t1 * Math.PI) * 0.88 * fadeOut);
          ctx.strokeStyle = f.isGold ? '#FACC15' : '#FB7185';
          ctx.lineWidth = f.width * (0.7 + t1 * 0.8);
          ctx.lineCap = 'round';
          drawPolyline(ctx, pts);
        }

        // 42 golden-crimson imploding particles
        for (const p of suctionParticles) {
          const pt = clamp01((t1 - p.delay) / (1 - p.delay));
          if (pt <= 0) continue;
          const r = p.startRadius * (1 - easeInQuad(pt));
          const ang = p.baseAngle + p.swirlSign * pt * 2.4;
          const px = origin.x + Math.cos(ang) * r;
          const py = origin.y + Math.sin(ang) * r;

          const prevR = p.startRadius * (1 - easeInQuad(Math.max(0, pt - 0.08)));
          const prevAng = p.baseAngle + p.swirlSign * Math.max(0, pt - 0.08) * 2.4;
          const tx = origin.x + Math.cos(prevAng) * prevR;
          const ty = origin.y + Math.sin(prevAng) * prevR;

          ctx.globalAlpha = clamp01(Math.sin(pt * Math.PI) * 0.9 * fadeOut);
          ctx.strokeStyle = p.isCrimson ? '#F43F5E' : '#FDE047';
          ctx.lineWidth = 2.2;
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(px, py);
          ctx.stroke();

          drawCenteredSprite(
            ctx,
            p.isCrimson ? atlas.crimsonGlow : atlas.goldGlow,
            px,
            py,
            p.size * (0.65 + pt * 0.5),
            0.85 * fadeOut
          );
        }

        // 3 contracting crimson-amber pressure rings
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rt = (t1 * 1.45 + rIdx * 0.33) % 1;
          const ringRadius = lerp(112, 12, easeInQuad(rt));
          ctx.globalAlpha = clamp01(Math.sin(rt * Math.PI) * 0.85 * fadeOut);
          ctx.strokeStyle = rIdx === 1 ? '#F59E0B' : '#F43F5E';
          ctx.lineWidth = 3.2 - rt * 1.5;
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, ringRadius, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Blinding white-gold singularity core at origin
        const coreScale = easeOutCubic(t1);
        drawCenteredSprite(ctx, atlas.crimsonGlow, origin.x, origin.y, 130 * coreScale, 0.85 * fadeOut);
        drawCenteredSprite(ctx, atlas.goldGlow, origin.x, origin.y, 92 * coreScale, 0.95 * fadeOut);
        drawCenteredSprite(ctx, atlas.goldStar, origin.x, origin.y, 58 * coreScale, 0.95 * fadeOut, t1 * 2.8);
        ctx.globalAlpha = clamp01(coreScale * fadeOut);
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(origin.x, origin.y, 14 * coreScale, 0, Math.PI * 2);
        ctx.fill();

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // STAGE 2 (24 - 80%): Massive screen-spanning Hyper Beam cannon
      // ---------------------------------------------------------------------
      if (progress >= 0.24 && progress <= 0.80) {
        const t2 = clamp01((progress - 0.24) / 0.56);
        const extendT = easeOutExpo(clamp01(t2 / 0.14));
        const snapOffT = progress > 0.72 ? clamp01((progress - 0.72) / 0.08) : 0;
        const beamWidthScale = (1 + Math.sin(elapsed * 0.05) * 0.07) * (1 - easeInQuad(snapOffT));
        const beamAlpha = 1 - easeInQuad(snapOffT) * 0.7;

        const currentEnd = lerpPoint(origin, fullBeamEnd, extendT);

        // Blinding muzzle flash right at ignition
        if (progress < 0.34) {
          const flashT = (progress - 0.24) / 0.10;
          const flashAlpha = Math.sin(clamp01(flashT) * Math.PI) * 0.65;
          drawImpactFlash(ctx, w, h, flashAlpha, 'rgba(255, 244, 214, 1)');
        }

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // 4 concentric cannon beam layers: 76px crimson -> 46px orange -> 26px gold -> 13px white
        drawStrokeBeamLayer(ctx, origin, currentEnd, 76 * beamWidthScale, 'rgba(220, 38, 38, 0.48)', beamAlpha);
        drawStrokeBeamLayer(ctx, origin, currentEnd, 46 * beamWidthScale, 'rgba(249, 115, 22, 0.74)', beamAlpha);
        drawStrokeBeamLayer(ctx, origin, currentEnd, 26 * beamWidthScale, 'rgba(250, 204, 21, 0.90)', beamAlpha);
        drawStrokeBeamLayer(ctx, origin, currentEnd, 13 * beamWidthScale, 'rgba(255, 255, 255, 0.98)', beamAlpha);

        // High-speed counter-spiraling energy helices wrapped around beam
        const currentLen = Math.hypot(currentEnd.x - origin.x, currentEnd.y - origin.y);
        const helixSteps = 44;
        const waveScroll = elapsed * 0.022;
        for (let hIdx = 0; hIdx < 2; hIdx++) {
          const phaseSign = hIdx === 0 ? 1 : -1;
          const pts: Point[] = [];
          for (let s = 0; s <= helixSteps; s++) {
            const frac = s / helixSteps;
            const along = frac * currentLen;
            const envelope = Math.min(1, frac * 6) * (0.85 + 0.15 * Math.sin(frac * 12));
            const amp = 32 * beamWidthScale * envelope;
            const offset = Math.sin(along * 0.042 - waveScroll * phaseSign + hIdx * Math.PI) * amp;
            pts.push({
              x: origin.x + ux * along + nx * offset,
              y: origin.y + uy * along + ny * offset,
            });
          }
          ctx.globalAlpha = clamp01(0.85 * beamAlpha);
          ctx.strokeStyle = hIdx === 0 ? '#FEF08A' : '#FB7185';
          ctx.lineWidth = 4.2 * Math.max(0.35, beamWidthScale);
          ctx.lineCap = 'round';
          drawPolyline(ctx, pts);
        }

        // 10 travelling 3D elliptical shock-rings blasting down the beam barrel
        for (const ring of shockRings) {
          const rt = (t2 * 3.4 + ring.phaseOffset) % 1;
          const distAlong = rt * currentLen;
          const rxPos = origin.x + ux * distAlong;
          const ryPos = origin.y + uy * distAlong;
          const ringFade = Math.sin(rt * Math.PI) * beamAlpha;

          ctx.save();
          ctx.translate(rxPos, ryPos);
          ctx.rotate(beamAngle);
          ctx.globalAlpha = clamp01(ringFade * 0.9);
          ctx.strokeStyle = ring.isGold ? '#FEF08A' : '#FDA4AF';
          ctx.lineWidth = 3.2;
          ctx.beginPath();
          ctx.ellipse(0, 0, ring.radiusX, ring.radiusY * beamWidthScale, 0, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = clamp01(ringFade * 0.65);
          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.ellipse(0, 0, ring.radiusX * 0.72, ring.radiusY * 0.85 * beamWidthScale, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // 20 parallel high-velocity speed streaks
        for (const st of speedStreaks) {
          const stProg = (t2 * st.speed + st.phaseOffset) % 1;
          const headDist = stProg * (currentLen + st.len);
          const tailDist = Math.max(0, headDist - st.len);
          const lateral = st.offsetN * beamWidthScale;
          const pA: Point = {
            x: origin.x + ux * tailDist + nx * lateral,
            y: origin.y + uy * tailDist + ny * lateral,
          };
          const pB: Point = {
            x: origin.x + ux * Math.min(currentLen, headDist) + nx * lateral,
            y: origin.y + uy * Math.min(currentLen, headDist) + ny * lateral,
          };
          ctx.globalAlpha = clamp01(0.72 * beamAlpha);
          ctx.strokeStyle = st.isWhite ? '#FFFFFF' : '#FDE047';
          ctx.lineWidth = st.width;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(pA.x, pA.y);
          ctx.lineTo(pB.x, pB.y);
          ctx.stroke();
        }

        // Muzzle flare at origin
        drawCenteredSprite(ctx, atlas.crimsonGlow, origin.x, origin.y, 136 * beamWidthScale, 0.9 * beamAlpha);
        drawCenteredSprite(ctx, atlas.goldGlow, origin.x, origin.y, 96 * beamWidthScale, 0.95 * beamAlpha);

        // Massive roaring plasma impact dome & back-splash flare at targetCenter
        if (currentLen >= targetDist * 0.85) {
          const impactScale = (0.92 + Math.sin(elapsed * 0.06) * 0.1) * (1 - snapOffT * 0.5);
          drawCenteredSprite(ctx, atlas.crimsonGlow, targetCenter.x, targetCenter.y, 240 * impactScale, 0.88 * beamAlpha);
          drawCenteredSprite(ctx, atlas.flamePlume, targetCenter.x, targetCenter.y, 175 * impactScale, 0.92 * beamAlpha, elapsed * 0.008);
          drawCenteredSprite(ctx, atlas.goldGlow, targetCenter.x, targetCenter.y, 145 * impactScale, 0.96 * beamAlpha);

          // Radiating shock cones churning outward from impact zone
          for (const cone of impactCones) {
            const cPulse = 0.78 + 0.28 * Math.sin(elapsed * 0.04 + cone.ang * 3);
            const tip: Point = {
              x: targetCenter.x + Math.cos(cone.ang) * cone.len * cPulse * impactScale,
              y: targetCenter.y + Math.sin(cone.ang) * cone.len * cPulse * impactScale,
            };
            ctx.globalAlpha = clamp01(0.55 * beamAlpha);
            drawTaperedBeam(ctx, targetCenter, tip, cone.wBase * impactScale, 1, 'rgba(253, 224, 71, 0.85)');
          }
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // STAGE 3 (66 - 100%): Final shockwave, smoke, embers & card blast rings
      // ---------------------------------------------------------------------
      if (progress >= 0.66) {
        const t3 = clamp01((progress - 0.66) / 0.34);

        // Snap-off white-gold shockwave rings at origin & target
        if (progress >= 0.74) {
          const swT = clamp01((progress - 0.74) / 0.22);
          const swAlpha = (1 - easeOutQuad(swT)) * 0.9;
          ctx.save();
          ctx.globalCompositeOperation = 'lighter';
          ctx.globalAlpha = swAlpha;
          ctx.strokeStyle = '#FEF9C3';
          ctx.lineWidth = lerp(8, 1.5, swT);
          ctx.beginPath();
          ctx.arc(origin.x, origin.y, lerp(20, 155, easeOutCubic(swT)), 0, Math.PI * 2);
          ctx.stroke();

          ctx.strokeStyle = '#FDBA74';
          ctx.lineWidth = lerp(10, 2, swT);
          ctx.beginPath();
          ctx.arc(targetCenter.x, targetCenter.y, lerp(30, 220, easeOutCubic(swT)), 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        // Billowing heat smoke
        for (const sm of smokePuffs) {
          const st = clamp01((t3 - sm.delay) / (1 - sm.delay));
          if (st <= 0) continue;
          const sx = sm.x + sm.vx * st;
          const sy = sm.y + sm.vy * st;
          const alpha = Math.sin(st * Math.PI) * 0.62;
          drawCenteredSprite(ctx, atlas.smokePuff, sx, sy, sm.size * (0.75 + st * 0.65), alpha, sm.rot + st * 0.8);
        }

        // Drifting incandescent embers with trails
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const em of embers) {
          const ex = em.x + em.vx * t3 + Math.sin(t3 * em.swayFreq) * em.swayAmp;
          const ey = em.y + em.vy * easeOutQuad(t3);
          const prevT = Math.max(0, t3 - 0.06);
          const px = em.x + em.vx * prevT + Math.sin(prevT * em.swayFreq) * em.swayAmp;
          const py = em.y + em.vy * easeOutQuad(prevT);
          const alpha = (1 - easeInQuad(t3)) * 0.92;

          ctx.globalAlpha = clamp01(alpha * 0.8);
          ctx.strokeStyle = em.isCrimson ? '#FB7185' : '#FACC15';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(px, py);
          ctx.lineTo(ex, ey);
          ctx.stroke();

          drawCenteredSprite(ctx, em.isCrimson ? atlas.crimsonGlow : atlas.goldGlow, ex, ey, em.size, alpha);
        }

        // Glowing blast rings on every cardRect
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          const cx = r.x + r.width * 0.5;
          const cy = r.y + r.height * 0.5;
          const ringT = clamp01((t3 - (i % 4) * 0.05) / 0.8);
          if (ringT <= 0) continue;
          const maxRad = Math.max(r.width, r.height) * 0.62;
          const rad = lerp(maxRad * 0.3, maxRad * 1.15, easeOutCubic(ringT));
          ctx.globalAlpha = clamp01((1 - ringT) * 0.78);
          ctx.strokeStyle = i % 2 === 0 ? '#FDE047' : '#FB923C';
          ctx.lineWidth = lerp(5, 1.2, ringT);
          ctx.beginPath();
          ctx.arc(cx, cy, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }

      ctx.restore(); // end camera shake transform
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ===========================================================================
// 2. IceBeamCanvas (ice_high, 冰冻光束, durationMs = 1460)
// ===========================================================================

export const IceBeamCanvas: React.FC<SkillCanvasProps> = ({ origin, target, cardRects }) => {
  const durationMs = 1460;

  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, (w, h) => {
    const targetCenter = getTargetCenter(target);
    const rects = cardRects.length > 0 ? cardRects : [target];
    const cardAnchors = getCardAnchors(cardRects, target, 8);

    const dx = targetCenter.x - origin.x;
    const dy = targetCenter.y - origin.y;
    const dist = Math.hypot(dx, dy) || 1;
    const ux = dx / dist;
    const uy = dy / dist;
    const nx = -uy;
    const ny = ux;
    const beamAngle = Math.atan2(dy, dx);

    // Stage 1: Diamond-dust sparkles converging into origin
    const diamondSparkles = Array.from({ length: 26 }, (_, i) => ({
      ang: (i / 26) * Math.PI * 2 + (i % 3) * 0.19,
      radius: 65 + ((i * 29) % 105),
      size: 14 + (i % 4) * 4,
      delay: (i % 5) * 0.03,
    }));

    // Stage 2: Streaming faceted iceShard projectiles along beam
    const beamShards = Array.from({ length: 18 }, (_, i) => ({
      phaseOffset: i / 18,
      lateral: ((i % 5) - 2) * 10,
      size: 26 + (i % 4) * 6,
      spin: (i % 2 === 0 ? 1 : -1) * 0.4,
    }));

    // Stage 3: Per-card ice crystal spikes
    const cardSpikes = rects.map((r, rIdx) => {
      const cx = r.x + r.width * 0.5;
      const cy = r.y + r.height * 0.55;
      const baseScale = Math.max(0.75, Math.min(1.35, Math.min(r.width, r.height) / 95));
      const spikes = Array.from({ length: 5 }, (_, sIdx) => {
        const spread = (sIdx - 2) * 0.34;
        const height = (46 + ((rIdx + sIdx) % 3) * 14) * baseScale;
        const width = (15 + (sIdx % 2) * 5) * baseScale;
        const ox = (sIdx - 2) * 14 * baseScale;
        const oy = ((sIdx % 2) * 8 - 4) * baseScale;
        return { spread, height, width, ox, oy };
      });
      return { cx, cy, r, spikes };
    });

    // Stage 3: 46 spinning physics iceShard & frostCrystal shatter fragments
    const shatterFragments = Array.from({ length: 46 }, (_, i) => {
      const anchor = cardAnchors[i % cardAnchors.length];
      const ang = (i / 46) * Math.PI * 2 + ((i * 19) % 10) * 0.07;
      const speed = 150 + ((i * 47) % 240);
      return {
        x0: anchor.x + (((i * 23) % 30) - 15),
        y0: anchor.y + (((i * 17) % 30) - 15),
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed - 125,
        rot0: (i * 0.7) % (Math.PI * 2),
        rotSpeed: (i % 2 === 0 ? 1 : -1) * (5 + (i % 5) * 2.1),
        size: 20 + (i % 5) * 6,
        isCrystal: i % 3 === 0,
      };
    });

    return (ctx, progress, elapsed, _dt, _w, _h, atlas) => {
      let dimAlpha = 0;
      if (progress < 0.22) {
        dimAlpha = 0.42 * easeOutCubic(progress / 0.22);
      } else if (progress < 0.76) {
        dimAlpha = 0.42;
      } else {
        dimAlpha = 0.42 * (1 - easeInOutCubic((progress - 0.76) / 0.24));
      }
      drawBackdropDim(ctx, w, h, dimAlpha, '6, 18, 36');

      ctx.save();
      if (progress >= 0.76 && progress <= 0.88) {
        const shT = (progress - 0.76) / 0.12;
        applyCameraShake(ctx, 5.5 * (1 - shT));
      }

      // ---------------------------------------------------------------------
      // STAGE 1 (0 - 22%): Rotating 6-pointed frost crystal mandala + diamond dust
      // ---------------------------------------------------------------------
      if (progress <= 0.26) {
        const t1 = clamp01(progress / 0.22);
        const fade = progress > 0.20 ? 1 - clamp01((progress - 0.20) / 0.06) : 1;
        const rot = t1 * Math.PI * 0.85;
        const mandalaR = lerp(12, 46, easeOutCubic(t1));

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        drawCenteredSprite(ctx, atlas.frostGlow, origin.x, origin.y, 118 * easeOutCubic(t1), 0.85 * fade);

        // Hexagram mandala lines
        ctx.globalAlpha = clamp01(0.8 * fade);
        ctx.strokeStyle = '#A5F3FC';
        ctx.lineWidth = 2;
        for (let tri = 0; tri < 2; tri++) {
          ctx.beginPath();
          for (let v = 0; v < 3; v++) {
            const a = rot + tri * (Math.PI / 3) + (v * Math.PI * 2) / 3;
            const px = origin.x + Math.cos(a) * mandalaR;
            const py = origin.y + Math.sin(a) * mandalaR;
            if (v === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }

        // 6 rotating frostCrystal sprites at mandala vertices
        for (let i = 0; i < 6; i++) {
          const a = rot + (i * Math.PI) / 3;
          const cx = origin.x + Math.cos(a) * mandalaR;
          const cy = origin.y + Math.sin(a) * mandalaR;
          drawCenteredSprite(ctx, atlas.frostCrystal, cx, cy, 26 * easeOutCubic(t1), 0.92 * fade, a);
        }

        // Converging diamond-dust sparkles
        for (const sp of diamondSparkles) {
          const st = clamp01((t1 - sp.delay) / (1 - sp.delay));
          if (st <= 0) continue;
          const r = sp.radius * (1 - easeInQuad(st));
          const a = sp.ang + st * 1.6;
          drawCenteredSprite(
            ctx,
            atlas.whiteStar,
            origin.x + Math.cos(a) * r,
            origin.y + Math.sin(a) * r,
            sp.size,
            Math.sin(st * Math.PI) * 0.9 * fade,
            st * 3
          );
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // STAGE 2 (18 - 72%): Double-layer Ice Beam + jagged frost arcs + mist
      // ---------------------------------------------------------------------
      if (progress >= 0.18 && progress <= 0.72) {
        const t2 = clamp01((progress - 0.18) / 0.54);
        const extendT = easeOutExpo(clamp01(t2 / 0.18));
        const fadeOut = progress > 0.60 ? 1 - clamp01((progress - 0.60) / 0.12) : 1;
        const beamEnd = lerpPoint(origin, targetCenter, extendT);
        const curLen = Math.hypot(beamEnd.x - origin.x, beamEnd.y - origin.y);

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';

        // Razor-straight cyan-white core ray
        drawTaperedBeam(ctx, origin, beamEnd, 22 * fadeOut, 30 * fadeOut, 'rgba(34, 211, 238, 0.42)');
        drawTaperedBeam(ctx, origin, beamEnd, 11 * fadeOut, 15 * fadeOut, 'rgba(165, 243, 252, 0.78)');
        drawStrokeBeamLayer(ctx, origin, beamEnd, 5.5 * fadeOut, 'rgba(255, 255, 255, 0.98)', fadeOut);

        // 2 counter-phase jagged/sawtooth frost-lightning arcs
        const arcSteps = 26;
        const arcScroll = elapsed * 0.028;
        for (let aIdx = 0; aIdx < 2; aIdx++) {
          const sign = aIdx === 0 ? 1 : -1;
          const pts: Point[] = [];
          for (let s = 0; s <= arcSteps; s++) {
            const frac = s / arcSteps;
            const along = frac * curLen;
            const sawtooth = ((s % 2 === 0 ? 1 : -1) * (10 + 7 * Math.sin(along * 0.06 + arcScroll * sign))) * sign;
            const amp = sawtooth * Math.min(1, frac * 5) * fadeOut;
            pts.push({
              x: origin.x + ux * along + nx * amp,
              y: origin.y + uy * along + ny * amp,
            });
          }
          ctx.globalAlpha = clamp01(0.88 * fadeOut);
          ctx.strokeStyle = aIdx === 0 ? '#67E8F9' : '#FFFFFF';
          ctx.lineWidth = aIdx === 0 ? 3.2 : 2.0;
          ctx.lineJoin = 'miter';
          drawPolyline(ctx, pts);
        }

        // Streaming faceted iceShard projectiles along beam
        for (const sh of beamShards) {
          const st = (t2 * 3.0 + sh.phaseOffset) % 1;
          const along = st * curLen;
          const sx = origin.x + ux * along + nx * sh.lateral;
          const sy = origin.y + uy * along + ny * sh.lateral;
          drawCenteredSprite(
            ctx,
            atlas.iceShard,
            sx,
            sy,
            sh.size,
            Math.sin(st * Math.PI) * 0.92 * fadeOut,
            beamAngle + Math.PI * 0.5 + sh.spin
          );
        }

        // Freezing mist plumes sweeping across cardRects
        for (let i = 0; i < cardAnchors.length; i++) {
          const anchor = cardAnchors[i];
          const mistScale = 0.75 + 0.35 * Math.sin(elapsed * 0.012 + i);
          drawCenteredSprite(ctx, atlas.frostGlow, anchor.x, anchor.y, 130 * mistScale, 0.55 * fadeOut);
          drawCenteredSprite(ctx, atlas.splashPlume, anchor.x, anchor.y, 92 * mistScale, 0.38 * fadeOut, i * 0.7);
        }

        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // STAGE 3 (44 - 100%): Crystallize spikes -> shimmer hold -> shatter!
      // ---------------------------------------------------------------------
      if (progress >= 0.44 && progress < 0.78) {
        const growT = easeOutCubic(clamp01((progress - 0.44) / 0.16));
        const holdShimmer = 0.75 + 0.25 * Math.sin(elapsed * 0.03);

        for (const cs of cardSpikes) {
          // Frost mist base on card
          drawCenteredSprite(ctx, atlas.frostGlow, cs.cx, cs.cy, 125 * growT, 0.52);

          // Faceted translucent ice crystal spikes with crisp white specular edges
          for (const sp of cs.spikes) {
            ctx.save();
            ctx.translate(cs.cx + sp.ox, cs.cy + sp.oy);
            ctx.rotate(sp.spread);
            const hCur = sp.height * growT;
            const wCur = sp.width * growT;

            // Left lit facet
            ctx.fillStyle = 'rgba(224, 242, 254, 0.82)';
            ctx.beginPath();
            ctx.moveTo(0, -hCur);
            ctx.lineTo(-wCur, 0);
            ctx.lineTo(0, wCur * 0.35);
            ctx.closePath();
            ctx.fill();

            // Right cyan facet
            ctx.fillStyle = 'rgba(34, 211, 238, 0.74)';
            ctx.beginPath();
            ctx.moveTo(0, -hCur);
            ctx.lineTo(wCur, 0);
            ctx.lineTo(0, wCur * 0.35);
            ctx.closePath();
            ctx.fill();

            // Crisp white specular edge
            ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * holdShimmer})`;
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(-wCur, 0);
            ctx.lineTo(0, -hCur);
            ctx.lineTo(wCur, 0);
            ctx.moveTo(0, -hCur);
            ctx.lineTo(0, wCur * 0.35);
            ctx.stroke();

            ctx.restore();
          }

          // Twinkling diamond star on crystallized card
          drawCenteredSprite(ctx, atlas.whiteStar, cs.cx, cs.cy - 18, 34 * growT, 0.85 * holdShimmer, elapsed * 0.005);
        }
      }

      // Shatter burst (76 - 100%)
      if (progress >= 0.76) {
        const shT = clamp01((progress - 0.76) / 0.24);
        const dtSec = shT * 0.42;

        if (progress < 0.82) {
          const flashAlpha = Math.sin(clamp01((progress - 0.76) / 0.06) * Math.PI) * 0.24;
          drawImpactFlash(ctx, w, h, flashAlpha, 'rgba(224, 242, 254, 1)');
        }

        const gravity = 760;
        for (const frag of shatterFragments) {
          const fx = frag.x0 + frag.vx * dtSec;
          const fy = frag.y0 + frag.vy * dtSec + 0.5 * gravity * dtSec * dtSec;
          const rot = frag.rot0 + frag.rotSpeed * dtSec;
          const alpha = 1 - easeInQuad(shT);
          drawCenteredSprite(
            ctx,
            frag.isCrystal ? atlas.frostCrystal : atlas.iceShard,
            fx,
            fy,
            frag.size,
            alpha,
            rot
          );
        }
      }

      ctx.restore();
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};

// ===========================================================================
// 3. SplashLeapCanvas (water_splash, 水溅跃, durationMs = 1400)
// ===========================================================================

export const SplashLeapCanvas: React.FC<SkillCanvasProps> = ({ origin, target, cardRects }) => {
  const durationMs = 1400;

  const canvasRef = useSkillCanvasLoop(origin, target, cardRects, durationMs, () => {
    const rects = cardRects.length > 0 ? cardRects : [target];
    const cardAnchors = getCardAnchors(cardRects, target, 8);

    // Stage 1: Arching water tendrils from origin splash crown
    const crownTendrils = Array.from({ length: 8 }, (_, i) => {
      const side = i - 3.5;
      return {
        ctrlX: origin.x + side * 22,
        ctrlY: origin.y - 68 - (i % 3) * 14,
        endX: origin.x + side * 44,
        endY: origin.y - 10 + (i % 2) * 12,
        width: 3.2 - Math.abs(side) * 0.35,
      };
    });

    // Stage 2: 28 physics-driven glossy teardrop droplets leaping in parabolic bounces
    const droplets = Array.from({ length: 28 }, (_, i) => {
      const dest = cardAnchors[i % cardAnchors.length];
      const delay = (i % 7) * 0.045;
      const midX = lerp(origin.x, dest.x, 0.58) + (((i * 29) % 40) - 20);
      const midY = Math.max(origin.y, dest.y) + 12;
      const apex1 = Math.min(origin.y, midY) - (85 + (i % 5) * 22);
      const apex2 = Math.min(midY, dest.y) - (55 + (i % 4) * 16);
      return {
        dest,
        midX,
        midY,
        apex1,
        apex2,
        delay,
        size: 24 + (i % 4) * 5,
      };
    });

    // Stage 2 & 3: Iridescent aqua bubbles
    const bubbles = Array.from({ length: 24 }, (_, i) => {
      const anchor = cardAnchors[i % cardAnchors.length];
      return {
        x0: lerp(origin.x, anchor.x, 0.3 + (i % 5) * 0.16) + (((i * 37) % 60) - 30),
        y0: anchor.y + (((i * 19) % 40) - 20),
        rise: 48 + (i % 5) * 16,
        swayAmp: 8 + (i % 3) * 5,
        swayFreq: 4 + (i % 4) * 1.4,
        size: 16 + (i % 4) * 6,
        delay: (i % 6) * 0.05,
      };
    });

    // Stage 3: Aqua glints across all cards
    const glints = Array.from({ length: 16 }, (_, i) => {
      const r = rects[i % rects.length];
      return {
        x: r.x + r.width * (0.2 + ((i * 31) % 60) / 100),
        y: r.y + r.height * (0.2 + ((i * 47) % 60) / 100),
        size: 22 + (i % 3) * 7,
        phase: (i % 5) * 0.11,
      };
    });

    return (ctx, progress, _elapsed, _dt, _w, _h, atlas) => {
      // ---------------------------------------------------------------------
      // STAGE 1 (0 - 24%): Aqua puddle ripple & curved liquid splash crown
      // ---------------------------------------------------------------------
      if (progress <= 0.28) {
        const t1 = clamp01(progress / 0.24);
        const fade = progress > 0.22 ? 1 - clamp01((progress - 0.22) / 0.06) : 1;

        // Concentric puddle ripples under origin
        for (let rIdx = 0; rIdx < 3; rIdx++) {
          const rt = clamp01((t1 - rIdx * 0.18) / 0.82);
          if (rt <= 0) continue;
          ctx.save();
          ctx.globalAlpha = clamp01((1 - rt) * 0.85 * fade);
          ctx.strokeStyle = rIdx === 0 ? '#E0F2FE' : '#38BDF8';
          ctx.lineWidth = lerp(4, 1.2, rt);
          ctx.beginPath();
          ctx.ellipse(
            origin.x,
            origin.y + 10,
            lerp(18, 86, easeOutCubic(rt)),
            lerp(7, 28, easeOutCubic(rt)),
            0,
            0,
            Math.PI * 2
          );
          ctx.stroke();
          ctx.restore();
        }

        // Splash crown plumes
        const crownPop = Math.sin(t1 * Math.PI);
        for (let cIdx = -2; cIdx <= 2; cIdx++) {
          const cx = origin.x + cIdx * 18 * easeOutCubic(t1);
          const cy = origin.y - (26 - Math.abs(cIdx) * 6) * crownPop;
          drawCenteredSprite(ctx, atlas.splashPlume, cx, cy, 52 + (2 - Math.abs(cIdx)) * 8, 0.85 * fade, cIdx * 0.25);
        }

        // Arching water tendrils
        ctx.save();
        ctx.lineCap = 'round';
        for (const td of crownTendrils) {
          const pts: Point[] = [];
          const maxS = Math.max(2, Math.floor(10 * easeOutCubic(t1)));
          for (let s = 0; s <= maxS; s++) {
            pts.push(
              evalQuadBezier(
                origin,
                { x: td.ctrlX, y: td.ctrlY },
                { x: td.endX, y: td.endY },
                s / 10
              )
            );
          }
          ctx.globalAlpha = clamp01(0.85 * fade);
          ctx.strokeStyle = '#38BDF8';
          ctx.lineWidth = td.width;
          drawPolyline(ctx, pts);

          ctx.globalAlpha = clamp01(0.75 * fade);
          ctx.strokeStyle = '#E0F2FE';
          ctx.lineWidth = td.width * 0.45;
          drawPolyline(ctx, pts);
        }
        ctx.restore();
      }

      // ---------------------------------------------------------------------
      // STAGE 2 (16 - 72%): Parabolic bouncing water droplets & bubbles
      // ---------------------------------------------------------------------
      if (progress >= 0.16 && progress <= 0.76) {
        const t2 = clamp01((progress - 0.16) / 0.56);

        for (const d of droplets) {
          const dt = clamp01((t2 - d.delay) / (1 - d.delay));
          if (dt <= 0 || dt >= 1) continue;

          // Two-hop parabolic bounce: hop 1 (0..0.58) -> hop 2 (0.58..1.0)
          const evalPos = (u: number): Point => {
            if (u < 0.58) {
              const h = u / 0.58;
              const x = lerp(origin.x, d.midX, h);
              const baseLine = lerp(origin.y, d.midY, h);
              const y = baseLine - Math.sin(h * Math.PI) * (baseLine - d.apex1);
              return { x, y };
            }
            const h = (u - 0.58) / 0.42;
            const x = lerp(d.midX, d.dest.x, h);
            const baseLine = lerp(d.midY, d.dest.y, h);
            const y = baseLine - Math.sin(h * Math.PI) * (baseLine - d.apex2);
            return { x, y };
          };

          const cur = evalPos(dt);
          const prev = evalPos(Math.max(0, dt - 0.035));
          const vx = cur.x - prev.x;
          const vy = cur.y - prev.y;
          const velAngle = Math.atan2(vy, vx);
          const alpha = Math.sin(dt * Math.PI) * 0.95;

          // Trailing water streak
          ctx.save();
          ctx.globalAlpha = clamp01(alpha * 0.72);
          ctx.strokeStyle = '#7DD3FC';
          ctx.lineWidth = 3;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(prev.x, prev.y);
          ctx.lineTo(cur.x, cur.y);
          ctx.stroke();
          ctx.restore();

          // Glossy teardrop sprite oriented along velocity vector (+X)
          drawCenteredSprite(ctx, atlas.waterDroplet, cur.x, cur.y, d.size, alpha, velAngle);

          // Mini bounce ring at mid-bounce
          if (dt > 0.55 && dt < 0.72) {
            const bt = (dt - 0.55) / 0.17;
            ctx.save();
            ctx.globalAlpha = clamp01((1 - bt) * 0.65);
            ctx.strokeStyle = '#BAE6FD';
            ctx.lineWidth = 1.8;
            ctx.beginPath();
            ctx.ellipse(d.midX, d.midY, lerp(6, 22, bt), lerp(3, 9, bt), 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
          }
        }
      }

      // ---------------------------------------------------------------------
      // STAGE 3 (48 - 100%): Ripples, foamy splash plumes, rising bubbles & glints
      // ---------------------------------------------------------------------
      if (progress >= 0.48) {
        const t3 = clamp01((progress - 0.48) / 0.52);

        // Concentric water-ripple rings & foamy splash plumes on every cardRect
        for (let i = 0; i < rects.length; i++) {
          const r = rects[i];
          const cx = r.x + r.width * 0.5;
          const cy = r.y + r.height * 0.52;
          const maxRad = Math.max(r.width, r.height) * 0.55;

          for (let ringIdx = 0; ringIdx < 2; ringIdx++) {
            const rt = clamp01((t3 - ringIdx * 0.16 - (i % 3) * 0.04) / 0.78);
            if (rt <= 0) continue;
            ctx.save();
            ctx.globalAlpha = clamp01((1 - rt) * 0.82);
            ctx.strokeStyle = ringIdx === 0 ? '#38BDF8' : '#E0F2FE';
            ctx.lineWidth = lerp(4.2, 1.1, rt);
            ctx.beginPath();
            ctx.ellipse(
              cx,
              cy,
              lerp(maxRad * 0.25, maxRad * 1.15, easeOutCubic(rt)),
              lerp(maxRad * 0.16, maxRad * 0.76, easeOutCubic(rt)),
              0,
              0,
              Math.PI * 2
            );
            ctx.stroke();
            ctx.restore();
          }

          // Foamy splashPlume burst
          const plumeT = clamp01(t3 / 0.65);
          if (plumeT < 1) {
            drawCenteredSprite(
              ctx,
              atlas.splashPlume,
              cx,
              cy - 10 * plumeT,
              maxRad * (0.7 + plumeT * 0.65),
              Math.sin(plumeT * Math.PI) * 0.85,
              i * 0.8 + plumeT * 0.5
            );
          }
        }

        // Gently rising iridescent aquaBubbles
        for (const b of bubbles) {
          const bt = clamp01((t3 - b.delay) / (1 - b.delay));
          if (bt <= 0) continue;
          const bx = b.x0 + Math.sin(bt * b.swayFreq) * b.swayAmp;
          const by = b.y0 - b.rise * easeOutQuad(bt);
          const alpha = Math.sin(bt * Math.PI) * 0.92;
          drawCenteredSprite(ctx, atlas.aquaBubble, bx, by, b.size * (0.8 + bt * 0.3), alpha);
        }

        // Bright aqua glints across all cards
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (let i = 0; i < glints.length; i++) {
          const g = glints[i];
          const gt = clamp01((t3 - g.phase) / 0.55);
          if (gt <= 0 || gt >= 1) continue;
          const alpha = Math.sin(gt * Math.PI) * 0.95;
          drawCenteredSprite(
            ctx,
            i % 2 === 0 ? atlas.cyanStar : atlas.whiteStar,
            g.x,
            g.y,
            g.size * (0.6 + 0.5 * Math.sin(gt * Math.PI)),
            alpha,
            gt * 2.2
          );
        }
        ctx.restore();
      }
    };
  });

  return <CanvasElement canvasRef={canvasRef} />;
};
