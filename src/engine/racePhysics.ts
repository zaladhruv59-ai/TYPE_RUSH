import type {
  AIDifficulty,
  CarDecalId,
  CarModelId,
  RacerState,
  TypingMetrics,
  WheelStyleId,
} from '../types/game';
import { AI_OPPONENT_ROSTER } from '../data/cars';

export const DIFFICULTY_RANGES: Record<
  AIDifficulty,
  { minWpm: number; maxWpm: number; minAcc: number; maxAcc: number; label: string }
> = {
  beginner: { minWpm: 20, maxWpm: 35, minAcc: 86, maxAcc: 95, label: 'Beginner (20–35 WPM)' },
  intermediate: { minWpm: 35, maxWpm: 55, minAcc: 90, maxAcc: 97, label: 'Intermediate (35–55 WPM)' },
  advanced: { minWpm: 55, maxWpm: 75, minAcc: 93, maxAcc: 98.5, label: 'Advanced (55–75 WPM)' },
  expert: { minWpm: 75, maxWpm: 100, minAcc: 95, maxAcc: 99.5, label: 'Expert (75–100 WPM)' },
};

export interface PerformanceResult {
  effectivePerformance: number; // 0..1.35
  targetSpeedKmh: number; // 0..335
}

export interface VehiclePhysicsInput {
  speedKmh: number;
  throttle: number;
  accelerationKmhPerSec: number;
  engineRpm: number;
  gear: number;
}

export interface VehiclePhysicsOutput extends VehiclePhysicsInput {
  pitchAngle: number;
}

const WHEEL_RADIUS_M = 0.36;
const PHYSICS_SUBSTEP_SEC = 1 / 120;
const GEAR_THRESHOLDS_KMH = [0, 62, 112, 162, 212, 265, 340];

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / Math.max(1e-6, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Core TYPE RUSH speed formula:
 * EffectivePerformance = NormalizedWPM * AccuracyMultiplier * ErrorPenaltyFactor
 * Continuous, strictly monotonic mapping passing smoothly through (0 WPM -> 0 km/h)
 * with zero step discontinuities at low WPM.
 */
export function computeTypingPerformance(
  currentWpm: number,
  accuracy: number,
  recentErrorPenalty = 0
): PerformanceResult {
  const safeWpm = clamp(currentWpm, 0, 200);
  const safeAcc = clamp(accuracy, 0, 100);

  // Normalize WPM where 100 WPM = 1.0 performance baseline, scaling smoothly beyond 100 WPM
  const normalizedWpm =
    safeWpm <= 100
      ? safeWpm / 100
      : 1.0 + Math.min(0.35, ((safeWpm - 100) / 100) * 0.45);

  // Accuracy multiplier: 100% -> 1.0, 90% -> 0.85, 70% -> 0.56, <50% -> 0.35
  const accuracyMultiplier =
    safeAcc >= 95
      ? 0.94 + ((safeAcc - 95) / 5) * 0.06
      : Math.max(0.32, 0.32 + ((safeAcc / 95) ** 1.35) * 0.62);

  // Recent mistake penalty gently reduces momentum without jarring velocity drops
  const errorFactor = Math.max(0.65, 1 - recentErrorPenalty * 0.35);

  const effectivePerformance = normalizedWpm * accuracyMultiplier * errorFactor;

  // Smooth power-law speed curve from 0 km/h to 335 km/h:
  // 0 WPM -> 0 km/h | 20 WPM -> ~84 km/h | 40 WPM -> ~144 km/h | 80 WPM -> ~248 km/h | 100 WPM -> ~295 km/h
  const targetSpeedKmh =
    effectivePerformance <= 0.0005
      ? 0
      : Math.min(335, 295 * Math.pow(effectivePerformance, 0.78));

  return { effectivePerformance, targetSpeedKmh };
}

/**
 * Frame-rate-independent longitudinal vehicle dynamics integrator.
 * Uses fixed 120Hz internal sub-stepping for identical acceleration/coasting curves at any FPS,
 * smooth throttle ramp/release, speed-dependent torque curve, aerodynamic drag (v^2),
 * engine braking, rolling resistance, jerk-limited acceleration, and 6-speed RPM response.
 */
export function stepVehiclePhysics(
  state: VehiclePhysicsInput,
  targetSpeedKmh: number,
  throttleDemand: number,
  dt: number
): VehiclePhysicsOutput {
  const totalDt = clamp(dt, 0, 0.1);
  let speed = Math.max(0, state.speedKmh);
  let throttle = clamp(state.throttle, 0, 1);
  let accel = Number.isFinite(state.accelerationKmhPerSec) ? state.accelerationKmhPerSec : 0;
  let rpm = clamp(state.engineRpm || 950, 900, 8600);
  let gear = clamp(Math.round(state.gear || 1), 1, 6);

  const safeTarget = clamp(targetSpeedKmh, 0, 335);
  const safeDemand = clamp(throttleDemand, 0, 1);

  if (totalDt <= 0) {
    return {
      speedKmh: speed,
      throttle,
      accelerationKmhPerSec: accel,
      engineRpm: rpm,
      gear,
      pitchAngle: clamp(-accel * 0.00042, -0.028, 0.032),
    };
  }

  const steps = Math.max(1, Math.ceil(totalDt / PHYSICS_SUBSTEP_SEC));
  const h = totalDt / steps;

  for (let s = 0; s < steps; s++) {
    const speedDelta = safeTarget - speed;

    // 1. Smooth throttle pedal response (gradual ramp up, gradual release when typing stops)
    let desiredThrottle = 0;
    if (safeDemand > 0.01 && safeTarget > 0.5) {
      if (speedDelta > 0.5) {
        desiredThrottle = clamp(safeDemand * clamp(speedDelta / 32, 0.38, 1), 0, 1);
      } else if (speedDelta >= -2.5) {
        // Light maintenance throttle to hold cruising speed cleanly
        desiredThrottle = safeDemand * clamp(0.16 + (speed / 335) * 0.42, 0.14, 0.58);
      } else {
        // Switching from high WPM to lower WPM -> lift off throttle smoothly
        desiredThrottle = 0;
      }
    }

    const throttleLambda = desiredThrottle > throttle ? 6.2 : 4.6;
    throttle += (desiredThrottle - throttle) * (1 - Math.exp(-throttleLambda * h));

    // 2. Realistic torque curve + aerodynamic drag + engine braking + rolling resistance
    const speedRatio = clamp(speed / 335, 0, 1);
    const torqueCurve = 1.0 - 0.55 * Math.pow(speedRatio, 1.3);
    // Higher WPM produces stronger acceleration response; lower WPM produces gentler pull
    const wpmPowerScale = 0.5 + 0.78 * clamp(safeTarget / 245, 0, 1);

    let desiredAccel = 0;
    if (speedDelta > 0.05 && safeTarget > 0.5) {
      // Smooth asymptotic S-approach toward target speed (zero sharp corner on arrival)
      const gapCurve = 1 - Math.exp(-speedDelta / 38);
      const effectiveThrottle = Math.max(throttle, safeDemand * 0.22);
      const driveAccel = (14 + 84 * effectiveThrottle * torqueCurve * wpmPowerScale) * gapCurve;
      desiredAccel = driveAccel;
    } else if (speed > 0.01) {
      // Natural aerodynamic drag (proportional to v^2) + engine braking + tire rolling resistance
      const aeroDrag = 0.00054 * speed * speed;
      const engineBraking = 0.22 * speed;
      const rollingDrag = 10.5 * Math.min(1, speed / 8);
      const totalNaturalDecel = aeroDrag + engineBraking + rollingDrag;

      if (safeTarget <= 0.5) {
        // Typing stopped: full natural coast-down to a smooth stop
        desiredAccel = -totalNaturalDecel;
      } else {
        // Slowing down to a lower typing WPM: smooth asymptotic deceleration to new cruise speed
        const excess = Math.max(0, speed - safeTarget);
        const decelCurve = 1 - Math.exp(-excess / 34);
        desiredAccel = -Math.max(12, totalNaturalDecel * 1.15) * decelCurve;
      }
    }

    // 3. Smooth jerk-limited acceleration integration (prevents sudden velocity kinks)
    const accelLambda = desiredAccel >= accel ? 9.2 : 7.8;
    accel += (desiredAccel - accel) * (1 - Math.exp(-accelLambda * h));

    speed = clamp(speed + accel * h, 0, 340);

    // Cleanly settle near zero when coasting to rest
    if (safeTarget <= 0.5 && speed < 0.18 && accel <= 0) {
      speed = 0;
      accel *= Math.exp(-12 * h);
      if (Math.abs(accel) < 0.05) accel = 0;
    }

    // 4. 6-speed gearbox & smoothly damped engine RPM
    let nextGear = 1;
    for (let g = 1; g <= 6; g++) {
      if (speed >= GEAR_THRESHOLDS_KMH[g - 1]) {
        nextGear = g;
      }
    }
    gear = nextGear;
    const gearMin = GEAR_THRESHOLDS_KMH[gear - 1];
    const gearMax = GEAR_THRESHOLDS_KMH[gear];
    const inGearRatio = clamp((speed - gearMin) / Math.max(1, gearMax - gearMin), 0, 1);
    const targetRpm =
      speed < 1.5
        ? 950 + throttle * 1800
        : 2200 + inGearRatio * 5550 + throttle * 650;
    rpm += (targetRpm - rpm) * (1 - Math.exp(-10.5 * h));
  }

  // Chassis squat/dive pitch: slight nose lift on acceleration, subtle nose dive on deceleration
  const pitchAngle = clamp(-accel * 0.00042, -0.028, 0.032);

  return {
    speedKmh: speed,
    throttle,
    accelerationKmhPerSec: accel,
    engineRpm: rpm,
    gear,
    pitchAngle,
  };
}

/**
 * Backward-compatible smooth acceleration / deceleration speed step helper.
 */
export function stepCarSpeed(
  currentSpeedKmh: number,
  targetSpeedKmh: number,
  dt: number
): number {
  const demand = targetSpeedKmh > 0.5 ? 1 : 0;
  const out = stepVehiclePhysics(
    {
      speedKmh: currentSpeedKmh,
      throttle: demand * 0.7,
      accelerationKmhPerSec: 0,
      engineRpm: 1800,
      gear: 1,
    },
    targetSpeedKmh,
    demand,
    dt
  );
  return out.speedKmh;
}

/**
 * Calibrate display km/h (0..335 motorsport speedometer) to track-space meters/sec so that
 * typing the full paragraph at steady pace crosses the checkered finish line naturally.
 */
export function computeTrackSpeedScale(totalDistanceM: number, targetCharCount: number): number {
  const refPerf = computeTypingPerformance(60, 98, 0);
  const refDisplayMps = Math.max(10, refPerf.targetSpeedKmh / 3.6);
  // At 60 WPM (= 1 word/sec = 5 chars/sec), paragraph duration in seconds equals targetCharCount / 5
  const refDurationSec = Math.max(10, targetCharCount / 5);
  const refTrackMps = totalDistanceM / refDurationSec;
  return clamp(refTrackMps / refDisplayMps, 0.34, 1.55);
}

/**
 * Create the 8-car starting grid (1 human player + 7 AI opponents), or 1-car solo Time Trial grid.
 */
export function createAIRaceGrid(params: {
  playerName: string;
  playerCarId: CarModelId;
  playerColor: string;
  playerDecalId?: CarDecalId;
  playerWheelStyle?: WheelStyleId;
  playerNumber: number;
  difficulty: AIDifficulty;
  soloTimeTrial?: boolean;
  seed?: number;
}): RacerState[] {
  const range = DIFFICULTY_RANGES[params.difficulty];
  const racers: RacerState[] = [];
  const baseSeed = params.seed ?? 1337;

  const pseudoRand = (i: number) => {
    const x = Math.sin(baseSeed + i * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  // Lane offsets across the 16m-wide track (-5.2 to +5.2)
  const gridLanes = [-4.4, -1.5, 1.5, 4.4, -4.4, -1.5, 1.5, 4.4];

  const playerLane = params.soloTimeTrial ? 0 : gridLanes[1];

  racers.push({
    id: 'player',
    name: params.playerName || 'Driver',
    isPlayer: true,
    isAI: false,
    carId: params.playerCarId,
    color: params.playerColor,
    decalId: params.playerDecalId ?? 'none',
    wheelStyle: params.playerWheelStyle ?? 'alloy-silver',
    racingNumber: params.playerNumber,
    distanceM: 0,
    progress: 0,
    lap: 1,
    speedKmh: 0,
    laneOffset: playerLane,
    targetLaneOffset: playerLane,
    steerAngle: 0,
    wheelRotation: 0,
    currentWpm: 0,
    averageWpm: 0,
    highestWpm: 0,
    accuracy: 100,
    typingProgress: 0,
    position: 1,
    finished: false,
    finishTimeSec: null,
    finishOrder: null,
    throttle: 0,
    accelerationKmhPerSec: 0,
    engineRpm: 950,
    gear: 1,
    smoothedWpm: 0,
    worldSpeedMps: 0,
    pitchAngle: 0,
    rollAngle: 0,
  });

  if (params.soloTimeTrial) {
    return racers;
  }

  // 7 AI opponents with spread base WPMs across the selected difficulty bracket
  const aiWheelPool: WheelStyleId[] = [
    'satin-black',
    'championship-gold',
    'alloy-silver',
    'carbon-orange',
  ];

  AI_OPPONENT_ROSTER.forEach((ai, idx) => {
    const t = idx / (AI_OPPONENT_ROSTER.length - 1);
    const jitter = (pseudoRand(idx + 1) - 0.5) * 4;
    const aiBaseWpm = Math.max(
      16,
      Math.round((range.minWpm + t * (range.maxWpm - range.minWpm) + jitter) * 10) / 10
    );
    const aiBaseAccuracy =
      Math.round((range.minAcc + pseudoRand(idx + 17) * (range.maxAcc - range.minAcc)) * 10) / 10;

    const slot = idx === 0 ? 0 : idx + 1;
    const aiDecalPool: CarDecalId[] = [
      'apex-twin-stripes',
      'none',
      'monza-chevrons',
      'none',
      'gp-heritage',
      'none',
      'checkered-flag',
    ];
    racers.push({
      id: `ai-${idx + 1}`,
      name: ai.name,
      isPlayer: false,
      isAI: true,
      carId: ai.carId,
      color: ai.color,
      decalId: aiDecalPool[idx % aiDecalPool.length],
      wheelStyle: aiWheelPool[idx % aiWheelPool.length],
      racingNumber: ai.racingNumber,
      difficulty: params.difficulty,
      distanceM: 0,
      progress: 0,
      lap: 1,
      speedKmh: 0,
      laneOffset: gridLanes[slot % gridLanes.length],
      targetLaneOffset: gridLanes[slot % gridLanes.length],
      steerAngle: 0,
      wheelRotation: 0,
      currentWpm: 0,
      averageWpm: aiBaseWpm,
      highestWpm: aiBaseWpm,
      accuracy: aiBaseAccuracy,
      typingProgress: 0,
      position: slot + 1,
      finished: false,
      finishTimeSec: null,
      finishOrder: null,
      throttle: 0,
      accelerationKmhPerSec: 0,
      engineRpm: 950,
      gear: 1,
      smoothedWpm: 0,
      worldSpeedMps: 0,
      pitchAngle: 0,
      rollAngle: 0,
      aiBaseWpm,
      aiBaseAccuracy,
      aiPhase: pseudoRand(idx + 41) * Math.PI * 2,
      aiBurstTimer: 2 + pseudoRand(idx + 99) * 4,
      aiCurrentTargetWpm: aiBaseWpm,
    });
  });

  return sortAndRankRacers(racers);
}

/**
 * Advance all 8 racers by dt seconds using purely continuous delta-time vehicle physics.
 *
 * Key physics principles:
 * - Neither the player nor AI cars ever step per typed character or teleport.
 * - Continuous smoothed WPM drives throttle -> torque/drag dynamics -> speedKmh -> worldSpeedMps -> distanceM.
 * - When typing stops, throttle lifts gradually and aerodynamic drag + engine braking coast the car to a gentle stop.
 * - All 7 AI opponents execute the exact same continuous vehicle physics pipeline.
 */
export function stepRaceSimulation(params: {
  racers: RacerState[];
  playerMetrics: TypingMetrics;
  targetCharCount: number;
  totalDistanceM: number;
  totalLaps: number;
  raceElapsedSec: number;
  dt: number;
}): { racers: RacerState[]; playerOvertook: boolean } {
  const {
    racers,
    playerMetrics,
    targetCharCount,
    totalDistanceM,
    totalLaps,
    raceElapsedSec,
    dt,
  } = params;

  const safeDt = clamp(dt, 0, 0.05);
  const prevPlayerPos = racers.find((r) => r.isPlayer)?.position ?? 1;
  const lapLengthM = totalDistanceM / Math.max(1, totalLaps);
  const trackSpeedScale = computeTrackSpeedScale(totalDistanceM, targetCharCount);

  const updated = racers.map((racer) => {
    const next: RacerState = { ...racer };

    if (next.finished) {
      // Smooth cool-down coast past finish line
      const phys = stepVehiclePhysics(
        {
          speedKmh: next.speedKmh,
          throttle: next.throttle ?? 0.2,
          accelerationKmhPerSec: next.accelerationKmhPerSec ?? 0,
          engineRpm: next.engineRpm ?? 2500,
          gear: next.gear ?? 2,
        },
        88,
        0.35,
        safeDt
      );
      next.speedKmh = phys.speedKmh;
      next.throttle = phys.throttle;
      next.accelerationKmhPerSec = phys.accelerationKmhPerSec;
      next.engineRpm = phys.engineRpm;
      next.gear = phys.gear;
      next.pitchAngle = phys.pitchAngle;
      const coastWorldMps = (next.speedKmh / 3.6) * trackSpeedScale;
      next.worldSpeedMps = coastWorldMps;
      next.wheelRotation += (coastWorldMps * safeDt) / WHEEL_RADIUS_M;
      return next;
    }

    if (next.isPlayer) {
      // Continuous non-quantized WPM stream damped smoothly so keystroke bursts never jolt speed
      const rawContinuousWpm =
        typeof playerMetrics.smoothedWpm === 'number'
          ? playerMetrics.smoothedWpm
          : playerMetrics.currentWpm;
      const prevSmoothedWpm = next.smoothedWpm ?? next.currentWpm ?? 0;
      const wpmLambda = rawContinuousWpm >= prevSmoothedWpm ? 5.2 : 4.2;
      const nextSmoothedWpm =
        prevSmoothedWpm + (rawContinuousWpm - prevSmoothedWpm) * (1 - Math.exp(-wpmLambda * safeDt));

      next.smoothedWpm = nextSmoothedWpm < 0.05 && rawContinuousWpm === 0 ? 0 : nextSmoothedWpm;
      next.currentWpm = playerMetrics.currentWpm;
      next.averageWpm = playerMetrics.averageWpm;
      next.highestWpm = playerMetrics.highestWpm;
      next.accuracy = playerMetrics.accuracy;
      next.typingProgress = playerMetrics.completionPct / 100;

      const { targetSpeedKmh } = computeTypingPerformance(
        next.smoothedWpm,
        playerMetrics.accuracy,
        playerMetrics.recentErrorPenalty
      );

      const throttleDemand =
        typeof playerMetrics.typingActivity === 'number'
          ? playerMetrics.typingActivity
          : rawContinuousWpm > 0.5
            ? 1
            : 0;

      const phys = stepVehiclePhysics(
        {
          speedKmh: next.speedKmh,
          throttle: next.throttle ?? 0,
          accelerationKmhPerSec: next.accelerationKmhPerSec ?? 0,
          engineRpm: next.engineRpm ?? 950,
          gear: next.gear ?? 1,
        },
        targetSpeedKmh,
        throttleDemand,
        safeDt
      );

      next.speedKmh = phys.speedKmh;
      next.throttle = phys.throttle;
      next.accelerationKmhPerSec = phys.accelerationKmhPerSec;
      next.engineRpm = phys.engineRpm;
      next.gear = phys.gear;
      next.pitchAngle = phys.pitchAngle;

      // Pure continuous velocity integration (ZERO character-by-character position stepping!)
      const baseWorldMps = (next.speedKmh / 3.6) * trackSpeedScale;
      const typedTargetDistM = next.typingProgress * totalDistanceM;
      const progressDriftM = typedTargetDistM - next.distanceM;

      // Subtle continuous pace calibration keeps physical distance aligned with paragraph progress
      // while NEVER yanking or jumping position when keystrokes arrive or stopping abruptly when idle
      let paceCalibration = clamp(
        1 + progressDriftM / Math.max(140, totalDistanceM * 0.16),
        0.84,
        1.22
      );

      // Hold gently just before the checkered line if text is not yet 100% completed
      if (!playerMetrics.isComplete && next.distanceM > totalDistanceM * 0.985) {
        const remainingRatio = clamp(
          (totalDistanceM * 0.996 - next.distanceM) / (totalDistanceM * 0.011),
          0,
          1
        );
        paceCalibration *= remainingRatio;
      }

      const prevDistM = next.distanceM;
      const worldSpeedMps = baseWorldMps * paceCalibration;
      const distStepM = worldSpeedMps * safeDt;
      next.worldSpeedMps = worldSpeedMps;
      next.distanceM = Math.min(totalDistanceM, prevDistM + distStepM);
      next.wheelRotation += distStepM / WHEEL_RADIUS_M;

      if (playerMetrics.isComplete || next.distanceM >= totalDistanceM) {
        const remainingBeforeStep = Math.max(0, totalDistanceM - prevDistM);
        const crossFrac =
          distStepM > 1e-4 ? clamp(remainingBeforeStep / distStepM, 0, 1) : 1;
        const prevElapsed = Math.max(0, raceElapsedSec - safeDt);
        const exactFinishTime = playerMetrics.isComplete && distStepM <= 1e-4
          ? raceElapsedSec
          : prevElapsed + crossFrac * safeDt;
        next.distanceM = totalDistanceM;
        next.progress = 1;
        next.typingProgress = 1;
        next.finished = true;
        next.finishTimeSec = Math.round(exactFinishTime * 10000) / 10000;
      }
    } else if (next.isAI) {
      // Smooth continuous AI typing WPM simulation (zero discrete rounding steps)
      const baseWpm = next.aiBaseWpm ?? 45;
      const baseAcc = next.aiBaseAccuracy ?? 94;
      const phase = (next.aiPhase ?? 0) + safeDt * 0.85;
      next.aiPhase = phase;

      // Natural organic rhythm waves + smooth surge/breather cycles
      const wave =
        Math.sin(phase * 1.15) * 0.11 +
        Math.cos(phase * 0.48) * 0.08 +
        Math.sin(phase * 0.23 + 1.1) * 0.05;
      // Smooth S-curve launch off the starting grid over first 2.2s
      const launchFactor = smoothstep(0, 2.2, raceElapsedSec);
      const rawAiWpm = Math.max(0, baseWpm * (1 + wave) * launchFactor);

      const prevAiSmoothed = next.smoothedWpm ?? 0;
      const aiSmoothedWpm =
        prevAiSmoothed + (rawAiWpm - prevAiSmoothed) * (1 - Math.exp(-3.4 * safeDt));
      const simAcc = clamp(baseAcc + Math.sin(phase * 1.4) * 1.4, 78, 99.8);

      next.smoothedWpm = aiSmoothedWpm;
      next.currentWpm = Math.round(aiSmoothedWpm);
      next.accuracy = Math.round(simAcc * 10) / 10;
      next.highestWpm = Math.max(next.highestWpm, next.currentWpm);

      // Identical continuous vehicle physics pipeline as the human player
      const { targetSpeedKmh } = computeTypingPerformance(aiSmoothedWpm, simAcc, 0);
      const aiThrottleDemand = clamp(launchFactor * 0.95, 0, 1);

      const phys = stepVehiclePhysics(
        {
          speedKmh: next.speedKmh,
          throttle: next.throttle ?? 0,
          accelerationKmhPerSec: next.accelerationKmhPerSec ?? 0,
          engineRpm: next.engineRpm ?? 950,
          gear: next.gear ?? 1,
        },
        targetSpeedKmh,
        aiThrottleDemand,
        safeDt
      );

      next.speedKmh = phys.speedKmh;
      next.throttle = phys.throttle;
      next.accelerationKmhPerSec = phys.accelerationKmhPerSec;
      next.engineRpm = phys.engineRpm;
      next.gear = phys.gear;
      next.pitchAngle = phys.pitchAngle;

      // Pure continuous velocity-integrated AI distance
      const prevDistM = next.distanceM;
      const worldSpeedMps = (next.speedKmh / 3.6) * trackSpeedScale;
      const distStepM = worldSpeedMps * safeDt;
      next.worldSpeedMps = worldSpeedMps;
      next.distanceM = Math.min(totalDistanceM, prevDistM + distStepM);
      next.typingProgress = Math.min(1, next.distanceM / Math.max(1, totalDistanceM));
      next.wheelRotation += distStepM / WHEEL_RADIUS_M;

      // Compute running average WPM
      if (raceElapsedSec > 0.5) {
        const wordsCompleted = (next.typingProgress * targetCharCount) / 5;
        next.averageWpm = Math.round(wordsCompleted / (raceElapsedSec / 60));
      }

      if (next.distanceM >= totalDistanceM) {
        const remainingBeforeStep = Math.max(0, totalDistanceM - prevDistM);
        const crossFrac =
          distStepM > 1e-4 ? clamp(remainingBeforeStep / distStepM, 0, 1) : 1;
        const prevElapsed = Math.max(0, raceElapsedSec - safeDt);
        const exactFinishTime = prevElapsed + crossFrac * safeDt;
        next.distanceM = totalDistanceM;
        next.progress = 1;
        next.typingProgress = 1;
        next.finished = true;
        next.finishTimeSec = Math.round(exactFinishTime * 10000) / 10000;
      }
    }

    // Update lap & normalized track progress
    next.progress = Math.min(1, next.distanceM / Math.max(1, totalDistanceM));
    next.lap = Math.min(totalLaps, Math.floor(next.distanceM / lapLengthM) + 1);

    return next;
  });

  // Smooth lateral lane-changing & overtaking separation so cars never clip into each other
  for (let i = 0; i < updated.length; i++) {
    const a = updated[i];
    if (a.finished) continue;

    // Check if another car is directly ahead within 12 meters in the same lane
    let blocked = false;
    for (let j = 0; j < updated.length; j++) {
      if (i === j) continue;
      const b = updated[j];
      const dz = b.distanceM - a.distanceM;
      const dx = Math.abs(b.laneOffset - a.laneOffset);
      if (dz > -3.5 && dz < 14 && dx < 2.75 && a.speedKmh > b.speedKmh - 10) {
        blocked = true;
        break;
      }
    }

    if (blocked) {
      // Shift cleanly to an open lane inside [-5.2, 5.2]
      const candidateLanes = [-4.8, -1.6, 1.6, 4.8];
      let bestLane = a.targetLaneOffset;
      let bestClearance = -1;
      for (const lane of candidateLanes) {
        let minDist = 999;
        for (let j = 0; j < updated.length; j++) {
          if (i === j) continue;
          const b = updated[j];
          const dz = Math.abs(b.distanceM - a.distanceM);
          if (dz < 15) {
            minDist = Math.min(minDist, Math.abs(b.laneOffset - lane));
          }
        }
        if (minDist > bestClearance) {
          bestClearance = minDist;
          bestLane = lane;
        }
      }
      a.targetLaneOffset = bestLane;
    }

    // Smooth lateral steering interpolation scaled by vehicle movement so stationary cars don't slide sideways
    const prevLane = a.laneOffset;
    const moveScale = clamp(a.speedKmh / 30, 0.08, 1);
    const damp = 1 - Math.exp(-3.4 * moveScale * safeDt);
    a.laneOffset = prevLane + (a.targetLaneOffset - prevLane) * damp;

    const targetSteer = clamp((a.targetLaneOffset - prevLane) * 0.14 * moveScale, -0.3, 0.3);
    const steerDamp = 1 - Math.exp(-8.5 * safeDt);
    a.steerAngle = a.steerAngle + (targetSteer - a.steerAngle) * steerDamp;
  }

  // Assign deterministic finishOrder to any racers that crossed the line on this tick
  const newlyFinished = updated.filter((r) => r.finished && (r.finishOrder === null || r.finishOrder === undefined));
  if (newlyFinished.length > 0) {
    let maxExistingOrder = 0;
    for (const r of updated) {
      if (typeof r.finishOrder === 'number' && r.finishOrder > maxExistingOrder) {
        maxExistingOrder = r.finishOrder;
      }
    }
    newlyFinished.sort(compareRacersForRanking);
    newlyFinished.forEach((r) => {
      maxExistingOrder += 1;
      r.finishOrder = maxExistingOrder;
    });
  }

  const ranked = sortAndRankRacers(updated);
  const newPlayerPos = ranked.find((r) => r.isPlayer)?.position ?? prevPlayerPos;
  const playerOvertook = newPlayerPos < prevPlayerPos;

  return { racers: ranked, playerOvertook };
}

/**
 * Deterministic comparator for live & final standings:
 * 1. Finishers always rank above non-finishers (ordered by exact finishTimeSec -> finishOrder -> accuracy -> WPM).
 * 2. Non-finishers (including timeouts) are ranked by:
 *    race progress -> typing accuracy -> WPM -> stable id tie-breaker.
 */
export function compareRacersForRanking(a: RacerState, b: RacerState): number {
  if (a.finished && b.finished) {
    const timeA = a.finishTimeSec ?? Number.POSITIVE_INFINITY;
    const timeB = b.finishTimeSec ?? Number.POSITIVE_INFINITY;
    if (Math.abs(timeA - timeB) > 1e-6) {
      return timeA - timeB;
    }
    const orderA = a.finishOrder ?? Number.POSITIVE_INFINITY;
    const orderB = b.finishOrder ?? Number.POSITIVE_INFINITY;
    if (orderA !== orderB) {
      return orderA - orderB;
    }
    if (Math.abs(b.accuracy - a.accuracy) > 1e-4) {
      return b.accuracy - a.accuracy;
    }
    const wpmA = a.averageWpm || a.currentWpm;
    const wpmB = b.averageWpm || b.currentWpm;
    if (Math.abs(wpmB - wpmA) > 1e-4) {
      return wpmB - wpmA;
    }
    return a.id.localeCompare(b.id);
  }
  if (a.finished) return -1;
  if (b.finished) return 1;

  if (Math.abs(b.progress - a.progress) > 1e-5) {
    return b.progress - a.progress;
  }
  if (Math.abs(b.distanceM - a.distanceM) > 1e-3) {
    return b.distanceM - a.distanceM;
  }
  if (Math.abs(b.accuracy - a.accuracy) > 1e-4) {
    return b.accuracy - a.accuracy;
  }
  const avgA = a.averageWpm || a.currentWpm;
  const avgB = b.averageWpm || b.currentWpm;
  if (Math.abs(avgB - avgA) > 1e-4) {
    return avgB - avgA;
  }
  if (Math.abs(b.currentWpm - a.currentWpm) > 1e-4) {
    return b.currentWpm - a.currentWpm;
  }
  return a.id.localeCompare(b.id);
}

export function sortAndRankRacers(racers: RacerState[]): RacerState[] {
  const ordered = [...racers].sort(compareRacersForRanking);

  const posMap = new Map<string, number>();
  ordered.forEach((r, idx) => posMap.set(r.id, idx + 1));

  return racers.map((r) => ({
    ...r,
    position: posMap.get(r.id) ?? r.position,
  }));
}
