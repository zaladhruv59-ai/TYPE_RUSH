import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Calendar,
  Check,
  Clock,
  Flame,
  Lock,
  Play,
  Sparkles,
  Wrench,
} from 'lucide-react';
import type { CarDecalId, UserProfile } from '../types/game';
import { CAR_DECALS, DECAL_MAP, EXCLUSIVE_DECAL_IDS } from '../data/decals';
import {
  computeDailyStreak,
  getCountdownToNextDailyReset,
  type DailyChallengeDef,
} from '../engine/dailyChallenge';
import { DecalPreviewBadge } from './DecalPreviewBadge';

interface DailyChallengeScreenProps {
  profile: UserProfile;
  daily: DailyChallengeDef;
  onStartDaily: () => void;
  onEquipDecalInGarage: (decalId: CarDecalId) => void;
  onBack: () => void;
}

export const DailyChallengeScreen: React.FC<DailyChallengeScreenProps> = ({
  profile,
  daily,
  onStartDaily,
  onEquipDecalInGarage,
  onBack,
}) => {
  const [countdown, setCountdown] = useState<string>(() => getCountdownToNextDailyReset());

  useEffect(() => {
    const id = window.setInterval(() => {
      setCountdown(getCountdownToNextDailyReset());
    }, 1000);
    return () => window.clearInterval(id);
  }, []);

  const completedToday = profile.completedDailyDates.includes(daily.dateKey);
  const streak = computeDailyStreak(profile.completedDailyDates, daily.dateKey);
  const rewardDecal = DECAL_MAP[daily.rewardDecalId];
  const rewardOwned = profile.unlockedDecals.includes(daily.rewardDecalId);
  const exclusiveDecals = CAR_DECALS.filter((d) => d.isExclusiveDaily);
  const unlockedExclusiveCount = EXCLUSIVE_DECAL_IDS.filter((id) =>
    profile.unlockedDecals.includes(id)
  ).length;

  const activeColor = profile.carColors[profile.selectedCarId] || '#FF6B2C';

  return (
    <div className="fixed inset-0 z-20 bg-[#17191D]/96 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 pb-8">
        {/* Header Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#2E333B] pb-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343C] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-extrabold text-3xl text-white leading-none">
                DAILY FEATURED CHALLENGE
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Complete today&apos;s featured circuit sprint to unlock exclusive 3D car decals.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 text-sm">
            <div className="flex items-center gap-2 text-[#A5A9B0]">
              <Calendar className="w-4 h-4 text-[#FF6B2C]" />
              <span className="font-mono-num text-white font-semibold">{daily.dateKey}</span>
            </div>
            <div className="flex items-center gap-2 text-[#A5A9B0]">
              <Clock className="w-4 h-4 text-[#FF6B2C]" />
              <span>Resets in</span>
              <span className="font-mono-num text-white font-semibold">{countdown}</span>
            </div>
            <div className="flex items-center gap-2 text-[#A5A9B0]">
              <Flame className="w-4 h-4 text-[#FF6B2C]" />
              <span className="font-mono-num text-white font-semibold">{streak}</span>
              <span>Day Streak</span>
            </div>
          </div>
        </div>

        {/* Today's Featured Race + Exclusive Decal Reward Card */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left: Featured Event Brief & Criteria */}
          <div className="lg:col-span-8 bg-[#24272C] border border-[#343942] rounded-md p-5 md:p-6 flex flex-col justify-between gap-5">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-semibold uppercase tracking-wider text-[#FF6B2C]">
                  Today&apos;s Featured Circuit · {daily.difficulty.toUpperCase()} AI Grid
                </div>
                {completedToday ? (
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#35B779]">
                    <Check className="w-4 h-4" />
                    <span>Cleared Today</span>
                  </div>
                ) : (
                  <div className="text-xs font-medium text-[#A5A9B0]">Reward Available</div>
                )}
              </div>

              <div>
                <h2 className="font-display font-extrabold text-3xl md:text-4xl text-white leading-tight">
                  {daily.title}
                </h2>
                <p className="text-sm text-[#A5A9B0] mt-1">{daily.subtitle}</p>
              </div>

              {/* Target Criteria Strip */}
              <div className="grid grid-cols-3 gap-3 bg-[#17191D] border border-[#2E333B] rounded-md p-4">
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">
                    Target Speed
                  </div>
                  <div className="font-mono-num text-xl font-bold text-[#FF6B2C] mt-0.5">
                    {daily.targetWpm}+ WPM
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">
                    Target Accuracy
                  </div>
                  <div className="font-mono-num text-xl font-bold text-[#35B779] mt-0.5">
                    {daily.targetAccuracy}%+
                  </div>
                </div>
                <div>
                  <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0]">
                    Required Finish
                  </div>
                  <div className="font-mono-num text-xl font-bold text-white mt-0.5">
                    Top {daily.maxFinishPosition}
                  </div>
                </div>
              </div>

              {/* Challenge Paragraph Preview */}
              <div className="bg-[#17191D] border border-[#2E333B] rounded-md p-4">
                <div className="text-[11px] uppercase tracking-wider text-[#A5A9B0] mb-1.5">
                  Featured Race Briefing Text
                </div>
                <p className="text-sm text-[#D6DAE2] leading-relaxed">
                  &ldquo;{daily.challenge.text}&rdquo;
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#323740]">
              <p className="text-xs text-[#A5A9B0]">
                {rewardOwned
                  ? 'You already own today’s featured decal — clearing again unlocks your next unowned exclusive decal.'
                  : 'Meet all three race targets to permanently unlock today’s exclusive 3D car decal.'}
              </p>
              <button
                type="button"
                data-start-daily="true"
                onClick={onStartDaily}
                className="h-12 px-6 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] active:bg-[#e85a1e] text-white font-display font-bold text-xl tracking-wide inline-flex items-center gap-2.5 transition-colors cursor-pointer shrink-0"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>{completedToday ? 'Replay Daily Challenge' : 'Start Daily Challenge'}</span>
              </button>
            </div>
          </div>

          {/* Right: Today's Exclusive Decal Showcase */}
          <div className="lg:col-span-4 bg-[#24272C] border border-[#343942] rounded-md p-5 md:p-6 flex flex-col justify-between gap-4">
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-[#A5A9B0]">
                  Featured Decal Reward
                </span>
                <Sparkles className="w-4 h-4 text-[#FF6B2C]" />
              </div>

              <DecalPreviewBadge
                decalId={rewardDecal.id}
                baseColor={activeColor}
                size="lg"
                locked={!rewardOwned}
              />

              <div>
                <h3 className="font-display font-bold text-2xl text-white leading-tight">
                  {rewardDecal.name}
                </h3>
                <p className="text-sm text-[#A5A9B0] mt-1">{rewardDecal.tagline}</p>
              </div>
            </div>

            <div className="pt-3 border-t border-[#323740] space-y-2.5">
              {rewardOwned ? (
                <>
                  <div className="text-xs font-semibold text-[#35B779] flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>Unlocked in your 3D Garage</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEquipDecalInGarage(rewardDecal.id)}
                    className="w-full h-10 px-4 rounded-md bg-[#17191D] hover:bg-[#2F343C] border border-[#3A404A] text-sm font-medium text-white inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Wrench className="w-4 h-4 text-[#FF6B2C]" />
                    <span>Equip in Garage</span>
                  </button>
                </>
              ) : (
                <div className="text-xs text-[#A5A9B0] flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#FF6B2C] shrink-0" />
                  <span>Fits all 4 chassis including Zenith GT-Zero</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Complete Exclusive Daily Decal Collection */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display font-bold text-2xl text-white">
              EXCLUSIVE DAILY DECAL COLLECTION
            </h2>
            <div className="font-mono-num text-sm text-[#A5A9B0]">
              <span className="text-white font-bold">{unlockedExclusiveCount}</span> /{' '}
              {exclusiveDecals.length} Unlocked
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            {exclusiveDecals.map((decal) => {
              const unlocked = profile.unlockedDecals.includes(decal.id);
              const isToday = decal.id === daily.rewardDecalId;
              return (
                <div
                  key={decal.id}
                  className={`bg-[#24272C] border rounded-md p-4 flex flex-col justify-between gap-3 ${
                    isToday ? 'border-[#FF6B2C]' : 'border-[#323740]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between text-[11px]">
                      <span
                        className={
                          isToday
                            ? 'text-[#FF6B2C] font-semibold uppercase tracking-wider'
                            : 'text-[#A5A9B0] uppercase tracking-wider'
                        }
                      >
                        {isToday ? "Today's Feature" : 'Daily Exclusive'}
                      </span>
                      {unlocked ? (
                        <Check className="w-3.5 h-3.5 text-[#35B779]" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 text-[#A5A9B0]" />
                      )}
                    </div>

                    <DecalPreviewBadge
                      decalId={decal.id}
                      baseColor={activeColor}
                      size="md"
                      locked={!unlocked}
                    />

                    <div>
                      <div className="font-display font-bold text-lg text-white leading-tight">
                        {decal.name}
                      </div>
                      <p className="text-xs text-[#A5A9B0] mt-1 line-clamp-2">{decal.tagline}</p>
                    </div>
                  </div>

                  {unlocked ? (
                    <button
                      type="button"
                      onClick={() => onEquipDecalInGarage(decal.id)}
                      className="w-full h-8 px-3 rounded bg-[#17191D] hover:bg-[#2E333B] border border-[#3A404A] text-xs font-semibold text-white cursor-pointer"
                    >
                      Equip in Garage
                    </button>
                  ) : (
                    <div className="text-[11px] text-[#7A808A] pt-1 border-t border-[#2E333B]">
                      Locked · Win Daily Challenge
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
