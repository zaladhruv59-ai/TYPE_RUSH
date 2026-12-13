import React from 'react';
import {
  ArrowLeft,
  CloudRain,
  Cpu,
  Music,
  Shield,
  Sliders,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  AIDifficulty,
  CameraMode,
  GraphicsQuality,
  PlayerSettings,
  WeatherMode,
} from '../types/game';
import { detectRecommendedGraphicsQuality } from '../services/api';
import { soundEngine } from '../audio/soundEngine';

interface SettingsScreenProps {
  settings: PlayerSettings;
  onChangeSettings: (next: PlayerSettings) => void;
  onOpenAdmin: () => void;
  onBack: () => void;
}

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChangeSettings,
  onOpenAdmin,
  onBack,
}) => {
  const update = <K extends keyof PlayerSettings>(key: K, val: PlayerSettings[K]) => {
    onChangeSettings({ ...settings, [key]: val });
  };

  const handleAutoDetectQuality = () => {
    soundEngine.playUiClick();
    update('graphicsQuality', detectRecommendedGraphicsQuality());
  };

  const handleTestAudio = () => {
    soundEngine.playSoundPreview();
  };

  return (
    <div className="fixed inset-0 z-10 bg-[#17191D]/96 overflow-y-auto p-4 md:p-8">
      <div className="max-w-3xl mx-auto space-y-6 pb-8">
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
            <h1 className="font-display font-bold text-3xl text-white leading-none">SETTINGS</h1>
            <p className="text-xs text-[#A5A9B0] mt-1">
              Realistic 3D graphics presets, weather, driving cameras, and full multi-bus audio mixer
            </p>
          </div>
        </div>

        {/* Graphics, Weather & Driving */}
        <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-xl text-white">GRAPHICS, WEATHER &amp; DRIVING</h2>
            <button
              type="button"
              onClick={handleAutoDetectQuality}
              className="h-8 px-3 rounded bg-[#17191D] hover:bg-[#2E333B] border border-[#3A404A] text-xs font-medium text-[#A5A9B0] hover:text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Cpu className="w-3.5 h-3.5 text-[#FF6B2C]" />
              <span>Auto-Detect Device</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="text-sm font-medium text-white">3D Graphics Quality</div>
              <div className="text-xs text-[#A5A9B0]">
                Controls pixel ratio, shadow map fidelity, reflections, and scenery density
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    update('graphicsQuality', q);
                  }}
                  className={`h-9 px-3.5 rounded text-xs font-semibold capitalize cursor-pointer ${
                    settings.graphicsQuality === q
                      ? 'bg-[#FF6B2C] text-white'
                      : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#323740]">
            <div>
              <div className="text-sm font-medium text-white inline-flex items-center gap-1.5">
                <CloudRain className="w-4 h-4 text-[#FF6B2C]" />
                <span>Track Weather &amp; Road Condition</span>
              </div>
              <div className="text-xs text-[#A5A9B0]">
                Auto uses each map&apos;s authentic climate; Rain enables wet-asphalt reflections &amp; rain audio
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'auto', label: 'Map Auto' },
                { id: 'clear', label: 'Clear' },
                { id: 'overcast', label: 'Overcast' },
                { id: 'rain', label: 'Rain' },
              ] as Array<{ id: WeatherMode; label: string }>).map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    update('weatherMode', w.id);
                  }}
                  className={`h-9 px-3 rounded text-xs font-semibold cursor-pointer ${
                    (settings.weatherMode ?? 'auto') === w.id
                      ? 'bg-[#FF6B2C] text-white'
                      : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#323740]">
            <div>
              <div className="text-sm font-medium text-white">Default Camera View</div>
              <div className="text-xs text-[#A5A9B0]">
                Switch anytime during racing with Tab or the HUD camera button
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {([
                { id: 'third-person', label: 'Third-Person Chase' },
                { id: 'first-person', label: 'First-Person Cockpit' },
              ] as Array<{ id: CameraMode; label: string }>).map((cam) => (
                <button
                  key={cam.id}
                  type="button"
                  onClick={() => {
                    soundEngine.playUiClick();
                    update('defaultCamera', cam.id);
                  }}
                  className={`h-9 px-3.5 rounded text-xs font-semibold cursor-pointer ${
                    settings.defaultCamera === cam.id
                      ? 'bg-[#FF6B2C] text-white'
                      : 'bg-[#17191D] text-[#A5A9B0] hover:text-white'
                  }`}
                >
                  {cam.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#323740]">
            <label htmlFor="settings-default-diff" className="text-sm font-medium text-white">
              Default AI Difficulty
            </label>
            <select
              id="settings-default-diff"
              value={settings.defaultDifficulty}
              onChange={(e) => update('defaultDifficulty', e.target.value as AIDifficulty)}
              className="h-9 px-3 rounded bg-[#17191D] border border-[#3A404A] text-sm text-white"
            >
              <option value="beginner">Beginner (20–35 WPM)</option>
              <option value="intermediate">Intermediate (35–55 WPM)</option>
              <option value="advanced">Advanced (55–75 WPM)</option>
              <option value="expert">Expert (75–100 WPM)</option>
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-4 border-t border-[#323740]">
            <div>
              <label htmlFor="settings-race-time-limit" className="text-sm font-medium text-white">
                Race Time Limit
              </label>
              <div className="text-xs text-[#A5A9B0]">
                Automatic race timeout countdown (default 3 minutes)
              </div>
            </div>
            <select
              id="settings-race-time-limit"
              data-testid="settings-race-time-limit"
              value={settings.raceTimeLimitSec ?? 180}
              onChange={(e) => update('raceTimeLimitSec', Number(e.target.value))}
              className="h-9 px-3 rounded bg-[#17191D] border border-[#3A404A] text-sm text-white"
            >
              <option value={60}>1 Minute (01:00)</option>
              <option value={120}>2 Minutes (02:00)</option>
              <option value={180}>3 Minutes (03:00 · Default)</option>
              <option value={240}>4 Minutes (04:00)</option>
              <option value={300}>5 Minutes (05:00)</option>
            </select>
          </div>
        </div>

        {/* Dedicated Audio Mixer Section */}
        <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display font-bold text-xl text-white inline-flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#FF6B2C]" />
              <span>AUDIO SETTINGS &amp; ENGINE MIXER</span>
            </h2>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTestAudio}
                className="h-9 px-3 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-xs font-semibold text-white cursor-pointer"
              >
                Test Engine &amp; UI
              </button>
              <button
                type="button"
                onClick={() => update('muted', !settings.muted)}
                className="h-9 px-3.5 rounded bg-[#17191D] border border-[#3A404A] text-xs font-medium text-white inline-flex items-center gap-2 cursor-pointer"
              >
                {settings.muted ? (
                  <VolumeX className="w-4 h-4 text-[#A5A9B0]" />
                ) : (
                  <Volume2 className="w-4 h-4 text-[#35B779]" />
                )}
                <span>{settings.muted ? 'All Sounds Muted' : 'Audio Active'}</span>
              </button>
            </div>
          </div>

          <div className="space-y-3.5">
            <label className="block">
              <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                <span>Master Volume</span>
                <span className="font-mono-num text-white">{Math.round(settings.masterVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.masterVolume}
                onChange={(e) => update('masterVolume', Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                <span>Engine Volume (V8 / V10 / Hybrid / V12, Gear Shifts &amp; Turbo)</span>
                <span className="font-mono-num text-white">{Math.round(settings.engineVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.engineVolume}
                onChange={(e) => update('engineVolume', Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                <span>Racing Effects Volume (Tyres, Wind, Squeal, Countdown &amp; Overtakes)</span>
                <span className="font-mono-num text-white">{Math.round(settings.sfxVolume * 100)}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => update('sfxVolume', Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                <span>Environment Ambience Volume (City, Circuit Crowd, Ocean, Wind &amp; Rain)</span>
                <span className="font-mono-num text-white">
                  {Math.round((settings.environmentVolume ?? 0.52) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.environmentVolume ?? 0.52}
                onChange={(e) => update('environmentVolume', Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </label>

            <label className="block">
              <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                <span>UI &amp; Reward Sounds Volume (Clicks, Unlocks, Coins &amp; Badges)</span>
                <span className="font-mono-num text-white">
                  {Math.round((settings.uiVolume ?? 0.72) * 100)}%
                </span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.uiVolume ?? 0.72}
                onChange={(e) => update('uiVolume', Number(e.target.value))}
                className="w-full accent-[#FF6B2C]"
              />
            </label>

            <div className="pt-3 border-t border-[#323740] space-y-3">
              <label className="flex items-center justify-between">
                <span className="text-sm text-white">Enable Sound Effects (Engine, Racing, Ambience &amp; UI)</span>
                <input
                  type="checkbox"
                  checked={settings.sfxEnabled !== false}
                  onChange={(e) => update('sfxEnabled', e.target.checked)}
                  className="w-4 h-4 accent-[#FF6B2C]"
                />
              </label>

              <label className="flex items-center justify-between">
                <span className="text-sm text-white inline-flex items-center gap-2">
                  <Music className="w-4 h-4 text-[#FF6B2C]" />
                  <span>Background Racing Music Pulse</span>
                </span>
                <input
                  type="checkbox"
                  checked={Boolean(settings.musicEnabled)}
                  onChange={(e) => update('musicEnabled', e.target.checked)}
                  className="w-4 h-4 accent-[#FF6B2C]"
                />
              </label>

              {settings.musicEnabled && (
                <label className="block">
                  <div className="flex justify-between text-xs text-[#A5A9B0] mb-1">
                    <span>Music Volume</span>
                    <span className="font-mono-num text-white">
                      {Math.round((settings.musicVolume ?? 0.32) * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.05}
                    value={settings.musicVolume ?? 0.32}
                    onChange={(e) => update('musicVolume', Number(e.target.value))}
                    className="w-full accent-[#FF6B2C]"
                  />
                </label>
              )}

              <label className="flex items-center justify-between">
                <span className="text-sm text-white">Tactile Keystroke Audio Feedback</span>
                <input
                  type="checkbox"
                  checked={settings.keyClickAudio}
                  onChange={(e) => update('keyClickAudio', e.target.checked)}
                  className="w-4 h-4 accent-[#FF6B2C]"
                />
              </label>
            </div>
          </div>
        </div>

        {/* Race Control Administration */}
        <div className="bg-[#24272C] border border-[#323740] rounded-md p-5 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display font-bold text-lg text-white flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#FF6B2C]" />
              <span>RACE CONTROL ADMINISTRATION</span>
            </h2>
            <p className="text-xs text-[#A5A9B0] mt-0.5">
              Manage announcements, custom typing challenges, track availability, and player reports.
            </p>
          </div>
          <button
            type="button"
            onClick={onOpenAdmin}
            className="h-9 px-4 rounded-md bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-xs font-semibold uppercase tracking-wider text-white cursor-pointer"
          >
            Open Admin Console
          </button>
        </div>
      </div>
    </div>
  );
};
