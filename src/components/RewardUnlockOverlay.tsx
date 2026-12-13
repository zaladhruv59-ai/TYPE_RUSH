import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Award, Flame, Gift, Shield, Sparkles, Trophy, X } from 'lucide-react';
import type { RewardRevealEvent } from '../types/game';
import { soundEngine } from '../audio/soundEngine';

interface RewardUnlockOverlayProps {
  events: RewardRevealEvent[];
  onDismissCurrent: () => void;
  onDismissAll: () => void;
}

export const RewardUnlockOverlay: React.FC<RewardUnlockOverlayProps> = ({
  events,
  onDismissCurrent,
  onDismissAll,
}) => {
  const current = events[0] || null;

  useEffect(() => {
    if (!current) return;
    if (current.kind === 'badge' || current.kind === 'league-promotion') {
      soundEngine.playAchievementUnlock();
    } else {
      soundEngine.playRewardOpen();
    }
  }, [current]);

  const renderIcon = (kind: RewardRevealEvent['kind'], accent: string) => {
    const cls = 'w-10 h-10';
    switch (kind) {
      case 'badge':
        return <Award className={cls} style={{ color: accent }} />;
      case 'league-promotion':
        return <Trophy className={cls} style={{ color: accent }} />;
      case 'streak-milestone':
        return <Flame className={cls} style={{ color: accent }} />;
      case 'reward-item':
      default:
        return <Gift className={cls} style={{ color: accent }} />;
    }
  };

  const kindLabel = (kind: RewardRevealEvent['kind']) => {
    switch (kind) {
      case 'badge':
        return 'ACHIEVEMENT BADGE UNLOCKED';
      case 'league-promotion':
        return 'LEAGUE PROMOTION';
      case 'streak-milestone':
        return 'STREAK MILESTONE REWARD';
      case 'reward-item':
      default:
        return 'COSMETIC REWARD UNLOCKED';
    }
  };

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          key={current.id}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-[#0B0D11]/82 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ scale: 0.86, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.92, y: 12, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
            className="relative w-full max-w-md rounded-xl bg-[#1A1D23] border p-6 text-center shadow-2xl overflow-hidden"
            style={{
              borderColor: `${current.accentHex}70`,
              boxShadow: `0 0 48px ${current.accentHex}28, 0 20px 40px rgba(0,0,0,0.65)`,
            }}
          >
            {/* Top accent bar */}
            <div
              className="absolute top-0 left-0 right-0 h-1"
              style={{
                background: `linear-gradient(90deg, transparent, ${current.accentHex}, transparent)`,
              }}
            />

            <button
              type="button"
              aria-label="Close reward popup"
              onClick={onDismissCurrent}
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-md bg-[#242830] hover:bg-[#303540] text-[#A5A9B0] hover:text-white flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>

            <div className="flex flex-col items-center">
              <div className="text-[10px] font-mono-num uppercase tracking-[0.22em] text-[#A5A9B0] mb-3">
                {kindLabel(current.kind)}
                {events.length > 1 ? ` · 1 OF ${events.length}` : ''}
              </div>

              <motion.div
                initial={{ rotate: -10, scale: 0.75 }}
                animate={{ rotate: 0, scale: 1 }}
                transition={{ delay: 0.08, type: 'spring', stiffness: 280, damping: 18 }}
                className="w-20 h-20 rounded-2xl flex items-center justify-center mb-4 border"
                style={{
                  background: `radial-gradient(circle, ${current.accentHex}28 0%, rgba(23,25,29,0.92) 72%)`,
                  borderColor: `${current.accentHex}66`,
                }}
              >
                {renderIcon(current.kind, current.accentHex)}
              </motion.div>

              <h2 className="font-display font-bold text-3xl uppercase tracking-wide text-white leading-tight">
                {current.title}
              </h2>
              <div
                className="text-xs font-semibold uppercase tracking-widest mt-1"
                style={{ color: current.accentHex }}
              >
                {current.subtitle}
              </div>

              <p className="text-sm text-[#C3C7CF] mt-3 leading-relaxed">{current.description}</p>

              <div
                className="mt-4 w-full rounded-lg px-4 py-2.5 border text-xs font-semibold inline-flex items-center justify-center gap-2"
                style={{
                  backgroundColor: `${current.accentHex}16`,
                  borderColor: `${current.accentHex}44`,
                  color: '#FFFFFF',
                }}
              >
                <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: current.accentHex }} />
                <span>{current.rewardLabel}</span>
              </div>

              {current.kind === 'reward-item' && (
                <div className="mt-2.5 inline-flex items-center gap-1.5 text-[11px] text-[#9BA1AB]">
                  <Shield className="w-3 h-3 text-[#35B779]" />
                  <span>100% Visual Cosmetic · Fair Race Physics Preserved</span>
                </div>
              )}

              <div className="mt-6 flex items-center justify-center gap-2.5 w-full">
                {events.length > 1 && (
                  <button
                    type="button"
                    onClick={onDismissAll}
                    className="h-10 px-4 rounded-md bg-[#242830] hover:bg-[#2F343E] border border-[#383E4A] text-xs font-semibold text-[#C5C9D1] cursor-pointer"
                  >
                    Claim All ({events.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={onDismissCurrent}
                  className="h-10 flex-1 rounded-md text-sm font-semibold text-white cursor-pointer transition-opacity hover:opacity-95"
                  style={{ backgroundColor: current.accentHex }}
                >
                  {events.length > 1 ? 'Next Reward' : 'Claim & Continue'}
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
