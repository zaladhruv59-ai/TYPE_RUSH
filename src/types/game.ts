import type {
  CarCosmeticLoadout,
  CurrencyType,
  DashboardCustomization,
  DashboardThemeId,
} from '../data/cosmetics';

export type ScreenId =
  | 'home'
  | 'race'
  | 'daily'
  | 'timetrial'
  | 'championship'
  | 'practice'
  | 'multiplayer'
  | 'garage'
  | 'shop'
  | 'leaderboard'
  | 'rankings'
  | 'achievements'
  | 'streak'
  | 'rewards'
  | 'stats'
  | 'profile'
  | 'news'
  | 'settings'
  | 'admin';

export type AIDifficulty = 'beginner' | 'intermediate' | 'advanced' | 'expert';
export type PracticeDifficulty = 'beginner' | 'intermediate' | 'advanced';
export type CameraMode = 'third-person' | 'first-person';
export type GraphicsQuality = 'low' | 'medium' | 'high' | 'ultra';
export type WeatherMode = 'auto' | 'clear' | 'overcast' | 'rain';
export type EngineProfileId = 'gt3-v8' | 'formula-v10' | 'lmp-hybrid' | 'hypercar-v12';
export type CarModelId = 'apex-gtr' | 'stratos-f10' | 'valkyrie-lmp' | 'zenith-gt0';
export type WheelStyleId = 'alloy-silver' | 'satin-black' | 'championship-gold' | 'carbon-orange';
export type TrackId =
  | 'apex-international'
  | 'modern-city'
  | 'mountain-road'
  | 'coastal-speedring'
  | 'desert-highway'
  | 'night-city';
export type CarDecalId =
  | 'none'
  | 'apex-twin-stripes'
  | 'checkered-flag'
  | 'monza-chevrons'
  | 'gp-heritage'
  | 'gold-telemetry';

export interface WpmSample {
  sec: number;
  wpm: number;
  accuracy: number;
}

export type NewsCategory =
  | 'World News'
  | 'Technology'
  | 'Artificial Intelligence'
  | 'Sports'
  | 'Science'
  | 'Business'
  | 'Entertainment';

export interface CarSpec {
  id: CarModelId;
  name: string;
  category: string;
  tagline: string;
  defaultColor: string;
  accentColor: string;
  racingNumber: number;
  engineProfile: EngineProfileId;
  unlockRequirement?: string;
  stats: {
    topSpeedKmh: number;
    zeroToHundredSec: number;
    horsepower: number;
    weightKg: number;
    aeroIndex: number; // 1-100
  };
}

export interface PaintSwatch {
  id: string;
  name: string;
  hex: string;
  finish: 'metallic' | 'gloss' | 'satin';
}

export interface TypingChallenge {
  id: string;
  title: string;
  text: string;
  category: NewsCategory | 'Practice';
  difficulty: PracticeDifficulty;
  source: string;
  publishedAt: string;
  url?: string;
  isLiveNews: boolean;
  isCached?: boolean;
}

export interface TypingMetrics {
  typed: string;
  target: string;
  cursorIndex: number;
  currentWpm: number;
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  correctChars: number;
  incorrectChars: number;
  totalKeystrokes: number;
  correctWords: number;
  incorrectWords: number;
  totalWordsTyped: number;
  remainingWords: number;
  totalWords: number;
  completionPct: number;
  isComplete: boolean;
  elapsedSec: number;
  lastKeystrokeSec: number;
  recentErrorPenalty: number;
  /** Continuous non-quantized rolling WPM for smooth vehicle physics */
  smoothedWpm?: number;
  /** Smooth 0..1 active typing throttle engagement (decays gradually when typing pauses) */
  typingActivity?: number;
}

export interface RacerState {
  id: string;
  name: string;
  isPlayer: boolean;
  isAI: boolean;
  carId: CarModelId;
  color: string;
  decalId?: CarDecalId;
  wheelStyle?: WheelStyleId;
  cosmeticLoadout?: Partial<CarCosmeticLoadout>;
  racingNumber: number;
  difficulty?: AIDifficulty;
  // Track state
  distanceM: number; // 0 .. totalRaceDistanceM
  progress: number; // 0 .. 1
  lap: number; // 1 .. totalLaps
  speedKmh: number;
  laneOffset: number; // -5.5 .. +5.5 meters lateral on track
  targetLaneOffset: number;
  steerAngle: number;
  wheelRotation: number;
  // Typing state
  currentWpm: number;
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  typingProgress: number; // 0..1
  // Ranking & Finish
  position: number; // 1..8
  finished: boolean;
  finishTimeSec: number | null;
  finishOrder?: number | null; // 1 = 1st across finish line, 2 = 2nd, 3 = 3rd
  // Continuous vehicle physics state
  throttle?: number; // 0..1 smoothly damped throttle pedal
  accelerationKmhPerSec?: number; // signed longitudinal acceleration (km/h per sec)
  engineRpm?: number; // 900..8500 smoothly interpolated engine RPM
  gear?: number; // 1..6 active transmission gear
  smoothedWpm?: number; // continuous floating-point WPM feeding physics
  worldSpeedMps?: number; // actual track-space longitudinal speed (m/s)
  pitchAngle?: number; // chassis squat/dive pitch (radians)
  rollAngle?: number; // chassis cornering roll (radians)
  // Internal AI simulation state
  aiBaseWpm?: number;
  aiBaseAccuracy?: number;
  aiPhase?: number;
  aiBurstTimer?: number;
  aiCurrentTargetWpm?: number;
  aiDisconnected?: boolean;
}

export type RaceEndReason = 'podium' | 'solo-finish' | 'timeout-partial' | 'timeout-none';

export interface RaceConfig {
  mode: 'ai' | 'multiplayer';
  difficulty: AIDifficulty;
  challenge: TypingChallenge;
  totalLaps: number;
  totalDistanceM: number;
  timeLimitSec?: number;
  roomCode?: string;
  multiplayerPlayers?: MultiplayerParticipant[];
}

export interface RaceResultSummary {
  id: string;
  dateIso: string;
  mode: 'ai' | 'multiplayer' | 'time-trial' | 'championship' | 'daily';
  trackId?: TrackId;
  difficulty: AIDifficulty;
  challengeTitle: string;
  category: string;
  isNewsChallenge: boolean;
  isDailyChallenge?: boolean;
  dailyDateKey?: string;
  dailyCleared?: boolean;
  awardedDecalId?: CarDecalId | null;
  championshipRound?: number;
  championshipPointsEarned?: number;
  timeTrialMedal?: 'gold' | 'silver' | 'bronze' | 'none';
  playerId: string;
  playerName: string;
  carId: CarModelId;
  carColor: string;
  decalId?: CarDecalId;
  wheelStyle?: WheelStyleId;
  winnerName: string;
  playerPosition: number;
  totalRaceTimeSec: number;
  raceTimeLimitSec?: number;
  timedOut?: boolean;
  endReason?: RaceEndReason;
  finishedCount?: number;
  finalWpm: number;
  averageWpm: number;
  highestWpm: number;
  finalAccuracy: number;
  correctChars: number;
  correctWords: number;
  incorrectChars: number;
  totalWordsTyped: number;
  totalDistanceM: number;
  finalSpeedKmh: number;
  isPersonalBestWpm: boolean;
  wpmHistory?: WpmSample[];
  rankings: Array<{
    id: string;
    name: string;
    isPlayer: boolean;
    position: number;
    carId: CarModelId;
    color: string;
    averageWpm: number;
    currentWpm?: number;
    accuracy: number;
    progress?: number;
    finishTimeSec: number | null;
    finishOrder?: number | null;
    finished: boolean;
  }>;
}

export type LeagueId =
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'platinum'
  | 'diamond'
  | 'master'
  | 'grandmaster';

export type BadgeCategory = 'speed' | 'accuracy' | 'consistency' | 'racing' | 'streak';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  category: BadgeCategory;
  coinReward: number;
  requirementLabel: string;
  unlockedAt?: string;
}

export interface LeagueHistoryEntry {
  id: string;
  dateIso: string;
  fromLeague: LeagueId;
  toLeague: LeagueId;
  event: 'promotion' | 'demotion' | 'match';
  rpDelta: number;
  rpAfter: number;
  placement?: number;
  wpm?: number;
  accuracy?: number;
}

export interface DailyStreakState {
  currentStreak: number;
  longestStreak: number;
  totalActiveDays: number;
  lastQualifyingDate: string | null; // YYYY-MM-DD in player's timezone
  dailyChallengeCompletedDate: string | null;
  timezone: string;
  claimedMilestones: number[]; // e.g. [3, 7, 14, 30, 60, 100]
}

export type RewardItemCategory =
  | 'car'
  | 'skin'
  | 'wheel'
  | 'avatar'
  | 'frame'
  | 'title';

export interface RewardItemDef {
  id: string;
  name: string;
  category: RewardItemCategory;
  description: string;
  priceCoins: number; // 0 if milestone/unlock-exclusive
  rarity: 'standard' | 'rare' | 'epic' | 'legendary';
  milestoneOnly?: boolean;
  milestoneDays?: number;
  accentHex: string;
  // Optional mappings to existing 3D car/decal/wheel IDs
  carId?: CarModelId;
  decalId?: CarDecalId;
  wheelStyle?: WheelStyleId;
}

export interface RushCoinTransaction {
  id: string;
  dateIso: string;
  currency?: CurrencyType; // defaults to 'coins'
  amount: number; // positive earn, negative spend
  balanceAfter: number;
  source:
    | 'race-victory'
    | 'race-completion'
    | 'daily-challenge'
    | 'typing-milestone'
    | 'achievement-unlock'
    | 'streak-milestone'
    | 'weekly-competition'
    | 'reward-purchase';
  description: string;
  referenceId?: string;
}

export interface RewardHistoryRecord {
  id: string;
  dateIso: string;
  kind: 'coin-earn' | 'point-earn' | 'cosmetic-unlock' | 'badge' | 'streak-milestone';
  title: string;
  detail: string;
  accentHex: string;
}

export interface PlayerInventoryState {
  ownedItemIds: string[];
  equippedAvatarId: string;
  equippedFrameId: string;
  equippedTitleId: string;
}

export interface RewardRevealEvent {
  id: string;
  kind: 'badge' | 'streak-milestone' | 'reward-item' | 'league-promotion';
  title: string;
  subtitle: string;
  description: string;
  rewardLabel: string;
  accentHex: string;
  coinsAwarded?: number;
}

export interface PlayerSettings {
  graphicsQuality: GraphicsQuality;
  weatherMode: WeatherMode;
  masterVolume: number; // 0..1
  engineVolume: number; // 0..1
  sfxVolume: number; // 0..1 (racing effects)
  environmentVolume: number; // 0..1 (track/wind/rain ambience)
  uiVolume: number; // 0..1 (UI clicks & notifications)
  sfxEnabled: boolean;
  musicEnabled: boolean;
  musicVolume: number; // 0..1
  muted: boolean;
  defaultCamera: CameraMode;
  defaultDifficulty: AIDifficulty;
  keyClickAudio: boolean;
  raceTimeLimitSec: number; // Configurable countdown duration (default 180s / 3 min)
}

export interface UserProfile {
  id: string;
  isGuest: boolean;
  authProvider?: 'guest' | 'local' | 'firebase';
  isAdmin?: boolean;
  username: string;
  email?: string;
  bio: string;
  countryCode: string; // ISO-2 e.g. 'US', 'IN', 'GB', 'DE', 'JP'
  timezone: string; // IANA e.g. 'UTC', 'America/Los_Angeles'
  avatarColor?: string;
  photoURL?: string;
  selectedCarId: CarModelId;
  selectedTrackId: TrackId;
  carColors: Record<CarModelId, string>;
  carDecals: Record<CarModelId, CarDecalId>;
  carWheels: Record<CarModelId, WheelStyleId>;
  unlockedCars: CarModelId[];
  unlockedDecals: CarDecalId[];
  completedDailyDates: string[];
  friends: string[];
  totalRaces: number;
  onlineRaces: number;
  onlineWins: number;
  wins: number;
  consecutiveWins: number;
  championshipPoints: number;
  rankingPoints: number;
  league: LeagueId;
  demotionShield: number;
  leagueHistory: LeagueHistoryEntry[];
  bestWpm: number;
  averageWpm: number;
  bestAccuracy: number;
  averageAccuracy: number;
  accurateRacesCount: number; // races with >= 95% accuracy (Focus Master)
  totalTypingTimeSec: number;
  newsRacesCompleted: number;
  practiceBestWpm: number;
  timeTrialBestSec: number;
  rushCoins: number;
  rushPoints: number;
  totalCoinsEarned: number;
  totalCoinsSpent: number;
  totalPointsEarned: number;
  totalPointsSpent: number;
  coinTransactions: RushCoinTransaction[];
  rewardHistory: RewardHistoryRecord[];
  carLoadout: CarCosmeticLoadout;
  equippedDashboardThemeId: DashboardThemeId;
  dashboardCustomization: DashboardCustomization;
  favoriteCollection: string;
  streak: DailyStreakState;
  inventory: PlayerInventoryState;
  unlockedAchievements: Record<string, string>; // id -> ISO date
  raceHistory: RaceResultSummary[];
  createdAt: string;
}

export interface LeaderboardEntry {
  id: string;
  username: string;
  countryCode: string;
  carId: CarModelId;
  league: LeagueId;
  rankingPoints: number;
  highestWpm: number;
  averageWpm: number;
  highestAccuracy: number;
  wins: number;
  onlineWins: number;
  onlineRaces: number;
  totalRaces: number;
  championshipPoints: number;
  bestPerformanceScore: number;
  weeklyWpm: number;
  weeklyRp: number;
  monthlyWpm: number;
  monthlyRp: number;
  currentStreak: number;
  equippedTitle?: string;
  equippedFrameId?: string;
  rank?: number;
  verified: boolean;
  updatedAt: string;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  message: string;
  active: boolean;
  createdAt: string;
}

export interface PlayerReportItem {
  id: string;
  reporterId: string;
  targetUsername: string;
  reason: string;
  status: 'open' | 'resolved' | 'dismissed';
  createdAt: string;
}

export interface AdminConfigState {
  disabledTracks: TrackId[];
  disabledCars: CarModelId[];
}

export interface MultiplayerParticipant {
  id: string;
  username: string;
  carId: CarModelId;
  color: string;
  ready: boolean;
  connected: boolean;
  isHost: boolean;
  wpm: number;
  averageWpm: number;
  highestWpm: number;
  accuracy: number;
  progress: number;
  speedKmh: number;
  distanceM: number;
  finished: boolean;
  finishTimeSec: number | null;
  position: number;
}

export interface MultiplayerRoomState {
  code: string;
  isPublic: boolean;
  status: 'waiting' | 'countdown' | 'racing' | 'finished';
  countdownValue: number;
  challenge: TypingChallenge;
  totalDistanceM: number;
  totalLaps: number;
  timeLimitSec?: number;
  remainingSec?: number;
  timedOut?: boolean;
  endReason?: RaceEndReason;
  startedAtMs: number | null;
  players: MultiplayerParticipant[];
}
