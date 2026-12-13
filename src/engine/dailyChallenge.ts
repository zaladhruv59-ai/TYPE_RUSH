import type {
  AIDifficulty,
  CarDecalId,
  RaceResultSummary,
  TypingChallenge,
} from '../types/game';
import { EXCLUSIVE_DECAL_IDS } from '../data/decals';

export interface DailyChallengeDef {
  dateKey: string; // YYYY-MM-DD
  dayIndex: number;
  title: string;
  subtitle: string;
  difficulty: AIDifficulty;
  targetWpm: number;
  targetAccuracy: number;
  maxFinishPosition: number; // e.g., top 3
  rewardDecalId: CarDecalId;
  challenge: TypingChallenge;
}

interface DailyTemplate {
  title: string;
  subtitle: string;
  difficulty: AIDifficulty;
  targetWpm: number;
  targetAccuracy: number;
  maxFinishPosition: number;
  rewardDecalId: CarDecalId;
  paragraph: string;
}

const DAILY_TEMPLATES: DailyTemplate[] = [
  {
    title: 'Apex Qualifying Sprint',
    subtitle: 'Hold clean rhythm through fast sweeping straights to claim the Apex Twin Stripes decal.',
    difficulty: 'intermediate',
    targetWpm: 35,
    targetAccuracy: 90,
    maxFinishPosition: 3,
    rewardDecalId: 'apex-twin-stripes',
    paragraph:
      'Qualifying laps demand total precision from the first braking marker to the final exit curb. Smooth inputs preserve tire grip through sweeping bends while steady cadence carries maximum speed down the main straight toward pole position.',
  },
  {
    title: 'Checkered Endurance Showdown',
    subtitle: 'Stay accurate under pressure to unlock the exclusive Checkered Champion livery.',
    difficulty: 'intermediate',
    targetWpm: 38,
    targetAccuracy: 92,
    maxFinishPosition: 3,
    rewardDecalId: 'checkered-flag',
    paragraph:
      'Endurance championships are decided by drivers who stay composed when every rival pushes the limit. Clean shifts, late braking, and zero wasted motion turn consistent pace into an unforgettable checkered flag victory.',
  },
  {
    title: 'Riviera High-Speed Chicane',
    subtitle: 'Attack the coastal straights with clean keystrokes to unlock Velocity Aero Chevrons.',
    difficulty: 'advanced',
    targetWpm: 45,
    targetAccuracy: 92,
    maxFinishPosition: 3,
    rewardDecalId: 'monza-chevrons',
    paragraph:
      'Low-downforce wings trim aerodynamic drag along endless wooded straights as engines scream past three hundred kilometers per hour. Threading the tight chicane without locking a wheel rewards brave, accurate drivers with decisive overtaking momentum.',
  },
  {
    title: 'Grand Prix Heritage Classic',
    subtitle: 'Honor classic championship racing and unlock the Grand Prix Heritage #01 decal.',
    difficulty: 'intermediate',
    targetWpm: 36,
    targetAccuracy: 91,
    maxFinishPosition: 3,
    rewardDecalId: 'gp-heritage',
    paragraph:
      'Generations of motorsport legends forged their names on unforgiving asphalt circuits with mechanical grip and fearless focus. Every cleanly executed corner honors the timeless craft of precision driving at racing speed.',
  },
  {
    title: 'Golden Telemetry Time Attack',
    subtitle: 'Deliver surgical accuracy to unlock the Endurance Gold Livery.',
    difficulty: 'advanced',
    targetWpm: 42,
    targetAccuracy: 93,
    maxFinishPosition: 3,
    rewardDecalId: 'gold-telemetry',
    paragraph:
      'Race engineers study live sector splits and throttle traces to uncover hidden milliseconds around the circuit. Matching peak speed with disciplined accuracy transforms raw pace into championship-winning performance.',
  },
];

export function formatLocalDateKey(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getDaySeedFromDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map((n) => Number(n) || 0);
  return Math.floor(Date.UTC(y, Math.max(0, m - 1), Math.max(1, d)) / 86400000);
}

/**
 * Deterministic Daily Featured Challenge for any calendar date (YYYY-MM-DD).
 */
export function getDailyChallengeForDate(dateKey: string = formatLocalDateKey()): DailyChallengeDef {
  const daySeed = Math.abs(getDaySeedFromDateKey(dateKey));
  const idx = daySeed % DAILY_TEMPLATES.length;
  const tpl = DAILY_TEMPLATES[idx];

  return {
    dateKey,
    dayIndex: idx,
    title: tpl.title,
    subtitle: tpl.subtitle,
    difficulty: tpl.difficulty,
    targetWpm: tpl.targetWpm,
    targetAccuracy: tpl.targetAccuracy,
    maxFinishPosition: tpl.maxFinishPosition,
    rewardDecalId: tpl.rewardDecalId,
    challenge: {
      id: `daily-${dateKey}`,
      title: `Daily Feature · ${tpl.title}`,
      text: tpl.paragraph,
      category: 'Practice',
      difficulty: tpl.difficulty === 'beginner' ? 'beginner' : tpl.difficulty === 'intermediate' ? 'intermediate' : 'advanced',
      source: `TYPE RUSH Daily Feature`,
      publishedAt: dateKey,
      isLiveNews: false,
    },
  };
}

export interface DailyEvaluationOutcome {
  cleared: boolean;
  metWpm: boolean;
  metAccuracy: boolean;
  metPosition: boolean;
  awardedDecalId: CarDecalId | null;
  alreadyCompletedToday: boolean;
}

/**
 * Evaluate whether a completed daily challenge race unlocks today's exclusive decal reward
 * (or the next unowned exclusive decal if today's decal is already in the player's garage).
 */
export function evaluateDailyChallengeReward(params: {
  daily: DailyChallengeDef;
  result: Pick<RaceResultSummary, 'averageWpm' | 'finalAccuracy' | 'playerPosition'>;
  unlockedDecals: CarDecalId[];
  completedDailyDates: string[];
}): DailyEvaluationOutcome {
  const { daily, result, unlockedDecals, completedDailyDates } = params;
  const metWpm = result.averageWpm >= daily.targetWpm;
  const metAccuracy = result.finalAccuracy >= daily.targetAccuracy;
  const metPosition = result.playerPosition <= daily.maxFinishPosition;
  const cleared = metWpm && metAccuracy && metPosition;
  const alreadyCompletedToday = completedDailyDates.includes(daily.dateKey);

  if (!cleared) {
    return {
      cleared: false,
      metWpm,
      metAccuracy,
      metPosition,
      awardedDecalId: null,
      alreadyCompletedToday,
    };
  }

  let awardedDecalId: CarDecalId | null = null;
  if (!unlockedDecals.includes(daily.rewardDecalId)) {
    awardedDecalId = daily.rewardDecalId;
  } else {
    const nextUnowned = EXCLUSIVE_DECAL_IDS.find((id) => !unlockedDecals.includes(id));
    awardedDecalId = nextUnowned || null;
  }

  return {
    cleared: true,
    metWpm,
    metAccuracy,
    metPosition,
    awardedDecalId,
    alreadyCompletedToday,
  };
}

export function computeDailyStreak(completedDates: string[], todayKey: string): number {
  const uniqueSet = new Set(completedDates);
  const todaySeed = getDaySeedFromDateKey(todayKey);
  let cursor = uniqueSet.has(todayKey) ? todaySeed : todaySeed - 1;
  let streak = 0;

  while (streak < 365) {
    const d = new Date(cursor * 86400000);
    const key = `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(
      d.getUTCDate()
    ).padStart(2, '0')}`;
    if (uniqueSet.has(key)) {
      streak += 1;
      cursor -= 1;
    } else {
      break;
    }
  }
  return streak;
}

export function getCountdownToNextDailyReset(now: Date = new Date()): string {
  const nextMidnight = new Date(now);
  nextMidnight.setHours(24, 0, 0, 0);
  const diffSec = Math.max(0, Math.floor((nextMidnight.getTime() - now.getTime()) / 1000));
  const hrs = Math.floor(diffSec / 3600);
  const mins = Math.floor((diffSec % 3600) / 60);
  const secs = diffSec % 60;
  return `${String(hrs).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
