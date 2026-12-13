import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import type {
  AIDifficulty,
  AdminConfigState,
  AnnouncementItem,
  CameraMode,
  CarDecalId,
  CarModelId,
  MultiplayerRoomState,
  PlayerSettings,
  RaceEndReason,
  RaceResultSummary,
  RacerState,
  RewardRevealEvent,
  ScreenId,
  TrackId,
  TypingChallenge,
  TypingMetrics,
  UserProfile,
  WheelStyleId,
  WpmSample,
} from './types/game';
import {
  DEFAULT_CAR_LOADOUT,
  type CosmeticProductDef,
  type DashboardCustomization,
} from './data/cosmetics';
import { CAR_MAP } from './data/cars';
import { TRACK_MAP } from './data/tracks';
import { pickPracticeChallenge } from './data/paragraphs';
import {
  applyTypingInput,
  computeTypingMetrics,
  createTypingEngine,
  tickTypingEngine,
  type TypingEngineState,
} from './engine/typingEngine';
import {
  createAIRaceGrid,
  sortAndRankRacers,
  stepRaceSimulation,
} from './engine/racePhysics';
import {
  DEFAULT_RACE_TIME_LIMIT_SEC,
  PODIUM_FINISH_TARGET,
  evaluateRaceEndCondition,
  rankRacersFinal,
  stepPostRaceSmoothStop,
} from './engine/raceController';
import {
  getDailyChallengeForDate,
  type DailyChallengeDef,
  type DailyEvaluationOutcome,
} from './engine/dailyChallenge';
import {
  applyChampionshipRoundResult,
  createChampionshipSession,
  evaluateTimeTrialMedal,
  type ChampionshipRoundDef,
  type ChampionshipSession,
} from './engine/championship';
import {
  RaceSceneManager,
  type ProjectedCarLabel,
} from './three/RaceSceneManager';
import { soundEngine } from './audio/soundEngine';
import {
  createGuestProfile,
  equipRewardItem,
  fetchAdminConfig,
  fetchServerAnnouncements,
  loadLocalProfile,
  loadSettings,
  logoutAccount,
  purchaseRewardItem,
  recordRaceResult,
  saveLocalProfile,
  saveSettings,
  setAuthToken,
  submitVerifiedPracticeSession,
  syncProfileToServer,
  updateProfileCarSelection,
} from './services/api';
import {
  fetchFirebaseAnnouncements,
  fetchFirebaseCustomChallenges,
  loadOrInitFirebaseProfile,
  signOutFirebaseUser,
} from './services/firestoreService';
import { auth } from './firebase';
import {
  MultiplayerClient,
  type WsConnectionStatus,
} from './services/multiplayerClient';

import { HomeScreen } from './components/HomeScreen';
import { GarageScreen } from './components/GarageScreen';
import { LiveRaceScreen } from './components/LiveRaceScreen';
import { RaceResultsModal } from './components/RaceResultsModal';
import { PracticeScreen, type PracticeCompletionPayload } from './components/PracticeScreen';
import { NewsScreen } from './components/NewsScreen';
import { MultiplayerScreen } from './components/MultiplayerScreen';
import { LeaderboardScreen } from './components/LeaderboardScreen';
import { ProfileScreen } from './components/ProfileScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { AuthModal } from './components/AuthModal';
import { DailyChallengeScreen } from './components/DailyChallengeScreen';
import { TimeTrialScreen } from './components/TimeTrialScreen';
import { ChampionshipScreen } from './components/ChampionshipScreen';
import { AdminScreen } from './components/AdminScreen';
import { RewardUnlockOverlay } from './components/RewardUnlockOverlay';
import { CosmeticShopScreen } from './components/CosmeticShopScreen';
import { RankingsScreen } from './components/RankingsScreen';
import { AchievementsScreen } from './components/AchievementsScreen';
import { StreakScreen } from './components/StreakScreen';
import { RewardsScreen } from './components/RewardsScreen';
import { StatisticsScreen } from './components/StatisticsScreen';

type ActiveRaceKind = 'ai' | 'multiplayer' | 'daily' | 'time-trial' | 'championship';

export default function App() {
  const [screen, setScreen] = useState<ScreenId>('home');
  const [profile, setProfile] = useState<UserProfile>(() => loadLocalProfile());
  const [settings, setSettings] = useState<PlayerSettings>(() => loadSettings());
  const [difficulty, setDifficulty] = useState<AIDifficulty>(
    () => loadSettings().defaultDifficulty
  );
  const [showAuthModal, setShowAuthModal] = useState(false);

  // Admin-managed live announcements, custom challenges & availability
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [customChallenges, setCustomChallenges] = useState<TypingChallenge[]>([]);
  const [adminConfig, setAdminConfig] = useState<AdminConfigState>({
    disabledTracks: [],
    disabledCars: [],
  });

  // Daily Challenge & Championship State
  const dailyChallenge = useMemo(() => getDailyChallengeForDate(), []);
  const [championship, setChampionship] = useState<ChampionshipSession>(() =>
    createChampionshipSession()
  );

  // Practice screen initial challenge (e.g. launched from News Challenges)
  const [practiceChallenge, setPracticeChallenge] = useState<TypingChallenge | null>(null);

  // Active Race State
  const [activeChallenge, setActiveChallenge] = useState<TypingChallenge>(() =>
    pickPracticeChallenge('intermediate')
  );
  const [activeTrackId, setActiveTrackId] = useState<TrackId>(
    () => loadLocalProfile().selectedTrackId || 'apex-international'
  );
  const [activeRaceKind, setActiveRaceKind] = useState<ActiveRaceKind>('ai');
  const [cameraMode, setCameraMode] = useState<CameraMode>(() => loadSettings().defaultCamera);
  const [countdown, setCountdown] = useState<number | 'GO' | null>(null);
  const [paused, setPaused] = useState(false);
  const [raceElapsedSec, setRaceElapsedSec] = useState(0);
  const [raceTimeLimitSec, setRaceTimeLimitSec] = useState<number>(
    () => loadSettings().raceTimeLimitSec || DEFAULT_RACE_TIME_LIMIT_SEC
  );
  const [remainingTimeSec, setRemainingTimeSec] = useState<number>(
    () => loadSettings().raceTimeLimitSec || DEFAULT_RACE_TIME_LIMIT_SEC
  );
  const [raceEnded, setRaceEnded] = useState(false);
  const [racers, setRacers] = useState<RacerState[]>([]);
  const [typingMetrics, setTypingMetrics] = useState<TypingMetrics>(() =>
    computeTypingMetrics(createTypingEngine('Get ready to race.'), 0)
  );
  const [carLabels, setCarLabels] = useState<ProjectedCarLabel[]>([]);
  const [raceResult, setRaceResult] = useState<RaceResultSummary | null>(null);
  const [newlyUnlockedAchievements, setNewlyUnlockedAchievements] = useState<string[]>([]);
  const [newlyUnlockedCars, setNewlyUnlockedCars] = useState<CarModelId[]>([]);
  const [dailyOutcome, setDailyOutcome] = useState<DailyEvaluationOutcome | null>(null);
  const [revealQueue, setRevealQueue] = useState<RewardRevealEvent[]>([]);
  const [garagePreviewItem, setGaragePreviewItem] = useState<CosmeticProductDef | null>(null);

  const enqueueReveals = useCallback((events: RewardRevealEvent[]) => {
    if (!events || events.length === 0) return;
    setRevealQueue((prev) => [...prev, ...events]);
  }, []);

  // Multiplayer WebSocket state
  const [wsStatus, setWsStatus] = useState<WsConnectionStatus>('disconnected');
  const [mpRoom, setMpRoom] = useState<MultiplayerRoomState | null>(null);
  const [mpPlayerId, setMpPlayerId] = useState<string | null>(null);
  const [mpError, setMpError] = useState<string | null>(null);

  // Refs for decoupled 3D WebGL & 60Hz simulation loop
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const sceneManagerRef = useRef<RaceSceneManager | null>(null);
  const mpClientRef = useRef<MultiplayerClient | null>(null);

  const raceRunningRef = useRef(false);
  const raceEndedRef = useRef(false);
  const postRaceCoastingRef = useRef(false);
  const pausedRef = useRef(false);
  const countdownRef = useRef<number | 'GO' | null>(null);
  const raceElapsedRef = useRef(0);
  const raceTimeLimitRef = useRef(loadSettings().raceTimeLimitSec || DEFAULT_RACE_TIME_LIMIT_SEC);
  const urlTimeLimitOverrideRef = useRef<number | null>(null);
  const raceSessionIdRef = useRef(0);
  const frozenPlayerMetricsRef = useRef<TypingMetrics | null>(null);
  const racersRef = useRef<RacerState[]>([]);
  const typingEngineRef = useRef<TypingEngineState>(createTypingEngine(''));
  const activeChallengeRef = useRef<TypingChallenge>(activeChallenge);
  const activeTrackIdRef = useRef<TrackId>(activeTrackId);
  const activeRaceKindRef = useRef<ActiveRaceKind>('ai');
  const activeDailyRef = useRef<DailyChallengeDef | null>(null);
  const championshipRef = useRef<ChampionshipSession>(championship);
  const wpmHistoryRef = useRef<WpmSample[]>([]);
  const lastSampleSecRef = useRef(0);
  const profileRef = useRef(profile);
  const settingsRef = useRef(settings);
  const difficultyRef = useRef(difficulty);
  const finishTriggeredRef = useRef(false);
  const countdownIntervalRef = useRef<number | null>(null);
  const usedChallengeIdsRef = useRef<string[]>([]);

  profileRef.current = profile;
  settingsRef.current = settings;
  difficultyRef.current = difficulty;
  pausedRef.current = paused;
  countdownRef.current = countdown;
  championshipRef.current = championship;

  const activeTrackSpec = TRACK_MAP[activeTrackId] || TRACK_MAP['apex-international'];

  // Load Announcements, Custom Challenges, and Admin Config on startup
  const refreshLiveContent = useCallback(async () => {
    const [fbAnns, srvAnns, fbChals, cfg] = await Promise.all([
      fetchFirebaseAnnouncements(false),
      fetchServerAnnouncements(),
      fetchFirebaseCustomChallenges(),
      fetchAdminConfig(),
    ]);
    const combinedAnns = [...fbAnns, ...srvAnns].filter((a) => a.active);
    setAnnouncements(combinedAnns);
    setCustomChallenges(fbChals);
    setAdminConfig(cfg);
  }, []);

  useEffect(() => {
    refreshLiveContent();
  }, [refreshLiveContent]);

  // Listen to Firebase Auth state for seamless cloud profile persistence across reloads
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      try {
        const cloudProfile = await loadOrInitFirebaseProfile(
          user.uid,
          user.displayName || 'Racer',
          user.email || '',
          user.photoURL || undefined,
          Boolean(user.emailVerified)
        );
        saveLocalProfile(cloudProfile);
        setProfile(cloudProfile);
        setActiveTrackId(cloudProfile.selectedTrackId || 'apex-international');
      } catch {
        // Keep local profile if offline
      }
    });
    return () => unsub();
  }, []);

  // Sync sound engine, graphics quality, and weather mode
  useEffect(() => {
    soundEngine.updateSettings(settings);
    saveSettings(settings);
    sceneManagerRef.current?.setGraphicsQuality(settings.graphicsQuality);
    sceneManagerRef.current?.setWeatherMode(settings.weatherMode || 'auto');
  }, [settings]);

  // Attach universal tactile Web Audio UI click sounds across all screens
  useEffect(() => {
    return soundEngine.attachGlobalUiClickAudio();
  }, []);

  // Mirror game state machine to document.body.dataset.state
  useEffect(() => {
    let state = 'title';
    if (screen === 'race') {
      if (raceResult) state = 'gameover';
      else if (paused) state = 'paused';
      else state = 'playing';
    } else if (screen !== 'home') {
      state = screen;
    }
    document.body.dataset.state = state;
  }, [screen, paused, raceResult]);

  // Mount isolated Three.js WebGLRenderer ONCE
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const initialCar = profileRef.current.selectedCarId;
    const initialColor =
      profileRef.current.carColors[initialCar] || CAR_MAP[initialCar].defaultColor;
    const initialDecal = profileRef.current.carDecals[initialCar] || 'none';
    const initialWheel = profileRef.current.carWheels[initialCar] || 'alloy-silver';

    const manager = new RaceSceneManager(mountEl, {
      initialCarId: initialCar,
      initialCarColor: initialColor,
      initialCarDecal: initialDecal,
      initialCarWheel: initialWheel,
      initialTrackId: profileRef.current.selectedTrackId || 'apex-international',
      initialWeatherMode: settings.weatherMode || 'auto',
      quality: settings.graphicsQuality,
      onLabelsUpdate: (labels) => setCarLabels(labels),
    });
    sceneManagerRef.current = manager;
    soundEngine.setEngineProfile(CAR_MAP[initialCar]?.engineProfile || 'gt3-v8');

    return () => {
      manager.dispose();
      sceneManagerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep 3D Track in sync with activeTrackId
  useEffect(() => {
    activeTrackIdRef.current = activeTrackId;
    sceneManagerRef.current?.setTrack(activeTrackId);
  }, [activeTrackId]);

  // Update 3D Scene ViewMode when navigating between Home / Garage / Race
  useEffect(() => {
    const mgr = sceneManagerRef.current;
    if (!mgr) return;
    if (screen === 'race') {
      mgr.setViewMode('race');
      mgr.setCameraMode(cameraMode);
    } else if (screen === 'garage') {
      mgr.setViewMode('garage');
      const carId = profile.selectedCarId;
      const col = profile.carLoadout?.paintHex || profile.carColors[carId] || CAR_MAP[carId].defaultColor;
      const dec = profile.carLoadout?.decalId || profile.carDecals[carId] || 'none';
      const whl = profile.carLoadout?.wheelStyle || profile.carWheels[carId] || 'alloy-silver';
      mgr.setHeroCar(carId, col, dec, whl);
      if (profile.carLoadout) mgr.setHeroCosmetics(profile.carLoadout);
    } else {
      mgr.setViewMode('menu');
      const carId = profile.selectedCarId;
      const col = profile.carLoadout?.paintHex || profile.carColors[carId] || CAR_MAP[carId].defaultColor;
      const dec = profile.carLoadout?.decalId || profile.carDecals[carId] || 'none';
      const whl = profile.carLoadout?.wheelStyle || profile.carWheels[carId] || 'alloy-silver';
      mgr.setHeroCar(carId, col, dec, whl);
      if (profile.carLoadout) mgr.setHeroCosmetics(profile.carLoadout);
    }
    requestAnimationFrame(() => mgr.handleResize());
  }, [
    screen,
    cameraMode,
    profile.selectedCarId,
    profile.carColors,
    profile.carDecals,
    profile.carWheels,
    profile.carLoadout,
  ]);

  // Finalize race results & save stats / rewards / achievements (strictly once per session)
  const finalizeRace = useCallback(
    async (
      finalRacers: RacerState[],
      finalMetrics: TypingMetrics,
      totalTimeSec: number,
      endMeta: {
        endReason: RaceEndReason;
        timedOut: boolean;
        finishedCount: number;
        timeLimitSec: number;
        sessionId: number;
        onlineRaceToken?: string;
      }
    ) => {
      if (finishTriggeredRef.current || endMeta.sessionId !== raceSessionIdRef.current) return;
      finishTriggeredRef.current = true;
      raceRunningRef.current = false;
      raceEndedRef.current = true;
      postRaceCoastingRef.current = true;
      setRaceEnded(true);

      const ordered = rankRacersFinal(finalRacers);
      const player = ordered.find((r) => r.isPlayer) || ordered[0];
      const winner = ordered[0];
      const currentProfile = profileRef.current;
      const challenge = activeChallengeRef.current;
      const kind = activeRaceKindRef.current;
      const trackId = activeTrackIdRef.current;
      const trackSpec = TRACK_MAP[trackId] || TRACK_MAP['apex-international'];
      const isNoFinisherTimeout = endMeta.endReason === 'timeout-none';

      const finalSamples: WpmSample[] = [
        ...wpmHistoryRef.current,
        {
          sec: Math.round(totalTimeSec * 10) / 10,
          wpm: finalMetrics.averageWpm || finalMetrics.currentWpm,
          accuracy: finalMetrics.accuracy,
        },
      ];

      let timeTrialMedal: 'gold' | 'silver' | 'bronze' | 'none' | undefined;
      if (kind === 'time-trial') {
        timeTrialMedal = endMeta.timedOut
          ? 'none'
          : evaluateTimeTrialMedal(trackId, totalTimeSec, finalMetrics.accuracy);
      }

      const isVictory =
        !isNoFinisherTimeout &&
        (kind === 'time-trial' ? timeTrialMedal !== 'none' : player.position === 1);
      soundEngine.playFinish(isVictory);

      let summary: RaceResultSummary = {
        id: `race_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        dateIso: new Date().toISOString(),
        mode: kind,
        trackId,
        difficulty: difficultyRef.current,
        challengeTitle: challenge.title,
        category: challenge.category,
        isNewsChallenge: challenge.isLiveNews || Boolean(challenge.isCached),
        timeTrialMedal,
        playerId: currentProfile.id,
        playerName: currentProfile.username || 'Driver',
        carId: player.carId,
        carColor: player.color,
        decalId: player.decalId,
        wheelStyle: player.wheelStyle,
        winnerName: isNoFinisherTimeout ? 'No Finisher (Timeout)' : winner.name,
        playerPosition: player.position,
        totalRaceTimeSec: Math.max(0.5, totalTimeSec),
        raceTimeLimitSec: endMeta.timeLimitSec,
        timedOut: endMeta.timedOut,
        endReason: endMeta.endReason,
        finishedCount: endMeta.finishedCount,
        finalWpm: finalMetrics.currentWpm || finalMetrics.averageWpm,
        averageWpm: finalMetrics.averageWpm,
        highestWpm: finalMetrics.highestWpm,
        finalAccuracy: finalMetrics.accuracy,
        correctChars: finalMetrics.correctChars,
        correctWords: finalMetrics.correctWords,
        incorrectChars: finalMetrics.incorrectChars,
        totalWordsTyped: finalMetrics.totalWordsTyped,
        totalDistanceM: trackSpec.totalDistanceM,
        finalSpeedKmh: player.speedKmh,
        isPersonalBestWpm:
          finalMetrics.averageWpm > currentProfile.bestWpm && finalMetrics.averageWpm > 0,
        wpmHistory: finalSamples,
        rankings: ordered.map((r) => ({
          id: r.id,
          name: r.name,
          isPlayer: r.isPlayer,
          position: r.position,
          carId: r.carId,
          color: r.color,
          averageWpm: Math.round(r.averageWpm || r.currentWpm),
          currentWpm: Math.round(r.currentWpm),
          accuracy: Math.round(r.accuracy * 10) / 10,
          progress: Math.round(r.progress * 1000) / 10,
          finishTimeSec: r.finished ? r.finishTimeSec : null,
          finishOrder: r.finishOrder ?? null,
          finished: r.finished,
        })),
      };

      let championshipPointsAwarded = 0;
      let championshipCompleted = false;

      if (kind === 'championship') {
        const applied = applyChampionshipRoundResult(championshipRef.current, summary);
        championshipPointsAwarded = applied.playerRoundPoints;
        championshipCompleted = applied.nextSession.completed;
        summary = {
          ...summary,
          championshipRound: championshipRef.current.currentRoundIndex + 1,
          championshipPointsEarned: applied.playerRoundPoints,
        };
        setChampionship(applied.nextSession);
      }

      const {
        updatedProfile,
        newlyUnlocked,
        newlyUnlockedCars: unlockedCars,
        dailyOutcome: outcome,
        finalResult,
        revealEvents,
      } = await recordRaceResult(currentProfile, summary, activeDailyRef.current, {
        championshipPointsAwarded,
        championshipCompleted,
        onlineRaceToken: endMeta.onlineRaceToken,
      });

      // Ignore stale async completion if user already launched a fresh Race Again session
      if (endMeta.sessionId !== raceSessionIdRef.current) return;

      setRaceResult(finalResult);
      setDailyOutcome(outcome);
      setProfile(updatedProfile);
      setNewlyUnlockedAchievements(newlyUnlocked);
      setNewlyUnlockedCars(unlockedCars);
      enqueueReveals(revealEvents);
    },
    [enqueueReveals]
  );

  // Launch an AI, Daily, Time Trial, or Championship Race (also used cleanly by Race Again)
  const startAIRace = useCallback(
    (opts?: {
      challenge?: TypingChallenge;
      carId?: CarModelId;
      carColor?: string;
      decalId?: CarDecalId;
      wheelStyle?: WheelStyleId;
      trackId?: TrackId;
      difficultyOverride?: AIDifficulty;
      raceKind?: ActiveRaceKind;
      dailyDef?: DailyChallengeDef | null;
      skipCountdown?: boolean;
      timeLimitSec?: number;
    }) => {
      if (countdownIntervalRef.current) {
        clearInterval(countdownIntervalRef.current);
        countdownIntervalRef.current = null;
      }

      const prof = profileRef.current;
      const diff = opts?.difficultyOverride || difficultyRef.current;
      const carId = opts?.carId || prof.selectedCarId;
      const carColor =
        opts?.carColor || prof.carColors[carId] || CAR_MAP[carId].defaultColor;
      const decalId = opts?.decalId ?? prof.carDecals[carId] ?? 'none';
      const wheelStyle = opts?.wheelStyle ?? prof.carWheels[carId] ?? 'alloy-silver';
      const trackId = opts?.trackId || prof.selectedTrackId || 'apex-international';
      const kind: ActiveRaceKind = opts?.raceKind || (opts?.dailyDef ? 'daily' : 'ai');
      const resolvedTimeLimitSec = Math.max(
        5,
        Math.round(
          opts?.timeLimitSec ??
            urlTimeLimitOverrideRef.current ??
            settingsRef.current.raceTimeLimitSec ??
            DEFAULT_RACE_TIME_LIMIT_SEC
        )
      );

      const diffBucket =
        diff === 'beginner' ? 'beginner' : diff === 'intermediate' ? 'intermediate' : 'advanced';
      const chosen =
        opts?.challenge || pickPracticeChallenge(diffBucket, usedChallengeIdsRef.current);

      usedChallengeIdsRef.current = [...usedChallengeIdsRef.current.slice(-5), chosen.id];

      const initialEngine = createTypingEngine(chosen.text);
      const rawGrid = createAIRaceGrid({
        playerName: prof.username || 'Driver',
        playerCarId: carId,
        playerColor: carColor,
        playerDecalId: decalId,
        playerWheelStyle: wheelStyle,
        playerNumber: CAR_MAP[carId].racingNumber,
        difficulty: diff,
        soloTimeTrial: kind === 'time-trial',
        seed: Date.now() % 10000,
      });
      // Attach visual-only 3D cosmetic loadout to the player's car (ZERO physics impact)
      const grid = rawGrid.map((r) =>
        r.isPlayer
          ? {
              ...r,
              cosmeticLoadout: {
                ...DEFAULT_CAR_LOADOUT,
                ...(prof.carLoadout || {}),
                paintHex: carColor,
                decalId,
                wheelStyle,
              },
            }
          : r
      );

      // Increment session token & completely reset all race/timer/coasting/submission refs
      raceSessionIdRef.current += 1;
      activeChallengeRef.current = chosen;
      activeTrackIdRef.current = trackId;
      activeRaceKindRef.current = kind;
      activeDailyRef.current = opts?.dailyDef || null;
      typingEngineRef.current = initialEngine;
      frozenPlayerMetricsRef.current = null;
      racersRef.current = grid;
      raceElapsedRef.current = 0;
      raceTimeLimitRef.current = resolvedTimeLimitSec;
      wpmHistoryRef.current = [{ sec: 0, wpm: 0, accuracy: 100 }];
      lastSampleSecRef.current = 0;
      finishTriggeredRef.current = false;
      raceEndedRef.current = false;
      postRaceCoastingRef.current = false;
      raceRunningRef.current = false;

      setActiveTrackId(trackId);
      setActiveRaceKind(kind);
      setActiveChallenge(chosen);
      setRacers(grid);
      setTypingMetrics(computeTypingMetrics(initialEngine, 0));
      setRaceElapsedSec(0);
      setRaceTimeLimitSec(resolvedTimeLimitSec);
      setRemainingTimeSec(resolvedTimeLimitSec);
      setRaceEnded(false);
      setRaceResult(null);
      setDailyOutcome(null);
      setNewlyUnlockedAchievements([]);
      setNewlyUnlockedCars([]);
      setPaused(false);
      setScreen('race');

      sceneManagerRef.current?.setTrack(trackId);
      sceneManagerRef.current?.clearRaceRigs();
      sceneManagerRef.current?.setViewMode('race');
      sceneManagerRef.current?.syncRacers(grid);

      const activeCarSpec = CAR_MAP[profileRef.current.selectedCarId] || CAR_MAP['apex-gtr'];
      const activeTrackSpec = TRACK_MAP[trackId] || TRACK_MAP['apex-international'];
      const resolvedWeather =
        sceneManagerRef.current?.getResolvedWeather() || activeTrackSpec.defaultWeather;
      soundEngine.setEngineProfile(activeCarSpec.engineProfile);

      if (opts?.skipCountdown) {
        setCountdown(null);
        sceneManagerRef.current?.setCountdownLights('go');
        raceRunningRef.current = true;
        soundEngine.startEngine(activeCarSpec.engineProfile);
        soundEngine.startAmbience(activeTrackSpec.ambienceType, resolvedWeather);
        return;
      }

      let count = 3;
      setCountdown(3);
      sceneManagerRef.current?.setCountdownLights('3');
      soundEngine.playCountdown(false);
      soundEngine.startEngine(activeCarSpec.engineProfile);
      soundEngine.updateEngineSpeed(0, 0.04, 1150, 0, 1, 0);
      soundEngine.startAmbience(activeTrackSpec.ambienceType, resolvedWeather);

      countdownIntervalRef.current = window.setInterval(() => {
        count -= 1;
        if (count >= 1) {
          setCountdown(count);
          sceneManagerRef.current?.setCountdownLights(String(count) as '2' | '1');
          soundEngine.playCountdown(false);
        } else {
          if (countdownIntervalRef.current) {
            clearInterval(countdownIntervalRef.current);
            countdownIntervalRef.current = null;
          }
          setCountdown('GO');
          sceneManagerRef.current?.setCountdownLights('go');
          soundEngine.playCountdown(true);
          soundEngine.startEngine(activeCarSpec.engineProfile);
          raceRunningRef.current = true;
          window.setTimeout(() => {
            setCountdown(null);
            sceneManagerRef.current?.setCountdownLights('off');
          }, 650);
        }
      }, 900);
    },
    []
  );

  // Convert Multiplayer Room state into live 3D racers
  const syncMultiplayerRoomToRacers = useCallback((room: MultiplayerRoomState, myId: string | null) => {
    const lanes = [-4.4, -1.5, 1.5, 4.4, -4.4, -1.5, 1.5, 4.4];
    const mapped: RacerState[] = room.players.map((p, idx) => ({
      id: p.id,
      name: p.username,
      isPlayer: p.id === myId,
      isAI: false,
      carId: p.carId,
      color: p.color,
      decalId: p.id === myId ? profileRef.current.carDecals[p.carId] : 'none',
      wheelStyle: p.id === myId ? profileRef.current.carWheels[p.carId] : 'alloy-silver',
      cosmeticLoadout: p.id === myId ? profileRef.current.carLoadout : undefined,
      racingNumber: CAR_MAP[p.carId]?.racingNumber || idx + 1,
      distanceM: p.distanceM,
      progress: p.progress,
      lap: Math.min(
        room.totalLaps,
        Math.floor((p.distanceM / Math.max(1, room.totalDistanceM)) * room.totalLaps) + 1
      ),
      speedKmh: p.speedKmh,
      laneOffset: lanes[idx % lanes.length],
      targetLaneOffset: lanes[idx % lanes.length],
      steerAngle: 0,
      wheelRotation: p.distanceM * 2.1,
      currentWpm: p.wpm,
      averageWpm: p.averageWpm,
      highestWpm: p.highestWpm,
      accuracy: p.accuracy,
      typingProgress: p.progress,
      position: p.position,
      finished: p.finished,
      finishTimeSec: p.finishTimeSec,
    }));
    const ranked = sortAndRankRacers(mapped);
    racersRef.current = ranked;
    setRacers(ranked);
    sceneManagerRef.current?.syncRacers(ranked);
  }, []);

  // Initialize Real WebSocket Multiplayer Client when entering Multiplayer screen
  const ensureMultiplayerClient = useCallback(() => {
    if (mpClientRef.current) {
      mpClientRef.current.connect();
      return mpClientRef.current;
    }
    const client = new MultiplayerClient({
      onStatusChange: setWsStatus,
      onRoomUpdate: (room, playerId) => {
        setMpRoom(room);
        setMpPlayerId(playerId);
        setMpError(null);
        if (room && room.status === 'countdown') {
          const mpLimit = room.timeLimitSec || DEFAULT_RACE_TIME_LIMIT_SEC;
          raceSessionIdRef.current += 1;
          activeRaceKindRef.current = 'multiplayer';
          activeDailyRef.current = null;
          activeChallengeRef.current = room.challenge;
          typingEngineRef.current = createTypingEngine(room.challenge.text);
          frozenPlayerMetricsRef.current = null;
          wpmHistoryRef.current = [{ sec: 0, wpm: 0, accuracy: 100 }];
          lastSampleSecRef.current = 0;
          finishTriggeredRef.current = false;
          raceEndedRef.current = false;
          postRaceCoastingRef.current = false;
          raceTimeLimitRef.current = mpLimit;
          setActiveRaceKind('multiplayer');
          setActiveChallenge(room.challenge);
          setRaceTimeLimitSec(mpLimit);
          setRemainingTimeSec(mpLimit);
          setRaceEnded(false);
          setRaceResult(null);
          setDailyOutcome(null);
          setPaused(false);
          setScreen('race');
          setCountdown(room.countdownValue);
          sceneManagerRef.current?.clearRaceRigs();
          sceneManagerRef.current?.setCountdownLights(
            room.countdownValue === 3 ? '3' : room.countdownValue === 2 ? '2' : '1'
          );
          soundEngine.playCountdown(false);
          syncMultiplayerRoomToRacers(room, playerId);
        } else if (room && room.status === 'racing') {
          syncMultiplayerRoomToRacers(room, playerId);
          if (typeof room.remainingSec === 'number') {
            setRemainingTimeSec(room.remainingSec);
          }
        }
      },
      onRaceStarted: (room, playerId) => {
        const mpLimit = room.timeLimitSec || DEFAULT_RACE_TIME_LIMIT_SEC;
        raceTimeLimitRef.current = mpLimit;
        raceRunningRef.current = true;
        raceEndedRef.current = false;
        postRaceCoastingRef.current = false;
        raceElapsedRef.current = 0;
        setRaceTimeLimitSec(mpLimit);
        setRemainingTimeSec(mpLimit);
        setRaceEnded(false);
        setCountdown('GO');
        sceneManagerRef.current?.setCountdownLights('go');
        const mpCarSpec = CAR_MAP[profileRef.current.selectedCarId] || CAR_MAP['apex-gtr'];
        const mpTrackSpec = TRACK_MAP[activeTrackIdRef.current] || TRACK_MAP['apex-international'];
        const mpWeather =
          sceneManagerRef.current?.getResolvedWeather() || mpTrackSpec.defaultWeather;
        soundEngine.playCountdown(true);
        soundEngine.startEngine(mpCarSpec.engineProfile);
        soundEngine.startAmbience(mpTrackSpec.ambienceType, mpWeather);
        window.setTimeout(() => {
          setCountdown(null);
          sceneManagerRef.current?.setCountdownLights('off');
        }, 650);
        setTypingMetrics(computeTypingMetrics(typingEngineRef.current, 0));
        syncMultiplayerRoomToRacers(room, playerId);
      },
      onRaceFinished: (room, playerId, onlineRaceToken) => {
        syncMultiplayerRoomToRacers(room, playerId);
        const mpLimit = room.timeLimitSec || raceTimeLimitRef.current || DEFAULT_RACE_TIME_LIMIT_SEC;
        const finishedCount = racersRef.current.filter((r) => r.finished).length;
        const timedOut = Boolean(room.timedOut);
        const endReason: RaceEndReason =
          room.endReason ||
          (timedOut ? (finishedCount === 0 ? 'timeout-none' : 'timeout-partial') : 'podium');
        const finalElapsed = timedOut ? mpLimit : Math.min(mpLimit, raceElapsedRef.current);
        const metrics =
          frozenPlayerMetricsRef.current ||
          computeTypingMetrics(typingEngineRef.current, finalElapsed);
        setRaceElapsedSec(finalElapsed);
        setRemainingTimeSec(timedOut ? 0 : Math.max(0, mpLimit - finalElapsed));
        finalizeRace(racersRef.current, metrics, finalElapsed, {
          endReason,
          timedOut,
          finishedCount,
          timeLimitSec: mpLimit,
          sessionId: raceSessionIdRef.current,
          onlineRaceToken,
        });
      },
      onError: (msg) => setMpError(msg),
    });
    mpClientRef.current = client;
    client.connect();
    return client;
  }, [finalizeRace, syncMultiplayerRoomToRacers]);

  useEffect(() => {
    return () => {
      if (countdownIntervalRef.current) clearInterval(countdownIntervalRef.current);
      soundEngine.stopAllRaceAudio();
      mpClientRef.current?.disconnect();
    };
  }, []);

  // Support ?autostart=1 and optional ?timeLimit=<seconds> query params
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const rawLimit = Number(params.get('timeLimit'));
    if (Number.isFinite(rawLimit) && rawLimit >= 5 && rawLimit <= 1800) {
      urlTimeLimitOverrideRef.current = Math.round(rawLimit);
    }
    if (params.get('autostart') === '1') {
      startAIRace({
        skipCountdown: true,
        timeLimitSec: urlTimeLimitOverrideRef.current ?? undefined,
      });
    }
  }, [startAIRace]);

  // Title Screen Enter/Space keyboard start handshake
  useEffect(() => {
    if (screen !== 'home' || showAuthModal) return;
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        startAIRace();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [screen, showAuthModal, startAIRace]);

  // Core Decoupled Race Simulation Loop (60Hz 3D physics, podium & timeout control, smooth post-race stop)
  useEffect(() => {
    let rafId = 0;
    let lastMs = performance.now();
    let hudAccum = 0;

    const loop = (now: number) => {
      const rawDt = (now - lastMs) / 1000;
      lastMs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      if (raceRunningRef.current && !pausedRef.current && !finishTriggeredRef.current && !raceEndedRef.current) {
        const limitSec = raceTimeLimitRef.current || DEFAULT_RACE_TIME_LIMIT_SEC;
        raceElapsedRef.current = Math.min(limitSec, raceElapsedRef.current + dt);

        const existingPlayer = racersRef.current.find((r) => r.isPlayer);
        let activeMetrics: TypingMetrics;
        if (existingPlayer?.finished && frozenPlayerMetricsRef.current) {
          activeMetrics = frozenPlayerMetricsRef.current;
        } else {
          typingEngineRef.current = tickTypingEngine(typingEngineRef.current, dt);
          activeMetrics = computeTypingMetrics(typingEngineRef.current, raceElapsedRef.current);
        }

        // Record WPM telemetry sample every 1.5s for post-race SVG performance graph
        if (raceElapsedRef.current - lastSampleSecRef.current >= 1.5) {
          lastSampleSecRef.current = raceElapsedRef.current;
          wpmHistoryRef.current.push({
            sec: Math.round(raceElapsedRef.current * 10) / 10,
            wpm: activeMetrics.currentWpm || activeMetrics.averageWpm,
            accuracy: activeMetrics.accuracy,
          });
        }

        if (activeRaceKindRef.current !== 'multiplayer') {
          const trackSpec = TRACK_MAP[activeTrackIdRef.current] || TRACK_MAP['apex-international'];
          const sim = stepRaceSimulation({
            racers: racersRef.current,
            playerMetrics: activeMetrics,
            targetCharCount: activeChallengeRef.current.text.length,
            totalDistanceM: trackSpec.totalDistanceM,
            totalLaps: trackSpec.defaultLaps,
            raceElapsedSec: raceElapsedRef.current,
            dt,
          });
          racersRef.current = sim.racers;
          if (sim.playerOvertook) {
            soundEngine.playOvertake();
          }

          sceneManagerRef.current?.syncRacers(sim.racers);

          const player = sim.racers.find((r) => r.isPlayer);
          if (player) {
            // Freeze player's typing metrics at the exact moment they cross the finish line
            if (player.finished && !frozenPlayerMetricsRef.current) {
              frozenPlayerMetricsRef.current = activeMetrics;
            }
            soundEngine.updateEngineSpeed(
              player.speedKmh,
              player.finished ? 0.15 : (player.throttle ?? 0),
              player.engineRpm,
              player.accelerationKmhPerSec ?? 0,
              player.gear,
              player.steerAngle
            );
          }

          const endEval = evaluateRaceEndCondition({
            racers: sim.racers,
            elapsedSec: raceElapsedRef.current,
            timeLimitSec: limitSec,
            podiumTarget: PODIUM_FINISH_TARGET,
          });

          if (endEval.ended && endEval.endReason) {
            const frozenRacers = rankRacersFinal(sim.racers);
            const frozenMetrics = frozenPlayerMetricsRef.current || activeMetrics;
            raceElapsedRef.current = endEval.clampedElapsedSec;
            racersRef.current = frozenRacers;
            setRacers(frozenRacers);
            setTypingMetrics(frozenMetrics);
            setRaceElapsedSec(endEval.clampedElapsedSec);
            setRemainingTimeSec(endEval.remainingSec);
            finalizeRace(frozenRacers, frozenMetrics, endEval.clampedElapsedSec, {
              endReason: endEval.endReason,
              timedOut: endEval.timedOut,
              finishedCount: endEval.finishedCount,
              timeLimitSec: limitSec,
              sessionId: raceSessionIdRef.current,
            });
          } else {
            hudAccum += dt;
            if (hudAccum >= 0.08) {
              hudAccum = 0;
              setRacers([...racersRef.current]);
              setTypingMetrics(activeMetrics);
              setRaceElapsedSec(raceElapsedRef.current);
              setRemainingTimeSec(endEval.remainingSec);
            }
          }
        } else {
          const me = racersRef.current.find((r) => r.isPlayer);
          if (me) {
            if (me.finished && !frozenPlayerMetricsRef.current) {
              frozenPlayerMetricsRef.current = activeMetrics;
            }
            soundEngine.updateEngineSpeed(
              me.speedKmh,
              me.finished ? 0.1 : (me.throttle ?? (me.speedKmh > 5 ? 0.65 : 0)),
              me.engineRpm,
              me.accelerationKmhPerSec ?? 0,
              me.gear,
              me.steerAngle
            );
          }
          hudAccum += dt;
          if (hudAccum >= 0.08) {
            hudAccum = 0;
            setRacers([...racersRef.current]);
            setTypingMetrics(activeMetrics);
            setRaceElapsedSec(raceElapsedRef.current);
            setRemainingTimeSec(Math.max(0, limitSec - raceElapsedRef.current));
          }
        }
      } else if (raceEndedRef.current && postRaceCoastingRef.current && !pausedRef.current) {
        // Post-race smooth deceleration: bring all 8 cars gracefully to 0 km/h without touching frozen timer/results
        const trackSpec = TRACK_MAP[activeTrackIdRef.current] || TRACK_MAP['apex-international'];
        const coast = stepPostRaceSmoothStop({
          racers: racersRef.current,
          totalDistanceM: trackSpec.totalDistanceM,
          targetCharCount: Math.max(1, activeChallengeRef.current.text.length),
          dt,
        });
        racersRef.current = coast.racers;
        sceneManagerRef.current?.syncRacers(coast.racers);

        const player = coast.racers.find((r) => r.isPlayer);
        if (player && !coast.allStopped) {
          soundEngine.updateEngineSpeed(
            player.speedKmh,
            0,
            player.engineRpm,
            player.accelerationKmhPerSec ?? 0,
            player.gear,
            player.steerAngle
          );
        } else if (coast.allStopped) {
          postRaceCoastingRef.current = false;
          soundEngine.stopAllRaceAudio();
        }
      }

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [finalizeRace]);

  const handleRaceTypingInput = (nextValue: string) => {
    if (
      !raceRunningRef.current ||
      pausedRef.current ||
      finishTriggeredRef.current ||
      raceEndedRef.current
    ) {
      return;
    }
    const player = racersRef.current.find((r) => r.isPlayer);
    if (player?.finished) return;

    const res = applyTypingInput(typingEngineRef.current, nextValue, raceElapsedRef.current);
    typingEngineRef.current = res.state;

    if (res.lastCharCorrect !== null) {
      soundEngine.playKeystroke(res.lastCharCorrect);
    }

    const metrics = computeTypingMetrics(res.state, raceElapsedRef.current);
    setTypingMetrics(metrics);

    if (activeRaceKindRef.current === 'multiplayer') {
      mpClientRef.current?.sendProgress(res.state.typed, metrics.currentWpm);
    }
  };

  const handleExitRaceToHome = () => {
    if (countdownIntervalRef.current) {
      clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
    raceSessionIdRef.current += 1;
    raceRunningRef.current = false;
    raceEndedRef.current = false;
    postRaceCoastingRef.current = false;
    finishTriggeredRef.current = false;
    frozenPlayerMetricsRef.current = null;
    soundEngine.stopAllRaceAudio();
    if (activeRaceKindRef.current === 'multiplayer') {
      mpClientRef.current?.leaveRoom();
    }
    setPaused(false);
    setRaceEnded(false);
    setCountdown(null);
    setRaceResult(null);
    setDailyOutcome(null);
    setScreen('home');
  };

  const handleNavigate = (target: ScreenId) => {
    soundEngine.playMenuTransition();
    if (target === 'multiplayer') {
      ensureMultiplayerClient();
    }
    if (target === 'practice') {
      setPracticeChallenge(null);
    }
    setScreen(target);
  };

  const handleSaveGarageSelection = (
    carId: CarModelId,
    color: string,
    decalId?: CarDecalId,
    wheelStyle?: WheelStyleId
  ) => {
    const carSpec = CAR_MAP[carId] || CAR_MAP['apex-gtr'];
    soundEngine.playCarSelect(carSpec.engineProfile);
    const updated = updateProfileCarSelection(profile, carId, color, decalId, wheelStyle);
    setProfile(updated);
    syncProfileToServer(updated);
  };

  const handleSaveFullGarageSetup = (params: {
    carId: CarModelId;
    color: string;
    decalId: CarDecalId;
    wheelStyle: WheelStyleId;
    numberPlateText: string;
    secondaryHex: string;
    dashboardCustomization: DashboardCustomization;
  }) => {
    soundEngine.playUiClick();
    const base = updateProfileCarSelection(
      profile,
      params.carId,
      params.color,
      params.decalId,
      params.wheelStyle
    );
    const updated: UserProfile = {
      ...base,
      carLoadout: {
        ...base.carLoadout,
        paintHex: params.color,
        secondaryHex: params.secondaryHex,
        numberPlateText: params.numberPlateText,
      },
      dashboardCustomization: params.dashboardCustomization,
    };
    setProfile(updated);
    syncProfileToServer(updated);
  };

  const handlePurchaseCosmetic = async (itemId: string) => {
    const res = await purchaseRewardItem(profileRef.current, itemId);
    if (res.ok && res.updatedProfile) {
      soundEngine.playCosmeticUnlock();
      setProfile(res.updatedProfile);
      if (res.revealEvent) enqueueReveals([res.revealEvent]);
    }
    return { ok: res.ok, error: res.error };
  };

  const handleEquipCosmetic = async (itemId: string) => {
    const res = await equipRewardItem(profileRef.current, itemId);
    if (res.ok && res.updatedProfile) {
      soundEngine.playUiClick();
      setProfile(res.updatedProfile);
      sceneManagerRef.current?.setHeroCosmetics(res.updatedProfile.carLoadout);
    }
    return { ok: res.ok, error: res.error };
  };

  const handleCompletePracticeSession = async (payload: PracticeCompletionPayload) => {
    const res = await submitVerifiedPracticeSession(profileRef.current, payload);
    soundEngine.playCoinReward();
    setProfile(res.updatedProfile);
    enqueueReveals(res.revealEvents);
  };

  const handleEquipDecalAndOpenGarage = (decalId: CarDecalId) => {
    const carId = profile.selectedCarId;
    const color = profile.carColors[carId] || CAR_MAP[carId].defaultColor;
    const wheel = profile.carWheels[carId] || 'alloy-silver';
    const updated = updateProfileCarSelection(profile, carId, color, decalId, wheel);
    setProfile(updated);
    syncProfileToServer(updated);
    setRaceResult(null);
    setDailyOutcome(null);
    setScreen('garage');
  };

  const handleQuickUsernameChange = (nextName: string) => {
    const updated = { ...profile, username: nextName };
    setProfile(updated);
    saveLocalProfile(updated);
  };

  const handleTrackChange = (trackId: TrackId) => {
    soundEngine.playUiClick();
    setActiveTrackId(trackId);
    const updated = { ...profile, selectedTrackId: trackId };
    setProfile(updated);
    saveLocalProfile(updated);
    syncProfileToServer(updated);
  };

  const handleAddFriend = (friendUsername: string) => {
    const cleaned = friendUsername.trim().slice(0, 22);
    if (cleaned.length < 2) return;
    if (profile.friends.some((f) => f.toLowerCase() === cleaned.toLowerCase())) return;
    const updated = { ...profile, friends: [...profile.friends, cleaned] };
    setProfile(updated);
    syncProfileToServer(updated);
  };

  const handleStartChampionshipRound = (round: ChampionshipRoundDef) => {
    const challenge: TypingChallenge = {
      id: `champ-round-${round.roundNumber}`,
      title: round.title,
      text: round.paragraph,
      category: 'Practice',
      difficulty: round.difficulty === 'beginner' ? 'beginner' : round.difficulty === 'intermediate' ? 'intermediate' : 'advanced',
      source: 'TYPE RUSH Championship Cup',
      publishedAt: new Date().toISOString().slice(0, 10),
      isLiveNews: false,
    };
    startAIRace({
      challenge,
      trackId: round.trackId,
      difficultyOverride: round.difficulty,
      raceKind: 'championship',
    });
  };

  const isMultiplayerRace = activeRaceKind === 'multiplayer';
  const dailyCompletedToday = profile.completedDailyDates.includes(dailyChallenge.dateKey);

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#17191D] text-white">
      {/* Persistent Isolated 3D WebGL Canvas Container */}
      <div
        ref={canvasMountRef}
        data-testid="three-canvas-container"
        className={`fixed top-0 left-0 right-0 z-0 transition-[height] duration-200 ${
          screen === 'race' ? 'h-[54vh] md:h-[63vh]' : 'h-screen'
        }`}
      />

      {/* Home Screen */}
      {screen === 'home' && (
        <HomeScreen
          profile={profile}
          difficulty={difficulty}
          selectedTrackId={activeTrackId}
          disabledTracks={adminConfig.disabledTracks}
          dailyCompletedToday={dailyCompletedToday}
          activeAnnouncement={announcements[0] || null}
          onChangeDifficulty={(d) => {
            setDifficulty(d);
            setSettings((prev) => ({ ...prev, defaultDifficulty: d }));
          }}
          onChangeTrack={handleTrackChange}
          onQuickUsernameChange={handleQuickUsernameChange}
          onPlayRace={() => {
            soundEngine.playUiClick();
            startAIRace({ trackId: activeTrackId, raceKind: 'ai' });
          }}
          onNavigate={handleNavigate}
          onOpenAuth={() => {
            soundEngine.playUiClick();
            setShowAuthModal(true);
          }}
          onSignOut={async () => {
            soundEngine.playUiClick();
            await Promise.allSettled([logoutAccount(), signOutFirebaseUser()]);
            setAuthToken(null);
            const guest = createGuestProfile('Racer');
            saveLocalProfile(guest);
            setProfile(guest);
          }}
        />
      )}

      {/* Daily Featured Typing Challenge Screen */}
      {screen === 'daily' && (
        <DailyChallengeScreen
          profile={profile}
          daily={dailyChallenge}
          onStartDaily={() => {
            soundEngine.playUiClick();
            startAIRace({
              challenge: dailyChallenge.challenge,
              difficultyOverride: dailyChallenge.difficulty,
              raceKind: 'daily',
              dailyDef: dailyChallenge,
            });
          }}
          onEquipDecalInGarage={handleEquipDecalAndOpenGarage}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Solo Time Trial Screen */}
      {screen === 'timetrial' && (
        <TimeTrialScreen
          profile={profile}
          disabledTracks={adminConfig.disabledTracks}
          onSelectTrack={handleTrackChange}
          onStartTimeTrial={(trackId, challenge) => {
            soundEngine.playUiClick();
            startAIRace({
              challenge,
              trackId,
              raceKind: 'time-trial',
            });
          }}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* 3-Round Championship Series Screen */}
      {screen === 'championship' && (
        <ChampionshipScreen
          profile={profile}
          session={championship}
          onStartRound={(round) => {
            soundEngine.playUiClick();
            handleStartChampionshipRound(round);
          }}
          onResetSeason={() => {
            soundEngine.playUiClick();
            setChampionship(createChampionshipSession());
          }}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* 3D Garage Screen */}
      {screen === 'garage' && (
        <GarageScreen
          profile={profile}
          disabledCars={adminConfig.disabledCars}
          initialPreviewItem={garagePreviewItem}
          onPreviewCar={(carId, color, decalId, wheelStyle, cosmeticLoadout) => {
            sceneManagerRef.current?.setHeroCar(carId, color, decalId, wheelStyle);
            if (cosmeticLoadout) {
              sceneManagerRef.current?.setHeroCosmetics(cosmeticLoadout);
            }
          }}
          onRotateCar={(delta) => sceneManagerRef.current?.rotateGarageBy(delta)}
          onZoomGarage={(delta) => sceneManagerRef.current?.zoomGarageBy(delta)}
          onSetGarageAngle={(angle) => sceneManagerRef.current?.setGarageCameraAngle(angle)}
          onSaveGarageSetup={handleSaveFullGarageSetup}
          onEquipItem={handleEquipCosmetic}
          onPurchaseItem={handlePurchaseCosmetic}
          onOpenShop={() => {
            setGaragePreviewItem(null);
            handleNavigate('shop');
          }}
          onOpenDailyChallenge={() => handleNavigate('daily')}
          onBack={() => {
            setGaragePreviewItem(null);
            handleNavigate('home');
          }}
          onStartRaceWithCar={(carId, color, decalId, wheelStyle) => {
            handleSaveGarageSelection(carId, color, decalId, wheelStyle);
            startAIRace({
              carId,
              carColor: color,
              decalId,
              wheelStyle,
              trackId: activeTrackId,
              raceKind: 'ai',
            });
          }}
        />
      )}

      {/* Virtual Cosmetic Shop Screen */}
      {screen === 'shop' && (
        <CosmeticShopScreen
          profile={profile}
          onPurchaseItem={handlePurchaseCosmetic}
          onEquipItem={handleEquipCosmetic}
          onPreviewInGarage={(item) => {
            setGaragePreviewItem(item);
            handleNavigate('garage');
          }}
          onOpenRewards={() => handleNavigate('rewards')}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Competitive Rankings & 7-League Ladder */}
      {screen === 'rankings' && (
        <RankingsScreen
          profile={profile}
          onOpenMultiplayer={() => handleNavigate('multiplayer')}
          onOpenLeaderboard={() => handleNavigate('leaderboard')}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Permanent Achievement Badges */}
      {screen === 'achievements' && (
        <AchievementsScreen
          profile={profile}
          onReplayReveal={(ev) => enqueueReveals([ev])}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Daily Streak & 6 Automatic Milestones */}
      {screen === 'streak' && (
        <StreakScreen
          profile={profile}
          onUpdateTimezone={(tz) => {
            const updated = { ...profile, timezone: tz };
            setProfile(updated);
            syncProfileToServer(updated);
          }}
          onStartStreakChallenge={() => {
            setPracticeChallenge(null);
            handleNavigate('practice');
          }}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Player Rewards Dashboard & Permanent Inventory */}
      {screen === 'rewards' && (
        <RewardsScreen
          profile={profile}
          onEquipItem={handleEquipCosmetic}
          onOpenShop={() => handleNavigate('shop')}
          onOpenGarage={() => handleNavigate('garage')}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Personal Improvement Dashboard & Graphs */}
      {screen === 'stats' && (
        <StatisticsScreen
          profile={profile}
          onStartRace={() => startAIRace({ trackId: activeTrackId, raceKind: 'ai' })}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Live 3D Racing Screen */}
      {screen === 'race' && (
        <>
          <LiveRaceScreen
            challenge={activeChallenge}
            racers={racers}
            metrics={typingMetrics}
            countdown={countdown}
            raceElapsedSec={raceElapsedSec}
            remainingTimeSec={remainingTimeSec}
            raceTimeLimitSec={raceTimeLimitSec}
            raceEnded={raceEnded}
            podiumTarget={Math.min(PODIUM_FINISH_TARGET, Math.max(1, racers.length))}
            totalDistanceM={activeTrackSpec.totalDistanceM}
            totalLaps={activeTrackSpec.defaultLaps}
            cameraMode={cameraMode}
            muted={settings.muted}
            paused={paused}
            isMultiplayer={isMultiplayerRace}
            roomCode={mpRoom?.code}
            carLabels={carLabels}
            dashboardThemeId={profile.equippedDashboardThemeId}
            dashboardCustomization={profile.dashboardCustomization}
            onTypeInput={handleRaceTypingInput}
            onToggleCamera={() => {
              const next: CameraMode =
                cameraMode === 'third-person' ? 'first-person' : 'third-person';
              setCameraMode(next);
              sceneManagerRef.current?.setCameraMode(next);
            }}
            onToggleMute={() => setSettings((prev) => ({ ...prev, muted: !prev.muted }))}
            onTogglePause={() => {
              if (raceEndedRef.current) return;
              setPaused((prev) => {
                const next = !prev;
                if (next) {
                  soundEngine.stopAllRaceAudio();
                } else if (raceRunningRef.current) {
                  const carSpec = CAR_MAP[profileRef.current.selectedCarId] || CAR_MAP['apex-gtr'];
                  const tSpec = TRACK_MAP[activeTrackIdRef.current] || TRACK_MAP['apex-international'];
                  const weather = sceneManagerRef.current?.getResolvedWeather() || tSpec.defaultWeather;
                  soundEngine.startEngine(carSpec.engineProfile);
                  soundEngine.startAmbience(tSpec.ambienceType, weather);
                }
                return next;
              });
            }}
            onRestart={() =>
              startAIRace({
                challenge: activeChallenge,
                trackId: activeTrackId,
                raceKind: activeRaceKind,
                dailyDef: activeDailyRef.current,
              })
            }
            onExitHome={handleExitRaceToHome}
          />

          {raceResult && (
            <RaceResultsModal
              result={raceResult}
              newlyUnlockedAchievements={newlyUnlockedAchievements}
              newlyUnlockedCars={newlyUnlockedCars}
              dailyOutcome={dailyOutcome}
              championshipCanContinue={activeRaceKind === 'championship'}
              onContinueChampionship={() => {
                setRaceResult(null);
                setDailyOutcome(null);
                setScreen('championship');
              }}
              onEquipDecal={handleEquipDecalAndOpenGarage}
              onRaceAgain={() => {
                if (isMultiplayerRace) {
                  setRaceResult(null);
                  setScreen('multiplayer');
                } else if (activeRaceKind === 'daily') {
                  startAIRace({
                    challenge: dailyChallenge.challenge,
                    difficultyOverride: dailyChallenge.difficulty,
                    raceKind: 'daily',
                    dailyDef: dailyChallenge,
                  });
                } else if (activeRaceKind === 'time-trial') {
                  startAIRace({
                    challenge: activeChallenge,
                    trackId: activeTrackId,
                    raceKind: 'time-trial',
                  });
                } else {
                  startAIRace({ trackId: activeTrackId, raceKind: 'ai' });
                }
              }}
              onReturnHome={handleExitRaceToHome}
              onViewStats={() => {
                setRaceResult(null);
                setDailyOutcome(null);
                setScreen('profile');
              }}
            />
          )}
        </>
      )}

      {/* Practice Mode */}
      {screen === 'practice' && (
        <PracticeScreen
          initialChallenge={practiceChallenge}
          customChallenges={customChallenges}
          personalBestWpm={profile.practiceBestWpm}
          onUpdatePersonalBest={(wpm) => {
            const updated = {
              ...profile,
              practiceBestWpm: Math.max(profile.practiceBestWpm, wpm),
            };
            setProfile(updated);
            syncProfileToServer(updated);
          }}
          onCompletePractice={handleCompletePracticeSession}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* News Challenges */}
      {screen === 'news' && (
        <NewsScreen
          onRaceWithChallenge={(article) =>
            startAIRace({ challenge: article, trackId: activeTrackId, raceKind: 'ai' })
          }
          onPracticeWithChallenge={(article) => {
            setPracticeChallenge(article);
            setScreen('practice');
          }}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Real Online Multiplayer Lobby */}
      {screen === 'multiplayer' && (
        <MultiplayerScreen
          profile={profile}
          connectionStatus={wsStatus}
          room={mpRoom}
          myPlayerId={mpPlayerId}
          errorMessage={mpError}
          onQuickMatchmake={() => {
            const c = ensureMultiplayerClient();
            const color =
              profile.carColors[profile.selectedCarId] ||
              CAR_MAP[profile.selectedCarId].defaultColor;
            c.quickMatchmake({
              username: profile.username || 'Driver',
              carId: profile.selectedCarId,
              color,
            });
          }}
          onCreateRoom={(isPublic) => {
            const c = ensureMultiplayerClient();
            const color =
              profile.carColors[profile.selectedCarId] ||
              CAR_MAP[profile.selectedCarId].defaultColor;
            c.createRoom({
              username: profile.username || 'Driver',
              carId: profile.selectedCarId,
              color,
              isPublic,
            });
          }}
          onJoinRoom={(code) => {
            const c = ensureMultiplayerClient();
            const color =
              profile.carColors[profile.selectedCarId] ||
              CAR_MAP[profile.selectedCarId].defaultColor;
            c.joinRoom({
              code,
              username: profile.username || 'Driver',
              carId: profile.selectedCarId,
              color,
            });
          }}
          onToggleReady={(ready) => mpClientRef.current?.setReady(ready)}
          onStartRace={() => mpClientRef.current?.startRace()}
          onLeaveRoom={() => mpClientRef.current?.leaveRoom()}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Leaderboard */}
      {screen === 'leaderboard' && (
        <LeaderboardScreen
          profile={profile}
          onAddFriend={handleAddFriend}
          onOpenAuth={() => setShowAuthModal(true)}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Player Profile */}
      {screen === 'profile' && (
        <ProfileScreen
          profile={profile}
          onSaveProfile={async (updates) => {
            const next = { ...profile, ...updates };
            const res = await syncProfileToServer(next);
            if (res.error) return res.error;
            setProfile(res.profile);
            return null;
          }}
          onOpenAuth={() => setShowAuthModal(true)}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Settings */}
      {screen === 'settings' && (
        <SettingsScreen
          settings={settings}
          onChangeSettings={(next) => {
            setSettings(next);
            setCameraMode(next.defaultCamera);
            setDifficulty(next.defaultDifficulty);
          }}
          onOpenAdmin={() => handleNavigate('admin')}
          onBack={() => handleNavigate('home')}
        />
      )}

      {/* Admin & Race Control Operations Console */}
      {screen === 'admin' && (
        <AdminScreen
          profile={profile}
          adminConfig={adminConfig}
          onUpdateAdminConfig={setAdminConfig}
          onRefreshAnnouncements={refreshLiveContent}
          onOpenAuth={() => setShowAuthModal(true)}
          onBack={() => handleNavigate('settings')}
        />
      )}

      {/* Auth Modal */}
      {showAuthModal && (
        <AuthModal
          onSuccess={(authedProfile) => {
            setProfile(authedProfile);
            setActiveTrackId(authedProfile.selectedTrackId || 'apex-international');
            setShowAuthModal(false);
          }}
          onClose={() => setShowAuthModal(false)}
        />
      )}

      {/* Animated Achievement, Promotion, Streak & Cosmetic Unlock Overlay */}
      <RewardUnlockOverlay
        events={revealQueue}
        onDismissCurrent={() => setRevealQueue((prev) => prev.slice(1))}
        onDismissAll={() => setRevealQueue([])}
      />
    </div>
  );
}
