import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BADGE_CATALOG,
  LEAGUE_TIERS,
  STREAK_MILESTONES,
  applyVerifiedSessionProgression,
  computeImprovementDashboard,
  createDefaultInventory,
  createDefaultStreak,
  equipCosmeticReward,
  evaluateBadgeUnlocks,
  evaluateCompetitiveRaceRank,
  evaluateDailyStreak,
  purchaseCosmeticReward,
  rankLeaderboardEntries,
  validatePracticeSubmission,
} from './progressionEngine';
import { createAIRaceGrid, stepRaceSimulation } from './racePhysics';
import { computeTypingMetrics, createTypingEngine } from './typingEngine';
import {
  COSMETIC_PRODUCTS,
  DASHBOARD_THEMES,
  DEFAULT_CAR_LOADOUT,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
} from '../data/cosmetics';
import type { LeaderboardEntry, RaceResultSummary, RacerState, TypingMetrics, UserProfile } from '../types/game';

function makeTestProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user_test_1',
    username: 'TestDriver',
    email: 'test@typerush.dev',
    isGuest: false,
    authProvider: 'local',
    avatarColor: '#FF6B2C',
    bio: '',
    countryCode: 'US',
    timezone: 'UTC',
    selectedCarId: 'apex-gtr',
    selectedTrackId: 'apex-international',
    unlockedCars: ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'],
    carColors: {
      'apex-gtr': '#FF6B2C',
      'stratos-f10': '#D92B2B',
      'valkyrie-lmp': '#1F6FEB',
      'zenith-gt0': '#F2F4F8',
    },
    carDecals: {
      'apex-gtr': 'none',
      'stratos-f10': 'none',
      'valkyrie-lmp': 'none',
      'zenith-gt0': 'none',
    },
    carWheels: {
      'apex-gtr': 'alloy-silver',
      'stratos-f10': 'alloy-silver',
      'valkyrie-lmp': 'alloy-silver',
      'zenith-gt0': 'alloy-silver',
    },
    carLoadout: { ...DEFAULT_CAR_LOADOUT },
    equippedDashboardThemeId: 'classic-racing',
    dashboardCustomization: { ...DEFAULT_DASHBOARD_CUSTOMIZATION },
    unlockedDecals: ['none'],
    completedDailyDates: [],
    totalRaces: 0,
    wins: 0,
    consecutiveWins: 0,
    onlineRaces: 0,
    onlineWins: 0,
    averageWpm: 0,
    bestWpm: 0,
    averageAccuracy: 0,
    bestAccuracy: 0,
    accurateRacesCount: 0,
    totalTypingTimeSec: 0,
    newsRacesCompleted: 0,
    practiceBestWpm: 0,
    timeTrialBestSec: 0,
    championshipPoints: 0,
    rankingPoints: 0,
    league: 'bronze',
    demotionShield: 0,
    leagueHistory: [],
    rushCoins: 0,
    totalCoinsEarned: 0,
    totalCoinsSpent: 0,
    rushPoints: 0,
    totalPointsEarned: 0,
    totalPointsSpent: 0,
    favoriteCollection: 'Factory Motorsport',
    coinTransactions: [],
    rewardHistory: [],
    streak: createDefaultStreak('UTC'),
    inventory: createDefaultInventory(),
    friends: [],
    unlockedAchievements: {},
    raceHistory: [],
    createdAt: new Date().toISOString(),
    ...overrides,
  };
}

function makeRaceResult(overrides: Partial<RaceResultSummary> = {}): RaceResultSummary {
  return {
    id: `race_${Math.random().toString(36).slice(2, 8)}`,
    dateIso: new Date().toISOString(),
    mode: 'ai',
    trackId: 'apex-international',
    difficulty: 'intermediate',
    challengeTitle: 'Test Sprint',
    category: 'Practice',
    isNewsChallenge: false,
    playerId: 'user_test_1',
    playerName: 'TestDriver',
    carId: 'apex-gtr',
    carColor: '#FF6B2C',
    winnerName: 'TestDriver',
    playerPosition: 1,
    totalRaceTimeSec: 65,
    raceTimeLimitSec: 180,
    timedOut: false,
    endReason: 'podium',
    finishedCount: 3,
    finalWpm: 72,
    averageWpm: 70,
    highestWpm: 82,
    finalAccuracy: 98.5,
    correctChars: 360,
    correctWords: 70,
    incorrectChars: 5,
    totalWordsTyped: 71,
    totalDistanceM: 1200,
    finalSpeedKmh: 240,
    isPersonalBestWpm: true,
    wpmHistory: [],
    rankings: [],
    ...overrides,
  };
}

test('Catalog completeness: 7 leagues, 17 badges, 6 streak milestones, 16+ car skins, 10 dashboard themes', () => {
  assert.equal(LEAGUE_TIERS.length, 7);
  assert.equal(BADGE_CATALOG.length, 17);
  assert.equal(STREAK_MILESTONES.length, 6);
  const skins = COSMETIC_PRODUCTS.filter((p) => p.slot === 'skin');
  assert.ok(skins.length >= 16, `Expected at least 16 skins, got ${skins.length}`);
  assert.equal(DASHBOARD_THEMES.length, 10);
});

test('Competitive leagues: beginner protection in Bronze, promotion to Silver, demotion shield & buffer', () => {
  const bronzeLoss = evaluateCompetitiveRaceRank({
    currentRp: 50,
    currentLeague: 'bronze',
    demotionShield: 0,
    onlineRacesCompleted: 1,
    placement: 8,
    totalRacers: 8,
    averageWpm: 35,
    accuracy: 92,
  });
  assert.ok(bronzeLoss.rpDelta >= 0);
  assert.equal(bronzeLoss.newLeague, 'bronze');

  const promo = evaluateCompetitiveRaceRank({
    currentRp: 280,
    currentLeague: 'bronze',
    demotionShield: 0,
    onlineRacesCompleted: 6,
    placement: 1,
    totalRacers: 8,
    averageWpm: 78,
    accuracy: 98,
  });
  assert.equal(promo.newLeague, 'silver');
  assert.equal(promo.event, 'promotion');
  assert.ok(promo.demotionShieldAfter > 0);

  const shielded = evaluateCompetitiveRaceRank({
    currentRp: 300,
    currentLeague: 'gold',
    demotionShield: 2,
    onlineRacesCompleted: 20,
    placement: 8,
    totalRacers: 8,
    averageWpm: 40,
    accuracy: 88,
  });
  assert.equal(shielded.newLeague, 'gold');
  assert.equal(shielded.demotionShieldAfter, 1);
});

test('Achievement badges: unlock criteria & strict duplicate prevention', () => {
  const firstUnlock = evaluateBadgeUnlocks({
    existingUnlocked: {},
    averageWpm: 102,
    highestWpm: 112,
    accuracy: 99.2,
    previousBestWpm: 90,
    totalRaces: 50,
    wins: 50,
    onlineWins: 1,
    accurateRacesCount: 10,
    raceHistory: [
      makeRaceResult({ averageWpm: 98 }),
      makeRaceResult({ averageWpm: 100 }),
      makeRaceResult({ averageWpm: 101 }),
      makeRaceResult({ averageWpm: 99 }),
      makeRaceResult({ averageWpm: 102 }),
    ],
    wonCurrentRace: true,
    isMultiplayerWin: true,
  });

  assert.equal(firstUnlock.length, 16);

  const unlockedMap: Record<string, string> = {};
  for (const b of firstUnlock) unlockedMap[b.id] = new Date().toISOString();
  const secondUnlock = evaluateBadgeUnlocks({
    existingUnlocked: unlockedMap,
    averageWpm: 105,
    highestWpm: 115,
    accuracy: 99.5,
    previousBestWpm: 102,
    totalRaces: 51,
    wins: 51,
    onlineWins: 2,
    accurateRacesCount: 11,
    raceHistory: [
      makeRaceResult({ averageWpm: 100 }),
      makeRaceResult({ averageWpm: 101 }),
      makeRaceResult({ averageWpm: 102 }),
      makeRaceResult({ averageWpm: 103 }),
      makeRaceResult({ averageWpm: 105 }),
    ],
    wonCurrentRace: true,
    isMultiplayerWin: true,
  });
  assert.equal(secondUnlock.length, 0);
});

test('Daily Streak: requires 60s+, same-day dedupe, missed-day reset, and all 6 milestone unlocks', () => {
  const baseDayMs = Date.UTC(2026, 5, 1, 12, 0, 0);

  const shortRun = evaluateDailyStreak({
    streak: createDefaultStreak('UTC'),
    durationSec: 45,
    serverNowMs: baseDayMs,
  });
  assert.equal(shortRun.qualified, false);
  assert.equal(shortRun.nextStreak.currentStreak, 0);

  const d1 = evaluateDailyStreak({
    streak: createDefaultStreak('UTC'),
    durationSec: 62,
    serverNowMs: baseDayMs,
  });
  assert.equal(d1.qualified, true);
  assert.equal(d1.incremented, true);
  assert.equal(d1.nextStreak.currentStreak, 1);

  const d1Again = evaluateDailyStreak({
    streak: d1.nextStreak,
    durationSec: 90,
    serverNowMs: baseDayMs + 3600_000,
  });
  assert.equal(d1Again.incremented, false);
  assert.equal(d1Again.nextStreak.currentStreak, 1);

  let streakState = d1.nextStreak;
  const triggeredDays: number[] = [];
  for (let day = 1; day < 100; day++) {
    const res = evaluateDailyStreak({
      streak: streakState,
      durationSec: 65,
      serverNowMs: baseDayMs + day * 86_400_000,
    });
    streakState = res.nextStreak;
    for (const ms of res.newlyUnlockedMilestones) triggeredDays.push(ms.days);
  }
  assert.equal(streakState.currentStreak, 100);
  assert.deepEqual(triggeredDays, [3, 7, 14, 30, 60, 100]);

  const missed = evaluateDailyStreak({
    streak: streakState,
    durationSec: 65,
    serverNowMs: baseDayMs + 101 * 86_400_000,
  });
  assert.equal(missed.resetOccurred, true);
  assert.equal(missed.nextStreak.currentStreak, 1);
  assert.equal(missed.nextStreak.longestStreak, 100);
});

test('Dual virtual currency (Rush Coins & Rush Points), cosmetic shop purchase, permanent inventory & equip', () => {
  const startProfile = makeTestProfile();
  const race = makeRaceResult({
    mode: 'multiplayer',
    averageWpm: 72,
    highestWpm: 85,
    finalAccuracy: 98.5,
  });

  const prog = applyVerifiedSessionProgression({
    profile: startProfile,
    sessionKind: 'race',
    raceResult: race,
    verifiedOnlineRace: true,
    serverNowMs: Date.UTC(2026, 5, 1, 14, 0, 0),
  });

  assert.ok(prog.coinsEarnedTotal > 0, 'Must earn Rush Coins');
  assert.ok(prog.pointsEarnedTotal > 0, 'Must earn Rush Points');
  assert.equal(prog.updatedProfile.rushCoins, prog.coinsEarnedTotal);
  assert.equal(prog.updatedProfile.rushPoints, prog.pointsEarnedTotal);
  assert.ok(prog.updatedProfile.rankingPoints > 0, 'Verified online race must award RP');

  const funded = {
    ...prog.updatedProfile,
    rushCoins: 500,
    rushPoints: 500,
  };

  const buySkin = purchaseCosmeticReward({
    profile: funded,
    itemId: 'skin-crimson-corsa',
    serverNowMs: Date.now(),
  });
  assert.equal(buySkin.ok, true);
  assert.ok(buySkin.updatedProfile);
  assert.ok(buySkin.updatedProfile.rushCoins < 500);
  assert.ok(buySkin.updatedProfile.inventory.ownedItemIds.includes('skin-crimson-corsa'));

  const dupBuy = purchaseCosmeticReward({
    profile: buySkin.updatedProfile,
    itemId: 'skin-crimson-corsa',
    serverNowMs: Date.now(),
  });
  assert.equal(dupBuy.ok, false);

  const msBuy = purchaseCosmeticReward({
    profile: buySkin.updatedProfile,
    itemId: 'skin-solar-carbon',
    serverNowMs: Date.now(),
  });
  assert.equal(msBuy.ok, false);

  const eqSkin = equipCosmeticReward({
    profile: buySkin.updatedProfile,
    itemId: 'skin-crimson-corsa',
  });
  assert.equal(eqSkin.ok, true);
  assert.equal(eqSkin.updatedProfile?.carLoadout.skinId, 'skin-crimson-corsa');

  const eqUnowned = equipCosmeticReward({
    profile: eqSkin.updatedProfile!,
    itemId: 'dash-legendary-edition',
  });
  assert.equal(eqUnowned.ok, false);

  const broke = { ...funded, rushCoins: 10, rushPoints: 10 };
  const tooExpensive = purchaseCosmeticReward({
    profile: broke,
    itemId: 'dash-legendary-edition',
    serverNowMs: Date.now(),
  });
  assert.equal(tooExpensive.ok, false);
});

test('Anti-cheat validation rejects impossible WPM, accuracy, and CPS values', () => {
  const ok = validatePracticeSubmission({
    averageWpm: 88,
    highestWpm: 102,
    accuracy: 97.4,
    durationSec: 60,
    correctChars: 440,
  });
  assert.equal(ok.valid, true);

  const impossibleWpm = validatePracticeSubmission({
    averageWpm: 310,
    highestWpm: 320,
    accuracy: 100,
    durationSec: 30,
    correctChars: 750,
  });
  assert.equal(impossibleWpm.valid, false);

  const badAcc = validatePracticeSubmission({
    averageWpm: 70,
    highestWpm: 80,
    accuracy: 120,
    durationSec: 40,
    correctChars: 200,
  });
  assert.equal(badAcc.valid, false);
});

test('All 9 Leaderboards assign strict unique 1..N ranks with deterministic tie-breaking', () => {
  const entries: LeaderboardEntry[] = [
    {
      id: 'u1',
      username: 'Alpha',
      carId: 'apex-gtr',
      countryCode: 'US',
      league: 'gold',
      rankingPoints: 820,
      weeklyRp: 120,
      monthlyRp: 310,
      onlineRaces: 8,
      onlineWins: 4,
      currentStreak: 9,
      highestWpm: 95,
      averageWpm: 88,
      highestAccuracy: 99.1,
      wins: 14,
      totalRaces: 22,
      championshipPoints: 180,
      bestPerformanceScore: 940,
      weeklyWpm: 92,
      monthlyWpm: 95,
      verified: true,
      updatedAt: new Date().toISOString(),
    },
    {
      id: 'u2',
      username: 'Bravo',
      carId: 'stratos-f10',
      countryCode: 'IN',
      league: 'silver',
      rankingPoints: 410,
      weeklyRp: 180,
      monthlyRp: 410,
      onlineRaces: 5,
      onlineWins: 2,
      currentStreak: 4,
      highestWpm: 105,
      averageWpm: 94,
      highestAccuracy: 97.5,
      wins: 20,
      totalRaces: 30,
      championshipPoints: 210,
      bestPerformanceScore: 970,
      weeklyWpm: 105,
      monthlyWpm: 105,
      verified: true,
      updatedAt: new Date().toISOString(),
    },
  ];

  const boards = [
    'global',
    'weekly',
    'monthly',
    'friends',
    'country',
    'online',
    'bestWpm',
    'accuracy',
    'wins',
  ] as const;

  for (const board of boards) {
    const ranked = rankLeaderboardEntries({
      entries,
      board,
      countryCode: 'US',
      friendNames: ['Bravo'],
      currentUserId: 'u1',
    });
    const seenRanks = new Set<number>();
    ranked.forEach((row, idx) => {
      assert.equal(row.rank, idx + 1, `Board ${board} must have sequential unique ranks`);
      assert.ok(!seenRanks.has(row.rank!));
      seenRanks.add(row.rank!);
    });
  }

  assert.equal(rankLeaderboardEntries({ entries, board: 'bestWpm' })[0].id, 'u2');
  assert.equal(rankLeaderboardEntries({ entries, board: 'accuracy' })[0].id, 'u1');
  assert.equal(rankLeaderboardEntries({ entries, board: 'wins' })[0].id, 'u2');
});

test('FAIR RACING PROOF: Legendary fully customized car has 100% identical physics to stock Common car', () => {
  const stockGrid: RacerState[] = createAIRaceGrid({
    playerName: 'StockDriver',
    playerCarId: 'apex-gtr',
    playerColor: '#FF6B2C',
    playerDecalId: 'none',
    playerWheelStyle: 'alloy-silver',
    playerNumber: 1,
    difficulty: 'intermediate',
    soloTimeTrial: true,
    seed: 42,
  });

  const legendaryGrid: RacerState[] = createAIRaceGrid({
    playerName: 'LegendDriver',
    playerCarId: 'apex-gtr',
    playerColor: '#F5C542',
    playerDecalId: 'gold-telemetry',
    playerWheelStyle: 'championship-gold',
    playerNumber: 1,
    difficulty: 'intermediate',
    soloTimeTrial: true,
    seed: 42,
  }).map((r) => ({
    ...r,
    cosmeticLoadout: {
      ...DEFAULT_CAR_LOADOUT,
      skinId: 'skin-apex-champion-gold',
      paintFinish: 'carbon-fiber' as const,
      spoilerId: 'hyper-wing' as const,
      bodyKitId: 'widebody' as const,
      underglowId: 'violet-hyper' as const,
      visualEffectId: 'champion-aura' as const,
      numberPlateText: 'LEGEND-1',
    },
  }));

  const metrics: TypingMetrics = {
    ...computeTypingMetrics(createTypingEngine('a'.repeat(300)), 10),
    typed: 'a'.repeat(120),
    cursorIndex: 120,
    correctChars: 120,
    incorrectChars: 0,
    correctWords: 24,
    totalWordsTyped: 24,
    currentWpm: 76,
    averageWpm: 74,
    highestWpm: 80,
    accuracy: 100,
    completionPct: 40,
    isComplete: false,
  };

  let stateA: RacerState[] = stockGrid;
  let stateB: RacerState[] = legendaryGrid;
  for (let frame = 1; frame <= 180; frame++) {
    const dt = 1 / 60;
    const elapsed = frame * dt;
    stateA = stepRaceSimulation({
      racers: stateA,
      playerMetrics: metrics,
      targetCharCount: 300,
      totalDistanceM: 1200,
      totalLaps: 2,
      raceElapsedSec: elapsed,
      dt,
    }).racers;
    stateB = stepRaceSimulation({
      racers: stateB,
      playerMetrics: metrics,
      targetCharCount: 300,
      totalDistanceM: 1200,
      totalLaps: 2,
      raceElapsedSec: elapsed,
      dt,
    }).racers;
  }

  assert.equal(stateA[0].speedKmh, stateB[0].speedKmh, 'Cosmetics must NEVER change speed');
  assert.equal(stateA[0].distanceM, stateB[0].distanceM, 'Cosmetics must NEVER change distance');
  assert.equal(stateA[0].progress, stateB[0].progress, 'Cosmetics must NEVER change race progress');
});

test('Personal Improvement Dashboard computes weekly/monthly buckets and improvement %', () => {
  const now = Date.now();
  const profile = makeTestProfile({
    totalRaces: 4,
    wins: 2,
    averageWpm: 68,
    bestWpm: 80,
    averageAccuracy: 97.2,
    bestAccuracy: 99,
    totalTypingTimeSec: 260,
    raceHistory: [
      makeRaceResult({ dateIso: new Date(now - 2 * 86_400_000).toISOString(), averageWpm: 55, finalAccuracy: 95 }),
      makeRaceResult({ dateIso: new Date(now - 1 * 86_400_000).toISOString(), averageWpm: 65, finalAccuracy: 97 }),
      makeRaceResult({ dateIso: new Date(now - 3600_000).toISOString(), averageWpm: 75, finalAccuracy: 98.5 }),
      makeRaceResult({ dateIso: new Date(now - 600_000).toISOString(), averageWpm: 80, finalAccuracy: 99 }),
    ],
  });

  const dash = computeImprovementDashboard(profile, now);
  assert.equal(dash.weeklyPoints.length, 7);
  assert.equal(dash.monthlyPoints.length, 6);
  assert.ok(dash.wpmImprovementPct > 0);
  assert.equal(dash.winRatePct, 50);
});

test('Zero-typing timeout race awards 0 accuracy badges and 0 false reward popups', () => {
  const startProfile = makeTestProfile();
  const timeoutZeroRace = makeRaceResult({
    endReason: 'timeout-none',
    timedOut: true,
    finishedCount: 0,
    playerPosition: 8,
    finalWpm: 0,
    averageWpm: 0,
    highestWpm: 0,
    finalAccuracy: 100,
    correctChars: 0,
    incorrectChars: 0,
    totalWordsTyped: 0,
    totalRaceTimeSec: 6,
  });

  const prog = applyVerifiedSessionProgression({
    profile: startProfile,
    sessionKind: 'race',
    raceResult: timeoutZeroRace,
    serverNowMs: Date.UTC(2026, 5, 2, 12, 0, 0),
  });

  assert.equal(prog.newlyUnlockedBadges.length, 0, 'Must not unlock accuracy badges on 0 typed characters');
  assert.equal(prog.revealEvents.length, 0, 'Must not trigger false reward reveal overlay on timeout');
  assert.equal(prog.updatedProfile.accurateRacesCount, 0, 'Must not count 0-char timeout as accurate race');
  assert.equal(prog.coinsEarnedTotal, 0, 'Must not award coins on timeout with no finisher');
});

