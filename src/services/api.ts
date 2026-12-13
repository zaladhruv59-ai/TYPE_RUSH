import type {
  AdminConfigState,
  AnnouncementItem,
  CarDecalId,
  CarModelId,
  LeaderboardEntry,
  NewsCategory,
  PlayerSettings,
  RaceResultSummary,
  RewardRevealEvent,
  TrackId,
  TypingChallenge,
  UserProfile,
  WheelStyleId,
} from '../types/game';
import { CACHED_NEWS_CHALLENGES } from '../data/paragraphs';
import {
  DEFAULT_CAR_LOADOUT,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
} from '../data/cosmetics';
import {
  applyVerifiedSessionProgression,
  createDefaultInventory,
  createDefaultStreak,
  DEFAULT_OWNED_ITEM_IDS,
  equipCosmeticReward,
  purchaseCosmeticReward,
  rankLeaderboardEntries,
  sanitizeTimezone,
  type LeaderboardBoardId,
} from '../engine/progressionEngine';
import {
  evaluateDailyChallengeReward,
  type DailyChallengeDef,
  type DailyEvaluationOutcome,
} from '../engine/dailyChallenge';
import { evaluateUnlockedCars } from '../engine/championship';
import {
  fetchFirebaseLeaderboard,
  recordFirebaseRace,
  saveFirebaseProfile,
} from './firestoreService';

const PROFILE_KEY = 'typerush_profile_v1';
const SETTINGS_KEY = 'typerush_settings_v1';
const LEGACY_TOKEN_KEY = 'typerush_token_v1';
let authTokenMemory: string | null = null;

export function detectRecommendedGraphicsQuality(): PlayerSettings['graphicsQuality'] {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return 'high';
  const cores = navigator.hardwareConcurrency || 4;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory || 4;
  const isMobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent || '') || window.innerWidth < 768;
  if (isMobile) {
    if (cores >= 6 && mem >= 6) return 'medium';
    return 'low';
  }
  if (cores >= 8 && mem >= 8) return 'ultra';
  if (cores >= 4 && mem >= 4) return 'high';
  return 'medium';
}

export const DEFAULT_SETTINGS: PlayerSettings = {
  graphicsQuality: 'high',
  weatherMode: 'auto',
  masterVolume: 0.72,
  engineVolume: 0.62,
  sfxVolume: 0.75,
  environmentVolume: 0.52,
  uiVolume: 0.72,
  sfxEnabled: true,
  musicEnabled: false,
  musicVolume: 0.32,
  muted: false,
  defaultCamera: 'third-person',
  defaultDifficulty: 'intermediate',
  keyClickAudio: true,
  raceTimeLimitSec: 180,
};

export const DEFAULT_CAR_COLORS: Record<CarModelId, string> = {
  'apex-gtr': '#FF6B2C',
  'stratos-f10': '#D92B2B',
  'valkyrie-lmp': '#1F6FEB',
  'zenith-gt0': '#EAB308',
};

export const DEFAULT_CAR_DECALS: Record<CarModelId, CarDecalId> = {
  'apex-gtr': 'none',
  'stratos-f10': 'none',
  'valkyrie-lmp': 'none',
  'zenith-gt0': 'none',
};

export const DEFAULT_CAR_WHEELS: Record<CarModelId, WheelStyleId> = {
  'apex-gtr': 'alloy-silver',
  'stratos-f10': 'satin-black',
  'valkyrie-lmp': 'championship-gold',
  'zenith-gt0': 'carbon-orange',
};

function detectBrowserTimezone(): string {
  try {
    return sanitizeTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC');
  } catch {
    return 'UTC';
  }
}

export function createGuestProfile(username = 'Racer'): UserProfile {
  const tz = detectBrowserTimezone();
  return {
    id: `guest_${Math.random().toString(36).slice(2, 9)}`,
    isGuest: true,
    authProvider: 'guest',
    isAdmin: false,
    username,
    bio: 'Guest Driver · Sign in to sync global rankings, coins, and cosmetics.',
    countryCode: 'US',
    timezone: tz,
    avatarColor: '#FF6B2C',
    selectedCarId: 'apex-gtr',
    selectedTrackId: 'apex-international',
    carColors: { ...DEFAULT_CAR_COLORS },
    carDecals: { ...DEFAULT_CAR_DECALS },
    carWheels: { ...DEFAULT_CAR_WHEELS },
    unlockedCars: ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'],
    unlockedDecals: ['none'],
    completedDailyDates: [],
    friends: [],
    totalRaces: 0,
    onlineRaces: 0,
    onlineWins: 0,
    wins: 0,
    consecutiveWins: 0,
    championshipPoints: 0,
    rankingPoints: 0,
    league: 'bronze',
    demotionShield: 0,
    leagueHistory: [],
    bestWpm: 0,
    averageWpm: 0,
    bestAccuracy: 100,
    averageAccuracy: 100,
    accurateRacesCount: 0,
    totalTypingTimeSec: 0,
    newsRacesCompleted: 0,
    practiceBestWpm: 0,
    timeTrialBestSec: 0,
    rushCoins: 0,
    rushPoints: 0,
    totalCoinsEarned: 0,
    totalCoinsSpent: 0,
    totalPointsEarned: 0,
    totalPointsSpent: 0,
    coinTransactions: [],
    rewardHistory: [],
    carLoadout: { ...DEFAULT_CAR_LOADOUT },
    equippedDashboardThemeId: 'classic-racing',
    dashboardCustomization: { ...DEFAULT_DASHBOARD_CUSTOMIZATION },
    favoriteCollection: 'Factory Sports',
    streak: createDefaultStreak(tz),
    inventory: createDefaultInventory(),
    unlockedAchievements: {},
    raceHistory: [],
    createdAt: new Date().toISOString(),
  };
}

export function normalizeProfile(raw: Partial<UserProfile>): UserProfile {
  const base = createGuestProfile(raw.username || 'Racer');
  const tz = sanitizeTimezone(raw.timezone || raw.streak?.timezone || base.timezone);
  const unlockedDecalSet = new Set<CarDecalId>(['none', ...(raw.unlockedDecals || [])]);
  const carDecals: Record<CarModelId, CarDecalId> = {
    ...DEFAULT_CAR_DECALS,
    ...(raw.carDecals || {}),
  };
  const carWheels: Record<CarModelId, WheelStyleId> = {
    ...DEFAULT_CAR_WHEELS,
    ...(raw.carWheels || {}),
  };
  const carColors: Record<CarModelId, string> = {
    ...DEFAULT_CAR_COLORS,
    ...(raw.carColors || {}),
  };

  const merged: UserProfile = {
    ...base,
    ...raw,
    authProvider: raw.authProvider || (raw.isGuest === false ? 'local' : 'guest'),
    isAdmin: Boolean(raw.isAdmin),
    countryCode: (raw.countryCode || 'US').toUpperCase().slice(0, 6),
    timezone: tz,
    avatarColor: raw.avatarColor || '#FF6B2C',
    selectedTrackId: raw.selectedTrackId || 'apex-international',
    carColors,
    carDecals,
    carWheels,
    unlockedDecals: Array.from(unlockedDecalSet),
    completedDailyDates: Array.isArray(raw.completedDailyDates) ? raw.completedDailyDates : [],
    friends: Array.isArray(raw.friends)
      ? raw.friends.filter((f): f is string => typeof f === 'string')
      : [],
    onlineRaces: Number(raw.onlineRaces || 0),
    onlineWins: Number(raw.onlineWins || 0),
    championshipPoints: Number(raw.championshipPoints || 0),
    rankingPoints: Math.max(0, Number(raw.rankingPoints || 0)),
    league: raw.league || 'bronze',
    demotionShield: Math.max(0, Number(raw.demotionShield || 0)),
    leagueHistory: Array.isArray(raw.leagueHistory) ? raw.leagueHistory : [],
    bestAccuracy: Number(raw.bestAccuracy ?? raw.averageAccuracy ?? 100),
    accurateRacesCount: Number(raw.accurateRacesCount || 0),
    totalTypingTimeSec: Number(raw.totalTypingTimeSec || 0),
    timeTrialBestSec: Number(raw.timeTrialBestSec || 0),
    rushCoins: Math.max(0, Number(raw.rushCoins || 0)),
    rushPoints: Math.max(0, Number(raw.rushPoints || 0)),
    totalCoinsEarned: Math.max(0, Number(raw.totalCoinsEarned || raw.rushCoins || 0)),
    totalCoinsSpent: Math.max(0, Number(raw.totalCoinsSpent || 0)),
    totalPointsEarned: Math.max(0, Number(raw.totalPointsEarned || raw.rushPoints || 0)),
    totalPointsSpent: Math.max(0, Number(raw.totalPointsSpent || 0)),
    coinTransactions: Array.isArray(raw.coinTransactions) ? raw.coinTransactions : [],
    rewardHistory: Array.isArray(raw.rewardHistory) ? raw.rewardHistory : [],
    carLoadout: {
      ...DEFAULT_CAR_LOADOUT,
      ...(raw.carLoadout || {}),
    },
    equippedDashboardThemeId: raw.equippedDashboardThemeId || 'classic-racing',
    dashboardCustomization: {
      ...DEFAULT_DASHBOARD_CUSTOMIZATION,
      ...(raw.dashboardCustomization || {}),
    },
    favoriteCollection: raw.favoriteCollection || 'Factory Sports',
    streak: {
      ...createDefaultStreak(tz),
      ...(raw.streak || {}),
      timezone: tz,
      claimedMilestones: Array.isArray(raw.streak?.claimedMilestones) ? raw.streak!.claimedMilestones : [],
    },
    inventory: {
      ...createDefaultInventory(),
      ...(raw.inventory || {}),
      ownedItemIds: Array.from(
        new Set([...DEFAULT_OWNED_ITEM_IDS, ...(raw.inventory?.ownedItemIds || [])])
      ),
    },
    unlockedAchievements: raw.unlockedAchievements || {},
    raceHistory: Array.isArray(raw.raceHistory) ? raw.raceHistory : [],
  };

  merged.unlockedCars = evaluateUnlockedCars({
    unlockedCars: raw.unlockedCars || base.unlockedCars,
    wins: merged.wins,
    bestWpm: merged.bestWpm,
    completedDailyDates: merged.completedDailyDates,
  });

  return merged;
}

export function loadLocalProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<UserProfile>;
      if (parsed && parsed.username) return normalizeProfile(parsed);
    }
  } catch {
    // ignore storage errors
  }
  return createGuestProfile('Racer');
}

export function saveLocalProfile(profile: UserProfile) {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore storage errors
  }
}

export function loadSettings(): PlayerSettings {
  const recommended = detectRecommendedGraphicsQuality();
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerSettings>;
      const merged: PlayerSettings = {
        ...DEFAULT_SETTINGS,
        graphicsQuality: recommended,
        ...parsed,
      };
      if (!['low', 'medium', 'high', 'ultra'].includes(merged.graphicsQuality)) {
        merged.graphicsQuality = recommended;
      }
      if (!['auto', 'clear', 'overcast', 'rain'].includes(merged.weatherMode)) {
        merged.weatherMode = 'auto';
      }
      const limit = Number(merged.raceTimeLimitSec);
      merged.raceTimeLimitSec =
        Number.isFinite(limit) && limit >= 30 && limit <= 600
          ? Math.round(limit)
          : DEFAULT_SETTINGS.raceTimeLimitSec;
      return merged;
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_SETTINGS, graphicsQuality: recommended };
}

export function saveSettings(settings: PlayerSettings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function getAuthToken(): string | null {
  return authTokenMemory;
}

export function setAuthToken(token: string | null) {
  authTokenMemory = token;
  try {
    // Clean up any legacy token previously persisted in browser storage
    localStorage.removeItem(LEGACY_TOKEN_KEY);
  } catch {
    // ignore
  }
}

export async function authenticateWithFirebaseToken(
  idToken: string,
  timezone?: string,
  countryCode?: string
): Promise<{ profile?: UserProfile; error?: string }> {
  try {
    const res = await fetch('/api/auth/firebase', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        timezone: timezone || detectBrowserTimezone(),
        countryCode: countryCode || 'US',
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Server verification failed.' };
    if (typeof data.token === 'string' && data.token) {
      setAuthToken(data.token);
    }
    const normalized = normalizeProfile({ ...data.profile, authProvider: 'firebase' });
    return { profile: normalized };
  } catch {
    return { error: 'Unable to reach account server.' };
  }
}

export async function logoutAccount(): Promise<void> {
  const token = getAuthToken();
  setAuthToken(null);
  if (!token) return;
  try {
    await fetch('/api/auth/logout', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` },
    });
  } catch {
    // ignore network failure on logout
  }
}

export async function fetchConfigStatus(): Promise<{
  serverOnline: boolean;
  websocketEnabled: boolean;
  supabaseConfigured: boolean;
  rssEnabled: boolean;
}> {
  try {
    const res = await fetch('/api/config/status');
    if (res.ok) return await res.json();
  } catch {
    // offline fallback
  }
  return {
    serverOnline: false,
    websocketEnabled: false,
    supabaseConfigured: false,
    rssEnabled: false,
  };
}

export async function fetchAdminConfig(): Promise<AdminConfigState> {
  try {
    const res = await fetch('/api/admin/config');
    if (res.ok) {
      const data = await res.json();
      return {
        disabledTracks: Array.isArray(data.disabledTracks) ? data.disabledTracks : [],
        disabledCars: Array.isArray(data.disabledCars) ? data.disabledCars : [],
      };
    }
  } catch {
    // fallback
  }
  return { disabledTracks: [], disabledCars: [] };
}

export async function fetchServerAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    const res = await fetch('/api/announcements');
    if (res.ok) {
      const data = await res.json();
      return Array.isArray(data.items) ? data.items : [];
    }
  } catch {
    // fallback
  }
  return [];
}

export async function fetchNewsByCategory(
  category: NewsCategory
): Promise<{ items: TypingChallenge[]; isLive: boolean }> {
  try {
    const res = await fetch(`/api/news?category=${encodeURIComponent(category)}`);
    if (res.ok) {
      const data = await res.json();
      return { items: data.items || [], isLive: Boolean(data.isLive) };
    }
  } catch {
    // offline fallback
  }
  return {
    items: CACHED_NEWS_CHALLENGES.filter((c) => c.category === category),
    isLive: false,
  };
}

export async function registerAccount(payload: {
  email: string;
  password: string;
  username: string;
  countryCode?: string;
  timezone?: string;
}): Promise<{ profile?: UserProfile; error?: string }> {
  try {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        countryCode: payload.countryCode || 'US',
        timezone: payload.timezone || detectBrowserTimezone(),
      }),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Registration failed.' };
    setAuthToken(data.token);
    const normalized = normalizeProfile({ ...data.profile, authProvider: 'local' });
    saveLocalProfile(normalized);
    return { profile: normalized };
  } catch {
    return { error: 'Unable to reach account server.' };
  }
}

export async function loginAccount(payload: {
  email: string;
  password: string;
}): Promise<{ profile?: UserProfile; error?: string }> {
  try {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) return { error: data.error || 'Sign in failed.' };
    setAuthToken(data.token);
    const normalized = normalizeProfile({ ...data.profile, authProvider: 'local' });
    saveLocalProfile(normalized);
    return { profile: normalized };
  } catch {
    return { error: 'Unable to reach account server.' };
  }
}

export async function syncProfileToServer(
  profile: UserProfile
): Promise<{ profile: UserProfile; error?: string }> {
  saveLocalProfile(profile);
  if (profile.isGuest) return { profile };

  let syncedProfile = profile;
  let serverError: string | undefined;
  const token = getAuthToken();

  if (token) {
    try {
      const res = await fetch('/api/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          username: profile.username,
          bio: profile.bio,
          countryCode: profile.countryCode,
          timezone: profile.timezone,
          avatarColor: profile.avatarColor,
          selectedCarId: profile.selectedCarId,
          selectedTrackId: profile.selectedTrackId,
          carColors: profile.carColors,
          carDecals: profile.carDecals,
          carWheels: profile.carWheels,
          carLoadout: {
            paintHex: profile.carLoadout.paintHex,
            secondaryHex: profile.carLoadout.secondaryHex,
            numberPlateText: profile.carLoadout.numberPlateText,
          },
          dashboardCustomization: profile.dashboardCustomization,
          friends: profile.friends,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        serverError = data.error;
      } else if (data.profile) {
        syncedProfile = normalizeProfile({
          ...data.profile,
          authProvider: profile.authProvider,
          photoURL: profile.photoURL || data.profile.photoURL,
        });
        saveLocalProfile(syncedProfile);
      }
    } catch {
      // keep local state if server is temporarily unreachable
    }
  }

  if (syncedProfile.authProvider === 'firebase') {
    try {
      await saveFirebaseProfile(syncedProfile);
    } catch {
      // local & server state already saved
    }
  }

  return serverError ? { profile: syncedProfile, error: serverError } : { profile: syncedProfile };
}

export async function recordRaceResult(
  profile: UserProfile,
  result: RaceResultSummary,
  dailyChallenge?: DailyChallengeDef | null,
  options?: {
    championshipPointsAwarded?: number;
    championshipCompleted?: boolean;
    onlineRaceToken?: string;
  }
): Promise<{
  updatedProfile: UserProfile;
  newlyUnlocked: string[];
  newlyUnlockedCars: CarModelId[];
  dailyOutcome: DailyEvaluationOutcome | null;
  finalResult: RaceResultSummary;
  revealEvents: RewardRevealEvent[];
  coinsEarnedTotal: number;
  pointsEarnedTotal: number;
}> {
  const prevUnlockedCars = new Set<CarModelId>(
    profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp']
  );

  let dailyOutcome: DailyEvaluationOutcome | null = null;
  let finalResult: RaceResultSummary = { ...result };

  if (dailyChallenge) {
    dailyOutcome = evaluateDailyChallengeReward({
      daily: dailyChallenge,
      result,
      unlockedDecals: profile.unlockedDecals,
      completedDailyDates: profile.completedDailyDates,
    });
    finalResult = {
      ...finalResult,
      isDailyChallenge: true,
      dailyDateKey: dailyChallenge.dateKey,
      dailyCleared: dailyOutcome.cleared,
      awardedDecalId: dailyOutcome.awardedDecalId,
    };
  }

  // Authenticated account (local OR Google/Firebase) -> strictly server-authoritative progression first
  const token = getAuthToken();
  if (token && !profile.isGuest) {
    try {
      const res = await fetch('/api/races', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          ...finalResult,
          championshipPointsAwarded: options?.championshipPointsAwarded || 0,
          onlineRaceToken: options?.onlineRaceToken,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          const serverProfile = normalizeProfile({
            ...data.profile,
            authProvider: profile.authProvider,
            photoURL: profile.photoURL || data.profile.photoURL,
          });
          if (dailyOutcome?.cleared && dailyChallenge) {
            if (!serverProfile.completedDailyDates.includes(dailyChallenge.dateKey)) {
              serverProfile.completedDailyDates = [...serverProfile.completedDailyDates, dailyChallenge.dateKey];
            }
            if (
              dailyOutcome.awardedDecalId &&
              !serverProfile.unlockedDecals.includes(dailyOutcome.awardedDecalId)
            ) {
              serverProfile.unlockedDecals = [...serverProfile.unlockedDecals, dailyOutcome.awardedDecalId];
            }
          }
          saveLocalProfile(serverProfile);
          if (serverProfile.authProvider === 'firebase') {
            try {
              await recordFirebaseRace(serverProfile, finalResult);
            } catch {
              // server & local state already saved
            }
          }
          const newlyUnlockedCars = serverProfile.unlockedCars.filter((c) => !prevUnlockedCars.has(c));
          return {
            updatedProfile: serverProfile,
            newlyUnlocked: Array.isArray(data.newlyUnlockedBadges)
              ? data.newlyUnlockedBadges.map((b: { id: string }) => b.id)
              : [],
            newlyUnlockedCars,
            dailyOutcome,
            finalResult,
            revealEvents: Array.isArray(data.revealEvents) ? data.revealEvents : [],
            coinsEarnedTotal: Number(data.coinsEarnedTotal || 0),
            pointsEarnedTotal: Number(data.pointsEarnedTotal || 0),
          };
        }
      }
    } catch {
      // Fall through to local evaluation when offline
    }
  }

  // Local guest or offline fallback evaluation
  const progression = applyVerifiedSessionProgression({
    profile: normalizeProfile(profile),
    sessionKind: 'race',
    raceResult: finalResult,
    verifiedOnlineRace: Boolean(options?.onlineRaceToken && finalResult.mode === 'multiplayer'),
    serverNowMs: Date.now(),
    championshipPointsAwarded: options?.championshipPointsAwarded || 0,
  });

  const next = progression.updatedProfile;
  if (dailyOutcome?.cleared && dailyChallenge) {
    if (!next.completedDailyDates.includes(dailyChallenge.dateKey)) {
      next.completedDailyDates = [...next.completedDailyDates, dailyChallenge.dateKey];
    }
    if (dailyOutcome.awardedDecalId && !next.unlockedDecals.includes(dailyOutcome.awardedDecalId)) {
      next.unlockedDecals = [...next.unlockedDecals, dailyOutcome.awardedDecalId];
    }
  }
  next.unlockedCars = evaluateUnlockedCars({
    unlockedCars: next.unlockedCars,
    wins: next.wins,
    bestWpm: next.bestWpm,
    completedDailyDates: next.completedDailyDates,
  });

  saveLocalProfile(next);

  if (next.authProvider === 'firebase' && !next.isGuest) {
    try {
      await recordFirebaseRace(next, finalResult);
    } catch {
      // local state saved
    }
  }

  const newlyUnlockedCars = next.unlockedCars.filter((c) => !prevUnlockedCars.has(c));
  return {
    updatedProfile: next,
    newlyUnlocked: progression.newlyUnlockedBadges.map((b) => b.id),
    newlyUnlockedCars,
    dailyOutcome,
    finalResult,
    revealEvents: progression.revealEvents,
    coinsEarnedTotal: progression.coinsEarnedTotal,
    pointsEarnedTotal: progression.pointsEarnedTotal,
  };
}

export async function submitVerifiedPracticeSession(
  profile: UserProfile,
  practiceData: {
    id: string;
    averageWpm: number;
    highestWpm: number;
    accuracy: number;
    durationSec: number;
    correctChars: number;
    incorrectChars: number;
    totalWordsTyped: number;
    title: string;
  }
): Promise<{
  updatedProfile: UserProfile;
  coinsEarnedTotal: number;
  pointsEarnedTotal: number;
  streakQualified: boolean;
  revealEvents: RewardRevealEvent[];
}> {
  const token = getAuthToken();
  if (token && !profile.isGuest) {
    try {
      const res = await fetch('/api/practice/complete', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(practiceData),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.profile) {
          const normalized = normalizeProfile({
            ...data.profile,
            authProvider: profile.authProvider,
            photoURL: profile.photoURL || data.profile.photoURL,
          });
          saveLocalProfile(normalized);
          if (normalized.authProvider === 'firebase') {
            void saveFirebaseProfile(normalized);
          }
          return {
            updatedProfile: normalized,
            coinsEarnedTotal: Number(data.coinsEarnedTotal || 0),
            pointsEarnedTotal: Number(data.pointsEarnedTotal || 0),
            streakQualified: Boolean(data.streakEval?.qualified),
            revealEvents: Array.isArray(data.revealEvents) ? data.revealEvents : [],
          };
        }
      }
    } catch {
      // fallback to local
    }
  }

  const outcome = applyVerifiedSessionProgression({
    profile: normalizeProfile(profile),
    sessionKind: 'practice',
    practiceData,
    serverNowMs: Date.now(),
  });
  saveLocalProfile(outcome.updatedProfile);
  if (outcome.updatedProfile.authProvider === 'firebase' && !outcome.updatedProfile.isGuest) {
    void saveFirebaseProfile(outcome.updatedProfile);
  }
  return {
    updatedProfile: outcome.updatedProfile,
    coinsEarnedTotal: outcome.coinsEarnedTotal,
    pointsEarnedTotal: outcome.pointsEarnedTotal,
    streakQualified: outcome.streakEval.qualified,
    revealEvents: outcome.revealEvents,
  };
}

export async function purchaseRewardItem(
  profile: UserProfile,
  itemId: string
): Promise<{
  ok: boolean;
  error?: string;
  updatedProfile?: UserProfile;
  revealEvent?: RewardRevealEvent;
}> {
  const token = getAuthToken();
  if (token && !profile.isGuest) {
    try {
      const res = await fetch('/api/rewards/purchase', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ itemId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Purchase failed.' };
      const normalized = normalizeProfile({
        ...data.profile,
        authProvider: profile.authProvider,
        photoURL: profile.photoURL || data.profile.photoURL,
      });
      saveLocalProfile(normalized);
      if (normalized.authProvider === 'firebase') {
        void saveFirebaseProfile(normalized);
      }
      return { ok: true, updatedProfile: normalized, revealEvent: data.revealEvent };
    } catch {
      return { ok: false, error: 'Unable to reach server for purchase.' };
    }
  }

  // Local guest fallback
  const local = purchaseCosmeticReward({
    profile: normalizeProfile(profile),
    itemId,
    serverNowMs: Date.now(),
  });
  if (!local.ok || !local.updatedProfile) {
    return { ok: false, error: local.error };
  }
  saveLocalProfile(local.updatedProfile);
  if (local.updatedProfile.authProvider === 'firebase' && !local.updatedProfile.isGuest) {
    void saveFirebaseProfile(local.updatedProfile);
  }
  return { ok: true, updatedProfile: local.updatedProfile, revealEvent: local.revealEvent };
}

export async function equipRewardItem(
  profile: UserProfile,
  itemId: string
): Promise<{
  ok: boolean;
  error?: string;
  updatedProfile?: UserProfile;
}> {
  const token = getAuthToken();
  if (token && !profile.isGuest) {
    try {
      const res = await fetch('/api/rewards/equip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ itemId }),
      });
      const data = await res.json();
      if (!res.ok) return { ok: false, error: data.error || 'Equip failed.' };
      const normalized = normalizeProfile({
        ...data.profile,
        authProvider: profile.authProvider,
        photoURL: profile.photoURL || data.profile.photoURL,
      });
      saveLocalProfile(normalized);
      if (normalized.authProvider === 'firebase') {
        void saveFirebaseProfile(normalized);
      }
      return { ok: true, updatedProfile: normalized };
    } catch {
      return { ok: false, error: 'Unable to reach server.' };
    }
  }

  const local = equipCosmeticReward({
    profile: normalizeProfile(profile),
    itemId,
  });
  if (!local.ok || !local.updatedProfile) {
    return { ok: false, error: local.error };
  }
  saveLocalProfile(local.updatedProfile);
  if (local.updatedProfile.authProvider === 'firebase' && !local.updatedProfile.isGuest) {
    void saveFirebaseProfile(local.updatedProfile);
  }
  return { ok: true, updatedProfile: local.updatedProfile };
}

export async function fetchLeaderboard(
  board: LeaderboardBoardId = 'global',
  countryCode?: string,
  profile?: UserProfile
): Promise<LeaderboardEntry[]> {
  const token = getAuthToken();
  const params = new URLSearchParams({ board });
  if (countryCode && countryCode !== 'ALL') params.set('country', countryCode);

  const [serverEntries, firebaseEntries] = await Promise.all([
    fetch(`/api/leaderboard?${params.toString()}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
    })
      .then((res) => (res.ok ? res.json() : { entries: [] }))
      .then((data) => (Array.isArray(data.entries) ? (data.entries as LeaderboardEntry[]) : []))
      .catch(() => [] as LeaderboardEntry[]),
    fetchFirebaseLeaderboard().catch(() => [] as LeaderboardEntry[]),
  ]);

  const byId = new Map<string, LeaderboardEntry>();
  for (const entry of serverEntries) {
    if (!entry.id.startsWith('seed-')) {
      byId.set(entry.id, entry);
    }
  }
  for (const entry of firebaseEntries) {
    if (!entry.id.startsWith('seed-') && !byId.has(entry.id)) {
      byId.set(entry.id, entry);
    }
  }

  return rankLeaderboardEntries({
    entries: Array.from(byId.values()),
    board,
    countryCode,
    friendNames: profile?.friends || [],
    currentUserId: profile?.id,
  });
}

export async function fetchMyRankings(): Promise<{
  globalRank: number | null;
  totalPlayers: number;
  onlineRank: number | null;
  onlinePlayers: number;
  countryRank: number | null;
  countryPlayers: number;
  countryCode: string;
} | null> {
  const token = getAuthToken();
  if (!token) return null;
  try {
    const res = await fetch('/api/rankings/me', {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) return await res.json();
  } catch {
    // ignore
  }
  return null;
}

export async function fetchPublicRooms(): Promise<
  Array<{ code: string; playerCount: number; maxPlayers: number; hostName: string; challengeTitle: string }>
> {
  try {
    const res = await fetch('/api/multiplayer/rooms');
    if (res.ok) {
      const data = await res.json();
      return data.rooms || [];
    }
  } catch {
    // ignore
  }
  return [];
}

export function updateProfileCarSelection(
  profile: UserProfile,
  carId: CarModelId,
  color: string,
  decalId?: CarDecalId,
  wheelStyle?: WheelStyleId,
  trackId?: TrackId
): UserProfile {
  const nextDecals = {
    ...(profile.carDecals || DEFAULT_CAR_DECALS),
  };
  if (decalId !== undefined) {
    nextDecals[carId] = decalId;
  }
  const nextWheels = {
    ...(profile.carWheels || DEFAULT_CAR_WHEELS),
  };
  if (wheelStyle !== undefined) {
    nextWheels[carId] = wheelStyle;
  }
  return {
    ...profile,
    selectedCarId: carId,
    selectedTrackId: trackId ?? profile.selectedTrackId ?? 'apex-international',
    carColors: {
      ...DEFAULT_CAR_COLORS,
      ...profile.carColors,
      [carId]: color,
    },
    carDecals: nextDecals,
    carWheels: nextWheels,
    carLoadout: {
      ...DEFAULT_CAR_LOADOUT,
      ...(profile.carLoadout || {}),
      paintHex: color,
      decalId: decalId ?? profile.carLoadout?.decalId ?? nextDecals[carId] ?? 'none',
      wheelStyle: wheelStyle ?? profile.carLoadout?.wheelStyle ?? nextWheels[carId] ?? 'alloy-silver',
    },
  };
}
