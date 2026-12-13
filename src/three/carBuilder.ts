import * as THREE from 'three';
import type { CarDecalId, CarModelId, WheelStyleId } from '../types/game';
import type { CarCosmeticLoadout, VisualEffectId } from '../data/cosmetics';
import { WHEEL_STYLE_MAP } from '../data/cars';
import { getDecalTextureSet } from './decalTextures';

export interface CarMeshRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  frontWheelPivots: THREE.Group[];
  wheelSpinMeshes: THREE.Object3D[];
  cockpitInterior: THREE.Group;
  playerBeacon: THREE.Mesh;
  paintMaterial: THREE.MeshPhysicalMaterial;
  brakeLightMaterial: THREE.MeshStandardMaterial;
  setPaintColor: (hex: string) => void;
  setDecal: (decalId: CarDecalId) => void;
  setWheelStyle: (wheelStyle: WheelStyleId) => void;
  applyCosmetics: (loadout: Partial<CarCosmeticLoadout>) => void;
  updateEffect: (elapsedSec: number) => void;
  setCockpitVisible: (firstPerson: boolean) => void;
  setNightHeadlights: (active: boolean) => void;
  updateTelemetry: (
    speedKmh: number,
    rpm: number,
    gear: number,
    steerAngle: number,
    wpm?: number
  ) => void;
  dispose: () => void;
}

// ============================================================================
// Procedural PBR Textures for Carbon Weave, Brake Rotors, Paint & Cockpit Dash
// ============================================================================

let sharedCarbonTex: THREE.CanvasTexture | null = null;
let sharedRotorTex: THREE.CanvasTexture | null = null;

function getSharedCarbonWeaveTexture(): THREE.CanvasTexture | null {
  if (sharedCarbonTex) return sharedCarbonTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#15181d';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? '#262b34' : '#0f1216';
      ctx.fillRect(x, y, 4, 8);
      ctx.fillStyle = diag ? '#1a1e25' : '#303641';
      ctx.fillRect(x + 4, y, 4, 8);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 18);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedCarbonTex = tex;
  return tex;
}

function getSharedBrakeRotorTexture(): THREE.CanvasTexture | null {
  if (sharedRotorTex) return sharedRotorTex;
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const cx = 128;
  const cy = 128;
  const grad = ctx.createRadialGradient(cx, cy, 34, cx, cy, 124);
  grad.addColorStop(0, '#30353e');
  grad.addColorStop(0.32, '#4a515d');
  grad.addColorStop(0.36, '#9da6b3');
  grad.addColorStop(0.75, '#b8c0cc');
  grad.addColorStop(0.95, '#7e8692');
  grad.addColorStop(1, '#414752');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle concentric machined wear grooves
  for (let r = 46; r <= 118; r += 4) {
    ctx.strokeStyle = r % 8 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(20,24,30,0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Cross-drilled ventilation holes & slots
  ctx.fillStyle = '#181c22';
  for (let i = 0; i < 16; i++) {
    const baseAngle = (i / 16) * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const r = 60 + k * 20;
      const a = baseAngle + k * 0.09;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 3.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  sharedRotorTex = tex;
  return tex;
}

function createTintedCarbonTexture(tintHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#171a20';
  ctx.fillRect(0, 0, 64, 64);
  for (let y = 0; y < 64; y += 8) {
    for (let x = 0; x < 64; x += 8) {
      const diag = ((x + y) / 8) % 2 === 0;
      ctx.fillStyle = diag ? '#2b303a' : '#101318';
      ctx.fillRect(x, y, 4, 8);
      ctx.fillStyle = diag ? '#1f232b' : '#353c47';
      ctx.fillRect(x + 4, y, 4, 8);
    }
  }
  ctx.globalAlpha = 0.24;
  ctx.fillStyle = tintHex;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 6);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createGradientPaintTexture(primaryHex: string, secondaryHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, primaryHex);
  grad.addColorStop(0.5, primaryHex);
  grad.addColorStop(1, secondaryHex);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createNumberPlateTexture(plateText: string, accentHex: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#0f1217';
  ctx.fillRect(0, 0, 256, 64);
  ctx.fillStyle = accentHex || '#FF6B2C';
  ctx.fillRect(0, 0, 24, 64);
  ctx.strokeStyle = '#3f4754';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 252, 60);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 34px monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText((plateText || 'RUSH-27').toUpperCase().slice(0, 10), 140, 34);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// ============================================================================
// Parametric Lofted Sculpted Automotive Body Builder
// Generates smooth organic supercar/prototype bodywork with curved shoulders,
// flared wheel haunches, pinched aero waist, and clean UVs + vertex normals.
// ============================================================================

interface HullStation {
  z: number; // +Z nose -> -Z tail
  yBottom: number;
  yLower: number;
  yBelt: number;
  yCrown: number;
  wBottom: number;
  wLower: number;
  wBelt: number;
  wCrown: number;
  fenderLift?: number; // extra height on outer shoulder for sculpted wheel arches
}

function createLoftedBodyGeometry(stations: HullStation[]): THREE.BufferGeometry {
  // 11-point symmetric cross-section ring from bottom-left -> left flank -> left shoulder -> center crown -> right shoulder -> right flank -> bottom-right -> close
  const ringPoints = (s: HullStation): Array<[number, number]> => {
    const lift = s.fenderLift ?? 0;
    const midShoulderW = s.wCrown + (s.wBelt - s.wCrown) * 0.56;
    const midShoulderY = s.yBelt + (s.yCrown - s.yBelt) * 0.64 + lift;
    const fenderY = s.yBelt + lift * 0.85;
    return [
      [-s.wBottom, s.yBottom],
      [-s.wLower, s.yLower],
      [-s.wBelt, fenderY],
      [-midShoulderW, midShoulderY],
      [0, s.yCrown],
      [midShoulderW, midShoulderY],
      [s.wBelt, fenderY],
      [s.wLower, s.yLower],
      [s.wBottom, s.yBottom],
    ];
  };

  const nRing = 9;
  const nStations = stations.length;
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  const zMin = stations[stations.length - 1].z;
  const zMax = stations[0].z;
  const zSpan = Math.max(0.01, zMax - zMin);

  for (let i = 0; i < nStations; i++) {
    const st = stations[i];
    const pts = ringPoints(st);
    const vCoord = (st.z - zMin) / zSpan;
    for (let j = 0; j < nRing; j++) {
      const [x, y] = pts[j];
      positions.push(x, y, st.z);
      uvs.push(j / (nRing - 1), vCoord);
    }
  }

  for (let i = 0; i < nStations - 1; i++) {
    const rowA = i * nRing;
    const rowB = (i + 1) * nRing;
    for (let j = 0; j < nRing - 1; j++) {
      const a = rowA + j;
      const b = rowA + j + 1;
      const c = rowB + j + 1;
      const d = rowB + j;
      // Outward-facing counter-clockwise winding (normals point out & up)
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
    // Close underside (normals point downward -Y)
    const aL = rowA;
    const aR = rowA + nRing - 1;
    const bL = rowB;
    const bR = rowB + nRing - 1;
    indices.push(aR, aL, bR);
    indices.push(aL, bL, bR);
  }

  // Front cap (station 0, outward normal +Z)
  const frontCenterIdx = positions.length / 3;
  const s0 = stations[0];
  positions.push(0, (s0.yBottom + s0.yCrown) * 0.5, s0.z + 0.02);
  uvs.push(0.5, 1);
  for (let j = 0; j < nRing - 1; j++) {
    indices.push(frontCenterIdx, j + 1, j);
  }
  indices.push(frontCenterIdx, 0, nRing - 1);

  // Rear cap (last station, outward normal -Z)
  const rearCenterIdx = positions.length / 3;
  const sLast = stations[nStations - 1];
  const lastRow = (nStations - 1) * nRing;
  positions.push(0, (sLast.yBottom + sLast.yCrown) * 0.5, sLast.z - 0.02);
  uvs.push(0.5, 0);
  for (let j = 0; j < nRing - 1; j++) {
    indices.push(rearCenterIdx, lastRow + j, lastRow + j + 1);
  }
  indices.push(rearCenterIdx, lastRow + nRing - 1, lastRow);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Create a curved tire geometry with rounded automotive sidewall shoulders via LatheGeometry.
 */
function createContouredTireGeometry(radius: number, width: number): THREE.BufferGeometry {
  const hw = width * 0.5;
  const innerR = radius * 0.65;
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(innerR, -hw * 0.94),
    new THREE.Vector2(radius * 0.86, -hw),
    new THREE.Vector2(radius * 0.96, -hw * 0.92),
    new THREE.Vector2(radius, -hw * 0.72),
    new THREE.Vector2(radius, hw * 0.72),
    new THREE.Vector2(radius * 0.96, hw * 0.92),
    new THREE.Vector2(radius * 0.86, hw),
    new THREE.Vector2(innerR, hw * 0.94),
  ];
  const geo = new THREE.LatheGeometry(pts, 28);
  geo.rotateZ(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Build a realistic racing wheel with contoured rubber tire, concave multi-spoke forged alloy rim,
 * visible cross-drilled metallic brake rotor (rotates with wheel), and stationary painted 6-piston caliper.
 */
function createRealisticRacingWheel(
  radius: number,
  width: number,
  isLeftSide: boolean,
  mats: {
    tireMat: THREE.MeshStandardMaterial;
    rimMat: THREE.MeshStandardMaterial;
    spokeMat: THREE.MeshStandardMaterial;
    caliperMat: THREE.MeshStandardMaterial;
    rotorMat: THREE.MeshStandardMaterial;
    lugMat: THREE.MeshStandardMaterial;
  }
): { pivot: THREE.Group; spinGroup: THREE.Group } {
  const pivot = new THREE.Group();
  const spinGroup = new THREE.Group();
  const sideSign = isLeftSide ? 1 : -1;

  // Contoured realistic rubber tire
  const tireGeo = createContouredTireGeometry(radius, width);
  const tire = new THREE.Mesh(tireGeo, mats.tireMat);
  tire.castShadow = true;
  tire.receiveShadow = true;
  spinGroup.add(tire);

  // Inner dark barrel
  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.67, radius * 0.67, width * 0.92, 24, 1, true),
    mats.spokeMat
  );
  barrel.rotation.z = Math.PI / 2;
  spinGroup.add(barrel);

  // Outer forged alloy lip ring
  const lipRing = new THREE.Mesh(
    new THREE.TorusGeometry(radius * 0.66, radius * 0.055, 10, 28),
    mats.rimMat
  );
  lipRing.rotation.y = Math.PI / 2;
  lipRing.position.x = sideSign * (width * 0.44);
  spinGroup.add(lipRing);

  // Concave 5-twin-spoke (10-spoke) forged racing alloy design
  const spokeLen = radius * 0.62;
  const spokeGeo = new THREE.BoxGeometry(width * 0.09, spokeLen, radius * 0.068);
  for (let i = 0; i < 5; i++) {
    const baseAngle = (i / 5) * Math.PI * 2;
    for (const pairOffset of [-0.14, 0.14]) {
      const a = baseAngle + pairOffset;
      const spoke = new THREE.Mesh(spokeGeo, mats.rimMat);
      const rMid = radius * 0.34;
      spoke.position.set(
        sideSign * (width * 0.36),
        Math.cos(a) * rMid,
        Math.sin(a) * rMid
      );
      spoke.rotation.x = a;
      spoke.rotation.z = sideSign * -0.14; // subtle sporty concavity
      spinGroup.add(spoke);
    }
  }

  // Center-lock motorsport hub & cap
  const hub = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.18, radius * 0.21, width * 0.24, 16),
    mats.spokeMat
  );
  hub.rotation.z = Math.PI / 2;
  hub.position.x = sideSign * (width * 0.28);
  spinGroup.add(hub);

  const centerLock = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.085, radius * 0.095, width * 0.12, 6),
    mats.lugMat
  );
  centerLock.rotation.z = Math.PI / 2;
  centerLock.position.x = sideSign * (width * 0.4);
  spinGroup.add(centerLock);

  // Cross-drilled ventilated brake rotor disc (visible behind spokes, spins with wheel)
  const rotor = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.54, radius * 0.54, 0.036, 24),
    mats.rotorMat
  );
  rotor.rotation.z = Math.PI / 2;
  rotor.position.x = sideSign * (width * 0.14);
  spinGroup.add(rotor);

  pivot.add(spinGroup);

  // Large 6-piston painted brake caliper (attached to pivot so it stays stationary while rotor spins!)
  const caliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.095, radius * 0.44, radius * 0.21),
    mats.caliperMat
  );
  caliper.position.set(sideSign * (width * 0.16), radius * 0.14, -radius * 0.38);
  caliper.rotation.x = 0.32;
  pivot.add(caliper);

  return { pivot, spinGroup };
}

// ============================================================================
// Realistic First-Person Racing Cockpit Interior (matching reference image 3)
// Carbon-fiber dashboard cowl, tubular roll-cage A-pillars, rear-view mirror,
// rotating racing steering wheel, and live dynamic CanvasTexture telemetry cluster.
// ============================================================================

interface CockpitTelemetryHandle {
  group: THREE.Group;
  steeringWheelPivot: THREE.Group;
  updateTelemetry: (
    speedKmh: number,
    rpm: number,
    gear: number,
    steerAngle: number,
    wpm?: number
  ) => void;
  dispose: () => void;
}

function buildRealisticCockpitInterior(
  carbonMat: THREE.MeshStandardMaterial,
  darkTrimMat: THREE.MeshStandardMaterial,
  metalMat: THREE.MeshStandardMaterial,
  accentHex: string
): CockpitTelemetryHandle {
  const group = new THREE.Group();
  group.visible = false;

  // Dynamic canvas texture for the digital steering/dash telemetry cluster
  let dashCanvas: HTMLCanvasElement | null = null;
  let dashCtx: CanvasRenderingContext2D | null = null;
  let dashTex: THREE.CanvasTexture | null = null;
  if (typeof document !== 'undefined') {
    dashCanvas = document.createElement('canvas');
    dashCanvas.width = 512;
    dashCanvas.height = 256;
    dashCtx = dashCanvas.getContext('2d');
    dashTex = new THREE.CanvasTexture(dashCanvas);
    dashTex.colorSpace = THREE.SRGBColorSpace;
  }

  const dashScreenMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: dashTex ?? undefined,
    emissive: 0xffffff,
    emissiveMap: dashTex ?? undefined,
    emissiveIntensity: 0.92,
    roughness: 0.18,
    metalness: 0.08,
  });

  // Main curved carbon-fiber dashboard upper cowl
  const dashBase = new THREE.Mesh(new THREE.BoxGeometry(1.44, 0.26, 0.62), carbonMat);
  dashBase.position.set(0, 0.72, 0.84);
  group.add(dashBase);

  const dashGlareShield = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 0.44), darkTrimMat);
  dashGlareShield.position.set(0, 0.86, 0.9);
  dashGlareShield.rotation.x = 0.08;
  group.add(dashGlareShield);

  // Sculpted low-profile digital telemetry binnacle nested right behind steering wheel
  const binnacleHood = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.155, 0.2), carbonMat);
  binnacleHood.position.set(0, 0.875, 0.72);
  group.add(binnacleHood);

  const dashScreen = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.135), dashScreenMat);
  dashScreen.position.set(0, 0.872, 0.618);
  dashScreen.rotation.y = Math.PI;
  dashScreen.rotation.x = 0.09;
  group.add(dashScreen);

  // Carbon side door sills & red/accent motorsport trim strips
  const accentTrimMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(accentHex),
    roughness: 0.45,
    metalness: 0.25,
  });
  for (const side of [-1, 1]) {
    const doorSill = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 1.3), carbonMat);
    doorSill.position.set(side * 0.74, 0.68, 0.36);
    group.add(doorSill);

    const doorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.85), accentTrimMat);
    doorAccent.position.set(side * 0.65, 0.68, 0.32);
    group.add(doorAccent);
  }

  // Structural tubular roll-cage A-pillars + top windshield header bar (signature GT3 race cockpit framing)
  const cageMat = new THREE.MeshStandardMaterial({
    color: 0x161920,
    roughness: 0.36,
    metalness: 0.68,
  });
  for (const side of [-1, 1]) {
    const aPillarCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.66, 0.82, 0.86),
      new THREE.Vector3(side * 0.61, 1.12, 0.56),
      new THREE.Vector3(side * 0.55, 1.32, 0.16),
    ]);
    const aPillar = new THREE.Mesh(new THREE.TubeGeometry(aPillarCurve, 14, 0.032, 10, false), cageMat);
    group.add(aPillar);

    // Secondary interior vertical roll-cage strut on left/right
    const strutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.52, 0.82, 0.72),
      new THREE.Vector3(side * 0.5, 1.15, 0.52),
      new THREE.Vector3(side * 0.48, 1.31, 0.2),
    ]);
    const strut = new THREE.Mesh(new THREE.TubeGeometry(strutCurve, 12, 0.024, 8, false), cageMat);
    group.add(strut);
  }

  // Top roll-cage header crossbar & roof canopy brow
  const topBar = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 1.16, 12), cageMat);
  topBar.rotation.z = Math.PI / 2;
  topBar.position.set(0, 1.32, 0.44);
  group.add(topBar);

  const roofBrow = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.08, 0.46), darkTrimMat);
  roofBrow.position.set(0, 1.36, 0.28);
  group.add(roofBrow);

  // Overhead Rear-View Mirror (upper-right of driver view, matching GT endurance reference)
  const mirrorStalk = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.11, 8), darkTrimMat);
  mirrorStalk.position.set(-0.29, 1.29, 0.52);
  group.add(mirrorStalk);

  const mirrorHousing = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.076, 0.034), darkTrimMat);
  mirrorHousing.position.set(-0.29, 1.23, 0.51);
  mirrorHousing.rotation.y = 0.16;
  group.add(mirrorHousing);

  const mirrorGlass = new THREE.Mesh(
    new THREE.PlaneGeometry(0.24, 0.06),
    new THREE.MeshPhysicalMaterial({
      color: 0x8ea4bd,
      metalness: 0.94,
      roughness: 0.04,
      clearcoat: 1.0,
    })
  );
  mirrorGlass.position.set(-0.29, 1.23, 0.492);
  mirrorGlass.rotation.y = Math.PI + 0.16;
  group.add(mirrorGlass);

  // Subtle hood edge visible through the windshield for grounded perspective
  const hoodEdge = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.04, 0.56), accentTrimMat);
  hoodEdge.position.set(0, 0.76, 1.38);
  hoodEdge.rotation.x = 0.08;
  group.add(hoodEdge);

  // Steering Column + Contoured GT3 Racing Steering Wheel (rotates dynamically with steerAngle!)
  const steeringColumn = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, 0.24, 12), darkTrimMat);
  steeringColumn.rotation.x = Math.PI / 2 - 0.2;
  steeringColumn.position.set(0, 0.77, 0.58);
  group.add(steeringColumn);

  const steeringWheelPivot = new THREE.Group();
  steeringWheelPivot.position.set(0, 0.76, 0.47);
  steeringWheelPivot.rotation.x = -0.2;

  // Sculpted GT3 butterfly/flat-top steering wheel rim
  const wheelOuterMat = new THREE.MeshStandardMaterial({
    color: 0x1b1e25,
    roughness: 0.88, // Alcantara suede feel
    metalness: 0.06,
  });

  // Left & right contoured Alcantara grips
  for (const side of [-1, 1]) {
    const gripCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(side * 0.11, 0.125, 0),
      new THREE.Vector3(side * 0.185, 0.075, 0.01),
      new THREE.Vector3(side * 0.195, -0.02, 0.012),
      new THREE.Vector3(side * 0.165, -0.105, 0.005),
      new THREE.Vector3(side * 0.09, -0.135, 0),
    ]);
    const grip = new THREE.Mesh(new THREE.TubeGeometry(gripCurve, 14, 0.022, 10, false), wheelOuterMat);
    steeringWheelPivot.add(grip);
  }
  // Top & bottom carbon bridge bars
  const topWheelBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.028, 0.028), carbonMat);
  topWheelBar.position.set(0, 0.125, 0);
  steeringWheelPivot.add(topWheelBar);

  // Racing center stripe at 12 o'clock
  const centerStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.022, 0.032, 0.032),
    new THREE.MeshStandardMaterial({ color: 0xff6b2c, emissive: 0xff6b2c, emissiveIntensity: 0.35 })
  );
  centerStripe.position.set(0, 0.125, 0);
  steeringWheelPivot.add(centerStripe);

  const bottomWheelBar = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.028, 0.026), carbonMat);
  bottomWheelBar.position.set(0, -0.135, 0);
  steeringWheelPivot.add(bottomWheelBar);

  // Carbon center wheel plate & boss hub
  const wheelPlate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.15, 0.022), carbonMat);
  wheelPlate.position.set(0, -0.01, -0.004);
  steeringWheelPivot.add(wheelPlate);

  const wheelHub = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.064, 0.032, 16), carbonMat);
  wheelHub.rotation.x = Math.PI / 2;
  wheelHub.position.set(0, 0, -0.018);
  steeringWheelPivot.add(wheelHub);

  // Tactile glowing rotary dials & pit/start buttons on steering wheel face
  const btnSpecs: Array<{ x: number; y: number; color: number }> = [
    { x: -0.105, y: 0.032, color: 0x3b82f6 },
    { x: -0.105, y: -0.022, color: 0xeab308 },
    { x: 0.105, y: 0.032, color: 0xff6b2c },
    { x: 0.105, y: -0.022, color: 0x22c55e },
    { x: 0, y: -0.088, color: 0xef4444 },
  ];
  for (const b of btnSpecs) {
    const btn = new THREE.Mesh(
      new THREE.CylinderGeometry(0.013, 0.014, 0.016, 10),
      new THREE.MeshStandardMaterial({
        color: b.color,
        emissive: b.color,
        emissiveIntensity: 0.55,
        roughness: 0.35,
      })
    );
    btn.rotation.x = Math.PI / 2;
    btn.position.set(b.x, b.y, -0.018);
    steeringWheelPivot.add(btn);
  }

  // Machined metallic shift paddles behind the spokes
  for (const side of [-1, 1]) {
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.085, 0.008), metalMat);
    paddle.position.set(side * 0.125, 0.02, 0.032);
    steeringWheelPivot.add(paddle);
  }

  group.add(steeringWheelPivot);

  let lastDrawTime = -1;
  let lastKey = '';

  const drawTelemetry = (speedKmh: number, rpm: number, gear: number, wpm: number) => {
    if (!dashCtx || !dashTex) return;
    const spd = Math.round(Math.max(0, speedKmh));
    const rpmClamped = Math.round(Math.max(900, Math.min(9000, rpm)));
    const g = Math.max(1, Math.min(6, Math.round(gear)));
    const w = Math.round(Math.max(0, wpm));
    const key = `${spd}|${Math.round(rpmClamped / 120)}|${g}|${w}`;
    if (key === lastKey) return;
    lastKey = key;

    const ctx = dashCtx;
    ctx.fillStyle = '#090d14';
    ctx.fillRect(0, 0, 512, 256);

    // Subtle bezel border
    ctx.strokeStyle = '#253144';
    ctx.lineWidth = 4;
    ctx.strokeRect(4, 4, 504, 248);

    // Top shift-light RPM LED bar (16 segments: green -> amber -> red)
    const rpmRatio = Math.max(0, Math.min(1, (rpmClamped - 1200) / 7200));
    const litCount = Math.round(rpmRatio * 16);
    for (let i = 0; i < 16; i++) {
      const lit = i < litCount;
      const color = i < 9 ? '#22c55e' : i < 13 ? '#f59e0b' : '#ef4444';
      ctx.fillStyle = lit ? color : '#1c2432';
      ctx.fillRect(22 + i * 29.5, 16, 23, 18);
    }

    // Center Gear indicator box
    ctx.fillStyle = '#131b29';
    ctx.fillRect(198, 52, 116, 152);
    ctx.strokeStyle = '#ff6b2c';
    ctx.lineWidth = 3;
    ctx.strokeRect(198, 52, 116, 152);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 20px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('GEAR', 256, 78);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 96px monospace';
    ctx.fillText(String(g), 256, 178);

    // Left column: Speed & RPM
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('KM/H', 26, 82);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 54px monospace';
    ctx.fillText(String(spd), 26, 136);

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 17px monospace';
    ctx.fillText('RPM', 26, 178);
    ctx.fillStyle = '#38bdf8';
    ctx.font = 'bold 30px monospace';
    ctx.fillText(String(rpmClamped), 26, 212);

    // Right column: WPM & Mode
    ctx.textAlign = 'right';
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 18px monospace';
    ctx.fillText('PACE WPM', 486, 82);
    ctx.fillStyle = '#ff6b2c';
    ctx.font = 'bold 54px monospace';
    ctx.fillText(String(w), 486, 136);

    ctx.fillStyle = '#22c55e';
    ctx.font = 'bold 20px monospace';
    ctx.fillText('RACE TELEMETRY', 486, 210);

    // Bottom status strip
    ctx.fillStyle = '#182234';
    ctx.fillRect(20, 224, 472, 18);
    ctx.fillStyle = '#ff6b2c';
    ctx.fillRect(20, 224, Math.round(472 * rpmRatio), 18);

    dashTex.needsUpdate = true;
  };

  // Draw initial idle frame
  drawTelemetry(0, 1100, 1, 0);

  return {
    group,
    steeringWheelPivot,
    updateTelemetry(speedKmh: number, rpm: number, gear: number, steerAngle: number, wpm = 0) {
      // Smoothly rotate steering wheel with front steering angle
      const targetSteerZ = Math.max(-0.85, Math.min(0.85, steerAngle * 2.4));
      steeringWheelPivot.rotation.z += (targetSteerZ - steeringWheelPivot.rotation.z) * 0.25;

      const now = typeof performance !== 'undefined' ? performance.now() : 0;
      if (now - lastDrawTime >= 75) {
        lastDrawTime = now;
        drawTelemetry(speedKmh, rpm, gear, wpm);
      }
    },
    dispose() {
      dashTex?.dispose();
      dashScreenMat.dispose();
      accentTrimMat.dispose();
      cageMat.dispose();
      wheelOuterMat.dispose();
    },
  };
}

// ============================================================================
// Main Car Mesh Builder
// ============================================================================

export function createCarMesh(
  modelId: CarModelId,
  paintHex: string,
  options?: {
    isPlayer?: boolean;
    decalId?: CarDecalId;
    wheelStyle?: WheelStyleId;
    cosmeticLoadout?: Partial<CarCosmeticLoadout>;
  }
): CarMeshRig {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  const initialLoadout = options?.cosmeticLoadout || {};
  const activePaintHex = initialLoadout.paintHex || paintHex;
  const activeSecondaryHex = initialLoadout.secondaryHex || '#17191D';

  const ownedTextures: THREE.Texture[] = [];

  // Shared PBR Materials — realistic clearcoat metallic automotive paint, woven carbon, glass, alloy
  const paintMaterial = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(activePaintHex),
    metalness: 0.44,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.055,
    envMapIntensity: 1.45,
  });

  const secondaryMat = new THREE.MeshPhysicalMaterial({
    color: new THREE.Color(activeSecondaryHex),
    metalness: 0.36,
    roughness: 0.24,
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.15,
  });

  const carbonTex = getSharedCarbonWeaveTexture();
  const carbonMat = new THREE.MeshStandardMaterial({
    color: carbonTex ? 0xffffff : 0x1b1f27,
    map: carbonTex ?? undefined,
    metalness: 0.26,
    roughness: 0.36,
    envMapIntensity: 0.9,
  });

  const darkTrimMat = new THREE.MeshStandardMaterial({
    color: 0x15181e,
    metalness: 0.22,
    roughness: 0.56,
  });

  const metalMat = new THREE.MeshStandardMaterial({
    color: 0xbac3cf,
    metalness: 0.88,
    roughness: 0.2,
    envMapIntensity: 1.35,
  });

  const glassMat = new THREE.MeshPhysicalMaterial({
    color: 0x101824,
    metalness: 0.22,
    roughness: 0.04,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    transparent: true,
    opacity: 0.66,
    envMapIntensity: 1.85,
  });

  const clearLensMat = new THREE.MeshPhysicalMaterial({
    color: 0xdbeafe,
    metalness: 0.12,
    roughness: 0.05,
    clearcoat: 1.0,
    transparent: true,
    opacity: 0.38,
  });

  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0xf0f6ff,
    emissiveIntensity: 1.9,
    roughness: 0.1,
    metalness: 0.1,
  });

  const brakeLightMaterial = new THREE.MeshStandardMaterial({
    color: 0xc81c22,
    emissive: 0xd92626,
    emissiveIntensity: 1.35,
    roughness: 0.18,
  });

  const tireMat = new THREE.MeshStandardMaterial({
    color: 0x181a1f,
    metalness: 0.04,
    roughness: 0.86,
  });

  const initialWheel =
    WHEEL_STYLE_MAP[initialLoadout.wheelStyle || options?.wheelStyle || 'alloy-silver'] ||
    WHEEL_STYLE_MAP['alloy-silver'];

  const rimMat = new THREE.MeshStandardMaterial({
    color: initialWheel.rimHex,
    metalness: 0.86,
    roughness: 0.2,
    envMapIntensity: 1.35,
  });
  const spokeMat = new THREE.MeshStandardMaterial({
    color: initialWheel.spokeHex,
    metalness: 0.72,
    roughness: 0.32,
  });
  const caliperMat = new THREE.MeshStandardMaterial({
    color: initialWheel.caliperHex,
    metalness: 0.42,
    roughness: 0.28,
  });
  const rotorTex = getSharedBrakeRotorTexture();
  const rotorMat = new THREE.MeshStandardMaterial({
    color: rotorTex ? 0xffffff : 0x9aa4b2,
    map: rotorTex ?? undefined,
    metalness: 0.84,
    roughness: 0.3,
  });
  const lugMat = new THREE.MeshStandardMaterial({
    color: 0xd8dee6,
    metalness: 0.9,
    roughness: 0.18,
  });

  // Ground contact shadow beneath the car (grounded figure-ground separation)
  const contactShadowMat = new THREE.MeshBasicMaterial({
    color: 0x06080c,
    transparent: true,
    opacity: 0.48,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.42, 4.95), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.018;
  root.add(contactShadow);

  // Subtle Underglow (off unless equipped via cosmetics)
  const underglowMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const underglowMesh = new THREE.Mesh(new THREE.PlaneGeometry(2.5, 4.85), underglowMat);
  underglowMesh.rotation.x = -Math.PI / 2;
  underglowMesh.position.y = 0.026;
  underglowMesh.visible = false;
  root.add(underglowMesh);

  // Night Headlight Volumetric Cones (automatically shown on night tracks!)
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xeef5ff,
    transparent: true,
    opacity: 0.16,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const headlightBeamsGroup = new THREE.Group();
  for (const side of [-1, 1]) {
    const cone = new THREE.Mesh(new THREE.ConeGeometry(1.75, 11.5, 16, 1, true), beamMat);
    cone.rotation.x = -Math.PI / 2 + 0.04;
    cone.position.set(side * 0.68, 0.42, 7.9);
    headlightBeamsGroup.add(cone);
  }
  headlightBeamsGroup.visible = false;
  bodyGroup.add(headlightBeamsGroup);

  // Exhaust glow group (subtle realistic heat/afterburner tint)
  const exhaustGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff7b2c,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const exhaustEffectGroup = new THREE.Group();
  for (const xOff of [-0.36, 0.36]) {
    const flame = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.6, 10), exhaustGlowMat);
    flame.rotation.x = -Math.PI / 2;
    flame.position.set(xOff, 0.34, -2.54);
    exhaustEffectGroup.add(flame);
  }
  exhaustEffectGroup.visible = false;
  bodyGroup.add(exhaustEffectGroup);

  // Cosmetic decal overlays
  const decalHoodMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    roughness: 0.2,
    metalness: 0.18,
    clearcoat: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });
  const decalSideMat = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
    roughness: 0.2,
    metalness: 0.18,
    clearcoat: 0.9,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    depthWrite: false,
  });

  // Wheel & Spoiler tracking
  const frontWheelPivots: THREE.Group[] = [];
  const wheelSpinMeshes: THREE.Object3D[] = [];
  const spoilerVariants: Record<string, THREE.Object3D> = {};
  const bodyKitVariants: Record<string, THREE.Object3D> = {};

  let wheelConfigs: Array<{ x: number; y: number; z: number; r: number; w: number; front: boolean }> = [];
  let plateY = 0.44;
  let plateZ = -2.26;
  let rearWingZ = -2.02;
  let rearWingBaseY = 0.86;
  let rearWingWidth = 1.94;

  // Helper: Add sculpted interior bucket seats & dash nested cleanly inside the glass greenhouse
  const addVisibleCabinInterior = (zOffset = -0.1, seatScale = 1) => {
    const cabinTub = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.24, 1.18), darkTrimMat);
    cabinTub.position.set(0, 0.66, zOffset);
    bodyGroup.add(cabinTub);

    for (const side of [-0.28, 0.28]) {
      const seatBack = new THREE.Mesh(
        new THREE.BoxGeometry(0.32 * seatScale, 0.4 * seatScale, 0.09),
        darkTrimMat
      );
      seatBack.position.set(side, 0.87, zOffset - 0.3);
      seatBack.rotation.x = -0.22;
      bodyGroup.add(seatBack);

      const headrest = new THREE.Mesh(
        new THREE.BoxGeometry(0.2 * seatScale, 0.14 * seatScale, 0.07),
        carbonMat
      );
      headrest.position.set(side, 1.05, zOffset - 0.36);
      bodyGroup.add(headrest);
    }

    const dashMini = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.14, 0.28), carbonMat);
    dashMini.position.set(0, 0.81, zOffset + 0.44);
    bodyGroup.add(dashMini);

    const wheelMini = new THREE.Mesh(new THREE.TorusGeometry(0.125, 0.02, 8, 18), darkTrimMat);
    wheelMini.position.set(-0.27, 0.86, zOffset + 0.26);
    wheelMini.rotation.x = 0.25;
    bodyGroup.add(wheelMini);
  };

  // Helper: Add recessed multi-LED projector headlights (matches reference supercar Image 1)
  const addRecessedLedHeadlights = (zFront: number, yPos: number, xOffset: number, sweepAngle = 0.36) => {
    for (const side of [-1, 1]) {
      const hlGroup = new THREE.Group();
      hlGroup.position.set(side * xOffset, yPos, zFront);
      hlGroup.rotation.y = side * sweepAngle;
      hlGroup.rotation.x = 0.14;

      // Dark carbon recessed housing
      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.12, 0.18), darkTrimMat);
      hlGroup.add(housing);

      // 4 crisp LED projector optics inside the housing
      for (let k = 0; k < 4; k++) {
        const optic = new THREE.Mesh(new THREE.BoxGeometry(0.068, 0.042, 0.04), headlightMat);
        optic.position.set(-0.12 + k * 0.08, 0.008, 0.082);
        hlGroup.add(optic);
      }

      // Signature LED DRL eyebrow strip
      const drl = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.018, 0.03), headlightMat);
      drl.position.set(0, -0.036, 0.085);
      hlGroup.add(drl);

      // Flush clear polycarbonate lens cover
      const lens = new THREE.Mesh(new THREE.BoxGeometry(0.43, 0.128, 0.03), clearLensMat);
      lens.position.set(0, 0, 0.095);
      hlGroup.add(lens);

      bodyGroup.add(hlGroup);
    }
  };

  // Helper: Sculpted aerodynamic side mirrors
  const addSideMirrors = (xPos: number, yPos: number, zPos: number) => {
    for (const side of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.036, 0.07), carbonMat);
      stalk.position.set(side * (xPos - 0.06), yPos - 0.02, zPos);
      stalk.rotation.z = side * 0.25;
      bodyGroup.add(stalk);

      const pod = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 10), paintMaterial);
      pod.scale.set(1.25, 0.68, 1.15);
      pod.position.set(side * (xPos + 0.06), yPos + 0.02, zPos - 0.02);
      bodyGroup.add(pod);
    }
  };

  // Helper: Rear carbon venturi diffuser + machined quad/twin exhausts
  const addRearDiffuserAndExhausts = (zRear: number, width: number, quad = true) => {
    const diffuserBase = new THREE.Mesh(new THREE.BoxGeometry(width, 0.24, 0.42), carbonMat);
    diffuserBase.position.set(0, 0.24, zRear + 0.14);
    bodyGroup.add(diffuserBase);

    const strakeCount = 6;
    for (let i = 0; i < strakeCount; i++) {
      const x = -width * 0.42 + (i / (strakeCount - 1)) * width * 0.84;
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.22, 0.36), darkTrimMat);
      fin.position.set(x, 0.22, zRear + 0.06);
      bodyGroup.add(fin);
    }

    const exhaustXs = quad ? [-0.46, -0.34, 0.34, 0.46] : [-0.24, 0.24];
    for (const ex of exhaustXs) {
      const tip = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.18, 14), metalMat);
      tip.rotation.x = Math.PI / 2;
      tip.position.set(ex, 0.34, zRear - 0.04);
      bodyGroup.add(tip);

      const bore = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.04, 12), darkTrimMat);
      bore.rotation.x = Math.PI / 2;
      bore.position.set(ex, 0.34, zRear - 0.12);
      bodyGroup.add(bore);
    }
  };

  // ==========================================================================
  // MODEL 1: APEX GT-R EVO — Sculpted Mid-Engine Supercar / GT3 (Reference Image 1)
  // ==========================================================================
  if (modelId === 'apex-gtr') {
    const hullGeo = createLoftedBodyGeometry([
      { z: 2.34, yBottom: 0.20, yLower: 0.28, yBelt: 0.38, yCrown: 0.40, wBottom: 0.72, wLower: 0.82, wBelt: 0.76, wCrown: 0.48 },
      { z: 2.04, yBottom: 0.18, yLower: 0.34, yBelt: 0.56, yCrown: 0.56, wBottom: 0.90, wLower: 0.98, wBelt: 0.94, wCrown: 0.62, fenderLift: 0.05 },
      { z: 1.48, yBottom: 0.18, yLower: 0.40, yBelt: 0.72, yCrown: 0.68, wBottom: 0.96, wLower: 1.04, wBelt: 1.02, wCrown: 0.66, fenderLift: 0.09 },
      { z: 0.86, yBottom: 0.18, yLower: 0.40, yBelt: 0.75, yCrown: 0.74, wBottom: 0.94, wLower: 0.99, wBelt: 0.96, wCrown: 0.66, fenderLift: 0.04 },
      { z: 0.12, yBottom: 0.18, yLower: 0.38, yBelt: 0.78, yCrown: 0.78, wBottom: 0.92, wLower: 0.96, wBelt: 0.95, wCrown: 0.68 },
      { z: -0.78, yBottom: 0.19, yLower: 0.42, yBelt: 0.86, yCrown: 0.83, wBottom: 0.97, wLower: 1.04, wBelt: 1.03, wCrown: 0.70, fenderLift: 0.07 },
      { z: -1.46, yBottom: 0.22, yLower: 0.46, yBelt: 0.90, yCrown: 0.86, wBottom: 0.98, wLower: 1.05, wBelt: 1.04, wCrown: 0.72, fenderLift: 0.08 },
      { z: -2.02, yBottom: 0.28, yLower: 0.52, yBelt: 0.86, yCrown: 0.84, wBottom: 0.92, wLower: 0.98, wBelt: 0.96, wCrown: 0.70, fenderLift: 0.02 },
      { z: -2.26, yBottom: 0.32, yLower: 0.54, yBelt: 0.82, yCrown: 0.81, wBottom: 0.84, wLower: 0.90, wBelt: 0.88, wCrown: 0.66 },
    ]);
    const hull = new THREE.Mesh(hullGeo, paintMaterial);
    hull.castShadow = true;
    hull.receiveShadow = true;
    bodyGroup.add(hull);

    // Sculpted Teardrop Carbon-Roof Glass Greenhouse
    const canopyGeo = createLoftedBodyGeometry([
      { z: 0.94, yBottom: 0.72, yLower: 0.75, yBelt: 0.77, yCrown: 0.78, wBottom: 0.68, wLower: 0.66, wBelt: 0.62, wCrown: 0.48 },
      { z: 0.36, yBottom: 0.74, yLower: 0.92, yBelt: 1.08, yCrown: 1.15, wBottom: 0.74, wLower: 0.70, wBelt: 0.62, wCrown: 0.46 },
      { z: -0.26, yBottom: 0.78, yLower: 0.98, yBelt: 1.13, yCrown: 1.21, wBottom: 0.74, wLower: 0.70, wBelt: 0.60, wCrown: 0.44 },
      { z: -0.92, yBottom: 0.82, yLower: 0.96, yBelt: 1.06, yCrown: 1.12, wBottom: 0.70, wLower: 0.64, wBelt: 0.54, wCrown: 0.38 },
      { z: -1.68, yBottom: 0.84, yLower: 0.88, yBelt: 0.91, yCrown: 0.92, wBottom: 0.62, wLower: 0.54, wBelt: 0.44, wCrown: 0.30 },
    ]);
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    bodyGroup.add(canopy);

    // Sculpted gloss-black roof arch hugging the canopy contour seamlessly
    const roofGeo = createLoftedBodyGeometry([
      { z: 0.32, yBottom: 1.07, yLower: 1.10, yBelt: 1.13, yCrown: 1.165, wBottom: 0.56, wLower: 0.54, wBelt: 0.50, wCrown: 0.36 },
      { z: -0.28, yBottom: 1.12, yLower: 1.16, yBelt: 1.19, yCrown: 1.225, wBottom: 0.56, wLower: 0.54, wBelt: 0.48, wCrown: 0.34 },
      { z: -0.88, yBottom: 1.06, yLower: 1.09, yBelt: 1.11, yCrown: 1.135, wBottom: 0.50, wLower: 0.46, wBelt: 0.42, wCrown: 0.30 },
    ]);
    const roofCap = new THREE.Mesh(roofGeo, secondaryMat);
    roofCap.castShadow = true;
    bodyGroup.add(roofCap);

    for (const side of [-1, 1]) {
      // Sculpted recessed side air intake duct & aero blade flush on the rear haunch
      const intakeScoop = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.25, 0.82), darkTrimMat);
      intakeScoop.position.set(side * 0.995, 0.53, -0.56);
      intakeScoop.rotation.y = side * -0.07;
      bodyGroup.add(intakeScoop);

      const intakeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.22, 0.56), carbonMat);
      intakeBlade.position.set(side * 1.035, 0.53, -0.60);
      intakeBlade.rotation.y = side * -0.07;
      bodyGroup.add(intakeBlade);

      // Flush carbon side sill skirt
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.065, 2.15), carbonMat);
      skirt.position.set(side * 0.96, 0.165, -0.02);
      bodyGroup.add(skirt);
    }

    // Sleek carbon front aero splitter hugging the low nose
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.048, 0.58), carbonMat);
    splitter.position.set(0, 0.165, 2.12);
    splitter.castShadow = true;
    bodyGroup.add(splitter);

    for (const side of [-1, 1]) {
      const endplate = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.36), carbonMat);
      endplate.position.set(side * 0.96, 0.205, 2.14);
      bodyGroup.add(endplate);
    }

    // Dark recessed lower front radiator intake
    const grille = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.14, 0.12), darkTrimMat);
    grille.position.set(0, 0.26, 2.31);
    bodyGroup.add(grille);

    // Recessed multi-LED projector headlights nested cleanly onto the sloped front fenders
    addRecessedLedHeadlights(2.04, 0.545, 0.72, 0.42);

    // Sculpted rear mesh fascia + full-width sleek LED taillight blades
    const rearGrille = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.26, 0.08), darkTrimMat);
    rearGrille.position.set(0, 0.66, -2.26);
    bodyGroup.add(rearGrille);

    for (const side of [-1, 1]) {
      const tailMain = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.055, 0.06), brakeLightMaterial);
      tailMain.position.set(side * 0.52, 0.76, -2.28);
      bodyGroup.add(tailMain);

      const tailLower = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.028, 0.06), brakeLightMaterial);
      tailLower.position.set(side * 0.56, 0.68, -2.28);
      bodyGroup.add(tailLower);
    }

    // Visible cabin seats & side mirrors & rear diffuser
    addVisibleCabinInterior(-0.12, 1.0);
    addSideMirrors(0.84, 0.86, 0.46);
    addRearDiffuserAndExhausts(-2.26, 1.64, true);

    // Hood & side decal overlays
    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 1.38), decalHoodMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.16;
    hoodDecal.position.set(0, 0.72, 1.48);
    bodyGroup.add(hoodDecal);

    for (const side of [-1, 1]) {
      const sideDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.75, 0.34), decalSideMat);
      sideDecal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
      sideDecal.position.set(side * 1.025, 0.56, 0.04);
      bodyGroup.add(sideDecal);
    }

    plateY = 0.5;
    plateZ = -2.29;
    rearWingZ = -2.02;
    rearWingBaseY = 0.85;
    rearWingWidth = 1.98;
    wheelConfigs = [
      { x: 0.96, y: 0.36, z: 1.42, r: 0.36, w: 0.32, front: true },
      { x: -0.96, y: 0.36, z: 1.42, r: 0.36, w: 0.32, front: true },
      { x: 0.99, y: 0.38, z: -1.36, r: 0.38, w: 0.36, front: false },
      { x: -0.99, y: 0.38, z: -1.36, r: 0.38, w: 0.36, front: false },
    ];
  } else if (modelId === 'stratos-f10') {
    // ========================================================================
    // MODEL 2: STRATOS FORMULA V10 — Sculpted Open-Wheel Grand Prix Car
    // ========================================================================
    const monoGeo = createLoftedBodyGeometry([
      { z: 2.48, yBottom: 0.24, yLower: 0.28, yBelt: 0.33, yCrown: 0.35, wBottom: 0.12, wLower: 0.15, wBelt: 0.14, wCrown: 0.09 },
      { z: 1.62, yBottom: 0.22, yLower: 0.34, yBelt: 0.50, yCrown: 0.54, wBottom: 0.24, wLower: 0.28, wBelt: 0.26, wCrown: 0.18 },
      { z: 0.72, yBottom: 0.18, yLower: 0.36, yBelt: 0.62, yCrown: 0.68, wBottom: 0.34, wLower: 0.38, wBelt: 0.36, wCrown: 0.24 },
      { z: -0.18, yBottom: 0.16, yLower: 0.42, yBelt: 0.70, yCrown: 0.78, wBottom: 0.40, wLower: 0.44, wBelt: 0.40, wCrown: 0.26 },
      { z: -1.05, yBottom: 0.18, yLower: 0.46, yBelt: 0.76, yCrown: 0.92, wBottom: 0.36, wLower: 0.40, wBelt: 0.34, wCrown: 0.18 },
      { z: -1.98, yBottom: 0.22, yLower: 0.42, yBelt: 0.60, yCrown: 0.66, wBottom: 0.24, wLower: 0.28, wBelt: 0.24, wCrown: 0.14 },
      { z: -2.26, yBottom: 0.28, yLower: 0.40, yBelt: 0.52, yCrown: 0.54, wBottom: 0.18, wLower: 0.20, wBelt: 0.18, wCrown: 0.12 },
    ]);
    const mono = new THREE.Mesh(monoGeo, paintMaterial);
    mono.castShadow = true;
    mono.receiveShadow = true;
    bodyGroup.add(mono);

    // Sculpted Aerodynamic Sidepods
    const podGeo = createLoftedBodyGeometry([
      { z: 0.58, yBottom: 0.18, yLower: 0.32, yBelt: 0.56, yCrown: 0.62, wBottom: 0.18, wLower: 0.24, wBelt: 0.22, wCrown: 0.14 },
      { z: 0.05, yBottom: 0.17, yLower: 0.36, yBelt: 0.62, yCrown: 0.66, wBottom: 0.28, wLower: 0.32, wBelt: 0.30, wCrown: 0.20 },
      { z: -0.82, yBottom: 0.18, yLower: 0.34, yBelt: 0.58, yCrown: 0.62, wBottom: 0.26, wLower: 0.30, wBelt: 0.26, wCrown: 0.16 },
      { z: -1.56, yBottom: 0.20, yLower: 0.30, yBelt: 0.42, yCrown: 0.45, wBottom: 0.14, wLower: 0.16, wBelt: 0.14, wCrown: 0.08 },
    ]);
    for (const side of [-1, 1]) {
      const pod = new THREE.Mesh(podGeo, paintMaterial);
      pod.position.set(side * 0.56, 0, 0);
      pod.castShadow = true;
      bodyGroup.add(pod);

      const radOpening = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.28, 0.08), darkTrimMat);
      radOpening.position.set(side * 0.56, 0.42, 0.58);
      bodyGroup.add(radOpening);

      const bargeboard = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.58), carbonMat);
      bargeboard.position.set(side * 0.72, 0.34, 0.86);
      bodyGroup.add(bargeboard);
    }

    // Carbon floor plank
    const floor = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.05, 2.75), carbonMat);
    floor.position.set(0, 0.15, -0.36);
    floor.castShadow = true;
    bodyGroup.add(floor);

    // Multi-element carbon front wing
    const frontWing = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.045, 0.46), carbonMat);
    frontWing.position.set(0, 0.17, 2.26);
    frontWing.castShadow = true;
    bodyGroup.add(frontWing);

    const upperFlap = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.032, 0.22), secondaryMat);
    upperFlap.position.set(0, 0.23, 2.15);
    upperFlap.rotation.x = 0.24;
    bodyGroup.add(upperFlap);

    for (const side of [-1, 1]) {
      const fwEnd = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.24, 0.52), paintMaterial);
      fwEnd.position.set(side * 0.99, 0.26, 2.24);
      bodyGroup.add(fwEnd);

      // Carbon double-wishbone suspension arms
      for (const zW of [1.56, -1.48]) {
        const upperArm = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.028, 0.06), carbonMat);
        upperArm.position.set(side * 0.58, 0.46, zW);
        bodyGroup.add(upperArm);
        const lowerArm = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.028, 0.06), carbonMat);
        lowerArm.position.set(side * 0.58, 0.28, zW);
        bodyGroup.add(lowerArm);
      }
    }

    // Airbox scoop, titanium halo & realistic racing driver helmet
    const airbox = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.32, 0.52), paintMaterial);
    airbox.position.set(0, 0.96, -0.58);
    bodyGroup.add(airbox);

    const airboxHole = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.16, 0.08), darkTrimMat);
    airboxHole.position.set(0, 1.0, -0.31);
    bodyGroup.add(airboxHole);

    const haloCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.32, 0.74, -0.44),
      new THREE.Vector3(-0.28, 0.92, 0.04),
      new THREE.Vector3(0, 0.94, 0.34),
      new THREE.Vector3(0.28, 0.92, 0.04),
      new THREE.Vector3(0.32, 0.74, -0.44),
    ]);
    const halo = new THREE.Mesh(new THREE.TubeGeometry(haloCurve, 20, 0.032, 10, false), carbonMat);
    bodyGroup.add(halo);

    const haloPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.028, 0.28, 10), carbonMat);
    haloPillar.position.set(0, 0.8, 0.36);
    haloPillar.rotation.x = 0.26;
    bodyGroup.add(haloPillar);

    // Driver helmet with dark mirrored visor
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 18, 14),
      new THREE.MeshPhysicalMaterial({ color: 0xf4f6f9, clearcoat: 1.0, roughness: 0.12 })
    );
    helmet.position.set(0, 0.79, -0.14);
    bodyGroup.add(helmet);

    const visor = new THREE.Mesh(
      new THREE.SphereGeometry(0.18, 16, 10, -Math.PI / 3, (Math.PI * 2) / 3, Math.PI / 3, Math.PI / 4),
      glassMat
    );
    visor.position.set(0, 0.79, -0.13);
    bodyGroup.add(visor);

    // Nose LED light + rear FIA rain brake light
    const noseLed = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.045, 0.05), headlightMat);
    noseLed.position.set(0, 0.34, 2.48);
    bodyGroup.add(noseLed);

    const f1RainLight = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.16, 0.06), brakeLightMaterial);
    f1RainLight.position.set(0, 0.44, -2.28);
    bodyGroup.add(f1RainLight);

    addRearDiffuserAndExhausts(-2.24, 1.12, false);

    const noseDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 1.5), decalHoodMat);
    noseDecal.rotation.x = -Math.PI / 2 + 0.1;
    noseDecal.position.set(0, 0.56, 1.48);
    bodyGroup.add(noseDecal);

    plateY = 0.34;
    plateZ = -2.29;
    rearWingZ = -2.14;
    rearWingBaseY = 0.88;
    rearWingWidth = 1.66;
    wheelConfigs = [
      { x: 0.94, y: 0.36, z: 1.56, r: 0.36, w: 0.34, front: true },
      { x: -0.94, y: 0.36, z: 1.56, r: 0.36, w: 0.34, front: true },
      { x: 0.98, y: 0.38, z: -1.48, r: 0.38, w: 0.42, front: false },
      { x: -0.98, y: 0.38, z: -1.48, r: 0.38, w: 0.42, front: false },
    ];
  } else if (modelId === 'valkyrie-lmp') {
    // ========================================================================
    // MODEL 3: VALKYRIE LMP-1 — Sculpted Le Mans Endurance Prototype
    // ========================================================================
    const lmpGeo = createLoftedBodyGeometry([
      { z: 2.42, yBottom: 0.16, yLower: 0.24, yBelt: 0.34, yCrown: 0.38, wBottom: 0.84, wLower: 0.92, wBelt: 0.86, wCrown: 0.46 },
      { z: 1.88, yBottom: 0.15, yLower: 0.34, yBelt: 0.66, yCrown: 0.52, wBottom: 0.96, wLower: 1.03, wBelt: 1.01, wCrown: 0.50, fenderLift: 0.14 },
      { z: 1.24, yBottom: 0.15, yLower: 0.38, yBelt: 0.72, yCrown: 0.58, wBottom: 0.98, wLower: 1.04, wBelt: 1.02, wCrown: 0.52, fenderLift: 0.12 },
      { z: 0.44, yBottom: 0.16, yLower: 0.38, yBelt: 0.66, yCrown: 0.66, wBottom: 0.90, wLower: 0.96, wBelt: 0.92, wCrown: 0.58 },
      { z: -0.58, yBottom: 0.16, yLower: 0.40, yBelt: 0.74, yCrown: 0.72, wBottom: 0.94, wLower: 1.02, wBelt: 1.00, wCrown: 0.60, fenderLift: 0.08 },
      { z: -1.44, yBottom: 0.20, yLower: 0.44, yBelt: 0.78, yCrown: 0.74, wBottom: 0.98, wLower: 1.04, wBelt: 1.02, wCrown: 0.62, fenderLift: 0.10 },
      { z: -2.22, yBottom: 0.26, yLower: 0.46, yBelt: 0.74, yCrown: 0.72, wBottom: 0.92, wLower: 0.98, wBelt: 0.95, wCrown: 0.64 },
    ]);
    const lmpBody = new THREE.Mesh(lmpGeo, paintMaterial);
    lmpBody.castShadow = true;
    lmpBody.receiveShadow = true;
    bodyGroup.add(lmpBody);

    // Teardrop LMP Fighter-Jet Canopy Bubble
    const bubbleGeo = createLoftedBodyGeometry([
      { z: 0.96, yBottom: 0.58, yLower: 0.64, yBelt: 0.70, yCrown: 0.74, wBottom: 0.48, wLower: 0.46, wBelt: 0.42, wCrown: 0.30 },
      { z: 0.32, yBottom: 0.64, yLower: 0.86, yBelt: 1.04, yCrown: 1.12, wBottom: 0.56, wLower: 0.52, wBelt: 0.44, wCrown: 0.32 },
      { z: -0.34, yBottom: 0.68, yLower: 0.90, yBelt: 1.06, yCrown: 1.14, wBottom: 0.54, wLower: 0.50, wBelt: 0.40, wCrown: 0.28 },
      { z: -1.04, yBottom: 0.72, yLower: 0.84, yBelt: 0.92, yCrown: 0.96, wBottom: 0.46, wLower: 0.40, wBelt: 0.32, wCrown: 0.20 },
      { z: -1.78, yBottom: 0.74, yLower: 0.78, yBelt: 0.80, yCrown: 0.82, wBottom: 0.32, wLower: 0.26, wBelt: 0.20, wCrown: 0.12 },
    ]);
    const bubble = new THREE.Mesh(bubbleGeo, glassMat);
    bubble.castShadow = true;
    bodyGroup.add(bubble);

    // LMP Dorsal Shark-Fin Stabilizer
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0);
    finShape.lineTo(1.52, 0);
    finShape.lineTo(1.42, 0.36);
    finShape.lineTo(0.18, 0.42);
    finShape.closePath();
    const finGeo = new THREE.ExtrudeGeometry(finShape, { depth: 0.045, bevelEnabled: false });
    finGeo.rotateY(Math.PI / 2);
    const fin = new THREE.Mesh(finGeo, secondaryMat);
    fin.position.set(-0.022, 0.72, -0.68);
    fin.castShadow = true;
    bodyGroup.add(fin);

    // Carbon front splitter & endurance vertical LED headlight pods
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.055, 0.74), carbonMat);
    splitter.position.set(0, 0.15, 2.2);
    bodyGroup.add(splitter);

    addRecessedLedHeadlights(2.04, 0.62, 0.76, 0.24);
    addVisibleCabinInterior(-0.06, 0.86);
    addRearDiffuserAndExhausts(-2.22, 1.72, false);

    // Full-width LMP LED taillight bar
    const tailBar = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.055, 0.06), brakeLightMaterial);
    tailBar.position.set(0, 0.68, -2.25);
    bodyGroup.add(tailBar);

    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(0.92, 1.25), decalHoodMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.12;
    hoodDecal.position.set(0, 0.56, 1.56);
    bodyGroup.add(hoodDecal);

    plateY = 0.48;
    plateZ = -2.26;
    rearWingZ = -2.14;
    rearWingBaseY = 0.82;
    rearWingWidth = 2.02;
    wheelConfigs = [
      { x: 0.96, y: 0.35, z: 1.48, r: 0.35, w: 0.34, front: true },
      { x: -0.96, y: 0.35, z: 1.48, r: 0.35, w: 0.34, front: true },
      { x: 0.98, y: 0.37, z: -1.42, r: 0.37, w: 0.38, front: false },
      { x: -0.98, y: 0.37, z: -1.42, r: 0.37, w: 0.38, front: false },
    ];
  } else {
    // ========================================================================
    // MODEL 4: ZENITH GT-ZERO — Sculpted Ground-Effect Track Hypercar
    // ========================================================================
    const hyperGeo = createLoftedBodyGeometry([
      { z: 2.46, yBottom: 0.17, yLower: 0.25, yBelt: 0.35, yCrown: 0.37, wBottom: 0.76, wLower: 0.86, wBelt: 0.80, wCrown: 0.44 },
      { z: 1.98, yBottom: 0.16, yLower: 0.33, yBelt: 0.56, yCrown: 0.52, wBottom: 0.94, wLower: 1.03, wBelt: 1.00, wCrown: 0.58, fenderLift: 0.08 },
      { z: 1.38, yBottom: 0.16, yLower: 0.38, yBelt: 0.68, yCrown: 0.62, wBottom: 0.98, wLower: 1.07, wBelt: 1.05, wCrown: 0.62, fenderLift: 0.10 },
      { z: 0.64, yBottom: 0.16, yLower: 0.36, yBelt: 0.68, yCrown: 0.66, wBottom: 0.90, wLower: 0.96, wBelt: 0.92, wCrown: 0.62 },
      { z: -0.26, yBottom: 0.16, yLower: 0.38, yBelt: 0.76, yCrown: 0.74, wBottom: 0.96, wLower: 1.05, wBelt: 1.02, wCrown: 0.66, fenderLift: 0.06 },
      { z: -1.34, yBottom: 0.18, yLower: 0.44, yBelt: 0.84, yCrown: 0.80, wBottom: 1.00, wLower: 1.09, wBelt: 1.07, wCrown: 0.68, fenderLift: 0.10 },
      { z: -2.08, yBottom: 0.25, yLower: 0.48, yBelt: 0.82, yCrown: 0.78, wBottom: 0.95, wLower: 1.02, wBelt: 0.99, wCrown: 0.68 },
      { z: -2.36, yBottom: 0.30, yLower: 0.50, yBelt: 0.78, yCrown: 0.76, wBottom: 0.86, wLower: 0.92, wBelt: 0.89, wCrown: 0.64 },
    ]);
    const hyper = new THREE.Mesh(hyperGeo, paintMaterial);
    hyper.castShadow = true;
    hyper.receiveShadow = true;
    bodyGroup.add(hyper);

    // Ultra-sleek Jet-Canopy Greenhouse
    const canopyGeo = createLoftedBodyGeometry([
      { z: 1.02, yBottom: 0.62, yLower: 0.68, yBelt: 0.72, yCrown: 0.74, wBottom: 0.64, wLower: 0.60, wBelt: 0.54, wCrown: 0.40 },
      { z: 0.28, yBottom: 0.68, yLower: 0.88, yBelt: 1.03, yCrown: 1.10, wBottom: 0.70, wLower: 0.64, wBelt: 0.54, wCrown: 0.38 },
      { z: -0.46, yBottom: 0.74, yLower: 0.92, yBelt: 1.06, yCrown: 1.12, wBottom: 0.68, wLower: 0.62, wBelt: 0.52, wCrown: 0.36 },
      { z: -1.32, yBottom: 0.78, yLower: 0.86, yBelt: 0.92, yCrown: 0.94, wBottom: 0.58, wLower: 0.50, wBelt: 0.40, wCrown: 0.26 },
      { z: -2.04, yBottom: 0.78, yLower: 0.80, yBelt: 0.82, yCrown: 0.82, wBottom: 0.46, wLower: 0.38, wBelt: 0.30, wCrown: 0.18 },
    ]);
    const canopy = new THREE.Mesh(canopyGeo, glassMat);
    canopy.castShadow = true;
    bodyGroup.add(canopy);

    // Roof air scoop
    const roofScoop = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.12, 0.72), carbonMat);
    roofScoop.position.set(0, 1.14, -0.44);
    bodyGroup.add(roofScoop);

    // Ground-effect carbon splitter & venturi side skirts
    const splitter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.055, 0.78), carbonMat);
    splitter.position.set(0, 0.15, 2.26);
    bodyGroup.add(splitter);

    for (const side of [-1, 1]) {
      const skirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.09, 2.5), carbonMat);
      skirt.position.set(side * 1.02, 0.16, -0.05);
      bodyGroup.add(skirt);

      const tunnelScoop = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.34, 0.95), darkTrimMat);
      tunnelScoop.position.set(side * 0.99, 0.52, -0.42);
      bodyGroup.add(tunnelScoop);
    }

    addRecessedLedHeadlights(2.08, 0.54, 0.73, 0.38);
    addVisibleCabinInterior(-0.14, 0.95);
    addSideMirrors(0.86, 0.84, 0.44);
    addRearDiffuserAndExhausts(-2.36, 1.76, true);

    // Split hypercar LED taillight blades
    for (const side of [-1, 1]) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.042, 0.06), brakeLightMaterial);
      blade.position.set(side * 0.48, 0.72, -2.38);
      bodyGroup.add(blade);
    }

    const hoodDecal = new THREE.Mesh(new THREE.PlaneGeometry(1.18, 1.38), decalHoodMat);
    hoodDecal.rotation.x = -Math.PI / 2 + 0.14;
    hoodDecal.position.set(0, 0.64, 1.56);
    bodyGroup.add(hoodDecal);

    plateY = 0.5;
    plateZ = -2.39;
    rearWingZ = -2.14;
    rearWingBaseY = 0.82;
    rearWingWidth = 2.06;
    wheelConfigs = [
      { x: 1.0, y: 0.36, z: 1.46, r: 0.36, w: 0.34, front: true },
      { x: -1.0, y: 0.36, z: 1.46, r: 0.36, w: 0.34, front: true },
      { x: 1.03, y: 0.38, z: -1.42, r: 0.38, w: 0.38, front: false },
      { x: -1.03, y: 0.38, z: -1.42, r: 0.38, w: 0.38, front: false },
    ];
  }

  // ==========================================================================
  // Rear Spoiler Cosmetic Variants (Purely Visual, Zero Physics Difference)
  // ==========================================================================
  const buildSpoilerVariant = (
    key: string,
    width: number,
    heightAboveBase: number,
    depth: number,
    swanNeck: boolean,
    doubleDeck: boolean
  ) => {
    const g = new THREE.Group();
    const blade = new THREE.Mesh(new THREE.BoxGeometry(width, 0.048, depth), carbonMat);
    blade.position.set(0, rearWingBaseY + heightAboveBase, rearWingZ);
    blade.rotation.x = 0.08;
    blade.castShadow = true;
    g.add(blade);

    if (doubleDeck) {
      const upper = new THREE.Mesh(new THREE.BoxGeometry(width * 0.94, 0.036, depth * 0.62), secondaryMat);
      upper.position.set(0, rearWingBaseY + heightAboveBase + 0.12, rearWingZ - 0.06);
      upper.rotation.x = 0.18;
      g.add(upper);
    }

    for (const side of [-1, 1]) {
      const pylon = new THREE.Mesh(
        new THREE.BoxGeometry(0.045, Math.max(0.12, heightAboveBase + 0.06), 0.18),
        carbonMat
      );
      pylon.position.set(
        side * (swanNeck ? width * 0.24 : width * 0.32),
        rearWingBaseY + heightAboveBase * 0.5,
        rearWingZ + 0.04
      );
      g.add(pylon);

      const endplate = new THREE.Mesh(
        new THREE.BoxGeometry(0.04, doubleDeck ? 0.34 : 0.24, depth + 0.12),
        paintMaterial
      );
      endplate.position.set(side * (width * 0.5), rearWingBaseY + heightAboveBase + 0.02, rearWingZ);
      g.add(endplate);
    }

    bodyGroup.add(g);
    spoilerVariants[key] = g;
  };

  buildSpoilerVariant('stock', rearWingWidth * 0.9, 0.22, 0.28, false, false);
  buildSpoilerVariant('gt-wing', rearWingWidth * 1.04, 0.38, 0.34, true, false);
  buildSpoilerVariant('swan-neck', rearWingWidth * 1.08, 0.42, 0.36, true, true);
  buildSpoilerVariant('hyper-wing', rearWingWidth * 1.12, 0.48, 0.38, true, true);

  // Minimal ducktail lip
  const minimalLip = new THREE.Mesh(new THREE.BoxGeometry(rearWingWidth * 0.82, 0.075, 0.14), carbonMat);
  minimalLip.position.set(0, rearWingBaseY + 0.04, rearWingZ - 0.12);
  minimalLip.rotation.x = -0.35;
  bodyGroup.add(minimalLip);
  spoilerVariants['ducktail'] = minimalLip;

  // ==========================================================================
  // Body Kit Cosmetic Add-ons (Canards & Aero Skirts — Purely Visual)
  // ==========================================================================
  const addBodyKit = (key: string, scale: number) => {
    const g = new THREE.Group();
    if (scale > 0) {
      for (const side of [-1, 1]) {
        const canard = new THREE.Mesh(new THREE.BoxGeometry(0.18 * scale, 0.028, 0.34), carbonMat);
        canard.position.set(side * 1.01, 0.36, 1.98);
        canard.rotation.z = side * 0.26;
        canard.rotation.x = 0.14;
        g.add(canard);

        const rearFlick = new THREE.Mesh(new THREE.BoxGeometry(0.12 * scale, 0.16, 0.38), secondaryMat);
        rearFlick.position.set(side * 1.04, 0.26, -1.85);
        g.add(rearFlick);
      }
    }
    g.visible = false;
    bodyGroup.add(g);
    bodyKitVariants[key] = g;
  };
  addBodyKit('stock', 0);
  addBodyKit('gt-aero', 0.85);
  addBodyKit('widebody', 1.15);
  addBodyKit('endurance-pro', 1.35);

  // ==========================================================================
  // Rear Number Plate
  // ==========================================================================
  const initialPlateTex = createNumberPlateTexture(
    initialLoadout.numberPlateText || 'RUSH-27',
    activePaintHex
  );
  if (initialPlateTex) ownedTextures.push(initialPlateTex);
  const plateMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: initialPlateTex ?? undefined,
    roughness: 0.35,
    metalness: 0.2,
  });
  const plateMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.125), plateMat);
  plateMesh.position.set(0, plateY, plateZ);
  plateMesh.rotation.y = Math.PI;
  bodyGroup.add(plateMesh);

  // ==========================================================================
  // Mount 4 Realistic Wheels with Visible Brake Discs & Calipers
  // ==========================================================================
  for (const cfg of wheelConfigs) {
    const wheel = createRealisticRacingWheel(cfg.r, cfg.w, cfg.x > 0, {
      tireMat,
      rimMat,
      spokeMat,
      caliperMat,
      rotorMat,
      lugMat,
    });
    wheel.pivot.position.set(cfg.x, cfg.y, cfg.z);
    root.add(wheel.pivot);
    wheelSpinMeshes.push(wheel.spinGroup);
    if (cfg.front) {
      frontWheelPivots.push(wheel.pivot);
    }
  }

  // ==========================================================================
  // First-Person Racing Cockpit (Carbon Dash, Roll-Cage, Live Steering & Telemetry)
  // ==========================================================================
  const cockpitHandle = buildRealisticCockpitInterior(
    carbonMat,
    darkTrimMat,
    metalMat,
    activePaintHex
  );
  root.add(cockpitHandle.group);

  // Subtle player marker (kept hidden in clean realistic views)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: 0xff6b2c,
    transparent: true,
    opacity: 0,
  });
  const playerBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.18, 0), beaconMat);
  playerBeacon.position.set(0, 1.85, 0);
  playerBeacon.visible = false;
  root.add(playerBeacon);

  // ==========================================================================
  // Cosmetic Application State & Helpers
  // ==========================================================================
  let currentPaintHex = activePaintHex;
  let currentSecondaryHex = activeSecondaryHex;
  let currentEffect: VisualEffectId = initialLoadout.visualEffectId || 'none';
  let activePaintTexture: THREE.Texture | null = null;

  const setDecal = (decalId: CarDecalId) => {
    if (!decalId || decalId === 'none') {
      decalHoodMat.map = null;
      decalHoodMat.opacity = 0;
      decalHoodMat.needsUpdate = true;
      decalSideMat.map = null;
      decalSideMat.opacity = 0;
      decalSideMat.needsUpdate = true;
      return;
    }
    const set = getDecalTextureSet(decalId);
    decalHoodMat.map = set?.topMap ?? null;
    decalHoodMat.opacity = set?.topMap ? 0.92 : 0;
    decalHoodMat.needsUpdate = true;
    decalSideMat.map = set?.sideMap ?? null;
    decalSideMat.opacity = set?.sideMap ? 0.92 : 0;
    decalSideMat.needsUpdate = true;
  };

  const setWheelStyle = (wheelStyle: WheelStyleId) => {
    const def = WHEEL_STYLE_MAP[wheelStyle] || WHEEL_STYLE_MAP['alloy-silver'];
    rimMat.color.setHex(def.rimHex);
    spokeMat.color.setHex(def.spokeHex);
    caliperMat.color.setHex(def.caliperHex);
  };

  const applyCosmetics = (loadout: Partial<CarCosmeticLoadout>) => {
    if (loadout.paintHex) currentPaintHex = loadout.paintHex;
    if (loadout.secondaryHex) {
      currentSecondaryHex = loadout.secondaryHex;
      secondaryMat.color.set(currentSecondaryHex);
    }

    if (activePaintTexture) {
      activePaintTexture.dispose();
      activePaintTexture = null;
    }

    const finish = loadout.paintFinish || 'metallic';
    paintMaterial.map = null;
    paintMaterial.color.set(currentPaintHex);

    if (finish === 'matte') {
      paintMaterial.metalness = 0.08;
      paintMaterial.roughness = 0.72;
      paintMaterial.clearcoat = 0.06;
      paintMaterial.clearcoatRoughness = 0.5;
    } else if (finish === 'carbon-fiber') {
      const cTex = createTintedCarbonTexture(currentPaintHex);
      if (cTex) {
        activePaintTexture = cTex;
        paintMaterial.map = cTex;
        paintMaterial.color.set(0xffffff);
      }
      paintMaterial.metalness = 0.28;
      paintMaterial.roughness = 0.34;
      paintMaterial.clearcoat = 0.85;
      paintMaterial.clearcoatRoughness = 0.14;
    } else if (finish === 'gradient') {
      const gTex = createGradientPaintTexture(currentPaintHex, currentSecondaryHex);
      if (gTex) {
        activePaintTexture = gTex;
        paintMaterial.map = gTex;
        paintMaterial.color.set(0xffffff);
      }
      paintMaterial.metalness = 0.48;
      paintMaterial.roughness = 0.18;
      paintMaterial.clearcoat = 1.0;
      paintMaterial.clearcoatRoughness = 0.06;
    } else if (finish === 'gloss') {
      paintMaterial.metalness = 0.16;
      paintMaterial.roughness = 0.12;
      paintMaterial.clearcoat = 1.0;
      paintMaterial.clearcoatRoughness = 0.04;
    } else {
      // Metallic default
      paintMaterial.metalness = 0.44;
      paintMaterial.roughness = 0.16;
      paintMaterial.clearcoat = 1.0;
      paintMaterial.clearcoatRoughness = 0.055;
    }
    paintMaterial.needsUpdate = true;

    if (loadout.decalId) setDecal(loadout.decalId);
    if (loadout.wheelStyle) setWheelStyle(loadout.wheelStyle);

    // Spoilers
    const activeSpoiler = loadout.spoilerId || 'stock';
    for (const [k, obj] of Object.entries(spoilerVariants)) {
      obj.visible = k === activeSpoiler;
    }

    // Body kits
    const activeKit = loadout.bodyKitId || 'stock';
    for (const [k, obj] of Object.entries(bodyKitVariants)) {
      obj.visible = k === activeKit;
    }

    // Window tint
    const tint = loadout.windowTintId || 'smoked';
    if (tint === 'clear') {
      glassMat.color.setHex(0x1f3a5c);
      glassMat.metalness = 0.2;
      glassMat.opacity = 0.48;
    } else if (tint === 'amber-gold') {
      glassMat.color.setHex(0x4a3816);
      glassMat.metalness = 0.28;
      glassMat.opacity = 0.62;
    } else if (tint === 'midnight') {
      glassMat.color.setHex(0x090b10);
      glassMat.metalness = 0.22;
      glassMat.opacity = 0.86;
    } else if (tint === 'cobalt-mirror') {
      glassMat.color.setHex(0x3a6a9c);
      glassMat.metalness = 0.78;
      glassMat.opacity = 0.78;
    } else {
      glassMat.color.setHex(0x101824);
      glassMat.metalness = 0.22;
      glassMat.opacity = 0.66;
    }

    // Headlight color style
    const hlStyle = loadout.headlightStyleId || 'xenon-white';
    if (hlStyle === 'ice-blue') {
      headlightMat.emissive.setHex(0x93c5fd);
      beamMat.color.setHex(0xbfe0ff);
    } else if (hlStyle === 'gt-yellow') {
      headlightMat.emissive.setHex(0xfde047);
      beamMat.color.setHex(0xfef08a);
    } else if (hlStyle === 'crimson-halo') {
      headlightMat.emissive.setHex(0xf87171);
      beamMat.color.setHex(0xfca5a5);
    } else {
      headlightMat.emissive.setHex(0xf4f8ff);
      beamMat.color.setHex(0xeef5ff);
    }

    // Underglow
    const ug = loadout.underglowId || 'none';
    if (ug === 'none') {
      underglowMesh.visible = false;
      underglowMat.opacity = 0;
    } else {
      const ugColors: Record<string, number> = {
        'cyan-pulse': 0x38bdf8,
        'apex-orange': 0xff6b2c,
        'emerald-track': 0x34d399,
        'violet-hyper': 0xa78bfa,
        'gold-lux': 0xfacc15,
      };
      underglowMat.color.setHex(ugColors[ug] ?? 0x38bdf8);
      underglowMat.opacity = 0.32;
      underglowMesh.visible = true;
    }

    // Exhaust / visual effect
    currentEffect = loadout.visualEffectId || 'none';
    exhaustEffectGroup.visible = currentEffect !== 'none';
    if (currentEffect === 'ember-shimmer') {
      exhaustGlowMat.color.setHex(0xff7b2c);
      exhaustGlowMat.opacity = 0.45;
    } else if (currentEffect === 'telemetry-pulse') {
      exhaustGlowMat.color.setHex(0x38bdf8);
      exhaustGlowMat.opacity = 0.48;
    } else if (currentEffect === 'champion-aura') {
      exhaustGlowMat.color.setHex(0xfacc15);
      exhaustGlowMat.opacity = 0.44;
    } else {
      exhaustGlowMat.opacity = 0;
    }

    // Number plate
    if (loadout.numberPlateText) {
      const nextPlate = createNumberPlateTexture(loadout.numberPlateText, currentPaintHex);
      if (nextPlate) {
        if (plateMat.map && plateMat.map !== initialPlateTex) {
          plateMat.map.dispose();
        }
        plateMat.map = nextPlate;
        plateMat.needsUpdate = true;
      }
    }
  };

  // Initialize starting cosmetic state
  if (options?.decalId) setDecal(options.decalId);
  applyCosmetics(initialLoadout);

  return {
    root,
    bodyGroup,
    frontWheelPivots,
    wheelSpinMeshes,
    cockpitInterior: cockpitHandle.group,
    playerBeacon,
    paintMaterial,
    brakeLightMaterial,
    setPaintColor(hex: string) {
      currentPaintHex = hex;
      paintMaterial.color.set(hex);
    },
    setDecal,
    setWheelStyle,
    applyCosmetics,
    updateEffect(elapsedSec: number) {
      if (underglowMesh.visible) {
        underglowMat.opacity = 0.26 + Math.sin(elapsedSec * 3.2) * 0.06;
      }
      if (exhaustEffectGroup.visible && currentEffect !== 'none') {
        const pulse = 0.8 + Math.sin(elapsedSec * 22) * 0.2;
        exhaustEffectGroup.scale.set(1, 1, pulse);
      }
    },
    setCockpitVisible(firstPerson: boolean) {
      cockpitHandle.group.visible = firstPerson;
      bodyGroup.visible = !firstPerson;
    },
    setNightHeadlights(active: boolean) {
      headlightBeamsGroup.visible = active;
      headlightMat.emissiveIntensity = active ? 3.4 : 1.9;
      brakeLightMaterial.emissiveIntensity = active ? 2.1 : 1.35;
    },
    updateTelemetry(speedKmh: number, rpm: number, gear: number, steerAngle: number, wpm = 0) {
      cockpitHandle.updateTelemetry(speedKmh, rpm, gear, steerAngle, wpm);
    },
    dispose() {
      if (activePaintTexture) activePaintTexture.dispose();
      for (const tex of ownedTextures) tex.dispose();
      cockpitHandle.dispose();
      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const m = obj as THREE.Mesh;
          m.geometry.dispose();
          if (Array.isArray(m.material)) {
            m.material.forEach((mat) => mat.dispose());
          } else {
            m.material.dispose();
          }
        }
      });
    },
  };
}
