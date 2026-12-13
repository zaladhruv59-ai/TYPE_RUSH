import type { EngineProfileId } from '../types/game';

export interface EngineProfileTuning {
  baseHz: number;
  maxHz: number;
  harm2Ratio: number;
  harm3Ratio: number;
  subRatio: number;
  filterBaseHz: number;
  filterMaxHz: number;
  turboGain: number;
  mguWhineGain: number;
  drive: number;
  idleLopeHz: number;
}

export const ENGINE_PROFILES: Record<EngineProfileId, EngineProfileTuning> = {
  'gt3-v8': {
    baseHz: 46,
    maxHz: 215,
    harm2Ratio: 1.5,
    harm3Ratio: 2.0,
    subRatio: 0.5,
    filterBaseHz: 320,
    filterMaxHz: 1950,
    turboGain: 0.08,
    mguWhineGain: 0.0,
    drive: 16,
    idleLopeHz: 9.5,
  },
  'formula-v10': {
    baseHz: 74,
    maxHz: 375,
    harm2Ratio: 2.0,
    harm3Ratio: 3.0,
    subRatio: 0.5,
    filterBaseHz: 520,
    filterMaxHz: 3400,
    turboGain: 0.04,
    mguWhineGain: 0.02,
    drive: 20,
    idleLopeHz: 14.0,
  },
  'lmp-hybrid': {
    baseHz: 54,
    maxHz: 268,
    harm2Ratio: 1.5,
    harm3Ratio: 2.5,
    subRatio: 0.5,
    filterBaseHz: 380,
    filterMaxHz: 2450,
    turboGain: 0.11,
    mguWhineGain: 0.085,
    drive: 15,
    idleLopeHz: 11.2,
  },
  'hypercar-v12': {
    baseHz: 62,
    maxHz: 320,
    harm2Ratio: 1.5,
    harm3Ratio: 2.25,
    subRatio: 0.5,
    filterBaseHz: 440,
    filterMaxHz: 2900,
    turboGain: 0.06,
    mguWhineGain: 0.0,
    drive: 18,
    idleLopeHz: 12.6,
  },
};

export interface EngineTelemetryInput {
  profileId: EngineProfileId;
  speedKmh: number;
  throttle: number;
  engineRpm?: number;
  accelerationKmhPerSec?: number;
  gear?: number;
  steerAngle?: number;
}

export interface EngineAudioParams {
  rpmNorm: number;
  speedNorm: number;
  activeGear: number;
  mainHz: number;
  harm2Hz: number;
  harm3Hz: number;
  subHz: number;
  filterCutoffHz: number;
  filterQ: number;
  engineGain: number;
  idleLopeDepth: number;
  turboHz: number;
  turboGain: number;
  mguHz: number;
  mguGain: number;
  tyreHz: number;
  tyreGain: number;
  windHz: number;
  windGain: number;
  squealHz: number;
  squealGain: number;
  shouldExhaustPop: boolean;
}

export function computeEngineAudioParams(input: EngineTelemetryInput): EngineAudioParams {
  const tuning = ENGINE_PROFILES[input.profileId] || ENGINE_PROFILES['gt3-v8'];
  const clampedSpeed = Math.max(0, Math.min(350, input.speedKmh));
  const speedNorm = clampedSpeed / 310;
  const clampedThrottle = Math.max(0, Math.min(1, input.throttle));
  const accel = input.accelerationKmhPerSec ?? 0;
  const steerAngle = input.steerAngle ?? 0;

  const rpmNorm =
    typeof input.engineRpm === 'number'
      ? Math.max(0, Math.min(1, (input.engineRpm - 950) / 7600))
      : Math.max(0, Math.min(1, speedNorm * 0.85 + clampedThrottle * 0.18));

  const activeGear =
    typeof input.gear === 'number'
      ? Math.max(1, Math.min(6, Math.round(input.gear)))
      : Math.max(1, Math.min(6, Math.ceil(Math.max(1, clampedSpeed) / 54)));

  const basePitch = tuning.baseHz + (tuning.maxHz - tuning.baseHz) * Math.pow(rpmNorm, 0.92);
  const loadHarmonic = 1 + clampedThrottle * 0.04;

  const filterCutoffHz =
    tuning.filterBaseHz +
    (tuning.filterMaxHz - tuning.filterBaseHz) * (rpmNorm * 0.68 + clampedThrottle * 0.32);
  const filterQ = 2.2 + clampedThrottle * 2.1;
  const engineGain = 0.11 + clampedThrottle * 0.11 + rpmNorm * 0.08;

  // Authentic motorsport idle cam lope fades out smoothly once rolling above ~18 km/h
  const idleFactor = Math.max(0, 1 - clampedSpeed / 22) * Math.max(0, 1 - clampedThrottle * 1.4);
  const idleLopeDepth = idleFactor * 0.032;

  const boost = Math.max(0, Math.min(1, clampedThrottle * 0.7 + Math.max(0, accel) / 90));
  const turboHz = 1150 + rpmNorm * 2400 + boost * 850;
  const turboGain = tuning.turboGain * boost * rpmNorm;

  const mguHz = 340 + speedNorm * 1280;
  const mguGain = tuning.mguWhineGain * speedNorm * (0.4 + clampedThrottle * 0.6);

  const tyreHz = 150 + speedNorm * 560;
  const tyreGain = clampedSpeed > 8 ? Math.min(0.18, speedNorm * 0.19) : 0.0001;

  const windFactor = Math.max(0, (clampedSpeed - 85) / 225);
  const windHz = 380 + windFactor * 920;
  const windGain = Math.max(0.0001, windFactor * windFactor * 0.22);

  const hardBrake = Math.max(0, (-accel - 30) / 45);
  const hardCorner = Math.max(0, (Math.abs(steerAngle) - 0.16) / 0.18) * Math.min(1, clampedSpeed / 140);
  const squealIntensity = Math.min(1, Math.max(hardBrake, hardCorner));
  const squealHz = 1320 + squealIntensity * 420;
  const squealGain = squealIntensity > 0.08 ? squealIntensity * 0.085 : 0.0001;

  const shouldExhaustPop = accel < -20 && rpmNorm > 0.45 && clampedThrottle < 0.22;

  return {
    rpmNorm,
    speedNorm,
    activeGear,
    mainHz: basePitch * loadHarmonic,
    harm2Hz: basePitch * tuning.harm2Ratio,
    harm3Hz: basePitch * tuning.harm3Ratio,
    subHz: basePitch * tuning.subRatio,
    filterCutoffHz,
    filterQ,
    engineGain,
    idleLopeDepth,
    turboHz,
    turboGain,
    mguHz,
    mguGain,
    tyreHz,
    tyreGain,
    windHz,
    windGain,
    squealHz,
    squealGain,
    shouldExhaustPop,
  };
}
