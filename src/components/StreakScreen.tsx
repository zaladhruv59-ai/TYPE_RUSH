import React, { useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  CheckCircle2,
  Clock,
  Flame,
  Gift,
  Globe,
  Play,
} from 'lucide-react';
import type { UserProfile } from '../types/game';
import {
  QUALIFYING_STREAK_MIN_SEC,
  STREAK_MILESTONES,
  formatDateInTimezone,
} from '../engine/progressionEngine';

interface StreakScreenProps {
  profile: UserProfile;
  onUpdateTimezone: (timezone: string) => void;
  onStartStreakChallenge: () => void;
  onBack: () => void;
}

const COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Europe/Paris',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Seoul',
  'Australia/Sydney',
];

export const StreakScreen: React.FC<StreakScreenProps> = ({
  profile,
  onUpdateTimezone,
  onStartStreakChallenge,
  onBack,
}) => {
  const streak = profile.streak || {
    currentStreak: 0,
    longestStreak: 0,
    totalActiveDays: 0,
    lastQualifyingDate: null,
    claimedMilestones: [],
  };

  const currentTz = profile.timezone || 'UTC';
  const [selectedTz, setSelectedTz] = useState(currentTz);
  const todayLocal = formatDateInTimezone(Date.now(), currentTz);
  const completedToday = streak.lastQualifyingDate === todayLocal;

  const tzOptions = COMMON_TIMEZONES.includes(currentTz)
    ? COMMON_TIMEZONES
    : [currentTz, ...COMMON_TIMEZONES];

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6 pb-10">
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
              <h1 className="font-display font-bold text-3xl text-white leading-none flex items-center gap-2">
                <Flame className="w-6 h-6 text-[#FF6B2C]" />
                <span>DAILY TYPING STREAK</span>
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Complete one {QUALIFYING_STREAK_MIN_SEC}s+ typing race or practice session each day to unlock automatic rewards
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onStartStreakChallenge}
            className="h-10 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Start 60s Streak Challenge</span>
          </button>
        </div>

        {/* Hero Streak Stats */}
        <div className="bg-[#202329] border border-[#FF6B2C]/40 rounded-lg p-5 md:p-6 space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div className="bg-[#16181D] border border-[#FF6B2C]/45 rounded-lg p-4 flex items-center gap-3">
              <div className="w-12 h-12 rounded-xl bg-[#FF6B2C]/20 flex items-center justify-center">
                <Flame className="w-7 h-7 text-[#FF6B2C]" />
              </div>
              <div>
                <div className="font-mono-num text-3xl font-bold text-white leading-none">
                  {streak.currentStreak}
                </div>
                <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0] mt-1">
                  Current Streak
                </div>
              </div>
            </div>

            <div className="bg-[#16181D] border border-[#2C313B] rounded-lg p-4">
              <div className="font-mono-num text-2xl font-bold text-[#F5C542]">
                {streak.longestStreak} Days
              </div>
              <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0] mt-1">
                Longest Streak
              </div>
            </div>

            <div className="bg-[#16181D] border border-[#2C313B] rounded-lg p-4">
              <div className="font-mono-num text-2xl font-bold text-white">
                {streak.totalActiveDays} Days
              </div>
              <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0] mt-1">
                Total Active Days
              </div>
            </div>

            <div className="bg-[#16181D] border border-[#2C313B] rounded-lg p-4">
              <div className="flex items-center gap-1.5 text-sm font-bold">
                {completedToday ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-[#35B779]" />
                    <span className="text-[#35B779]">Completed Today</span>
                  </>
                ) : (
                  <>
                    <Clock className="w-4 h-4 text-[#F5C542]" />
                    <span className="text-[#F5C542]">60s Session Needed</span>
                  </>
                )}
              </div>
              <div className="text-[11px] text-[#9BA1AB] mt-1.5 flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                <span>Last: {streak.lastQualifyingDate || 'Not started yet'}</span>
              </div>
            </div>
          </div>

          {/* Timezone & Fair Rule Row */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-[#2C313B] text-xs">
            <div className="text-[#A5A9B0]">
              Evaluated using server timestamps in your selected timezone ({todayLocal}). Multiple
              sessions on the same day count once; missing a full calendar day resets current streak.
            </div>
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#38BDF8]" />
              <select
                value={selectedTz}
                onChange={(e) => {
                  setSelectedTz(e.target.value);
                  onUpdateTimezone(e.target.value);
                }}
                className="h-8 px-2.5 rounded bg-[#16181D] border border-[#343A46] text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
              >
                {tzOptions.map((tz) => (
                  <option key={tz} value={tz}>
                    {tz}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* 6 Automatic Streak Milestones */}
        <div className="space-y-3">
          <h2 className="font-display font-bold text-xl uppercase text-white flex items-center gap-2">
            <Gift className="w-5 h-5 text-[#F5C542]" />
            <span>Automatic Streak Milestone Rewards</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {STREAK_MILESTONES.map((ms) => {
              const claimed = streak.claimedMilestones.includes(ms.days);
              const pct = Math.min(100, Math.round((streak.currentStreak / ms.days) * 100));

              return (
                <div
                  key={ms.days}
                  className="bg-[#202329] border rounded-lg p-4 flex flex-col justify-between gap-3"
                  style={{
                    borderColor: claimed ? '#35B779' : `${ms.accentHex}45`,
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="font-display font-bold text-2xl leading-none"
                        style={{ color: ms.accentHex }}
                      >
                        {ms.days} DAYS
                      </span>
                      {claimed ? (
                        <span className="px-2 py-0.5 rounded bg-[#35B779]/20 border border-[#35B779]/45 text-[10px] font-bold uppercase text-[#35B779]">
                          Claimed
                        </span>
                      ) : (
                        <span className="font-mono-num text-[11px] text-[#9BA1AB]">
                          {Math.min(streak.currentStreak, ms.days)} / {ms.days}
                        </span>
                      )}
                    </div>
                    <h3 className="font-display font-bold text-lg text-white leading-tight">
                      {ms.title}
                    </h3>
                    <p className="text-xs text-[#C4C8D0]">{ms.rewardSummary}</p>
                  </div>

                  <div className="space-y-1.5">
                    <div className="h-2 rounded-full bg-[#14161A] overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${claimed ? 100 : pct}%`,
                          backgroundColor: claimed ? '#35B779' : ms.accentHex,
                        }}
                      />
                    </div>
                    <div className="text-[11px] text-[#9BA1AB]">
                      {claimed
                        ? 'Reward granted automatically to your account'
                        : `${Math.max(0, ms.days - streak.currentStreak)} more consecutive days to unlock`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
