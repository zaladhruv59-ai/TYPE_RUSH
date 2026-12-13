import { signInWithPopup, signOut } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
} from '../firebase';
import type {
  AnnouncementItem,
  CarModelId,
  LeaderboardEntry,
  PlayerReportItem,
  PracticeDifficulty,
  RaceResultSummary,
  TypingChallenge,
  UserProfile,
} from '../types/game';
import { authenticateWithFirebaseToken, normalizeProfile } from './api';
import { COSMETIC_PRODUCT_MAP } from '../data/cosmetics';
import { REWARD_ITEM_MAP } from '../engine/progressionEngine';

export function isFirebaseAdminUser(): boolean {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;
  return (user.email || '').toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
}

export async function signInWithFirebaseGoogle(): Promise<{
  profile?: UserProfile;
  error?: string;
}> {
  try {
    const cred = await signInWithPopup(auth, googleProvider);
    const user = cred.user;
    if (!user) return { error: 'Google sign-in did not return an account.' };
    const profile = await loadOrInitFirebaseProfile(
      user.uid,
      user.displayName || 'Racer',
      user.email || '',
      user.photoURL || undefined,
      Boolean(user.emailVerified)
    );
    return { profile };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Google sign-in failed.';
    if (message.includes('popup-closed-by-user')) {
      return { error: 'Sign-in popup was closed before completing.' };
    }
    return { error: message };
  }
}

export async function signOutFirebaseUser(): Promise<void> {
  try {
    await signOut(auth);
  } catch {
    // ignore sign-out errors
  }
}

const pendingProfileLoads = new Map<string, Promise<UserProfile>>();

export function loadOrInitFirebaseProfile(
  uid: string,
  displayName: string,
  email: string,
  photoURL?: string,
  emailVerified = false
): Promise<UserProfile> {
  const existing = pendingProfileLoads.get(uid);
  if (existing) return existing;

  const task = loadOrInitFirebaseProfileInternal(
    uid,
    displayName,
    email,
    photoURL,
    emailVerified
  ).finally(() => {
    pendingProfileLoads.delete(uid);
  });

  pendingProfileLoads.set(uid, task);
  return task;
}

function buildFirestoreUserFields(profile: UserProfile, includeCreatedAt = false) {
  const safeUsername = (profile.username.trim() || 'Racer').slice(0, 24);
  const payload: Record<string, unknown> = {
    uid: profile.id,
    username: safeUsername.length >= 2 ? safeUsername : 'Racer',
    bio: (profile.bio || 'TYPE RUSH Championship Contender').slice(0, 160),
    countryCode: (profile.countryCode || 'US').toUpperCase().slice(0, 6),
    timezone: (profile.timezone || 'UTC').slice(0, 64),
    avatarColor: (profile.avatarColor || '#FF6B2C').slice(0, 16),
    selectedCarId: profile.selectedCarId,
    selectedTrackId: profile.selectedTrackId,
    carColors: profile.carColors,
    carDecals: profile.carDecals,
    carWheels: profile.carWheels,
    carLoadout: profile.carLoadout,
    equippedDashboardThemeId: (profile.equippedDashboardThemeId || 'classic-racing').slice(0, 48),
    dashboardCustomization: profile.dashboardCustomization,
    favoriteCollection: (profile.favoriteCollection || 'Factory Sports').slice(0, 48),
    unlockedCars: (profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp']).slice(0, 8),
    unlockedDecals: (profile.unlockedDecals || ['none']).slice(0, 32),
    completedDailyDates: (profile.completedDailyDates || []).slice(0, 366),
    totalRaces: Math.min(100000, Math.max(0, Number(profile.totalRaces || 0))),
    onlineRaces: Math.min(100000, Math.max(0, Number(profile.onlineRaces || 0))),
    onlineWins: Math.min(100000, Math.max(0, Number(profile.onlineWins || 0))),
    wins: Math.min(100000, Math.max(0, Number(profile.wins || 0))),
    consecutiveWins: Math.min(10000, Math.max(0, Number(profile.consecutiveWins || 0))),
    championshipPoints: Math.min(500000, Math.max(0, Number(profile.championshipPoints || 0))),
    rankingPoints: Math.min(100000, Math.max(0, Number(profile.rankingPoints || 0))),
    league: profile.league || 'bronze',
    demotionShield: Math.min(10, Math.max(0, Number(profile.demotionShield || 0))),
    bestWpm: Math.min(220, Math.max(0, Number(profile.bestWpm || 0))),
    averageWpm: Math.min(220, Math.max(0, Number(profile.averageWpm || 0))),
    bestAccuracy: Math.min(100, Math.max(0, Number(profile.bestAccuracy ?? profile.averageAccuracy ?? 100))),
    averageAccuracy: Math.min(100, Math.max(0, Number(profile.averageAccuracy ?? 100))),
    accurateRacesCount: Math.min(100000, Math.max(0, Number(profile.accurateRacesCount || 0))),
    totalTypingTimeSec: Math.min(10000000, Math.max(0, Number(profile.totalTypingTimeSec || 0))),
    newsRacesCompleted: Math.min(100000, Math.max(0, Number(profile.newsRacesCompleted || 0))),
    practiceBestWpm: Math.min(220, Math.max(0, Number(profile.practiceBestWpm || 0))),
    timeTrialBestSec: Math.min(3600, Math.max(0, Number(profile.timeTrialBestSec || 0))),
    streak: profile.streak,
    inventory: profile.inventory,
    unlockedAchievements: profile.unlockedAchievements || {},
    updatedAt: serverTimestamp(),
  };
  if (includeCreatedAt) {
    payload.createdAt = serverTimestamp();
  }
  return payload;
}

function buildFirestorePrivateFields(profile: UserProfile, email: string) {
  return {
    uid: profile.id,
    email: email.slice(0, 160),
    friends: (profile.friends || []).map((f) => String(f).slice(0, 24)).slice(0, 100),
    rushCoins: Math.min(10000000, Math.max(0, Math.round(Number(profile.rushCoins || 0)))),
    rushPoints: Math.min(10000000, Math.max(0, Math.round(Number(profile.rushPoints || 0)))),
    totalCoinsEarned: Math.min(10000000, Math.max(0, Math.round(Number(profile.totalCoinsEarned || 0)))),
    totalCoinsSpent: Math.min(10000000, Math.max(0, Math.round(Number(profile.totalCoinsSpent || 0)))),
    totalPointsEarned: Math.min(10000000, Math.max(0, Math.round(Number(profile.totalPointsEarned || 0)))),
    totalPointsSpent: Math.min(10000000, Math.max(0, Math.round(Number(profile.totalPointsSpent || 0)))),
    coinTransactions: Array.isArray(profile.coinTransactions) ? profile.coinTransactions.slice(0, 100) : [],
    rewardHistory: Array.isArray(profile.rewardHistory) ? profile.rewardHistory.slice(0, 60) : [],
    leagueHistory: Array.isArray(profile.leagueHistory) ? profile.leagueHistory.slice(0, 40) : [],
    updatedAt: serverTimestamp(),
  };
}

async function loadOrInitFirebaseProfileInternal(
  uid: string,
  displayName: string,
  email: string,
  photoURL?: string,
  emailVerified = false
): Promise<UserProfile> {
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;
  const isAdmin =
    emailVerified && email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();

  // 1. Exchange verified Firebase ID token for a server-validated Express session
  let serverProfile: UserProfile | null = null;
  try {
    const idToken = await auth.currentUser?.getIdToken();
    if (idToken) {
      const serverAuth = await authenticateWithFirebaseToken(idToken);
      if (serverAuth.profile) {
        serverProfile = serverAuth.profile;
      }
    }
  } catch {
    // Continue gracefully with Firestore if Express server is offline
  }

  // 2. Read users/{uid} cleanly (separate document reference, never concatenated)
  let snap;
  try {
    snap = await getDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  // 3. Read users/{uid}/private/info cleanly (separate document reference)
  let privData: Record<string, unknown> | null = null;
  let privExists = false;
  try {
    const privSnap = await getDoc(doc(db, 'users', uid, 'private', 'info'));
    if (privSnap.exists()) {
      privExists = true;
      privData = privSnap.data() as Record<string, unknown>;
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, privatePath);
  }

  if (snap.exists()) {
    const data = snap.data();
    const friends = Array.isArray(privData?.friends)
      ? (privData!.friends as unknown[])
          .filter((f): f is string => typeof f === 'string')
          .map((f) => f.slice(0, 24))
          .slice(0, 100)
      : serverProfile?.friends || [];

    const merged = normalizeProfile({
      ...(serverProfile || {}),
      id: uid,
      isGuest: false,
      authProvider: 'firebase',
      isAdmin,
      username: String(data.username || serverProfile?.username || displayName).slice(0, 24),
      email,
      photoURL,
      bio: String(data.bio || serverProfile?.bio || 'TYPE RUSH Championship Contender').slice(0, 160),
      countryCode: String(data.countryCode || serverProfile?.countryCode || 'US').slice(0, 6),
      timezone: String(data.timezone || serverProfile?.timezone || 'UTC').slice(0, 64),
      avatarColor: typeof data.avatarColor === 'string' ? data.avatarColor : serverProfile?.avatarColor || '#FF6B2C',
      selectedCarId: data.selectedCarId || serverProfile?.selectedCarId || 'apex-gtr',
      selectedTrackId: data.selectedTrackId || serverProfile?.selectedTrackId || 'apex-international',
      carColors: data.carColors || serverProfile?.carColors,
      carDecals: data.carDecals || serverProfile?.carDecals,
      carWheels: data.carWheels || serverProfile?.carWheels,
      carLoadout: data.carLoadout || serverProfile?.carLoadout,
      equippedDashboardThemeId: data.equippedDashboardThemeId || serverProfile?.equippedDashboardThemeId || 'classic-racing',
      dashboardCustomization: data.dashboardCustomization || serverProfile?.dashboardCustomization,
      favoriteCollection: data.favoriteCollection || serverProfile?.favoriteCollection || 'Factory Sports',
      unlockedCars: data.unlockedCars || serverProfile?.unlockedCars,
      unlockedDecals: data.unlockedDecals || serverProfile?.unlockedDecals,
      completedDailyDates: data.completedDailyDates || serverProfile?.completedDailyDates,
      friends,
      totalRaces: Math.max(Number(data.totalRaces || 0), Number(serverProfile?.totalRaces || 0)),
      onlineRaces: Math.max(Number(data.onlineRaces || 0), Number(serverProfile?.onlineRaces || 0)),
      onlineWins: Math.max(Number(data.onlineWins || 0), Number(serverProfile?.onlineWins || 0)),
      wins: Math.max(Number(data.wins || 0), Number(serverProfile?.wins || 0)),
      consecutiveWins: Math.max(Number(data.consecutiveWins || 0), Number(serverProfile?.consecutiveWins || 0)),
      championshipPoints: Math.max(Number(data.championshipPoints || 0), Number(serverProfile?.championshipPoints || 0)),
      rankingPoints: Math.max(Number(data.rankingPoints || 0), Number(serverProfile?.rankingPoints || 0)),
      league: data.league || serverProfile?.league || 'bronze',
      demotionShield: Number(data.demotionShield ?? serverProfile?.demotionShield ?? 0),
      bestWpm: Math.max(Number(data.bestWpm || 0), Number(serverProfile?.bestWpm || 0)),
      averageWpm: Number(serverProfile?.averageWpm || data.averageWpm || 0),
      bestAccuracy: Math.max(Number(data.bestAccuracy || 0), Number(serverProfile?.bestAccuracy || 0)) || 100,
      averageAccuracy: Number(serverProfile?.averageAccuracy ?? data.averageAccuracy ?? 100),
      accurateRacesCount: Math.max(Number(data.accurateRacesCount || 0), Number(serverProfile?.accurateRacesCount || 0)),
      totalTypingTimeSec: Math.max(Number(data.totalTypingTimeSec || 0), Number(serverProfile?.totalTypingTimeSec || 0)),
      newsRacesCompleted: Math.max(Number(data.newsRacesCompleted || 0), Number(serverProfile?.newsRacesCompleted || 0)),
      practiceBestWpm: Math.max(Number(data.practiceBestWpm || 0), Number(serverProfile?.practiceBestWpm || 0)),
      timeTrialBestSec: Number(data.timeTrialBestSec || serverProfile?.timeTrialBestSec || 0),
      rushCoins: Math.max(Number(privData?.rushCoins || 0), Number(serverProfile?.rushCoins || 0)),
      rushPoints: Math.max(Number(privData?.rushPoints || 0), Number(serverProfile?.rushPoints || 0)),
      totalCoinsEarned: Math.max(Number(privData?.totalCoinsEarned || 0), Number(serverProfile?.totalCoinsEarned || 0)),
      totalCoinsSpent: Math.max(Number(privData?.totalCoinsSpent || 0), Number(serverProfile?.totalCoinsSpent || 0)),
      totalPointsEarned: Math.max(Number(privData?.totalPointsEarned || 0), Number(serverProfile?.totalPointsEarned || 0)),
      totalPointsSpent: Math.max(Number(privData?.totalPointsSpent || 0), Number(serverProfile?.totalPointsSpent || 0)),
      coinTransactions:
        Array.isArray(serverProfile?.coinTransactions) && serverProfile.coinTransactions.length > 0
          ? serverProfile.coinTransactions
          : Array.isArray(privData?.coinTransactions)
            ? (privData!.coinTransactions as UserProfile['coinTransactions'])
            : [],
      rewardHistory:
        Array.isArray(serverProfile?.rewardHistory) && serverProfile.rewardHistory.length > 0
          ? serverProfile.rewardHistory
          : Array.isArray(privData?.rewardHistory)
            ? (privData!.rewardHistory as UserProfile['rewardHistory'])
            : [],
      leagueHistory:
        Array.isArray(serverProfile?.leagueHistory) && serverProfile.leagueHistory.length > 0
          ? serverProfile.leagueHistory
          : Array.isArray(privData?.leagueHistory)
            ? (privData!.leagueHistory as UserProfile['leagueHistory'])
            : [],
      streak: serverProfile?.streak?.totalActiveDays
        ? serverProfile.streak
        : (data.streak || serverProfile?.streak),
      inventory: serverProfile?.inventory?.ownedItemIds?.length
        ? serverProfile.inventory
        : (data.inventory || serverProfile?.inventory),
      unlockedAchievements: {
        ...(data.unlockedAchievements || {}),
        ...(serverProfile?.unlockedAchievements || {}),
      },
      raceHistory: serverProfile?.raceHistory || [],
    });

    // If returning user has users/{uid} but missing private/info, create private/info cleanly
    if (!privExists) {
      try {
        await setDoc(doc(db, 'users', uid, 'private', 'info'), {
          uid,
          email: email.slice(0, 160),
          friends,
          rushCoins: 0,
          rushPoints: 0,
          totalCoinsEarned: 0,
          totalCoinsSpent: 0,
          totalPointsEarned: 0,
          totalPointsSpent: 0,
          coinTransactions: [],
          rewardHistory: [],
          leagueHistory: [],
          updatedAt: serverTimestamp(),
        });
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, privatePath);
      }
    }

    return merged;
  }

  // First-time Google user initialization (never overwrites existing data)
  const cleanUsername =
    (serverProfile?.username || displayName || 'Racer')
      .replace(/[^a-zA-Z0-9._\s-]/g, '')
      .trim()
      .slice(0, 22) || 'Racer';

  const fresh = normalizeProfile({
    ...(serverProfile || {}),
    id: uid,
    isGuest: false,
    authProvider: 'firebase',
    isAdmin,
    username: cleanUsername.length >= 2 ? cleanUsername : 'Racer',
    email,
    photoURL,
    bio: serverProfile?.bio || 'TYPE RUSH Championship Contender',
    totalRaces: 0,
    wins: 0,
    championshipPoints: 0,
    rankingPoints: 0,
    league: 'bronze',
    rushCoins: 0,
    rushPoints: 0,
  });

  try {
    await setDoc(doc(db, 'users', uid), buildFirestoreUserFields(fresh, true));
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, userPath);
  }

  if (!privExists) {
    try {
      await setDoc(
        doc(db, 'users', uid, 'private', 'info'),
        buildFirestorePrivateFields(fresh, email)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, privatePath);
    }
  }

  return serverProfile
    ? normalizeProfile({ ...fresh, ...serverProfile, authProvider: 'firebase', photoURL })
    : fresh;
}

export async function saveFirebaseProfile(profile: UserProfile): Promise<void> {
  const user = auth.currentUser;
  if (!user || profile.authProvider !== 'firebase') return;

  const uid = user.uid;
  const userPath = `users/${uid}`;
  const privatePath = `users/${uid}/private/info`;

  try {
    await updateDoc(doc(db, 'users', uid), buildFirestoreUserFields(profile, false));
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  try {
    const privRef = doc(db, 'users', uid, 'private', 'info');
    const privPayload = buildFirestorePrivateFields(profile, user.email || profile.email || '');
    const privSnap = await getDoc(privRef);
    if (privSnap.exists()) {
      await updateDoc(privRef, privPayload);
    } else {
      await setDoc(privRef, {
        ...privPayload,
        rushCoins: 0,
        rushPoints: 0,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, privatePath);
  }
}

export async function recordFirebaseRace(
  profile: UserProfile,
  result: RaceResultSummary
): Promise<void> {
  const user = auth.currentUser;
  if (!user || profile.authProvider !== 'firebase') return;

  const uid = user.uid;
  const raceId = result.id.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 120) || `race_${Date.now()}`;

  try {
    await setDoc(doc(db, 'races', raceId), {
      ownerId: uid,
      mode: result.mode,
      trackId: result.trackId || 'apex-international',
      carId: result.carId,
      challengeTitle: (result.challengeTitle || 'Race').slice(0, 160),
      playerPosition: Math.min(8, Math.max(1, Math.round(result.playerPosition))),
      averageWpm: Math.min(220, Math.max(0, Math.round(result.averageWpm))),
      highestWpm: Math.min(220, Math.max(0, Math.round(result.highestWpm))),
      finalAccuracy: Math.min(100, Math.max(0, Math.round(result.finalAccuracy * 10) / 10)),
      totalRaceTimeSec: Math.min(3600, Math.max(0.5, Math.round(result.totalRaceTimeSec * 100) / 100)),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `races/${raceId}`);
  }

  const perfScore = Math.min(
    250,
    Math.round(profile.bestWpm * ((profile.bestAccuracy || profile.averageAccuracy || 100) / 100) * 10) / 10
  );
  const safeUsername = (profile.username.trim() || 'Racer').slice(0, 24);
  const titleDef =
    COSMETIC_PRODUCT_MAP[profile.inventory?.equippedTitleId || 'title-rookie-driver'] ||
    REWARD_ITEM_MAP[profile.inventory?.equippedTitleId || 'title-rookie-driver'];

  try {
    // Public leaderboard document contains ZERO PII (no email, friends, or wallet)
    await setDoc(doc(db, 'leaderboard', uid), {
      uid,
      username: safeUsername.length >= 2 ? safeUsername : 'Racer',
      countryCode: (profile.countryCode || 'US').toUpperCase().slice(0, 6),
      carId: profile.selectedCarId,
      league: profile.league || 'bronze',
      rankingPoints: Math.min(100000, Math.max(0, Math.round(profile.rankingPoints || 0))),
      highestWpm: Math.min(220, Math.max(0, Math.round(profile.bestWpm))),
      averageWpm: Math.min(220, Math.max(0, Math.round(profile.averageWpm))),
      highestAccuracy: Math.min(100, Math.max(0, Math.round((profile.bestAccuracy || profile.averageAccuracy) * 10) / 10)),
      wins: Math.min(100000, Math.max(0, profile.wins)),
      onlineWins: Math.min(100000, Math.max(0, profile.onlineWins || 0)),
      onlineRaces: Math.min(100000, Math.max(0, profile.onlineRaces || 0)),
      totalRaces: Math.min(100000, Math.max(0, profile.totalRaces)),
      championshipPoints: Math.min(500000, Math.max(0, profile.championshipPoints)),
      bestPerformanceScore: perfScore,
      weeklyWpm: Math.min(220, Math.max(0, Math.round(profile.bestWpm))),
      weeklyRp: Math.min(100000, Math.max(0, Math.round(profile.rankingPoints || 0))),
      monthlyWpm: Math.min(220, Math.max(0, Math.round(profile.bestWpm))),
      monthlyRp: Math.min(100000, Math.max(0, Math.round(profile.rankingPoints || 0))),
      currentStreak: Math.min(10000, Math.max(0, profile.streak?.currentStreak || 0)),
      equippedTitle: (titleDef?.name || 'Circuit Driver').slice(0, 48),
      equippedFrameId: (profile.inventory?.equippedFrameId || 'frame-slate-steel').slice(0, 48),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `leaderboard/${uid}`);
  }

  await saveFirebaseProfile(profile);
}

export async function fetchFirebaseLeaderboard(): Promise<LeaderboardEntry[]> {
  try {
    const q = query(
      collection(db, 'leaderboard'),
      where('totalRaces', '>=', 0),
      orderBy('totalRaces', 'desc'),
      limit(50)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        username: String(data.username || 'Driver'),
        countryCode: String(data.countryCode || 'US'),
        carId: (data.carId as CarModelId) || 'apex-gtr',
        league: (data.league as LeaderboardEntry['league']) || 'bronze',
        rankingPoints: Number(data.rankingPoints || 0),
        highestWpm: Number(data.highestWpm || 0),
        averageWpm: Number(data.averageWpm || 0),
        highestAccuracy: Number(data.highestAccuracy || 100),
        wins: Number(data.wins || 0),
        onlineWins: Number(data.onlineWins || 0),
        onlineRaces: Number(data.onlineRaces || 0),
        totalRaces: Number(data.totalRaces || 0),
        championshipPoints: Number(data.championshipPoints || 0),
        bestPerformanceScore: Number(data.bestPerformanceScore || 0),
        weeklyWpm: Number(data.weeklyWpm || 0),
        weeklyRp: Number(data.weeklyRp || 0),
        monthlyWpm: Number(data.monthlyWpm || 0),
        monthlyRp: Number(data.monthlyRp || 0),
        currentStreak: Number(data.currentStreak || 0),
        verified: true,
        updatedAt: new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function fetchFirebaseAnnouncements(includeInactive = false): Promise<AnnouncementItem[]> {
  try {
    const q = includeInactive
      ? query(collection(db, 'announcements'), limit(20))
      : query(collection(db, 'announcements'), where('active', '==', true), limit(10));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || ''),
        message: String(data.message || ''),
        active: Boolean(data.active),
        createdAt: new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function createFirebaseAnnouncement(title: string, message: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = `ann_${Date.now()}`;
  try {
    await setDoc(doc(db, 'announcements', id), {
      title: title.trim().slice(0, 80),
      message: message.trim().slice(0, 240),
      active: true,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `announcements/${id}`);
  }
}

export async function deleteFirebaseAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `announcements/${id}`);
  }
}

export async function fetchFirebaseCustomChallenges(): Promise<TypingChallenge[]> {
  try {
    const q = query(
      collection(db, 'customChallenges'),
      where('difficulty', 'in', ['beginner', 'intermediate', 'advanced']),
      limit(40)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        title: String(data.title || 'Custom Challenge'),
        text: String(data.text || ''),
        category: (data.category as TypingChallenge['category']) || 'Practice',
        difficulty: (data.difficulty as PracticeDifficulty) || 'intermediate',
        source: 'TYPE RUSH Admin Edition',
        publishedAt: new Date().toISOString().slice(0, 10),
        isLiveNews: false,
      };
    });
  } catch {
    return [];
  }
}

export async function createFirebaseCustomChallenge(payload: {
  title: string;
  text: string;
  category: string;
  difficulty: PracticeDifficulty;
}): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = `chal_${Date.now()}`;
  try {
    await setDoc(doc(db, 'customChallenges', id), {
      title: payload.title.trim().slice(0, 100),
      text: payload.text.trim().slice(0, 480),
      category: payload.category.trim().slice(0, 40) || 'Practice',
      difficulty: payload.difficulty,
      createdBy: uid,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `customChallenges/${id}`);
  }
}

export async function deleteFirebaseCustomChallenge(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customChallenges', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `customChallenges/${id}`);
  }
}

export async function submitFirebaseReport(targetUsername: string, reason: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = `rep_${Date.now()}`;
  try {
    await setDoc(doc(db, 'reports', id), {
      reporterId: uid,
      targetUsername: targetUsername.trim().slice(0, 24),
      reason: reason.trim().slice(0, 240),
      status: 'open',
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `reports/${id}`);
  }
}

export async function fetchFirebaseReports(): Promise<PlayerReportItem[]> {
  try {
    const q = query(collection(db, 'reports'), limit(40));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        reporterId: String(data.reporterId || ''),
        targetUsername: String(data.targetUsername || ''),
        reason: String(data.reason || ''),
        status: (data.status as PlayerReportItem['status']) || 'open',
        createdAt: new Date().toISOString(),
      };
    });
  } catch {
    return [];
  }
}

export async function resolveFirebaseReport(
  id: string,
  status: 'resolved' | 'dismissed'
): Promise<void> {
  try {
    await updateDoc(doc(db, 'reports', id), { status });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `reports/${id}`);
  }
}
