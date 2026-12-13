import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Globe,
  Shield,
  Swords,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { UserProfile } from '../types/game';
import {
  LEAGUE_TIERS,
  getLeagueProgress,
} from '../engine/progressionEngine';
import { fetchMyRankings } from '../services/api';

interface RankingsScreenProps {
  profile: UserProfile;
  onOpenMultiplayer: () => void;
  onOpenLeaderboard: () => void;
  onBack: () => void;
}

export const RankingsScreen: React.FC<RankingsScreenProps> = ({
  profile,
  onOpenMultiplayer,
  onOpenLeaderboard,
  onBack,
}) => {
  const [ranks, setRanks] = useState<{
    globalRank: number | null;
    totalPlayers: number;
    onlineRank: number | null;
    onlinePlayers: number;
    countryRank: number | null;
    countryPlayers: number;
    countryCode: string;
  } | null>(null);

  useEffect(() => {
    fetchMyRankings().then((data) => {
      if (data) setRanks(data);
    });
  }, []);

  const progress = getLeagueProgress(profile.rankingPoints || 0, profile.league || 'bronze');

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-bold text-3xl text-white leading-none">
                COMPETITIVE LEAGUES & RANKINGS
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Earn Ranking Points (RP) in verified online races · Climb from Bronze to Grandmaster
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#363B45] text-xs font-semibold text-white cursor-pointer"
            >
              View Leaderboards
            </button>
            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="h-10 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Swords className="w-4 h-4" />
              <span>Enter Online Race</span>
            </button>
          </div>
        </div>

        {/* Hero League Card */}
        <div
          className="bg-[#202329] border rounded-lg p-5 md:p-6 space-y-5"
          style={{ borderColor: `${progress.current.accentHex}55` }}
        >
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <div
                className="w-16 h-16 rounded-xl flex items-center justify-center border"
                style={{
                  backgroundColor: `${progress.current.accentHex}1C`,
                  borderColor: `${progress.current.accentHex}66`,
                }}
              >
                <Trophy className="w-8 h-8" style={{ color: progress.current.accentHex }} />
              </div>
              <div>
                <div className="text-[11px] uppercase tracking-widest text-[#A5A9B0]">
                  Current Competitive League
                </div>
                <div
                  className="font-display font-bold text-4xl uppercase leading-none mt-1"
                  style={{ color: progress.current.accentHex }}
                >
                  {progress.current.name}
                </div>
                <div className="text-xs text-[#C1C6CE] mt-1">
                  <strong className="font-mono-num text-white">
                    {(profile.rankingPoints || 0).toLocaleString()} RP
                  </strong>
                  {progress.next
                    ? ` · ${progress.rpNeededForNext} RP to ${progress.next.name}`
                    : ' · Top Competitive Tier Achieved'}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-2.5">
              <div className="bg-[#16181D] border border-[#2C313B] rounded-md px-3.5 py-2 text-center min-w-[100px]">
                <div className="font-mono-num text-lg font-bold text-white">
                  {ranks?.globalRank ? `#${ranks.globalRank}` : '—'}
                </div>
                <div className="text-[10px] uppercase text-[#A5A9B0]">
                  Global Rank {ranks ? `/ ${ranks.totalPlayers}` : ''}
                </div>
              </div>
              <div className="bg-[#16181D] border border-[#2C313B] rounded-md px-3.5 py-2 text-center min-w-[100px]">
                <div className="font-mono-num text-lg font-bold text-[#38BDF8]">
                  {ranks?.onlineRank ? `#${ranks.onlineRank}` : '—'}
                </div>
                <div className="text-[10px] uppercase text-[#A5A9B0]">Online Rank</div>
              </div>
              <div className="bg-[#16181D] border border-[#2C313B] rounded-md px-3.5 py-2 text-center min-w-[100px]">
                <div className="font-mono-num text-lg font-bold text-[#FF6B2C]">
                  {ranks?.countryRank ? `#${ranks.countryRank}` : '—'}
                </div>
                <div className="text-[10px] uppercase text-[#A5A9B0]">
                  {profile.countryCode || 'US'} Rank
                </div>
              </div>
            </div>
          </div>

          {/* League Progress Bar */}
          <div className="space-y-1.5">
            <div className="flex justify-between text-xs text-[#A5A9B0]">
              <span>{progress.current.name} ({progress.current.minRp} RP)</span>
              <span>
                {progress.next
                  ? `${progress.next.name} (${progress.next.minRp} RP)`
                  : 'Grandmaster Apex'}
              </span>
            </div>
            <div className="h-3 w-full rounded-full bg-[#14161A] border border-[#2C313B] overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${progress.progressPct}%`,
                  backgroundColor: progress.current.accentHex,
                }}
              />
            </div>
          </div>

          {/* Protection & Online Stats Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#2C313B]">
            <div className="bg-[#17191E] rounded-md p-3 flex items-center gap-2.5">
              <Shield className="w-5 h-5 text-[#35B779] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-white">
                  {progress.current.beginnerProtection || (profile.onlineRaces || 0) < 5
                    ? 'Beginner Protection Active'
                    : (profile.demotionShield || 0) > 0
                      ? `Demotion Shield (${profile.demotionShield} races)`
                      : 'Standard Competitive Rules'}
                </div>
                <div className="text-[11px] text-[#9BA1AB]">
                  {progress.current.id === 'bronze'
                    ? '0 RP loss in Bronze · Safe learning zone'
                    : `Demotion buffer: ${progress.current.demotionBufferRp} RP below tier floor`}
                </div>
              </div>
            </div>
            <div className="bg-[#17191E] rounded-md p-3 flex items-center gap-2.5">
              <Globe className="w-5 h-5 text-[#38BDF8] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-white">
                  {profile.onlineRaces || 0} Online Races · {profile.onlineWins || 0} Wins
                </div>
                <div className="text-[11px] text-[#9BA1AB]">
                  Career Wins: <strong className="text-white">{profile.wins || 0}</strong> · Best WPM:{' '}
                  <strong className="text-white">{profile.bestWpm || 0}</strong>
                </div>
              </div>
            </div>
            <div className="bg-[#17191E] rounded-md p-3 flex items-center gap-2.5">
              <TrendingUp className="w-5 h-5 text-[#FF6B2C] shrink-0" />
              <div>
                <div className="text-xs font-semibold text-white">Verified RP Only</div>
                <div className="text-[11px] text-[#9BA1AB]">
                  Server-validated multiplayer finishes award official RP
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* 7-Tier League Ladder */}
        <div className="space-y-3">
          <h2 className="font-display font-bold text-xl uppercase text-white">
            7 Competitive Leagues
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {LEAGUE_TIERS.map((tier) => {
              const isCurrent = tier.id === progress.current.id;
              return (
                <div
                  key={tier.id}
                  className={`rounded-lg p-3.5 border transition-colors ${
                    isCurrent ? 'bg-[#262A32]' : 'bg-[#1D2026]'
                  }`}
                  style={{
                    borderColor: isCurrent ? tier.accentHex : '#2E333D',
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className="font-display font-bold text-lg uppercase"
                      style={{ color: tier.accentHex }}
                    >
                      {tier.order}. {tier.name}
                    </span>
                    {isCurrent && (
                      <span className="text-[10px] font-bold uppercase px-1.5 py-0.5 rounded bg-white/10 text-white">
                        You
                      </span>
                    )}
                  </div>
                  <div className="font-mono-num text-xs text-white mt-1">
                    {tier.minRp.toLocaleString()} RP+
                  </div>
                  <div className="text-[11px] text-[#9BA1AB] mt-1.5">
                    {tier.beginnerProtection
                      ? tier.maxLossPerRace === 0
                        ? 'Zero RP loss · Beginner protected'
                        : `Protected · Max -${tier.maxLossPerRace} RP/race`
                      : `Max loss -${tier.maxLossPerRace} RP · ${tier.demotionBufferRp} RP buffer`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Ranking History */}
        <div className="bg-[#202329] border border-[#2F343D] rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-[#2C313B] flex items-center justify-between">
            <h2 className="font-display font-bold text-lg uppercase text-white">
              Online Ranking History
            </h2>
            <span className="text-xs text-[#9BA1AB]">
              {(profile.leagueHistory || []).length} recorded competitive events
            </span>
          </div>
          {!profile.leagueHistory || profile.leagueHistory.length === 0 ? (
            <div className="p-6 text-center text-xs text-[#A5A9B0]">
              Complete an online multiplayer race to earn Ranking Points (RP) and record your league
              progression history.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#181B20] text-[10px] uppercase tracking-wider text-[#9BA1AB]">
                  <tr>
                    <th className="py-2.5 px-4">Date</th>
                    <th className="py-2.5 px-4">Event</th>
                    <th className="py-2.5 px-4">League</th>
                    <th className="py-2.5 px-4 text-right">RP Change</th>
                    <th className="py-2.5 px-4 text-right">New RP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2A2F38]">
                  {profile.leagueHistory.slice(0, 20).map((h, idx) => (
                    <tr key={`${h.dateIso}_${idx}`} className="text-[#E1E4EA]">
                      <td className="py-2.5 px-4 font-mono-num text-[#9BA1AB]">
                        {h.dateIso.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-4 uppercase font-semibold">
                        {h.event === 'promotion' ? (
                          <span className="text-[#35B779]">Promoted</span>
                        ) : h.event === 'demotion' ? (
                          <span className="text-[#E5484D]">Demoted</span>
                        ) : (
                          'Online Race'
                        )}
                      </td>
                      <td className="py-2.5 px-4 uppercase">{h.toLeague}</td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono-num font-bold ${
                          h.rpDelta >= 0 ? 'text-[#35B779]' : 'text-[#E5484D]'
                        }`}
                      >
                        {h.rpDelta >= 0 ? `+${h.rpDelta}` : h.rpDelta} RP
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono-num font-bold text-white">
                        {h.rpAfter.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
