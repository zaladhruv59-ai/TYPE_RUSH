import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createTypingEngine,
  applyTypingInput,
  computeTypingMetrics,
  tickTypingEngine,
} from './typingEngine';

test('calculates standard 5-char WPM strictly from correct characters', () => {
  const target = 'type fast race hard win the track';
  let engine = createTypingEngine(target);

  // Type 25 correct characters ("type fast race hard win t") over 15 seconds = 5 words / 0.25 min = 20 WPM
  let res = applyTypingInput(engine, target.slice(0, 25), 15);
  engine = res.state;
  const metrics = computeTypingMetrics(engine, 15);

  assert.equal(metrics.correctChars, 25);
  assert.equal(metrics.incorrectChars, 0);
  assert.equal(metrics.averageWpm, 20);
  assert.equal(metrics.accuracy, 100);
  assert.equal(metrics.correctWords, 5);
  assert.equal(metrics.remainingWords, 2);
});

test('penalizes mistakes in accuracy and does not inflate WPM from wrong characters', () => {
  const target = 'hello world racing';
  let engine = createTypingEngine(target);

  // Type 10 wrong characters over 6 seconds
  const res = applyTypingInput(engine, 'xxxxxxxxxx', 6);
  engine = res.state;
  const metrics = computeTypingMetrics(engine, 6);

  assert.equal(metrics.correctChars, 0);
  assert.equal(metrics.incorrectChars, 10);
  assert.equal(metrics.averageWpm, 0);
  assert.equal(metrics.currentWpm, 0);
  assert.equal(metrics.accuracy, 0);
  assert.ok(metrics.recentErrorPenalty > 0);
});

test('decays current WPM to zero when player stops typing', () => {
  const target = 'smooth typing keeps your engine pulling strong';
  let engine = createTypingEngine(target);

  for (let i = 1; i <= 15; i++) {
    engine = applyTypingInput(engine, target.slice(0, i), i * 0.2).state;
  }
  const activeMetrics = computeTypingMetrics(engine, 3.0);
  assert.ok(activeMetrics.currentWpm > 30);

  // Wait 6 seconds without typing
  engine = tickTypingEngine(engine, 2.0);
  const idleMetrics = computeTypingMetrics(engine, 9.0);
  assert.equal(idleMetrics.currentWpm, 0);
});

test('detects paragraph completion accurately', () => {
  const target = 'win the race';
  let engine = createTypingEngine(target);
  engine = applyTypingInput(engine, target, 4.0).state;
  const metrics = computeTypingMetrics(engine, 4.0);

  assert.equal(metrics.isComplete, true);
  assert.equal(metrics.completionPct, 100);
  assert.equal(metrics.remainingWords, 0);
});
