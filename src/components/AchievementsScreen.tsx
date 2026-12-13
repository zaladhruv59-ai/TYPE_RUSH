import React, { useMemo, useState } from 'react';
import { ArrowLeft, Award, CheckCircle2, Coins, Lock, Sparkles, Star } from 'lucide-react';
import type { AchievementDef, RewardRevealEvent, UserProfile } from '../types/game';
import { BADGE_CATALOG } from '../engine/progressionEngine';

interface AchievementsScreenProps {
  profile: UserProfile;
  onReplayReveal: (event: RewardRevealEvent) => void;
  onBack: () => void;
}

const CATEGORIES: Array<{ id: 'all' | AchievementDef['category']; label: string }> = [
  { id: 'all', label: 'All Badges' },
  { id: 'speed', label: 'Speed' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'consistency', label: 'Consistency' },
  { id: 'racing', label: 'Racing' },
  { id: 'streak', label: 'Streak' },
];

const CATEGORY_COLORS: Record<AchievementDef['category'], string> = {
  speed: '#FF6B2C',
  accuracy: '#35B779',
  consistency: '#38BDF8',
  racing: '#F5C542',
  streak: '#A855F7',
};

export const AchievementsScreen: React.FC<AchievementsScreenProps> = ({
  profile,
  onReplayReveal,
  onBack,
}) => {
  const [category, setCategory] = useState<'all' | AchievementDef['category']>('all');

  const unlockedMap = profile.unlockedAchievements || {};
  const unlockedCount = BADGE_CATALOG.filter((b) => Boolean(unlockedMap[b.id])).length;
  const completionPct = Math.round((unlockedCount / Math.max(1, BADGE_CATALOG.length)) * 100);

  const visibleBadges = useMemo(() => {
    return category === 'all'
      ? BADGE_CATALOG
      : BADGE_CATALOG.filter((b) => b.category === category);
  }, [category]);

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
              <h1 className="font-display font-bold text-3xl text-white leading-none flex items-center gap-2">
                <Award className="w-6 h-6 text-[#F5C542]" />
                <span>ACHIEVEMENT BADGES</span>
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Permanent career badges across speed, precision, consistency, racing victories, and streaks
              </p>
            </div>
          </div>

          <div className="bg-[#202329] border border-[#323740] rounded-md px-4 py-2 text-right">
            <div className="font-mono-num text-xl font-bold text-white leading-none">
              {unlockedCount} / {BADGE_CATALOG.length}
            </div>
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0] mt-0.5">
              {completionPct}% Collection Complete
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-4 space-y-2">
          <div className="flex justify-between text-xs text-[#A5A9B0]">
            <span>Permanent Badge Collection Progress</span>
            <span className="font-mono-num font-semibold text-white">{completionPct}%</span>
          </div>
          <div className="h-2.5 rounded-full bg-[#14161A] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF6B2C] to-[#F5C542] transition-all duration-500"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[#202329] border border-[#2F343D] rounded-md p-1.5">
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategory(c.id)}
              className={`h-9 px-3.5 rounded text-xs font-semibold cursor-pointer ${
                category === c.id
                  ? 'bg-[#FF6B2C] text-white'
                  : 'text-[#A5A9B0] hover:text-white hover:bg-[#17191D]'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>

        {/* Badge Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {visibleBadges.map((badge) => {
            const unlockedAt = unlockedMap[badge.id];
            const isUnlocked = Boolean(unlockedAt);
            const accent = CATEGORY_COLORS[badge.category] || '#FF6B2C';
            const pointsBonus = Math.round((badge.coinReward || 100) * 0.6);

            return (
              <div
                key={badge.id}
                className={`rounded-lg border p-4 flex flex-col justify-between gap-3 transition-colors ${
                  isUnlocked ? 'bg-[#21252C]' : 'bg-[#191C21] opacity-80'
                }`}
                style={{
                  borderColor: isUnlocked ? `${accent}66` : '#2B3039',
                }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className="w-11 h-11 rounded-lg flex items-center justify-center border shrink-0"
                      style={{
                        backgroundColor: isUnlocked ? `${accent}20` : '#14161A',
                        borderColor: isUnlocked ? `${accent}55` : '#2B3039',
                      }}
                    >
                      {isUnlocked ? (
                        <Award className="w-6 h-6" style={{ color: accent }} />
                      ) : (
                        <Lock className="w-5 h-5 text-[#68707D]" />
                      )}
                    </div>
                    <div className="flex flex-col items-end gap-1">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider"
                        style={{
                          backgroundColor: `${accent}1A`,
                          color: accent,
                        }}
                      >
                        {badge.category}
                      </span>
                      <span className="text-[10px] font-mono-num text-[#9BA1AB]">
                        {badge.requirementLabel}
                      </span>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-display font-bold text-lg text-white leading-tight">
                      {badge.title}
                    </h3>
                    <p className="text-xs text-[#A5A9B0] mt-1 leading-relaxed">
                      {badge.description}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#2B3039] flex items-center justify-between gap-2 text-xs">
                  {badge.coinReward > 0 ? (
                    <div className="flex items-center gap-2 font-mono-num text-[11px]">
                      <span className="inline-flex items-center gap-1 text-[#F5C542]">
                        <Coins className="w-3.5 h-3.5" />+{badge.coinReward}
                      </span>
                      <span className="inline-flex items-center gap-1 text-[#38BDF8]">
                        <Star className="w-3.5 h-3.5" />+{pointsBonus}
                      </span>
                    </div>
                  ) : (
                    <span className="text-[11px] text-[#A855F7] font-semibold">
                      7-Day Milestone Reward
                    </span>
                  )}

                  {isUnlocked ? (
                    <button
                      type="button"
                      onClick={() =>
                        onReplayReveal({
                          id: `replay_${badge.id}_${Date.now()}`,
                          kind: 'badge',
                          title: badge.title,
                          subtitle: `${badge.category.toUpperCase()} BADGE · UNLOCKED ${unlockedAt.slice(0, 10)}`,
                          description: badge.description,
                          rewardLabel:
                            badge.coinReward > 0
                              ? `+${badge.coinReward} Rush Coins & +${pointsBonus} Rush Points`
                              : '7-Day Streak Iron Flame',
                          accentHex: accent,
                        })
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#35B779] hover:underline cursor-pointer"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Unlocked {unlockedAt.slice(0, 10)}</span>
                      <Sparkles className="w-3 h-3" />
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#7A818D]">Locked</span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
