import React from 'react';
import { ArrowLeft, Award, CheckCircle2, Flag, Play, RotateCcw, Trophy } from 'lucide-react';
import type { UserProfile } from '../types/game';
import {
  CHAMPIONSHIP_POINTS_TABLE,
  CHAMPIONSHIP_ROUNDS,
  type ChampionshipRoundDef,
  type ChampionshipSession,
} from '../engine/championship';
import { TRACK_MAP } from '../data/tracks';

interface ChampionshipScreenProps {
  profile: UserProfile;
  session: ChampionshipSession;
  onStartRound: (round: ChampionshipRoundDef) => void;
  onResetSeason: () => void;
  onBack: () => void;
}

export const ChampionshipScreen: React.FC<ChampionshipScreenProps> = ({
  profile,
  session,
  onStartRound,
  onResetSeason,
  onBack,
}) => {
  const activeRound =
    !session.completed && session.currentRoundIndex < CHAMPIONSHIP_ROUNDS.length
      ? CHAMPIONSHIP_ROUNDS[session.currentRoundIndex]
      : null;

  const leader = session.standings[0];
  const playerStanding = session.standings.find((s) => s.isPlayer);
  const playerRank = session.standings.findIndex((s) => s.isPlayer) + 1;

  return (
    <div className="fixed inset-0 z-20 bg-[#17191D] text-white overflow-y-auto">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-6">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-4 mb-6">
          <div className="flex items-center gap-3">
            <button
              onClick={onBack}
              className="flex items-center gap-1.5 px-3 py-2 rounded bg-[#24272C] hover:bg-white/10 border border-white/10 text-xs uppercase tracking-wider font-semibold"
            >
              <ArrowLeft className="w-4 h-4" />
              Menu
            </button>
            <div>
              <div className="text-[11px] uppercase tracking-[0.18em] text-[#FF6B2C] font-semibold">
                3-Round Grand Prix Cup
              </div>
              <h1 className="font-display text-3xl font-bold uppercase tracking-wide">
                Championship Series
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-[#24272C] border border-white/10 rounded px-4 py-2 text-right">
              <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Career Points</div>
              <div className="font-mono text-lg font-bold text-[#FF6B2C]">
                {profile.championshipPoints || 0} PTS
              </div>
            </div>
            {(session.currentRoundIndex > 0 || session.completed) && (
              <button
                onClick={onResetSeason}
                className="flex items-center gap-1.5 px-3.5 py-2.5 rounded bg-[#24272C] hover:bg-white/10 border border-white/15 text-xs uppercase tracking-wider font-semibold"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                New Season
              </button>
            )}
          </div>
        </div>

        {/* Season Completed Banner */}
        {session.completed && leader && (
          <div className="mb-6 bg-[#24272C] border border-[#FF6B2C] rounded p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded bg-[#FF6B2C]/15 border border-[#FF6B2C] flex items-center justify-center shrink-0">
                <Trophy className="w-7 h-7 text-[#FF6B2C]" />
              </div>
              <div>
                <div className="text-xs uppercase tracking-[0.18em] text-[#FF6B2C] font-semibold">
                  Season Complete
                </div>
                <h2 className="font-display text-3xl font-bold uppercase tracking-wide">
                  {leader.isPlayer
                    ? 'You Won the TYPE RUSH Championship!'
                    : `${leader.name} Claims the Cup`}
                </h2>
                <p className="text-xs text-[#A5A9B0] mt-1">
                  You finished P{playerRank || 1} overall with {playerStanding?.points ?? 0} Championship Points.
                </p>
              </div>
            </div>
            <button
              onClick={onResetSeason}
              className="px-5 py-3 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white font-display text-lg uppercase tracking-wider font-bold flex items-center gap-2 shrink-0"
            >
              <RotateCcw className="w-4 h-4" />
              Start New Season
            </button>
          </div>
        )}

        {/* 3-Round Schedule */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          {CHAMPIONSHIP_ROUNDS.map((round, idx) => {
            const isCompleted = idx < session.currentRoundIndex;
            const isCurrent = !session.completed && idx === session.currentRoundIndex;
            const track = TRACK_MAP[round.trackId];
            const summary = session.roundSummaries[idx];

            return (
              <div
                key={round.roundNumber}
                className={`rounded border p-5 flex flex-col justify-between ${
                  isCurrent
                    ? 'bg-[#24272C] border-[#FF6B2C]'
                    : isCompleted
                      ? 'bg-[#24272C]/80 border-[#35B779]/40'
                      : 'bg-[#24272C]/40 border-white/10 opacity-75'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="font-mono text-xs uppercase tracking-wider text-[#A5A9B0]">
                      Round {round.roundNumber} of 3
                    </span>
                    {isCompleted && (
                      <span className="flex items-center gap-1 text-xs font-mono text-[#35B779]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        P{summary?.playerPosition ?? '-'}
                      </span>
                    )}
                    {isCurrent && (
                      <span className="text-[11px] font-mono uppercase text-[#FF6B2C] font-bold">
                        Next Grid
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-2xl font-bold uppercase tracking-wide text-white mb-1">
                    {round.title.replace(/^Round \d · /, '')}
                  </h3>
                  <div className="text-xs text-[#A5A9B0] mb-3">
                    {track.name} · <span className="capitalize">{round.difficulty}</span> Grid
                  </div>
                  <p className="text-xs text-white/70 line-clamp-3 leading-relaxed">
                    {round.paragraph}
                  </p>
                </div>

                <div className="mt-4 pt-3 border-t border-white/10">
                  {isCurrent && activeRound ? (
                    <button
                      onClick={() => onStartRound(activeRound)}
                      className="w-full py-2.5 px-4 rounded bg-[#FF6B2C] hover:bg-[#ff7d47] text-white font-display text-lg uppercase tracking-wider font-bold flex items-center justify-center gap-2 transition-colors"
                    >
                      <Play className="w-4 h-4 fill-current" />
                      Race Round {round.roundNumber}
                    </button>
                  ) : isCompleted ? (
                    <div className="flex items-center justify-between text-xs font-mono text-[#A5A9B0]">
                      <span>Avg: {summary?.averageWpm ?? 0} WPM</span>
                      <span className="text-[#35B779]">+{summary?.championshipPointsEarned ?? 0} PTS</span>
                    </div>
                  ) : (
                    <div className="text-xs font-mono text-[#A5A9B0] text-center py-1">
                      Complete Round {round.roundNumber - 1} to unlock
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Standings & Points Structure */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 bg-[#24272C] border border-white/10 rounded overflow-hidden">
            <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-white font-semibold">
                <Award className="w-4 h-4 text-[#FF6B2C]" />
                Current Championship Standings
              </div>
              <span className="font-mono text-xs text-[#A5A9B0]">
                {session.roundSummaries.length} / 3 Rounds Scored
              </span>
            </div>

            {session.standings.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A5A9B0]">
                Complete Round 1 to populate the 8-driver Championship table.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#17191D] text-[#A5A9B0] uppercase tracking-wider text-[10px]">
                    <tr>
                      <th className="py-2.5 px-4">Pos</th>
                      <th className="py-2.5 px-4">Driver</th>
                      <th className="py-2.5 px-4">Rounds</th>
                      <th className="py-2.5 px-4 text-right">Wins</th>
                      <th className="py-2.5 px-4 text-right">Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {session.standings.map((row, idx) => (
                      <tr
                        key={row.id}
                        className={row.isPlayer ? 'bg-[#FF6B2C]/12 text-white' : 'text-white/85'}
                      >
                        <td className="py-3 px-4 font-mono font-bold">P{idx + 1}</td>
                        <td className="py-3 px-4 font-semibold flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                            style={{ backgroundColor: row.color }}
                          />
                          {row.name}
                          {row.isPlayer && (
                            <span className="text-[10px] font-mono uppercase text-[#FF6B2C]">(You)</span>
                          )}
                        </td>
                        <td className="py-3 px-4 font-mono text-[#A5A9B0]">
                          {row.roundPositions.map((p) => `P${p}`).join(' · ')}
                        </td>
                        <td className="py-3 px-4 text-right font-mono">{row.wins}</td>
                        <td className="py-3 px-4 text-right font-mono font-bold text-[#FF6B2C]">
                          {row.points}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="bg-[#24272C] border border-white/10 rounded p-5">
            <div className="flex items-center gap-2 text-xs uppercase tracking-[0.14em] text-[#A5A9B0] font-semibold mb-3">
              <Flag className="w-4 h-4 text-[#FF6B2C]" />
              Official Scoring Scale
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              {CHAMPIONSHIP_POINTS_TABLE.map((pts, idx) => (
                <div
                  key={idx}
                  className="bg-[#17191D] border border-white/5 rounded px-3 py-2 flex items-center justify-between"
                >
                  <span className="text-[#A5A9B0]">P{idx + 1}</span>
                  <span className="text-white font-bold">{pts} PTS</span>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#A5A9B0] mt-4 leading-relaxed">
              Every Championship point earned is permanently added to your Driver Profile and ranked on the global Championship Leaderboard.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
