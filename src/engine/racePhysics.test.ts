import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeTypingPerformance,
  stepCarSpeed,
  stepVehiclePhysics,
  createAIRaceGrid,
  stepRaceSimulation,
} from './racePhysics';
import {
  createTypingEngine,
  applyTypingInput,
  computeTypingMetrics,
  tickTypingEngine,
} from './typingEngine';

const LONG_TARGET =
  'Smooth throttle modulation and steady braking through sweeping corners define true motorsport control. Every lap rewards calm rhythm, clean apex placement, and continuous momentum down the main straight toward the checkered flag.';

interface SimSample {
  elapsed: number;
  speedKmh: number;
  distanceM: number;
  throttle: number;
  accel: number;
  wpm: number;
  distDeltaM: number;
  speedDeltaKmh: number;
}

/**
 * Deterministic race harness: feeds a scheduled WPM profile (keystrokes spaced at 12/WPM sec)
 * at a configurable frame rate and records every frame's speed, distance, throttle, and deltas.
 */
function runTypingScenario(params: {
  wpmSchedule: (elapsedSec: number) => number;
  durationSec: number;
  fps?: number;
  difficulty?: 'beginner' | 'intermediate' | 'advanced' | 'expert';
}): { samples: SimSample[]; finalRacers: ReturnType<typeof createAIRaceGrid> } {
  const fps = params.fps ?? 60;
  const dt = 1 / fps;
  let typing = createTypingEngine(LONG_TARGET);
  let grid = createAIRaceGrid({
    playerName: 'TestDriver',
    playerCarId: 'apex-gtr',
    playerColor: '#FF6B2C',
    playerNumber: 27,
    difficulty: params.difficulty ?? 'beginner',
    seed: 11,
  });

  const samples: SimSample[] = [];
  let elapsed = 0;
  let charAccumulator = 0;
  let charsTyped = 0;
  let prevDist = 0;
  let prevSpeed = 0;

  const totalSteps = Math.round(params.durationSec * fps);
  for (let i = 0; i < totalSteps; i++) {
    elapsed += dt;
    typing = tickTypingEngine(typing, dt);

    const targetWpm = params.wpmSchedule(elapsed);
    if (targetWpm > 0 && charsTyped < LONG_TARGET.length - 1) {
      // WPM -> chars/sec: (WPM * 5) / 60 = WPM / 12
      charAccumulator += (targetWpm / 12) * dt;
      while (charAccumulator >= 1 && charsTyped < LONG_TARGET.length - 1) {
        charAccumulator -= 1;
        charsTyped += 1;
        typing = applyTypingInput(typing, LONG_TARGET.slice(0, charsTyped), elapsed).state;
      }
    }

    const metrics = computeTypingMetrics(typing, elapsed);
    const sim = stepRaceSimulation({
      racers: grid,
      playerMetrics: metrics,
      targetCharCount: LONG_TARGET.length,
      totalDistanceM: 1240,
      totalLaps: 2,
      raceElapsedSec: elapsed,
      dt,
    });
    grid = sim.racers;

    const player = grid.find((r) => r.isPlayer)!;
    samples.push({
      elapsed,
      speedKmh: player.speedKmh,
      distanceM: player.distanceM,
      throttle: player.throttle ?? 0,
      accel: player.accelerationKmhPerSec ?? 0,
      wpm: player.smoothedWpm ?? player.currentWpm,
      distDeltaM: player.distanceM - prevDist,
      speedDeltaKmh: player.speedKmh - prevSpeed,
    });
    prevDist = player.distanceM;
    prevSpeed = player.speedKmh;
  }

  return { samples, finalRacers: grid };
}

test('higher WPM and higher accuracy yield strictly higher continuous target car speed', () => {
  const stopped = computeTypingPerformance(0, 100, 0);
  const wpm5 = computeTypingPerformance(5, 100, 0);
  const wpm20 = computeTypingPerformance(20, 98, 0);
  const wpm40 = computeTypingPerformance(40, 98, 0);
  const wpm80 = computeTypingPerformance(80, 98, 0);
  const fastSloppy = computeTypingPerformance(80, 70, 0.5);

  assert.equal(stopped.targetSpeedKmh, 0);
  // Ensure smooth continuity near 0 WPM (no abrupt 38 km/h step cliff)
  assert.ok(wpm5.targetSpeedKmh > 0 && wpm5.targetSpeedKmh < 35, `Got ${wpm5.targetSpeedKmh}`);
  assert.ok(wpm20.targetSpeedKmh > wpm5.targetSpeedKmh);
  assert.ok(wpm40.targetSpeedKmh > wpm20.targetSpeedKmh);
  assert.ok(wpm80.targetSpeedKmh > wpm40.targetSpeedKmh);
  assert.ok(wpm80.targetSpeedKmh > fastSloppy.targetSpeedKmh);
});

test('car accelerates and decelerates smoothly without instant jumps', () => {
  const nextUp = stepCarSpeed(0, 240, 0.05);
  assert.ok(nextUp > 0 && nextUp < 15, `Expected smooth accel, got ${nextUp}`);

  const nextDown = stepCarSpeed(200, 0, 0.05);
  assert.ok(nextDown < 200 && nextDown > 190, `Expected smooth decel, got ${nextDown}`);
});

test('8-car AI grid spawns 1 player and 7 unique AI opponents within difficulty range', () => {
  const grid = createAIRaceGrid({
    playerName: 'Alex',
    playerCarId: 'apex-gtr',
    playerColor: '#FF6B2C',
    playerNumber: 27,
    difficulty: 'intermediate',
    seed: 42,
  });

  assert.equal(grid.length, 8);
  assert.equal(grid.filter((r) => r.isPlayer).length, 1);
  assert.equal(grid.filter((r) => r.isAI).length, 7);

  const aiNames = new Set(grid.filter((r) => r.isAI).map((r) => r.name));
  assert.equal(aiNames.size, 7);
});

test('Scenario 1, 2, 3: steady typing at 20, 40, and 80 WPM produces smooth, distinct speed and acceleration curves', () => {
  const run20 = runTypingScenario({ wpmSchedule: () => 20, durationSec: 6.0, fps: 60 });
  const run40 = runTypingScenario({ wpmSchedule: () => 40, durationSec: 6.0, fps: 60 });
  const run80 = runTypingScenario({ wpmSchedule: () => 80, durationSec: 6.0, fps: 60 });

  const end20 = run20.samples[run20.samples.length - 1];
  const end40 = run40.samples[run40.samples.length - 1];
  const end80 = run80.samples[run80.samples.length - 1];

  // Strictly ordered cruising speeds & distances: 80 WPM > 40 WPM > 20 WPM
  assert.ok(end20.speedKmh > 55 && end20.speedKmh < 110, `20 WPM speed: ${end20.speedKmh}`);
  assert.ok(end40.speedKmh > end20.speedKmh + 30, `40 WPM (${end40.speedKmh}) vs 20 WPM (${end20.speedKmh})`);
  assert.ok(end80.speedKmh > end40.speedKmh + 55, `80 WPM (${end80.speedKmh}) vs 40 WPM (${end40.speedKmh})`);

  assert.ok(end40.distanceM > end20.distanceM);
  assert.ok(end80.distanceM > end40.distanceM);

  // Verify faster acceleration early (at t = 2.0s) for higher WPM
  const s20At2 = run20.samples[120];
  const s40At2 = run40.samples[120];
  const s80At2 = run80.samples[120];
  assert.ok(s80At2.speedKmh > s40At2.speedKmh && s40At2.speedKmh > s20At2.speedKmh);

  // Verify continuous movement on EVERY frame once rolling (no zero-delta freezes between keystrokes!)
  for (const [label, run] of [
    ['20 WPM', run20],
    ['40 WPM', run40],
    ['80 WPM', run80],
  ] as const) {
    const steadySamples = run.samples.slice(90); // after 1.5s launch
    const maxStepJump = Math.max(...steadySamples.map((s) => Math.abs(s.speedDeltaKmh)));
    const minDistDelta = Math.min(...steadySamples.map((s) => s.distDeltaM));
    assert.ok(
      maxStepJump < 2.5,
      `${label}: expected smooth per-frame speed delta < 2.5 km/h, got ${maxStepJump}`
    );
    assert.ok(
      minDistDelta > 0.04,
      `${label}: car should move continuously every frame without stopping between keystrokes (min delta ${minDistDelta})`
    );
  }
});

test('Scenario 4 & 5: suddenly stopping typing coasts down naturally and resuming re-accelerates smoothly', () => {
  // Type 75 WPM for 4s -> stop completely for 6s -> resume 75 WPM for 4s
  const { samples } = runTypingScenario({
    wpmSchedule: (t) => (t <= 4.0 ? 75 : t <= 10.0 ? 0 : 75),
    durationSec: 14.0,
    fps: 60,
  });

  const atStop = samples[240]; // t = 4.0s
  const halfSecAfterStop = samples[270]; // t = 4.5s
  const twoSecAfterStop = samples[360]; // t = 6.0s
  const endOfStop = samples[599]; // t = 10.0s
  const afterResume = samples[samples.length - 1]; // t = 14.0s

  // Must NOT stop instantly when typing stops
  assert.ok(atStop.speedKmh > 150, `Expected high speed at stop, got ${atStop.speedKmh}`);
  assert.ok(
    halfSecAfterStop.speedKmh > atStop.speedKmh * 0.7,
    `Car should coast smoothly after stopping (atStop=${atStop.speedKmh}, +0.5s=${halfSecAfterStop.speedKmh})`
  );
  // Must gradually decelerate via drag & engine braking
  assert.ok(
    twoSecAfterStop.speedKmh < atStop.speedKmh && twoSecAfterStop.speedKmh > 25,
    `Car should be mid-coast at +2s, got ${twoSecAfterStop.speedKmh}`
  );
  assert.ok(
    endOfStop.speedKmh < 35,
    `Car should slow nearly to a stop after 6s idle, got ${endOfStop.speedKmh}`
  );
  // Must continue covering smooth coasting distance while slowing down
  assert.ok(
    endOfStop.distanceM > atStop.distanceM + 20,
    `Expected smooth coasting distance while decelerating`
  );

  // Resuming typing after stopping smoothly accelerates back up with zero sudden jump
  assert.ok(
    afterResume.speedKmh > endOfStop.speedKmh + 100,
    `Expected smooth re-acceleration on resume (endOfStop=${endOfStop.speedKmh}, resumed=${afterResume.speedKmh})`
  );
  const maxSingleFrameSpeedJump = Math.max(...samples.map((s) => Math.abs(s.speedDeltaKmh)));
  assert.ok(
    maxSingleFrameSpeedJump < 2.6,
    `Expected no sudden speed jump during stop/resume, got ${maxSingleFrameSpeedJump}`
  );
});

test('Scenario 6: switching between slow (20 WPM) and fast (80 WPM) typing transitions smoothly in both directions', () => {
  // 20 WPM (0-5s) -> 80 WPM (5-10s) -> 20 WPM (10-15s)
  const { samples } = runTypingScenario({
    wpmSchedule: (t) => (t <= 5.0 ? 20 : t <= 10.0 ? 80 : 20),
    durationSec: 15.0,
    fps: 60,
  });

  const endSlow1 = samples[299]; // t = 5.0s
  const endFast = samples[599]; // t = 10.0s
  const endSlow2 = samples[samples.length - 1]; // t = 15.0s

  assert.ok(endFast.speedKmh > endSlow1.speedKmh + 90, 'Switching slow->fast should raise speed strongly');
  assert.ok(endSlow2.speedKmh < endFast.speedKmh - 70, 'Switching fast->slow should decelerate smoothly');
  assert.ok(endSlow2.speedKmh > 55, 'Switching fast->slow should settle near 20 WPM cruise, not halt');

  const maxSpeedStep = Math.max(...samples.map((s) => Math.abs(s.speedDeltaKmh)));
  const maxDistStep = Math.max(...samples.map((s) => s.distDeltaM));
  assert.ok(maxSpeedStep < 2.6, `Smooth transition speed step expected < 2.6, got ${maxSpeedStep}`);
  assert.ok(maxDistStep < 2.0, `Smooth distance step expected < 2.0m/frame, got ${maxDistStep}`);
});

test('frame-rate independence: 30 FPS, 60 FPS, and 144 FPS produce consistent vehicle physics', () => {
  const simulate = (fps: number) => {
    const dt = 1 / fps;
    let state = {
      speedKmh: 0,
      throttle: 0,
      accelerationKmhPerSec: 0,
      engineRpm: 950,
      gear: 1,
    };
    let dist = 0;
    const steps = Math.round(5.0 * fps);
    for (let i = 0; i < steps; i++) {
      const t = (i + 1) * dt;
      // 3s accelerating to 220 km/h, then 2s coasting to 0 km/h
      const target = t <= 3.0 ? 220 : 0;
      const demand = t <= 3.0 ? 1 : 0;
      const out = stepVehiclePhysics(state, target, demand, dt);
      state = out;
      dist += (out.speedKmh / 3.6) * dt;
    }
    return { speedKmh: state.speedKmh, dist };
  };

  const r30 = simulate(30);
  const r60 = simulate(60);
  const r144 = simulate(144);

  assert.ok(
    Math.abs(r30.speedKmh - r144.speedKmh) < 1.5,
    `30fps (${r30.speedKmh}) vs 144fps (${r144.speedKmh}) should match closely`
  );
  assert.ok(
    Math.abs(r60.dist - r144.dist) < 1.5,
    `60fps dist (${r60.dist}) vs 144fps dist (${r144.dist}) should match closely`
  );
});

test('individual keystrokes never cause sudden position teleports', () => {
  const target = LONG_TARGET;
  let typing = createTypingEngine(target);
  let grid = createAIRaceGrid({
    playerName: 'SmoothDriver',
    playerCarId: 'apex-gtr',
    playerColor: '#FF6B2C',
    playerNumber: 1,
    difficulty: 'intermediate',
    seed: 5,
  });

  // Warm up for 2 seconds of typing at ~50 WPM
  let elapsed = 0;
  let typedCount = 0;
  const dt = 1 / 60;
  for (let i = 0; i < 120; i++) {
    elapsed += dt;
    if (i % 15 === 0) {
      typedCount += 1;
      typing = applyTypingInput(typing, target.slice(0, typedCount), elapsed).state;
    }
    const sim = stepRaceSimulation({
      racers: grid,
      playerMetrics: computeTypingMetrics(typing, elapsed),
      targetCharCount: target.length,
      totalDistanceM: 1240,
      totalLaps: 2,
      raceElapsedSec: elapsed,
      dt,
    });
    grid = sim.racers;
  }

  // Measure frame WITHOUT keystroke vs frame WITH keystroke right after
  const beforeNoKey = grid.find((r) => r.isPlayer)!.distanceM;
  elapsed += dt;
  grid = stepRaceSimulation({
    racers: grid,
    playerMetrics: computeTypingMetrics(typing, elapsed),
    targetCharCount: target.length,
    totalDistanceM: 1240,
    totalLaps: 2,
    raceElapsedSec: elapsed,
    dt,
  }).racers;
  const deltaNoKey = grid.find((r) => r.isPlayer)!.distanceM - beforeNoKey;

  const beforeKey = grid.find((r) => r.isPlayer)!.distanceM;
  elapsed += dt;
  typedCount += 1;
  typing = applyTypingInput(typing, target.slice(0, typedCount), elapsed).state;
  grid = stepRaceSimulation({
    racers: grid,
    playerMetrics: computeTypingMetrics(typing, elapsed),
    targetCharCount: target.length,
    totalDistanceM: 1240,
    totalLaps: 2,
    raceElapsedSec: elapsed,
    dt,
  }).racers;
  const deltaWithKey = grid.find((r) => r.isPlayer)!.distanceM - beforeKey;

  // Keystroke frame movement should be practically indistinguishable from adjacent frame movement!
  assert.ok(
    Math.abs(deltaWithKey - deltaNoKey) < 0.08,
    `Keystroke caused discontinuous jump: noKey=${deltaNoKey.toFixed(4)}m vs withKey=${deltaWithKey.toFixed(4)}m`
  );
});

test('all 7 AI opponents use smooth continuous physics and update positions coherently', () => {
  let grid = createAIRaceGrid({
    playerName: 'ProTyper',
    playerCarId: 'stratos-f10',
    playerColor: '#FF6B2C',
    playerNumber: 1,
    difficulty: 'beginner',
    seed: 7,
  });
  let typing = createTypingEngine(LONG_TARGET);

  const prevAiSpeeds = new Map<string, number>();
  let maxAiSpeedJump = 0;

  const dt = 1 / 60;
  let elapsed = 0;
  let charsTyped = 0;
  for (let i = 0; i < 300; i++) {
    elapsed += dt;
    if (i % 7 === 0 && charsTyped < LONG_TARGET.length - 1) {
      charsTyped += 1;
      typing = applyTypingInput(typing, LONG_TARGET.slice(0, charsTyped), elapsed).state;
    }
    const sim = stepRaceSimulation({
      racers: grid,
      playerMetrics: computeTypingMetrics(typing, elapsed),
      targetCharCount: LONG_TARGET.length,
      totalDistanceM: 1240,
      totalLaps: 2,
      raceElapsedSec: elapsed,
      dt,
    });
    grid = sim.racers;

    for (const r of grid) {
      if (!r.isAI) continue;
      const prev = prevAiSpeeds.get(r.id) ?? 0;
      maxAiSpeedJump = Math.max(maxAiSpeedJump, Math.abs(r.speedKmh - prev));
      prevAiSpeeds.set(r.id, r.speedKmh);
    }
  }

  const aiCars = grid.filter((r) => r.isAI);
  assert.equal(aiCars.length, 7);
  for (const ai of aiCars) {
    assert.ok(ai.speedKmh > 50, `Expected AI ${ai.name} cruising smoothly, got ${ai.speedKmh}`);
    assert.ok(ai.distanceM > 20, `Expected AI ${ai.name} distance progress, got ${ai.distanceM}`);
    assert.ok((ai.engineRpm ?? 0) > 1500, `Expected AI engine RPM active`);
  }
  assert.ok(
    maxAiSpeedJump < 2.2,
    `Expected smooth AI per-frame speed change < 2.2 km/h, got ${maxAiSpeedJump}`
  );

  const player = grid.find((r) => r.isPlayer)!;
  assert.equal(player.position, 1, 'Fast typer (~100 WPM) should lead against beginner AI');
});
