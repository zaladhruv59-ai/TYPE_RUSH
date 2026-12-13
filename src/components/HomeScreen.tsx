import React from 'react';
import {
  Play,
  Keyboard,
  Globe,
  Car,
  Trophy,
  User,
  Newspaper,
  Settings,
  LogIn,
  LogOut,
  Flame,
  Clock,
  Award,
  Megaphone,
  ShoppingBag,
  Gift,
  BarChart3,
  Shield,
  Coins,
  Star,
} from 'lucide-react';
import type {
  AIDifficulty,
  AnnouncementItem,
  ScreenId,
  TrackId,
  UserProfile,
} from '../types/game';
import { CAR_MAP } from '../data/cars';
import { TRACKS, TRACK_MAP } from '../data/tracks';
import { LEAGUE_MAP } from '../engine/progressionEngine';
import { BrandLogo } from './BrandLogo';

interface HomeScreenProps {
  profile: UserProfile;
  difficulty: AIDifficulty;
  selectedTrackId: TrackId;
  disabledTracks: TrackId[];
  dailyCompletedToday: boolean;
  activeAnnouncement: AnnouncementItem | null;
  onChangeDifficulty: (d: AIDifficulty) => void;
  onChangeTrack: (trackId: TrackId) => void;
  onQuickUsernameChange: (name: string) => void;
  onPlayRace: () => void;
  onNavigate: (screen: ScreenId) => void;
  onOpenAuth: () => void;
  onSignOut: () => void;
}

export const HomeScreen: React.FC<HomeScreenProps> = ({
  profile,
  difficulty,
  selectedTrackId,
  disabledTracks,
  dailyCompletedToday,
  activeAnnouncement,
  onChangeDifficulty,
  onChangeTrack,
  onQuickUsernameChange,
  onPlayRace,
  onNavigate,
  onOpenAuth,
  onSignOut,
}) => {
  const activeCar = CAR_MAP[profile.selectedCarId] || CAR_MAP['apex-gtr'];
  const activeTrack = TRACK_MAP[selectedTrackId] || TRACK_MAP['apex-international'];
  const activeLeague = LEAGUE_MAP[profile.league || 'bronze'];

  const navItems: Array<{
    id: ScreenId;
    label: string;
    icon: React.ReactNode;
    highlight?: boolean;
  }> = [
    {
      id: 'daily',
      label: 'Daily Challenge',
      icon: <Flame className="w-4 h-4" />,
      highlight: !dailyCompletedToday,
    },
    { id: 'championship', label: 'Championship', icon: <Award className="w-4 h-4" /> },
    { id: 'timetrial', label: 'Time Trial', icon: <Clock className="w-4 h-4" /> },
    { id: 'practice', label: 'Practice Mode', icon: <Keyboard className="w-4 h-4" /> },
    { id: 'multiplayer', label: 'Online Multiplayer', icon: <Globe className="w-4 h-4" /> },
    { id: 'garage', label: '3D Garage', icon: <Car className="w-4 h-4" /> },
    { id: 'shop', label: 'Cosmetic Shop', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'rewards', label: 'Rewards & Vault', icon: <Gift className="w-4 h-4" /> },
    { id: 'leaderboard', label: 'Leaderboard', icon: <Trophy className="w-4 h-4" /> },
    { id: 'rankings', label: 'Rankings & League', icon: <Shield className="w-4 h-4" /> },
    { id: 'achievements', label: 'Achievements', icon: <Award className="w-4 h-4" /> },
    { id: 'streak', label: 'Daily Streak', icon: <Flame className="w-4 h-4" /> },
    { id: 'stats', label: 'My Statistics', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'profile', label: 'Player Profile', icon: <User className="w-4 h-4" /> },
    { id: 'news', label: 'News Challenges', icon: <Newspaper className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
  ];

  return (
    <div className="fixed inset-0 z-10 pointer-events-auto md:pointer-events-none overflow-y-auto md:overflow-hidden flex flex-col justify-between md:flex-row">
      {/* Left Motorsport Command Panel — leaves right 65%+ open for live 3D car & circuit on desktop */}
      <aside className="pointer-events-auto shrink-0 w-full md:w-[390px] lg:w-[410px] h-auto md:h-full bg-[#17191D]/93 border-b md:border-b-0 md:border-r border-[#2E333B] flex flex-col justify-between p-4 sm:p-5 md:p-6 md:overflow-y-auto">
        <div className="space-y-4">
          <BrandLogo />

          {/* Driver Identity & Quick Race Config */}
          <div className="pt-2 space-y-2.5 border-t border-[#2A2E35]">
            <div>
              <label
                htmlFor="home-driver-name"
                className="block text-xs font-medium text-[#A5A9B0] mb-1"
              >
                Driver Name
              </label>
              <input
                id="home-driver-name"
                type="text"
                maxLength={22}
                value={profile.username}
                onChange={(e) => onQuickUsernameChange(e.target.value)}
                placeholder="Enter driver name"
                className="w-full h-9 px-3 rounded-md bg-[#24272C] border border-[#343942] text-sm font-medium text-white placeholder-[#7A808A] focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label
                  htmlFor="home-ai-difficulty"
                  className="block text-xs font-medium text-[#A5A9B0] mb-1"
                >
                  AI Grid Difficulty
                </label>
                <select
                  id="home-ai-difficulty"
                  value={difficulty}
                  onChange={(e) => onChangeDifficulty(e.target.value as AIDifficulty)}
                  className="w-full h-9 px-2.5 rounded-md bg-[#24272C] border border-[#343942] text-xs font-medium text-white focus:outline-none focus:border-[#FF6B2C]"
                >
                  <option value="beginner">Beginner · 20–35</option>
                  <option value="intermediate">Intermediate · 35–55</option>
                  <option value="advanced">Advanced · 55–75</option>
                  <option value="expert">Expert · 75–100</option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="home-track-select"
                  className="block text-xs font-medium text-[#A5A9B0] mb-1"
                >
                  Circuit
                </label>
                <select
                  id="home-track-select"
                  value={selectedTrackId}
                  onChange={(e) => onChangeTrack(e.target.value as TrackId)}
                  className="w-full h-9 px-2.5 rounded-md bg-[#24272C] border border-[#343942] text-xs font-medium text-white focus:outline-none focus:border-[#FF6B2C]"
                >
                  {TRACKS.map((t) => (
                    <option
                      key={t.id}
                      value={t.id}
                      disabled={disabledTracks.includes(t.id)}
                    >
                      {t.shortName}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Primary CTA: Play Race */}
            <button
              type="button"
              data-start="true"
              onClick={onPlayRace}
              className="w-full h-11 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] active:bg-[#e85a1e] text-white font-display font-bold text-xl tracking-wide flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
            >
              <Play className="w-5 h-5 fill-current" />
              <span>Play Race</span>
            </button>
          </div>

          {/* All Functional Game Mode & Feature Actions */}
          <nav aria-label="Game Menu" className="grid grid-cols-2 gap-1.5 pt-0.5">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`h-10 px-2.5 rounded-md border text-left text-xs font-medium text-white flex items-center justify-between gap-1.5 transition-colors cursor-pointer whitespace-nowrap overflow-hidden ${
                  item.highlight
                    ? 'bg-[#24272C] hover:bg-[#2E3239] border-[#FF6B2C]/60'
                    : 'bg-[#24272C] hover:bg-[#2E3239] border-[#323740]'
                }`}
              >
                <span className="flex items-center gap-2 min-w-0">
                  <span className="text-[#FF6B2C] shrink-0">{item.icon}</span>
                  <span className="truncate">{item.label}</span>
                </span>
                {item.highlight && (
                  <span
                    className="w-1.5 h-1.5 rounded-full bg-[#FF6B2C] shrink-0"
                    title="Daily Reward Available"
                  />
                )}
              </button>
            ))}

            {profile.isAdmin && (
              <button
                type="button"
                onClick={() => onNavigate('admin')}
                className="col-span-2 h-10 px-3 rounded-md bg-[#24272C] hover:bg-[#2E3239] border border-[#FF6B2C]/50 text-left text-xs font-semibold text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Shield className="w-4 h-4 text-[#FF6B2C] shrink-0" />
                <span className="truncate">Race Control Admin Console</span>
              </button>
            )}

            {profile.isGuest ? (
              <button
                type="button"
                onClick={onOpenAuth}
                className="col-span-2 h-10 px-3 rounded-md bg-[#24272C] hover:bg-[#2E3239] border border-[#323740] text-left text-xs font-medium text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="text-[#35B779] shrink-0">
                  <LogIn className="w-4 h-4" />
                </span>
                <span className="truncate">Sign In / Sign Up (Cloud Sync)</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={onSignOut}
                className="col-span-2 h-10 px-3 rounded-md bg-[#24272C] hover:bg-[#2E3239] border border-[#323740] text-left text-xs font-medium text-[#A5A9B0] hover:text-white flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span className="shrink-0">
                  <LogOut className="w-4 h-4" />
                </span>
                <span className="truncate">Sign Out ({profile.username})</span>
              </button>
            )}
          </nav>
        </div>

        {/* Selected Car Summary Footer inside Left Rail */}
        <div className="mt-4 pt-3 border-t border-[#2A2E35] flex items-center justify-between text-xs text-[#A5A9B0]">
          <div className="truncate">
            <span className="text-white font-semibold">{activeCar.name}</span>
            <span className="mx-1.5">·</span>
            <span>{activeCar.category.replace(' · Unlockable', '')}</span>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('garage')}
            className="text-[#FF6B2C] hover:underline font-semibold shrink-0 ml-2 cursor-pointer"
          >
            Change Car
          </button>
        </div>
      </aside>

      {/* Right Viewport Area — Keeps 3D Showcase Clear, Anchors Circuit & Profile Preview in Safe Margins */}
      <div className="flex-1 flex flex-col justify-between p-4 md:p-6 pointer-events-none">
        {/* Top-Right Circuit Title + Optional Live Announcement */}
        <div className="hidden md:flex flex-col items-end gap-2">
          <div className="bg-[#17191D]/85 border border-[#2E333B] rounded-md px-4 py-2 text-right">
            <div className="font-display font-bold text-base tracking-wide text-white uppercase">
              {activeTrack.name}
            </div>
            <div className="text-xs text-[#A5A9B0]">
              8-Car Championship Grid · {activeTrack.defaultLaps} Laps ·{' '}
              {activeTrack.totalDistanceM.toLocaleString()}m
            </div>
          </div>

          {activeAnnouncement && (
            <div className="pointer-events-auto max-w-md bg-[#17191D]/92 border border-[#FF6B2C]/50 rounded-md px-3.5 py-2 text-right">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-[#FF6B2C] inline-flex items-center gap-1.5">
                <Megaphone className="w-3.5 h-3.5" />
                <span>{activeAnnouncement.title}</span>
              </div>
              <p className="text-xs text-white/85 mt-0.5">{activeAnnouncement.message}</p>
            </div>
          )}
        </div>

        {/* Bottom-Right Player Profile Preview Telemetry Bar */}
        <div className="pointer-events-auto self-end w-full md:w-auto max-w-2xl bg-[#17191D]/92 border border-[#2E333B] rounded-md px-4 py-3 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-[#2A2E36] text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="px-2 py-0.5 rounded font-bold uppercase text-[10px] border"
                style={{
                  color: activeLeague.accentHex,
                  borderColor: `${activeLeague.accentHex}55`,
                  backgroundColor: `${activeLeague.accentHex}18`,
                }}
              >
                {activeLeague.name} · {profile.rankingPoints || 0} RP
              </span>
              <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#FF6B2C]">
                <Flame className="w-3.5 h-3.5" />
                {profile.streak?.currentStreak || 0}d Streak
              </span>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('shop')}
                className="inline-flex items-center gap-1 font-mono-num font-bold text-[#F5C542] hover:underline cursor-pointer"
                title="Open Cosmetic Shop"
              >
                <Coins className="w-3.5 h-3.5" />
                <span>{(profile.rushCoins || 0).toLocaleString()} RC</span>
              </button>
              <button
                type="button"
                onClick={() => onNavigate('rewards')}
                className="inline-flex items-center gap-1 font-mono-num font-bold text-[#38BDF8] hover:underline cursor-pointer"
                title="Open Rewards & Vault"
              >
                <Star className="w-3.5 h-3.5" />
                <span>{(profile.rushPoints || 0).toLocaleString()} PTS</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-x-5 gap-y-2">
            <div className="flex items-center gap-2.5">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.username}
                  className="w-8 h-8 rounded object-cover border border-[#3A3F47]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="w-8 h-8 rounded border border-[#3A3F47] flex items-center justify-center font-display font-bold text-base text-white"
                  style={{ backgroundColor: profile.avatarColor || '#24272C' }}
                  aria-hidden="true"
                >
                  {(profile.username || 'R').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <div className="text-sm font-semibold text-white leading-tight">
                  {profile.username || 'Racer'}
                </div>
                <div className="text-[11px] text-[#A5A9B0]">
                  {profile.isGuest
                    ? 'Guest Session'
                    : profile.authProvider === 'firebase'
                      ? 'Cloud Synced Driver'
                      : 'Verified Driver'}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-5 gap-3 sm:gap-5 text-center">
              <div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-white">
                  {profile.totalRaces}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Races</div>
              </div>
              <div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#35B779]">
                  {profile.wins}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Wins</div>
              </div>
              <div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-white">
                  {profile.averageWpm}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Avg WPM</div>
              </div>
              <div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-[#FF6B2C]">
                  {profile.bestWpm}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Best WPM</div>
              </div>
              <div>
                <div className="font-mono-num text-sm sm:text-base font-bold text-white">
                  {profile.averageAccuracy}%
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Accuracy</div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
