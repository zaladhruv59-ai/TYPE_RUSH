import type { EngineProfileId, PlayerSettings } from '../types/game';
import type { TrackAmbienceType } from '../data/tracks';
import { DEFAULT_SETTINGS } from '../services/api';
import { computeEngineAudioParams, ENGINE_PROFILES } from './engineAudioMath';

export type UiClickVariant = 'default' | 'primary' | 'tab' | 'toggle' | 'back';

function makeSoftClipCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 256;
  const buf = new ArrayBuffer(n * 4);
  const curve = new Float32Array(buf);
  const k = Math.max(1, amount);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = ((3 + k) * x * 20 * (Math.PI / 180)) / (Math.PI + k * Math.abs(x));
  }
  return curve;
}

/**
 * Procedural Web Audio API Racing Sound Engine for TYPE RUSH.
 * - Zero external audio files (100% Web Audio synthesis, zero 404s)
 * - Strictly respects browser/mobile autoplay rules (never starts AudioContext before user gesture)
 * - Dedicated mixer buses: Master, Engine, Racing SFX, Environment Ambience, UI, Music
 * - Vehicle-specific multi-harmonic engine synthesis with gear shifts, turbo, exhaust overrun,
 *   tyre roll, rushing wind, cornering squeal, map/rain ambience, and tactile UI feedback.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private masterGain: GainNode | null = null;
  private engineBus: GainNode | null = null;
  private racingSfxBus: GainNode | null = null;
  private environmentBus: GainNode | null = null;
  private uiBus: GainNode | null = null;
  private musicBus: GainNode | null = null;

  private noiseBuffer: AudioBuffer | null = null;
  private pinkNoiseBuffer: AudioBuffer | null = null;

  private settings: PlayerSettings = { ...DEFAULT_SETTINGS };
  private profileId: EngineProfileId = 'gt3-v8';
  private userUnlocked = false;
  private unlockListenerBound = false;

  // Continuous Engine + Road + Wind + Tyre Squeal Nodes
  private engineRunning = false;
  private oscMain: OscillatorNode | null = null;
  private oscHarm2: OscillatorNode | null = null;
  private oscHarm3: OscillatorNode | null = null;
  private oscSub: OscillatorNode | null = null;
  private oscTurbo: OscillatorNode | null = null;
  private oscMgu: OscillatorNode | null = null;
  private oscIdleLope: OscillatorNode | null = null;
  private idleLopeGain: GainNode | null = null;
  private engineShaper: WaveShaperNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private turboGain: GainNode | null = null;
  private mguGain: GainNode | null = null;

  private tyreNoise: AudioBufferSourceNode | null = null;
  private tyreFilter: BiquadFilterNode | null = null;
  private tyreGain: GainNode | null = null;

  private windNoise: AudioBufferSourceNode | null = null;
  private windFilter: BiquadFilterNode | null = null;
  private windGain: GainNode | null = null;

  private squealNoise: AudioBufferSourceNode | null = null;
  private squealFilter: BiquadFilterNode | null = null;
  private squealGain: GainNode | null = null;

  // Continuous Environment Ambience Nodes (Track + Weather Rain)
  private ambienceRunning = false;
  private ambienceNoise: AudioBufferSourceNode | null = null;
  private ambienceFilter: BiquadFilterNode | null = null;
  private ambienceGain: GainNode | null = null;
  private ambienceLfo: OscillatorNode | null = null;
  private rainNoise: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private thunderTimer: number | null = null;

  // Subtle Motorsport Pulse Music Loop
  private musicTimer: number | null = null;
  private musicStep = 0;

  // Dynamic Engine State Tracking & Deferred Gesture Start Queue
  private lastGear = 1;
  private lastOverrunTime = 0;
  private lastShiftTime = 0;
  private lastUiSoundMs = 0;
  private pendingEngineProfile: EngineProfileId | null = null;
  private pendingAmbience: {
    type: TrackAmbienceType;
    weather: 'clear' | 'overcast' | 'rain';
  } | null = null;

  constructor() {
    this.bindGestureUnlock();
  }

  private bindGestureUnlock() {
    if (this.unlockListenerBound || typeof window === 'undefined') return;
    this.unlockListenerBound = true;
    const unlock = () => {
      this.userUnlocked = true;
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {});
      }
      // Flush any race engine or ambience queued before the user's first gesture
      if (this.pendingEngineProfile && !this.engineRunning) {
        const queuedProfile = this.pendingEngineProfile;
        this.pendingEngineProfile = null;
        this.startEngine(queuedProfile);
      }
      if (this.pendingAmbience && !this.ambienceRunning) {
        const queuedAmb = this.pendingAmbience;
        this.pendingAmbience = null;
        this.startAmbience(queuedAmb.type, queuedAmb.weather);
      }
      window.removeEventListener('pointerdown', unlock, true);
      window.removeEventListener('keydown', unlock, true);
      window.removeEventListener('touchstart', unlock, true);
    };
    window.addEventListener('pointerdown', unlock, true);
    window.addEventListener('keydown', unlock, true);
    window.addEventListener('touchstart', unlock, true);
  }

  private ensureContext(allowWithoutGesture = false): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.userUnlocked && !allowWithoutGesture) {
      // Avoid creating AudioContext before user gesture (prevents Chrome autoplay warnings)
      return null;
    }

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 6;
      this.compressor.attack.value = 0.005;
      this.compressor.release.value = 0.14;
      this.compressor.connect(this.ctx.destination);

      this.masterGain = this.ctx.createGain();
      this.masterGain.connect(this.compressor);

      this.engineBus = this.ctx.createGain();
      this.engineBus.connect(this.masterGain);

      this.racingSfxBus = this.ctx.createGain();
      this.racingSfxBus.connect(this.masterGain);

      this.environmentBus = this.ctx.createGain();
      this.environmentBus.connect(this.masterGain);

      this.uiBus = this.ctx.createGain();
      this.uiBus.connect(this.masterGain);

      this.musicBus = this.ctx.createGain();
      this.musicBus.connect(this.masterGain);

      this.buildSharedNoiseBuffers(this.ctx);
      this.applyBusVolumes();
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private buildSharedNoiseBuffers(ctx: AudioContext) {
    const sampleRate = ctx.sampleRate;
    const len = sampleRate * 2;
    const white = ctx.createBuffer(1, len, sampleRate);
    const wData = white.getChannelData(0);
    for (let i = 0; i < len; i++) {
      wData[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = white;

    // Pink/warm noise for realistic road rumble, wind, rain & exhaust air
    const pink = ctx.createBuffer(1, len, sampleRate);
    const pData = pink.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < len; i++) {
      const wn = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + wn * 0.0555179;
      b1 = 0.99332 * b1 + wn * 0.0750759;
      b2 = 0.96900 * b2 + wn * 0.1538520;
      b3 = 0.86650 * b3 + wn * 0.3104856;
      b4 = 0.55000 * b4 + wn * 0.5329522;
      b5 = -0.7616 * b5 - wn * 0.0168980;
      pData[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + wn * 0.5362) * 0.11;
      b6 = wn * 0.115926;
    }
    this.pinkNoiseBuffer = pink;
  }

  private applyBusVolumes() {
    if (!this.ctx || !this.masterGain) return;
    const now = this.ctx.currentTime;
    const s = this.settings;
    const master = s.muted ? 0 : Math.max(0, Math.min(1, s.masterVolume));
    const sfxGate = s.sfxEnabled === false ? 0 : 1;

    this.masterGain.gain.setTargetAtTime(master, now, 0.03);
    this.engineBus?.gain.setTargetAtTime(
      sfxGate * Math.max(0, Math.min(1, s.engineVolume)),
      now,
      0.03
    );
    this.racingSfxBus?.gain.setTargetAtTime(
      sfxGate * Math.max(0, Math.min(1, s.sfxVolume)),
      now,
      0.03
    );
    this.environmentBus?.gain.setTargetAtTime(
      sfxGate * Math.max(0, Math.min(1, s.environmentVolume ?? 0.52)),
      now,
      0.04
    );
    this.uiBus?.gain.setTargetAtTime(
      sfxGate * Math.max(0, Math.min(1, s.uiVolume ?? 0.72)),
      now,
      0.02
    );
    this.musicBus?.gain.setTargetAtTime(
      s.musicEnabled ? Math.max(0, Math.min(1, s.musicVolume ?? 0.32)) * 0.35 : 0,
      now,
      0.06
    );
  }

  public updateSettings(next: PlayerSettings) {
    this.settings = { ...this.settings, ...next };
    this.applyBusVolumes();

    if (this.engineRunning) {
      if (this.settings.musicEnabled && !this.settings.muted) {
        this.startMusicLoop();
      } else {
        this.stopMusicLoop();
      }
    }
  }

  public setEngineProfile(profileId: EngineProfileId) {
    this.profileId = profileId;
    if (this.engineRunning && this.engineShaper) {
      const tuning = ENGINE_PROFILES[profileId] || ENGINE_PROFILES['gt3-v8'];
      this.engineShaper.curve = makeSoftClipCurve(tuning.drive);
    }
  }

  // ==========================================================================
  // Dynamic Multi-Layer Engine + Tyre + Wind + Squeal Synthesis
  // ==========================================================================
  public startEngine(profileId?: EngineProfileId) {
    if (profileId) this.profileId = profileId;
    if (this.engineRunning) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.engineBus || !this.racingSfxBus || !this.pinkNoiseBuffer || !this.noiseBuffer) {
      // Queue engine startup until the first user gesture unlocks Web Audio
      this.pendingEngineProfile = this.profileId;
      return;
    }
    this.pendingEngineProfile = null;

    const tuning = ENGINE_PROFILES[this.profileId] || ENGINE_PROFILES['gt3-v8'];
    const now = ctx.currentTime;

    // 1. Multi-Oscillator Engine Harmonic Core + Waveshaper Warmth + Exhaust Filter
    this.engineShaper = ctx.createWaveShaper();
    this.engineShaper.curve = makeSoftClipCurve(tuning.drive);
    this.engineShaper.oversample = '2x';

    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.setValueAtTime(tuning.filterBaseHz, now);
    this.engineFilter.Q.setValueAtTime(2.8, now);

    this.engineGain = ctx.createGain();
    this.engineGain.gain.setValueAtTime(0.0001, now);
    this.engineGain.gain.linearRampToValueAtTime(0.14, now + 0.28);

    // Subtle idle cam-lope modulation for lifelike racing idle on the starting grid
    this.oscIdleLope = ctx.createOscillator();
    this.oscIdleLope.type = 'sine';
    this.oscIdleLope.frequency.setValueAtTime(tuning.idleLopeHz, now);
    this.idleLopeGain = ctx.createGain();
    this.idleLopeGain.gain.setValueAtTime(0.028, now);
    this.oscIdleLope.connect(this.idleLopeGain);
    this.idleLopeGain.connect(this.engineGain.gain);
    this.oscIdleLope.start(now);

    this.engineShaper.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.engineBus);

    const makeOsc = (type: OscillatorType, freq: number, mix: number) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(mix, now);
      osc.connect(g);
      g.connect(this.engineShaper!);
      osc.start(now);
      return osc;
    };

    this.oscMain = makeOsc('sawtooth', tuning.baseHz, 0.42);
    this.oscHarm2 = makeOsc('triangle', tuning.baseHz * tuning.harm2Ratio, 0.30);
    this.oscHarm3 = makeOsc('sawtooth', tuning.baseHz * tuning.harm3Ratio, 0.14);
    this.oscSub = makeOsc('sine', tuning.baseHz * tuning.subRatio, 0.36);

    // 2. Turbocharger Spool Whistle & Hybrid MGU-K Electric Whine
    this.oscTurbo = ctx.createOscillator();
    this.oscTurbo.type = 'sine';
    this.oscTurbo.frequency.setValueAtTime(1100, now);
    this.turboGain = ctx.createGain();
    this.turboGain.gain.setValueAtTime(0.0001, now);
    this.oscTurbo.connect(this.turboGain);
    this.turboGain.connect(this.engineBus);
    this.oscTurbo.start(now);

    this.oscMgu = ctx.createOscillator();
    this.oscMgu.type = 'triangle';
    this.oscMgu.frequency.setValueAtTime(420, now);
    this.mguGain = ctx.createGain();
    this.mguGain.gain.setValueAtTime(0.0001, now);
    this.oscMgu.connect(this.mguGain);
    this.mguGain.connect(this.engineBus);
    this.oscMgu.start(now);

    // 3. Continuous Tyre Rolling Road Noise
    this.tyreNoise = ctx.createBufferSource();
    this.tyreNoise.buffer = this.pinkNoiseBuffer;
    this.tyreNoise.loop = true;
    this.tyreFilter = ctx.createBiquadFilter();
    this.tyreFilter.type = 'bandpass';
    this.tyreFilter.frequency.setValueAtTime(180, now);
    this.tyreFilter.Q.setValueAtTime(0.9, now);
    this.tyreGain = ctx.createGain();
    this.tyreGain.gain.setValueAtTime(0.0001, now);
    this.tyreNoise.connect(this.tyreFilter);
    this.tyreFilter.connect(this.tyreGain);
    this.tyreGain.connect(this.racingSfxBus);
    this.tyreNoise.start(now);

    // 4. High-Speed Aerodynamic Rushing Wind
    this.windNoise = ctx.createBufferSource();
    this.windNoise.buffer = this.pinkNoiseBuffer;
    this.windNoise.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass';
    this.windFilter.frequency.setValueAtTime(460, now);
    this.windFilter.Q.setValueAtTime(0.65, now);
    this.windGain = ctx.createGain();
    this.windGain.gain.setValueAtTime(0.0001, now);
    this.windNoise.connect(this.windFilter);
    this.windFilter.connect(this.windGain);
    this.windGain.connect(this.racingSfxBus);
    this.windNoise.start(now);

    // 5. Cornering / Hard Braking Tyre Squeal Layer
    this.squealNoise = ctx.createBufferSource();
    this.squealNoise.buffer = this.noiseBuffer;
    this.squealNoise.loop = true;
    this.squealFilter = ctx.createBiquadFilter();
    this.squealFilter.type = 'bandpass';
    this.squealFilter.frequency.setValueAtTime(1450, now);
    this.squealFilter.Q.setValueAtTime(9.5, now);
    this.squealGain = ctx.createGain();
    this.squealGain.gain.setValueAtTime(0.0001, now);
    this.squealNoise.connect(this.squealFilter);
    this.squealFilter.connect(this.squealGain);
    this.squealGain.connect(this.racingSfxBus);
    this.squealNoise.start(now);

    this.lastGear = 1;
    this.engineRunning = true;

    if (this.settings.musicEnabled && !this.settings.muted) {
      this.startMusicLoop();
    }
  }

  public updateEngineSpeed(
    speedKmh: number,
    throttle = 0.5,
    engineRpm?: number,
    accelerationKmhPerSec = 0,
    gear?: number,
    steerAngle = 0
  ) {
    if (!this.engineRunning && this.pendingEngineProfile && this.userUnlocked) {
      this.startEngine(this.pendingEngineProfile);
    }
    if (!this.engineRunning || !this.ctx || !this.oscMain || !this.engineFilter || !this.engineGain) {
      return;
    }

    const now = this.ctx.currentTime;
    const p = computeEngineAudioParams({
      profileId: this.profileId,
      speedKmh,
      throttle,
      engineRpm,
      accelerationKmhPerSec,
      gear,
      steerAngle,
    });

    // Detect sequential transmission gear shifts
    if (p.activeGear !== this.lastGear && now - this.lastShiftTime > 0.24 && speedKmh > 28) {
      const upshift = p.activeGear > this.lastGear;
      this.lastShiftTime = now;
      this.triggerGearShiftEffect(upshift, p.rpmNorm);
    }
    this.lastGear = p.activeGear;

    // Deceleration exhaust overrun burble / crackle when lifting off at high RPM
    if (p.shouldExhaustPop && now - this.lastOverrunTime > 0.26) {
      this.lastOverrunTime = now;
      this.triggerExhaustPop(p.rpmNorm);
    }

    // Core harmonic engine pitch, intake filter sweep & idle cam lope
    this.oscMain.frequency.setTargetAtTime(p.mainHz, now, 0.045);
    this.oscHarm2?.frequency.setTargetAtTime(p.harm2Hz, now, 0.045);
    this.oscHarm3?.frequency.setTargetAtTime(p.harm3Hz, now, 0.045);
    this.oscSub?.frequency.setTargetAtTime(p.subHz, now, 0.05);

    this.engineFilter.frequency.setTargetAtTime(p.filterCutoffHz, now, 0.055);
    this.engineFilter.Q.setTargetAtTime(p.filterQ, now, 0.06);
    this.engineGain.gain.setTargetAtTime(p.engineGain, now, 0.06);
    this.idleLopeGain?.gain.setTargetAtTime(p.idleLopeDepth, now, 0.08);

    // Turbo spool rises smoothly under boost acceleration
    this.oscTurbo?.frequency.setTargetAtTime(p.turboHz, now, 0.08);
    this.turboGain?.gain.setTargetAtTime(p.turboGain, now, 0.08);

    // Hybrid electric MGU-K whine (Valkyrie LMP-1 / Formula)
    this.oscMgu?.frequency.setTargetAtTime(p.mguHz, now, 0.07);
    this.mguGain?.gain.setTargetAtTime(p.mguGain, now, 0.07);

    // Tyre rolling noise proportional to speed
    this.tyreFilter?.frequency.setTargetAtTime(p.tyreHz, now, 0.08);
    this.tyreGain?.gain.setTargetAtTime(p.tyreGain, now, 0.08);

    // High-speed rushing wind
    this.windFilter?.frequency.setTargetAtTime(p.windHz, now, 0.09);
    this.windGain?.gain.setTargetAtTime(p.windGain, now, 0.09);

    // Tyre squeal during hard braking or aggressive high-speed steering
    this.squealFilter?.frequency.setTargetAtTime(p.squealHz, now, 0.05);
    this.squealGain?.gain.setTargetAtTime(p.squealGain, now, 0.06);
  }

  private triggerGearShiftEffect(upshift: boolean, rpmNorm: number) {
    if (!this.ctx || !this.racingSfxBus || !this.engineGain) return;
    const now = this.ctx.currentTime;

    // Brief ignition-cut gain dip for crisp motorsport sequential shift feel
    this.engineGain.gain.setTargetAtTime(0.04, now, 0.012);
    this.engineGain.gain.setTargetAtTime(0.18, now + 0.055, 0.03);

    // Subtle mechanical shift thump
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(upshift ? 135 : 95, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.065);
    g.gain.setValueAtTime(0.12, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    osc.connect(g);
    g.connect(this.racingSfxBus);
    osc.start(now);
    osc.stop(now + 0.075);

    // Subtle turbo blow-off valve flutter on high-RPM upshift
    if (upshift && rpmNorm > 0.55 && this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(2800, now);
      bp.frequency.exponentialRampToValueAtTime(1400, now + 0.11);
      bp.Q.value = 5;
      const bg = this.ctx.createGain();
      bg.gain.setValueAtTime(0.045, now);
      bg.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      src.connect(bp);
      bp.connect(bg);
      bg.connect(this.racingSfxBus);
      src.start(now);
      src.stop(now + 0.13);
    }
  }

  private triggerExhaustPop(rpmNorm: number) {
    if (!this.ctx || !this.racingSfxBus || !this.pinkNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'bandpass';
    lp.frequency.setValueAtTime(220 + Math.random() * 140, now);
    lp.Q.value = 2.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.09 * rpmNorm, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.racingSfxBus);
    src.start(now);
    src.stop(now + 0.09);
  }

  public stopEngine() {
    this.pendingEngineProfile = null;
    this.stopMusicLoop();
    if (!this.engineRunning) return;
    this.engineRunning = false;

    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;

    // Fade out cleanly before stopping nodes to eliminate audio pops
    if (ctx) {
      this.engineGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.idleLopeGain?.gain.setTargetAtTime(0.0001, now, 0.03);
      this.turboGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.mguGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.tyreGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.windGain?.gain.setTargetAtTime(0.0001, now, 0.04);
      this.squealGain?.gain.setTargetAtTime(0.0001, now, 0.04);
    }

    const nodesToStop: Array<AudioScheduledSourceNode | null> = [
      this.oscMain,
      this.oscHarm2,
      this.oscHarm3,
      this.oscSub,
      this.oscTurbo,
      this.oscMgu,
      this.oscIdleLope,
      this.tyreNoise,
      this.windNoise,
      this.squealNoise,
    ];

    this.oscMain = null;
    this.oscHarm2 = null;
    this.oscHarm3 = null;
    this.oscSub = null;
    this.oscTurbo = null;
    this.oscMgu = null;
    this.oscIdleLope = null;
    this.idleLopeGain = null;
    this.engineShaper = null;
    this.engineFilter = null;
    this.engineGain = null;
    this.turboGain = null;
    this.mguGain = null;
    this.tyreNoise = null;
    this.tyreFilter = null;
    this.tyreGain = null;
    this.windNoise = null;
    this.windFilter = null;
    this.windGain = null;
    this.squealNoise = null;
    this.squealFilter = null;
    this.squealGain = null;

    window.setTimeout(() => {
      for (const n of nodesToStop) {
        try {
          n?.stop();
          n?.disconnect();
        } catch {
          // ignore already stopped
        }
      }
    }, 140);
  }

  // ==========================================================================
  // Map & Weather Environment Ambience (City, Circuit, Mountain, Ocean, Desert, Rain)
  // ==========================================================================
  public startAmbience(
    ambienceType: TrackAmbienceType,
    weather: 'clear' | 'overcast' | 'rain' = 'clear'
  ) {
    this.stopAmbience();
    const ctx = this.ensureContext();
    if (!ctx || !this.environmentBus || !this.pinkNoiseBuffer || !this.noiseBuffer) {
      this.pendingAmbience = { type: ambienceType, weather };
      return;
    }
    this.pendingAmbience = null;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    src.loop = true;

    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    let baseFreq = 320;
    let baseGain = 0.14;
    let lfoHz = 0.18;
    let lfoDepth = 80;

    if (ambienceType === 'city' || ambienceType === 'night-city') {
      filter.type = 'lowpass';
      baseFreq = ambienceType === 'night-city' ? 240 : 340;
      baseGain = 0.16;
      lfoHz = 0.12;
      lfoDepth = 45;
    } else if (ambienceType === 'coastal') {
      filter.type = 'bandpass';
      filter.Q.value = 0.7;
      baseFreq = 420;
      baseGain = 0.17;
      lfoHz = 0.14; // gentle rhythmic coastal ocean waves
      lfoDepth = 160;
    } else if (ambienceType === 'mountain' || ambienceType === 'desert') {
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      baseFreq = ambienceType === 'mountain' ? 560 : 440;
      baseGain = 0.15;
      lfoHz = 0.22;
      lfoDepth = 190;
    } else {
      // Circuit crowd murmur + open track breeze
      filter.type = 'bandpass';
      filter.Q.value = 0.85;
      baseFreq = 520;
      baseGain = 0.13;
      lfoHz = 0.2;
      lfoDepth = 95;
    }

    filter.frequency.setValueAtTime(baseFreq, now);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(baseGain, now + 0.6);

    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = lfoHz;
    lfoGain.gain.value = lfoDepth;
    lfo.connect(lfoGain);
    lfoGain.connect(filter.frequency);
    lfo.start(now);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.environmentBus);
    src.start(now);

    this.ambienceNoise = src;
    this.ambienceFilter = filter;
    this.ambienceGain = gain;
    this.ambienceLfo = lfo;
    this.ambienceRunning = true;

    // Rain weather patter + subtle distant thunder rumble
    if (weather === 'rain') {
      const rSrc = ctx.createBufferSource();
      rSrc.buffer = this.noiseBuffer;
      rSrc.loop = true;

      const rFilt = ctx.createBiquadFilter();
      rFilt.type = 'bandpass';
      rFilt.frequency.setValueAtTime(1650, now);
      rFilt.Q.value = 0.55;

      const rGain = ctx.createGain();
      rGain.gain.setValueAtTime(0.0001, now);
      rGain.gain.linearRampToValueAtTime(0.11, now + 0.5);

      rSrc.connect(rFilt);
      rFilt.connect(rGain);
      rGain.connect(this.environmentBus);
      rSrc.start(now);

      this.rainNoise = rSrc;
      this.rainFilter = rFilt;
      this.rainGain = rGain;

      // Subtle distant thunder every ~18s during rain races
      this.thunderTimer = window.setInterval(() => {
        if (!this.ambienceRunning || Math.random() > 0.45) return;
        this.playDistantThunder();
      }, 14000);
    }
  }

  private playDistantThunder() {
    if (!this.ctx || !this.environmentBus || !this.pinkNoiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(125, now);
    lp.frequency.exponentialRampToValueAtTime(48, now + 1.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.9);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.environmentBus);
    src.start(now);
    src.stop(now + 2.0);
  }

  public stopAmbience() {
    this.pendingAmbience = null;
    if (this.thunderTimer !== null) {
      clearInterval(this.thunderTimer);
      this.thunderTimer = null;
    }
    if (!this.ambienceRunning) return;
    this.ambienceRunning = false;

    const ctx = this.ctx;
    const now = ctx ? ctx.currentTime : 0;
    if (ctx) {
      this.ambienceGain?.gain.setTargetAtTime(0.0001, now, 0.08);
      this.rainGain?.gain.setTargetAtTime(0.0001, now, 0.08);
    }

    const toStop: Array<AudioScheduledSourceNode | null> = [
      this.ambienceNoise,
      this.ambienceLfo,
      this.rainNoise,
    ];
    this.ambienceNoise = null;
    this.ambienceFilter = null;
    this.ambienceGain = null;
    this.ambienceLfo = null;
    this.rainNoise = null;
    this.rainFilter = null;
    this.rainGain = null;

    window.setTimeout(() => {
      for (const n of toStop) {
        try {
          n?.stop();
          n?.disconnect();
        } catch {
          // ignore
        }
      }
    }, 220);
  }

  public stopAllRaceAudio() {
    this.stopEngine();
    this.stopAmbience();
  }

  // ==========================================================================
  // Background Racing Pulse Music (Optional, Controlled by Music Toggle)
  // ==========================================================================
  private startMusicLoop() {
    if (this.musicTimer !== null || !this.settings.musicEnabled || this.settings.muted) return;
    const bassNotes = [55, 55, 65.41, 73.42, 55, 55, 82.41, 73.42];
    this.musicTimer = window.setInterval(() => {
      if (!this.engineRunning || !this.settings.musicEnabled || this.settings.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || !this.musicBus) return;
      const now = ctx.currentTime;
      const freq = bassNotes[this.musicStep % bassNotes.length];
      this.musicStep++;

      const osc = ctx.createOscillator();
      const filt = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      filt.type = 'lowpass';
      filt.frequency.setValueAtTime(280, now);
      filt.frequency.exponentialRampToValueAtTime(110, now + 0.16);
      g.gain.setValueAtTime(0.18, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.19);

      osc.connect(filt);
      filt.connect(g);
      g.connect(this.musicBus);
      osc.start(now);
      osc.stop(now + 0.2);
    }, 215);
  }

  private stopMusicLoop() {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // ==========================================================================
  // Racing Event Sound Effects
  // ==========================================================================
  public playKeystroke(correct: boolean) {
    if (!this.settings.keyClickAudio || this.settings.muted || this.settings.sfxEnabled === false) {
      return;
    }
    const ctx = this.ensureContext();
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    if (correct) {
      // Crisp mechanical switch tick with subtle pitch variation
      osc.type = 'triangle';
      const pitch = 840 + (Math.random() - 0.5) * 90;
      osc.frequency.setValueAtTime(pitch, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.024);
      g.gain.setValueAtTime(0.075, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.028);
    } else {
      // Subtle low muted bump for typo feedback
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(155, now);
      osc.frequency.exponentialRampToValueAtTime(92, now + 0.075);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
    }
    osc.connect(g);
    g.connect(this.uiBus);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  public playCountdown(isGo: boolean) {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.racingSfxBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = isGo ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(isGo ? 880 : 440, now);
    if (isGo) {
      osc.frequency.setValueAtTime(1174.66, now + 0.07);
    }
    const dur = isGo ? 0.34 : 0.16;
    g.gain.setValueAtTime(0.24, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(g);
    g.connect(this.racingSfxBus);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public playOvertake() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.racingSfxBus || !this.pinkNoiseBuffer) return;
    const now = ctx.currentTime;

    // Aerodynamic Doppler slipstream whoosh
    const src = ctx.createBufferSource();
    src.buffer = this.pinkNoiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(280, now);
    bp.frequency.exponentialRampToValueAtTime(1350, now + 0.14);
    bp.frequency.exponentialRampToValueAtTime(240, now + 0.36);
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.2, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    src.connect(bp);
    bp.connect(g);
    g.connect(this.racingSfxBus);
    src.start(now);
    src.stop(now + 0.4);
  }

  public playCollision(intensity = 0.7) {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.racingSfxBus) return;
    const now = ctx.currentTime;
    const amp = Math.max(0.15, Math.min(1, intensity));

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(36, now + 0.18);
    g.gain.setValueAtTime(0.28 * amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.2);

    osc.connect(g);
    g.connect(this.racingSfxBus);
    osc.start(now);
    osc.stop(now + 0.22);
  }

  public playFinish(isVictory: boolean) {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    const ctx = this.ensureContext();
    if (!ctx || !this.racingSfxBus) return;
    const now = ctx.currentTime;

    const notes = isVictory
      ? [523.25, 659.25, 783.99, 1046.5]
      : [440, 392, 349.23];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.18, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.36);
      osc.connect(g);
      g.connect(this.racingSfxBus!);
      osc.start(t);
      osc.stop(t + 0.38);
    });
  }

  // ==========================================================================
  // Tactile UI, Garage, Cosmetic Shop, Coin & Achievement Sounds
  // ==========================================================================
  public playUiClick(variant: UiClickVariant = 'default') {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    if (nowMs - this.lastUiSoundMs < 42) return;
    this.lastUiSoundMs = nowMs;

    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    // 1. Crisp tactile pitch transient
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    let fStart = 760;
    let fEnd = 360;
    let dur = 0.036;
    let amp = 0.11;

    if (variant === 'primary') {
      fStart = 640;
      fEnd = 920;
      dur = 0.058;
      amp = 0.13;
      osc.type = 'triangle';
    } else if (variant === 'tab') {
      fStart = 920;
      fEnd = 520;
      dur = 0.03;
      amp = 0.095;
      osc.type = 'sine';
    } else if (variant === 'toggle') {
      fStart = 580;
      fEnd = 840;
      dur = 0.04;
      amp = 0.105;
      osc.type = 'triangle';
    } else if (variant === 'back') {
      fStart = 520;
      fEnd = 290;
      dur = 0.044;
      amp = 0.095;
      osc.type = 'sine';
    } else {
      osc.type = 'sine';
    }

    osc.frequency.setValueAtTime(fStart, now);
    osc.frequency.exponentialRampToValueAtTime(fEnd, now + dur);
    g.gain.setValueAtTime(amp, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur + 0.004);
    osc.connect(g);
    g.connect(this.uiBus);
    osc.start(now);
    osc.stop(now + dur + 0.01);

    // 2. Subtle high-passed micro-click snap for authentic hardware switch feel
    if (this.noiseBuffer) {
      const snap = ctx.createBufferSource();
      snap.buffer = this.noiseBuffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(2400, now);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(0.038, now);
      sg.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
      snap.connect(hp);
      hp.connect(sg);
      sg.connect(this.uiBus);
      snap.start(now);
      snap.stop(now + 0.016);
    }
  }

  /**
   * Attaches a single lightweight delegated listener so every button, tab, toggle,
   * and select control across all screens plays crisp Web Audio click feedback
   * without duplicating bespoke sounds (deduped via lastUiSoundMs).
   */
  public attachGlobalUiClickAudio(): () => void {
    if (typeof document === 'undefined') return () => {};

    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      const interactive = target.closest(
        'button, [role="button"], [role="tab"], input[type="checkbox"], input[type="radio"]'
      ) as HTMLElement | null;
      if (!interactive) return;
      if (interactive.hasAttribute('disabled') || interactive.getAttribute('aria-disabled') === 'true') {
        return;
      }

      const tag = interactive.tagName;
      const role = interactive.getAttribute('role');
      const label = (interactive.textContent || interactive.getAttribute('aria-label') || '').toLowerCase();

      if (tag === 'INPUT') {
        this.playUiClick('toggle');
      } else if (role === 'tab') {
        this.playUiClick('tab');
      } else if (label.includes('back') || label.includes('home') || label.includes('close')) {
        this.playUiClick('back');
      } else if (label.includes('play race') || label.includes('start') || label.includes('save')) {
        this.playUiClick('primary');
      } else {
        this.playUiClick('default');
      }
    };

    const onChange = (e: Event) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.tagName === 'SELECT') {
        this.playUiClick('toggle');
      }
    };

    document.addEventListener('click', onClick, false);
    document.addEventListener('change', onChange, false);

    return () => {
      document.removeEventListener('click', onClick, false);
      document.removeEventListener('change', onChange, false);
    };
  }

  public playMenuTransition() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.exponentialRampToValueAtTime(620, now + 0.08);
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(this.uiBus);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  /**
   * Plays a crisp mechanical lock + brief realistic vehicle-specific engine rev blip when choosing a car!
   */
  public playCarSelect(profileId?: EngineProfileId) {
    if (profileId) this.profileId = profileId;
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.engineBus) return;
    const now = ctx.currentTime;
    const tuning = ENGINE_PROFILES[this.profileId] || ENGINE_PROFILES['gt3-v8'];

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filt = ctx.createBiquadFilter();
    const g = ctx.createGain();

    osc1.type = 'sawtooth';
    osc2.type = 'triangle';
    const fStart = tuning.baseHz * 1.45;
    const fPeak = tuning.baseHz * 3.1;
    osc1.frequency.setValueAtTime(fStart, now);
    osc1.frequency.exponentialRampToValueAtTime(fPeak, now + 0.14);
    osc1.frequency.exponentialRampToValueAtTime(fStart * 0.9, now + 0.36);

    osc2.frequency.setValueAtTime(fStart * tuning.harm2Ratio, now);
    osc2.frequency.exponentialRampToValueAtTime(fPeak * tuning.harm2Ratio, now + 0.14);
    osc2.frequency.exponentialRampToValueAtTime(fStart * tuning.harm2Ratio * 0.9, now + 0.36);

    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(480, now);
    filt.frequency.exponentialRampToValueAtTime(1900, now + 0.14);
    filt.frequency.exponentialRampToValueAtTime(420, now + 0.36);

    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.38);

    osc1.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(this.engineBus);
    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + 0.4);
    osc2.stop(now + 0.4);
  }

  public playCoinReward() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    [987.77, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.07;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.14, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
      osc.connect(g);
      g.connect(this.uiBus!);
      osc.start(t);
      osc.stop(t + 0.24);
    });
  }

  public playCosmeticUnlock() {
    this.playRewardOpen();
  }

  public playRewardOpen() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    [587.33, 739.99, 880, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.065;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.13, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.3);
      osc.connect(g);
      g.connect(this.uiBus!);
      osc.start(t);
      osc.stop(t + 0.32);
    });
  }

  public playAchievementUnlock() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    [523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.15, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
      osc.connect(g);
      g.connect(this.uiBus!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playLeaderboardNotify() {
    if (this.settings.muted || this.settings.sfxEnabled === false) return;
    this.lastUiSoundMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
    this.userUnlocked = true;
    const ctx = this.ensureContext(true);
    if (!ctx || !this.uiBus) return;
    const now = ctx.currentTime;

    [659.25, 880].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(g);
      g.connect(this.uiBus!);
      osc.start(t);
      osc.stop(t + 0.2);
    });
  }

  public playSoundPreview() {
    this.playUiClick();
    window.setTimeout(() => {
      this.playCarSelect(this.profileId);
    }, 90);
  }
}

export const soundEngine = new SoundEngine();
