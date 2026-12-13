import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_RACE_TIME_LIMIT_SEC,
  PODIUM_FINISH_TARGET,
  advanceRaceLifecycle,
  createRaceLifecycleState,
  evaluateRaceEndCondition,
  formatCountdownTimer,
  rankRacersFinal,
  stepPostRaceSmoothStop,
} from './raceController';
import { createAIRaceGrid, stepRaceSimulation } from './racePhysics';
import { applyTypingInput, computeTypingMetrics, createTypingEngine } from './typingEngine';
import type { RacerState } from '../types/game';

function buildEightCarGrid(seed = 42): RacerState[] {
  return createAIRaceGrid({
    playerName: 'Alex',
    playerCarId: 'apex-gtr',
    playerColor: '#FF6B2C',
    playerNumber: 7,
    difficulty: 'intermediate',
    seed,
  });
}

test('Scenario 1: Three racers finish successfully -> ends immediately on 3rd finisher, locks results, stops input & AI, prevents duplicates', () => {
  const grid = buildEightCarGrid(101);
  assert.equal(grid.length, 8);
  let lifecycle = createRaceLifecycleState(DEFAULT_RACE_TIME_LIMIT_SEC, grid.length);

  // 1st finisher crosses at 24.5s -> race continues
  grid[1] = { ...grid[1], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 24.5, finishOrder: 1, speedKmh: 240 };
  let step = advanceRaceLifecycle(lifecycle, grid, 24.5);
  lifecycle = step.lifecycle;
  assert.equal(step.justEnded, false);
  assert.equal(lifecycle.status, 'racing');
  assert.equal(lifecycle.finishedCount, 1);

  // 2nd finisher (player) crosses at 26.2s -> race still awaits 3rd podium spot
  grid[0] = { ...grid[0], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 26.2, finishOrder: 2, speedKmh: 235 };
  step = advanceRaceLifecycle(lifecycle, grid, 1.7);
  lifecycle = step.lifecycle;
  assert.equal(step.justEnded, false);
  assert.equal(lifecycle.status, 'racing');
  assert.equal(lifecycle.finishedCount, 2);

  // 3rd finisher crosses at 28.0s -> race ends immediately for all 8 racers
  grid[2] = { ...grid[2], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 28.0, finishOrder: 3, speedKmh: 220 };
  step = advanceRaceLifecycle(lifecycle, grid, 1.8);
  lifecycle = step.lifecycle;

  assert.equal(step.justEnded, true);
  assert.equal(lifecycle.status, 'ended');
  assert.equal(lifecycle.endReason, 'podium');
  assert.equal(lifecycle.timedOut, false);
  assert.equal(lifecycle.finishedCount, PODIUM_FINISH_TARGET);
  assert.equal(lifecycle.inputEnabled, false);
  assert.equal(lifecycle.aiEnabled, false);
  assert.equal(lifecycle.resultsFrozen, true);
  assert.equal(lifecycle.submissionCount, 1);
  assert.equal(lifecycle.postRaceCoasting, true);

  assert.ok(lifecycle.frozenRankings);
  assert.equal(lifecycle.frozenRankings[0].id, grid[1].id);
  assert.equal(lifecycle.frozenRankings[0].position, 1);
  assert.equal(lifecycle.frozenRankings[1].id, grid[0].id);
  assert.equal(lifecycle.frozenRankings[1].position, 2);
  assert.equal(lifecycle.frozenRankings[2].id, grid[2].id);
  assert.equal(lifecycle.frozenRankings[2].position, 3);

  // Subsequent ticks must NOT advance timer, mutate frozen results, or duplicate submissions
  const frozenElapsed = lifecycle.elapsedSec;
  const frozenRemaining = lifecycle.remainingSec;
  const extraTick = advanceRaceLifecycle(lifecycle, grid, 5.0);
  assert.equal(extraTick.justEnded, false);
  assert.equal(extraTick.lifecycle.elapsedSec, frozenElapsed);
  assert.equal(extraTick.lifecycle.remainingSec, frozenRemaining);
  assert.equal(extraTick.lifecycle.submissionCount, 1);
});

test('Scenario 2: Only one racer finishes before timeout -> finisher takes 1st, remaining 7 ranked by progress -> accuracy -> WPM', () => {
  const grid = buildEightCarGrid(202);
  let lifecycle = createRaceLifecycleState(180, grid.length);

  // Only ai-3 finishes at 140s
  grid[3] = { ...grid[3], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 140, finishOrder: 1, accuracy: 95, averageWpm: 62 };
  // Non-finishers with intentional progress, accuracy, and WPM tie-breakers:
  grid[0] = { ...grid[0], distanceM: 930, progress: 0.75, accuracy: 96, averageWpm: 50, currentWpm: 50 }; // tied progress 0.75, higher acc -> P2
  grid[1] = { ...grid[1], distanceM: 930, progress: 0.75, accuracy: 92, averageWpm: 68, currentWpm: 68 }; // tied progress 0.75, lower acc -> P3
  grid[2] = { ...grid[2], distanceM: 744, progress: 0.60, accuracy: 94, averageWpm: 58, currentWpm: 58 }; // tied progress & acc, higher WPM -> P4
  grid[4] = { ...grid[4], distanceM: 744, progress: 0.60, accuracy: 94, averageWpm: 45, currentWpm: 45 }; // tied progress & acc, lower WPM -> P5
  grid[5] = { ...grid[5], distanceM: 620, progress: 0.50, accuracy: 99, averageWpm: 70, currentWpm: 70 }; // P6
  grid[6] = { ...grid[6], distanceM: 496, progress: 0.40, accuracy: 91, averageWpm: 40, currentWpm: 40 }; // P7
  grid[7] = { ...grid[7], distanceM: 248, progress: 0.20, accuracy: 88, averageWpm: 30, currentWpm: 30 }; // P8

  const res = advanceRaceLifecycle(lifecycle, grid, 180);
  lifecycle = res.lifecycle;

  assert.equal(res.justEnded, true);
  assert.equal(lifecycle.status, 'ended');
  assert.equal(lifecycle.timedOut, true);
  assert.equal(lifecycle.endReason, 'timeout-partial');
  assert.equal(lifecycle.finishedCount, 1);
  assert.equal(lifecycle.remainingSec, 0);
  assert.equal(lifecycle.elapsedSec, 180);

  const ranked = lifecycle.frozenRankings!;
  assert.deepEqual(
    ranked.map((r) => r.id),
    [grid[3].id, grid[0].id, grid[1].id, grid[2].id, grid[4].id, grid[5].id, grid[6].id, grid[7].id]
  );
  assert.deepEqual(
    ranked.map((r) => r.position),
    [1, 2, 3, 4, 5, 6, 7, 8]
  );
});

test('Scenario 3: No racer finishes before timeout -> declares full TIMEOUT and ranks all 8 by progress -> accuracy -> WPM', () => {
  const grid = buildEightCarGrid(303);
  const lifecycle = createRaceLifecycleState(180, grid.length);

  grid[0] = { ...grid[0], distanceM: 620, progress: 0.50, accuracy: 94, averageWpm: 40, currentWpm: 40 };
  grid[1] = { ...grid[1], distanceM: 620, progress: 0.50, accuracy: 98, averageWpm: 36, currentWpm: 36 }; // beats grid[0] via accuracy
  grid[2] = { ...grid[2], distanceM: 868, progress: 0.70, accuracy: 89, averageWpm: 48, currentWpm: 48 }; // highest progress -> P1
  grid[3] = { ...grid[3], distanceM: 620, progress: 0.50, accuracy: 94, averageWpm: 52, currentWpm: 52 }; // ties prog+acc with grid[0], beats via WPM
  grid[4] = { ...grid[4], distanceM: 496, progress: 0.40, accuracy: 95, averageWpm: 40, currentWpm: 40 };
  grid[5] = { ...grid[5], distanceM: 372, progress: 0.30, accuracy: 95, averageWpm: 35, currentWpm: 35 };
  grid[6] = { ...grid[6], distanceM: 248, progress: 0.20, accuracy: 90, averageWpm: 25, currentWpm: 25 };
  grid[7] = { ...grid[7], distanceM: 124, progress: 0.10, accuracy: 85, averageWpm: 20, currentWpm: 20 };

  const res = advanceRaceLifecycle(lifecycle, grid, 180.4);
  assert.equal(res.justEnded, true);
  assert.equal(res.lifecycle.status, 'ended');
  assert.equal(res.lifecycle.timedOut, true);
  assert.equal(res.lifecycle.endReason, 'timeout-none');
  assert.equal(res.lifecycle.finishedCount, 0);
  assert.equal(res.lifecycle.elapsedSec, 180);
  assert.equal(res.lifecycle.remainingSec, 0);
  assert.equal(res.lifecycle.inputEnabled, false);
  assert.equal(res.lifecycle.aiEnabled, false);

  const ranked = res.lifecycle.frozenRankings!;
  assert.equal(ranked[0].id, grid[2].id); // 70% progress
  assert.equal(ranked[1].id, grid[1].id); // 50% progress, 98% acc
  assert.equal(ranked[2].id, grid[3].id); // 50% progress, 94% acc, 52 WPM
  assert.equal(ranked[3].id, grid[0].id); // 50% progress, 94% acc, 40 WPM
});

test('Scenario 4: Multiple racers finish nearly simultaneously on the same frame -> deterministic sub-frame crossing order', () => {
  const target = 'Racing cars accelerate smoothly down the final straight toward the checkered flag.';
  const grid = buildEightCarGrid(404);
  const totalDistanceM = 1240;

  // Position 3 AI cars right before the finish line so all 3 cross within the exact same 0.05s tick
  // Car ai-1 is 0.4m away, Car ai-2 is 0.9m away, Car ai-3 is 1.5m away — all at ~260 km/h
  grid[1] = { ...grid[1], distanceM: 1239.6, progress: 1239.6 / totalDistanceM, speedKmh: 260, aiBaseWpm: 80, smoothedWpm: 80 };
  grid[2] = { ...grid[2], distanceM: 1239.1, progress: 1239.1 / totalDistanceM, speedKmh: 260, aiBaseWpm: 80, smoothedWpm: 80 };
  grid[3] = { ...grid[3], distanceM: 1238.5, progress: 1238.5 / totalDistanceM, speedKmh: 260, aiBaseWpm: 80, smoothedWpm: 80 };

  const playerMetrics = computeTypingMetrics(createTypingEngine(target), 20.05);
  const sim = stepRaceSimulation({
    racers: grid,
    playerMetrics,
    targetCharCount: target.length,
    totalDistanceM,
    totalLaps: 2,
    raceElapsedSec: 20.05,
    dt: 0.05,
  });

  const finished = sim.racers.filter((r) => r.finished);
  assert.equal(finished.length, 3);

  const ranked = rankRacersFinal(sim.racers);
  assert.equal(ranked[0].id, grid[1].id); // closest to line crossed earliest sub-frame
  assert.equal(ranked[1].id, grid[2].id);
  assert.equal(ranked[2].id, grid[3].id);
  assert.equal(ranked[0].finishOrder, 1);
  assert.equal(ranked[1].finishOrder, 2);
  assert.equal(ranked[2].finishOrder, 3);
  assert.ok((ranked[0].finishTimeSec ?? 99) < (ranked[1].finishTimeSec ?? 99));
  assert.ok((ranked[1].finishTimeSec ?? 99) < (ranked[2].finishTimeSec ?? 99));

  const endEval = evaluateRaceEndCondition({
    racers: sim.racers,
    elapsedSec: 20.05,
    timeLimitSec: 180,
  });
  assert.equal(endEval.ended, true);
  assert.equal(endEval.endReason, 'podium');
});

test('Scenario 5: Race Again after a timeout cleanly resets all 8 racers, typing stats, timer, positions, and progress', () => {
  const target = 'Precision typing accelerates every sports car across the apex.';
  let grid = buildEightCarGrid(505);
  let engine = createTypingEngine(target);
  let lifecycle = createRaceLifecycleState(60, grid.length);

  // Type partially, then hit timeout
  engine = applyTypingInput(engine, 'Precision typing', 10).state;
  const beforeTimeoutMetrics = computeTypingMetrics(engine, 60);
  assert.ok(beforeTimeoutMetrics.correctChars > 0);

  grid[0] = { ...grid[0], distanceM: 400, progress: 400 / 1240, speedKmh: 165 };
  const timedOutStep = advanceRaceLifecycle(lifecycle, grid, 60);
  lifecycle = timedOutStep.lifecycle;
  assert.equal(lifecycle.timedOut, true);
  assert.equal(lifecycle.endReason, 'timeout-none');
  assert.equal(lifecycle.submissionCount, 1);

  // Trigger Race Again reset
  const prevSessionId = lifecycle.sessionId;
  lifecycle = createRaceLifecycleState(60, 8, prevSessionId);
  grid = buildEightCarGrid(506);
  engine = createTypingEngine(target);
  const resetMetrics = computeTypingMetrics(engine, 0);

  assert.equal(lifecycle.sessionId, prevSessionId + 1);
  assert.equal(lifecycle.status, 'racing');
  assert.equal(lifecycle.elapsedSec, 0);
  assert.equal(lifecycle.remainingSec, 60);
  assert.equal(lifecycle.timedOut, false);
  assert.equal(lifecycle.endReason, null);
  assert.equal(lifecycle.inputEnabled, true);
  assert.equal(lifecycle.aiEnabled, true);
  assert.equal(lifecycle.submissionCount, 0);
  assert.equal(grid.length, 8);
  assert.ok(grid.every((r) => r.distanceM === 0 && r.progress === 0 && !r.finished && r.speedKmh === 0));
  assert.equal(resetMetrics.correctChars, 0);
  assert.equal(resetMetrics.incorrectChars, 0);
  assert.equal(resetMetrics.totalWordsTyped, 0);
  assert.equal(resetMetrics.currentWpm, 0);
});

test('Scenario 6: Race Again after a podium finish cleanly resets state and allows a fresh finish without duplicate submissions', () => {
  let grid = buildEightCarGrid(606);
  let lifecycle = createRaceLifecycleState(180, grid.length);

  // Complete a 3-finisher podium
  grid[0] = { ...grid[0], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 30, finishOrder: 1, speedKmh: 260 };
  grid[1] = { ...grid[1], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 32, finishOrder: 2, speedKmh: 245 };
  grid[2] = { ...grid[2], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 34, finishOrder: 3, speedKmh: 230 };

  const firstFinish = advanceRaceLifecycle(lifecycle, grid, 34);
  lifecycle = firstFinish.lifecycle;
  assert.equal(lifecycle.endReason, 'podium');
  assert.equal(lifecycle.submissionCount, 1);

  // Smooth post-race coast decelerates all cars smoothly to 0 km/h without snapping
  let coastRacers = grid;
  let allStopped = false;
  let prevMaxSpeed = Math.max(...coastRacers.map((r) => r.speedKmh));
  for (let i = 0; i < 360 && !allStopped; i++) {
    const step = stepPostRaceSmoothStop({
      racers: coastRacers,
      totalDistanceM: 1240,
      targetCharCount: 160,
      dt: 1 / 60,
    });
    coastRacers = step.racers;
    allStopped = step.allStopped;
    const curMax = Math.max(...coastRacers.map((r) => r.speedKmh));
    assert.ok(curMax <= prevMaxSpeed + 0.05, 'post-race deceleration must decrease monotonically');
    prevMaxSpeed = curMax;
  }
  assert.equal(allStopped, true, 'all 8 vehicles should smoothly decelerate to full stop');
  assert.ok(coastRacers.every((r) => r.speedKmh < 0.25));

  // Trigger Race Again after podium finish
  lifecycle = createRaceLifecycleState(180, 8, lifecycle.sessionId);
  grid = buildEightCarGrid(607);

  assert.equal(lifecycle.status, 'racing');
  assert.equal(lifecycle.elapsedSec, 0);
  assert.equal(lifecycle.remainingSec, 180);
  assert.equal(lifecycle.finishedCount, 0);
  assert.equal(lifecycle.submissionCount, 0);
  assert.equal(lifecycle.postRaceCoasting, false);
  assert.ok(grid.every((r) => !r.finished && r.finishTimeSec === null && r.finishOrder === null));

  // Complete second race cleanly -> submissionCount is 1 (no duplicates)
  grid[3] = { ...grid[3], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 29, finishOrder: 1 };
  grid[4] = { ...grid[4], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 31, finishOrder: 2 };
  grid[5] = { ...grid[5], distanceM: 1240, progress: 1, finished: true, finishTimeSec: 33, finishOrder: 3 };
  const secondFinish = advanceRaceLifecycle(lifecycle, grid, 33);
  assert.equal(secondFinish.justEnded, true);
  assert.equal(secondFinish.lifecycle.endReason, 'podium');
  assert.equal(secondFinish.lifecycle.submissionCount, 1);
});

test('Countdown timer formatting displays MM:SS cleanly and hits 00:00 only at zero', () => {
  assert.equal(formatCountdownTimer(180), '03:00');
  assert.equal(formatCountdownTimer(179.2), '03:00');
  assert.equal(formatCountdownTimer(61), '01:01');
  assert.equal(formatCountdownTimer(9.1), '00:10');
  assert.equal(formatCountdownTimer(0.4), '00:01');
  assert.equal(formatCountdownTimer(0), '00:00');
  assert.equal(formatCountdownTimer(-2), '00:00');
});
