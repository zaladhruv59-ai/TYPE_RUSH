import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getDailyChallengeForDate,
  evaluateDailyChallengeReward,
  computeDailyStreak,
} from './dailyChallenge';

test('returns deterministic daily featured challenge for a given date key', () => {
  const a = getDailyChallengeForDate('2026-12-12');
  const b = getDailyChallengeForDate('2026-12-12');
  const nextDay = getDailyChallengeForDate('2026-12-13');

  assert.equal(a.title, b.title);
  assert.equal(a.rewardDecalId, b.rewardDecalId);
  assert.notEqual(a.rewardDecalId, nextDay.rewardDecalId);
  assert.equal(a.challenge.id, 'daily-2026-12-12');
});

test('awards featured exclusive car decal when WPM, accuracy, and podium criteria are met', () => {
  const daily = getDailyChallengeForDate('2026-12-12');

  const passed = evaluateDailyChallengeReward({
    daily,
    result: {
      averageWpm: daily.targetWpm + 10,
      finalAccuracy: daily.targetAccuracy + 2,
      playerPosition: 1,
    },
    unlockedDecals: ['none'],
    completedDailyDates: [],
  });

  assert.equal(passed.cleared, true);
  assert.equal(passed.awardedDecalId, daily.rewardDecalId);

  const failedAcc = evaluateDailyChallengeReward({
    daily,
    result: {
      averageWpm: daily.targetWpm + 10,
      finalAccuracy: daily.targetAccuracy - 5,
      playerPosition: 1,
    },
    unlockedDecals: ['none'],
    completedDailyDates: [],
  });

  assert.equal(failedAcc.cleared, false);
  assert.equal(failedAcc.awardedDecalId, null);
});

test('awards next unowned exclusive decal if today featured decal is already owned', () => {
  const daily = getDailyChallengeForDate('2026-12-12');
  const res = evaluateDailyChallengeReward({
    daily,
    result: {
      averageWpm: 90,
      finalAccuracy: 98,
      playerPosition: 1,
    },
    unlockedDecals: ['none', daily.rewardDecalId],
    completedDailyDates: [],
  });

  assert.equal(res.cleared, true);
  assert.ok(res.awardedDecalId !== null && res.awardedDecalId !== daily.rewardDecalId);
});

test('computes consecutive daily challenge streaks accurately', () => {
  assert.equal(computeDailyStreak(['2026-12-10', '2026-12-11', '2026-12-12'], '2026-12-12'), 3);
  assert.equal(computeDailyStreak(['2026-12-09', '2026-12-11', '2026-12-12'], '2026-12-12'), 2);
  assert.equal(computeDailyStreak(['2026-12-10'], '2026-12-12'), 0);
});
