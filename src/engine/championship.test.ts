import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyChampionshipRoundResult,
  createChampionshipSession,
  evaluateTimeTrialMedal,
  evaluateUnlockedCars,
  pointsForPosition,
} from './championship';
import type { RaceResultSummary } from '../types/game';

function mockResult(playerPos: number): RaceResultSummary {
  return {
    id: `r_${playerPos}`,
    dateIso: '2026-12-12T00:00:00Z',
    mode: 'championship',
    trackId: 'apex-international',
    difficulty: 'intermediate',
    challengeTitle: 'Round Test',
    category: 'Practice',
    isNewsChallenge: false,
    playerId: 'player',
    playerName: 'Driver',
    carId: 'apex-gtr',
    carColor: '#FF6B2C',
    winnerName: playerPos === 1 ? 'Driver' : 'K. Takahashi',
    playerPosition: playerPos,
    totalRaceTimeSec: 34,
    finalWpm: 72,
    averageWpm: 70,
    highestWpm: 80,
    finalAccuracy: 97,
    correctChars: 198,
    correctWords: 40,
    incorrectChars: 2,
    totalWordsTyped: 40,
    totalDistanceM: 1240,
    finalSpeedKmh: 240,
    isPersonalBestWpm: false,
    rankings: [
      {
        id: 'player',
        name: 'Driver',
        isPlayer: true,
        position: playerPos,
        carId: 'apex-gtr',
        color: '#FF6B2C',
        averageWpm: 70,
        accuracy: 97,
        finishTimeSec: 34,
        finished: true,
      },
      {
        id: 'ai-1',
        name: 'K. Takahashi',
        isPlayer: false,
        position: playerPos === 1 ? 2 : 1,
        carId: 'stratos-f10',
        color: '#D92B2B',
        averageWpm: 68,
        accuracy: 96,
        finishTimeSec: 35,
        finished: true,
      },
    ],
  };
}

test('championship accumulates F1 points across 3 rounds and completes cleanly', () => {
  let session = createChampionshipSession();
  assert.equal(pointsForPosition(1), 25);
  assert.equal(pointsForPosition(2), 18);

  const r1 = applyChampionshipRoundResult(session, mockResult(1));
  assert.equal(r1.playerRoundPoints, 25);
  assert.equal(r1.nextSession.completed, false);

  const r2 = applyChampionshipRoundResult(r1.nextSession, mockResult(2));
  assert.equal(r2.playerRoundPoints, 18);
  assert.equal(r2.nextSession.completed, false);

  const r3 = applyChampionshipRoundResult(r2.nextSession, mockResult(1));
  assert.equal(r3.nextSession.completed, true);
  assert.equal(r3.playerOverallRank, 1);
  const playerRow = r3.nextSession.standings.find((s) => s.isPlayer);
  assert.equal(playerRow?.points, 68);
});

test('time trial medals require both speed par time and minimum accuracy', () => {
  assert.equal(evaluateTimeTrialMedal('apex-international', 31, 96), 'gold');
  assert.equal(evaluateTimeTrialMedal('apex-international', 31, 90), 'silver');
  assert.equal(evaluateTimeTrialMedal('apex-international', 58, 84), 'bronze');
  assert.equal(evaluateTimeTrialMedal('apex-international', 80, 99), 'none');
});

test('Zenith GT-Zero hypercar unlocks after 2 wins, 60+ WPM, or a daily challenge clear', () => {
  assert.deepEqual(
    evaluateUnlockedCars({ unlockedCars: ['apex-gtr'], wins: 0, bestWpm: 45, completedDailyDates: [] }).includes('zenith-gt0'),
    false
  );
  assert.equal(
    evaluateUnlockedCars({ unlockedCars: ['apex-gtr'], wins: 2, bestWpm: 45, completedDailyDates: [] }).includes('zenith-gt0'),
    true
  );
  assert.equal(
    evaluateUnlockedCars({ unlockedCars: ['apex-gtr'], wins: 0, bestWpm: 62, completedDailyDates: [] }).includes('zenith-gt0'),
    true
  );
});
