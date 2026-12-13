import React, { useMemo } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  Clock,
  Flame,
  Gauge,
  Target,
  TrendingUp,
  Trophy,
} from 'lucide-react';
import type { UserProfile } from '../types/game';
import { computeImprovementDashboard } from '../engine/progressionEngine';

interface StatisticsScreenProps {
  profile: UserProfile;
  onStartRace: () => void;
  onBack: () => void;
}

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const hrs = Math.floor(s / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (hrs > 0) return `${hrs}h ${mins}m`;
  if (mins > 0) return `${mins}m ${rem}s`;
  return `${rem}s`;
}

export const StatisticsScreen: React.FC<StatisticsScreenProps> = ({
  profile,
  onStartRace,
  onBack,
}) => {
  const dash = useMemo(() => computeImprovementDashboard(profile), [profile]);

  const maxWeeklyWpm = Math.max(40, ...dash.weeklyPoints.map((p) => p.wpm));
  const maxMonthlyWpm = Math.max(40, ...dash.monthlyPoints.map((p) => p.wpm));

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 pb-10">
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
              <h1 className="font-display font-bold text-3xl text-white leading-none flex items-center gap-2">
                <BarChart3 className="w-6 h-6 text-[#FF6B2C]" />
                <span>PERSONAL IMPROVEMENT DASHBOARD</span>
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Live speed progression, accuracy trends, weekly & monthly graphs, and career telemetry
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartRace}
            className="h-10 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white cursor-pointer"
          >
            Race Now
          </button>
        </div>

        {/* Core KPI Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Current WPM</span>
              <Gauge className="w-3.5 h-3.5 text-[#FF6B2C]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">{dash.currentWpm}</div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5">
              {dash.vsPersonalBestGapWpm === 0
                ? 'At Personal Best'
                : `${dash.vsPersonalBestGapWpm} WPM from PB`}
            </div>
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Highest WPM</span>
              <TrendingUp className="w-3.5 h-3.5 text-[#F5C542]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#F5C542] mt-1">
              {dash.highestWpm}
            </div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5">
              Avg: {dash.averageWpm} WPM
            </div>
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Accuracy</span>
              <Target className="w-3.5 h-3.5 text-[#35B779]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#35B779] mt-1">
              {dash.averageAccuracy}%
            </div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5">
              Best: {dash.bestAccuracy}%
            </div>
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Races / Wins</span>
              <Trophy className="w-3.5 h-3.5 text-[#38BDF8]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {dash.totalRaces} / {dash.raceVictories}
            </div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5">
              Win Rate: {dash.winRatePct}%
            </div>
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Typing Time</span>
              <Clock className="w-3.5 h-3.5 text-[#C084FC]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {formatDuration(dash.totalTypingTimeSec)}
            </div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5">
              Active track time
            </div>
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-3.5">
            <div className="flex items-center justify-between text-[11px] text-[#9BA1AB]">
              <span>Streak / Badges</span>
              <Flame className="w-3.5 h-3.5 text-[#FF6B2C]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {dash.currentStreak}d
            </div>
            <div className="text-[10px] text-[#9BA1AB] mt-0.5 inline-flex items-center gap-1">
              <Award className="w-3 h-3 text-[#F5C542]" />
              {dash.badgesUnlocked}/{dash.totalBadges} · Best {dash.longestStreak}d
            </div>
          </div>
        </div>

        {/* Improvement Delta Strip */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#9BA1AB]">WPM Improvement Trend</div>
              <div className="text-xs text-[#C4C8D0] mt-0.5">
                Recent half of your career races vs. earlier baseline
              </div>
            </div>
            <div
              className={`font-mono-num text-2xl font-bold ${
                dash.wpmImprovementPct >= 0 ? 'text-[#35B779]' : 'text-[#FF6B2C]'
              }`}
            >
              {dash.wpmImprovementPct >= 0 ? `+${dash.wpmImprovementPct}%` : `${dash.wpmImprovementPct}%`}
            </div>
          </div>
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-4 flex items-center justify-between">
            <div>
              <div className="text-xs text-[#9BA1AB]">Accuracy Improvement Delta</div>
              <div className="text-xs text-[#C4C8D0] mt-0.5">
                Precision shift across recent completed sessions
              </div>
            </div>
            <div
              className={`font-mono-num text-2xl font-bold ${
                dash.accuracyImprovementPct >= 0 ? 'text-[#35B779]' : 'text-[#FF6B2C]'
              }`}
            >
              {dash.accuracyImprovementPct >= 0
                ? `+${dash.accuracyImprovementPct}%`
                : `${dash.accuracyImprovementPct}%`}
            </div>
          </div>
        </div>

        {/* Weekly & Monthly Graphs */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Weekly 7-Day Chart */}
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg uppercase text-white">
                Weekly Typing Speed (Last 7 Days)
              </h2>
              <span className="text-[11px] text-[#9BA1AB]">Avg WPM / Day</span>
            </div>
            <div className="h-44 flex items-end justify-between gap-2 pt-4">
              {dash.weeklyPoints.map((pt, idx) => {
                const heightPct = pt.wpm > 0 ? Math.max(12, Math.round((pt.wpm / maxWeeklyWpm) * 100)) : 4;
                return (
                  <div key={`${pt.label}_${idx}`} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-mono-num text-[11px] font-bold text-white">
                      {pt.wpm > 0 ? pt.wpm : '—'}
                    </span>
                    <div className="w-full max-w-[38px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t transition-all duration-500"
                        style={{
                          height: `${heightPct}%`,
                          background:
                            pt.wpm > 0
                              ? 'linear-gradient(180deg, #FF6B2C 0%, #B43E10 100%)'
                              : '#2A2E37',
                        }}
                        title={`${pt.label}: ${pt.wpm} WPM · ${pt.accuracy}% Acc · ${pt.races} races`}
                      />
                    </div>
                    <span className="text-[10px] text-[#9BA1AB] uppercase">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Monthly 30-Day Improvement Chart */}
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-lg uppercase text-white">
                Monthly Progress (Last 30 Days)
              </h2>
              <span className="text-[11px] text-[#9BA1AB]">5-Day Windows</span>
            </div>
            <div className="h-44 flex items-end justify-between gap-2 pt-4">
              {dash.monthlyPoints.map((pt, idx) => {
                const heightPct = pt.wpm > 0 ? Math.max(12, Math.round((pt.wpm / maxMonthlyWpm) * 100)) : 4;
                return (
                  <div key={`${pt.label}_${idx}`} className="flex-1 flex flex-col items-center gap-1.5 h-full justify-end">
                    <span className="font-mono-num text-[11px] font-bold text-[#38BDF8]">
                      {pt.wpm > 0 ? pt.wpm : '—'}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        className="w-full rounded-t transition-all duration-500"
                        style={{
                          height: `${heightPct}%`,
                          background:
                            pt.wpm > 0
                              ? 'linear-gradient(180deg, #38BDF8 0%, #1D4ED8 100%)'
                              : '#2A2E37',
                        }}
                        title={`${pt.label}: ${pt.wpm} WPM · ${pt.accuracy}% Acc · ${pt.races} races`}
                      />
                    </div>
                    <span className="text-[10px] text-[#9BA1AB] whitespace-nowrap">{pt.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
