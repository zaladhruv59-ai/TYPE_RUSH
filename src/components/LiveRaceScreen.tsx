import React, { useEffect, useRef } from 'react';
import {
  Camera,
  Clock,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Home,
} from 'lucide-react';
import type {
  CameraMode,
  RacerState,
  TypingChallenge,
  TypingMetrics,
} from '../types/game';
import type { ProjectedCarLabel } from '../three/RaceSceneManager';
import { formatCountdownTimer } from '../engine/raceController';
import {
  DASHBOARD_THEME_MAP,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
  type DashboardCustomization,
  type DashboardThemeId,
} from '../data/cosmetics';

interface LiveRaceScreenProps {
  challenge: TypingChallenge;
  racers: RacerState[];
  metrics: TypingMetrics;
  countdown: number | 'GO' | null;
  raceElapsedSec: number;
  remainingTimeSec: number;
  raceTimeLimitSec: number;
  raceEnded: boolean;
  podiumTarget: number;
  totalDistanceM: number;
  totalLaps: number;
  cameraMode: CameraMode;
  muted: boolean;
  paused: boolean;
  isMultiplayer: boolean;
  roomCode?: string;
  carLabels: ProjectedCarLabel[];
  dashboardThemeId?: DashboardThemeId;
  dashboardCustomization?: DashboardCustomization;
  onTypeInput: (value: string) => void;
  onToggleCamera: () => void;
  onToggleMute: () => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onExitHome: () => void;
}

function formatRaceTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export const LiveRaceScreen: React.FC<LiveRaceScreenProps> = ({
  challenge,
  racers,
  metrics,
  countdown,
  raceElapsedSec,
  remainingTimeSec,
  raceTimeLimitSec,
  raceEnded,
  podiumTarget,
  totalDistanceM,
  totalLaps,
  cameraMode,
  muted,
  paused,
  isMultiplayer,
  roomCode,
  carLabels,
  dashboardThemeId = 'classic-racing',
  dashboardCustomization = DEFAULT_DASHBOARD_CUSTOMIZATION,
  onTypeInput,
  onToggleCamera,
  onToggleMute,
  onTogglePause,
  onRestart,
  onExitHome,
}) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const activeCharRef = useRef<HTMLSpanElement | null>(null);

  const theme = DASHBOARD_THEME_MAP[dashboardThemeId] || DASHBOARD_THEME_MAP['classic-racing'];
  const accentHex = dashboardCustomization.accentOverride || theme.accentHex;
  const speedStyle = dashboardCustomization.speedometerStyle || theme.speedometerStyle;
  const rpmStyle = dashboardCustomization.rpmBarStyle || 'segmented';
  const panelStyle: React.CSSProperties = {
    backgroundColor: theme.panelBg,
    borderColor: theme.panelBorder,
    borderRadius: theme.cardRadius,
    boxShadow: theme.glowShadow,
  };

  const player = racers.find((r) => r.isPlayer) || racers[0];
  const sortedRacers = [...racers].sort((a, b) => a.position - b.position);
  const distanceRemainingM = Math.max(0, Math.round(totalDistanceM - (player?.distanceM ?? 0)));
  const speedKmh = Math.round(player?.speedKmh ?? 0);
  const engineRpm = Math.round(player?.engineRpm ?? 1100);
  const gear = player?.gear ?? 1;
  const rpmPct = Math.min(100, Math.max(6, Math.round(((engineRpm - 900) / 7600) * 100)));
  const raceLocked = countdown !== null && countdown !== 'GO';
  const playerFinished = Boolean(player?.finished);
  const inputDisabled = raceLocked || paused || raceEnded || playerFinished;
  const finishedCount = racers.filter((r) => r.finished).length;
  const countdownCritical = remainingTimeSec <= 10;
  const countdownWarning = !countdownCritical && remainingTimeSec <= 30;

  // Auto-focus typing input when race becomes active or unpaused
  useEffect(() => {
    if (!inputDisabled) {
      inputRef.current?.focus({ preventScroll: true });
    }
  }, [inputDisabled]);

  // Keep active typed character smoothly scrolled into view
  useEffect(() => {
    activeCharRef.current?.scrollIntoView({
      block: 'nearest',
      inline: 'nearest',
    });
  }, [metrics.cursorIndex]);

  const focusTypingInput = () => {
    if (!inputDisabled) {
      inputRef.current?.focus({ preventScroll: true });
    }
  };

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col">
      {/* === UPPER ~63% LIVE 3D RACING VIEWPORT HUD OVERLAY === */}
      <div className="relative h-[54vh] md:h-[63vh] w-full overflow-hidden pointer-events-none">
        {/* Projected 3D Car Floating Markers */}
        {carLabels.map(
          (lbl) =>
            lbl.visible && (
              <div
                key={lbl.id}
                style={{
                  transform: `translate(-50%, -100%) translate(${Math.round(lbl.x)}px, ${Math.round(lbl.y)}px)`,
                }}
                className={`absolute top-0 left-0 px-1.5 py-0.5 rounded text-[10px] font-mono-num font-bold whitespace-nowrap ${
                  lbl.isPlayer
                    ? 'bg-[#FF6B2C] text-white'
                    : 'bg-[#17191D]/85 text-[#E5E7EB] border border-[#363B44]'
                }`}
              >
                P{lbl.position} {lbl.isPlayer ? 'YOU' : lbl.name.split(' ')[0]} · {lbl.wpm}
              </div>
            )
        )}

        {/* Top-Left Primary Motorsport Race Telemetry */}
        <div className="absolute top-3 left-3 md:top-4 md:left-4 flex items-center gap-2 md:gap-3">
          <div
            data-testid="hud-theme-cluster"
            data-theme={theme.id}
            style={panelStyle}
            className="border px-3.5 py-2 flex items-baseline gap-1.5"
          >
            <span className="text-[11px] uppercase tracking-wider font-semibold" style={{ color: theme.mutedHex }}>
              POS
            </span>
            <span
              data-testid="hud-position"
              className="font-display font-extrabold text-3xl leading-none tabular-nums"
              style={{ color: accentHex }}
            >
              {player?.position ?? 1}
            </span>
            <span className="font-mono-num text-xs" style={{ color: theme.mutedHex }}>/{racers.length}</span>
          </div>

          <div style={panelStyle} className="border px-3 py-2 flex items-center gap-3.5 md:gap-4">
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Lap</div>
              <div className="font-mono-num text-sm md:text-base font-bold text-white">
                {player?.lap ?? 1}/{totalLaps}
              </div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0] flex items-center gap-1">
                <Clock className="w-2.5 h-2.5 text-[#FF6B2C]" />
                <span>Time Left</span>
              </div>
              <div
                data-testid="hud-countdown-timer"
                title={`Race time limit: ${Math.round(raceTimeLimitSec / 60)} min`}
                className={`font-mono-num text-sm md:text-base font-extrabold tabular-nums ${
                  countdownCritical
                    ? 'text-[#E5484D]'
                    : countdownWarning
                      ? 'text-[#F5B73B]'
                      : 'text-white'
                }`}
              >
                {formatCountdownTimer(remainingTimeSec)}
              </div>
            </div>
            <div className="hidden sm:block">
              <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Elapsed</div>
              <div
                data-testid="hud-timer"
                className="font-mono-num text-sm md:text-base font-bold text-[#D0D4DC]"
              >
                {formatRaceTime(raceElapsedSec)}
              </div>
            </div>
            {podiumTarget > 1 && (
              <div className="hidden md:block">
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0] flex items-center gap-1">
                  <Flag className="w-2.5 h-2.5 text-[#35B779]" />
                  <span>Podium</span>
                </div>
                <div
                  data-testid="hud-podium-count"
                  className="font-mono-num text-sm md:text-base font-bold text-white"
                >
                  {Math.min(finishedCount, podiumTarget)}/{podiumTarget}
                </div>
              </div>
            )}
            <div className="hidden lg:block">
              <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Remaining</div>
              <div className="font-mono-num text-sm md:text-base font-bold text-white">
                {distanceRemainingM}m
              </div>
            </div>
          </div>

          {isMultiplayer && roomCode && (
            <div className="hidden lg:block bg-[#17191D]/90 border border-[#2E333B] rounded-md px-3 py-2 text-xs text-[#A5A9B0]">
              Room <span className="font-mono-num text-white font-bold">{roomCode}</span>
            </div>
          )}
        </div>

        {/* Top-Center Utility Controls (Camera Switch, Mute, Pause) */}
        <div className="pointer-events-auto absolute top-3 left-1/2 -translate-x-1/2 hidden md:flex items-center gap-1.5 bg-[#17191D]/90 border border-[#2E333B] rounded-md p-1">
          <button
            type="button"
            tabIndex={-1}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
              focusTypingInput();
            }}
            className="h-8 px-3 rounded bg-[#24272C] hover:bg-[#2F343D] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
          >
            <Camera className="w-3.5 h-3.5 text-[#FF6B2C]" />
            <span>{cameraMode === 'third-person' ? '3rd Person' : '1st Person'}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label={muted ? 'Unmute audio' : 'Mute audio'}
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleMute();
              focusTypingInput();
            }}
            className="h-8 w-8 rounded bg-[#24272C] hover:bg-[#2F343D] text-white flex items-center justify-center cursor-pointer"
          >
            {muted ? <VolumeX className="w-3.5 h-3.5 text-[#A5A9B0]" /> : <Volume2 className="w-3.5 h-3.5" />}
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause race"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="h-8 px-2.5 rounded bg-[#24272C] hover:bg-[#2F343D] text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Pause className="w-3.5 h-3.5" />
            <span>Pause</span>
          </button>
        </div>

        {/* Mobile Compact Camera + Pause Controls */}
        <div className="pointer-events-auto absolute top-3 right-3 flex md:hidden items-center gap-1.5">
          <button
            type="button"
            tabIndex={-1}
            aria-label="Switch camera view"
            onClick={(e) => {
              e.currentTarget.blur();
              onToggleCamera();
              focusTypingInput();
            }}
            className="h-9 px-2.5 rounded bg-[#17191D]/90 border border-[#343942] text-xs font-medium text-white inline-flex items-center gap-1 cursor-pointer"
          >
            <Camera className="w-3.5 h-3.5 text-[#FF6B2C]" />
            <span>{cameraMode === 'third-person' ? '3P' : '1P'}</span>
          </button>
          <button
            type="button"
            tabIndex={-1}
            aria-label="Pause race"
            onClick={(e) => {
              e.currentTarget.blur();
              onTogglePause();
            }}
            className="h-9 w-9 rounded bg-[#17191D]/90 border border-[#343942] text-white flex items-center justify-center cursor-pointer"
          >
            <Pause className="w-4 h-4" />
          </button>
        </div>

        {/* Top-Right Live 8-Car Standings Leaderboard */}
        <div
          aria-label="Live Race Standings"
          style={panelStyle}
          className="hidden md:block absolute top-4 right-4 w-64 border p-2.5"
        >
          <div className="flex items-center justify-between text-[10px] uppercase tracking-wider text-[#A5A9B0] pb-1.5 mb-1 border-b border-[#2A2E35] px-1">
            <span>Live Grid ({sortedRacers.length})</span>
            <span>WPM / ACC</span>
          </div>
          <div className="space-y-1">
            {sortedRacers.map((r) => (
              <div
                key={r.id}
                className={`flex items-center justify-between px-1.5 py-1 rounded text-xs ${
                  r.isPlayer
                    ? 'bg-[#FF6B2C]/20 text-white font-semibold'
                    : 'text-[#D0D4DC]'
                }`}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span
                    className={`font-mono-num w-4 text-right font-bold ${
                      r.position === 1 ? 'text-[#FF6B2C]' : 'text-[#A5A9B0]'
                    }`}
                  >
                    {r.position}
                  </span>
                  <span
                    className="w-2 h-2 rounded-xs shrink-0"
                    style={{ backgroundColor: r.color }}
                  />
                  <span className="truncate">{r.name}</span>
                </div>
                <div className="font-mono-num text-[11px] shrink-0 ml-2 flex items-center gap-1.5">
                  {r.finished ? (
                    <span className="text-[#35B779] font-bold">FIN</span>
                  ) : (
                    <>
                      <span className="text-white font-semibold">{Math.round(r.currentWpm)}</span>
                      <span className="text-[#A5A9B0]">{Math.round(r.accuracy)}%</span>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom-Left Live Customizable Speedometer, RPM Bar & Track Progress Strip */}
        <div className="absolute bottom-3 left-3 md:bottom-4 md:left-4 flex items-end gap-3">
          <div style={panelStyle} className="border px-3.5 py-2.5 min-w-[168px]">
            <div className="flex items-baseline justify-between gap-2">
              <div className="flex items-baseline gap-1.5">
                <span
                  data-testid="hud-speed"
                  className="font-display font-extrabold text-3xl md:text-4xl leading-none tabular-nums"
                  style={{ color: theme.textHex }}
                >
                  {speedKmh}
                </span>
                <span className="text-[10px] font-semibold uppercase tracking-wider" style={{ color: theme.mutedHex }}>
                  km/h
                </span>
              </div>
              <span
                className="font-mono-num text-xs font-extrabold px-1.5 py-0.5 rounded"
                style={{ backgroundColor: `${accentHex}28`, color: accentHex }}
              >
                G{gear}
              </span>
            </div>

            {/* Visual-Only RPM Gauge (Segmented / Smooth / Minimal) */}
            {rpmStyle === 'segmented' ? (
              <div className="mt-2 flex items-center gap-0.5 h-2">
                {Array.from({ length: 12 }).map((_, i) => {
                  const lit = ((i + 1) / 12) * 100 <= rpmPct;
                  const segColor =
                    i >= 9 ? theme.rpmColors[2] : i >= 5 ? theme.rpmColors[1] : theme.rpmColors[0];
                  return (
                    <span
                      key={i}
                      className="flex-1 h-full rounded-[2px] transition-opacity duration-75"
                      style={{
                        backgroundColor: lit ? segColor : 'rgba(255,255,255,0.1)',
                        opacity: lit ? 1 : 0.45,
                      }}
                    />
                  );
                })}
              </div>
            ) : rpmStyle === 'smooth' ? (
              <div className="mt-2 h-2 bg-white/10 rounded-full overflow-hidden">
                <div
                  className="h-full transition-all duration-100"
                  style={{
                    width: `${rpmPct}%`,
                    background: `linear-gradient(90deg, ${theme.rpmColors[0]}, ${theme.rpmColors[1]}, ${theme.rpmColors[2]})`,
                  }}
                />
              </div>
            ) : (
              <div className="mt-1.5 flex items-center justify-between text-[10px] font-mono-num" style={{ color: theme.mutedHex }}>
                <span>RPM</span>
                <span style={{ color: accentHex }}>{engineRpm}</span>
              </div>
            )}

            {speedStyle === 'dial' && (
              <div className="mt-1.5 flex items-center justify-between gap-3 text-[9px] uppercase tracking-wider" style={{ color: theme.mutedHex }}>
                <span className="truncate">{theme.name}</span>
                <span className="font-mono-num shrink-0">{engineRpm} rpm</span>
              </div>
            )}
          </div>

          <div style={panelStyle} className="hidden sm:block border px-3 py-2 w-48">
            <div className="flex justify-between text-[10px] uppercase tracking-wider mb-1" style={{ color: theme.mutedHex }}>
              <span>Track Progress</span>
              <span className="font-mono-num font-bold" style={{ color: theme.textHex }}>
                {Math.round((player?.progress ?? 0) * 100)}%
              </span>
            </div>
            <div className="h-1.5 bg-[#2A2E35] rounded-full overflow-hidden">
              <div
                className="h-full transition-all duration-100"
                style={{
                  width: `${Math.min(100, Math.round((player?.progress ?? 0) * 100))}%`,
                  backgroundColor: accentHex,
                }}
              />
            </div>
          </div>
        </div>

        {/* Player Crossed Finish Line — Awaiting Remaining Podium Finishers */}
        {playerFinished && !raceEnded && podiumTarget > 1 && (
          <div className="absolute bottom-3 right-3 md:bottom-4 md:right-4 bg-[#17191D]/95 border border-[#35B779]/70 rounded-md px-4 py-2.5 flex items-center gap-2.5">
            <Flag className="w-4 h-4 text-[#35B779] shrink-0" />
            <div>
              <div className="text-xs font-display font-bold tracking-wider uppercase text-[#35B779]">
                CHECKERED FLAG · FINISHED P{player?.position ?? 1}
              </div>
              <div className="text-[11px] text-[#D0D4DC]">
                Awaiting top {podiumTarget} podium ({finishedCount}/{podiumTarget} finished)
              </div>
            </div>
          </div>
        )}

        {/* Center Motorsport Countdown Overlay (3 -> 2 -> 1 -> GO!) */}
        {countdown !== null && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#17191D]/25">
            <div
              key={String(countdown)}
              data-testid="race-countdown"
              className={`animate-countdown font-display font-extrabold italic tracking-wider hud-text-shadow ${
                countdown === 'GO'
                  ? 'text-7xl md:text-8xl text-[#35B779]'
                  : 'text-8xl md:text-9xl text-[#FF6B2C]'
              }`}
            >
              {countdown === 'GO' ? 'GO!' : countdown}
            </div>
          </div>
        )}
      </div>

      {/* === LOWER ~37% LIVE TYPING PANEL & COMPLETE STATISTICS === */}
      <section
        aria-label="Live Typing Controls and Statistics"
        onClick={focusTypingInput}
        style={{ backgroundColor: theme.panelBg, borderTopColor: theme.panelBorder }}
        className="pointer-events-auto flex-1 border-t flex flex-col justify-between px-4 py-3 md:px-6 md:py-3.5 overflow-hidden"
      >
        {/* Top Row: All Core Real-Time Typing Statistics */}
        <div className="grid grid-cols-4 sm:grid-cols-6 lg:grid-cols-10 gap-2 pb-2.5 border-b border-[#262A31]">
          <div>
            <div className="text-[10px] uppercase tracking-wider" style={{ color: theme.mutedHex }}>Current WPM</div>
            <div data-testid="stat-current-wpm" className="font-mono-num text-base md:text-lg font-bold" style={{ color: accentHex }}>
              {metrics.currentWpm}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Avg WPM</div>
            <div data-testid="stat-avg-wpm" className="font-mono-num text-base md:text-lg font-bold text-white">
              {metrics.averageWpm}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Peak WPM</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-white">
              {metrics.highestWpm}
            </div>
          </div>
          <div>
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Accuracy</div>
            <div
              data-testid="stat-accuracy"
              className={`font-mono-num text-base md:text-lg font-bold ${
                metrics.accuracy >= 94 ? 'text-[#35B779]' : metrics.accuracy >= 85 ? 'text-white' : 'text-[#E5484D]'
              }`}
            >
              {metrics.accuracy}%
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Correct Chars</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-[#35B779]">
              {metrics.correctChars}
            </div>
          </div>
          <div className="hidden sm:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Errors</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-[#E5484D]">
              {metrics.incorrectChars}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Correct Words</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-white">
              {metrics.correctWords}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Words Typed</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-white">
              {metrics.totalWordsTyped}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Remaining</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-[#A5A9B0]">
              {metrics.remainingWords}
            </div>
          </div>
          <div className="hidden lg:block">
            <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Complete</div>
            <div className="font-mono-num text-base md:text-lg font-bold text-[#FF6B2C]">
              {Math.round(metrics.completionPct)}%
            </div>
          </div>
        </div>

        {/* Center Paragraph Display with Character-by-Character Highlighting */}
        <div className="flex-1 my-2.5 bg-[#24272C] border border-[#323740] rounded-md px-4 py-3 overflow-y-auto cursor-text">
          <div className="flex items-center justify-between text-[11px] text-[#A5A9B0] mb-1.5">
            <span className="font-medium text-white truncate">{challenge.title}</span>
            <span className="shrink-0 ml-2">
              {challenge.source} · {challenge.publishedAt}
            </span>
          </div>

          <p
            data-testid="typing-target-text"
            className="font-mono-num text-base md:text-[18px] leading-relaxed tracking-normal select-none break-words"
          >
            {metrics.target.split('').map((ch, idx) => {
              const typedChar = metrics.typed[idx];
              const isCursor = idx === metrics.cursorIndex;
              if (typedChar !== undefined) {
                const isRight = typedChar === ch;
                return (
                  <span
                    key={idx}
                    className={
                      isRight
                        ? 'text-[#35B779]'
                        : 'text-white bg-[#E5484D]/80 rounded-xs'
                    }
                  >
                    {ch}
                  </span>
                );
              }
              return (
                <span
                  key={idx}
                  ref={isCursor ? activeCharRef : undefined}
                  className={
                    isCursor
                      ? 'text-white border-b-2 border-[#FF6B2C] bg-[#FF6B2C]/20'
                      : 'text-[#A5A9B0]'
                  }
                >
                  {ch}
                </span>
              );
            })}
          </p>
        </div>

        {/* Bottom Typing Input + Progress Bar (Desktop & Mobile Virtual Keyboard Friendly) */}
        <div className="flex items-center gap-3">
          <div className="relative flex-1">
            <label htmlFor="race-typing-input" className="sr-only">
              Type the race paragraph here
            </label>
            <input
              ref={inputRef}
              id="race-typing-input"
              data-testid="race-typing-input"
              type="text"
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={inputDisabled}
              value={metrics.typed}
              onFocus={(e) => {
                const len = e.currentTarget.value.length;
                e.currentTarget.setSelectionRange(len, len);
              }}
              onClick={(e) => {
                const len = e.currentTarget.value.length;
                e.currentTarget.setSelectionRange(len, len);
              }}
              onChange={(e) => onTypeInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Tab') {
                  e.preventDefault();
                  onToggleCamera();
                } else if (e.key === 'Escape') {
                  e.preventDefault();
                  onTogglePause();
                }
              }}
              placeholder={
                raceEnded
                  ? 'Race ended — final results locked.'
                  : playerFinished
                    ? `Finished P${player?.position ?? 1} — awaiting top ${podiumTarget} podium completion...`
                    : raceLocked
                      ? 'Hands on the keyboard — waiting for green lights...'
                      : 'Start typing here to accelerate your race car...'
              }
              className="w-full h-11 px-3.5 rounded-md bg-[#24272C] border border-[#3C424D] focus:border-[#FF6B2C] focus:outline-none font-mono-num text-sm md:text-base text-white placeholder-[#7E8591] disabled:opacity-60"
            />
          </div>

          <div className="hidden sm:flex items-center gap-2 text-xs text-[#A5A9B0] shrink-0">
            {metrics.typed.length >= metrics.target.length && !metrics.isComplete ? (
              <span className="text-[#E5484D] font-semibold">
                Fix highlighted typos to cross finish line
              </span>
            ) : (
              <>
                <span>Incorrect words: <strong className="font-mono-num text-white">{metrics.incorrectWords}</strong></span>
                <span>·</span>
                <span>Tab: Camera</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* Pause Modal */}
      {paused && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Race Paused"
          className="pointer-events-auto fixed inset-0 z-30 bg-[#17191D]/85 flex items-center justify-center p-4"
        >
          <div className="w-full max-w-sm bg-[#24272C] border border-[#363B44] rounded-md p-6 space-y-5">
            <div>
              <h2 className="font-display font-bold text-3xl text-white">RACE PAUSED</h2>
              <p className="text-sm text-[#A5A9B0] mt-1">
                Position P{player?.position ?? 1} · {metrics.averageWpm} WPM · {metrics.accuracy}% Accuracy
              </p>
            </div>
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={onTogglePause}
                className="w-full h-11 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-white font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" />
                <span>Resume Race</span>
              </button>
              {!isMultiplayer && (
                <button
                  type="button"
                  onClick={onRestart}
                  className="w-full h-11 rounded-md bg-[#17191D] hover:bg-[#2E323A] border border-[#383E47] text-white font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Restart Race</span>
                </button>
              )}
              <button
                type="button"
                onClick={onExitHome}
                className="w-full h-11 rounded-md bg-[#17191D] hover:bg-[#2E323A] border border-[#383E47] text-[#A5A9B0] hover:text-white font-medium inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <Home className="w-4 h-4" />
                <span>Return Home</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
