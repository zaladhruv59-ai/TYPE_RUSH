import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type {
  CameraMode,
  CarDecalId,
  CarModelId,
  GraphicsQuality,
  RacerState,
  TrackId,
  WeatherMode,
  WheelStyleId,
} from '../types/game';
import type { CarCosmeticLoadout } from '../data/cosmetics';
import { TRACK_MAP } from '../data/tracks';
import { createCarMesh, type CarMeshRig } from './carBuilder';
import { buildRaceTrack, type BuiltTrack, type TrackPose } from './trackBuilder';

export type SceneViewMode = 'menu' | 'garage' | 'race';
export type GarageCameraPreset = 'hero' | 'front' | 'side' | 'rear' | 'top';

export interface ProjectedCarLabel {
  id: string;
  name: string;
  position: number;
  wpm: number;
  isPlayer: boolean;
  x: number;
  y: number;
  visible: boolean;
}

const _camTargetPos = new THREE.Vector3();
const _camTargetLook = new THREE.Vector3();
const _camCurrentLook = new THREE.Vector3();
const _projVec = new THREE.Vector3();
const _poseTmp: TrackPose = {
  position: new THREE.Vector3(),
  tangent: new THREE.Vector3(),
  right: new THREE.Vector3(),
  headingYaw: 0,
  curvature: 0,
};

const VISUAL_WHEEL_RADIUS_M = 0.36;

interface VisualRacerState {
  distanceM: number;
  laneOffset: number;
  speedKmh: number;
  worldSpeedMps: number;
  steerAngle: number;
  wheelRotation: number;
  pitchAngle: number;
  rollAngle: number;
  brakeGlow: number;
  headingY: number;
  suspensionPhase: number;
  initialized: boolean;
}

function wrapAngleDelta(current: number, target: number): number {
  let diff = (target - current) % (Math.PI * 2);
  if (diff > Math.PI) diff -= Math.PI * 2;
  if (diff < -Math.PI) diff += Math.PI * 2;
  return diff;
}

function detectSoftwareWebGL(): boolean {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export class RaceSceneManager {
  private container: HTMLElement;
  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private track: BuiltTrack;
  private activeTrackId: TrackId = 'apex-international';
  private weatherMode: WeatherMode = 'auto';
  private activeWeather: 'clear' | 'overcast' | 'rain' = 'clear';

  // Lighting & Atmosphere
  private sunLight: THREE.DirectionalLight;
  private hemiLight: THREE.HemisphereLight;
  private rimLight: THREE.DirectionalLight;
  private playerHeadlight: THREE.SpotLight;
  private streetLampPoolLights: THREE.PointLight[] = [];
  private skyUniforms: {
    topColor: { value: THREE.Color };
    horizonColor: { value: THREE.Color };
    sunColor: { value: THREE.Color };
    sunDir: { value: THREE.Vector3 };
    isNight: { value: number };
    overcastFactor: { value: number };
  };

  // Pooled 3D Weather Rain Streaks (Zero GC in render loop)
  private rainGroup: THREE.Group;
  private rainLines: THREE.LineSegments;
  private rainPositions: Float32Array;
  private rainCount = 360;

  private isSoftwareGl: boolean;
  private quality: GraphicsQuality = 'high';
  private viewMode: SceneViewMode = 'menu';
  private cameraMode: CameraMode = 'third-person';

  // Garage / Menu hero car rig
  private heroCarRig: CarMeshRig | null = null;
  private heroCarId: CarModelId = 'apex-gtr';
  private heroCarColor = '#FF6B2C';
  private heroCarDecal: CarDecalId = 'none';
  private heroCarWheel: WheelStyleId = 'alloy-silver';
  private heroCosmeticLoadout: Partial<CarCosmeticLoadout> = {};
  private garageYaw = 0.72;
  private garagePitch = 0.25;
  private garageDistance = 6.9;
  private garageAutoSpin = true;
  private isDraggingGarage = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  // 8-car live race rigs & smooth render-loop interpolation states keyed by racer.id
  private raceCarRigs = new Map<string, CarMeshRig>();
  private visualStates = new Map<string, VisualRacerState>();
  private latestRacers: RacerState[] = [];
  private onLabelsUpdate?: (labels: ProjectedCarLabel[]) => void;

  // Animation loop management
  private frameId = 0;
  private disposed = false;
  private lastTimeMs = 0;
  private menuOrbitAngle = 0.42;
  private menuCameraInitialized = false;
  private lastWidth = 0;
  private lastHeight = 0;
  private labelThrottleAccum = 0;
  private raceCameraInitialized = false;
  private camChaseDist = 7.3;
  private camChaseHeight = 2.95;
  private camLateralSwing = 0;
  private camSmoothTangent = new THREE.Vector3(0, 0, 1);
  private camSmoothRight = new THREE.Vector3(1, 0, 0);
  private resizeObserver: ResizeObserver;

  // Pre-bound listeners
  private onPointerDownBound: (e: PointerEvent) => void;
  private onPointerMoveBound: (e: PointerEvent) => void;
  private onPointerUpBound: () => void;
  private onWheelBound: (e: WheelEvent) => void;

  constructor(
    container: HTMLElement,
    options: {
      initialCarId: CarModelId;
      initialCarColor: string;
      initialCarDecal?: CarDecalId;
      initialCarWheel?: WheelStyleId;
      initialTrackId?: TrackId;
      initialWeatherMode?: WeatherMode;
      quality: GraphicsQuality;
      onLabelsUpdate?: (labels: ProjectedCarLabel[]) => void;
    }
  ) {
    this.container = container;
    this.heroCarId = options.initialCarId;
    this.heroCarColor = options.initialCarColor;
    this.heroCarDecal = options.initialCarDecal ?? 'none';
    this.heroCarWheel = options.initialCarWheel ?? 'alloy-silver';
    this.activeTrackId = options.initialTrackId ?? 'apex-international';
    this.weatherMode = options.initialWeatherMode ?? 'auto';
    this.quality = options.quality;
    this.onLabelsUpdate = options.onLabelsUpdate;
    this.isSoftwareGl = detectSoftwareWebGL();

    const width = Math.max(container.clientWidth, 320);
    const height = Math.max(container.clientHeight, 240);

    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl && options.quality !== 'low',
      powerPreference: 'high-performance',
      preserveDrawingBuffer: this.isSoftwareGl,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.1;
    this.renderer.shadowMap.enabled = !this.isSoftwareGl && options.quality !== 'low';
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.applyQualityPixelRatio();
    this.lastWidth = width;
    this.lastHeight = height;
    this.renderer.setSize(width, height);

    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.container.appendChild(this.renderer.domElement);

    const initTrack = TRACK_MAP[this.activeTrackId] || TRACK_MAP['apex-international'];
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(initTrack.fogHex);
    this.scene.fog = new THREE.FogExp2(initTrack.fogHex, initTrack.fogDensity);

    // Realistic Atmospheric Sky Dome (Daylight, Sunset, Overcast, Desert, Starry Night)
    this.skyUniforms = {
      topColor: { value: new THREE.Color(initTrack.skyTopHex) },
      horizonColor: { value: new THREE.Color(initTrack.skyHorizonHex) },
      sunColor: { value: new THREE.Color(initTrack.sunHex) },
      sunDir: {
        value: new THREE.Vector3(...initTrack.sunDirection).normalize(),
      },
      isNight: { value: initTrack.isNight ? 1.0 : 0.0 },
      overcastFactor: { value: 0.0 },
    };
    const skyGeo = new THREE.SphereGeometry(860, 28, 18);
    const skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: this.skyUniforms,
      vertexShader: `
        varying vec3 vWorldPos;
        void main() {
          vec4 wp = modelMatrix * vec4(position, 1.0);
          vWorldPos = wp.xyz;
          gl_Position = projectionMatrix * viewMatrix * wp;
        }
      `,
      fragmentShader: `
        uniform vec3 topColor;
        uniform vec3 horizonColor;
        uniform vec3 sunColor;
        uniform vec3 sunDir;
        uniform float isNight;
        uniform float overcastFactor;
        varying vec3 vWorldPos;

        float hash21(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        void main() {
          vec3 dir = normalize(vWorldPos);
          float h = clamp(dir.y, 0.0, 1.0);
          vec3 col = mix(horizonColor, topColor, pow(h, 0.52));

          // Subtle realistic solar disc & atmospheric scattering
          float sunDot = max(dot(dir, normalize(sunDir)), 0.0);
          float halo = pow(sunDot, 12.0) * (1.0 - overcastFactor * 0.72) * (1.0 - isNight * 0.85);
          float disc = smoothstep(0.996, 0.9992, sunDot) * (1.0 - overcastFactor * 0.9) * (1.0 - isNight);
          col = mix(col, sunColor, halo * 0.42);
          col += sunColor * disc * 0.85;

          // Subtle overcast cloud haze band
          if (overcastFactor > 0.01) {
            vec3 cloudTint = mix(vec3(0.58, 0.63, 0.70), vec3(0.11, 0.14, 0.21), isNight);
            col = mix(col, cloudTint, overcastFactor * (0.45 + 0.25 * (1.0 - h)));
          }

          // Subtle crisp starfield on clear/partially clear night maps
          if (isNight > 0.5 && h > 0.12) {
            vec2 grid = floor(dir.xz / max(dir.y, 0.12) * 52.0);
            float star = step(0.994, hash21(grid));
            col += vec3(0.85, 0.9, 1.0) * star * (1.0 - overcastFactor * 0.65) * smoothstep(0.12, 0.45, h) * 0.65;
          }

          gl_FragColor = vec4(col, 1.0);
        }
      `,
    });
    const skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.scene.add(skyDome);

    // Physically-Based Environment Reflections via PMREMGenerator + RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    // Primary Lighting Rig (Hemisphere + Shadowed Key Sun + Cool Rim + Night Headlight Spot)
    this.hemiLight = new THREE.HemisphereLight(
      initTrack.hemiSkyHex,
      initTrack.hemiGroundHex,
      initTrack.hemiIntensity
    );
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(initTrack.sunHex, initTrack.sunIntensity);
    this.sunLight.position.set(...initTrack.sunDirection);
    this.sunLight.castShadow = !this.isSoftwareGl && this.quality !== 'low';
    const shadowSize = this.quality === 'ultra' ? 2048 : 1024;
    this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 320;
    const d = 62;
    this.sunLight.shadow.camera.left = -d;
    this.sunLight.shadow.camera.right = d;
    this.sunLight.shadow.camera.top = d;
    this.sunLight.shadow.camera.bottom = -d;
    this.sunLight.shadow.bias = -0.0005;
    this.sunLight.shadow.normalBias = 0.025;
    this.scene.add(this.sunLight);
    this.scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xa3c9f5, 0.52);
    this.rimLight.position.set(-80, 48, -90);
    this.scene.add(this.rimLight);

    // Night Track Player Headlight SpotLight (zero shadows to stay mobile-fast!)
    this.playerHeadlight = new THREE.SpotLight(0xf2f7ff, 0, 58, Math.PI * 0.24, 0.55, 1.3);
    this.scene.add(this.playerHeadlight);
    this.scene.add(this.playerHeadlight.target);

    // 4 Reusable unshadowed night streetlamp PointLights (within mobile GPU budget)
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xffcb80, 0, 34, 1.6);
      this.scene.add(pl);
      this.streetLampPoolLights.push(pl);
    }

    // Camera
    this.camera = new THREE.PerspectiveCamera(52, width / height, 0.12, 1200);
    this.camera.position.set(-7, 2.2, 6);

    // Build initial realistic 3D track
    const maxAniso = this.getTargetAnisotropy();
    this.track = buildRaceTrack(maxAniso, this.activeTrackId, this.getSceneryDensity());
    this.scene.add(this.track.group);

    // Build Pooled 3D Weather Rain Streaks
    this.rainGroup = new THREE.Group();
    this.rainPositions = new Float32Array(this.rainCount * 6);
    for (let i = 0; i < this.rainCount; i++) {
      const x = (Math.random() - 0.5) * 44;
      const y = Math.random() * 24;
      const z = (Math.random() - 0.5) * 44;
      const idx = i * 6;
      this.rainPositions[idx] = x;
      this.rainPositions[idx + 1] = y;
      this.rainPositions[idx + 2] = z;
      this.rainPositions[idx + 3] = x - 0.14;
      this.rainPositions[idx + 4] = y - 1.15;
      this.rainPositions[idx + 5] = z - 0.35;
    }
    const rainGeo = new THREE.BufferGeometry();
    rainGeo.setAttribute('position', new THREE.BufferAttribute(this.rainPositions, 3));
    const rainMat = new THREE.LineBasicMaterial({
      color: 0xcbe0f5,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.rainLines = new THREE.LineSegments(rainGeo, rainMat);
    this.rainGroup.add(this.rainLines);
    this.rainGroup.visible = false;
    this.scene.add(this.rainGroup);

    // Apply initial atmosphere & weather
    this.applyTrackAtmosphereAndWeather();

    // Build initial hero car
    this.rebuildHeroCar(this.heroCarId, this.heroCarColor, this.heroCarDecal, this.heroCarWheel);

    // Pre-warm shaders on GPU
    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // Bind Garage Orbit / Zoom Controls
    this.onPointerDownBound = (e: PointerEvent) => {
      if (this.viewMode !== 'garage') return;
      this.isDraggingGarage = true;
      this.garageAutoSpin = false;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    };
    this.onPointerMoveBound = (e: PointerEvent) => {
      if (!this.isDraggingGarage || this.viewMode !== 'garage') return;
      const dx = e.clientX - this.lastPointerX;
      const dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      this.garageYaw -= dx * 0.008;
      this.garagePitch = THREE.MathUtils.clamp(this.garagePitch + dy * 0.005, 0.08, 0.85);
    };
    this.onPointerUpBound = () => {
      this.isDraggingGarage = false;
    };
    this.onWheelBound = (e: WheelEvent) => {
      if (this.viewMode !== 'garage') return;
      this.garageDistance = THREE.MathUtils.clamp(this.garageDistance + e.deltaY * 0.004, 4.2, 9.6);
    };

    const dom = this.renderer.domElement;
    dom.addEventListener('pointerdown', this.onPointerDownBound);
    window.addEventListener('pointermove', this.onPointerMoveBound);
    window.addEventListener('pointerup', this.onPointerUpBound);
    dom.addEventListener('wheel', this.onWheelBound, { passive: true });

    // Responsive ResizeObserver
    this.resizeObserver = new ResizeObserver(() => {
      this.handleResize();
    });
    this.resizeObserver.observe(this.container);

    // Start frame loop
    this.lastTimeMs = performance.now();
    this.tick();
  }

  private getTargetAnisotropy(): number {
    const maxCap = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    if (this.isSoftwareGl || this.quality === 'low') return 1;
    if (this.quality === 'medium') return Math.min(2, maxCap);
    if (this.quality === 'high') return Math.min(4, maxCap);
    return maxCap;
  }

  private getSceneryDensity(): number {
    if (this.quality === 'low') return 0.45;
    if (this.quality === 'medium') return 0.72;
    if (this.quality === 'ultra') return 1.15;
    return 1.0;
  }

  private applyQualityPixelRatio() {
    if (this.isSoftwareGl) {
      this.renderer.setPixelRatio(1);
      return;
    }
    const dpr = window.devicePixelRatio || 1;
    if (this.quality === 'low') {
      this.renderer.setPixelRatio(1);
    } else if (this.quality === 'medium') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.35));
    } else if (this.quality === 'high') {
      this.renderer.setPixelRatio(Math.min(dpr, 1.75));
    } else {
      this.renderer.setPixelRatio(Math.min(dpr, 2));
    }
  }

  public setGraphicsQuality(quality: GraphicsQuality) {
    if (this.quality === quality) return;
    this.quality = quality;
    this.applyQualityPixelRatio();
    const enableShadows = !this.isSoftwareGl && quality !== 'low';
    this.renderer.shadowMap.enabled = enableShadows;
    this.sunLight.castShadow = enableShadows;
    const shadowSize = quality === 'ultra' ? 2048 : 1024;
    if (this.sunLight.shadow.mapSize.width !== shadowSize) {
      this.sunLight.shadow.mapSize.set(shadowSize, shadowSize);
      this.sunLight.shadow.map?.dispose();
      this.sunLight.shadow.map = null;
    }
    this.applyTrackAtmosphereAndWeather();
  }

  public setWeatherMode(mode: WeatherMode) {
    if (this.weatherMode === mode) return;
    this.weatherMode = mode;
    this.applyTrackAtmosphereAndWeather();
  }

  public getResolvedWeather(): 'clear' | 'overcast' | 'rain' {
    return this.activeWeather;
  }

  private applyTrackAtmosphereAndWeather() {
    const spec = TRACK_MAP[this.activeTrackId] || TRACK_MAP['apex-international'];
    this.activeWeather = this.weatherMode === 'auto' ? spec.defaultWeather : this.weatherMode;

    const isRain = this.activeWeather === 'rain';
    const isOvercast = this.activeWeather === 'overcast' || isRain;

    const fogColor = new THREE.Color(spec.fogHex);
    if (isRain && !spec.isNight) {
      fogColor.lerp(new THREE.Color(0x6d7d8f), 0.45);
    } else if (isOvercast && !spec.isNight) {
      fogColor.lerp(new THREE.Color(0x9fb0c2), 0.28);
    }

    this.scene.background = fogColor;
    const densityBoost = isRain ? 1.32 : isOvercast ? 1.12 : 1.0;
    this.scene.fog = new THREE.FogExp2(fogColor.getHex(), spec.fogDensity * densityBoost);

    this.skyUniforms.topColor.value.setHex(spec.skyTopHex);
    this.skyUniforms.horizonColor.value.setHex(spec.skyHorizonHex);
    this.skyUniforms.sunColor.value.setHex(spec.sunHex);
    this.skyUniforms.sunDir.value.set(...spec.sunDirection).normalize();
    this.skyUniforms.isNight.value = spec.isNight ? 1.0 : 0.0;
    this.skyUniforms.overcastFactor.value = isRain ? 0.78 : isOvercast ? 0.45 : 0.0;

    // Calibrate lighting intensity for Clear / Overcast / Rain / Night
    const sunWeatherScale = isRain ? 0.56 : isOvercast ? 0.76 : 1.0;
    this.sunLight.color.setHex(spec.sunHex);
    this.sunLight.intensity = spec.sunIntensity * sunWeatherScale;
    this.sunLight.position.set(...spec.sunDirection);

    this.hemiLight.color.setHex(spec.hemiSkyHex);
    this.hemiLight.groundColor.setHex(spec.hemiGroundHex);
    this.hemiLight.intensity = spec.hemiIntensity * (isRain ? 1.1 : 1.0);

    this.rimLight.intensity = spec.isNight ? 0.85 : 0.52;
    this.renderer.toneMappingExposure = spec.isNight ? 1.24 : isRain ? 1.02 : 1.1;

    // Wet-road reflections on Rain or Night City
    const wetAsphalt = isRain || spec.isNight;
    if (this.track?.roadMaterial) {
      this.track.roadMaterial.roughness = wetAsphalt ? 0.24 : 0.84;
      this.track.roadMaterial.metalness = wetAsphalt ? 0.16 : 0.04;
      this.track.roadMaterial.clearcoat = wetAsphalt ? (this.quality === 'low' ? 0.35 : 0.88) : 0.04;
      this.track.roadMaterial.clearcoatRoughness = wetAsphalt ? 0.12 : 0.6;
      this.track.roadMaterial.envMapIntensity = wetAsphalt ? 1.55 : 0.65;
      this.track.roadMaterial.needsUpdate = true;
    }

    // Rain particle visibility
    this.rainGroup.visible = isRain;
    this.rainLines.geometry.setDrawRange(
      0,
      this.quality === 'low' ? 140 * 2 : this.quality === 'medium' ? 240 * 2 : this.rainCount * 2
    );

    // Night Headlights & Streetlamp PointLights
    const nightBeams = spec.isNight || isRain;
    this.heroCarRig?.setNightHeadlights(nightBeams);
    this.raceCarRigs.forEach((rig) => rig.setNightHeadlights(nightBeams));

    // Place 4 warm streetlamp pool lights along nearest track anchors on Night City
    this.streetLampPoolLights.forEach((pl, idx) => {
      if (spec.isNight && this.track.lampLightAnchors[idx]) {
        pl.position.copy(this.track.lampLightAnchors[idx]);
        pl.intensity = 18;
      } else {
        pl.intensity = 0;
      }
    });

    this.playerHeadlight.intensity = spec.isNight ? 42 : isRain ? 14 : 0;
  }

  public setViewMode(mode: SceneViewMode) {
    this.viewMode = mode;
    if (this.heroCarRig) {
      this.heroCarRig.root.visible = mode !== 'race';
    }
    this.raceCarRigs.forEach((rig) => {
      rig.root.visible = mode === 'race';
    });
    if (mode === 'menu') {
      this.menuCameraInitialized = false;
      this.camera.fov = 50;
      this.camera.updateProjectionMatrix();
    } else if (mode === 'garage') {
      this.garageAutoSpin = true;
      this.camera.fov = 45;
      this.camera.updateProjectionMatrix();
    } else if (mode === 'race') {
      this.raceCameraInitialized = false;
      const player = this.latestRacers.find((r) => r.isPlayer);
      if (player) {
        const rig = this.raceCarRigs.get(player.id);
        rig?.setCockpitVisible(this.cameraMode === 'first-person');
      }
    }
  }

  public setCameraMode(mode: CameraMode) {
    this.cameraMode = mode;
    const player = this.latestRacers.find((r) => r.isPlayer);
    const playerRig = player ? this.raceCarRigs.get(player.id) : this.raceCarRigs.get('player');
    if (playerRig) {
      playerRig.setCockpitVisible(mode === 'first-person');
    }
    this.raceCameraInitialized = false;
  }

  public setCountdownLights(stage: 'off' | '3' | '2' | '1' | 'go') {
    this.track.setCountdownLights(stage);
  }

  public setTrack(trackId: TrackId) {
    if (this.activeTrackId === trackId) return;
    this.activeTrackId = trackId;

    this.scene.remove(this.track.group);
    this.track.dispose();
    this.track = buildRaceTrack(this.getTargetAnisotropy(), trackId, this.getSceneryDensity());
    this.scene.add(this.track.group);

    this.applyTrackAtmosphereAndWeather();

    if (this.heroCarRig) {
      this.track.getPoseAtDistance(4.5, 0, _poseTmp);
      this.heroCarRig.root.position.set(_poseTmp.position.x, 0.04, _poseTmp.position.z);
      this.heroCarRig.root.rotation.y = _poseTmp.headingYaw;
    }
    this.menuCameraInitialized = false;
  }

  public setHeroCar(
    carId: CarModelId,
    color: string,
    decalId?: CarDecalId,
    wheelStyle?: WheelStyleId,
    cosmeticLoadout?: Partial<CarCosmeticLoadout>
  ) {
    const resolvedDecal = decalId ?? this.heroCarDecal;
    const resolvedWheel = wheelStyle ?? this.heroCarWheel;
    if (cosmeticLoadout) {
      this.heroCosmeticLoadout = { ...cosmeticLoadout };
    }
    if (this.heroCarId === carId && this.heroCarRig) {
      this.heroCarColor = color;
      this.heroCarDecal = resolvedDecal;
      this.heroCarWheel = resolvedWheel;
      this.heroCarRig.applyCosmetics({
        ...this.heroCosmeticLoadout,
        paintHex: cosmeticLoadout?.paintHex || color,
        decalId: resolvedDecal,
        wheelStyle: resolvedWheel,
      });
      return;
    }
    this.heroCarId = carId;
    this.heroCarColor = color;
    this.heroCarDecal = resolvedDecal;
    this.heroCarWheel = resolvedWheel;
    this.rebuildHeroCar(carId, color, resolvedDecal, resolvedWheel);
  }

  public setHeroCosmetics(loadout: Partial<CarCosmeticLoadout>) {
    this.heroCosmeticLoadout = { ...this.heroCosmeticLoadout, ...loadout };
    if (loadout.paintHex) this.heroCarColor = loadout.paintHex;
    if (loadout.decalId) this.heroCarDecal = loadout.decalId;
    if (loadout.wheelStyle) this.heroCarWheel = loadout.wheelStyle;
    if (this.heroCarRig) {
      this.heroCarRig.applyCosmetics(this.heroCosmeticLoadout);
    }
  }

  public rotateGarageBy(deltaYaw: number) {
    this.garageAutoSpin = false;
    this.garageYaw += deltaYaw;
  }

  public zoomGarageBy(deltaDistance: number) {
    this.garageDistance = THREE.MathUtils.clamp(this.garageDistance + deltaDistance, 4.2, 9.6);
  }

  public setGarageCameraAngle(preset: GarageCameraPreset) {
    this.garageAutoSpin = preset === 'hero';
    if (preset === 'hero') {
      this.garageYaw = 0.72;
      this.garagePitch = 0.25;
      this.garageDistance = 6.9;
    } else if (preset === 'front') {
      this.garageYaw = 0.1;
      this.garagePitch = 0.14;
      this.garageDistance = 5.9;
    } else if (preset === 'side') {
      this.garageYaw = Math.PI * 0.5;
      this.garagePitch = 0.15;
      this.garageDistance = 6.5;
    } else if (preset === 'rear') {
      this.garageYaw = Math.PI - 0.16;
      this.garagePitch = 0.2;
      this.garageDistance = 5.8;
    } else if (preset === 'top') {
      this.garageYaw = 0.45;
      this.garagePitch = 0.72;
      this.garageDistance = 7.6;
    }
  }

  private rebuildHeroCar(
    carId: CarModelId,
    color: string,
    decalId: CarDecalId,
    wheelStyle: WheelStyleId
  ) {
    if (this.heroCarRig) {
      this.scene.remove(this.heroCarRig.root);
      this.heroCarRig.dispose();
    }
    this.heroCarRig = createCarMesh(carId, color, {
      isPlayer: false,
      decalId,
      wheelStyle,
      cosmeticLoadout: this.heroCosmeticLoadout,
    });
    const spec = TRACK_MAP[this.activeTrackId] || TRACK_MAP['apex-international'];
    this.heroCarRig.setNightHeadlights(spec.isNight || this.activeWeather === 'rain');

    this.track.getPoseAtDistance(4.5, 0, _poseTmp);
    this.heroCarRig.root.position.set(_poseTmp.position.x, 0.04, _poseTmp.position.z);
    this.heroCarRig.root.rotation.y = _poseTmp.headingYaw;
    this.heroCarRig.root.visible = this.viewMode !== 'race';
    this.scene.add(this.heroCarRig.root);
  }

  public clearRaceRigs() {
    this.raceCarRigs.forEach((rig) => {
      this.scene.remove(rig.root);
      rig.dispose();
    });
    this.raceCarRigs.clear();
    this.visualStates.clear();
    this.latestRacers = [];
    this.raceCameraInitialized = false;
  }

  public syncRacers(racers: RacerState[]) {
    this.latestRacers = racers;
    const spec = TRACK_MAP[this.activeTrackId] || TRACK_MAP['apex-international'];
    const nightBeams = spec.isNight || this.activeWeather === 'rain';

    const activeIds = new Set(racers.map((r) => r.id));
    for (const [id, rig] of this.raceCarRigs.entries()) {
      if (!activeIds.has(id)) {
        this.scene.remove(rig.root);
        rig.dispose();
        this.raceCarRigs.delete(id);
        this.visualStates.delete(id);
      }
    }

    for (let i = 0; i < racers.length; i++) {
      const r = racers[i];
      let rig = this.raceCarRigs.get(r.id);
      if (!rig) {
        rig = createCarMesh(r.carId, r.color, {
          isPlayer: r.isPlayer,
          decalId: r.decalId ?? 'none',
          wheelStyle: r.wheelStyle ?? 'alloy-silver',
          cosmeticLoadout: r.cosmeticLoadout,
        });
        rig.setNightHeadlights(nightBeams);
        rig.root.visible = this.viewMode === 'race';
        if (r.isPlayer) {
          rig.setCockpitVisible(this.cameraMode === 'first-person');
        }
        this.scene.add(rig.root);
        this.raceCarRigs.set(r.id, rig);
      }

      if (!this.visualStates.has(r.id)) {
        const startTrackDist = r.distanceM + (this.track.totalLength - 8);
        this.track.getPoseAtDistance(startTrackDist, r.laneOffset, _poseTmp);

        const initVis: VisualRacerState = {
          distanceM: r.distanceM,
          laneOffset: r.laneOffset,
          speedKmh: r.speedKmh,
          worldSpeedMps: r.worldSpeedMps ?? (r.speedKmh / 3.6) * 0.55,
          steerAngle: r.steerAngle,
          wheelRotation: r.wheelRotation,
          pitchAngle: r.pitchAngle ?? 0,
          rollAngle: 0,
          brakeGlow: r.speedKmh < 4 ? 2.2 : 1.1,
          headingY: _poseTmp.headingYaw,
          suspensionPhase: i * 1.37,
          initialized: true,
        };
        this.visualStates.set(r.id, initVis);

        rig.root.position.set(_poseTmp.position.x, 0.04, _poseTmp.position.z);
        rig.root.rotation.y = _poseTmp.headingYaw;
        rig.bodyGroup.rotation.x = 0;
        rig.bodyGroup.rotation.z = 0;
        rig.bodyGroup.position.y = 0;
      }
    }
  }

  private updateRaceVisuals(dt: number, elapsedSec: number) {
    if (this.viewMode !== 'race' || this.latestRacers.length === 0) return;

    const posCatchup = 1 - Math.exp(-15.0 * dt);
    const laneDamp = 1 - Math.exp(-9.5 * dt);
    const speedDamp = 1 - Math.exp(-12.0 * dt);
    const steerDamp = 1 - Math.exp(-11.0 * dt);
    const bodyDamp = 1 - Math.exp(-8.5 * dt);
    const headingDamp = 1 - Math.exp(-13.5 * dt);

    for (const r of this.latestRacers) {
      const rig = this.raceCarRigs.get(r.id);
      const vis = this.visualStates.get(r.id);
      if (!rig || !vis) continue;

      const prevDist = vis.distanceM;
      const targetWorldMps =
        typeof r.worldSpeedMps === 'number'
          ? r.worldSpeedMps
          : (r.speedKmh / 3.6) * 0.55;

      vis.speedKmh += (r.speedKmh - vis.speedKmh) * speedDamp;
      vis.worldSpeedMps += (targetWorldMps - vis.worldSpeedMps) * speedDamp;

      if (r.distanceM < vis.distanceM - 25) {
        vis.distanceM = r.distanceM;
      } else {
        const predicted = vis.distanceM + (r.finished ? 0 : vis.worldSpeedMps * dt);
        const corrected = predicted + (r.distanceM - predicted) * posCatchup;
        vis.distanceM = r.distanceM >= prevDist ? Math.max(prevDist, corrected) : corrected;
      }

      const prevLane = vis.laneOffset;
      vis.laneOffset += (r.laneOffset - vis.laneOffset) * laneDamp;
      const lateralVel = (vis.laneOffset - prevLane) / Math.max(0.001, dt);

      const trackDist = vis.distanceM + (this.track.totalLength - 8);
      this.track.getPoseAtDistance(trackDist, vis.laneOffset, _poseTmp);

      const targetSteer = THREE.MathUtils.clamp(
        r.steerAngle + THREE.MathUtils.clamp(_poseTmp.curvature * 0.45, -0.24, 0.24),
        -0.36,
        0.36
      );
      vis.steerAngle += (targetSteer - vis.steerAngle) * steerDamp;

      const targetHeading = _poseTmp.headingYaw + vis.steerAngle * 0.34;
      vis.headingY += wrapAngleDelta(vis.headingY, targetHeading) * headingDamp;

      rig.root.position.set(_poseTmp.position.x, 0.04, _poseTmp.position.z);
      rig.root.rotation.y = vis.headingY;

      // Realistic chassis squat/dive & cornering roll
      const targetPitch =
        typeof r.pitchAngle === 'number'
          ? r.pitchAngle
          : THREE.MathUtils.clamp(-((r.accelerationKmhPerSec ?? 0) * 0.00042), -0.028, 0.032);
      vis.pitchAngle += (targetPitch - vis.pitchAngle) * bodyDamp;

      const speedNorm = THREE.MathUtils.clamp(vis.speedKmh / 240, 0, 1.3);
      const curveRoll = _poseTmp.curvature * speedNorm * speedNorm * 1.4;
      const laneRoll = -lateralVel * 0.0085 * Math.min(1, vis.speedKmh / 60);
      const targetRoll = THREE.MathUtils.clamp(curveRoll + laneRoll, -0.068, 0.068);
      vis.rollAngle += (targetRoll - vis.rollAngle) * bodyDamp;

      const speedRatio = THREE.MathUtils.clamp(vis.speedKmh / 280, 0, 1);
      const roadHeave =
        speedRatio > 0.02
          ? Math.sin(elapsedSec * (11 + speedRatio * 14) + vis.suspensionPhase) * 0.005 * speedRatio
          : 0;

      rig.bodyGroup.rotation.x = vis.pitchAngle;
      rig.bodyGroup.rotation.z = vis.rollAngle;
      rig.bodyGroup.position.y = roadHeave;

      // Synchronized wheel spin
      const deltaDist = r.finished
        ? vis.worldSpeedMps * dt
        : Math.max(0, vis.distanceM - prevDist);
      vis.wheelRotation += deltaDist / VISUAL_WHEEL_RADIUS_M;

      for (const pivot of rig.frontWheelPivots) {
        pivot.rotation.y = vis.steerAngle;
      }
      for (const wheel of rig.wheelSpinMeshes) {
        wheel.rotation.x = vis.wheelRotation;
      }

      // Dynamic brake light glow
      const accel = r.accelerationKmhPerSec ?? 0;
      const targetBrakeGlow =
        accel < -10 || vis.speedKmh < 3.5 ? 2.6 : accel < -2 ? 1.65 : 1.05;
      vis.brakeGlow += (targetBrakeGlow - vis.brakeGlow) * bodyDamp;
      rig.brakeLightMaterial.emissiveIntensity = vis.brakeGlow;

      // Live First-Person Cockpit Steering Wheel & Digital Dash Telemetry
      if (r.isPlayer && this.cameraMode === 'first-person') {
        rig.updateTelemetry(
          vis.speedKmh,
          r.engineRpm ?? 1100 + vis.speedKmh * 24,
          r.gear ?? Math.max(1, Math.min(6, Math.ceil(vis.speedKmh / 55))),
          vis.steerAngle,
          r.currentWpm
        );
      }
    }
  }

  private updateWeatherRain(dt: number) {
    if (!this.rainGroup.visible) return;
    // Center rain volume smoothly around camera
    this.rainGroup.position.set(
      this.camera.position.x,
      0,
      this.camera.position.z
    );
    const fallSpeed = 28 * dt;
    const pos = this.rainPositions;
    for (let i = 0; i < this.rainCount; i++) {
      const idx = i * 6;
      pos[idx + 1] -= fallSpeed;
      pos[idx + 4] -= fallSpeed;
      if (pos[idx + 1] < 0) {
        const yReset = 20 + Math.random() * 6;
        pos[idx + 1] = yReset;
        pos[idx + 4] = yReset - 1.15;
      }
    }
    const attr = this.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    attr.needsUpdate = true;
  }

  private afterDraw(cb: () => void) {
    const gl = this.renderer.getContext() as WebGL2RenderingContext;
    if (gl && typeof gl.fenceSync === 'function') {
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (this.disposed) return;
        const status = sync ? gl.getSyncParameter(sync, gl.SYNC_STATUS) : gl.SIGNALED;
        if (status === gl.UNSIGNALED) {
          this.frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          this.frameId = window.setTimeout(cb, 80);
        }
      };
      this.frameId = window.setTimeout(poll, 5);
    } else {
      this.frameId = window.setTimeout(cb, 90);
    }
  }

  private tick = () => {
    if (this.disposed) return;
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTimeMs) / 1000));
    this.lastTimeMs = now;
    const elapsedSec = now * 0.001;

    this.updateRaceVisuals(dt, elapsedSec);
    if (this.heroCarRig && this.heroCarRig.root.visible) {
      this.heroCarRig.updateEffect(elapsedSec);
    }
    this.raceCarRigs.forEach((rig) => {
      if (rig.root.visible) rig.updateEffect(elapsedSec);
    });
    this.updateCamera(dt, elapsedSec);
    this.updateWeatherRain(dt);
    this.renderer.render(this.scene, this.camera);

    if (this.viewMode === 'race' && this.onLabelsUpdate) {
      this.labelThrottleAccum += dt;
      if (this.labelThrottleAccum >= 0.08) {
        this.labelThrottleAccum = 0;
        this.projectRacerLabels();
      }
    }

    if (this.isSoftwareGl) {
      this.afterDraw(this.tick);
    } else {
      this.frameId = requestAnimationFrame(this.tick);
    }
  };

  private updateCamera(dt: number, elapsedSec: number) {
    const damp = 1 - Math.exp(-9.0 * dt);

    if (this.viewMode === 'menu' && this.heroCarRig) {
      // Hero low-angle 3/4 motorsport showcase highlighting sculpted car & circuit vista
      this.menuOrbitAngle += dt * 0.1;
      const carPos = this.heroCarRig.root.position;
      const radius = 5.95;
      const orbitA = 0.56 + Math.sin(this.menuOrbitAngle) * 0.28;
      _camTargetPos.set(
        carPos.x + Math.sin(orbitA) * radius,
        1.78 + Math.sin(elapsedSec * 0.4) * 0.09,
        carPos.z + Math.cos(orbitA) * radius
      );
      // Offset look slightly left so car sits crisply in the open right 65% of the desktop screen
      _camTargetLook.set(carPos.x - 0.72, 0.72, carPos.z + 0.45);
      if (!this.menuCameraInitialized) {
        this.camera.position.copy(_camTargetPos);
        _camCurrentLook.copy(_camTargetLook);
        this.menuCameraInitialized = true;
      } else {
        this.camera.position.lerp(_camTargetPos, damp);
        _camCurrentLook.lerp(_camTargetLook, damp);
      }
      this.camera.lookAt(_camCurrentLook);

      // Update headlight spot on hero car for night tracks
      if (this.playerHeadlight.intensity > 0) {
        this.playerHeadlight.position.set(carPos.x, 0.85, carPos.z + 2.2);
        this.playerHeadlight.target.position.set(carPos.x, 0.1, carPos.z + 22);
      }
      return;
    }

    if (this.viewMode === 'garage' && this.heroCarRig) {
      if (!this.isDraggingGarage && this.garageAutoSpin) {
        this.garageYaw += dt * 0.24;
      }
      const carPos = this.heroCarRig.root.position;
      const horiz = Math.cos(this.garagePitch) * this.garageDistance;
      _camTargetPos.set(
        carPos.x + Math.sin(this.garageYaw) * horiz,
        0.52 + Math.sin(this.garagePitch) * this.garageDistance,
        carPos.z + Math.cos(this.garageYaw) * horiz
      );
      _camTargetLook.set(carPos.x, 0.65, carPos.z);
      this.camera.position.lerp(_camTargetPos, Math.min(1, dt * 12));
      _camCurrentLook.lerp(_camTargetLook, Math.min(1, dt * 12));
      this.camera.lookAt(_camCurrentLook);
      return;
    }

    // === LIVE RACE CAMERA ===
    const player = this.latestRacers.find((r) => r.isPlayer);
    const playerRig = player ? this.raceCarRigs.get(player.id) : null;
    const playerVis = player ? this.visualStates.get(player.id) : null;
    if (!player || !playerRig || !playerVis) return;

    const trackDist = playerVis.distanceM + (this.track.totalLength - 8);
    this.track.getPoseAtDistance(trackDist, playerVis.laneOffset, _poseTmp);

    const spec = TRACK_MAP[this.activeTrackId] || TRACK_MAP['apex-international'];
    // Follow player smoothly with shadow frustum
    this.sunLight.position.set(
      _poseTmp.position.x + spec.sunDirection[0] * 0.52,
      Math.max(55, spec.sunDirection[1] * 0.65),
      _poseTmp.position.z + spec.sunDirection[2] * 0.52
    );
    this.sunLight.target.position.copy(_poseTmp.position);

    // Aim player headlights down the track during night / rain races
    if (this.playerHeadlight.intensity > 0) {
      this.playerHeadlight.position
        .copy(_poseTmp.position)
        .addScaledVector(_poseTmp.tangent, 2.2);
      this.playerHeadlight.position.y = 0.78;
      this.playerHeadlight.target.position
        .copy(_poseTmp.position)
        .addScaledVector(_poseTmp.tangent, 28);
      this.playerHeadlight.target.position.y = 0.15;
    }

    // Reposition nearest 4 streetlamp pool lights around the player on Night City
    if (spec.isNight && this.track.lampLightAnchors.length > 0) {
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < this.track.lampLightAnchors.length; i++) {
        const dSq = this.track.lampLightAnchors[i].distanceToSquared(_poseTmp.position);
        if (dSq < bestDist) {
          bestDist = dSq;
          bestIdx = i;
        }
      }
      const totalAnchors = this.track.lampLightAnchors.length;
      for (let k = 0; k < this.streetLampPoolLights.length; k++) {
        const anchor = this.track.lampLightAnchors[(bestIdx + k) % totalAnchors];
        this.streetLampPoolLights[k].position.copy(anchor);
      }
    }

    const speedRatio = THREE.MathUtils.clamp(playerVis.speedKmh / 310, 0, 1);
    const accelPull = THREE.MathUtils.clamp((player.accelerationKmhPerSec ?? 0) / 140, -0.35, 0.55);

    if (this.cameraMode === 'first-person') {
      // Realistic First-Person Racing Cockpit Eye Position (frames wheel, live dash, roll-cage & mirror!)
      const forwardX = Math.sin(playerVis.headingY);
      const forwardZ = Math.cos(playerVis.headingY);
      const eyeHeight = 1.045 + playerRig.bodyGroup.position.y;
      _camTargetPos.set(
        playerRig.root.position.x + forwardX * 0.02,
        eyeHeight,
        playerRig.root.position.z + forwardZ * 0.02
      );

      _camTargetLook.set(
        _camTargetPos.x + forwardX * 32,
        0.92 - playerVis.pitchAngle * 3.5,
        _camTargetPos.z + forwardZ * 32
      );

      if (!this.raceCameraInitialized) {
        this.camera.position.copy(_camTargetPos);
        _camCurrentLook.copy(_camTargetLook);
        this.raceCameraInitialized = true;
      } else {
        // Phase-locked to cockpit frame so interior never clips through near plane
        this.camera.position.copy(_camTargetPos);
        const cockpitLookDamp = 1 - Math.exp(-18.0 * dt);
        _camCurrentLook.lerp(_camTargetLook, cockpitLookDamp);
      }
      this.camera.lookAt(_camCurrentLook);

      const targetFov = 66 + speedRatio * 10 + Math.max(0, accelPull) * 2.0;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.0 * dt));
        this.camera.updateProjectionMatrix();
      }
    } else {
      // Dynamic Third-Person Motorsport Chase Camera
      const targetChaseDist = 6.95 + speedRatio * 1.4 + accelPull * 0.52;
      const targetChaseHeight = 2.88 + speedRatio * 0.24;
      const targetLateralSwing = THREE.MathUtils.clamp(
        _poseTmp.curvature * speedRatio * 2.1,
        -0.76,
        0.76
      );

      if (!this.raceCameraInitialized) {
        this.camChaseDist = targetChaseDist;
        this.camChaseHeight = targetChaseHeight;
        this.camLateralSwing = targetLateralSwing;
        this.camSmoothTangent.copy(_poseTmp.tangent);
        this.camSmoothRight.copy(_poseTmp.right);
        this.raceCameraInitialized = true;
      } else {
        const rigDamp = 1 - Math.exp(-7.8 * dt);
        const dirDamp = 1 - Math.exp(-10.0 * dt);
        this.camChaseDist += (targetChaseDist - this.camChaseDist) * rigDamp;
        this.camChaseHeight += (targetChaseHeight - this.camChaseHeight) * rigDamp;
        this.camLateralSwing += (targetLateralSwing - this.camLateralSwing) * rigDamp;
        this.camSmoothTangent.lerp(_poseTmp.tangent, dirDamp).normalize();
        this.camSmoothRight.lerp(_poseTmp.right, dirDamp).normalize();
      }

      // Subtle high-speed asphalt vibration at 200+ km/h (calm, never jarring)
      const microShake =
        speedRatio > 0.55
          ? Math.sin(elapsedSec * 36) * 0.012 * (speedRatio - 0.55)
          : 0;

      _camTargetPos
        .copy(_poseTmp.position)
        .addScaledVector(this.camSmoothTangent, -this.camChaseDist)
        .addScaledVector(this.camSmoothRight, this.camLateralSwing);
      _camTargetPos.y = this.camChaseHeight + microShake;

      _camTargetLook
        .copy(_poseTmp.position)
        .addScaledVector(this.camSmoothTangent, 17.5);
      _camTargetLook.y = 1.08;

      this.camera.position.copy(_camTargetPos);
      _camCurrentLook.copy(_camTargetLook);
      this.camera.lookAt(_camCurrentLook);

      const targetFov = 53 + speedRatio * 12 + Math.max(0, accelPull) * 2.2;
      if (Math.abs(this.camera.fov - targetFov) > 0.05) {
        this.camera.fov = THREE.MathUtils.lerp(this.camera.fov, targetFov, 1 - Math.exp(-6.0 * dt));
        this.camera.updateProjectionMatrix();
      }
    }
  }

  private projectRacerLabels() {
    if (!this.onLabelsUpdate) return;
    const width = this.container.clientWidth;
    const height = this.container.clientHeight;
    const labels: ProjectedCarLabel[] = [];

    for (const r of this.latestRacers) {
      const rig = this.raceCarRigs.get(r.id);
      if (!rig) continue;
      if (r.isPlayer && this.cameraMode === 'first-person') continue;

      _projVec.copy(rig.root.position);
      _projVec.y += r.isPlayer ? 2.45 : 1.95;
      _projVec.project(this.camera);

      const inView =
        _projVec.z >= -1 &&
        _projVec.z <= 1 &&
        _projVec.x >= -0.95 &&
        _projVec.x <= 0.95 &&
        _projVec.y >= -0.88 &&
        _projVec.y <= 0.92;

      labels.push({
        id: r.id,
        name: r.name,
        position: r.position,
        wpm: Math.round(r.currentWpm),
        isPlayer: r.isPlayer,
        x: (_projVec.x * 0.5 + 0.5) * width,
        y: (-_projVec.y * 0.5 + 0.5) * height,
        visible: inView,
      });
    }

    this.onLabelsUpdate(labels);
  }

  public handleResize() {
    if (this.disposed) return;
    const w = Math.max(this.container.clientWidth, 320);
    const h = Math.max(this.container.clientHeight, 240);
    if (w === this.lastWidth && h === this.lastHeight) return;
    this.lastWidth = w;
    this.lastHeight = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  public dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.frameId);
    clearTimeout(this.frameId);
    this.resizeObserver.disconnect();

    const dom = this.renderer.domElement;
    dom.removeEventListener('pointerdown', this.onPointerDownBound);
    window.removeEventListener('pointermove', this.onPointerMoveBound);
    window.removeEventListener('pointerup', this.onPointerUpBound);
    dom.removeEventListener('wheel', this.onWheelBound);

    if (this.heroCarRig) {
      this.heroCarRig.dispose();
    }
    this.raceCarRigs.forEach((rig) => rig.dispose());
    this.raceCarRigs.clear();
    this.track.dispose();
    this.rainLines.geometry.dispose();
    (this.rainLines.material as THREE.Material).dispose();
    this.renderer.dispose();
    if (dom.parentNode === this.container) {
      this.container.removeChild(dom);
    }
  }
}
