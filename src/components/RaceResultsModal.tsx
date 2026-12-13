import React, { useState } from 'react';
import {
  AlertTriangle,
  Award,
  BarChart3,
  Check,
  Clock,
  Flame,
  Home,
  Medal,
  RotateCcw,
  Share2,
  Sparkles,
  Trophy,
  Wrench,
} from 'lucide-react';
import type { CarDecalId, CarModelId, RaceResultSummary } from '../types/game';
import { ACHIEVEMENTS } from '../data/achievements';
import { CAR_MAP } from '../data/cars';
import { DECAL_MAP } from '../data/decals';
import type { DailyEvaluationOutcome } from '../engine/dailyChallenge';
import { DecalPreviewBadge } from './DecalPreviewBadge';
import { PerformanceGraph } from './PerformanceGraph';

interface RaceResultsModalProps {
  result: RaceResultSummary;
  newlyUnlockedAchievements: string[];
  newlyUnlockedCars: CarModelId[];
  dailyOutcome: DailyEvaluationOutcome | null;
  championshipCanContinue?: boolean;
  onContinueChampionship?: () => void;
  onEquipDecal?: (decalId: CarDecalId) => void;
  onRaceAgain: () => void;
  onReturnHome: () => void;
  onViewStats: () => void;
}

const PODIUM_STYLES = [
  {
    place: '1ST PLACE',
    medalLabel: 'Gold Trophy',
    border: 'border-[#F5C542]/70',
    bg: 'bg-[#F5C542]/10',
    iconColor: 'text-[#F5C542]',
    badgeBg: 'bg-[#F5C542]/20 text-[#F5C542]',
  },
  {
    place: '2ND PLACE',
    medalLabel: 'Silver Trophy',
    border: 'border-[#CBD5E1]/60',
    bg: 'bg-[#CBD5E1]/10',
    iconColor: 'text-[#CBD5E1]',
    badgeBg: 'bg-[#CBD5E1]/20 text-[#E2E8F0]',
  },
  {
    place: '3RD PLACE',
    medalLabel: 'Bronze Trophy',
    border: 'border-[#D97736]/70',
    bg: 'bg-[#D97736]/10',
    iconColor: 'text-[#E08A4E]',
    badgeBg: 'bg-[#D97736]/20 text-[#F2A66E]',
  },
];

function formatCompletionTime(sec: number): string {
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins > 0) {
    return `${mins}:${rem.toFixed(1).padStart(4, '0')}`;
  }
  return `${sec.toFixed(2)}s`;
}

export const RaceResultsModal: React.FC<RaceResultsModalProps> = ({
  result,
  newlyUnlockedAchievements,
  newlyUnlockedCars,
  dailyOutcome,
  championshipCanContinue,
  onContinueChampionship,
  onEquipDecal,
  onRaceAgain,
  onReturnHome,
  onViewStats,
}) => {
  const [copied, setCopied] = useState(false);

  const isTimedOut = Boolean(result.timedOut);
  const isNoFinisherTimeout = result.endReason === 'timeout-none';
  const isVictory =
    !isNoFinisherTimeout &&
    (result.mode === 'time-trial' ? result.timeTrialMedal !== 'none' : result.playerPosition === 1);
  const awardedDecal = dailyOutcome?.awardedDecalId ? DECAL_MAP[dailyOutcome.awardedDecalId] : null;

  const podiumRacers = result.rankings.length > 1 ? result.rankings.slice(0, 3) : [];
  const remainingRacers = result.rankings.length > 3 ? result.rankings.slice(3) : [];

  const handleShare = async () => {
    const statusPrefix = isNoFinisherTimeout
      ? 'RACE TIMEOUT'
      : isTimedOut
        ? `TIMEOUT · P${result.playerPosition}/${result.rankings.length}`
        : result.mode === 'time-trial'
          ? `Time Trial ${result.totalRaceTimeSec.toFixed(2)}s`
          : `P${result.playerPosition}/${result.rankings.length}`;
    const summary = `TYPE RUSH — ${statusPrefix} at ${result.averageWpm} WPM (${result.finalAccuracy}% accuracy, ${result.correctChars} correct chars, ${result.totalWordsTyped} words) in ${formatCompletionTime(result.totalRaceTimeSec)}!`;
    try {
      await navigator.clipboard.writeText(summary);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      setCopied(true);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Race Results"
      data-testid="race-results-modal"
      className="fixed inset-0 z-30 bg-[#17191D]/92 flex items-start justify-center p-4 md:py-6 overflow-y-auto"
    >
      <div className="w-full max-w-4xl bg-[#24272C] border border-[#363B44] rounded-md p-5 md:p-6 my-auto space-y-4">
        {/* Header & Winner / Timeout Callout */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#323740] pb-4">
          <div className="flex items-center gap-3.5">
            <div
              className={`w-12 h-12 rounded-md flex items-center justify-center ${
                isTimedOut
                  ? 'bg-[#E5484D]/20 text-[#E5484D]'
                  : isVictory
                    ? 'bg-[#F5C542]/20 text-[#F5C542]'
                    : 'bg-[#FF6B2C]/20 text-[#FF6B2C]'
              }`}
            >
              {isTimedOut ? (
                <Clock className="w-6 h-6" />
              ) : result.mode === 'time-trial' ? (
                <Medal className="w-6 h-6" />
              ) : (
                <Trophy className="w-6 h-6" />
              )}
            </div>
            <div>
              <h2
                data-testid="results-heading"
                className="font-display font-extrabold text-3xl md:text-4xl text-white leading-none uppercase"
              >
                {isNoFinisherTimeout
                  ? 'RACE TIMEOUT'
                  : isTimedOut
                    ? `TIME EXPIRED · P${result.playerPosition}`
                    : result.mode === 'time-trial'
                      ? `TIME TRIAL · ${result.totalRaceTimeSec.toFixed(2)}s`
                      : isVictory
                        ? 'CHECKERED FLAG VICTORY'
                        : `PODIUM COMPLETE · P${result.playerPosition}`}
              </h2>
              <p className="text-sm text-[#A5A9B0] mt-1">
                {isNoFinisherTimeout ? (
                  <>
                    No racer completed the track before the{' '}
                    <strong className="text-white">
                      {Math.round((result.raceTimeLimitSec || 180) / 60)} min
                    </strong>{' '}
                    limit · Ranked by progress, accuracy &amp; WPM
                  </>
                ) : result.mode === 'time-trial' ? (
                  `${result.challengeTitle} · Solo Attack`
                ) : (
                  <>
                    Winner: <strong className="text-white">{result.winnerName}</strong> ·{' '}
                    {result.challengeTitle}
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1">
            {isTimedOut && (
              <div
                data-testid="results-timeout-badge"
                className="text-xs font-mono font-bold uppercase px-2.5 py-1 rounded bg-[#E5484D]/15 border border-[#E5484D]/60 text-[#F87171] inline-flex items-center gap-1.5"
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>{isNoFinisherTimeout ? 'TIMEOUT — NO FINISHER' : 'RACE TIMEOUT'}</span>
              </div>
            )}
            {result.isPersonalBestWpm && (
              <div className="text-xs font-semibold uppercase tracking-wider text-[#35B779]">
                New Personal Best WPM
              </div>
            )}
            {result.mode === 'time-trial' && result.timeTrialMedal && result.timeTrialMedal !== 'none' && (
              <div className="text-xs font-mono font-bold uppercase px-2.5 py-1 rounded bg-[#17191D] border border-[#EAB308]/50 text-[#EAB308]">
                {result.timeTrialMedal} Medal Earned
              </div>
            )}
            {result.championshipPointsEarned !== undefined && (
              <div className="text-xs font-mono font-bold uppercase px-2.5 py-1 rounded bg-[#17191D] border border-[#FF6B2C]/50 text-[#FF6B2C]">
                +{result.championshipPointsEarned} Championship PTS
              </div>
            )}
          </div>
        </div>

        {/* Dedicated Timeout Banner */}
        {isTimedOut && (
          <div
            data-testid="results-timeout-banner"
            className="rounded-md border border-[#E5484D]/50 bg-[#E5484D]/10 px-4 py-3 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <AlertTriangle className="w-5 h-5 text-[#F87171] shrink-0" />
              <div className="text-xs md:text-sm text-[#F3F4F6]">
                <strong className="text-white uppercase tracking-wide">Automatic Timeout:</strong>{' '}
                {isNoFinisherTimeout
                  ? 'Race timer reached 00:00 with 0 finishers. Final standings were calculated by track progress, typing accuracy, and WPM.'
                  : `Race timer reached 00:00 with ${result.finishedCount ?? 0} finisher${(result.finishedCount ?? 0) === 1 ? '' : 's'}. Remaining positions were decided by track progress, typing accuracy, and WPM.`}
              </div>
            </div>
          </div>
        )}

        {/* Top 3 Podium Showcase (Gold / Silver / Bronze Trophies) */}
        {podiumRacers.length > 0 && (
          <div
            data-testid="results-podium"
            className="grid grid-cols-1 md:grid-cols-3 gap-3"
          >
            {podiumRacers.map((racer, idx) => {
              const style = PODIUM_STYLES[idx] || PODIUM_STYLES[2];
              return (
                <div
                  key={racer.id}
                  data-testid={`podium-place-${idx + 1}`}
                  className={`rounded-md border ${style.border} ${style.bg} p-3.5 flex flex-col justify-between gap-2 ${
                    racer.isPlayer ? 'ring-1 ring-[#FF6B2C]' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Trophy className={`w-5 h-5 ${style.iconColor} shrink-0`} />
                      <span className="font-display font-bold text-base tracking-wide text-white">
                        {style.place}
                      </span>
                    </div>
                    <span
                      className={`text-[10px] font-semibold uppercase tracking-wider px-2 py-0.5 rounded ${style.badgeBg}`}
                    >
                      {style.medalLabel}
                    </span>
                  </div>

                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-xs shrink-0"
                        style={{ backgroundColor: racer.color }}
                      />
                      <span className="font-semibold text-base text-white truncate">
                        {racer.name}
                        {racer.isPlayer ? ' (You)' : ''}
                      </span>
                    </div>
                    <div className="text-xs text-[#A5A9B0] mt-0.5 truncate">
                      {CAR_MAP[racer.carId]?.name || racer.carId}
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-xs font-mono-num pt-2 border-t border-white/10">
                    <span className="text-white font-semibold">{racer.averageWpm} WPM</span>
                    <span className="text-[#35B779]">{racer.accuracy}%</span>
                    <span className="text-[#D0D4DC]">
                      {racer.finished && racer.finishTimeSec !== null
                        ? formatCompletionTime(racer.finishTimeSec)
                        : `${Math.round(racer.progress ?? 0)}% · DNF`}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Daily Challenge Reward Outcome Banner */}
        {dailyOutcome && (
          <div
            className={`rounded-md border p-4 flex flex-wrap items-center justify-between gap-4 ${
              dailyOutcome.cleared
                ? 'bg-[#17191D] border-[#FF6B2C]'
                : 'bg-[#17191D] border-[#363B44]'
            }`}
          >
            <div className="flex items-center gap-3.5 min-w-0">
              {awardedDecal ? (
                <div className="w-20 shrink-0">
                  <DecalPreviewBadge
                    decalId={awardedDecal.id}
                    baseColor={result.carColor}
                    size="sm"
                  />
                </div>
              ) : (
                <div className="w-10 h-10 rounded bg-[#FF6B2C]/15 flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-[#FF6B2C]" />
                </div>
              )}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-[#FF6B2C]">
                  {dailyOutcome.cleared ? 'Daily Challenge Cleared!' : 'Daily Challenge Targets'}
                </div>
                <div className="text-sm font-semibold text-white mt-0.5">
                  {awardedDecal
                    ? `Exclusive 3D Decal Unlocked: ${awardedDecal.name}`
                    : dailyOutcome.cleared
                      ? 'All exclusive decals collected! Daily streak extended.'
                      : `Missed: ${[
                          !dailyOutcome.metWpm && 'Target WPM',
                          !dailyOutcome.metAccuracy && 'Target Accuracy',
                          !dailyOutcome.metPosition && 'Top 3 Podium',
                        ]
                          .filter(Boolean)
                          .join(' · ')}`}
                </div>
              </div>
            </div>

            {awardedDecal && onEquipDecal && (
              <button
                type="button"
                onClick={() => onEquipDecal(awardedDecal.id)}
                className="h-9 px-3.5 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Equip in Garage</span>
              </button>
            )}
          </div>
        )}

        {/* Unlockable Car Banner */}
        {newlyUnlockedCars.length > 0 && (
          <div className="bg-[#17191D] border border-[#EAB308]/60 rounded-md px-4 py-3 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <Sparkles className="w-5 h-5 text-[#EAB308] shrink-0" />
              <div>
                <div className="text-xs uppercase tracking-wider font-semibold text-[#EAB308]">
                  New Vehicle Unlocked
                </div>
                <div className="text-sm font-semibold text-white">
                  {newlyUnlockedCars.map((id) => CAR_MAP[id]?.name || id).join(', ')} is now ready in your 3D Garage!
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Complete Performance Telemetry Grid */}
        <div
          data-testid="results-telemetry-grid"
          className="grid grid-cols-2 sm:grid-cols-4 gap-3 bg-[#17191D] border border-[#2E333B] rounded-md p-4"
        >
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Final WPM</div>
            <div data-testid="result-final-wpm" className="font-mono-num text-lg font-bold text-[#FF6B2C]">
              {result.finalWpm}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Average WPM</div>
            <div data-testid="result-avg-wpm" className="font-mono-num text-lg font-bold text-white">
              {result.averageWpm}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Accuracy</div>
            <div data-testid="result-accuracy" className="font-mono-num text-lg font-bold text-[#35B779]">
              {result.finalAccuracy}%
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Completion Time</div>
            <div data-testid="result-time" className="font-mono-num text-lg font-bold text-white">
              {formatCompletionTime(result.totalRaceTimeSec)}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Correct Characters</div>
            <div data-testid="result-correct-chars" className="font-mono-num text-sm font-semibold text-[#35B779]">
              {result.correctChars ?? 0}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Incorrect Characters</div>
            <div data-testid="result-incorrect-chars" className="font-mono-num text-sm font-semibold text-[#E5484D]">
              {result.incorrectChars}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Total Words Typed</div>
            <div data-testid="result-words-typed" className="font-mono-num text-sm font-semibold text-white">
              {result.totalWordsTyped ?? result.correctWords}
            </div>
          </div>
          <div>
            <div className="text-[11px] text-[#A5A9B0]">Race Status</div>
            <div
              data-testid="result-status"
              className={`font-mono-num text-sm font-semibold ${
                isTimedOut ? 'text-[#F87171]' : 'text-[#35B779]'
              }`}
            >
              {isNoFinisherTimeout
                ? 'TIMEOUT'
                : isTimedOut
                  ? 'TIMEOUT (Partial)'
                  : 'Podium Finished'}
            </div>
          </div>
        </div>

        {/* Live WPM & Accuracy Performance Graph */}
        {result.wpmHistory && result.wpmHistory.length >= 2 && (
          <PerformanceGraph samples={result.wpmHistory} title="Live Race Pace & Accuracy Curve" />
        )}

        {/* Newly Unlocked Achievements */}
        {newlyUnlockedAchievements.length > 0 && (
          <div className="bg-[#17191D] border border-[#35B779]/50 rounded-md px-4 py-3">
            <div className="text-xs font-semibold uppercase tracking-wider text-[#35B779] mb-1">
              Achievements Unlocked
            </div>
            <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-white">
              {newlyUnlockedAchievements.map((id) => {
                const def = ACHIEVEMENTS.find((a) => a.id === id);
                return <span key={id}>{def ? def.title : id}</span>;
              })}
            </div>
          </div>
        )}

        {/* Remaining Racers & Complete Standings Table */}
        {result.rankings.length > 1 && (
          <div className="bg-[#17191D] border border-[#2E333B] rounded-md overflow-hidden">
            <div className="px-3 py-2 border-b border-[#2A2E35] flex items-center justify-between text-[11px] uppercase tracking-wider text-[#A5A9B0]">
              <span>
                {remainingRacers.length > 0
                  ? `Full Classification (${result.rankings.length} Racers · 4th–${result.rankings.length}th Remaining)`
                  : `Final Classification (${result.rankings.length} Racers)`}
              </span>
              <span>
                {result.finishedCount ?? result.rankings.filter((r) => r.finished).length} Finished
              </span>
            </div>
            <div className="overflow-x-auto max-h-56 overflow-y-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wider text-[#A5A9B0] border-b border-[#2A2E35]">
                  <tr>
                    <th className="py-2 px-3">Pos</th>
                    <th className="py-2 px-3">Driver</th>
                    <th className="py-2 px-3">Vehicle</th>
                    <th className="py-2 px-3 text-right">Progress</th>
                    <th className="py-2 px-3 text-right">Avg WPM</th>
                    <th className="py-2 px-3 text-right">Accuracy</th>
                    <th className="py-2 px-3 text-right">Status / Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#24272C]">
                  {result.rankings.map((row) => (
                    <tr
                      key={row.id}
                      className={row.isPlayer ? 'bg-[#FF6B2C]/15 font-semibold text-white' : 'text-[#D6DAE2]'}
                    >
                      <td className="py-2 px-3 font-mono-num font-bold whitespace-nowrap">
                        <span className="inline-flex items-center gap-1.5">
                          {row.position <= 3 && (
                            <Trophy
                              className={`w-3.5 h-3.5 ${
                                row.position === 1
                                  ? 'text-[#F5C542]'
                                  : row.position === 2
                                    ? 'text-[#CBD5E1]'
                                    : 'text-[#E08A4E]'
                              }`}
                            />
                          )}
                          <span>P{row.position}</span>
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <span className="inline-flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          <span>{row.name}</span>
                        </span>
                      </td>
                      <td className="py-2 px-3 text-xs text-[#A5A9B0]">
                        {CAR_MAP[row.carId]?.name}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num text-[#D0D4DC]">
                        {row.finished ? '100%' : `${Math.round(row.progress ?? 0)}%`}
                      </td>
                      <td className="py-2 px-3 text-right font-mono-num">{row.averageWpm}</td>
                      <td className="py-2 px-3 text-right font-mono-num">{row.accuracy}%</td>
                      <td className="py-2 px-3 text-right font-mono-num text-[#A5A9B0]">
                        {row.finished && row.finishTimeSec !== null
                          ? formatCompletionTime(row.finishTimeSec)
                          : isTimedOut
                            ? 'Timeout'
                            : 'DNF'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-1">
          {championshipCanContinue && onContinueChampionship ? (
            <button
              type="button"
              onClick={onContinueChampionship}
              className="h-11 px-6 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <Award className="w-4 h-4" />
              <span>Continue Championship</span>
            </button>
          ) : (
            <button
              type="button"
              data-start="true"
              data-testid="results-race-again"
              onClick={onRaceAgain}
              className="h-11 px-6 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-white font-semibold inline-flex items-center gap-2 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Race Again</span>
            </button>
          )}

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              data-testid="results-view-results"
              onClick={onViewStats}
              className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2D323A] border border-[#363B44] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <BarChart3 className="w-4 h-4 text-[#FF6B2C]" />
              <span>View Results</span>
            </button>
            <button
              type="button"
              onClick={handleShare}
              className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2D323A] border border-[#363B44] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              {copied ? <Check className="w-4 h-4 text-[#35B779]" /> : <Share2 className="w-4 h-4" />}
              <span>{copied ? 'Copied' : 'Share Results'}</span>
            </button>
            <button
              type="button"
              data-testid="results-return-home"
              onClick={onReturnHome}
              className="h-11 px-4 rounded-md bg-[#17191D] hover:bg-[#2D323A] border border-[#363B44] text-sm font-medium text-[#A5A9B0] hover:text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <Home className="w-4 h-4" />
              <span>Return to Home</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
