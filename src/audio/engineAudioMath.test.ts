import test from 'node:test';
import assert from 'node:assert/strict';
import { computeEngineAudioParams, ENGINE_PROFILES } from './engineAudioMath';

test('engine pitch, filter cutoff, and gain scale smoothly with RPM and throttle', () => {
  const idle = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 0,
    throttle: 0,
    engineRpm: 1000,
    gear: 1,
  });
  const mid = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 130,
    throttle: 0.65,
    engineRpm: 4800,
    accelerationKmhPerSec: 38,
    gear: 3,
  });
  const redline = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 285,
    throttle: 1.0,
    engineRpm: 8200,
    accelerationKmhPerSec: 55,
    gear: 6,
  });

  assert.ok(idle.mainHz < mid.mainHz && mid.mainHz < redline.mainHz);
  assert.ok(idle.filterCutoffHz < mid.filterCutoffHz && mid.filterCutoffHz < redline.filterCutoffHz);
  assert.ok(idle.engineGain < mid.engineGain && mid.engineGain < redline.engineGain);
  assert.ok(idle.idleLopeDepth > 0.02, 'Idle cam lope should be active at 0 km/h');
  assert.equal(mid.idleLopeDepth, 0, 'Idle cam lope should fade out while racing');
  assert.ok(redline.windGain > mid.windGain && mid.windGain > idle.windGain);
  assert.ok(redline.tyreGain > mid.tyreGain && mid.tyreGain > idle.tyreGain);
});

test('each of the 4 engine profiles produces distinct acoustic signatures', () => {
  const ids = Object.keys(ENGINE_PROFILES) as Array<keyof typeof ENGINE_PROFILES>;
  assert.equal(ids.length, 4);

  const outputs = ids.map((profileId) =>
    computeEngineAudioParams({
      profileId,
      speedKmh: 190,
      throttle: 0.85,
      engineRpm: 6200,
      accelerationKmhPerSec: 32,
      gear: 4,
    })
  );

  const uniqueMainHz = new Set(outputs.map((o) => Math.round(o.mainHz)));
  assert.equal(uniqueMainHz.size, 4);

  const hybrid = computeEngineAudioParams({
    profileId: 'lmp-hybrid',
    speedKmh: 220,
    throttle: 0.9,
    engineRpm: 6800,
  });
  const v8 = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 220,
    throttle: 0.9,
    engineRpm: 6800,
  });
  assert.ok(hybrid.mguGain > 0.03, 'Hybrid LMP profile should produce electric MGU whine');
  assert.equal(v8.mguGain, 0, 'GT3 V8 profile should have zero electric MGU whine');
});

test('deceleration exhaust overrun pop and hard-braking/cornering tyre squeal trigger accurately', () => {
  const overrun = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 180,
    throttle: 0.05,
    engineRpm: 5800,
    accelerationKmhPerSec: -42,
    gear: 4,
  });
  assert.equal(overrun.shouldExhaustPop, true);
  assert.ok(overrun.squealGain > 0.01);

  const steadyCruise = computeEngineAudioParams({
    profileId: 'gt3-v8',
    speedKmh: 180,
    throttle: 0.65,
    engineRpm: 5200,
    accelerationKmhPerSec: 8,
    gear: 4,
    steerAngle: 0.04,
  });
  assert.equal(steadyCruise.shouldExhaustPop, false);
  assert.equal(steadyCruise.squealGain, 0.0001);
});
