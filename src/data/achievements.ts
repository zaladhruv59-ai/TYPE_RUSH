import type { AchievementDef, RaceResultSummary, UserProfile } from '../types/game';
import {
  BADGE_CATALOG,
  evaluateBadgeUnlocks,
} from '../engine/progressionEngine';

export const ACHIEVEMENTS: AchievementDef[] = BADGE_CATALOG;

export function evaluateUnlockedAchievements(
  profile: UserProfile,
  result: RaceResultSummary,
  _extra?: { championshipCompleted?: boolean }
): string[] {
  const isNoFinisherTimeout = result.endReason === 'timeout-none';
  const wonCurrentRace =
    result.mode !== 'time-trial' && result.playerPosition === 1 && !isNoFinisherTimeout;
  const unlocked = evaluateBadgeUnlocks({
    existingUnlocked: profile.unlockedAchievements || {},
    averageWpm: result.averageWpm,
    highestWpm: result.highestWpm,
    accuracy: result.finalAccuracy,
    previousBestWpm: Math.max(0, profile.bestWpm - (result.isPersonalBestWpm ? 1 : 0)),
    totalRaces: profile.totalRaces,
    wins: profile.wins,
    onlineWins: profile.onlineWins || 0,
    accurateRacesCount: profile.accurateRacesCount || 0,
    raceHistory: profile.raceHistory || [],
    wonCurrentRace,
    isMultiplayerWin: result.mode === 'multiplayer' && wonCurrentRace,
  });
  return unlocked.map((b) => b.id);
}
