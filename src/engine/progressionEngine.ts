import type {
  AchievementDef,
  CarDecalId,
  CarModelId,
  DailyStreakState,
  LeaderboardEntry,
  LeagueHistoryEntry,
  LeagueId,
  PlayerInventoryState,
  RaceResultSummary,
  RewardHistoryRecord,
  RewardItemDef,
  RewardRevealEvent,
  RushCoinTransaction,
  UserProfile,
  WheelStyleId,
} from '../types/game';
import {
  COSMETIC_PRODUCT_MAP,
  DEFAULT_CAR_LOADOUT,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
  DEFAULT_OWNED_COSMETIC_IDS,
  type CurrencyType,
} from '../data/cosmetics';

// ============================================================================
// 1. COMPETITIVE LEAGUES & RANKING POINTS (RP)
// ============================================================================

export interface LeagueTierDef {
  id: LeagueId;
  name: string;
  order: number;
  minRp: number;
  nextLeagueId: LeagueId | null;
  nextLeagueMinRp: number | null;
  accentHex: string;
  demotionBufferRp: number;
  beginnerProtection: boolean;
  maxLossPerRace: number; // 0 = cannot lose RP
}

export const LEAGUE_TIERS: LeagueTierDef[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    order: 1,
    minRp: 0,
    nextLeagueId: 'silver',
    nextLeagueMinRp: 300,
    accentHex: '#CD7F32',
    demotionBufferRp: 0,
    beginnerProtection: true,
    maxLossPerRace: 0,
  },
  {
    id: 'silver',
    name: 'Silver',
    order: 2,
    minRp: 300,
    nextLeagueId: 'gold',
    nextLeagueMinRp: 700,
    accentHex: '#C0C8D2',
    demotionBufferRp: 25,
    beginnerProtection: true,
    maxLossPerRace: 8,
  },
  {
    id: 'gold',
    name: 'Gold',
    order: 3,
    minRp: 700,
    nextLeagueId: 'platinum',
    nextLeagueMinRp: 1200,
    accentHex: '#F5C542',
    demotionBufferRp: 30,
    beginnerProtection: false,
    maxLossPerRace: 16,
  },
  {
    id: 'platinum',
    name: 'Platinum',
    order: 4,
    minRp: 1200,
    nextLeagueId: 'diamond',
    nextLeagueMinRp: 1800,
    accentHex: '#38BDF8',
    demotionBufferRp: 35,
    beginnerProtection: false,
    maxLossPerRace: 20,
  },
  {
    id: 'diamond',
    name: 'Diamond',
    order: 5,
    minRp: 1800,
    nextLeagueId: 'master',
    nextLeagueMinRp: 2500,
    accentHex: '#818CF8',
    demotionBufferRp: 40,
    beginnerProtection: false,
    maxLossPerRace: 24,
  },
  {
    id: 'master',
    name: 'Master',
    order: 6,
    minRp: 2500,
    nextLeagueId: 'grandmaster',
    nextLeagueMinRp: 3400,
    accentHex: '#F97316',
    demotionBufferRp: 45,
    beginnerProtection: false,
    maxLossPerRace: 28,
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    order: 7,
    minRp: 3400,
    nextLeagueId: null,
    nextLeagueMinRp: null,
    accentHex: '#EF4444',
    demotionBufferRp: 50,
    beginnerProtection: false,
    maxLossPerRace: 32,
  },
];

export const LEAGUE_MAP: Record<LeagueId, LeagueTierDef> = LEAGUE_TIERS.reduce(
  (acc, tier) => {
    acc[tier.id] = tier;
    return acc;
  },
  {} as Record<LeagueId, LeagueTierDef>
);

export const SUPPORTED_COUNTRIES: Array<{ code: string; name: string }> = [
  { code: 'US', name: 'United States' },
  { code: 'IN', name: 'India' },
  { code: 'GB', name: 'United Kingdom' },
  { code: 'CA', name: 'Canada' },
  { code: 'DE', name: 'Germany' },
  { code: 'JP', name: 'Japan' },
  { code: 'AU', name: 'Australia' },
  { code: 'FR', name: 'France' },
  { code: 'BR', name: 'Brazil' },
  { code: 'KR', name: 'South Korea' },
  { code: 'NL', name: 'Netherlands' },
  { code: 'SG', name: 'Singapore' },
  { code: 'SE', name: 'Sweden' },
  { code: 'ES', name: 'Spain' },
  { code: 'IT', name: 'Italy' },
  { code: 'GLOBAL', name: 'International' },
];

export function getLeagueForRp(rp: number): LeagueTierDef {
  const safeRp = Math.max(0, Math.round(rp));
  let matched = LEAGUE_TIERS[0];
  for (const tier of LEAGUE_TIERS) {
    if (safeRp >= tier.minRp) {
      matched = tier;
    }
  }
  return matched;
}

export function getLeagueProgress(rp: number, leagueId?: LeagueId): {
  current: LeagueTierDef;
  next: LeagueTierDef | null;
  rpInTier: number;
  rpNeededForNext: number;
  progressPct: number;
} {
  const current = leagueId ? LEAGUE_MAP[leagueId] : getLeagueForRp(rp);
  const next = current.nextLeagueId ? LEAGUE_MAP[current.nextLeagueId] : null;
  if (!next) {
    return {
      current,
      next: null,
      rpInTier: Math.max(0, rp - current.minRp),
      rpNeededForNext: 0,
      progressPct: 100,
    };
  }
  const span = Math.max(1, next.minRp - current.minRp);
  const rpInTier = Math.max(0, rp - current.minRp);
  const rpNeededForNext = Math.max(0, next.minRp - rp);
  const progressPct = Math.min(100, Math.max(0, Math.round((rpInTier / span) * 100)));
  return { current, next, rpInTier, rpNeededForNext, progressPct };
}

export interface CompetitiveRpOutcome {
  rpDelta: number;
  newRp: number;
  previousLeague: LeagueId;
  newLeague: LeagueId;
  demotionShieldAfter: number;
  event: 'promotion' | 'demotion' | 'match';
  historyEntry: LeagueHistoryEntry;
}

/**
 * Authoritative competitive RP, promotion, demotion & beginner-protection calculator.
 * Only verified online races should invoke this.
 */
export function evaluateCompetitiveRaceRank(params: {
  currentRp: number;
  currentLeague: LeagueId;
  demotionShield: number;
  onlineRacesCompleted: number;
  placement: number; // 1..8
  totalRacers: number; // 1..8
  averageWpm: number;
  accuracy: number;
  timedOutNoFinisher?: boolean;
  consistentRecentPace?: boolean;
  nowIso?: string;
}): CompetitiveRpOutcome {
  const {
    currentRp,
    currentLeague,
    demotionShield,
    onlineRacesCompleted,
    placement,
    totalRacers,
    averageWpm,
    accuracy,
    timedOutNoFinisher = false,
    consistentRecentPace = false,
    nowIso = new Date().toISOString(),
  } = params;

  const tier = LEAGUE_MAP[currentLeague] || LEAGUE_TIERS[0];
  const clampedRacers = Math.max(1, Math.min(8, totalRacers));
  const clampedPlace = Math.max(1, Math.min(clampedRacers, placement));

  // Placement base RP (normalized for room sizes 2..8)
  let basePlacementRp = 0;
  if (timedOutNoFinisher) {
    basePlacementRp = -10;
  } else if (clampedRacers === 1) {
    basePlacementRp = 12;
  } else {
    const rankRatio = (clampedPlace - 1) / Math.max(1, clampedRacers - 1); // 0 = 1st, 1 = last
    if (clampedPlace === 1) basePlacementRp = 45;
    else if (clampedPlace === 2) basePlacementRp = 30;
    else if (clampedPlace === 3) basePlacementRp = 20;
    else if (rankRatio <= 0.5) basePlacementRp = 10;
    else if (rankRatio <= 0.72) basePlacementRp = -6;
    else if (rankRatio <= 0.88) basePlacementRp = -14;
    else basePlacementRp = -22;
  }

  // Performance & consistency bonuses
  let perfBonus = 0;
  if (accuracy >= 98) perfBonus += 10;
  else if (accuracy >= 95) perfBonus += 5;
  else if (accuracy < 80) perfBonus -= 6;

  if (averageWpm >= 100) perfBonus += 14;
  else if (averageWpm >= 80) perfBonus += 9;
  else if (averageWpm >= 60) perfBonus += 5;
  else if (averageWpm >= 40) perfBonus += 2;

  if (consistentRecentPace) {
    perfBonus += 5;
  }

  let rawDelta = Math.round(basePlacementRp + perfBonus);

  // Beginner protection rules:
  // - Bronze never loses RP.
  // - Silver caps loss at -8 RP.
  // - Any player in their first 5 online races caps loss at -5 RP.
  if (rawDelta < 0) {
    let maxLoss = tier.maxLossPerRace;
    if (onlineRacesCompleted < 5) {
      maxLoss = Math.min(maxLoss, 5);
    }
    if (maxLoss === 0) {
      rawDelta = 0;
    } else {
      rawDelta = Math.max(-maxLoss, rawDelta);
    }
  }

  const newRp = Math.max(0, currentRp + rawDelta);
  let newLeague: LeagueId = currentLeague;
  let nextShield = Math.max(0, demotionShield);
  let event: 'promotion' | 'demotion' | 'match' = 'match';

  // Promotion check: can promote one or more tiers if RP crosses threshold
  const targetTierByRp = getLeagueForRp(newRp);
  if (targetTierByRp.order > tier.order) {
    newLeague = targetTierByRp.id;
    nextShield = 2; // 2-match demotion protection right after promoting
    event = 'promotion';
  } else if (newRp < tier.minRp && tier.order > 1) {
    // Demotion check: protected by demotion shield and demotion buffer
    if (nextShield > 0) {
      nextShield -= 1;
    } else if (newRp <= tier.minRp - tier.demotionBufferRp) {
      const lowerTier = LEAGUE_TIERS.find((t) => t.order === tier.order - 1) || LEAGUE_TIERS[0];
      newLeague = lowerTier.id;
      nextShield = 1;
      event = 'demotion';
    }
  } else if (nextShield > 0 && rawDelta < 0) {
    nextShield -= 1;
  }

  const historyEntry: LeagueHistoryEntry = {
    id: `lh_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    dateIso: nowIso,
    fromLeague: currentLeague,
    toLeague: newLeague,
    event,
    rpDelta: rawDelta,
    rpAfter: newRp,
    placement: clampedPlace,
    wpm: Math.round(averageWpm),
    accuracy: Math.round(accuracy * 10) / 10,
  };

  return {
    rpDelta: rawDelta,
    newRp,
    previousLeague: currentLeague,
    newLeague,
    demotionShieldAfter: nextShield,
    event,
    historyEntry,
  };
}

// ============================================================================
// 2. PERMANENT ACHIEVEMENT BADGES (SPEED, ACCURACY, CONSISTENCY, RACING, STREAK)
// ============================================================================

export const BADGE_CATALOG: AchievementDef[] = [
  // Speed badges
  {
    id: 'speed-starter',
    title: 'Speed Starter',
    description: 'Reach 30+ WPM in a completed typing race or challenge.',
    category: 'speed',
    coinReward: 50,
    requirementLabel: '30 WPM',
  },
  {
    id: 'speed-runner',
    title: 'Speed Runner',
    description: 'Reach 40+ WPM in a completed typing race or challenge.',
    category: 'speed',
    coinReward: 75,
    requirementLabel: '40 WPM',
  },
  {
    id: 'speed-demon',
    title: 'Speed Demon',
    description: 'Blaze through the track at 60+ WPM average speed.',
    category: 'speed',
    coinReward: 125,
    requirementLabel: '60 WPM',
  },
  {
    id: 'lightning-fingers',
    title: 'Lightning Fingers',
    description: 'Hit 80+ WPM in a verified race or typing challenge.',
    category: 'speed',
    coinReward: 200,
    requirementLabel: '80 WPM',
  },
  {
    id: 'typing-legend',
    title: 'Typing Legend',
    description: 'Achieve an elite 100+ WPM average in a completed session.',
    category: 'speed',
    coinReward: 350,
    requirementLabel: '100 WPM',
  },
  // Accuracy badges
  {
    id: 'accurate',
    title: 'Accurate',
    description: 'Finish a race or challenge with 95% or higher accuracy.',
    category: 'accuracy',
    coinReward: 75,
    requirementLabel: '95% Accuracy',
  },
  {
    id: 'precision-master',
    title: 'Precision Master',
    description: 'Maintain 98% or higher typing accuracy to the checkered flag.',
    category: 'accuracy',
    coinReward: 150,
    requirementLabel: '98% Accuracy',
  },
  {
    id: 'perfect-typist',
    title: 'Perfect Typist',
    description: 'Deliver surgical precision with 99%+ typing accuracy.',
    category: 'accuracy',
    coinReward: 250,
    requirementLabel: '99% Accuracy',
  },
  // Consistency badges
  {
    id: 'consistent-racer',
    title: 'Consistent Racer',
    description: 'Maintain stable WPM (within ±8 WPM spread) across 5 consecutive races.',
    category: 'consistency',
    coinReward: 150,
    requirementLabel: '5 Stable Races',
  },
  {
    id: 'focus-master',
    title: 'Focus Master',
    description: 'Complete 10 accurate races with 95% or higher accuracy.',
    category: 'consistency',
    coinReward: 200,
    requirementLabel: '10 Accurate Races',
  },
  {
    id: 'improvement-champion',
    title: 'Improvement Champion',
    description: 'Surpass your previous personal best WPM in a completed race.',
    category: 'consistency',
    coinReward: 125,
    requirementLabel: 'Beat Personal Best',
  },
  // Racing badges
  {
    id: 'first-victory',
    title: 'First Victory',
    description: 'Take the checkered flag in 1st place.',
    category: 'racing',
    coinReward: 100,
    requirementLabel: '1 Race Win',
  },
  {
    id: 'wins-10',
    title: '10 Race Wins',
    description: 'Claim 10 checkered-flag victories across competitive grids.',
    category: 'racing',
    coinReward: 200,
    requirementLabel: '10 Wins',
  },
  {
    id: 'wins-25',
    title: '25 Race Wins',
    description: 'Dominate the field with 25 career race victories.',
    category: 'racing',
    coinReward: 350,
    requirementLabel: '25 Wins',
  },
  {
    id: 'wins-50',
    title: '50 Race Wins',
    description: 'Cement championship legacy with 50 career victories.',
    category: 'racing',
    coinReward: 600,
    requirementLabel: '50 Wins',
  },
  {
    id: 'multiplayer-champion',
    title: 'Multiplayer Champion',
    description: 'Win a verified online multiplayer race against live opponents.',
    category: 'racing',
    coinReward: 250,
    requirementLabel: 'Online MP Win',
  },
  // Special Streak Milestone Badge
  {
    id: 'streak-7-flame',
    title: '7-Day Iron Streak',
    description: 'Complete 7 consecutive qualifying daily typing sessions (60s+ each).',
    category: 'streak',
    coinReward: 0, // 300 coins awarded directly by the 7-day streak milestone
    requirementLabel: '7-Day Streak',
  },
];

export const BADGE_MAP: Record<string, AchievementDef> = BADGE_CATALOG.reduce(
  (acc, badge) => {
    acc[badge.id] = badge;
    return acc;
  },
  {} as Record<string, AchievementDef>
);

export function hasConsistentLastFiveRaces(raceHistory: RaceResultSummary[]): boolean {
  const completed = raceHistory.filter((r) => r.averageWpm > 0 && r.endReason !== 'timeout-none').slice(0, 5);
  if (completed.length < 5) return false;
  const wpms = completed.map((r) => r.averageWpm);
  const min = Math.min(...wpms);
  const max = Math.max(...wpms);
  return max - min <= 16; // within ±8 WPM around the center
}

/**
 * Evaluates all permanent badge unlocks for a completed race or practice session.
 * Guarantees duplicate badge prevention: any badge already in `existingUnlocked` is skipped.
 */
export function evaluateBadgeUnlocks(params: {
  existingUnlocked: Record<string, string>;
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  correctChars?: number;
  timedOutNoFinisher?: boolean;
  previousBestWpm: number;
  totalRaces: number;
  wins: number;
  onlineWins: number;
  accurateRacesCount: number;
  raceHistory: RaceResultSummary[];
  wonCurrentRace: boolean;
  isMultiplayerWin: boolean;
}): AchievementDef[] {
  const {
    existingUnlocked,
    averageWpm,
    highestWpm,
    accuracy,
    correctChars,
    timedOutNoFinisher,
    previousBestWpm,
    wins,
    onlineWins,
    accurateRacesCount,
    raceHistory,
    wonCurrentRace,
    isMultiplayerWin,
  } = params;

  const unlockedNow: AchievementDef[] = [];
  const check = (id: string, condition: boolean) => {
    if (!existingUnlocked[id] && condition && BADGE_MAP[id]) {
      unlockedNow.push(BADGE_MAP[id]);
    }
  };

  const hasSubstantialTyping =
    !timedOutNoFinisher &&
    averageWpm > 0 &&
    (typeof correctChars === 'number' ? correctChars >= 15 : true);

  const bestSessionWpm = Math.max(averageWpm, highestWpm);
  check('speed-starter', averageWpm >= 30 || bestSessionWpm >= 30);
  check('speed-runner', averageWpm >= 40);
  check('speed-demon', averageWpm >= 60);
  check('lightning-fingers', averageWpm >= 80 || highestWpm >= 80);
  check('typing-legend', averageWpm >= 100);

  check('accurate', hasSubstantialTyping && accuracy >= 95);
  check('precision-master', hasSubstantialTyping && accuracy >= 98);
  check('perfect-typist', hasSubstantialTyping && accuracy >= 99);

  check('consistent-racer', hasConsistentLastFiveRaces(raceHistory));
  check('focus-master', accurateRacesCount >= 10);
  check('improvement-champion', previousBestWpm > 0 && averageWpm > previousBestWpm);

  check('first-victory', wins >= 1 || wonCurrentRace);
  check('wins-10', wins >= 10);
  check('wins-25', wins >= 25);
  check('wins-50', wins >= 50);
  check('multiplayer-champion', onlineWins >= 1 || isMultiplayerWin);

  return unlockedNow;
}

// ============================================================================
// 3. DAILY STREAK SYSTEM & MILESTONE REWARDS
// ============================================================================

export const QUALIFYING_STREAK_MIN_SEC = 60; // Minimum 60 seconds completed session

export interface StreakMilestoneDef {
  days: number;
  title: string;
  rewardSummary: string;
  coins: number;
  badgeId?: string;
  rewardItemId?: string;
  unlockCarId?: CarModelId;
  unlockDecalId?: CarDecalId;
  accentHex: string;
}

export const STREAK_MILESTONES: StreakMilestoneDef[] = [
  {
    days: 3,
    title: '3-Day Ignition',
    rewardSummary: '100 Rush Coins',
    coins: 100,
    accentHex: '#FF6B2C',
  },
  {
    days: 7,
    title: '7-Day Iron Streak',
    rewardSummary: 'Special Badge + 300 Rush Coins',
    coins: 300,
    badgeId: 'streak-7-flame',
    accentHex: '#F5C542',
  },
  {
    days: 14,
    title: '14-Day Carbon Discipline',
    rewardSummary: 'Exclusive Profile Frame (Carbon Apex Flame)',
    coins: 0,
    rewardItemId: 'frame-carbon-flame',
    accentHex: '#38BDF8',
  },
  {
    days: 30,
    title: '30-Day Grand Prix Habit',
    rewardSummary: 'Special Car Skin (Solar Carbon GT Livery)',
    coins: 0,
    rewardItemId: 'skin-solar-carbon',
    unlockDecalId: 'gold-telemetry',
    accentHex: '#A855F7',
  },
  {
    days: 60,
    title: '60-Day Endurance Legend',
    rewardSummary: 'Rare Vehicle (Zenith GT-Zero Hypercar)',
    coins: 0,
    rewardItemId: 'car-zenith-gt0',
    unlockCarId: 'zenith-gt0',
    accentHex: '#35B779',
  },
  {
    days: 100,
    title: '100-Day Hall of Speed',
    rewardSummary: 'Legendary Typing Title (Grand Apex Typist)',
    coins: 0,
    rewardItemId: 'title-grand-apex-legend',
    accentHex: '#EF4444',
  },
];

export function sanitizeTimezone(tz?: string): string {
  const candidate = (tz || 'UTC').trim();
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: candidate }).format(new Date());
    return candidate;
  } catch {
    return 'UTC';
  }
}

/**
 * Formats a server UTC timestamp into YYYY-MM-DD in the player's selected timezone.
 */
export function formatDateInTimezone(serverNowMs: number, timezone: string): string {
  const safeTz = sanitizeTimezone(timezone);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date(serverNowMs));
  const y = parts.find((p) => p.type === 'year')?.value || '2026';
  const m = parts.find((p) => p.type === 'month')?.value || '01';
  const d = parts.find((p) => p.type === 'day')?.value || '01';
  return `${y}-${m}-${d}`;
}

export function calendarDaysBetween(earlierYmd: string, laterYmd: string): number {
  const [y1, m1, d1] = earlierYmd.split('-').map(Number);
  const [y2, m2, d2] = laterYmd.split('-').map(Number);
  if (!y1 || !m1 || !d1 || !y2 || !m2 || !d2) return 0;
  const utc1 = Date.UTC(y1, m1 - 1, d1);
  const utc2 = Date.UTC(y2, m2 - 1, d2);
  return Math.round((utc2 - utc1) / 86_400_000);
}

export interface DailyStreakEvaluation {
  qualified: boolean;
  incremented: boolean;
  resetOccurred: boolean;
  sameDayAlreadyCounted: boolean;
  todayLocalDate: string;
  nextStreak: DailyStreakState;
  newlyUnlockedMilestones: StreakMilestoneDef[];
}

/**
 * Server-authoritative Daily Streak evaluator.
 * - Requires durationSec >= 60 to qualify.
 * - Uses authoritative server timestamp + player's selected timezone.
 * - Prevents multiple sessions on the same calendar day from incrementing repeatedly.
 * - Automatically grants newly crossed streak milestone rewards without duplicates.
 */
export function evaluateDailyStreak(params: {
  streak: DailyStreakState;
  durationSec: number;
  serverNowMs: number;
  isDailyChallenge?: boolean;
}): DailyStreakEvaluation {
  const safeTz = sanitizeTimezone(params.streak.timezone);
  const todayLocalDate = formatDateInTimezone(params.serverNowMs, safeTz);
  const next: DailyStreakState = {
    ...params.streak,
    timezone: safeTz,
    claimedMilestones: [...(params.streak.claimedMilestones || [])],
  };

  if (params.isDailyChallenge) {
    next.dailyChallengeCompletedDate = todayLocalDate;
  }

  if (params.durationSec < QUALIFYING_STREAK_MIN_SEC) {
    return {
      qualified: false,
      incremented: false,
      resetOccurred: false,
      sameDayAlreadyCounted: false,
      todayLocalDate,
      nextStreak: next,
      newlyUnlockedMilestones: [],
    };
  }

  // Same calendar day already counted -> do NOT increment streak again
  if (next.lastQualifyingDate === todayLocalDate) {
    return {
      qualified: true,
      incremented: false,
      resetOccurred: false,
      sameDayAlreadyCounted: true,
      todayLocalDate,
      nextStreak: next,
      newlyUnlockedMilestones: [],
    };
  }

  let resetOccurred = false;
  if (!next.lastQualifyingDate) {
    next.currentStreak = 1;
  } else {
    const diffDays = calendarDaysBetween(next.lastQualifyingDate, todayLocalDate);
    if (diffDays === 1) {
      next.currentStreak = Math.max(1, next.currentStreak + 1);
    } else if (diffDays > 1) {
      next.currentStreak = 1;
      resetOccurred = true;
    } else {
      // Clock/timezone shift backwards: never decrease or duplicate today
      return {
        qualified: true,
        incremented: false,
        resetOccurred: false,
        sameDayAlreadyCounted: true,
        todayLocalDate,
        nextStreak: next,
        newlyUnlockedMilestones: [],
      };
    }
  }

  next.longestStreak = Math.max(next.longestStreak, next.currentStreak);
  next.totalActiveDays = Math.max(0, next.totalActiveDays) + 1;
  next.lastQualifyingDate = todayLocalDate;

  // Automatically grant milestone rewards that haven't been claimed yet
  const claimedSet = new Set(next.claimedMilestones);
  const newlyUnlockedMilestones: StreakMilestoneDef[] = [];
  for (const m of STREAK_MILESTONES) {
    if (next.currentStreak >= m.days && !claimedSet.has(m.days)) {
      claimedSet.add(m.days);
      next.claimedMilestones.push(m.days);
      newlyUnlockedMilestones.push(m);
    }
  }
  next.claimedMilestones.sort((a, b) => a - b);

  return {
    qualified: true,
    incremented: true,
    resetOccurred,
    sameDayAlreadyCounted: false,
    todayLocalDate,
    nextStreak: next,
    newlyUnlockedMilestones,
  };
}

// ============================================================================
// 4. RUSH COINS & COSMETIC REWARDS CATALOG (ZERO PAY-TO-WIN)
// ============================================================================

export const REWARD_CATALOG: RewardItemDef[] = [
  // Cars (purely visual/collectible chassis — racing speed is driven 100% by typing skill)
  {
    id: 'car-apex-gtr',
    name: 'Apex GT-R',
    category: 'car',
    description: 'Standard-issue twin-turbo track coupe.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#FF6B2C',
    carId: 'apex-gtr',
  },
  {
    id: 'car-stratos-f10',
    name: 'Stratos F10',
    category: 'car',
    description: 'Mid-engine V10 circuit racer.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#D92B2B',
    carId: 'stratos-f10',
  },
  {
    id: 'car-valkyrie-lmp',
    name: 'Valkyrie LMP',
    category: 'car',
    description: 'Endurance prototype aero chassis.',
    priceCoins: 0,
    rarity: 'rare',
    accentHex: '#1F6FEB',
    carId: 'valkyrie-lmp',
  },
  {
    id: 'car-zenith-gt0',
    name: 'Zenith GT-Zero Hypercar',
    category: 'car',
    description: 'Rare championship hypercar — unlock via 60-day streak, career milestones, or Rush Coins.',
    priceCoins: 1800,
    rarity: 'legendary',
    milestoneDays: 60,
    accentHex: '#EAB308',
    carId: 'zenith-gt0',
  },
  // Car Skins / Decals
  {
    id: 'skin-apex-stripes',
    name: 'Apex Twin Stripes',
    category: 'skin',
    description: 'Classic center motorsport racing stripes.',
    priceCoins: 250,
    rarity: 'standard',
    accentHex: '#FF6B2C',
    decalId: 'apex-twin-stripes',
  },
  {
    id: 'skin-checkered-flag',
    name: 'Checkered Heritage',
    category: 'skin',
    description: 'High-contrast checkered racing livery.',
    priceCoins: 400,
    rarity: 'rare',
    accentHex: '#E5E7EB',
    decalId: 'checkered-flag',
  },
  {
    id: 'skin-monza-chevrons',
    name: 'Monza Aero Chevrons',
    category: 'skin',
    description: 'Directional aerodynamic chevron graphics.',
    priceCoins: 550,
    rarity: 'rare',
    accentHex: '#38BDF8',
    decalId: 'monza-chevrons',
  },
  {
    id: 'skin-gp-heritage',
    name: 'Grand Prix Heritage',
    category: 'skin',
    description: 'Iconic endurance racing side-band livery.',
    priceCoins: 750,
    rarity: 'epic',
    accentHex: '#35B779',
    decalId: 'gp-heritage',
  },
  {
    id: 'skin-solar-carbon',
    name: 'Solar Carbon GT Livery',
    category: 'skin',
    description: '30-Day Streak exclusive gold-telemetry carbon skin.',
    priceCoins: 0,
    rarity: 'legendary',
    milestoneOnly: true,
    milestoneDays: 30,
    accentHex: '#F5C542',
    decalId: 'gold-telemetry',
  },
  // Wheel Styles
  {
    id: 'wheel-alloy-silver',
    name: 'Forged Alloy Silver',
    category: 'wheel',
    description: 'Lightweight multi-spoke track wheels.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#CBD5E1',
    wheelStyle: 'alloy-silver',
  },
  {
    id: 'wheel-satin-black',
    name: 'Satin Carbon Black',
    category: 'wheel',
    description: 'Stealth satin-finish motorsport rims.',
    priceCoins: 200,
    rarity: 'standard',
    accentHex: '#475569',
    wheelStyle: 'satin-black',
  },
  {
    id: 'wheel-championship-gold',
    name: 'Championship Gold Rims',
    category: 'wheel',
    description: 'Anodized gold center-lock racing rims.',
    priceCoins: 450,
    rarity: 'rare',
    accentHex: '#F5C542',
    wheelStyle: 'championship-gold',
  },
  {
    id: 'wheel-carbon-orange',
    name: 'Apex Carbon Orange',
    category: 'wheel',
    description: 'Carbon weave barrel with signature orange lip.',
    priceCoins: 600,
    rarity: 'epic',
    accentHex: '#FF6B2C',
    wheelStyle: 'carbon-orange',
  },
  // Player Avatars
  {
    id: 'avatar-apex-helmet',
    name: 'Apex Racing Helmet',
    category: 'avatar',
    description: 'Signature full-face carbon visor emblem.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#FF6B2C',
  },
  {
    id: 'avatar-checkered-crest',
    name: 'Checkered Crest',
    category: 'avatar',
    description: 'Twin-flag Grand Prix driver crest.',
    priceCoins: 220,
    rarity: 'standard',
    accentHex: '#35B779',
  },
  {
    id: 'avatar-turbo-piston',
    name: 'Twin-Turbo Piston',
    category: 'avatar',
    description: 'Precision machined telemetry emblem.',
    priceCoins: 380,
    rarity: 'rare',
    accentHex: '#38BDF8',
  },
  {
    id: 'avatar-telemetry-crown',
    name: 'Velocity Crown',
    category: 'avatar',
    description: 'Elite league championship crest.',
    priceCoins: 850,
    rarity: 'epic',
    accentHex: '#F5C542',
  },
  // Profile Frames
  {
    id: 'frame-slate-steel',
    name: 'Slate Steel Frame',
    category: 'frame',
    description: 'Clean motorsport carbon border.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#4B5563',
  },
  {
    id: 'frame-racing-orange',
    name: 'Apex Orange Trim',
    category: 'frame',
    description: 'High-visibility TYPE RUSH racing trim.',
    priceCoins: 300,
    rarity: 'rare',
    accentHex: '#FF6B2C',
  },
  {
    id: 'frame-carbon-flame',
    name: 'Carbon Apex Flame',
    category: 'frame',
    description: '14-Day Streak exclusive forged carbon & ember frame.',
    priceCoins: 0,
    rarity: 'epic',
    milestoneOnly: true,
    milestoneDays: 14,
    accentHex: '#38BDF8',
  },
  {
    id: 'frame-gold-circuit',
    name: 'Championship Gold Ring',
    category: 'frame',
    description: 'Brushed gold telemetry border.',
    priceCoins: 700,
    rarity: 'epic',
    accentHex: '#F5C542',
  },
  {
    id: 'frame-grandmaster-halo',
    name: 'Grandmaster Crimson Halo',
    category: 'frame',
    description: 'Prestigious crimson-titanium border for elite drivers.',
    priceCoins: 1400,
    rarity: 'legendary',
    accentHex: '#EF4444',
  },
  // Racing Titles
  {
    id: 'title-rookie-driver',
    name: 'Circuit Driver',
    category: 'title',
    description: 'Official TYPE RUSH grid license title.',
    priceCoins: 0,
    rarity: 'standard',
    accentHex: '#A5A9B0',
  },
  {
    id: 'title-apex-hunter',
    name: 'Apex Hunter',
    category: 'title',
    description: 'Earned by drivers who live on the racing line.',
    priceCoins: 250,
    rarity: 'standard',
    accentHex: '#FF6B2C',
  },
  {
    id: 'title-precision-ace',
    name: 'Precision Ace',
    category: 'title',
    description: 'Reserved for crisp, mistake-free keystroke control.',
    priceCoins: 500,
    rarity: 'rare',
    accentHex: '#35B779',
  },
  {
    id: 'title-velocity-architect',
    name: 'Velocity Architect',
    category: 'title',
    description: 'Master of sustained high-WPM endurance pace.',
    priceCoins: 900,
    rarity: 'epic',
    accentHex: '#38BDF8',
  },
  {
    id: 'title-grand-apex-legend',
    name: 'Grand Apex Typist',
    category: 'title',
    description: '100-Day Streak Legendary Typing Title.',
    priceCoins: 0,
    rarity: 'legendary',
    milestoneOnly: true,
    milestoneDays: 100,
    accentHex: '#EF4444',
  },
];

export const REWARD_ITEM_MAP: Record<string, RewardItemDef> = REWARD_CATALOG.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, RewardItemDef>
);

export const DEFAULT_OWNED_ITEM_IDS = Array.from(
  new Set([
    'car-apex-gtr',
    'car-stratos-f10',
    'car-valkyrie-lmp',
    'wheel-alloy-silver',
    'avatar-apex-helmet',
    'frame-slate-steel',
    'title-rookie-driver',
    ...DEFAULT_OWNED_COSMETIC_IDS,
  ])
);

export function createDefaultInventory(): PlayerInventoryState {
  return {
    ownedItemIds: [...DEFAULT_OWNED_ITEM_IDS],
    equippedAvatarId: 'avatar-apex-helmet',
    equippedFrameId: 'frame-slate-steel',
    equippedTitleId: 'title-rookie-driver',
  };
}

export function createDefaultStreak(timezone = 'UTC'): DailyStreakState {
  return {
    currentStreak: 0,
    longestStreak: 0,
    totalActiveDays: 0,
    lastQualifyingDate: null,
    dailyChallengeCompletedDate: null,
    timezone: sanitizeTimezone(timezone),
    claimedMilestones: [],
  };
}

// ============================================================================
// 5. SERVER-SIDE ANTI-CHEAT VALIDATION
// ============================================================================

export interface ValidationResult {
  valid: boolean;
  reason?: string;
}

export function validateRaceSubmission(payload: {
  averageWpm: number;
  highestWpm: number;
  finalAccuracy: number;
  totalRaceTimeSec: number;
  correctChars?: number;
  incorrectChars?: number;
  playerPosition?: number;
}): ValidationResult {
  const { averageWpm, highestWpm, finalAccuracy, totalRaceTimeSec, correctChars = 0, playerPosition = 1 } = payload;

  if (!Number.isFinite(averageWpm) || averageWpm < 0 || averageWpm > 220) {
    return { valid: false, reason: 'Average WPM is outside humanly plausible bounds (0-220).' };
  }
  if (!Number.isFinite(highestWpm) || highestWpm < 0 || highestWpm > 240) {
    return { valid: false, reason: 'Peak WPM is outside plausible bounds (0-240).' };
  }
  if (averageWpm > highestWpm + 5 && highestWpm > 0) {
    return { valid: false, reason: 'Inconsistent average vs peak WPM telemetry.' };
  }
  if (!Number.isFinite(finalAccuracy) || finalAccuracy < 0 || finalAccuracy > 100) {
    return { valid: false, reason: 'Accuracy must be between 0% and 100%.' };
  }
  if (!Number.isFinite(totalRaceTimeSec) || totalRaceTimeSec < 0.5 || totalRaceTimeSec > 3600) {
    return { valid: false, reason: 'Race duration is invalid.' };
  }
  if (playerPosition < 1 || playerPosition > 8) {
    return { valid: false, reason: 'Invalid race position.' };
  }
  // Character-per-second ceiling (~22 chars/sec = ~264 WPM burst max)
  if (correctChars > 0) {
    const cps = correctChars / Math.max(1, totalRaceTimeSec);
    if (cps > 22) {
      return { valid: false, reason: 'Character input rate exceeded anti-cheat ceiling.' };
    }
  }
  return { valid: true };
}

export function validatePracticeSubmission(payload: {
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  durationSec: number;
  correctChars: number;
}): ValidationResult {
  if (!Number.isFinite(payload.averageWpm) || payload.averageWpm < 1 || payload.averageWpm > 220) {
    return { valid: false, reason: 'Invalid WPM for practice session.' };
  }
  if (!Number.isFinite(payload.highestWpm) || payload.highestWpm < 0 || payload.highestWpm > 240) {
    return { valid: false, reason: 'Invalid peak WPM.' };
  }
  if (!Number.isFinite(payload.accuracy) || payload.accuracy < 0 || payload.accuracy > 100) {
    return { valid: false, reason: 'Invalid accuracy.' };
  }
  if (!Number.isFinite(payload.durationSec) || payload.durationSec < 3 || payload.durationSec > 3600) {
    return { valid: false, reason: 'Invalid practice duration.' };
  }
  if (payload.correctChars < 10) {
    return { valid: false, reason: 'Insufficient typed characters.' };
  }
  const cps = payload.correctChars / Math.max(1, payload.durationSec);
  if (cps > 22) {
    return { valid: false, reason: 'Character rate exceeded anti-cheat ceiling.' };
  }
  return { valid: true };
}

// ============================================================================
// 6. AUTHORITATIVE PROGRESSION APPLICATION (COINS + BADGES + STREAKS + RP)
// ============================================================================

export interface ProgressionUpdateResult {
  updatedProfile: UserProfile;
  rpOutcome: CompetitiveRpOutcome | null;
  newlyUnlockedBadges: AchievementDef[];
  streakEval: DailyStreakEvaluation;
  coinsEarnedTotal: number;
  pointsEarnedTotal: number;
  newTransactions: RushCoinTransaction[];
  revealEvents: RewardRevealEvent[];
}

export function applyVerifiedSessionProgression(params: {
  profile: UserProfile;
  sessionKind: 'race' | 'practice';
  raceResult?: RaceResultSummary;
  practiceData?: {
    id: string;
    averageWpm: number;
    highestWpm: number;
    accuracy: number;
    durationSec: number;
    correctChars: number;
    incorrectChars: number;
    totalWordsTyped: number;
    title: string;
  };
  verifiedOnlineRace?: boolean;
  serverNowMs: number;
  championshipPointsAwarded?: number;
}): ProgressionUpdateResult {
  const { profile, sessionKind, raceResult, practiceData, verifiedOnlineRace = false, serverNowMs } = params;
  const nowIso = new Date(serverNowMs).toISOString();

  const next: UserProfile = {
    ...profile,
    rushCoins: Math.max(0, profile.rushCoins || 0),
    rushPoints: Math.max(0, profile.rushPoints || 0),
    totalCoinsEarned: Math.max(0, profile.totalCoinsEarned || 0),
    totalCoinsSpent: Math.max(0, profile.totalCoinsSpent || 0),
    totalPointsEarned: Math.max(0, profile.totalPointsEarned || 0),
    totalPointsSpent: Math.max(0, profile.totalPointsSpent || 0),
    unlockedCars: [...(profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'])],
    unlockedDecals: [...(profile.unlockedDecals || ['none'])],
    completedDailyDates: [...(profile.completedDailyDates || [])],
    friends: [...(profile.friends || [])],
    leagueHistory: [...(profile.leagueHistory || [])],
    coinTransactions: [...(profile.coinTransactions || [])],
    rewardHistory: [...(profile.rewardHistory || [])],
    carLoadout: {
      ...DEFAULT_CAR_LOADOUT,
      ...(profile.carLoadout || {}),
    },
    equippedDashboardThemeId: profile.equippedDashboardThemeId || 'classic-racing',
    dashboardCustomization: {
      ...DEFAULT_DASHBOARD_CUSTOMIZATION,
      ...(profile.dashboardCustomization || {}),
    },
    favoriteCollection: profile.favoriteCollection || 'Factory Sports',
    streak: {
      ...createDefaultStreak(profile.timezone),
      ...(profile.streak || {}),
      claimedMilestones: [...(profile.streak?.claimedMilestones || [])],
    },
    inventory: {
      ...createDefaultInventory(),
      ...(profile.inventory || {}),
      ownedItemIds: Array.from(
        new Set([...DEFAULT_OWNED_ITEM_IDS, ...(profile.inventory?.ownedItemIds || [])])
      ),
    },
    unlockedAchievements: { ...(profile.unlockedAchievements || {}) },
    raceHistory: [...(profile.raceHistory || [])],
  };

  const prevBestWpm = next.bestWpm;
  const newTransactions: RushCoinTransaction[] = [];
  const revealEvents: RewardRevealEvent[] = [];
  let coinsEarnedTotal = 0;
  let pointsEarnedTotal = 0;

  const appendRewardHistory = (
    kind: RewardHistoryRecord['kind'],
    title: string,
    detail: string,
    accentHex: string
  ) => {
    const rec: RewardHistoryRecord = {
      id: `rh_${serverNowMs}_${Math.random().toString(36).slice(2, 6)}`,
      dateIso: nowIso,
      kind,
      title,
      detail,
      accentHex,
    };
    next.rewardHistory = [rec, ...next.rewardHistory].slice(0, 60);
  };

  const creditCurrency = (
    currency: CurrencyType,
    amount: number,
    source: RushCoinTransaction['source'],
    description: string,
    referenceId?: string
  ) => {
    const safeAmount = Math.max(0, Math.round(amount));
    if (safeAmount <= 0) return;
    let balanceAfter = 0;
    if (currency === 'coins') {
      next.rushCoins = Math.max(0, (next.rushCoins || 0) + safeAmount);
      next.totalCoinsEarned = Math.max(0, (next.totalCoinsEarned || 0) + safeAmount);
      coinsEarnedTotal += safeAmount;
      balanceAfter = next.rushCoins;
    } else {
      next.rushPoints = Math.max(0, (next.rushPoints || 0) + safeAmount);
      next.totalPointsEarned = Math.max(0, (next.totalPointsEarned || 0) + safeAmount);
      pointsEarnedTotal += safeAmount;
      balanceAfter = next.rushPoints;
    }
    const tx: RushCoinTransaction = {
      id: `tx_${serverNowMs}_${Math.random().toString(36).slice(2, 6)}`,
      dateIso: nowIso,
      currency,
      amount: safeAmount,
      balanceAfter,
      source,
      description,
      referenceId,
    };
    newTransactions.push(tx);
    next.coinTransactions = [tx, ...next.coinTransactions].slice(0, 100);
  };

  const creditCoins = (
    amount: number,
    source: RushCoinTransaction['source'],
    description: string,
    referenceId?: string
  ) => creditCurrency('coins', amount, source, description, referenceId);

  const creditPoints = (
    amount: number,
    source: RushCoinTransaction['source'],
    description: string,
    referenceId?: string
  ) => creditCurrency('points', amount, source, description, referenceId);

  const grantInventoryItem = (itemId: string) => {
    if (!next.inventory.ownedItemIds.includes(itemId)) {
      next.inventory.ownedItemIds.push(itemId);
    }
    const def = COSMETIC_PRODUCT_MAP[itemId] || REWARD_ITEM_MAP[itemId];
    if (def?.carId && !next.unlockedCars.includes(def.carId)) {
      next.unlockedCars.push(def.carId);
    }
    if (def?.decalId && !next.unlockedDecals.includes(def.decalId)) {
      next.unlockedDecals.push(def.decalId);
    }
    if (def) {
      appendRewardHistory('cosmetic-unlock', def.name, 'Unlocked via milestone reward', def.accentHex);
    }
  };

  let sessionAvgWpm = 0;
  let sessionPeakWpm = 0;
  let sessionAcc = 100;
  let sessionCorrectChars = 0;
  let sessionTimedOutNoFinisher = false;
  let sessionDurationSec = 0;
  let wonCurrentRace = false;
  let isMultiplayerWin = false;
  let rpOutcome: CompetitiveRpOutcome | null = null;

  if (sessionKind === 'race' && raceResult) {
    sessionAvgWpm = raceResult.averageWpm;
    sessionPeakWpm = raceResult.highestWpm;
    sessionAcc = raceResult.finalAccuracy;
    sessionCorrectChars = raceResult.correctChars ?? 0;
    sessionDurationSec = raceResult.totalRaceTimeSec;

    const isNoFinisherTimeout = raceResult.endReason === 'timeout-none';
    sessionTimedOutNoFinisher = isNoFinisherTimeout;
    const hasSubstantialRaceTyping =
      !isNoFinisherTimeout && sessionAvgWpm > 0 && sessionCorrectChars >= 15;
    const prevTotal = next.totalRaces;
    next.totalRaces = prevTotal + 1;
    next.totalTypingTimeSec = Math.round(((next.totalTypingTimeSec || 0) + sessionDurationSec) * 10) / 10;

    if (sessionAcc >= 95 && hasSubstantialRaceTyping) {
      next.accurateRacesCount = (next.accurateRacesCount || 0) + 1;
    }

    if (raceResult.mode !== 'time-trial') {
      wonCurrentRace = raceResult.playerPosition === 1 && !isNoFinisherTimeout;
      if (wonCurrentRace) {
        next.wins += 1;
        next.consecutiveWins += 1;
      } else {
        next.consecutiveWins = 0;
      }
    }

    if (raceResult.isNewsChallenge) {
      next.newsRacesCompleted += 1;
    }
    if (params.championshipPointsAwarded && params.championshipPointsAwarded > 0) {
      next.championshipPoints = (next.championshipPoints || 0) + params.championshipPointsAwarded;
    }
    if (raceResult.mode === 'time-trial' && !raceResult.timedOut && raceResult.totalRaceTimeSec > 0) {
      if (!next.timeTrialBestSec || raceResult.totalRaceTimeSec < next.timeTrialBestSec) {
        next.timeTrialBestSec = Math.round(raceResult.totalRaceTimeSec * 100) / 100;
      }
    }

    next.bestWpm = Math.max(next.bestWpm, sessionAvgWpm, sessionPeakWpm);
    if (hasSubstantialRaceTyping) {
      next.bestAccuracy = Math.max(next.bestAccuracy || 0, sessionAcc);
    }
    next.averageWpm = Math.round(((next.averageWpm * prevTotal) + sessionAvgWpm) / next.totalRaces);
    next.averageAccuracy =
      Math.round((((next.averageAccuracy * prevTotal) + sessionAcc) / next.totalRaces) * 10) / 10;
    next.raceHistory = [raceResult, ...next.raceHistory].slice(0, 60);

    // Base race completion, victory & typing performance Rush Coins + Rush Points
    if (!isNoFinisherTimeout) {
      if (wonCurrentRace) {
        creditCoins(
          raceResult.mode === 'multiplayer' ? 85 : 50,
          'race-victory',
          `1st Place Victory — ${raceResult.challengeTitle}`,
          raceResult.id
        );
        creditPoints(
          raceResult.mode === 'multiplayer' ? 60 : 40,
          'race-victory',
          `Victory Performance Points — ${raceResult.challengeTitle}`,
          raceResult.id
        );
      } else if (raceResult.playerPosition <= 3 && raceResult.mode !== 'time-trial') {
        creditCoins(25, 'race-completion', `Podium Finish (P${raceResult.playerPosition})`, raceResult.id);
        creditPoints(25, 'race-completion', `Podium Typing Points (P${raceResult.playerPosition})`, raceResult.id);
      } else {
        creditCoins(15, 'race-completion', `Completed Race — ${raceResult.challengeTitle}`, raceResult.id);
        creditPoints(15, 'race-completion', `Race Typing Points — ${raceResult.challengeTitle}`, raceResult.id);
      }
      // Accuracy & speed skill bonus points (only when player actually typed)
      if (hasSubstantialRaceTyping && sessionAcc >= 95) {
        creditPoints(
          sessionAcc >= 98 ? 30 : 15,
          'typing-milestone',
          `High Accuracy Bonus (${sessionAcc.toFixed(1)}%)`,
          raceResult.id
        );
      }
    }

    if (raceResult.mode === 'daily' && raceResult.dailyCleared) {
      creditCoins(60, 'daily-challenge', `Daily Challenge Cleared (${raceResult.dailyDateKey || 'Today'})`, raceResult.id);
      creditPoints(50, 'daily-challenge', `Daily Challenge Points (${raceResult.dailyDateKey || 'Today'})`, raceResult.id);
    }

    // Personal Best typing milestone coin & points bonus
    if (prevBestWpm > 0 && sessionAvgWpm > prevBestWpm) {
      creditCoins(35, 'typing-milestone', `New Personal Best: ${sessionAvgWpm} WPM!`, raceResult.id);
      creditPoints(45, 'typing-milestone', `WPM Improvement Bonus: ${sessionAvgWpm} WPM!`, raceResult.id);
    }

    // Verified Online Competitive Race -> Ranking Points (RP) & League Promotion/Demotion
    if (verifiedOnlineRace && raceResult.mode === 'multiplayer') {
      next.onlineRaces = (next.onlineRaces || 0) + 1;
      if (wonCurrentRace) {
        next.onlineWins = (next.onlineWins || 0) + 1;
        isMultiplayerWin = true;
      }
      rpOutcome = evaluateCompetitiveRaceRank({
        currentRp: next.rankingPoints || 0,
        currentLeague: next.league || 'bronze',
        demotionShield: next.demotionShield || 0,
        onlineRacesCompleted: next.onlineRaces - 1,
        placement: raceResult.playerPosition,
        totalRacers: Math.max(2, Array.isArray(raceResult.rankings) ? raceResult.rankings.length : 2),
        averageWpm: sessionAvgWpm,
        accuracy: sessionAcc,
        timedOutNoFinisher: isNoFinisherTimeout,
        consistentRecentPace: hasConsistentLastFiveRaces(next.raceHistory),
        nowIso,
      });
      next.rankingPoints = rpOutcome.newRp;
      next.league = rpOutcome.newLeague;
      next.demotionShield = rpOutcome.demotionShieldAfter;
      next.leagueHistory = [rpOutcome.historyEntry, ...next.leagueHistory].slice(0, 40);

      if (rpOutcome.event === 'promotion') {
        const promotedTier = LEAGUE_MAP[rpOutcome.newLeague];
        creditCoins(120, 'weekly-competition', `Promoted to ${promotedTier.name} League!`, rpOutcome.historyEntry.id);
        revealEvents.push({
          id: `rev_promo_${rpOutcome.historyEntry.id}`,
          kind: 'league-promotion',
          title: `${promotedTier.name.toUpperCase()} LEAGUE`,
          subtitle: 'League Promotion Achieved',
          description: `You advanced to ${promotedTier.name} with ${rpOutcome.newRp} RP (+${rpOutcome.rpDelta} RP).`,
          rewardLabel: '+120 Rush Coins & 2-Match Demotion Shield',
          accentHex: promotedTier.accentHex,
          coinsAwarded: 120,
        });
      }
    }
  } else if (sessionKind === 'practice' && practiceData) {
    sessionAvgWpm = practiceData.averageWpm;
    sessionPeakWpm = practiceData.highestWpm;
    sessionAcc = practiceData.accuracy;
    sessionDurationSec = practiceData.durationSec;
    sessionCorrectChars = practiceData.correctChars ?? 0;

    next.totalTypingTimeSec = Math.round(((next.totalTypingTimeSec || 0) + sessionDurationSec) * 10) / 10;
    next.practiceBestWpm = Math.max(next.practiceBestWpm || 0, sessionAvgWpm, sessionPeakWpm);
    next.bestWpm = Math.max(next.bestWpm || 0, sessionAvgWpm);
    if (sessionAvgWpm > 0 && sessionCorrectChars >= 15) {
      next.bestAccuracy = Math.max(next.bestAccuracy || 0, sessionAcc);
      if (sessionAcc >= 95) {
        next.accurateRacesCount = (next.accurateRacesCount || 0) + 1;
      }
    }

    creditCoins(
      sessionDurationSec >= QUALIFYING_STREAK_MIN_SEC ? 35 : 15,
      'typing-milestone',
      `Practice Session Completed (${Math.round(sessionDurationSec)}s · ${sessionAvgWpm} WPM)`,
      practiceData.id
    );
    creditPoints(
      sessionDurationSec >= QUALIFYING_STREAK_MIN_SEC ? 30 : 12,
      'typing-milestone',
      `Practice Typing Points (${sessionAvgWpm} WPM · ${sessionAcc.toFixed(1)}%)`,
      practiceData.id
    );
  }

  // Evaluate Daily Streak (60s+ qualifying session using server timestamp + player timezone)
  const streakEval = evaluateDailyStreak({
    streak: { ...next.streak, timezone: next.timezone || next.streak.timezone || 'UTC' },
    durationSec: sessionDurationSec,
    serverNowMs,
    isDailyChallenge: raceResult?.mode === 'daily' && Boolean(raceResult?.dailyCleared),
  });
  next.streak = streakEval.nextStreak;

  // Automatically grant Streak Milestone Rewards (duplicate-protected inside evaluateDailyStreak)
  for (const milestone of streakEval.newlyUnlockedMilestones) {
    if (milestone.coins > 0) {
      creditCoins(
        milestone.coins,
        'streak-milestone',
        `${milestone.days}-Day Streak Milestone: ${milestone.title}`,
        `streak_${milestone.days}`
      );
    }
    creditPoints(
      milestone.days >= 30 ? 120 : 50,
      'streak-milestone',
      `${milestone.days}-Day Streak Bonus Points`,
      `streak_pts_${milestone.days}`
    );
    if (milestone.badgeId && !next.unlockedAchievements[milestone.badgeId]) {
      next.unlockedAchievements[milestone.badgeId] = nowIso;
    }
    if (milestone.rewardItemId) {
      grantInventoryItem(milestone.rewardItemId);
    }
    if (milestone.unlockCarId && !next.unlockedCars.includes(milestone.unlockCarId)) {
      next.unlockedCars.push(milestone.unlockCarId);
    }
    if (milestone.unlockDecalId && !next.unlockedDecals.includes(milestone.unlockDecalId)) {
      next.unlockedDecals.push(milestone.unlockDecalId);
    }
    appendRewardHistory('streak-milestone', `${milestone.days}-Day Streak`, milestone.rewardSummary, milestone.accentHex);
    revealEvents.push({
      id: `rev_streak_${milestone.days}_${serverNowMs}`,
      kind: 'streak-milestone',
      title: `${milestone.days}-DAY STREAK REWARD`,
      subtitle: milestone.title,
      description: `You maintained a ${milestone.days}-day daily typing practice streak!`,
      rewardLabel: milestone.rewardSummary,
      accentHex: milestone.accentHex,
      coinsAwarded: milestone.coins,
    });
  }

  // Evaluate Permanent Achievement Badges (duplicate-protected)
  const newlyUnlockedBadges = evaluateBadgeUnlocks({
    existingUnlocked: next.unlockedAchievements,
    averageWpm: sessionAvgWpm,
    highestWpm: sessionPeakWpm,
    accuracy: sessionAcc,
    correctChars: sessionCorrectChars,
    timedOutNoFinisher: sessionTimedOutNoFinisher,
    previousBestWpm: prevBestWpm,
    totalRaces: next.totalRaces,
    wins: next.wins,
    onlineWins: next.onlineWins || 0,
    accurateRacesCount: next.accurateRacesCount || 0,
    raceHistory: next.raceHistory,
    wonCurrentRace,
    isMultiplayerWin,
  });

  for (const badge of newlyUnlockedBadges) {
    next.unlockedAchievements[badge.id] = nowIso;
    if (badge.coinReward > 0) {
      creditCoins(
        badge.coinReward,
        'achievement-unlock',
        `Badge Unlocked: ${badge.title}`,
        `badge_${badge.id}`
      );
      creditPoints(
        Math.round(badge.coinReward * 0.5),
        'achievement-unlock',
        `Badge Rush Points: ${badge.title}`,
        `badge_pts_${badge.id}`
      );
    }
    const badgeAccent =
      badge.category === 'speed'
        ? '#FF6B2C'
        : badge.category === 'accuracy'
        ? '#35B779'
        : badge.category === 'consistency'
        ? '#38BDF8'
        : '#F5C542';
    appendRewardHistory('badge', badge.title, badge.description, badgeAccent);
    revealEvents.push({
      id: `rev_badge_${badge.id}_${serverNowMs}`,
      kind: 'badge',
      title: badge.title,
      subtitle: `${badge.category.toUpperCase()} BADGE UNLOCKED`,
      description: badge.description,
      rewardLabel: badge.coinReward > 0 ? `+${badge.coinReward} Rush Coins & +${Math.round(badge.coinReward * 0.5)} Rush Points` : 'Permanent Profile Badge',
      accentHex: badgeAccent,
      coinsAwarded: badge.coinReward,
    });
  }

  return {
    updatedProfile: next,
    rpOutcome,
    newlyUnlockedBadges,
    streakEval,
    coinsEarnedTotal,
    pointsEarnedTotal,
    newTransactions,
    revealEvents,
  };
}

// ============================================================================
// 7. SERVER-VALIDATED COSMETIC SHOP PURCHASE & EQUIP
// ============================================================================

export function purchaseCosmeticReward(params: {
  profile: UserProfile;
  itemId: string;
  serverNowMs: number;
}): {
  ok: boolean;
  error?: string;
  updatedProfile?: UserProfile;
  transaction?: RushCoinTransaction;
  revealEvent?: RewardRevealEvent;
} {
  const product = COSMETIC_PRODUCT_MAP[params.itemId];
  const legacyItem = REWARD_ITEM_MAP[params.itemId];
  if (!product && !legacyItem) {
    return { ok: false, error: 'Cosmetic item not found.' };
  }

  const itemName = product?.name ?? legacyItem!.name;
  const itemDesc = product?.description ?? legacyItem!.description;
  const itemRarity = product?.rarity ?? legacyItem!.rarity;
  const itemSlot = product?.slot ?? legacyItem!.category;
  const itemAccent = product?.accentHex ?? legacyItem!.accentHex;
  const milestoneOnly = product?.milestoneOnly ?? legacyItem?.milestoneOnly;
  const milestoneDays = product?.milestoneDays ?? legacyItem?.milestoneDays;
  const currency: CurrencyType = product?.currency ?? 'coins';
  const price = Math.max(0, product ? product.price : legacyItem!.priceCoins);

  if (milestoneOnly) {
    return {
      ok: false,
      error: `This exclusive item can only be earned via the ${milestoneDays}-day streak milestone.`,
    };
  }

  const owned = new Set([
    ...DEFAULT_OWNED_ITEM_IDS,
    ...(params.profile.inventory?.ownedItemIds || []),
  ]);
  if (owned.has(params.itemId)) {
    return { ok: false, error: 'You already own this cosmetic item.' };
  }

  const currentCoins = Math.max(0, params.profile.rushCoins || 0);
  const currentPoints = Math.max(0, params.profile.rushPoints || 0);

  if (currency === 'coins' && currentCoins < price) {
    return {
      ok: false,
      error: `Need ${price - currentCoins} more Rush Coins to unlock ${itemName}.`,
    };
  }
  if (currency === 'points' && currentPoints < price) {
    return {
      ok: false,
      error: `Need ${price - currentPoints} more Rush Points to unlock ${itemName}.`,
    };
  }

  const nowIso = new Date(params.serverNowMs).toISOString();
  const nextCoins = currency === 'coins' ? currentCoins - price : currentCoins;
  const nextPoints = currency === 'points' ? currentPoints - price : currentPoints;
  const balanceAfter = currency === 'coins' ? nextCoins : nextPoints;

  const tx: RushCoinTransaction = {
    id: `tx_buy_${params.serverNowMs}_${Math.random().toString(36).slice(2, 6)}`,
    dateIso: nowIso,
    currency,
    amount: -price,
    balanceAfter,
    source: 'reward-purchase',
    description: `Unlocked ${itemName} (${itemSlot})`,
    referenceId: params.itemId,
  };

  const nextOwned = [...owned, params.itemId];
  const nextUnlockedCars = [...(params.profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'])];
  const nextUnlockedDecals = [...(params.profile.unlockedDecals || ['none'])];
  const carId = product?.carId ?? legacyItem?.carId;
  const decalId = product?.decalId ?? legacyItem?.decalId;
  if (carId && !nextUnlockedCars.includes(carId)) nextUnlockedCars.push(carId);
  if (decalId && !nextUnlockedDecals.includes(decalId)) nextUnlockedDecals.push(decalId);

  const historyRec: RewardHistoryRecord = {
    id: `rh_buy_${params.serverNowMs}_${Math.random().toString(36).slice(2, 6)}`,
    dateIso: nowIso,
    kind: 'cosmetic-unlock',
    title: itemName,
    detail: `Unlocked for ${price} ${currency === 'coins' ? 'Rush Coins' : 'Rush Points'} · ${itemRarity.toUpperCase()}`,
    accentHex: itemAccent,
  };

  const updatedProfile: UserProfile = {
    ...params.profile,
    rushCoins: nextCoins,
    rushPoints: nextPoints,
    totalCoinsSpent:
      (params.profile.totalCoinsSpent || 0) + (currency === 'coins' ? price : 0),
    totalPointsSpent:
      (params.profile.totalPointsSpent || 0) + (currency === 'points' ? price : 0),
    unlockedCars: nextUnlockedCars,
    unlockedDecals: nextUnlockedDecals,
    coinTransactions: [tx, ...(params.profile.coinTransactions || [])].slice(0, 100),
    rewardHistory: [historyRec, ...(params.profile.rewardHistory || [])].slice(0, 60),
    inventory: {
      ...createDefaultInventory(),
      ...(params.profile.inventory || {}),
      ownedItemIds: nextOwned,
    },
  };

  const revealEvent: RewardRevealEvent = {
    id: `rev_buy_${params.itemId}_${params.serverNowMs}`,
    kind: 'reward-item',
    title: itemName,
    subtitle: `${itemRarity.toUpperCase()} ${itemSlot.toUpperCase()} UNLOCKED`,
    description: itemDesc,
    rewardLabel: 'Added Permanently to Your Garage & Inventory',
    accentHex: itemAccent,
  };

  return { ok: true, updatedProfile, transaction: tx, revealEvent };
}

export function equipCosmeticReward(params: {
  profile: UserProfile;
  itemId: string;
}): { ok: boolean; error?: string; updatedProfile?: UserProfile } {
  const product = COSMETIC_PRODUCT_MAP[params.itemId];
  const legacyItem = REWARD_ITEM_MAP[params.itemId];
  if (!product && !legacyItem) return { ok: false, error: 'Cosmetic item not found.' };

  const owned = new Set([
    ...DEFAULT_OWNED_ITEM_IDS,
    ...(params.profile.inventory?.ownedItemIds || []),
  ]);
  const carId = product?.carId ?? legacyItem?.carId;
  const decalId = product?.decalId ?? legacyItem?.decalId;
  const isUnlockedViaLegacy =
    (carId && params.profile.unlockedCars?.includes(carId)) ||
    (decalId && params.profile.unlockedDecals?.includes(decalId));

  if (!owned.has(params.itemId) && !isUnlockedViaLegacy) {
    return { ok: false, error: 'You do not own this cosmetic item yet.' };
  }

  const nextLoadout = {
    ...DEFAULT_CAR_LOADOUT,
    ...(params.profile.carLoadout || {}),
  };

  const next: UserProfile = {
    ...params.profile,
    carColors: { ...params.profile.carColors },
    carDecals: { ...params.profile.carDecals },
    carWheels: { ...params.profile.carWheels },
    carLoadout: nextLoadout,
    inventory: {
      ...createDefaultInventory(),
      ...(params.profile.inventory || {}),
      ownedItemIds: Array.from(new Set([...owned, params.itemId])),
    },
  };

  const slot = product?.slot ?? legacyItem!.category;
  if (slot === 'avatar') next.inventory.equippedAvatarId = params.itemId;
  else if (slot === 'frame') next.inventory.equippedFrameId = params.itemId;
  else if (slot === 'title') next.inventory.equippedTitleId = params.itemId;
  else if (slot === 'car' && carId) {
    next.selectedCarId = carId;
  } else if (slot === 'skin' && product?.skinPreset) {
    next.carLoadout.skinId = product.id;
    next.carLoadout.paintHex = product.skinPreset.paintHex;
    next.carLoadout.secondaryHex = product.skinPreset.secondaryHex;
    next.carLoadout.paintFinish = product.skinPreset.paintFinish;
    if (product.skinPreset.decalId) {
      next.carLoadout.decalId = product.skinPreset.decalId;
      next.carDecals[next.selectedCarId] = product.skinPreset.decalId;
    }
    if (product.skinPreset.underglowId) {
      next.carLoadout.underglowId = product.skinPreset.underglowId;
    }
    if (product.skinPreset.headlightStyleId) {
      next.carLoadout.headlightStyleId = product.skinPreset.headlightStyleId;
    }
    if (product.skinPreset.visualEffectId) {
      next.carLoadout.visualEffectId = product.skinPreset.visualEffectId;
    }
    next.carColors[next.selectedCarId] = product.skinPreset.paintHex;
    next.favoriteCollection = product.collectionName;
  } else if ((slot === 'decal' || slot === 'skin') && decalId) {
    next.carDecals[next.selectedCarId] = decalId;
    next.carLoadout.decalId = decalId;
  } else if (slot === 'wheel' && (product?.wheelStyle ?? legacyItem?.wheelStyle)) {
    const wheel = (product?.wheelStyle ?? legacyItem?.wheelStyle)!;
    next.carWheels[next.selectedCarId] = wheel;
    next.carLoadout.wheelStyle = wheel;
  } else if (slot === 'spoiler' && product?.spoilerId) {
    next.carLoadout.spoilerId = product.spoilerId;
  } else if (slot === 'body-kit' && product?.bodyKitId) {
    next.carLoadout.bodyKitId = product.bodyKitId;
  } else if (slot === 'paint-finish' && product?.paintFinish) {
    next.carLoadout.paintFinish = product.paintFinish;
  } else if (slot === 'window-tint' && product?.windowTintId) {
    next.carLoadout.windowTintId = product.windowTintId;
  } else if (slot === 'headlight' && product?.headlightStyleId) {
    next.carLoadout.headlightStyleId = product.headlightStyleId;
  } else if (slot === 'underglow' && product?.underglowId) {
    next.carLoadout.underglowId = product.underglowId;
  } else if (slot === 'visual-effect' && product?.visualEffectId) {
    next.carLoadout.visualEffectId = product.visualEffectId;
  } else if (slot === 'dashboard-theme' && product?.dashboardThemeId) {
    next.equippedDashboardThemeId = product.dashboardThemeId;
  }

  return { ok: true, updatedProfile: next };
}

// ============================================================================
// 8. 9-CATEGORY LEADERBOARD RANKING WITH STRICT UNIQUE POSITIONS
// ============================================================================

export type LeaderboardBoardId =
  | 'global'
  | 'weekly'
  | 'monthly'
  | 'friends'
  | 'country'
  | 'online'
  | 'bestWpm'
  | 'accuracy'
  | 'wins';

export function rankLeaderboardEntries(params: {
  entries: LeaderboardEntry[];
  board: LeaderboardBoardId;
  countryCode?: string;
  friendNames?: string[];
  currentUserId?: string;
}): LeaderboardEntry[] {
  const { entries, board, countryCode, friendNames = [], currentUserId } = params;
  const friendSet = new Set(friendNames.map((f) => f.toLowerCase()));

  let filtered = [...entries];
  if (board === 'friends') {
    filtered = filtered.filter(
      (e) => e.id === currentUserId || friendSet.has(e.username.toLowerCase())
    );
  } else if (board === 'country' && countryCode && countryCode !== 'ALL') {
    filtered = filtered.filter(
      (e) => (e.countryCode || 'US').toUpperCase() === countryCode.toUpperCase()
    );
  } else if (board === 'online') {
    filtered = filtered.filter((e) => e.onlineRaces > 0 || e.rankingPoints > 0);
  }

  const metricFor = (e: LeaderboardEntry): number => {
    switch (board) {
      case 'global':
      case 'friends':
      case 'country':
        return e.rankingPoints * 10 + e.bestPerformanceScore;
      case 'online':
        return e.rankingPoints * 100 + e.onlineWins * 10 + e.highestWpm;
      case 'weekly':
        return e.weeklyRp * 10 + e.weeklyWpm;
      case 'monthly':
        return e.monthlyRp * 10 + e.monthlyWpm;
      case 'bestWpm':
        return e.highestWpm;
      case 'accuracy':
        return e.highestAccuracy;
      case 'wins':
        return e.wins;
    }
  };

  filtered.sort((a, b) => {
    const diff = metricFor(b) - metricFor(a);
    if (Math.abs(diff) > 1e-4) return diff;
    if (b.rankingPoints !== a.rankingPoints) return b.rankingPoints - a.rankingPoints;
    if (b.highestWpm !== a.highestWpm) return b.highestWpm - a.highestWpm;
    if (Math.abs(b.highestAccuracy - a.highestAccuracy) > 1e-4) {
      return b.highestAccuracy - a.highestAccuracy;
    }
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.id.localeCompare(b.id);
  });

  // Strict unique 1..N ranking positions
  return filtered.map((entry, idx) => ({
    ...entry,
    rank: idx + 1,
  }));
}

// ============================================================================
// 9. PERSONAL IMPROVEMENT DASHBOARD METRICS
// ============================================================================

export interface ImprovementDashboardData {
  currentWpm: number;
  averageWpm: number;
  highestWpm: number;
  averageAccuracy: number;
  bestAccuracy: number;
  totalTypingTimeSec: number;
  totalRaces: number;
  raceVictories: number;
  winRatePct: number;
  currentStreak: number;
  longestStreak: number;
  badgesUnlocked: number;
  totalBadges: number;
  wpmImprovementPct: number;
  accuracyImprovementPct: number;
  vsPersonalBestGapWpm: number;
  weeklyPoints: Array<{ label: string; wpm: number; accuracy: number; races: number }>;
  monthlyPoints: Array<{ label: string; wpm: number; accuracy: number; races: number }>;
}

export function computeImprovementDashboard(
  profile: UserProfile,
  nowMs = Date.now()
): ImprovementDashboardData {
  const history = [...(profile.raceHistory || [])].sort(
    (a, b) => Date.parse(a.dateIso) - Date.parse(b.dateIso)
  );
  const latest = history[history.length - 1];
  const currentWpm = latest ? latest.averageWpm : profile.averageWpm || 0;
  const highestWpm = Math.max(profile.bestWpm || 0, ...history.map((r) => r.highestWpm || 0));
  const bestAccuracy = Math.max(
    profile.bestAccuracy || 0,
    ...history.map((r) => r.finalAccuracy || 0)
  );

  // Improvement %: compare last 5 races vs prior races (or first race baseline)
  let wpmImprovementPct = 0;
  let accuracyImprovementPct = 0;
  if (history.length >= 2) {
    const split = Math.max(1, Math.floor(history.length / 2));
    const earlier = history.slice(0, split);
    const recent = history.slice(split);
    const avgEarlyWpm = earlier.reduce((s, r) => s + r.averageWpm, 0) / earlier.length;
    const avgRecentWpm = recent.reduce((s, r) => s + r.averageWpm, 0) / recent.length;
    if (avgEarlyWpm > 0) {
      wpmImprovementPct = Math.round(((avgRecentWpm - avgEarlyWpm) / avgEarlyWpm) * 1000) / 10;
    }
    const avgEarlyAcc = earlier.reduce((s, r) => s + r.finalAccuracy, 0) / earlier.length;
    const avgRecentAcc = recent.reduce((s, r) => s + r.finalAccuracy, 0) / recent.length;
    if (avgEarlyAcc > 0) {
      accuracyImprovementPct = Math.round((avgRecentAcc - avgEarlyAcc) * 10) / 10;
    }
  }

  // Last 7 days daily buckets
  const weeklyPoints: Array<{ label: string; wpm: number; accuracy: number; races: number }> = [];
  for (let d = 6; d >= 0; d--) {
    const dayDate = new Date(nowMs - d * 86_400_000);
    const ymd = dayDate.toISOString().slice(0, 10);
    const label = dayDate.toLocaleDateString('en-US', { weekday: 'short' });
    const dayRaces = history.filter((r) => r.dateIso.slice(0, 10) === ymd);
    const wpm = dayRaces.length
      ? Math.round(dayRaces.reduce((s, r) => s + r.averageWpm, 0) / dayRaces.length)
      : 0;
    const accuracy = dayRaces.length
      ? Math.round((dayRaces.reduce((s, r) => s + r.finalAccuracy, 0) / dayRaces.length) * 10) / 10
      : 0;
    weeklyPoints.push({ label, wpm, accuracy, races: dayRaces.length });
  }

  // Last 30 days grouped into 6 five-day buckets
  const monthlyPoints: Array<{ label: string; wpm: number; accuracy: number; races: number }> = [];
  for (let b = 5; b >= 0; b--) {
    const startMs = nowMs - (b + 1) * 5 * 86_400_000;
    const endMs = nowMs - b * 5 * 86_400_000;
    const bucketRaces = history.filter((r) => {
      const t = Date.parse(r.dateIso);
      return t >= startMs && t <= endMs;
    });
    const label = new Date(endMs).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const wpm = bucketRaces.length
      ? Math.round(bucketRaces.reduce((s, r) => s + r.averageWpm, 0) / bucketRaces.length)
      : 0;
    const accuracy = bucketRaces.length
      ? Math.round((bucketRaces.reduce((s, r) => s + r.finalAccuracy, 0) / bucketRaces.length) * 10) / 10
      : 0;
    monthlyPoints.push({ label, wpm, accuracy, races: bucketRaces.length });
  }

  return {
    currentWpm,
    averageWpm: profile.averageWpm || 0,
    highestWpm,
    averageAccuracy: profile.averageAccuracy || 0,
    bestAccuracy,
    totalTypingTimeSec: profile.totalTypingTimeSec || 0,
    totalRaces: profile.totalRaces || 0,
    raceVictories: profile.wins || 0,
    winRatePct:
      profile.totalRaces > 0 ? Math.round((profile.wins / profile.totalRaces) * 1000) / 10 : 0,
    currentStreak: profile.streak?.currentStreak || 0,
    longestStreak: profile.streak?.longestStreak || 0,
    badgesUnlocked: Object.keys(profile.unlockedAchievements || {}).length,
    totalBadges: BADGE_CATALOG.length,
    wpmImprovementPct,
    accuracyImprovementPct,
    vsPersonalBestGapWpm: Math.max(0, highestWpm - currentWpm),
    weeklyPoints,
    monthlyPoints,
  };
}
