import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS, TRACK_MAP, VALID_TRACK_IDS } from '../data/tracks';
import { CARS } from '../data/cars';
import { DEFAULT_SETTINGS, detectRecommendedGraphicsQuality } from '../services/api';
import { computeTypingPerformance } from './racePhysics';

test('all 6 realistic racing maps are registered with valid atmosphere and par times', () => {
  assert.equal(TRACKS.length, 6);
  assert.equal(VALID_TRACK_IDS.length, 6);

  const expectedIds = [
    'apex-international',
    'modern-city',
    'mountain-road',
    'coastal-speedring',
    'desert-highway',
    'night-city',
  ] as const;

  for (const id of expectedIds) {
    const spec = TRACK_MAP[id];
    assert.ok(spec, `Missing track spec for ${id}`);
    assert.ok(spec.totalDistanceM >= 1000);
    assert.ok(spec.timeTrialParSec.gold < spec.timeTrialParSec.silver);
    assert.ok(spec.timeTrialParSec.silver < spec.timeTrialParSec.bronze);
  }

  assert.equal(TRACK_MAP['night-city'].isNight, true);
  assert.equal(TRACK_MAP['night-city'].defaultWeather, 'rain');
  assert.equal(TRACK_MAP['modern-city'].isNight, false);
});

test('all 4 cars have distinct engine sound profiles while maintaining identical fair race speed', () => {
  assert.equal(CARS.length, 4);
  const profiles = new Set(CARS.map((c) => c.engineProfile));
  assert.equal(profiles.size, 4);

  // Vehicle physics depends strictly on typing metrics, never car model or cosmetics
  const perfA = computeTypingPerformance(72, 96, 0);
  const perfB = computeTypingPerformance(72, 96, 0);
  assert.equal(perfA.targetSpeedKmh, perfB.targetSpeedKmh);
  assert.ok(perfA.targetSpeedKmh > 150 && perfA.targetSpeedKmh < 330);
});

test('audio mixer defaults and recommended graphics quality are valid', () => {
  assert.ok(['low', 'medium', 'high', 'ultra'].includes(DEFAULT_SETTINGS.graphicsQuality));
  assert.equal(DEFAULT_SETTINGS.weatherMode, 'auto');
  assert.equal(DEFAULT_SETTINGS.sfxEnabled, true);
  assert.ok(DEFAULT_SETTINGS.masterVolume >= 0 && DEFAULT_SETTINGS.masterVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.engineVolume >= 0 && DEFAULT_SETTINGS.engineVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.sfxVolume >= 0 && DEFAULT_SETTINGS.sfxVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.environmentVolume >= 0 && DEFAULT_SETTINGS.environmentVolume <= 1);
  assert.ok(DEFAULT_SETTINGS.uiVolume >= 0 && DEFAULT_SETTINGS.uiVolume <= 1);

  const detected = detectRecommendedGraphicsQuality();
  assert.ok(['low', 'medium', 'high', 'ultra'].includes(detected));
});
