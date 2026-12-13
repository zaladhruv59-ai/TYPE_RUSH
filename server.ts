import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import type {
  AdminConfigState,
  AnnouncementItem,
  CarModelId,
  LeaderboardEntry,
  MultiplayerParticipant,
  MultiplayerRoomState,
  NewsCategory,
  RaceResultSummary,
  TrackId,
  TypingChallenge,
  UserProfile,
} from './src/types/game.ts';
import { CACHED_NEWS_CHALLENGES, PRACTICE_PARAGRAPHS } from './src/data/paragraphs.ts';
import { computeTypingPerformance } from './src/engine/racePhysics.ts';
import {
  applyVerifiedSessionProgression,
  createDefaultInventory,
  createDefaultStreak,
  DEFAULT_OWNED_ITEM_IDS,
  equipCosmeticReward,
  getLeagueProgress,
  purchaseCosmeticReward,
  rankLeaderboardEntries,
  REWARD_ITEM_MAP,
  sanitizeTimezone,
  validatePracticeSubmission,
  validateRaceSubmission,
  type LeaderboardBoardId,
} from './src/engine/progressionEngine.ts';
import {
  COSMETIC_PRODUCT_MAP,
  DEFAULT_CAR_LOADOUT,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
} from './src/data/cosmetics.ts';
import { syncCompetitiveStateToSupabase } from './src/server/supabaseSync.ts';

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(process.cwd(), '.data');
const DB_FILE = path.join(DATA_DIR, 'typerush-db.json');
const BOOTSTRAPPED_ADMIN_EMAIL = 'zaladhruv59@gmail.com';
const VALID_CAR_IDS: CarModelId[] = ['apex-gtr', 'stratos-f10', 'valkyrie-lmp', 'zenith-gt0'];
const FIREBASE_CERTS_URL =
  'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com';

function loadFirebaseProjectId(): string {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (fs.existsSync(cfgPath)) {
      const cfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as { projectId?: string };
      if (typeof cfg.projectId === 'string' && cfg.projectId.trim()) {
        return cfg.projectId.trim();
      }
    }
  } catch {
    // ignore
  }
  return '';
}

const FIREBASE_PROJECT_ID = loadFirebaseProjectId();

let cachedFirebaseCerts: { certs: Record<string, string>; expiresAtMs: number } | null = null;

async function getFirebasePublicCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedFirebaseCerts && now < cachedFirebaseCerts.expiresAtMs) {
    return cachedFirebaseCerts.certs;
  }
  const res = await fetch(FIREBASE_CERTS_URL);
  if (!res.ok) {
    throw new Error('Unable to retrieve Google Firebase signing certificates.');
  }
  const certs = (await res.json()) as Record<string, string>;
  const cacheControl = res.headers.get('cache-control') || '';
  const maxAgeMatch = cacheControl.match(/max-age=(\d+)/i);
  const ttlSec = maxAgeMatch ? Math.max(60, Math.min(86400, Number(maxAgeMatch[1]))) : 3600;
  cachedFirebaseCerts = { certs, expiresAtMs: now + ttlSec * 1000 };
  return certs;
}

interface VerifiedFirebaseIdentity {
  uid: string;
  email: string;
  name: string;
  picture?: string;
  emailVerified: boolean;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const padded = segment.replace(/-/g, '+').replace(/_/g, '/');
    const json = Buffer.from(padded, 'base64').toString('utf-8');
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseIdentity | null> {
  if (!FIREBASE_PROJECT_ID || !idToken || idToken.length > 8192) return null;
  const parts = idToken.split('.');
  if (parts.length !== 3) return null;
  const [headerB64, payloadB64, sigB64] = parts;

  const header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerB64);
  const payload = decodeBase64UrlJson<{
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
    picture?: string;
  }>(payloadB64);

  if (!header || !payload) return null;
  if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;
  if (payload.aud !== FIREBASE_PROJECT_ID) return null;
  if (payload.iss !== `https://securetoken.google.com/${FIREBASE_PROJECT_ID}`) return null;
  if (typeof payload.sub !== 'string' || !/^[a-zA-Z0-9_-]{4,128}$/.test(payload.sub)) return null;

  const nowSec = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) return null;
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) return null;
  if (payload.email_verified !== true || typeof payload.email !== 'string' || !payload.email.includes('@')) {
    return null;
  }

  try {
    const certs = await getFirebasePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const signatureBuf = Buffer.from(sigB64.replace(/-/g, '+').replace(/_/g, '/'), 'base64');
    if (!verifier.verify(certPem, signatureBuf)) return null;

    return {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase().slice(0, 160),
      name: typeof payload.name === 'string' ? payload.name : 'Racer',
      picture:
        typeof payload.picture === 'string' && /^https:\/\//i.test(payload.picture)
          ? payload.picture.slice(0, 512)
          : undefined,
      emailVerified: true,
    };
  } catch {
    return null;
  }
}

function sanitizeSafeHttpUrl(raw?: string): string | undefined {
  if (!raw || typeof raw !== 'string') return undefined;
  try {
    const parsed = new URL(raw.trim());
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // invalid URL
  }
  return undefined;
}

function createRateLimiter(maxRequests: number, windowMs: number): express.RequestHandler {
  const buckets = new Map<string, { count: number; resetAt: number }>();
  return (req, res, next) => {
    const ip = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const existing = buckets.get(ip);
    if (!existing || now > existing.resetAt) {
      buckets.set(ip, { count: 1, resetAt: now + windowMs });
      // Periodic prune to prevent unbounded memory growth
      if (buckets.size > 2000) {
        for (const [k, v] of buckets.entries()) {
          if (now > v.resetAt) buckets.delete(k);
        }
      }
      return next();
    }
    if (existing.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    existing.count += 1;
    return next();
  };
}

interface StoredAccount {
  id: string;
  email: string;
  passwordHash: string;
  salt: string;
  profile: UserProfile;
}

interface LocalDatabase {
  accounts: StoredAccount[];
  leaderboard: LeaderboardEntry[];
  cachedNews: Record<string, { fetchedAt: number; items: TypingChallenge[] }>;
  adminConfig: AdminConfigState;
  announcements: AnnouncementItem[];
}

function normalizeServerProfile(raw: Partial<UserProfile>, fallbackId: string, fallbackUsername: string): UserProfile {
  const tz = sanitizeTimezone(raw.timezone || raw.streak?.timezone || 'UTC');
  return {
    id: raw.id || fallbackId,
    isGuest: false,
    authProvider: raw.authProvider || 'local',
    isAdmin: Boolean(raw.isAdmin),
    username: raw.username || fallbackUsername,
    email: raw.email,
    bio: raw.bio || 'TYPE RUSH Championship Contender',
    countryCode: (raw.countryCode || 'US').toUpperCase().slice(0, 6),
    timezone: tz,
    avatarColor: raw.avatarColor || '#FF6B2C',
    selectedCarId: raw.selectedCarId || 'apex-gtr',
    selectedTrackId: raw.selectedTrackId || 'apex-international',
    carColors: {
      'apex-gtr': '#FF6B2C',
      'stratos-f10': '#D92B2B',
      'valkyrie-lmp': '#1F6FEB',
      'zenith-gt0': '#EAB308',
      ...(raw.carColors || {}),
    },
    carDecals: {
      'apex-gtr': 'none',
      'stratos-f10': 'none',
      'valkyrie-lmp': 'none',
      'zenith-gt0': 'none',
      ...(raw.carDecals || {}),
    },
    carWheels: {
      'apex-gtr': 'alloy-silver',
      'stratos-f10': 'satin-black',
      'valkyrie-lmp': 'championship-gold',
      'zenith-gt0': 'carbon-orange',
      ...(raw.carWheels || {}),
    },
    unlockedCars: Array.isArray(raw.unlockedCars) && raw.unlockedCars.length
      ? raw.unlockedCars
      : ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'],
    unlockedDecals: Array.isArray(raw.unlockedDecals) && raw.unlockedDecals.length
      ? raw.unlockedDecals
      : ['none'],
    completedDailyDates: Array.isArray(raw.completedDailyDates) ? raw.completedDailyDates : [],
    friends: Array.isArray(raw.friends) ? raw.friends : [],
    totalRaces: Number(raw.totalRaces || 0),
    onlineRaces: Number(raw.onlineRaces || 0),
    onlineWins: Number(raw.onlineWins || 0),
    wins: Number(raw.wins || 0),
    consecutiveWins: Number(raw.consecutiveWins || 0),
    championshipPoints: Number(raw.championshipPoints || 0),
    rankingPoints: Math.max(0, Number(raw.rankingPoints || 0)),
    league: raw.league || 'bronze',
    demotionShield: Math.max(0, Number(raw.demotionShield || 0)),
    leagueHistory: Array.isArray(raw.leagueHistory) ? raw.leagueHistory : [],
    bestWpm: Number(raw.bestWpm || 0),
    averageWpm: Number(raw.averageWpm || 0),
    bestAccuracy: Number(raw.bestAccuracy ?? raw.averageAccuracy ?? 100),
    averageAccuracy: Number(raw.averageAccuracy ?? 100),
    accurateRacesCount: Number(raw.accurateRacesCount || 0),
    totalTypingTimeSec: Number(raw.totalTypingTimeSec || 0),
    newsRacesCompleted: Number(raw.newsRacesCompleted || 0),
    practiceBestWpm: Number(raw.practiceBestWpm || 0),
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
    createdAt: raw.createdAt || new Date().toISOString(),
  };
}

function buildLeaderboardEntryFromProfile(p: UserProfile, prev?: LeaderboardEntry): LeaderboardEntry {
  const titleDef =
    COSMETIC_PRODUCT_MAP[p.inventory?.equippedTitleId || 'title-rookie-driver'] ||
    REWARD_ITEM_MAP[p.inventory?.equippedTitleId || 'title-rookie-driver'];
  const bestPerf = Math.round(p.bestWpm * ((p.bestAccuracy || p.averageAccuracy || 100) / 100) * 10) / 10;
  return {
    id: p.id,
    username: p.username,
    countryCode: p.countryCode || 'US',
    carId: p.selectedCarId,
    league: p.league || 'bronze',
    rankingPoints: Math.max(0, p.rankingPoints || 0),
    highestWpm: Math.max(prev?.highestWpm || 0, p.bestWpm || 0),
    averageWpm: p.averageWpm || 0,
    highestAccuracy: Math.max(prev?.highestAccuracy || 0, p.bestAccuracy || p.averageAccuracy || 0),
    wins: p.wins || 0,
    onlineWins: p.onlineWins || 0,
    onlineRaces: p.onlineRaces || 0,
    totalRaces: p.totalRaces || 0,
    championshipPoints: p.championshipPoints || 0,
    bestPerformanceScore: Math.max(prev?.bestPerformanceScore || 0, bestPerf),
    weeklyWpm: Math.max(prev?.weeklyWpm || 0, p.raceHistory[0]?.averageWpm || p.bestWpm || 0),
    weeklyRp: Math.max(prev?.weeklyRp || 0, p.rankingPoints || 0),
    monthlyWpm: Math.max(prev?.monthlyWpm || 0, p.bestWpm || 0),
    monthlyRp: Math.max(prev?.monthlyRp || 0, p.rankingPoints || 0),
    currentStreak: p.streak?.currentStreak || 0,
    equippedTitle: titleDef?.name || 'Circuit Driver',
    equippedFrameId: p.inventory?.equippedFrameId || 'frame-slate-steel',
    verified: true,
    updatedAt: new Date().toISOString(),
  };
}

function upsertLeaderboardForProfile(dbRef: LocalDatabase, p: UserProfile): LeaderboardEntry {
  const existingIdx = dbRef.leaderboard.findIndex((e) => e.id === p.id);
  const entry = buildLeaderboardEntryFromProfile(p, existingIdx >= 0 ? dbRef.leaderboard[existingIdx] : undefined);
  if (existingIdx >= 0) {
    dbRef.leaderboard[existingIdx] = entry;
  } else {
    dbRef.leaderboard.push(entry);
  }
  return entry;
}

function loadDb(): LocalDatabase {
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8')) as Partial<LocalDatabase>;
      const accounts = (parsed.accounts || []).map((acc) => ({
        ...acc,
        profile: normalizeServerProfile(acc.profile || {}, acc.id, acc.profile?.username || 'Driver'),
      }));
      // Strictly strip any legacy fake seed-* leaderboard records — only real registered accounts appear!
      const realLeaderboard = (parsed.leaderboard || [])
        .filter((e) => e && typeof e.id === 'string' && !e.id.startsWith('seed-'))
        .map((e) => ({
          ...e,
          countryCode: e.countryCode || 'US',
          league: e.league || 'bronze',
          rankingPoints: Number(e.rankingPoints || 0),
          onlineWins: Number(e.onlineWins || 0),
          onlineRaces: Number(e.onlineRaces || 0),
          championshipPoints: Number(e.championshipPoints || 0),
          weeklyRp: Number(e.weeklyRp || 0),
          monthlyRp: Number(e.monthlyRp || 0),
          currentStreak: Number(e.currentStreak || 0),
        }));

      const loaded: LocalDatabase = {
        accounts,
        leaderboard: realLeaderboard,
        cachedNews: parsed.cachedNews || {},
        adminConfig: parsed.adminConfig || { disabledTracks: [], disabledCars: [] },
        announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
      };
      // Ensure every registered account has a real leaderboard entry
      for (const acc of loaded.accounts) {
        if (!loaded.leaderboard.some((e) => e.id === acc.id)) {
          loaded.leaderboard.push(buildLeaderboardEntryFromProfile(acc.profile));
        }
      }
      return loaded;
    }
  } catch {
    // Fallback to clean empty DB (zero fake leaderboard entries)
  }
  return {
    accounts: [],
    leaderboard: [],
    cachedNews: {},
    adminConfig: { disabledTracks: [], disabledCars: [] },
    announcements: [],
  };
}

function saveDb(db: LocalDatabase) {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
  } catch (err) {
    console.error('Failed to persist local DB:', err);
  }
}

const db = loadDb();
const sessions = new Map<string, string>(); // token -> accountId
const verifiedOnlineTokens = new Map<string, { roomCode: string; expiresAt: number }>();

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 32).toString('hex');
}

function sanitizeUsername(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9._-\s]/g, '').slice(0, 22);
}

// === LIVE RSS NEWS FETCHER WITH ATTRIBUTION & GRACEFUL CACHED FALLBACK ===
const RSS_FEEDS: Record<NewsCategory, { url: string; source: string }> = {
  'World News': { url: 'https://feeds.bbci.co.uk/news/world/rss.xml', source: 'BBC News World' },
  Technology: { url: 'https://feeds.bbci.co.uk/news/technology/rss.xml', source: 'BBC Technology' },
  'Artificial Intelligence': { url: 'https://www.technologyreview.com/topic/artificial-intelligence/feed', source: 'MIT Technology Review' },
  Sports: { url: 'https://feeds.bbci.co.uk/sport/rss.xml', source: 'BBC Sport' },
  Science: { url: 'https://feeds.bbci.co.uk/news/science_and_environment/rss.xml', source: 'BBC Science' },
  Business: { url: 'https://feeds.bbci.co.uk/news/business/rss.xml', source: 'BBC Business' },
  Entertainment: { url: 'https://feeds.bbci.co.uk/news/entertainment_and_arts/rss.xml', source: 'BBC Entertainment' },
};

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseRssItems(xml: string, category: NewsCategory, source: string): TypingChallenge[] {
  const items: TypingChallenge[] = [];
  const seenTitles = new Set<string>();
  const seenUrls = new Set<string>();
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) || [];

  for (let i = 0; i < Math.min(16, itemMatches.length) && items.length < 8; i++) {
    const block = itemMatches[i];
    const titleMatch = block.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    const descMatch = block.match(/<description[^>]*>([\s\S]*?)<\/description>/i);
    const dateMatch = block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i);
    const linkMatch = block.match(/<link[^>]*>([\s\S]*?)<\/link>/i);

    const title = titleMatch ? decodeXmlEntities(titleMatch[1]) : '';
    const desc = descMatch ? decodeXmlEntities(descMatch[1]) : '';
    const pubRaw = dateMatch ? decodeXmlEntities(dateMatch[1]) : new Date().toISOString();
    const url = linkMatch ? sanitizeSafeHttpUrl(decodeXmlEntities(linkMatch[1])) : undefined;

    if (!title || title.length < 16) continue;
    const normTitle = title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    if (seenTitles.has(normTitle)) continue;
    if (url && seenUrls.has(url)) continue;

    const combined = desc && desc.length > 35 && !desc.toLowerCase().startsWith(title.toLowerCase().slice(0, 20))
      ? `${title}. ${desc}`
      : `${title}. Correspondents report ongoing developments as international observers track the immediate impact across the sector.`;

    const cleanParagraph = combined
      .replace(/[^\x20-\x7E]/g, '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 320);

    if (cleanParagraph.length < 85) continue;

    let formattedDate = new Date().toISOString().slice(0, 10);
    const parsedDate = Date.parse(pubRaw);
    if (!Number.isNaN(parsedDate)) {
      formattedDate = new Date(parsedDate).toISOString().slice(0, 10);
    }

    seenTitles.add(normTitle);
    if (url) seenUrls.add(url);

    items.push({
      id: `live-${category.toLowerCase().replace(/\s+/g, '-')}-${i}-${parsedDate || i}`,
      title,
      text: cleanParagraph.endsWith('.') || cleanParagraph.endsWith('?') || cleanParagraph.endsWith('!')
        ? cleanParagraph
        : `${cleanParagraph}.`,
      category,
      difficulty: cleanParagraph.length > 220 ? 'advanced' : cleanParagraph.length > 150 ? 'intermediate' : 'beginner',
      source,
      publishedAt: formattedDate,
      url,
      isLiveNews: true,
      isCached: false,
    });
  }

  return items;
}

async function fetchNewsCategory(category: NewsCategory): Promise<{ items: TypingChallenge[]; live: boolean }> {
  const cached = db.cachedNews[category];
  const now = Date.now();
  // Return recent live cache if under 12 minutes old
  if (cached && now - cached.fetchedAt < 12 * 60 * 1000 && cached.items.length > 0) {
    return { items: cached.items, live: cached.items.some((x) => x.isLiveNews) };
  }

  const feed = RSS_FEEDS[category];
  if (feed) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 4000);
      const res = await fetch(feed.url, {
        signal: controller.signal,
        headers: { 'User-Agent': 'TYPE-RUSH-News-Reader/1.0' },
      });
      clearTimeout(timeout);
      if (res.ok) {
        const xml = await res.text();
        const parsed = parseRssItems(xml, category, feed.source);
        if (parsed.length > 0) {
          db.cachedNews[category] = { fetchedAt: now, items: parsed };
          saveDb(db);
          return { items: parsed, live: true };
        }
      }
    } catch {
      // Fall through cleanly to clearly-marked cached fallback
    }
  }

  // Fallback: previously cached items (marked cached) or static cached archive (never pretending to be live)
  if (cached && cached.items.length > 0) {
    return {
      items: cached.items.map((item) => ({ ...item, isLiveNews: false, isCached: true })),
      live: false,
    };
  }
  const fallback = CACHED_NEWS_CHALLENGES.filter((c) => c.category === category);
  return { items: fallback, live: false };
}

// === AUTHORITATIVE WEBSOCKET MULTIPLAYER SERVER ===
interface ActiveRoom {
  state: MultiplayerRoomState;
  sockets: Map<string, WebSocket>; // playerId -> ws
  submittedFinishes: Set<string>;
  countdownTimer?: NodeJS.Timeout;
  simTimer?: NodeJS.Timeout;
}

const rooms = new Map<string, ActiveRoom>();
const MAX_ROOM_PLAYERS = 8;
const DEFAULT_MP_TIME_LIMIT_SEC = 180;
const MP_PODIUM_TARGET = 3;

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function pickMultiplayerChallenge(): TypingChallenge {
  return PRACTICE_PARAGRAPHS[Math.floor(Math.random() * PRACTICE_PARAGRAPHS.length)];
}

function rankRoomPlayers(room: ActiveRoom) {
  const sorted = [...room.state.players].sort((a, b) => {
    if (a.finished && b.finished) {
      const tA = a.finishTimeSec ?? Number.POSITIVE_INFINITY;
      const tB = b.finishTimeSec ?? Number.POSITIVE_INFINITY;
      if (Math.abs(tA - tB) > 1e-4) return tA - tB;
      if (Math.abs(b.accuracy - a.accuracy) > 1e-4) return b.accuracy - a.accuracy;
      return (b.averageWpm || b.wpm) - (a.averageWpm || a.wpm);
    }
    if (a.finished) return -1;
    if (b.finished) return 1;
    if (Math.abs(b.progress - a.progress) > 1e-5) return b.progress - a.progress;
    if (Math.abs(b.distanceM - a.distanceM) > 1e-2) return b.distanceM - a.distanceM;
    if (Math.abs(b.accuracy - a.accuracy) > 1e-4) return b.accuracy - a.accuracy;
    return (b.averageWpm || b.wpm) - (a.averageWpm || a.wpm);
  });
  sorted.forEach((p, idx) => {
    p.position = idx + 1;
  });
}

function finalizeMultiplayerRoom(
  room: ActiveRoom,
  endReason: 'podium' | 'solo-finish' | 'timeout-partial' | 'timeout-none',
  timedOut: boolean
) {
  if (room.state.status === 'finished') return;
  room.state.status = 'finished';
  room.state.endReason = endReason;
  room.state.timedOut = timedOut;
  if (timedOut) {
    room.state.remainingSec = 0;
  }
  if (room.simTimer) {
    clearInterval(room.simTimer);
    room.simTimer = undefined;
  }
  // Issue a server-verified one-time online race token so RP & League updates are strictly validated
  const onlineRaceToken = crypto.randomBytes(16).toString('hex');
  verifiedOnlineTokens.set(onlineRaceToken, {
    roomCode: room.state.code,
    expiresAt: Date.now() + 5 * 60 * 1000,
  });
  broadcastRoom(room, 'room:race_finished', { onlineRaceToken });
}

function broadcastRoom(room: ActiveRoom, type: string, extra?: Record<string, unknown>) {
  rankRoomPlayers(room);
  const payload = JSON.stringify({
    type,
    room: room.state,
    serverTimeMs: Date.now(),
    ...extra,
  });
  room.sockets.forEach((ws) => {
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(payload);
    }
  });
}

function startAuthoritativeCountdown(room: ActiveRoom) {
  if (room.state.status !== 'waiting') return;
  const timeLimitSec = room.state.timeLimitSec || DEFAULT_MP_TIME_LIMIT_SEC;
  room.state.status = 'countdown';
  room.state.countdownValue = 3;
  room.state.timeLimitSec = timeLimitSec;
  room.state.remainingSec = timeLimitSec;
  room.state.timedOut = false;
  room.state.endReason = undefined;
  room.submittedFinishes.clear();

  room.state.players.forEach((p) => {
    p.wpm = 0;
    p.averageWpm = 0;
    p.highestWpm = 0;
    p.accuracy = 100;
    p.progress = 0;
    p.distanceM = 0;
    p.speedKmh = 0;
    p.finished = false;
    p.finishTimeSec = null;
  });

  broadcastRoom(room, 'room:state');

  room.countdownTimer = setInterval(() => {
    room.state.countdownValue -= 1;
    if (room.state.countdownValue > 0) {
      broadcastRoom(room, 'room:state');
    } else {
      if (room.countdownTimer) clearInterval(room.countdownTimer);
      room.state.status = 'racing';
      room.state.startedAtMs = Date.now();
      room.state.remainingSec = timeLimitSec;
      broadcastRoom(room, 'room:race_started');

      // Authoritative state broadcast, podium completion & automatic timeout loop
      room.simTimer = setInterval(() => {
        if (room.state.status !== 'racing' || !room.state.startedAtMs) {
          if (room.simTimer) clearInterval(room.simTimer);
          return;
        }
        const elapsedSec = (Date.now() - room.state.startedAtMs) / 1000;
        const remainingSec = Math.max(0, timeLimitSec - elapsedSec);
        room.state.remainingSec = Math.round(remainingSec * 10) / 10;

        const activeConnected = room.state.players.filter((p) => p.connected);
        const podiumTarget = Math.min(MP_PODIUM_TARGET, Math.max(1, activeConnected.length));
        const finishedCount = room.state.players.filter((p) => p.finished).length;

        if (activeConnected.length > 0 && finishedCount >= podiumTarget) {
          const reason = activeConnected.length === 1 ? 'solo-finish' : 'podium';
          finalizeMultiplayerRoom(room, reason, false);
          return;
        }

        if (remainingSec <= 0) {
          const reason = finishedCount === 0 ? 'timeout-none' : 'timeout-partial';
          finalizeMultiplayerRoom(room, reason, true);
          return;
        }

        broadcastRoom(room, 'room:tick');
      }, 150);
    }
  }, 1000);
}

async function bootstrap() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  const authRateLimit = createRateLimiter(45, 60 * 1000);
  const mutationRateLimit = createRateLimiter(90, 60 * 1000);
  const adminRateLimit = createRateLimiter(30, 60 * 1000);

  // Health & external configuration transparency endpoint
  app.get('/api/config/status', (_req, res) => {
    res.json({
      serverOnline: true,
      websocketEnabled: true,
      firebaseAuthEnabled: Boolean(FIREBASE_PROJECT_ID),
      supabaseConfigured: Boolean(process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY),
      newsApiConfigured: Boolean(process.env.NEWS_API_KEY),
      rssEnabled: true,
    });
  });

  // === LIVE NEWS ENDPOINT ===
  app.get('/api/news', async (req, res) => {
    const category = (req.query.category as NewsCategory) || 'World News';
    const result = await fetchNewsCategory(category);
    res.json({
      category,
      isLive: result.live,
      items: result.items,
      fetchedAt: new Date().toISOString(),
    });
  });

  // === AUTHENTICATION & PLAYER PROFILES ===
  app.post('/api/auth/register', authRateLimit, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const username = sanitizeUsername(String(req.body?.username || ''));
    const countryCode = String(req.body?.countryCode || 'US')
      .toUpperCase()
      .replace(/[^A-Z]/g, '')
      .slice(0, 6) || 'US';
    const timezone = sanitizeTimezone(String(req.body?.timezone || 'UTC'));

    if (!email || !email.includes('@')) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'Password must be at least 6 characters.' });
    }
    if (username.length < 2) {
      return res.status(400).json({ error: 'Username must be at least 2 characters.' });
    }
    if (db.accounts.some((a) => a.email === email)) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }
    if (db.accounts.some((a) => a.profile.username.toLowerCase() === username.toLowerCase())) {
      return res.status(409).json({ error: 'That username is already taken. Choose another.' });
    }

    const salt = crypto.randomBytes(16).toString('hex');
    const id = `usr_${crypto.randomBytes(8).toString('hex')}`;
    const nowIso = new Date().toISOString();

    const profile = normalizeServerProfile(
      {
        id,
        username,
        email,
        countryCode,
        timezone,
        createdAt: nowIso,
      },
      id,
      username
    );

    db.accounts.push({
      id,
      email,
      salt,
      passwordHash: hashPassword(password, salt),
      profile,
    });
    // Register player immediately into global leaderboard with Bronze 0 RP and unique rank
    upsertLeaderboardForProfile(db, profile);
    saveDb(db);

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, id);
    res.status(201).json({ token, profile });
  });

  app.post('/api/auth/login', authRateLimit, (req, res) => {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    const account = db.accounts.find((a) => a.email === email);
    if (!account || !account.passwordHash || !account.salt) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }
    const candidateHash = hashPassword(password, account.salt);
    const expectedBuf = Buffer.from(account.passwordHash, 'hex');
    const candidateBuf = Buffer.from(candidateHash, 'hex');
    if (
      expectedBuf.length !== candidateBuf.length ||
      !crypto.timingSafeEqual(expectedBuf, candidateBuf)
    ) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    account.profile = normalizeServerProfile(account.profile, account.id, account.profile.username);
    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, account.id);
    res.json({ token, profile: account.profile });
  });

  // Cryptographically verified Firebase Google Sign-In session exchange
  app.post('/api/auth/firebase', authRateLimit, async (req, res) => {
    const authHeader = String(req.headers.authorization || '');
    const idToken = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!idToken) {
      return res.status(401).json({ error: 'Missing Firebase ID token.' });
    }

    const identity = await verifyFirebaseIdToken(idToken);
    if (!identity) {
      return res.status(401).json({ error: 'Invalid or unverified Firebase authentication token.' });
    }

    const isAdmin = identity.email.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase();
    const timezone = sanitizeTimezone(String(req.body?.timezone || 'UTC'));
    const countryCode =
      String(req.body?.countryCode || 'US')
        .toUpperCase()
        .replace(/[^A-Z]/g, '')
        .slice(0, 6) || 'US';

    let account = db.accounts.find((a) => a.id === identity.uid);
    if (!account) {
      let baseUsername = sanitizeUsername(identity.name) || 'Racer';
      if (baseUsername.length < 2) baseUsername = 'Racer';
      let uniqueUsername = baseUsername;
      let suffix = 1;
      while (
        db.accounts.some(
          (a) => a.profile.username.toLowerCase() === uniqueUsername.toLowerCase()
        )
      ) {
        uniqueUsername = `${baseUsername.slice(0, 18)}${suffix}`;
        suffix += 1;
      }

      const freshProfile = normalizeServerProfile(
        {
          id: identity.uid,
          authProvider: 'firebase',
          isAdmin,
          username: uniqueUsername,
          email: identity.email,
          photoURL: identity.picture,
          countryCode,
          timezone,
          createdAt: new Date().toISOString(),
        },
        identity.uid,
        uniqueUsername
      );

      account = {
        id: identity.uid,
        email: identity.email,
        salt: '',
        passwordHash: '',
        profile: freshProfile,
      };
      db.accounts.push(account);
    } else {
      // Preserve 100% of existing progress, wallet, badges, streak, and inventory!
      account.email = identity.email;
      account.profile = normalizeServerProfile(
        {
          ...account.profile,
          authProvider: 'firebase',
          isAdmin,
          email: identity.email,
          photoURL: identity.picture || account.profile.photoURL,
        },
        account.id,
        account.profile.username
      );
    }

    upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);

    const token = crypto.randomBytes(24).toString('hex');
    sessions.set(token, account.id);
    return res.json({ token, profile: account.profile });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    if (token) sessions.delete(token);
    res.json({ ok: true });
  });

  const handleGetMe: express.RequestHandler = (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Not authenticated' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(401).json({ error: 'Account not found' });
    res.json({ profile: account.profile });
  };

  app.get('/api/auth/me', handleGetMe);
  app.get('/api/profile/me', handleGetMe);

  app.put('/api/profile', mutationRateLimit, (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Not authenticated' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(404).json({ error: 'Account not found' });

    const nextUsername = req.body?.username
      ? sanitizeUsername(String(req.body.username))
      : account.profile.username;
    if (
      nextUsername.length < 2 ||
      (nextUsername.toLowerCase() !== account.profile.username.toLowerCase() &&
        db.accounts.some(
          (a) => a.id !== account.id && a.profile.username.toLowerCase() === nextUsername.toLowerCase()
        ))
    ) {
      return res.status(409).json({ error: 'Username already taken or invalid.' });
    }

    // STRICT SECURITY WHITELIST:
    // Clients can update identity & visual preferences only.
    // Coins, points, RP, league, streaks, badges, and inventory ownership are NEVER writable here.
    const body = req.body || {};
    const nextCountry =
      typeof body.countryCode === 'string' && body.countryCode.trim().length >= 2
        ? body.countryCode.trim().toUpperCase().replace(/[^A-Z]/g, '').slice(0, 6)
        : account.profile.countryCode;
    const nextTz =
      typeof body.timezone === 'string'
        ? sanitizeTimezone(body.timezone)
        : account.profile.timezone;

    const selectedCar: CarModelId =
      typeof body.selectedCarId === 'string' &&
      VALID_CAR_IDS.includes(body.selectedCarId as CarModelId) &&
      account.profile.unlockedCars.includes(body.selectedCarId as CarModelId)
        ? (body.selectedCarId as CarModelId)
        : account.profile.selectedCarId;

    const nextPlate =
      typeof body.carLoadout?.numberPlateText === 'string'
        ? body.carLoadout.numberPlateText
            .toUpperCase()
            .replace(/[^A-Z0-9 -]/g, '')
            .trim()
            .slice(0, 10) || 'RUSH-27'
        : account.profile.carLoadout.numberPlateText;

    const nextPaintHex =
      typeof body.carLoadout?.paintHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.carLoadout.paintHex)
        ? body.carLoadout.paintHex
        : account.profile.carLoadout.paintHex;

    const nextSecondaryHex =
      typeof body.carLoadout?.secondaryHex === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.carLoadout.secondaryHex)
        ? body.carLoadout.secondaryHex
        : account.profile.carLoadout.secondaryHex;

    const nextDashCustom =
      body.dashboardCustomization && typeof body.dashboardCustomization === 'object'
        ? {
            speedometerStyle: ['dial', 'digital', 'bar'].includes(body.dashboardCustomization.speedometerStyle)
              ? body.dashboardCustomization.speedometerStyle
              : account.profile.dashboardCustomization.speedometerStyle,
            rpmBarStyle: ['segmented', 'smooth', 'minimal'].includes(body.dashboardCustomization.rpmBarStyle)
              ? body.dashboardCustomization.rpmBarStyle
              : account.profile.dashboardCustomization.rpmBarStyle,
            accentOverride:
              typeof body.dashboardCustomization.accentOverride === 'string' &&
              (body.dashboardCustomization.accentOverride === '' ||
                /^#[0-9A-Fa-f]{6}$/.test(body.dashboardCustomization.accentOverride))
                ? body.dashboardCustomization.accentOverride
                : account.profile.dashboardCustomization.accentOverride,
            animationsEnabled:
              typeof body.dashboardCustomization.animationsEnabled === 'boolean'
                ? body.dashboardCustomization.animationsEnabled
                : account.profile.dashboardCustomization.animationsEnabled,
            compactPanels:
              typeof body.dashboardCustomization.compactPanels === 'boolean'
                ? body.dashboardCustomization.compactPanels
                : account.profile.dashboardCustomization.compactPanels,
          }
        : account.profile.dashboardCustomization;

    const validWheelStyles = ['alloy-silver', 'satin-black', 'championship-gold', 'carbon-orange'];
    const nextCarColors = { ...account.profile.carColors };
    if (body.carColors && typeof body.carColors === 'object') {
      for (const cid of VALID_CAR_IDS) {
        const val = body.carColors[cid];
        if (typeof val === 'string' && /^#[0-9A-Fa-f]{6}$/.test(val)) {
          nextCarColors[cid] = val;
        }
      }
    }
    const nextCarDecals = { ...account.profile.carDecals };
    if (body.carDecals && typeof body.carDecals === 'object') {
      for (const cid of VALID_CAR_IDS) {
        const val = body.carDecals[cid];
        if (typeof val === 'string' && account.profile.unlockedDecals.includes(val as typeof nextCarDecals[typeof cid])) {
          nextCarDecals[cid] = val as typeof nextCarDecals[typeof cid];
        }
      }
    }
    const nextCarWheels = { ...account.profile.carWheels };
    if (body.carWheels && typeof body.carWheels === 'object') {
      for (const cid of VALID_CAR_IDS) {
        const val = body.carWheels[cid];
        if (typeof val === 'string' && validWheelStyles.includes(val)) {
          nextCarWheels[cid] = val as typeof nextCarWheels[typeof cid];
        }
      }
    }

    account.profile = {
      ...account.profile,
      username: nextUsername,
      bio: typeof body.bio === 'string' ? body.bio.slice(0, 160) : account.profile.bio,
      countryCode: nextCountry,
      timezone: nextTz,
      streak: {
        ...account.profile.streak,
        timezone: nextTz,
      },
      avatarColor:
        typeof body.avatarColor === 'string' && /^#[0-9A-Fa-f]{6}$/.test(body.avatarColor)
          ? body.avatarColor
          : account.profile.avatarColor,
      selectedCarId: selectedCar,
      selectedTrackId:
        typeof body.selectedTrackId === 'string' &&
        [
          'apex-international',
          'modern-city',
          'mountain-road',
          'coastal-speedring',
          'desert-highway',
          'night-city',
        ].includes(body.selectedTrackId)
          ? (body.selectedTrackId as TrackId)
          : account.profile.selectedTrackId,
      carColors: nextCarColors,
      carDecals: nextCarDecals,
      carWheels: nextCarWheels,
      carLoadout: {
        ...account.profile.carLoadout,
        paintHex: nextPaintHex,
        secondaryHex: nextSecondaryHex,
        decalId: nextCarDecals[selectedCar] || account.profile.carLoadout.decalId,
        wheelStyle: nextCarWheels[selectedCar] || account.profile.carLoadout.wheelStyle,
        numberPlateText: nextPlate,
      },
      dashboardCustomization: nextDashCustom,
      friends: Array.isArray(body.friends)
        ? body.friends
            .filter((f: unknown): f is string => typeof f === 'string')
            .map((f: string) => sanitizeUsername(f).slice(0, 24))
            .filter((f: string) => f.length >= 2)
            .slice(0, 100)
        : account.profile.friends,
    };

    const lbEntry = upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);
    void syncCompetitiveStateToSupabase({ profile: account.profile, leaderboardEntry: lbEntry });
    res.json({ profile: account.profile });
  });

  // === VERIFIED RACE SUBMISSION, PROGRESSION, STREAKS, BADGES & LEADERBOARD ===
  app.post('/api/races', mutationRateLimit, (req, res) => {
    const body = req.body as RaceResultSummary & {
      championshipPointsAwarded?: number;
      onlineRaceToken?: string;
    };
    const validation = validateRaceSubmission({
      averageWpm: Number(body?.averageWpm),
      highestWpm: Number(body?.highestWpm),
      finalAccuracy: Number(body?.finalAccuracy),
      totalRaceTimeSec: Number(body?.totalRaceTimeSec),
      correctChars: Number(body?.correctChars || 0),
      incorrectChars: Number(body?.incorrectChars || 0),
      playerPosition: Number(body?.playerPosition || 1),
    });
    if (!validation.valid) {
      return res.status(400).json({ error: validation.reason || 'Invalid race result payload.' });
    }

    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    const account = accountId ? db.accounts.find((a) => a.id === accountId) : null;

    if (!account) {
      return res.json({ saved: false, verified: false });
    }

    // Idempotent deduplication by race ID prevents duplicate coins/points/RP
    if (account.profile.raceHistory.some((r) => r.id === body.id)) {
      return res.json({
        saved: true,
        verified: true,
        duplicate: true,
        profile: account.profile,
        revealEvents: [],
      });
    }

    // Verify online multiplayer token before applying official RP/League changes
    let verifiedOnlineRace = false;
    if (body.mode === 'multiplayer' && typeof body.onlineRaceToken === 'string') {
      const record = verifiedOnlineTokens.get(body.onlineRaceToken);
      if (record && record.expiresAt >= Date.now()) {
        verifiedOnlineRace = true;
        verifiedOnlineTokens.delete(body.onlineRaceToken);
      }
    }

    const champAward = Math.min(25, Math.max(0, Number(body.championshipPointsAwarded || 0)));
    const outcome = applyVerifiedSessionProgression({
      profile: account.profile,
      sessionKind: 'race',
      raceResult: body,
      verifiedOnlineRace,
      serverNowMs: Date.now(),
      championshipPointsAwarded: champAward,
    });

    account.profile = outcome.updatedProfile;
    const lbEntry = upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);

    void syncCompetitiveStateToSupabase({
      profile: account.profile,
      leaderboardEntry: lbEntry,
      newBadges: outcome.newlyUnlockedBadges.map((b) => b.id),
      newStreakMilestones: outcome.streakEval.newlyUnlockedMilestones.map((m) => ({
        days: m.days,
        coins: m.coins,
        badgeId: m.badgeId,
        rewardItemId: m.rewardItemId,
      })),
      newTransactions: outcome.newTransactions,
      leagueEvent: outcome.rpOutcome?.historyEntry || null,
    });

    return res.json({
      saved: true,
      verified: true,
      profile: account.profile,
      rpOutcome: outcome.rpOutcome,
      newlyUnlockedBadges: outcome.newlyUnlockedBadges,
      coinsEarnedTotal: outcome.coinsEarnedTotal,
      pointsEarnedTotal: outcome.pointsEarnedTotal,
      streakEval: outcome.streakEval,
      revealEvents: outcome.revealEvents,
    });
  });

  // === VERIFIED PRACTICE & 60s DAILY STREAK SESSION SUBMISSION ===
  app.post('/api/practice/complete', mutationRateLimit, (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Sign in to record verified streak sessions.' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(404).json({ error: 'Account not found.' });

    const payload = {
      id: String(req.body?.id || `prac_${Date.now()}`),
      averageWpm: Number(req.body?.averageWpm || 0),
      highestWpm: Number(req.body?.highestWpm || req.body?.averageWpm || 0),
      accuracy: Number(req.body?.accuracy || 0),
      durationSec: Number(req.body?.durationSec || 0),
      correctChars: Number(req.body?.correctChars || 0),
      incorrectChars: Number(req.body?.incorrectChars || 0),
      totalWordsTyped: Number(req.body?.totalWordsTyped || 0),
      title: String(req.body?.title || 'Typing Practice').slice(0, 120),
    };

    const validation = validatePracticeSubmission(payload);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.reason || 'Invalid practice session.' });
    }

    const outcome = applyVerifiedSessionProgression({
      profile: account.profile,
      sessionKind: 'practice',
      practiceData: payload,
      serverNowMs: Date.now(),
    });

    account.profile = outcome.updatedProfile;
    const lbEntry = upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);

    void syncCompetitiveStateToSupabase({
      profile: account.profile,
      leaderboardEntry: lbEntry,
      newBadges: outcome.newlyUnlockedBadges.map((b) => b.id),
      newStreakMilestones: outcome.streakEval.newlyUnlockedMilestones.map((m) => ({
        days: m.days,
        coins: m.coins,
        badgeId: m.badgeId,
        rewardItemId: m.rewardItemId,
      })),
      newTransactions: outcome.newTransactions,
    });

    res.json({
      verified: true,
      profile: account.profile,
      coinsEarnedTotal: outcome.coinsEarnedTotal,
      pointsEarnedTotal: outcome.pointsEarnedTotal,
      streakEval: outcome.streakEval,
      newlyUnlockedBadges: outcome.newlyUnlockedBadges,
      revealEvents: outcome.revealEvents,
    });
  });

  // === VIRTUAL COSMETIC SHOP PURCHASE & EQUIP (SERVER-VALIDATED · ZERO PAY-TO-WIN) ===
  app.post('/api/rewards/purchase', mutationRateLimit, (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Sign in to unlock cosmetic items.' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(404).json({ error: 'Account not found.' });

    const itemId = String(req.body?.itemId || '').trim();
    const result = purchaseCosmeticReward({
      profile: account.profile,
      itemId,
      serverNowMs: Date.now(),
    });
    if (!result.ok || !result.updatedProfile) {
      return res.status(400).json({ error: result.error || 'Could not unlock item.' });
    }

    account.profile = result.updatedProfile;
    const lbEntry = upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);

    void syncCompetitiveStateToSupabase({
      profile: account.profile,
      leaderboardEntry: lbEntry,
      newTransactions: result.transaction ? [result.transaction] : [],
    });

    res.json({
      ok: true,
      profile: account.profile,
      transaction: result.transaction,
      revealEvent: result.revealEvent,
    });
  });

  app.post('/api/rewards/equip', mutationRateLimit, (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Sign in to equip cosmetic items.' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(404).json({ error: 'Account not found.' });

    const itemId = String(req.body?.itemId || '').trim();
    const result = equipCosmeticReward({
      profile: account.profile,
      itemId,
    });
    if (!result.ok || !result.updatedProfile) {
      return res.status(400).json({ error: result.error || 'Could not equip item.' });
    }

    account.profile = result.updatedProfile;
    const lbEntry = upsertLeaderboardForProfile(db, account.profile);
    saveDb(db);

    void syncCompetitiveStateToSupabase({
      profile: account.profile,
      leaderboardEntry: lbEntry,
    });

    res.json({ ok: true, profile: account.profile });
  });

  // === MULTI-BOARD LEADERBOARDS (STRICT UNIQUE 1..N RANKS · ZERO FAKE SEED DATA) ===
  app.get('/api/leaderboard', (req, res) => {
    const allowedBoards: LeaderboardBoardId[] = [
      'global',
      'weekly',
      'monthly',
      'friends',
      'country',
      'online',
      'bestWpm',
      'accuracy',
      'wins',
    ];
    const requested = String(req.query.board || 'global') as LeaderboardBoardId;
    const board: LeaderboardBoardId = allowedBoards.includes(requested) ? requested : 'global';
    const countryCode = typeof req.query.country === 'string' ? req.query.country : undefined;

    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    const account = accountId ? db.accounts.find((a) => a.id === accountId) : null;

    const ranked = rankLeaderboardEntries({
      entries: db.leaderboard,
      board,
      countryCode,
      friendNames: account?.profile.friends || [],
      currentUserId: account?.id,
    });
    res.json({ board, entries: ranked });
  });

  app.get('/api/rankings/me', (req, res) => {
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    const accountId = sessions.get(token);
    if (!accountId) return res.status(401).json({ error: 'Not authenticated' });
    const account = db.accounts.find((a) => a.id === accountId);
    if (!account) return res.status(404).json({ error: 'Account not found' });

    const p = account.profile;
    const globalBoard = rankLeaderboardEntries({ entries: db.leaderboard, board: 'global' });
    const onlineBoard = rankLeaderboardEntries({ entries: db.leaderboard, board: 'online' });
    const countryBoard = rankLeaderboardEntries({
      entries: db.leaderboard,
      board: 'country',
      countryCode: p.countryCode,
    });

    res.json({
      globalRank: globalBoard.find((e) => e.id === p.id)?.rank ?? null,
      totalPlayers: globalBoard.length,
      onlineRank: onlineBoard.find((e) => e.id === p.id)?.rank ?? null,
      onlinePlayers: onlineBoard.length,
      countryRank: countryBoard.find((e) => e.id === p.id)?.rank ?? null,
      countryPlayers: countryBoard.length,
      countryCode: p.countryCode,
      leagueProgress: getLeagueProgress(p.rankingPoints, p.league),
      demotionShield: p.demotionShield,
      leagueHistory: p.leagueHistory,
    });
  });

  // === ADMIN CONFIG & ANNOUNCEMENTS (READ PUBLIC, MUTATIONS SERVER-VERIFIED) ===
  const verifyServerAdmin = (req: express.Request): boolean => {
    // 1. Verified Firebase Admin Bearer session (derived cryptographically from Google ID token)
    const token = String(req.headers.authorization || '').replace('Bearer ', '').trim();
    if (token) {
      const accountId = sessions.get(token);
      if (accountId) {
        const account = db.accounts.find((a) => a.id === accountId);
        if (
          account &&
          account.profile.authProvider === 'firebase' &&
          account.profile.isAdmin === true
        ) {
          return true;
        }
      }
    }
    // 2. Optional server-side ADMIN_PASSCODE header (timing-safe comparison)
    const expected = process.env.ADMIN_PASSCODE || '';
    const provided = String(req.headers['x-admin-passcode'] || '');
    if (!expected || !provided || expected.length !== provided.length) return false;
    try {
      return crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
    } catch {
      return false;
    }
  };

  app.get('/api/admin/config', (_req, res) => {
    res.json(db.adminConfig);
  });

  app.put('/api/admin/config', adminRateLimit, (req, res) => {
    if (!verifyServerAdmin(req)) {
      return res.status(403).json({ error: 'Admin authorization required.' });
    }
    const validTracks: TrackId[] = [
      'apex-international',
      'modern-city',
      'mountain-road',
      'coastal-speedring',
      'desert-highway',
      'night-city',
    ];
    const disabledTracks = Array.isArray(req.body?.disabledTracks)
      ? (req.body.disabledTracks as TrackId[]).filter((t) => validTracks.includes(t))
      : db.adminConfig.disabledTracks;
    const disabledCars = Array.isArray(req.body?.disabledCars)
      ? (req.body.disabledCars as CarModelId[]).filter((c) =>
          VALID_CAR_IDS.includes(c)
        )
      : db.adminConfig.disabledCars;
    db.adminConfig = { disabledTracks, disabledCars };
    saveDb(db);
    res.json(db.adminConfig);
  });

  app.get('/api/announcements', (_req, res) => {
    res.json({ items: db.announcements.filter((a) => a.active) });
  });

  app.delete('/api/leaderboard/:id', adminRateLimit, (req, res) => {
    if (!verifyServerAdmin(req)) {
      return res.status(403).json({ error: 'Admin authorization required.' });
    }
    const targetId = String(req.params.id || '');
    db.leaderboard = db.leaderboard.filter((e) => e.id !== targetId);
    saveDb(db);
    res.json({ deleted: true });
  });

  app.get('/api/multiplayer/rooms', (_req, res) => {
    const publicRooms = Array.from(rooms.values())
      .filter((r) => r.state.isPublic && r.state.status === 'waiting' && r.state.players.length < MAX_ROOM_PLAYERS)
      .map((r) => ({
        code: r.state.code,
        playerCount: r.state.players.length,
        maxPlayers: MAX_ROOM_PLAYERS,
        hostName: r.state.players.find((p) => p.isHost)?.username || 'Host',
        challengeTitle: r.state.challenge.title,
      }));
    res.json({ rooms: publicRooms });
  });

  // Catch unmatched /api/* endpoints as clean JSON rather than SPA HTML
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Sanitized JSON error handler for /api/* routes (never leak stack traces or internal file paths)
  app.use('/api', (err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('[API Error]', err instanceof Error ? err.message : String(err));
    if (res.headersSent) return;
    res.status(500).json({ error: 'Internal server error.' });
  });

  const server = http.createServer(app);

  // Mount Vite Dev Server Middleware or Production Static Assets
  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        ws: { server },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  // Attach Authoritative WebSocket Multiplayer Server on /ws using noServer
  // so non-/ws upgrades (such as Vite HMR) are handled cleanly by Vite.
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (request, socket, head) => {
    try {
      const url = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (url.pathname === '/ws') {
        wss.handleUpgrade(request, socket, head, (ws) => {
          wss.emit('connection', ws, request);
        });
      }
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    let joinedRoomCode: string | null = null;
    let boundPlayerId: string | null = null;

    ws.send(JSON.stringify({ type: 'ws:connected', serverTimeMs: Date.now() }));

    const leaveCurrentRoom = (isDisconnect = false) => {
      if (!joinedRoomCode || !boundPlayerId) return;
      const room = rooms.get(joinedRoomCode);
      if (!room) return;

      if (room.state.status === 'racing' && isDisconnect) {
        // Keep participant in race state marked disconnected so reconnection or standings work cleanly
        const p = room.state.players.find((pl) => pl.id === boundPlayerId);
        if (p) p.connected = false;
        room.sockets.delete(boundPlayerId);
      } else {
        room.state.players = room.state.players.filter((pl) => pl.id !== boundPlayerId);
        room.sockets.delete(boundPlayerId);
        if (room.state.players.length > 0 && !room.state.players.some((pl) => pl.isHost)) {
          room.state.players[0].isHost = true;
        }
      }

      if (room.sockets.size === 0) {
        if (room.countdownTimer) clearInterval(room.countdownTimer);
        if (room.simTimer) clearInterval(room.simTimer);
        rooms.delete(joinedRoomCode);
      } else {
        broadcastRoom(room, 'room:state');
      }
      joinedRoomCode = null;
      boundPlayerId = null;
    };

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw));
      } catch {
        return;
      }

      const type = String(msg.type || '');

      if (type === 'room:create' || type === 'room:matchmake') {
        leaveCurrentRoom(false);
        const username = sanitizeUsername(String(msg.username || 'Driver')) || 'Driver';
        const rawCarId = String(msg.carId || 'apex-gtr') as CarModelId;
        const carId: CarModelId = VALID_CAR_IDS.includes(rawCarId) ? rawCarId : 'apex-gtr';
        const rawColor = String(msg.color || '#FF6B2C');
        const color = /^#[0-9A-Fa-f]{6}$/.test(rawColor) ? rawColor : '#FF6B2C';
        const isPublic = type === 'room:matchmake' ? true : Boolean(msg.isPublic);
        const rawPlayerId = typeof msg.playerId === 'string' ? msg.playerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
        const playerId = rawPlayerId.length >= 4 ? rawPlayerId : `mp_${crypto.randomBytes(6).toString('hex')}`;

        // For matchmaking, join existing open public waiting room if available
        if (type === 'room:matchmake') {
          const openRoom = Array.from(rooms.values()).find(
            (r) => r.state.isPublic && r.state.status === 'waiting' && r.state.players.length < MAX_ROOM_PLAYERS
          );
          if (openRoom) {
            const participant: MultiplayerParticipant = {
              id: playerId,
              username,
              carId,
              color,
              ready: false,
              connected: true,
              isHost: false,
              wpm: 0,
              averageWpm: 0,
              highestWpm: 0,
              accuracy: 100,
              progress: 0,
              speedKmh: 0,
              distanceM: 0,
              finished: false,
              finishTimeSec: null,
              position: openRoom.state.players.length + 1,
            };
            openRoom.state.players.push(participant);
            openRoom.sockets.set(playerId, ws);
            joinedRoomCode = openRoom.state.code;
            boundPlayerId = playerId;
            ws.send(JSON.stringify({ type: 'room:joined', playerId, room: openRoom.state }));
            broadcastRoom(openRoom, 'room:state');
            return;
          }
        }

        const code = generateRoomCode();
        const participant: MultiplayerParticipant = {
          id: playerId,
          username,
          carId,
          color,
          ready: true,
          connected: true,
          isHost: true,
          wpm: 0,
          averageWpm: 0,
          highestWpm: 0,
          accuracy: 100,
          progress: 0,
          speedKmh: 0,
          distanceM: 0,
          finished: false,
          finishTimeSec: null,
          position: 1,
        };

        const activeRoom: ActiveRoom = {
          state: {
            code,
            isPublic,
            status: 'waiting',
            countdownValue: 3,
            challenge: pickMultiplayerChallenge(),
            totalDistanceM: 1240,
            totalLaps: 2,
            timeLimitSec: DEFAULT_MP_TIME_LIMIT_SEC,
            remainingSec: DEFAULT_MP_TIME_LIMIT_SEC,
            startedAtMs: null,
            players: [participant],
          },
          sockets: new Map([[playerId, ws]]),
          submittedFinishes: new Set(),
        };
        rooms.set(code, activeRoom);
        joinedRoomCode = code;
        boundPlayerId = playerId;
        ws.send(JSON.stringify({ type: 'room:joined', playerId, room: activeRoom.state }));
      } else if (type === 'room:join') {
        leaveCurrentRoom(false);
        const code = String(msg.code || '').trim().toUpperCase();
        const room = rooms.get(code);
        if (!room) {
          ws.send(JSON.stringify({ type: 'room:error', error: `Room "${code}" not found.` }));
          return;
        }
        const rawPlayerId = typeof msg.playerId === 'string' ? msg.playerId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64) : '';
        const playerId = rawPlayerId.length >= 4 ? rawPlayerId : `mp_${crypto.randomBytes(6).toString('hex')}`;

        // Support reconnection into an active room for the same playerId
        const existing = room.state.players.find((p) => p.id === playerId);
        if (existing) {
          existing.connected = true;
          room.sockets.set(playerId, ws);
          joinedRoomCode = code;
          boundPlayerId = playerId;
          ws.send(JSON.stringify({ type: 'room:joined', playerId, room: room.state }));
          broadcastRoom(room, 'room:state');
          return;
        }

        if (room.state.status !== 'waiting') {
          ws.send(JSON.stringify({ type: 'room:error', error: 'Race is already underway in this room.' }));
          return;
        }
        if (room.state.players.length >= MAX_ROOM_PLAYERS) {
          ws.send(JSON.stringify({ type: 'room:error', error: 'Room is full (8/8 drivers).' }));
          return;
        }

        const username = sanitizeUsername(String(msg.username || 'Driver')) || 'Driver';
        const rawCarId = String(msg.carId || 'apex-gtr') as CarModelId;
        const safeCarId: CarModelId = VALID_CAR_IDS.includes(rawCarId) ? rawCarId : 'apex-gtr';
        const rawColor = String(msg.color || '#FF6B2C');
        const safeColor = /^#[0-9A-Fa-f]{6}$/.test(rawColor) ? rawColor : '#FF6B2C';
        const participant: MultiplayerParticipant = {
          id: playerId,
          username,
          carId: safeCarId,
          color: safeColor,
          ready: false,
          connected: true,
          isHost: false,
          wpm: 0,
          averageWpm: 0,
          highestWpm: 0,
          accuracy: 100,
          progress: 0,
          speedKmh: 0,
          distanceM: 0,
          finished: false,
          finishTimeSec: null,
          position: room.state.players.length + 1,
        };
        room.state.players.push(participant);
        room.sockets.set(playerId, ws);
        joinedRoomCode = code;
        boundPlayerId = playerId;
        ws.send(JSON.stringify({ type: 'room:joined', playerId, room: room.state }));
        broadcastRoom(room, 'room:state');
      } else if (type === 'room:ready') {
        if (!joinedRoomCode || !boundPlayerId) return;
        const room = rooms.get(joinedRoomCode);
        if (!room || room.state.status !== 'waiting') return;
        const p = room.state.players.find((pl) => pl.id === boundPlayerId);
        if (p) {
          p.ready = Boolean(msg.ready);
          broadcastRoom(room, 'room:state');
        }
      } else if (type === 'room:start') {
        if (!joinedRoomCode || !boundPlayerId) return;
        const room = rooms.get(joinedRoomCode);
        if (!room || (room.state.status !== 'waiting' && room.state.status !== 'finished')) return;
        const p = room.state.players.find((pl) => pl.id === boundPlayerId);
        if (p?.isHost) {
          if (room.state.status === 'finished') {
            room.state.status = 'waiting';
            room.state.challenge = pickMultiplayerChallenge();
          }
          startAuthoritativeCountdown(room);
        }
      } else if (type === 'race:progress') {
        // Authoritative server validation of typed characters & speed
        if (!joinedRoomCode || !boundPlayerId) return;
        const room = rooms.get(joinedRoomCode);
        if (!room || room.state.status !== 'racing' || !room.state.startedAtMs) return;
        const p = room.state.players.find((pl) => pl.id === boundPlayerId);
        if (!p || p.finished) return;

        const elapsedSec = Math.max(0.2, (Date.now() - room.state.startedAtMs) / 1000);
        const target = room.state.challenge.text;
        const clientTyped = String(msg.typed || '').slice(0, target.length);

        let correctChars = 0;
        let incorrectChars = 0;
        for (let i = 0; i < clientTyped.length; i++) {
          if (clientTyped[i] === target[i]) correctChars++;
          else incorrectChars++;
        }

        // Anti-cheat: cap max physically plausible typing speed at 220 WPM (~18.3 chars/sec)
        const maxPlausibleChars = Math.ceil(elapsedSec * 18.5) + 6;
        const validatedCorrect = Math.min(correctChars, maxPlausibleChars);

        const avgWpm = Math.min(220, Math.round((validatedCorrect / 5) / (Math.max(elapsedSec, 1) / 60)));
        const accuracy =
          clientTyped.length === 0
            ? 100
            : Math.round((validatedCorrect / Math.max(1, validatedCorrect + incorrectChars)) * 1000) / 10;
        const progress = Math.min(1, validatedCorrect / Math.max(1, target.length));

        const clientCurrentWpm = Math.min(220, Math.max(0, Number(msg.currentWpm || avgWpm)));
        const { targetSpeedKmh } = computeTypingPerformance(clientCurrentWpm, accuracy, 0);

        p.wpm = Math.round(clientCurrentWpm);
        p.averageWpm = avgWpm;
        p.highestWpm = Math.max(p.highestWpm, p.wpm, avgWpm);
        p.accuracy = accuracy;
        p.progress = progress;
        p.speedKmh = Math.round(targetSpeedKmh);
        p.distanceM = Math.round(progress * room.state.totalDistanceM);

        const isFinished =
          clientTyped.length >= target.length &&
          incorrectChars <= Math.max(2, Math.floor(target.length * 0.08));

        if (isFinished && !room.submittedFinishes.has(p.id)) {
          room.submittedFinishes.add(p.id);
          p.finished = true;
          p.progress = 1;
          p.distanceM = room.state.totalDistanceM;
          p.finishTimeSec = Math.round(elapsedSec * 1000) / 1000;

          const activeConnected = room.state.players.filter((pl) => pl.connected);
          const podiumTarget = Math.min(MP_PODIUM_TARGET, Math.max(1, activeConnected.length));
          const finishedCount = room.state.players.filter((pl) => pl.finished).length;
          if (finishedCount >= podiumTarget) {
            finalizeMultiplayerRoom(
              room,
              activeConnected.length === 1 ? 'solo-finish' : 'podium',
              false
            );
          } else {
            broadcastRoom(room, 'room:tick');
          }
        }
      } else if (type === 'room:leave') {
        leaveCurrentRoom(false);
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(true);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`TYPE RUSH server listening on http://localhost:${PORT}`);
  });
}

bootstrap().catch((err) => {
  console.error('Server failed to start:', err);
  process.exit(1);
});
