import type { RaceEndReason, RacerState } from '../types/game';
import {
  compareRacersForRanking,
  computeTrackSpeedScale,
  stepVehiclePhysics,
} from './racePhysics';

export { compareRacersForRanking };

export const DEFAULT_RACE_TIME_LIMIT_SEC = 180; // 3 minutes default
export const PODIUM_FINISH_TARGET = 3; // End race once top 3 racers cross the finish line

const WHEEL_RADIUS_M = 0.36;

export interface RaceEndEvaluation {
  ended: boolean;
  endReason: RaceEndReason | null;
  timedOut: boolean;
  finishedCount: number;
  podiumTarget: number;
  remainingSec: number;
  clampedElapsedSec: number;
}

export interface RaceLifecycleState {
  sessionId: number;
  timeLimitSec: number;
  podiumTarget: number;
  elapsedSec: number;
  remainingSec: number;
  status: 'ready' | 'racing' | 'ended';
  endReason: RaceEndReason | null;
  timedOut: boolean;
  finishedCount: number;
  submissionCount: number;
  resultsFrozen: boolean;
  inputEnabled: boolean;
  aiEnabled: boolean;
  postRaceCoasting: boolean;
  frozenRankings: RacerState[] | null;
}

/**
 * Returns a fresh array of racers sorted in exact final ranking order (position 1..N).
 */
export function rankRacersFinal(racers: RacerState[]): RacerState[] {
  const ordered = [...racers].sort(compareRacersForRanking);
  return ordered.map((r, idx) => ({
    ...r,
    position: idx + 1,
  }));
}

/**
 * Evaluates whether the race must terminate on the current tick:
 * - Podium completion: as soon as 3 racers cross the finish line (or all racers if < 3 participants, e.g. solo Time Trial).
 * - Automatic race timeout: as soon as elapsedSec reaches timeLimitSec (remainingSec === 0).
 */
export function evaluateRaceEndCondition(params: {
  racers: RacerState[];
  elapsedSec: number;
  timeLimitSec: number;
  podiumTarget?: number;
}): RaceEndEvaluation {
  const safeLimit = Math.max(5, Number.isFinite(params.timeLimitSec) ? params.timeLimitSec : DEFAULT_RACE_TIME_LIMIT_SEC);
  const clampedElapsedSec = Math.min(safeLimit, Math.max(0, params.elapsedSec));
  const remainingSec = Math.max(0, safeLimit - clampedElapsedSec);
  const participantCount = Math.max(1, params.racers.length);
  const podiumTarget = Math.min(params.podiumTarget ?? PODIUM_FINISH_TARGET, participantCount);
  const finishedCount = params.racers.filter((r) => r.finished).length;

  // Priority 1: Podium (or solo finish) achieved on or before the buzzer
  if (finishedCount >= podiumTarget) {
    const endReason: RaceEndReason = participantCount === 1 ? 'solo-finish' : 'podium';
    return {
      ended: true,
      endReason,
      timedOut: false,
      finishedCount,
      podiumTarget,
      remainingSec,
      clampedElapsedSec,
    };
  }

  // Priority 2: Countdown timer reached zero
  if (remainingSec <= 1e-6 || clampedElapsedSec >= safeLimit) {
    const endReason: RaceEndReason = finishedCount === 0 ? 'timeout-none' : 'timeout-partial';
    return {
      ended: true,
      endReason,
      timedOut: true,
      finishedCount,
      podiumTarget,
      remainingSec: 0,
      clampedElapsedSec: safeLimit,
    };
  }

  return {
    ended: false,
    endReason: null,
    timedOut: false,
    finishedCount,
    podiumTarget,
    remainingSec,
    clampedElapsedSec,
  };
}

/**
 * Smooth post-race deceleration for all 8 vehicles once the race has ended.
 * Every car lifts off throttle and coasts smoothly down to 0 km/h without altering
 * frozen race progress, finish flags, or final rankings.
 */
export function stepPostRaceSmoothStop(params: {
  racers: RacerState[];
  totalDistanceM: number;
  targetCharCount: number;
  dt: number;
}): { racers: RacerState[]; allStopped: boolean } {
  const safeDt = Math.max(0, Math.min(0.05, params.dt));
  const trackSpeedScale = computeTrackSpeedScale(params.totalDistanceM, params.targetCharCount);
  let maxSpeed = 0;

  const nextRacers = params.racers.map((racer) => {
    const phys = stepVehiclePhysics(
      {
        speedKmh: racer.speedKmh,
        throttle: racer.throttle ?? 0,
        accelerationKmhPerSec: racer.accelerationKmhPerSec ?? 0,
        engineRpm: racer.engineRpm ?? 1400,
        gear: racer.gear ?? 1,
      },
      0, // Target speed 0 km/h -> natural smooth braking/coast-down to full halt
      0, // Throttle released
      safeDt
    );

    // Slightly firmer post-race coast braking so cars come to a clean smooth stop within ~2.5s
    const extraBrake = phys.speedKmh > 0.2 ? Math.min(phys.speedKmh, 28 * safeDt) : phys.speedKmh;
    const finalSpeedKmh = Math.max(0, phys.speedKmh - extraBrake);
    const worldSpeedMps = (finalSpeedKmh / 3.6) * trackSpeedScale;
    const distDeltaM = worldSpeedMps * safeDt;
    maxSpeed = Math.max(maxSpeed, finalSpeedKmh);

    return {
      ...racer,
      speedKmh: finalSpeedKmh,
      throttle: 0,
      accelerationKmhPerSec: finalSpeedKmh <= 0.05 ? 0 : phys.accelerationKmhPerSec,
      engineRpm: finalSpeedKmh <= 0.2 ? 950 : phys.engineRpm,
      gear: finalSpeedKmh <= 0.2 ? 1 : phys.gear,
      pitchAngle: finalSpeedKmh <= 0.2 ? 0 : phys.pitchAngle,
      worldSpeedMps,
      // Visually allow gentle coast rollout while preserving frozen ranking progress/position
      distanceM: racer.distanceM + distDeltaM,
      wheelRotation: racer.wheelRotation + distDeltaM / WHEEL_RADIUS_M,
      steerAngle: racer.steerAngle * Math.exp(-8 * safeDt),
    };
  });

  return {
    racers: nextRacers,
    allStopped: maxSpeed < 0.25,
  };
}

/**
 * Creates a clean initial race lifecycle state for a brand new race or Race Again reset.
 */
export function createRaceLifecycleState(
  timeLimitSec = DEFAULT_RACE_TIME_LIMIT_SEC,
  participantCount = 8,
  prevSessionId = 0
): RaceLifecycleState {
  const safeLimit = Math.max(5, Number.isFinite(timeLimitSec) ? timeLimitSec : DEFAULT_RACE_TIME_LIMIT_SEC);
  return {
    sessionId: prevSessionId + 1,
    timeLimitSec: safeLimit,
    podiumTarget: Math.min(PODIUM_FINISH_TARGET, Math.max(1, participantCount)),
    elapsedSec: 0,
    remainingSec: safeLimit,
    status: 'racing',
    endReason: null,
    timedOut: false,
    finishedCount: 0,
    submissionCount: 0,
    resultsFrozen: false,
    inputEnabled: true,
    aiEnabled: true,
    postRaceCoasting: false,
    frozenRankings: null,
  };
}

/**
 * Advances the pure race lifecycle state machine by one tick.
 * Guarantees timer freeze, input disable, AI halt, and single result submission once ended.
 */
export function advanceRaceLifecycle(
  lifecycle: RaceLifecycleState,
  racers: RacerState[],
  dt: number
): { lifecycle: RaceLifecycleState; justEnded: boolean; evaluation: RaceEndEvaluation } {
  if (lifecycle.status === 'ended') {
    return {
      lifecycle,
      justEnded: false,
      evaluation: {
        ended: true,
        endReason: lifecycle.endReason,
        timedOut: lifecycle.timedOut,
        finishedCount: lifecycle.finishedCount,
        podiumTarget: lifecycle.podiumTarget,
        remainingSec: lifecycle.remainingSec,
        clampedElapsedSec: lifecycle.elapsedSec,
      },
    };
  }

  const nextElapsed = Math.min(lifecycle.timeLimitSec, lifecycle.elapsedSec + Math.max(0, dt));
  const evaluation = evaluateRaceEndCondition({
    racers,
    elapsedSec: nextElapsed,
    timeLimitSec: lifecycle.timeLimitSec,
    podiumTarget: lifecycle.podiumTarget,
  });

  if (evaluation.ended) {
    const frozenRankings = rankRacersFinal(racers);
    return {
      lifecycle: {
        ...lifecycle,
        elapsedSec: evaluation.clampedElapsedSec,
        remainingSec: evaluation.remainingSec,
        status: 'ended',
        endReason: evaluation.endReason,
        timedOut: evaluation.timedOut,
        finishedCount: evaluation.finishedCount,
        submissionCount: lifecycle.submissionCount + 1,
        resultsFrozen: true,
        inputEnabled: false,
        aiEnabled: false,
        postRaceCoasting: true,
        frozenRankings,
      },
      justEnded: true,
      evaluation,
    };
  }

  return {
    lifecycle: {
      ...lifecycle,
      elapsedSec: evaluation.clampedElapsedSec,
      remainingSec: evaluation.remainingSec,
      finishedCount: evaluation.finishedCount,
    },
    justEnded: false,
    evaluation,
  };
}

/**
 * Formats countdown remaining time cleanly as MM:SS (ceiling so 00:00 appears only when time expires).
 */
export function formatCountdownTimer(remainingSec: number): string {
  const safe = Math.max(0, remainingSec);
  const totalSec = safe <= 0.001 ? 0 : Math.ceil(safe);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}
