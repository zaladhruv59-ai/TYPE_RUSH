import React, { useState } from 'react';
import { ArrowLeft, Award, Check, Coins, Flame, Save, Star, Trophy, UserPlus, X } from 'lucide-react';
import type { UserProfile, WpmSample } from '../types/game';
import { ACHIEVEMENTS } from '../data/achievements';
import { CAR_MAP } from '../data/cars';
import { LEAGUE_MAP, SUPPORTED_COUNTRIES } from '../engine/progressionEngine';
import { PerformanceGraph } from './PerformanceGraph';

const AVATAR_SWATCHES = ['#FF6B2C', '#1F6FEB', '#35B779', '#D92B2B', '#EAB308', '#2B3038'];
const TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Berlin',
  'Asia/Kolkata',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Australia/Sydney',
];

interface ProfileScreenProps {
  profile: UserProfile;
  onSaveProfile: (updates: {
    username: string;
    bio: string;
    avatarColor: string;
    countryCode: string;
    timezone: string;
    friends: string[];
  }) => Promise<string | null>;
  onOpenAuth: () => void;
  onBack: () => void;
}

export const ProfileScreen: React.FC<ProfileScreenProps> = ({
  profile,
  onSaveProfile,
  onOpenAuth,
  onBack,
}) => {
  const [username, setUsername] = useState(profile.username);
  const [bio, setBio] = useState(profile.bio);
  const [avatarColor, setAvatarColor] = useState(profile.avatarColor || '#FF6B2C');
  const [countryCode, setCountryCode] = useState(profile.countryCode || 'US');
  const [timezone, setTimezone] = useState(profile.timezone || 'UTC');
  const [friends, setFriends] = useState<string[]>(profile.friends || []);
  const [friendDraft, setFriendDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedOk, setSavedOk] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const league = LEAGUE_MAP[profile.league || 'bronze'];
  const tzOptions = TIMEZONES.includes(timezone) ? TIMEZONES : [timezone, ...TIMEZONES];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (username.trim().length < 2) {
      setError('Username must be at least 2 characters.');
      return;
    }
    setSaving(true);
    setError(null);
    const err = await onSaveProfile({
      username: username.trim(),
      bio: bio.trim(),
      avatarColor,
      countryCode,
      timezone,
      friends,
    });
    setSaving(false);
    if (err) {
      setError(err);
    } else {
      setSavedOk(true);
      window.setTimeout(() => setSavedOk(false), 2000);
    }
  };

  const handleAddFriend = () => {
    const cleaned = friendDraft.trim().slice(0, 22);
    if (cleaned.length < 2) return;
    if (!friends.some((f) => f.toLowerCase() === cleaned.toLowerCase())) {
      setFriends([...friends, cleaned]);
    }
    setFriendDraft('');
  };

  const handleRemoveFriend = (name: string) => {
    setFriends(friends.filter((f) => f !== name));
  };

  const careerSamples: WpmSample[] = [...profile.raceHistory]
    .reverse()
    .slice(-15)
    .map((r, idx) => ({
      sec: idx + 1,
      wpm: r.averageWpm,
      accuracy: r.finalAccuracy,
    }));

  return (
    <div className="fixed inset-0 z-10 bg-[#17191D]/96 overflow-y-auto p-4 md:p-8">
      <div className="max-w-5xl mx-auto space-y-6">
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
            <div className="flex items-center gap-3">
              {profile.photoURL ? (
                <img
                  src={profile.photoURL}
                  alt={profile.username}
                  className="w-11 h-11 rounded object-cover border border-[#3A3F47]"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div
                  className="w-11 h-11 rounded border border-white/20 flex items-center justify-center font-display font-bold text-xl text-white"
                  style={{ backgroundColor: avatarColor }}
                >
                  {(username || 'R').slice(0, 1).toUpperCase()}
                </div>
              )}
              <div>
                <h1 className="font-display font-bold text-3xl text-white leading-none flex items-center gap-2">
                  <span>DRIVER PROFILE</span>
                  <span
                    className="text-xs px-2 py-0.5 rounded uppercase border"
                    style={{
                      color: league.accentHex,
                      borderColor: `${league.accentHex}55`,
                      backgroundColor: `${league.accentHex}18`,
                    }}
                  >
                    {league.name} · {profile.rankingPoints || 0} RP
                  </span>
                </h1>
                <p className="text-xs text-[#A5A9B0] mt-1">
                  {profile.isGuest
                    ? 'Guest Profile · Sign in with Google or Email to sync global rankings'
                    : `${profile.authProvider === 'firebase' ? 'Cloud Synced' : 'Account'}: ${profile.email}`}
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="bg-[#24272C] border border-[#F5C542]/40 rounded-md px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#F5C542]">
              <Coins className="w-3.5 h-3.5" />
              <span>{(profile.rushCoins || 0).toLocaleString()} RC</span>
            </div>
            <div className="bg-[#24272C] border border-[#38BDF8]/40 rounded-md px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#38BDF8]">
              <Star className="w-3.5 h-3.5" />
              <span>{(profile.rushPoints || 0).toLocaleString()} PTS</span>
            </div>
            <div className="bg-[#24272C] border border-[#FF6B2C]/40 rounded-md px-3 py-1.5 inline-flex items-center gap-1.5 text-xs font-mono-num font-bold text-[#FF6B2C]">
              <Flame className="w-3.5 h-3.5" />
              <span>{profile.streak?.currentStreak || 0}d Streak</span>
            </div>
            {profile.isGuest && (
              <button
                type="button"
                onClick={onOpenAuth}
                className="h-9 px-3.5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white cursor-pointer"
              >
                Sign In / Cloud Sync
              </button>
            )}
          </div>
        </div>

        {/* Career Telemetry Overview */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2.5">
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Races</div>
            <div className="font-mono-num text-xl font-bold text-white">{profile.totalRaces}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Wins</div>
            <div className="font-mono-num text-xl font-bold text-[#35B779]">{profile.wins}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Avg WPM</div>
            <div className="font-mono-num text-xl font-bold text-white">{profile.averageWpm}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Best WPM</div>
            <div className="font-mono-num text-xl font-bold text-[#FF6B2C]">{profile.bestWpm}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Accuracy</div>
            <div className="font-mono-num text-xl font-bold text-white">{profile.averageAccuracy}%</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0] inline-flex items-center gap-1">
              <Trophy className="w-3 h-3 text-[#F5C542]" /> RP
            </div>
            <div className="font-mono-num text-xl font-bold text-[#F5C542]">{profile.rankingPoints || 0}</div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Time Trial</div>
            <div className="font-mono-num text-xl font-bold text-[#35B779]">
              {profile.timeTrialBestSec > 0 ? `${profile.timeTrialBestSec.toFixed(1)}s` : '--'}
            </div>
          </div>
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-3.5">
            <div className="text-[10px] uppercase text-[#A5A9B0]">Practice</div>
            <div className="font-mono-num text-xl font-bold text-white">{profile.practiceBestWpm}</div>
          </div>
        </div>

        {/* Career WPM Trend Chart */}
        {careerSamples.length >= 2 && (
          <PerformanceGraph samples={careerSamples} title="Recent Career Race Trend (Last 15 Races)" />
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Edit Profile & Friends Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-4"
          >
            <h2 className="font-display font-bold text-xl text-white">DRIVER IDENTITY & FRIENDS</h2>
            {error && (
              <div className="text-xs text-[#E5484D] bg-[#E5484D]/10 border border-[#E5484D]/40 rounded px-3 py-2">
                {error}
              </div>
            )}
            <div>
              <label htmlFor="profile-username" className="block text-xs text-[#A5A9B0] mb-1.5">
                Username
              </label>
              <input
                id="profile-username"
                type="text"
                maxLength={22}
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full h-10 px-3 rounded-md bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="profile-country" className="block text-xs text-[#A5A9B0] mb-1.5">
                  Country
                </label>
                <select
                  id="profile-country"
                  value={countryCode}
                  onChange={(e) => setCountryCode(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md bg-[#17191D] border border-[#3A404A] text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
                >
                  {SUPPORTED_COUNTRIES.map((c) => (
                    <option key={c.code} value={c.code}>
                      {c.name} ({c.code})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="profile-timezone" className="block text-xs text-[#A5A9B0] mb-1.5">
                  Streak Timezone
                </label>
                <select
                  id="profile-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="w-full h-9 px-2.5 rounded-md bg-[#17191D] border border-[#3A404A] text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
                >
                  {tzOptions.map((tz) => (
                    <option key={tz} value={tz}>
                      {tz}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <span className="block text-xs text-[#A5A9B0] mb-1.5">Avatar Badge Color</span>
              <div className="flex items-center gap-2">
                {AVATAR_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={`Avatar color ${hex}`}
                    onClick={() => setAvatarColor(hex)}
                    className={`w-7 h-7 rounded border-2 cursor-pointer ${
                      avatarColor === hex ? 'border-white scale-110' : 'border-transparent'
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="profile-bio" className="block text-xs text-[#A5A9B0] mb-1.5">
                Driver Bio
              </label>
              <textarea
                id="profile-bio"
                rows={2}
                maxLength={140}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                className="w-full p-3 rounded-md bg-[#17191D] border border-[#3A404A] text-sm text-white focus:outline-none focus:border-[#FF6B2C]"
              />
            </div>

            {/* Friends List */}
            <div>
              <span className="block text-xs text-[#A5A9B0] mb-1.5">
                Friends ({friends.length})
              </span>
              <div className="flex gap-2 mb-2">
                <input
                  type="text"
                  value={friendDraft}
                  onChange={(e) => setFriendDraft(e.target.value)}
                  placeholder="Add friend username"
                  maxLength={22}
                  className="flex-1 h-9 px-3 rounded bg-[#17191D] border border-[#3A404A] text-xs text-white focus:outline-none focus:border-[#FF6B2C]"
                />
                <button
                  type="button"
                  onClick={handleAddFriend}
                  className="h-9 px-3 rounded bg-[#17191D] hover:bg-white/10 border border-[#3A404A] text-xs text-white inline-flex items-center gap-1 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#FF6B2C]" />
                  <span>Add</span>
                </button>
              </div>
              {friends.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {friends.map((f) => (
                    <span
                      key={f}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-[#17191D] border border-white/10 text-xs text-white"
                    >
                      <span>{f}</span>
                      <button
                        type="button"
                        onClick={() => handleRemoveFriend(f)}
                        className="text-[#A5A9B0] hover:text-white cursor-pointer"
                        aria-label={`Remove ${f}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            <div className="text-xs text-[#A5A9B0]">
              Active Car: <strong className="text-white">{CAR_MAP[profile.selectedCarId]?.name}</strong>
            </div>

            <button
              type="submit"
              disabled={saving}
              className="h-10 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-sm font-semibold text-white inline-flex items-center gap-2 cursor-pointer"
            >
              {savedOk ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              <span>{savedOk ? 'Profile Saved' : 'Save Profile'}</span>
            </button>
          </form>

          {/* Achievements Grid */}
          <div className="lg:col-span-7 bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display font-bold text-xl text-white">ACHIEVEMENTS</h2>
              <span className="font-mono-num text-xs text-[#A5A9B0]">
                {Object.keys(profile.unlockedAchievements).length} / {ACHIEVEMENTS.length} Unlocked
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {ACHIEVEMENTS.map((ach) => {
                const unlockedAt = profile.unlockedAchievements[ach.id];
                return (
                  <div
                    key={ach.id}
                    className={`p-3 rounded-md border ${
                      unlockedAt
                        ? 'bg-[#17191D] border-[#35B779]/60'
                        : 'bg-[#17191D]/60 border-[#2C3038] opacity-70'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-sm text-white inline-flex items-center gap-1.5">
                        <Award
                          className={`w-4 h-4 ${unlockedAt ? 'text-[#35B779]' : 'text-[#6B717C]'}`}
                        />
                        {ach.title}
                      </span>
                      {unlockedAt && (
                        <span className="font-mono-num text-[10px] text-[#35B779]">
                          {unlockedAt.slice(0, 10)}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A5A9B0] mt-1">{ach.description}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Recent Race History */}
        <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-3">
          <h2 className="font-display font-bold text-xl text-white">RACE HISTORY</h2>
          {profile.raceHistory.length === 0 ? (
            <p className="text-sm text-[#A5A9B0]">
              No completed races yet. Start a race from the Home Screen to record your telemetry.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase tracking-wider text-[#A5A9B0] border-b border-[#323740]">
                  <tr>
                    <th className="py-2 px-3">Date</th>
                    <th className="py-2 px-3">Mode</th>
                    <th className="py-2 px-3">Challenge</th>
                    <th className="py-2 px-3 text-right">Position</th>
                    <th className="py-2 px-3 text-right">Avg WPM</th>
                    <th className="py-2 px-3 text-right">Accuracy</th>
                    <th className="py-2 px-3 text-right">Time</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#2C3038]">
                  {profile.raceHistory.map((race) => (
                    <tr key={race.id}>
                      <td className="py-2.5 px-3 font-mono-num text-xs text-[#A5A9B0]">
                        {race.dateIso.slice(0, 10)}
                      </td>
                      <td className="py-2.5 px-3 text-xs uppercase text-[#A5A9B0]">
                        {race.mode === 'multiplayer'
                          ? 'Online'
                          : race.mode === 'time-trial'
                            ? 'Time Trial'
                            : race.mode === 'championship'
                              ? 'Championship'
                              : race.mode === 'daily'
                                ? 'Daily'
                                : `AI (${race.difficulty})`}
                      </td>
                      <td className="py-2.5 px-3 text-white">{race.challengeTitle}</td>
                      <td className="py-2.5 px-3 text-right font-mono-num font-bold text-[#FF6B2C]">
                        P{race.playerPosition}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-white">
                        {race.averageWpm}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#35B779]">
                        {race.finalAccuracy}%
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono-num text-[#A5A9B0]">
                        {race.totalRaceTimeSec.toFixed(1)}s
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
