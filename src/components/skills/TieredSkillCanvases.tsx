import type React from 'react';
import { ElectricShockCanvas } from './rebuilt/ElectricShockCanvas';
import { ElectroBallCanvas } from './rebuilt/ElectroBallCanvas';
import { FireEmberCanvas } from './rebuilt/FireEmberCanvas';
import { FlamethrowerCanvas } from './rebuilt/FlamethrowerCanvas';
import { VineWhipCanvas } from './rebuilt/VineWhipCanvas';
import { SolarBeamCanvas } from './rebuilt/SolarBeamCanvas';
import { WaterGunCanvas } from './rebuilt/WaterGunCanvas';
import { WaterPulseCanvas } from './rebuilt/WaterPulseCanvas';
import { QuickAttackCanvas } from './rebuilt/QuickAttackCanvas';
import { ConfusionCanvas } from './rebuilt/ConfusionCanvas';

export interface RectBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface SkillCanvasProps {
  origin: { x: number; y: number };
  target: RectBox;
  cardRects: RectBox[];
  durationMs?: number;
}

export {
  ElectricShockCanvas,
  ElectroBallCanvas,
  FireEmberCanvas,
  FlamethrowerCanvas,
  VineWhipCanvas,
  SolarBeamCanvas,
  WaterGunCanvas,
  WaterPulseCanvas,
  QuickAttackCanvas,
  ConfusionCanvas,
};

export const TIERED_SKILL_CANVAS_MAP: Record<string, React.ComponentType<SkillCanvasProps>> = {
  electric_low: ElectricShockCanvas,
  electric_mid: ElectroBallCanvas,
  fire_low: FireEmberCanvas,
  fire_mid: FlamethrowerCanvas,
  grass_low: VineWhipCanvas,
  grass_high: SolarBeamCanvas,
  water_low: WaterGunCanvas,
  water_mid: WaterPulseCanvas,
  normal_low: QuickAttackCanvas,
  psychic_low: ConfusionCanvas,
};
