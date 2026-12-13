import React, { useEffect, useState } from 'react';
import { ArrowLeft, Flag, Flame, Globe, Shield, Trophy, UserPlus, Users } from 'lucide-react';
import type { LeaderboardEntry, UserProfile } from '../types/game';
import { fetchLeaderboard } from '../services/api';
import { submitFirebaseReport } from '../services/firestoreService';
import { CAR_MAP } from '../data/cars';
import {
  LEAGUE_MAP,
  SUPPORTED_COUNTRIES,
  type LeaderboardBoardId,
} from '../engine/progressionEngine';

const BOARDS: Array<{ id: LeaderboardBoardId; label: string; metricLabel: string }> = [
  { id: 'global', label: 'Global', metricLabel: 'Global RP' },
  { id: 'weekly', label: 'Weekly', metricLabel: 'Weekly RP' },
  { id: 'monthly', label: 'Monthly', metricLabel: 'Monthly RP' },
  { id: 'friends', label: 'Friends', metricLabel: 'RP' },
  { id: 'country', label: 'Country', metricLabel: 'RP' },
  { id: 'online', label: 'Online Races', metricLabel: 'Online RP' },
  { id: 'bestWpm', label: 'Best WPM', metricLabel: 'Peak WPM' },
  { id: 'accuracy', label: 'Accuracy', metricLabel: 'Best Acc' },
  { id: 'wins', label: 'Total Wins', metricLabel: 'Career Wins' },
];

interface LeaderboardScreenProps {
  profile: UserProfile;
  onAddFriend: (username: string) => void;
  onOpenAuth: () => void;
  onBack: () => void;
}

export const LeaderboardScreen: React.FC<LeaderboardScreenProps> = ({
  profile,
  onAddFriend,
  onOpenAuth,
  onBack,
}) => {
  const [board, setBoard] = useState<LeaderboardBoardId>('global');
  const [viewMode, setViewMode] = useState<'boards' | 'personal'>('boards');
  const [countryCode, setCountryCode] = useState<string>(profile.countryCode || 'US');
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [friendInput, setFriendInput] = useState('');
  const [reportTarget, setReportTarget] = useState<string | null>(null);
  const [reportReason, setReportReason] = useState('');
  const [reportNotice, setReportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (viewMode !== 'boards') return;
    let cancelled = false;
    setLoading(true);
    fetchLeaderboard(board, board === 'country' ? countryCode : undefined, profile).then((list) => {
      if (!cancelled) {
        setEntries(list);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [board, countryCode, viewMode, profile]);

  const friendSet = new Set(
    [...(profile.friends || []), profile.username].map((n) => n.toLowerCase())
  );

  const activeBoard = BOARDS.find((b) => b.id === board) || BOARDS[0];

  const primaryMetricValue = (entry: LeaderboardEntry): string => {
    switch (board) {
      case 'weekly':
        return `${entry.weeklyRp} RP · ${entry.weeklyWpm} WPM`;
      case 'monthly':
        return `${entry.monthlyRp} RP · ${entry.monthlyWpm} WPM`;
      case 'online':
        return `${entry.rankingPoints} RP (${entry.onlineWins}W)`;
      case 'bestWpm':
        return `${entry.highestWpm} WPM`;
      case 'accuracy':
        return `${entry.highestAccuracy}%`;
      case 'wins':
        return `${entry.wins} Wins`;
      default:
        return `${entry.rankingPoints} RP`;
    }
  };

  const handleAddFriendSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = friendInput.trim();
    if (cleaned.length < 2) return;
    onAddFriend(cleaned);
    setFriendInput('');
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget || !reportReason.trim()) return;
    try {
      await submitFirebaseReport(reportTarget, reportReason.trim());
      setReportNotice(`Report submitted for ${reportTarget}. Race Control will review.`);
    } catch {
      setReportNotice('Sign in with Google to submit moderation reports.');
    }
    setReportTarget(null);
    setReportReason('');
    window.setTimeout(() => setReportNotice(null), 3500);
  };

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-5 pb-10">
        {/* Top Bar */}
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
                GLOBAL LEADERBOARDS
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                9 server-validated competitive boards · Real registered drivers only · Unique 1..N rankings
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 bg-[#24272C] border border-[#323740] rounded-md p-1">
            <button
              type="button"
              onClick={() => setViewMode('boards')}
              className={`h-8 px-3.5 rounded text-xs font-semibold cursor-pointer ${
                viewMode === 'boards' ? 'bg-[#FF6B2C] text-white' : 'text-[#A5A9B0] hover:text-white'
              }`}
            >
              9 Competitive Boards
            </button>
            <button
              type="button"
              onClick={() => setViewMode('personal')}
              className={`h-8 px-3.5 rounded text-xs font-semibold cursor-pointer ${
                viewMode === 'personal' ? 'bg-[#FF6B2C] text-white' : 'text-[#A5A9B0] hover:text-white'
              }`}
            >
              My Race Log
            </button>
          </div>
        </div>

        {reportNotice && (
          <div className="bg-[#24272C] border border-[#FF6B2C]/50 rounded-md px-4 py-2.5 text-xs text-white">
            {reportNotice}
          </div>
        )}

        {viewMode === 'boards' ? (
          <>
            {/* 9 Board Selector Strip */}
            <div className="flex flex-wrap gap-1.5 bg-[#202329] border border-[#2F343D] rounded-md p-1.5">
              {BOARDS.map((b) => (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => setBoard(b.id)}
                  className={`h-9 px-3 rounded text-xs font-semibold cursor-pointer whitespace-nowrap inline-flex items-center gap-1.5 ${
                    board === b.id
                      ? 'bg-[#FF6B2C] text-white'
                      : 'text-[#A5A9B0] hover:text-white hover:bg-[#17191D]'
                  }`}
                >
                  {b.id === 'friends' && <Users className="w-3.5 h-3.5" />}
                  {b.id === 'country' && <Globe className="w-3.5 h-3.5" />}
                  <span>{b.label}</span>
                </button>
              ))}
            </div>

            {/* Country Filter Bar */}
            {board === 'country' && (
              <div className="bg-[#202329] border border-[#2F343D] rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[#A5A9B0]">
                  Viewing verified national standings by driver country:
                </span>
                <select
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="h-9 px-3 rounded bg-[#16181D] border border-[#343A46] text-xs text-white"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {/* Friends Filter Bar */}
            {board === 'friends' && (
              <form
                onSubmit={handleAddFriendSubmit}
                className="bg-[#202329] border border-[#2F343D] rounded-md p-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="text-xs text-[#A5A9B0]">
                  Tracking <strong className="text-white">{profile.friends?.length || 0}</strong>{' '}
                  friends. Add a registered driver username to compare head-to-head:
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={friendInput}
                    onChange={(e) => setFriendInput(e.target.value)}
                    placeholder="Driver username"
                    maxLength={22}
                    className="h-9 px-3 rounded bg-[#16181D] border border-[#3A404A] text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
                  />
                  <button
                    type="submit"
                    className="h-9 px-3.5 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" />
                    <span>Add Friend</span>
                  </button>
                </div>
              </form>
            )}

            {/* Standings Table */}
            <div className="bg-[#202329] border border-[#2F343D] rounded-md overflow-hidden">
              {loading ? (
                <div className="p-8 text-center text-sm text-[#A5A9B0]">
                  Loading verified standings...
                </div>
              ) : entries.length === 0 ? (
                <div className="p-10 text-center space-y-3">
                  <Shield className="w-8 h-8 text-[#FF6B2C] mx-auto" />
                  <div className="font-display font-bold text-xl text-white uppercase">
                    No Verified Drivers Ranked Yet
                  </div>
                  <p className="text-xs text-[#A5A9B0] max-w-md mx-auto">
                    {board === 'friends'
                      ? 'Add registered friend usernames above to build your Friends leaderboard.'
                      : board === 'online'
                        ? 'Complete a verified Online Multiplayer race to claim the #1 Online spot.'
                        : 'TYPE RUSH uses zero fake or seeded leaderboard bots. Create a driver account and complete a race to claim Rank #1!'}
                  </p>
                  {profile.isGuest && (
                    <button
                      type="button"
                      onClick={onOpenAuth}
                      className="h-9 px-4 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white cursor-pointer"
                    >
                      Sign Up & Claim Rank #1
                    </button>
                  )}
                </div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="bg-[#181B20] text-[11px] uppercase tracking-wider text-[#A5A9B0] border-b border-[#2F343D]">
                      <tr>
                        <th className="py-3 px-4">Rank</th>
                        <th className="py-3 px-4">Driver</th>
                        <th className="py-3 px-4">League</th>
                        <th className="py-3 px-4">Country</th>
                        <th className="py-3 px-4 text-right">{activeBoard.metricLabel}</th>
                        <th className="py-3 px-4 text-right">Best WPM</th>
                        <th className="py-3 px-4 text-right">Accuracy</th>
                        <th className="py-3 px-4 text-right">Wins</th>
                        <th className="py-3 px-4 text-right">Streak</th>
                        <th className="py-3 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#2B3039]">
                      {entries.map((entry, idx) => {
                        const rankNum = entry.rank || idx + 1;
                        const isMe = entry.id === profile.id;
                        const isFriend = friendSet.has(entry.username.toLowerCase());
                        const league = LEAGUE_MAP[entry.league || 'bronze'];

                        return (
                          <tr
                            key={entry.id}
                            className={isMe ? 'bg-[#FF6B2C]/15 font-semibold text-white' : 'text-[#E1E4EA]'}
                          >
                            <td className="py-3 px-4 font-mono-num font-bold">
                              {rankNum === 1 ? (
                                <span className="inline-flex items-center gap-1 text-[#F5C542]">
                                  <Trophy className="w-3.5 h-3.5" /> #1
                                </span>
                              ) : (
                                `#${rankNum}`
                              )}
                            </td>
                            <td className="py-3 px-4">
                              <div>{entry.username}</div>
                              <div className="text-[10px] text-[#8E95A0]">
                                {CAR_MAP[entry.carId]?.name || entry.carId}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className="px-2 py-0.5 rounded text-[10px] font-bold uppercase border"
                                style={{
                                  color: league.accentHex,
                                  borderColor: `${league.accentHex}55`,
                                  backgroundColor: `${league.accentHex}15`,
                                }}
                              >
                                {league.name}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono-num text-xs text-[#A5A9B0]">
                              {entry.countryCode || 'US'}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num font-bold text-[#FF6B2C]">
                              {primaryMetricValue(entry)}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num">
                              {entry.highestWpm}
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num text-[#35B779]">
                              {entry.highestAccuracy}%
                            </td>
                            <td className="py-3 px-4 text-right font-mono-num">{entry.wins}</td>
                            <td className="py-3 px-4 text-right font-mono-num text-xs">
                              <span className="inline-flex items-center gap-1 text-[#FF6B2C]">
                                <Flame className="w-3 h-3" />
                                {entry.currentStreak || 0}d
                              </span>
                            </td>
                            <td className="py-3 px-4 text-right">
                              {!isMe && (
                                <div className="inline-flex items-center gap-2">
                                  {!isFriend && (
                                    <button
                                      type="button"
                                      onClick={() => onAddFriend(entry.username)}
                                      title={`Add ${entry.username} to Friends`}
                                      className="text-xs text-[#A5A9B0] hover:text-white cursor-pointer"
                                    >
                                      <UserPlus className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                  {profile.authProvider === 'firebase' && (
                                    <button
                                      type="button"
                                      onClick={() => setReportTarget(entry.username)}
                                      title={`Report ${entry.username}`}
                                      className="text-xs text-[#A5A9B0] hover:text-[#E5484D] cursor-pointer"
                                    >
                                      <Flag className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="bg-[#202329] border border-[#2F343D] rounded-md overflow-hidden">
            {profile.raceHistory.length === 0 ? (
              <div className="p-8 text-center text-sm text-[#A5A9B0]">
                Complete your first race to populate your personal telemetry history.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-[#181B20] text-[11px] uppercase tracking-wider text-[#A5A9B0] border-b border-[#2F343D]">
                    <tr>
                      <th className="py-3 px-4">Date</th>
                      <th className="py-3 px-4">Challenge</th>
                      <th className="py-3 px-4 text-right">Pos</th>
                      <th className="py-3 px-4 text-right">Avg WPM</th>
                      <th className="py-3 px-4 text-right">Peak WPM</th>
                      <th className="py-3 px-4 text-right">Accuracy</th>
                      <th className="py-3 px-4 text-right">Time</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#2C3038]">
                    {profile.raceHistory.map((r) => (
                      <tr key={r.id} className="text-[#E1E4EA]">
                        <td className="py-3 px-4 font-mono-num text-xs text-[#A5A9B0]">
                          {r.dateIso.slice(0, 10)}
                        </td>
                        <td className="py-3 px-4">{r.challengeTitle}</td>
                        <td className="py-3 px-4 text-right font-mono-num font-bold text-[#FF6B2C]">
                          P{r.playerPosition}
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num">{r.averageWpm}</td>
                        <td className="py-3 px-4 text-right font-mono-num">{r.highestWpm}</td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#35B779]">
                          {r.finalAccuracy}%
                        </td>
                        <td className="py-3 px-4 text-right font-mono-num text-[#A5A9B0]">
                          {r.totalRaceTimeSec.toFixed(1)}s
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}

        {/* Report Driver Dialog */}
        {reportTarget && (
          <div className="fixed inset-0 z-40 bg-[#17191D]/85 flex items-center justify-center p-4">
            <form
              onSubmit={handleSubmitReport}
              className="w-full max-w-md bg-[#24272C] border border-[#363B44] rounded-md p-5 space-y-4"
            >
              <h2 className="font-display text-2xl font-bold uppercase text-white">
                Report Driver · {reportTarget}
              </h2>
              <textarea
                required
                rows={3}
                maxLength={240}
                value={reportReason}
                onChange={(e) => setReportReason(e.target.value)}
                placeholder="Describe suspicious times or unsportsmanlike conduct..."
                className="w-full p-3 rounded bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="h-9 px-4 rounded bg-[#17191D] text-xs font-semibold text-[#A5A9B0] hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="h-9 px-4 rounded bg-[#FF6B2C] text-xs font-semibold text-white cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
};
