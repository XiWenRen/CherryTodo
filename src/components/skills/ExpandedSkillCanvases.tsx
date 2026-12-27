import type React from 'react';
import type { SkillCanvasProps } from './skillVfxPrimitives';
import { DragonMeteorCanvas } from './rebuilt/DragonMeteorCanvas';
import { HyperBeamCanvas } from './rebuilt/HyperBeamCanvas';
import { AirSlashCanvas } from './rebuilt/AirSlashCanvas';
import { IceBeamCanvas } from './rebuilt/IceBeamCanvas';
import { MoonblastCanvas } from './rebuilt/MoonblastCanvas';
import { DarkPulseCanvas } from './rebuilt/DarkPulseCanvas';
import { ShadowBallCanvas } from './rebuilt/ShadowBallCanvas';
import { AuraSphereCanvas } from './rebuilt/AuraSphereCanvas';
import { PsystrikeCanvas } from './rebuilt/PsystrikeCanvas';
import { DragonAscentCanvas } from './rebuilt/DragonAscentCanvas';
import { AeroblastCanvas } from './rebuilt/AeroblastCanvas';
import { GenesisSupernovaCanvas } from './rebuilt/GenesisSupernovaCanvas';
import { VCreateCanvas } from './rebuilt/VCreateCanvas';
import { SeedFlareCanvas } from './rebuilt/SeedFlareCanvas';
import { DoomDesireCanvas } from './rebuilt/DoomDesireCanvas';
import { RelicSongCanvas } from './rebuilt/RelicSongCanvas';
import { StoneEdgeCanvas } from './rebuilt/StoneEdgeCanvas';
import { MeteorMashCanvas } from './rebuilt/MeteorMashCanvas';
import { EarthquakeCanvas } from './rebuilt/EarthquakeCanvas';
import { BlizzardCanvas } from './rebuilt/BlizzardCanvas';
import { ThunderCanvas } from './rebuilt/ThunderCanvas';
import { FlareBlitzCanvas } from './rebuilt/FlareBlitzCanvas';
import { SurfCanvas } from './rebuilt/SurfCanvas';
import { NightSlashCanvas } from './rebuilt/NightSlashCanvas';
import { WillOWispCanvas } from './rebuilt/WillOWispCanvas';
import { TransformBurstCanvas } from './rebuilt/TransformBurstCanvas';
import { PayDayCanvas } from './rebuilt/PayDayCanvas';
import { GigaImpactCanvas } from './rebuilt/GigaImpactCanvas';
import { TwisterCanvas } from './rebuilt/TwisterCanvas';
import { DragonBreathCanvas } from './rebuilt/DragonBreathCanvas';
import { SplashLeapCanvas } from './rebuilt/SplashLeapCanvas';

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
  ShadowBallCanvas,
  NightSlashCanvas,
  WillOWispCanvas,
  TransformBurstCanvas,
  AuraSphereCanvas,
  StoneEdgeCanvas,
  MeteorMashCanvas,
  EarthquakeCanvas,
  BlizzardCanvas,
  ThunderCanvas,
  FlareBlitzCanvas,
  SurfCanvas,
  PsystrikeCanvas,
  GenesisSupernovaCanvas,
  DragonAscentCanvas,
  AeroblastCanvas,
  VCreateCanvas,
  SeedFlareCanvas,
  DoomDesireCanvas,
  RelicSongCanvas,
  PayDayCanvas,
  GigaImpactCanvas,
};

export const EXPANDED_SKILL_CANVAS_MAP: Record<string, React.ComponentType<SkillCanvasProps>> = {
  // Existing 9 expanded skills
  dragon_low: TwisterCanvas,
  dragon_mid: DragonBreathCanvas,
  dragon_high: DragonMeteorCanvas,
  water_splash: SplashLeapCanvas,
  hyper_beam: HyperBeamCanvas,
  dark_high: DarkPulseCanvas,
  ice_high: IceBeamCanvas,
  fairy_high: MoonblastCanvas,
  flying_high: AirSlashCanvas,
  // Ghost & Dark + Will-O-Wisp + Transform
  ghost_shadowball: ShadowBallCanvas,
  dark_nightslash: NightSlashCanvas,
  fire_willowisp: WillOWispCanvas,
  normal_transform: TransformBurstCanvas,
  // Fighting, Rock, Steel, Ground
  fighting_aurasphere: AuraSphereCanvas,
  rock_stoneedge: StoneEdgeCanvas,
  steel_meteormash: MeteorMashCanvas,
  ground_earthquake: EarthquakeCanvas,
  // Elemental Legendaries
  ice_blizzard: BlizzardCanvas,
  electric_thunder: ThunderCanvas,
  fire_flareblitz: FlareBlitzCanvas,
  water_surf: SurfCanvas,
  // Mythic & Signature Moves
  psychic_psystrike: PsystrikeCanvas,
  psychic_genesis: GenesisSupernovaCanvas,
  dragon_ascent: DragonAscentCanvas,
  flying_aeroblast: AeroblastCanvas,
  fire_vcreate: VCreateCanvas,
  grass_seedflare: SeedFlareCanvas,
  steel_doomdesire: DoomDesireCanvas,
  sound_relicsong: RelicSongCanvas,
  normal_payday: PayDayCanvas,
  normal_gigaimpact: GigaImpactCanvas,
};
