import type {
  AIDifficulty,
  CarModelId,
  RaceResultSummary,
  TrackId,
  UserProfile,
} from '../types/game';
import { TRACK_MAP } from '../data/tracks';

export const CHAMPIONSHIP_POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4] as const;

export interface ChampionshipRoundDef {
  roundNumber: number;
  title: string;
  trackId: TrackId;
  difficulty: AIDifficulty;
  paragraph: string;
}

export const CHAMPIONSHIP_ROUNDS: ChampionshipRoundDef[] = [
  {
    roundNumber: 1,
    title: 'Round 1 · Apex Qualifying Sprint',
    trackId: 'apex-international',
    difficulty: 'intermediate',
    paragraph:
      'Championship seasons begin on the opening lap when cold tires bite fresh asphalt. Clean braking into Turn One and disciplined typing pace separate title contenders from the chasing midfield pack.',
  },
  {
    roundNumber: 2,
    title: 'Round 2 · Metro Skyline Street GP',
    trackId: 'modern-city',
    difficulty: 'advanced',
    paragraph:
      'High-speed city avenues between towering glass skyscrapers demand fearless precision and razor-sharp typing accuracy. Slipstreaming down the downtown straight rewards patient drivers with decisive late-braking overtakes.',
  },
  {
    roundNumber: 3,
    title: 'Round 3 · Midnight Metro Championship Finale',
    trackId: 'night-city',
    difficulty: 'advanced',
    paragraph:
      'Every point scored across the series leads to the decisive midnight finale under illuminated towers and rain-slick city streets. Maintain peak speed with spotless accuracy to lift the TYPE RUSH Championship trophy.',
  },
];

export interface ChampionshipStanding {
  id: string;
  name: string;
  isPlayer: boolean;
  carId: CarModelId;
  color: string;
  points: number;
  wins: number;
  roundPositions: number[];
}

export interface ChampionshipSession {
  id: string;
  currentRoundIndex: number; // 0..2
  completed: boolean;
  standings: ChampionshipStanding[];
  roundSummaries: RaceResultSummary[];
}

export function pointsForPosition(position: number): number {
  const idx = Math.max(0, Math.min(CHAMPIONSHIP_POINTS_TABLE.length - 1, position - 1));
  return CHAMPIONSHIP_POINTS_TABLE[idx];
}

export function createChampionshipSession(): ChampionshipSession {
  return {
    id: `champ_${Date.now()}`,
    currentRoundIndex: 0,
    completed: false,
    standings: [],
    roundSummaries: [],
  };
}

export function applyChampionshipRoundResult(
  session: ChampionshipSession,
  result: RaceResultSummary
): {
  nextSession: ChampionshipSession;
  playerRoundPoints: number;
  playerOverallRank: number;
} {
  const byId = new Map<string, ChampionshipStanding>();
  for (const s of session.standings) {
    byId.set(s.id, { ...s, roundPositions: [...s.roundPositions] });
  }

  let playerRoundPoints = 0;

  for (const row of result.rankings) {
    const pts = pointsForPosition(row.position);
    if (row.isPlayer) playerRoundPoints = pts;

    const existing = byId.get(row.id);
    if (existing) {
      existing.points += pts;
      if (row.position === 1) existing.wins += 1;
      existing.roundPositions.push(row.position);
    } else {
      byId.set(row.id, {
        id: row.id,
        name: row.name,
        isPlayer: row.isPlayer,
        carId: row.carId,
        color: row.color,
        points: pts,
        wins: row.position === 1 ? 1 : 0,
        roundPositions: [row.position],
      });
    }
  }

  const sorted = Array.from(byId.values()).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.name.localeCompare(b.name);
  });

  const nextIndex = session.currentRoundIndex + 1;
  const completed = nextIndex >= CHAMPIONSHIP_ROUNDS.length;
  const playerOverallRank = Math.max(
    1,
    sorted.findIndex((s) => s.isPlayer) + 1
  );

  return {
    nextSession: {
      ...session,
      currentRoundIndex: nextIndex,
      completed,
      standings: sorted,
      roundSummaries: [...session.roundSummaries, result],
    },
    playerRoundPoints,
    playerOverallRank,
  };
}

export function evaluateTimeTrialMedal(
  trackId: TrackId,
  elapsedSec: number,
  accuracy: number
): 'gold' | 'silver' | 'bronze' | 'none' {
  const par = TRACK_MAP[trackId]?.timeTrialParSec || TRACK_MAP['apex-international'].timeTrialParSec;
  if (elapsedSec <= par.gold && accuracy >= 94) return 'gold';
  if (elapsedSec <= par.silver && accuracy >= 88) return 'silver';
  if (elapsedSec <= par.bronze && accuracy >= 80) return 'bronze';
  return 'none';
}

export function evaluateUnlockedCars(profile: Pick<UserProfile, 'unlockedCars' | 'wins' | 'bestWpm' | 'completedDailyDates'>): CarModelId[] {
  const set = new Set<CarModelId>(['apex-gtr', 'stratos-f10', 'valkyrie-lmp', ...(profile.unlockedCars || [])]);
  if (profile.wins >= 2 || profile.bestWpm >= 60 || (profile.completedDailyDates?.length || 0) >= 1) {
    set.add('zenith-gt0');
  }
  return Array.from(set);
}
