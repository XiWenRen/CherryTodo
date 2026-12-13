import type React from 'react';
import type { SkillCanvasProps } from './skillVfxPrimitives';
import { TwisterCanvas, DragonBreathCanvas, DragonMeteorCanvas } from './DragonSkillsCanvas';
import { HyperBeamCanvas, IceBeamCanvas, SplashLeapCanvas } from './BeamAndWaterSkillsCanvas';
import { AirSlashCanvas, MoonblastCanvas, DarkPulseCanvas } from './MysticAndWindSkillsCanvas';

export {
  TwisterCanvas,
  DragonBreathCanvas,
  DragonMeteorCanvas,
  HyperBeamCanvas,
  IceBeamCanvas,
  SplashLeapCanvas,
  AirSlashCanvas,
  MoonblastCanvas,
  DarkPulseCanvas,
};

export const EXPANDED_SKILL_CANVAS_MAP: Record<string, React.ComponentType<SkillCanvasProps>> = {
  dragon_low: TwisterCanvas,
  dragon_mid: DragonBreathCanvas,
  dragon_high: DragonMeteorCanvas,
  water_splash: SplashLeapCanvas,
  hyper_beam: HyperBeamCanvas,
  dark_high: DarkPulseCanvas,
  ice_high: IceBeamCanvas,
  fairy_high: MoonblastCanvas,
  flying_high: AirSlashCanvas,
};
