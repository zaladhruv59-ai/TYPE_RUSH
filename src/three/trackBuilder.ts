import * as THREE from 'three';
import type { TrackId } from '../types/game';
import { TRACK_MAP } from '../data/tracks';
import {
  createAsphaltTextures,
  createCurbTexture,
  createFinishLineTexture,
  createGantryBannerTexture,
  createSkyscraperFacadeTextures,
  createTerrainTexture,
  createWaterTexture,
} from './proceduralTextures';

export interface TrackPose {
  position: THREE.Vector3;
  tangent: THREE.Vector3;
  right: THREE.Vector3;
  headingYaw: number;
  curvature: number;
}

export interface BuiltTrack {
  trackId: TrackId;
  group: THREE.Group;
  curve: THREE.CatmullRomCurve3;
  roadWidth: number;
  totalLength: number;
  roadMaterial: THREE.MeshPhysicalMaterial;
  lampLightAnchors: THREE.Vector3[];
  setCountdownLights: (stage: 'off' | '3' | '2' | '1' | 'go') => void;
  getPoseAtDistance: (distanceM: number, laneOffset?: number, out?: TrackPose) => TrackPose;
  dispose: () => void;
}

function createTrackControlPoints(trackId: TrackId): THREE.Vector3[] {
  switch (trackId) {
    case 'modern-city':
      // High-speed downtown street circuit with long avenue straight and sweeping urban turns
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 96),
        new THREE.Vector3(24, 0, 178),
        new THREE.Vector3(98, 0, 206),
        new THREE.Vector3(176, 0, 174),
        new THREE.Vector3(204, 0, 98),
        new THREE.Vector3(198, 0, -18),
        new THREE.Vector3(172, 0, -112),
        new THREE.Vector3(106, 0, -148),
        new THREE.Vector3(32, 0, -132),
        new THREE.Vector3(-4, 0, -78),
      ];
    case 'mountain-road':
      // Winding alpine mountain pass with flowing hairpins and S-bends
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(4, 0, 88),
        new THREE.Vector3(46, 0, 152),
        new THREE.Vector3(114, 0, 174),
        new THREE.Vector3(168, 0, 128),
        new THREE.Vector3(144, 0, 56),
        new THREE.Vector3(186, 0, -24),
        new THREE.Vector3(162, 0, -108),
        new THREE.Vector3(88, 0, -146),
        new THREE.Vector3(22, 0, -112),
        new THREE.Vector3(-8, 0, -64),
      ];
    case 'coastal-speedring':
      // High-speed coastal highway with sweeping bayfront viaduct straight
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 108),
        new THREE.Vector3(32, 0, 198),
        new THREE.Vector3(118, 0, 224),
        new THREE.Vector3(206, 0, 184),
        new THREE.Vector3(234, 0, 92),
        new THREE.Vector3(212, 0, -16),
        new THREE.Vector3(178, 0, -118),
        new THREE.Vector3(102, 0, -164),
        new THREE.Vector3(24, 0, -142),
        new THREE.Vector3(-4, 0, -80),
      ];
    case 'desert-highway':
      // Ultra-fast desert canyon highway with broad sweeping curves and huge back straight
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 122),
        new THREE.Vector3(38, 0, 214),
        new THREE.Vector3(128, 0, 236),
        new THREE.Vector3(218, 0, 188),
        new THREE.Vector3(244, 0, 86),
        new THREE.Vector3(236, 0, -48),
        new THREE.Vector3(182, 0, -144),
        new THREE.Vector3(96, 0, -172),
        new THREE.Vector3(18, 0, -142),
        new THREE.Vector3(-2, 0, -82),
      ];
    case 'night-city':
      // Nocturnal bayfront street circuit with dramatic downtown straight and harbour sweep
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 102),
        new THREE.Vector3(28, 0, 186),
        new THREE.Vector3(108, 0, 212),
        new THREE.Vector3(188, 0, 168),
        new THREE.Vector3(212, 0, 74),
        new THREE.Vector3(174, 0, -12),
        new THREE.Vector3(192, 0, -104),
        new THREE.Vector3(114, 0, -152),
        new THREE.Vector3(28, 0, -134),
        new THREE.Vector3(-4, 0, -76),
      ];
    case 'apex-international':
    default:
      // Balanced FIA Grand Prix circuit
      return [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(0, 0, 94),
        new THREE.Vector3(18, 0, 164),
        new THREE.Vector3(78, 0, 198),
        new THREE.Vector3(148, 0, 176),
        new THREE.Vector3(182, 0, 114),
        new THREE.Vector3(158, 0, 44),
        new THREE.Vector3(190, 0, -28),
        new THREE.Vector3(168, 0, -106),
        new THREE.Vector3(96, 0, -138),
        new THREE.Vector3(26, 0, -126),
        new THREE.Vector3(-4, 0, -74),
      ];
  }
}

function buildStripGeometry(
  curve: THREE.CatmullRomCurve3,
  samples: number,
  leftOffset: number,
  rightOffset: number,
  yHeight: number,
  vRepeat: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);

  for (let i = 0; i <= samples; i++) {
    const t = (i % samples) / samples;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const pL = p.clone().addScaledVector(right, leftOffset);
    const pR = p.clone().addScaledVector(right, rightOffset);

    positions.push(pL.x, yHeight, pL.z, pR.x, yHeight, pR.z);
    normals.push(0, 1, 0, 0, 1, 0);
    const v = (i / samples) * vRepeat;
    uvs.push(0, v, 1, v);
  }

  for (let i = 0; i < samples; i++) {
    const a = i * 2;
    const b = a + 1;
    const c = a + 2;
    const d = a + 3;
    // Upward-facing (+Y) counter-clockwise winding so PBR road & curbs render crisply from above
    indices.push(a, b, c);
    indices.push(b, d, c);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  return geo;
}

function buildExtrudedBarrierRibbon(
  curve: THREE.CatmullRomCurve3,
  samples: number,
  lateralOffset: number,
  height: number,
  thickness: number
): THREE.BufferGeometry {
  const positions: number[] = [];
  const indices: number[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const halfT = thickness * 0.5;

  for (let i = 0; i <= samples; i++) {
    const t = (i % samples) / samples;
    const p = curve.getPointAt(t);
    const tangent = curve.getTangentAt(t).normalize();
    const right = new THREE.Vector3().crossVectors(tangent, up).normalize();

    const cIn = p.clone().addScaledVector(right, lateralOffset - halfT);
    const cOut = p.clone().addScaledVector(right, lateralOffset + halfT);

    positions.push(
      cIn.x, 0, cIn.z,
      cIn.x, height, cIn.z,
      cOut.x, height, cOut.z,
      cOut.x, 0, cOut.z
    );
  }

  for (let i = 0; i < samples; i++) {
    const a = i * 4;
    const b = (i + 1) * 4;
    // Inner face
    indices.push(a + 0, a + 1, b + 1, a + 0, b + 1, b + 0);
    // Top face
    indices.push(a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
    // Outer face
    indices.push(a + 2, a + 3, b + 3, a + 2, b + 3, b + 2);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper to check minimum distance from a candidate (x, z) to sampled road points
 * so buildings, mountains, trees, and rocks never intersect the racing surface.
 */
function isClearOfRoad(
  x: number,
  z: number,
  roadSamples: THREE.Vector3[],
  minDist: number
): boolean {
  const minSq = minDist * minDist;
  for (let i = 0; i < roadSamples.length; i++) {
    const dx = x - roadSamples[i].x;
    const dz = z - roadSamples[i].z;
    if (dx * dx + dz * dz < minSq) return false;
  }
  return true;
}

function seededRandom(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function buildRaceTrack(
  maxAnisotropy = 4,
  trackId: TrackId = 'apex-international',
  sceneryScale = 1.0
): BuiltTrack {
  const group = new THREE.Group();
  const trackSpec = TRACK_MAP[trackId] || TRACK_MAP['apex-international'];
  const roadWidth = trackId === 'desert-highway' ? 17.5 : trackId === 'mountain-road' ? 15.6 : 16.4;
  const halfRoad = roadWidth * 0.5;
  const controlPoints = createTrackControlPoints(trackId);
  const curve = new THREE.CatmullRomCurve3(controlPoints, true, 'catmullrom', 0.45);
  const totalLength = curve.getLength();
  const samples = 240;

  const ownedTextures: THREE.Texture[] = [];
  const lampLightAnchors: THREE.Vector3[] = [];
  const roadSamples: THREE.Vector3[] = [];
  for (let i = 0; i < 120; i++) {
    roadSamples.push(curve.getPointAt(i / 120));
  }

  // ==========================================================================
  // 1. Main Road Surface (MeshPhysicalMaterial supporting dry/wet clearcoat!)
  // ==========================================================================
  const asphaltTex = createAsphaltTextures(trackId, maxAnisotropy);
  ownedTextures.push(asphaltTex.map, asphaltTex.bumpMap, asphaltTex.roughnessMap);

  const roadMaterial = new THREE.MeshPhysicalMaterial({
    color: 0xffffff,
    map: asphaltTex.map,
    bumpMap: asphaltTex.bumpMap,
    bumpScale: 0.035,
    roughnessMap: asphaltTex.roughnessMap,
    roughness: trackId === 'night-city' ? 0.34 : 0.84,
    metalness: trackId === 'night-city' ? 0.14 : 0.04,
    clearcoat: trackId === 'night-city' ? 0.72 : 0.04,
    clearcoatRoughness: trackId === 'night-city' ? 0.14 : 0.6,
    envMapIntensity: trackId === 'night-city' ? 1.35 : 0.65,
  });

  const roadGeo = buildStripGeometry(curve, samples, -halfRoad, halfRoad, 0.05, totalLength / 14);
  const roadMesh = new THREE.Mesh(roadGeo, roadMaterial);
  roadMesh.receiveShadow = true;
  group.add(roadMesh);

  // ==========================================================================
  // 2. Track Shoulders / Curbs / Sidewalks
  // ==========================================================================
  const curbStyle =
    trackId === 'modern-city' || trackId === 'night-city'
      ? 'city'
      : trackId === 'coastal-speedring'
        ? 'coastal'
        : 'circuit';
  const curbTex = createCurbTexture(curbStyle);
  ownedTextures.push(curbTex);

  const curbMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: curbTex,
    roughness: 0.72,
    metalness: 0.06,
  });

  if (trackId !== 'desert-highway' && trackId !== 'mountain-road') {
    const curbW = trackId === 'modern-city' || trackId === 'night-city' ? 0.75 : 1.05;
    const leftCurbGeo = buildStripGeometry(curve, samples, -halfRoad - curbW, -halfRoad, 0.068, totalLength / 7);
    const rightCurbGeo = buildStripGeometry(curve, samples, halfRoad, halfRoad + curbW, 0.068, totalLength / 7);
    const lCurb = new THREE.Mesh(leftCurbGeo, curbMat);
    const rCurb = new THREE.Mesh(rightCurbGeo, curbMat);
    lCurb.receiveShadow = true;
    rCurb.receiveShadow = true;
    group.add(lCurb, rCurb);
  }

  // Runoff apron / urban sidewalk / gravel shoulder
  const runoffColor =
    trackId === 'modern-city'
      ? 0x868c94
      : trackId === 'night-city'
        ? 0x2a313d
        : trackId === 'desert-highway'
          ? 0xb5855a
          : trackId === 'mountain-road'
            ? 0x62676d
            : trackId === 'coastal-speedring'
              ? 0x9b8d72
              : 0x5c6158;
  const runoffMat = new THREE.MeshStandardMaterial({
    color: runoffColor,
    roughness: 0.92,
    metalness: 0.03,
  });
  const runoffInner = trackId === 'modern-city' || trackId === 'night-city' ? halfRoad + 0.75 : halfRoad + 1.05;
  const runoffOuter = trackId === 'modern-city' || trackId === 'night-city' ? halfRoad + 5.8 : halfRoad + 4.4;
  const runoffLeft = new THREE.Mesh(
    buildStripGeometry(curve, samples, -runoffOuter, -runoffInner, 0.025, 1),
    runoffMat
  );
  const runoffRight = new THREE.Mesh(
    buildStripGeometry(curve, samples, runoffInner, runoffOuter, 0.025, 1),
    runoffMat
  );
  runoffLeft.receiveShadow = true;
  runoffRight.receiveShadow = true;
  group.add(runoffLeft, runoffRight);

  // ==========================================================================
  // 3. Barriers (Armco Steel, Concrete City Jersey Barriers, or Alpine Guardrails)
  // ==========================================================================
  const isCity = trackId === 'modern-city' || trackId === 'night-city';
  const barrierOffset = isCity ? halfRoad + 1.15 : trackId === 'desert-highway' ? halfRoad + 3.2 : halfRoad + 1.9;
  const barrierHeight = isCity ? 1.12 : trackId === 'mountain-road' ? 0.85 : 0.98;
  const barrierMat = new THREE.MeshStandardMaterial({
    color: isCity
      ? trackId === 'night-city'
        ? 0x5a6270
        : 0xc2c5ca
      : trackId === 'mountain-road' || trackId === 'apex-international'
        ? 0xb8c0c9
        : 0xc5b8a4,
    roughness: isCity ? 0.84 : 0.42,
    metalness: isCity ? 0.06 : 0.62,
  });

  if (trackId !== 'desert-highway') {
    const leftBarrier = new THREE.Mesh(
      buildExtrudedBarrierRibbon(curve, 180, -barrierOffset, barrierHeight, isCity ? 0.52 : 0.28),
      barrierMat
    );
    const rightBarrier = new THREE.Mesh(
      buildExtrudedBarrierRibbon(curve, 180, barrierOffset, barrierHeight, isCity ? 0.52 : 0.28),
      barrierMat
    );
    leftBarrier.castShadow = true;
    rightBarrier.castShadow = true;
    leftBarrier.receiveShadow = true;
    rightBarrier.receiveShadow = true;
    group.add(leftBarrier, rightBarrier);
  }

  // ==========================================================================
  // 4. Ground Terrain Plane (Biome-Matched Procedural Texture)
  // ==========================================================================
  const groundTex = createTerrainTexture(trackId, maxAnisotropy);
  ownedTextures.push(groundTex);
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: groundTex,
    roughness: 0.96,
    metalness: 0.02,
  });
  const groundPlane = new THREE.Mesh(new THREE.PlaneGeometry(1800, 1800), groundMat);
  groundPlane.rotation.x = -Math.PI / 2;
  groundPlane.position.set(105, -0.04, 25);
  groundPlane.receiveShadow = true;
  group.add(groundPlane);

  // ==========================================================================
  // 5. Start/Finish Line + Realistic Overhead Gantry
  // ==========================================================================
  const finishTex = createFinishLineTexture();
  ownedTextures.push(finishTex);
  const finishMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: finishTex,
    roughness: 0.65,
  });
  const startPose = curve.getPointAt(0);
  const startTan = curve.getTangentAt(0).normalize();
  const startYaw = Math.atan2(startTan.x, startTan.z);

  const finishMesh = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth - 0.6, 3.0), finishMat);
  finishMesh.rotation.x = -Math.PI / 2;
  finishMesh.rotation.z = -startYaw;
  finishMesh.position.set(startPose.x, 0.072, startPose.z);
  group.add(finishMesh);

  // Architectural Steel Start/Finish Gantry
  const gantryGroup = new THREE.Group();
  gantryGroup.position.set(startPose.x, 0, startPose.z);
  gantryGroup.rotation.y = startYaw;

  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x262b34,
    metalness: 0.72,
    roughness: 0.34,
  });
  const pillarSpan = halfRoad + 2.4;
  for (const side of [-1, 1]) {
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.6, 0.95), steelMat);
    pillar.position.set(side * pillarSpan, 4.3, 0);
    pillar.castShadow = true;
    gantryGroup.add(pillar);
  }
  const truss = new THREE.Mesh(new THREE.BoxGeometry(pillarSpan * 2 + 1.2, 1.55, 1.15), steelMat);
  truss.position.set(0, 7.9, 0);
  truss.castShadow = true;
  gantryGroup.add(truss);

  const bannerTex = createGantryBannerTexture(trackSpec.name);
  ownedTextures.push(bannerTex);
  const bannerMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: bannerTex,
    emissive: trackSpec.isNight ? 0xffffff : 0x000000,
    ...(trackSpec.isNight ? { emissiveMap: bannerTex } : {}),
    emissiveIntensity: trackSpec.isNight ? 0.55 : 0,
    roughness: 0.4,
  });
  const bannerFront = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 1.2, 1.32), bannerMat);
  bannerFront.position.set(0, 7.9, -0.6);
  bannerFront.rotation.y = Math.PI;
  const bannerBack = new THREE.Mesh(new THREE.PlaneGeometry(roadWidth + 1.2, 1.32), bannerMat);
  bannerBack.position.set(0, 7.9, 0.6);
  gantryGroup.add(bannerFront, bannerBack);

  // 5 FIA Start Lights on Gantry (individually controllable for 3-2-1-GO!)
  const lightBox = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.62, 0.34), steelMat);
  lightBox.position.set(0, 6.72, -0.58);
  gantryGroup.add(lightBox);
  const startLightMats: THREE.MeshStandardMaterial[] = [];
  for (let i = -2; i <= 2; i++) {
    const lMat = new THREE.MeshStandardMaterial({
      color: 0x3b1515,
      emissive: 0x000000,
      emissiveIntensity: 0,
      roughness: 0.25,
    });
    startLightMats.push(lMat);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.12, 12), lMat);
    lamp.rotation.x = Math.PI / 2;
    lamp.position.set(i * 0.78, 6.72, -0.74);
    gantryGroup.add(lamp);
  }
  const setCountdownLights = (stage: 'off' | '3' | '2' | '1' | 'go') => {
    startLightMats.forEach((m, idx) => {
      if (stage === 'off') {
        m.color.setHex(0x2a1414);
        m.emissive.setHex(0x000000);
        m.emissiveIntensity = 0;
      } else if (stage === 'go') {
        m.color.setHex(0x22c55e);
        m.emissive.setHex(0x22c55e);
        m.emissiveIntensity = 2.6;
      } else {
        const litCount = stage === '3' ? 2 : stage === '2' ? 4 : 5;
        const lit = idx < litCount;
        m.color.setHex(lit ? 0xef4444 : 0x2a1414);
        m.emissive.setHex(lit ? 0xef4444 : 0x000000);
        m.emissiveIntensity = lit ? 2.4 : 0;
      }
    });
  };
  group.add(gantryGroup);

  // ==========================================================================
  // 6. Environment-Specific Landmarks & Instanced Realistic Scenery
  // ==========================================================================
  const rand = seededRandom(7731 + trackId.length * 919);
  const dummy = new THREE.Object3D();
  const upVec = new THREE.Vector3(0, 1, 0);

  // Shared helper: Natural Layered Organic Woodland Trees (never basic low-poly cones)
  const addInstancedEvergreenForest = (
    count: number,
    minClearance: number,
    tintColors: number[],
    scaleRange: [number, number]
  ) => {
    const actualCount = Math.max(24, Math.round(count * sceneryScale));
    const trunkGeo = new THREE.CylinderGeometry(0.24, 0.42, 4.2, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x423326, roughness: 0.95 });
    const lowerGeo = new THREE.DodecahedronGeometry(2.55, 1);
    const upperGeo = new THREE.DodecahedronGeometry(1.95, 1);
    const foliageMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.9,
      metalness: 0.02,
    });

    const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, actualCount);
    const lowers = new THREE.InstancedMesh(lowerGeo, foliageMat, actualCount);
    const uppers = new THREE.InstancedMesh(upperGeo, foliageMat, actualCount);
    lowers.castShadow = true;

    let placed = 0;
    let attempts = 0;
    const tmpColor = new THREE.Color();
    while (placed < actualCount && attempts < actualCount * 8) {
      attempts++;
      const x = -140 + rand() * 520;
      const z = -260 + rand() * 580;
      if (!isClearOfRoad(x, z, roadSamples, minClearance)) continue;

      const s = scaleRange[0] + rand() * (scaleRange[1] - scaleRange[0]);
      const rotY = rand() * Math.PI * 2;

      dummy.position.set(x, 2.0 * s, z);
      dummy.rotation.set(0, rotY, 0);
      dummy.scale.set(s, s, s);
      dummy.updateMatrix();
      trunks.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x, 5.1 * s, z);
      dummy.scale.set(s * 1.05, s * 0.92, s * 1.05);
      dummy.updateMatrix();
      lowers.setMatrixAt(placed, dummy.matrix);

      dummy.position.set(x + Math.cos(rotY) * 0.55 * s, 7.2 * s, z + Math.sin(rotY) * 0.55 * s);
      dummy.scale.set(s * 0.88, s * 0.95, s * 0.88);
      dummy.updateMatrix();
      uppers.setMatrixAt(placed, dummy.matrix);

      tmpColor.setHex(tintColors[Math.floor(rand() * tintColors.length)]);
      lowers.setColorAt(placed, tmpColor);
      uppers.setColorAt(placed, tmpColor.clone().multiplyScalar(1.12));
      placed++;
    }
    trunks.count = placed;
    lowers.count = placed;
    uppers.count = placed;
    trunks.instanceMatrix.needsUpdate = true;
    lowers.instanceMatrix.needsUpdate = true;
    uppers.instanceMatrix.needsUpdate = true;
    if (lowers.instanceColor) lowers.instanceColor.needsUpdate = true;
    if (uppers.instanceColor) uppers.instanceColor.needsUpdate = true;
    group.add(trunks, lowers, uppers);
  };

  // Shared helper: Realistic Trackside Streetlamps (with optional emissive glow & night anchors)
  const addTracksideStreetlamps = (stepSamples: number, isNight: boolean, bothSides = true) => {
    const poleMat = new THREE.MeshStandardMaterial({ color: 0x3b424d, metalness: 0.72, roughness: 0.36 });
    const lampMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0xfff3d4 : 0xdbe3ec,
      emissive: isNight ? 0xffd28a : 0x000000,
      emissiveIntensity: isNight ? 3.2 : 0,
      roughness: 0.2,
    });
    const haloMat = isNight
      ? new THREE.MeshBasicMaterial({
          color: 0xffd591,
          transparent: true,
          opacity: 0.14,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      : null;

    const poleGeo = new THREE.CylinderGeometry(0.11, 0.16, 9.2, 8);
    const armGeo = new THREE.BoxGeometry(2.6, 0.14, 0.16);
    const headGeo = new THREE.BoxGeometry(0.85, 0.14, 0.34);
    const haloGeo = isNight ? new THREE.CircleGeometry(4.4, 16) : null;

    const positions: Array<{ pos: THREE.Vector3; yaw: number; side: number }> = [];
    for (let i = 0; i < samples; i += stepSamples) {
      const t = i / samples;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      const yaw = Math.atan2(tan.x, tan.z);

      const sides = bothSides ? [-1, 1] : [1];
      for (const side of sides) {
        const lp = p.clone().addScaledVector(right, side * (halfRoad + 2.4));
        positions.push({ pos: lp, yaw, side });
        if (isNight && side === 1 && lampLightAnchors.length < 18) {
          lampLightAnchors.push(p.clone().addScaledVector(right, side * (halfRoad - 1.2)).setY(7.8));
        }
      }
    }

    const poles = new THREE.InstancedMesh(poleGeo, poleMat, positions.length);
    const arms = new THREE.InstancedMesh(armGeo, poleMat, positions.length);
    const heads = new THREE.InstancedMesh(headGeo, lampMat, positions.length);
    const halos = isNight && haloGeo && haloMat
      ? new THREE.InstancedMesh(haloGeo, haloMat, positions.length)
      : null;

    positions.forEach((item, idx) => {
      dummy.position.set(item.pos.x, 4.6, item.pos.z);
      dummy.rotation.set(0, item.yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      poles.setMatrixAt(idx, dummy.matrix);

      const armShift = -item.side * 1.15;
      const rx = Math.cos(item.yaw) * armShift;
      const rz = -Math.sin(item.yaw) * armShift;
      dummy.position.set(item.pos.x + rx, 9.1, item.pos.z + rz);
      dummy.updateMatrix();
      arms.setMatrixAt(idx, dummy.matrix);

      const headShift = -item.side * 2.15;
      const hx = Math.cos(item.yaw) * headShift;
      const hz = -Math.sin(item.yaw) * headShift;
      dummy.position.set(item.pos.x + hx, 8.95, item.pos.z + hz);
      dummy.updateMatrix();
      heads.setMatrixAt(idx, dummy.matrix);

      if (halos) {
        dummy.position.set(item.pos.x + hx, 0.085, item.pos.z + hz);
        dummy.rotation.set(-Math.PI / 2, 0, 0);
        dummy.updateMatrix();
        halos.setMatrixAt(idx, dummy.matrix);
      }
    });

    poles.instanceMatrix.needsUpdate = true;
    arms.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    group.add(poles, arms, heads);
    if (halos) {
      halos.instanceMatrix.needsUpdate = true;
      group.add(halos);
    }
  };

  // ==========================================================================
  // MAP-SPECIFIC REAL-WORLD ARCHITECTURE & LANDMARKS
  // ==========================================================================
  if (trackId === 'apex-international') {
    // 1. Professional Racing Circuit: Grandstands, Pit Complex, Race Control Tower, Hills & Pines
    const concreteMat = new THREE.MeshStandardMaterial({ color: 0xc2c7cf, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x262c36, metalness: 0.55, roughness: 0.38 });
    const accentMat = new THREE.MeshStandardMaterial({ color: 0xff6b2c, roughness: 0.45 });
    const glassTowerMat = new THREE.MeshPhysicalMaterial({
      color: 0x1a3048,
      metalness: 0.35,
      roughness: 0.08,
      clearcoat: 1.0,
    });

    // Multi-tier Grandstands along Main Straight
    const buildGrandstand = (x: number, z: number, rotY: number, length: number) => {
      const g = new THREE.Group();
      g.position.set(x, 0, z);
      g.rotation.y = rotY;
      for (let tier = 0; tier < 5; tier++) {
        const step = new THREE.Mesh(
          new THREE.BoxGeometry(length, 0.9, 2.0),
          tier % 2 === 0 ? concreteMat : roofMat
        );
        step.position.set(0, 0.45 + tier * 0.9, -tier * 1.45);
        step.castShadow = true;
        step.receiveShadow = true;
        g.add(step);
      }
      const roof = new THREE.Mesh(new THREE.BoxGeometry(length + 2, 0.42, 9.5), roofMat);
      roof.position.set(0, 8.6, -2.5);
      roof.rotation.x = 0.09;
      roof.castShadow = true;
      g.add(roof);

      // Rear concrete fascia wall & vertical steel cantilever columns anchoring the roof cleanly
      const backWall = new THREE.Mesh(new THREE.BoxGeometry(length, 8.4, 0.65), concreteMat);
      backWall.position.set(0, 4.2, -6.7);
      backWall.castShadow = true;
      g.add(backWall);

      const colCount = Math.max(4, Math.floor(length / 10));
      for (let c = 0; c < colCount; c++) {
        const cx = -length * 0.45 + (c / Math.max(1, colCount - 1)) * length * 0.9;
        const col = new THREE.Mesh(new THREE.BoxGeometry(0.42, 8.6, 0.48), steelMat);
        col.position.set(cx, 4.3, -6.2);
        g.add(col);
      }

      const trim = new THREE.Mesh(new THREE.BoxGeometry(length + 2.1, 0.36, 0.34), accentMat);
      trim.position.set(0, 8.2, 2.2);
      g.add(trim);
      return g;
    };

    group.add(buildGrandstand(-23, 30, Math.PI / 2, 54));
    group.add(buildGrandstand(-23, -34, Math.PI / 2, 42));
    group.add(buildGrandstand(122, 214, Math.PI, 44));

    // Pit Lane Garage Complex + Glass Race Control Tower (tall landmark visible on load!)
    const pitBuilding = new THREE.Mesh(new THREE.BoxGeometry(11, 6.4, 68), concreteMat);
    pitBuilding.position.set(22, 3.2, 18);
    pitBuilding.castShadow = true;
    pitBuilding.receiveShadow = true;
    group.add(pitBuilding);

    const pitFascia = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.65, 68.4), accentMat);
    pitFascia.position.set(22, 6.2, 18);
    group.add(pitFascia);

    // Tall Race Control Tower
    const towerCore = new THREE.Mesh(new THREE.BoxGeometry(9.5, 22, 9.5), concreteMat);
    towerCore.position.set(24, 11, -18);
    towerCore.castShadow = true;
    group.add(towerCore);

    const towerGlass = new THREE.Mesh(new THREE.BoxGeometry(11.6, 5.2, 11.6), glassTowerMat);
    towerGlass.position.set(24, 18.8, -18);
    group.add(towerGlass);

    const towerCap = new THREE.Mesh(new THREE.BoxGeometry(12.2, 0.75, 12.2), accentMat);
    towerCap.position.set(24, 21.8, -18);
    group.add(towerCap);

    // Distant sculpted rolling parkland hills
    const hillMat = new THREE.MeshStandardMaterial({ color: 0x3b4d3a, roughness: 0.96 });
    const hillSpecs: Array<[number, number, number, number]> = [
      [-140, 210, 95, 28],
      [110, 340, 125, 34],
      [330, 160, 115, 32],
      [320, -160, 130, 36],
      [-120, -240, 110, 28],
    ];
    for (const [hx, hz, rad, hh] of hillSpecs) {
      const hill = new THREE.Mesh(new THREE.SphereGeometry(rad, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.5), hillMat);
      hill.scale.set(1.25, hh / rad, 1.1);
      hill.position.set(hx, -2, hz);
      group.add(hill);
    }

    addInstancedEvergreenForest(150, halfRoad + 14, [0x29442b, 0x325233, 0x243b27, 0x3d5c3a], [0.85, 1.45]);
  } else if (trackId === 'modern-city' || trackId === 'night-city') {
    // 2 & 6. Modern City Circuit (Day) & Night City Circuit (Illuminated Skyline)
    const isNight = trackId === 'night-city';
    const facadeMats: THREE.MeshStandardMaterial[] = ([0, 1, 2] as const).map((variant) => {
      const texSet = createSkyscraperFacadeTextures(isNight, variant);
      ownedTextures.push(texSet.map);
      if (texSet.emissiveMap) ownedTextures.push(texSet.emissiveMap);
      return new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: texSet.map,
        emissive: isNight ? 0xffffff : 0x000000,
        ...(isNight && texSet.emissiveMap ? { emissiveMap: texSet.emissiveMap } : {}),
        emissiveIntensity: isNight ? 1.25 : 0,
        roughness: isNight ? 0.28 : 0.34,
        metalness: isNight ? 0.52 : 0.42,
      });
    });

    const roofMechMat = new THREE.MeshStandardMaterial({
      color: isNight ? 0x1b222e : 0x676f7a,
      roughness: 0.72,
      metalness: 0.35,
    });
    const beaconRedMat = new THREE.MeshStandardMaterial({
      color: 0xef4444,
      emissive: 0xef4444,
      emissiveIntensity: isNight ? 3.0 : 0.6,
    });

    // Hero Landmark Skyscrapers framing the starting straight & Turn 1 vista (matches Ref Image 2!)
    const heroTowers: Array<{ x: number; z: number; w: number; d: number; h: number; v: 0 | 1 | 2 }> = [
      { x: -34, z: 48, w: 22, d: 24, h: 78, v: 0 },
      { x: 34, z: 62, w: 24, d: 22, h: 92, v: 1 },
      { x: -36, z: 118, w: 26, d: 24, h: 108, v: 2 },
      { x: 42, z: 132, w: 20, d: 24, h: 84, v: 0 },
      { x: 96, z: 142, w: 26, d: 26, h: 118, v: 1 },
      { x: 148, z: 248, w: 30, d: 24, h: 96, v: 0 },
      { x: 244, z: 120, w: 28, d: 28, h: 102, v: 2 },
      { x: 110, z: 46, w: 28, d: 28, h: 126, v: 1 }, // Central financial tower visible across infield!
      { x: 86, z: -48, w: 24, d: 24, h: 94, v: 0 },
      { x: -36, z: -32, w: 22, d: 26, h: 72, v: 2 },
    ];

    for (const ht of heroTowers) {
      const mat = facadeMats[ht.v];
      const base = new THREE.Mesh(new THREE.BoxGeometry(ht.w, ht.h, ht.d), mat);
      base.position.set(ht.x, ht.h * 0.5, ht.z);
      base.castShadow = !isNight;
      base.receiveShadow = true;
      group.add(base);

      // Architectural setback crown + mechanical penthouse
      const crownH = ht.h * 0.16;
      const crown = new THREE.Mesh(
        new THREE.BoxGeometry(ht.w * 0.72, crownH, ht.d * 0.72),
        mat
      );
      crown.position.set(ht.x, ht.h + crownH * 0.5, ht.z);
      group.add(crown);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(ht.w * 0.45, 3.2, ht.d * 0.45), roofMechMat);
      cap.position.set(ht.x, ht.h + crownH + 1.6, ht.z);
      group.add(cap);

      if (isNight) {
        const spire = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.35, 10, 6), roofMechMat);
        spire.position.set(ht.x, ht.h + crownH + 8, ht.z);
        group.add(spire);
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.55, 8, 8), beaconRedMat);
        beacon.position.set(ht.x, ht.h + crownH + 13.2, ht.z);
        group.add(beacon);
      }
    }

    // Dense Instanced City Skyline (3 architectural facade variants)
    const perVariant = Math.max(18, Math.round(36 * sceneryScale));
    const unitBox = new THREE.BoxGeometry(1, 1, 1);
    for (let v = 0; v < 3; v++) {
      const inst = new THREE.InstancedMesh(unitBox, facadeMats[v], perVariant);
      inst.receiveShadow = true;
      let count = 0;
      let tries = 0;
      while (count < perVariant && tries < perVariant * 10) {
        tries++;
        const x = -150 + rand() * 510;
        const z = -250 + rand() * 580;
        if (!isClearOfRoad(x, z, roadSamples, halfRoad + 18)) continue;
        // Don't overlap hero towers
        if (heroTowers.some((h) => Math.hypot(h.x - x, h.z - z) < 26)) continue;

        const w = 14 + rand() * 18;
        const d = 14 + rand() * 18;
        const h = 24 + rand() * 78;
        dummy.position.set(x, h * 0.5, z);
        dummy.rotation.set(0, Math.floor(rand() * 4) * (Math.PI / 2), 0);
        dummy.scale.set(w, h, d);
        dummy.updateMatrix();
        inst.setMatrixAt(count, dummy.matrix);
        count++;
      }
      inst.count = count;
      inst.instanceMatrix.needsUpdate = true;
      group.add(inst);
    }

    // Modern City Trackside Circuit Banners / Flags (original TYPE RUSH colors, matching Ref Image 2 feel!)
    const flagBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.55 });
    const flagOrangeMat = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.55 });
    const flagPoleMat = new THREE.MeshStandardMaterial({ color: 0x262b34, metalness: 0.7 });
    const flagPoleGeo = new THREE.CylinderGeometry(0.05, 0.06, 4.4, 6);
    const flagBladeGeo = new THREE.BoxGeometry(0.06, 2.8, 0.82);

    const flagCount = 26;
    const flagPoles = new THREE.InstancedMesh(flagPoleGeo, flagPoleMat, flagCount);
    const flagBladesA = new THREE.InstancedMesh(flagBladeGeo, flagBlueMat, Math.ceil(flagCount / 2));
    const flagBladesB = new THREE.InstancedMesh(flagBladeGeo, flagOrangeMat, Math.floor(flagCount / 2));
    let idxA = 0;
    let idxB = 0;
    for (let i = 0; i < flagCount; i++) {
      const t = (i + 0.3) / flagCount;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const fp = p.clone().addScaledVector(right, side * (halfRoad + 1.45));
      const yaw = Math.atan2(tan.x, tan.z);

      dummy.position.set(fp.x, 2.2, fp.z);
      dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      flagPoles.setMatrixAt(i, dummy.matrix);

      dummy.position.set(fp.x, 2.9, fp.z);
      dummy.updateMatrix();
      if (i % 2 === 0 && idxA < flagBladesA.count) {
        flagBladesA.setMatrixAt(idxA++, dummy.matrix);
      } else if (idxB < flagBladesB.count) {
        flagBladesB.setMatrixAt(idxB++, dummy.matrix);
      }
    }
    flagPoles.instanceMatrix.needsUpdate = true;
    flagBladesA.instanceMatrix.needsUpdate = true;
    flagBladesB.instanceMatrix.needsUpdate = true;
    group.add(flagPoles, flagBladesA, flagBladesB);

    // Architectural Steel/Glass Overhead City Skybridge across back straight
    const bridgePose = curve.getPointAt(0.45);
    const bridgeTan = curve.getTangentAt(0.45).normalize();
    const bridgeGroup = new THREE.Group();
    bridgeGroup.position.set(bridgePose.x, 0, bridgePose.z);
    bridgeGroup.rotation.y = Math.atan2(bridgeTan.x, bridgeTan.z);
    const skySpan = new THREE.Mesh(
      new THREE.BoxGeometry(roadWidth + 14, 3.6, 5.2),
      new THREE.MeshPhysicalMaterial({
        color: isNight ? 0x1d3557 : 0x567b9c,
        emissive: isNight ? 0x254975 : 0x000000,
        emissiveIntensity: isNight ? 0.65 : 0,
        metalness: 0.4,
        roughness: 0.14,
      })
    );
    skySpan.position.set(0, 9.5, 0);
    bridgeGroup.add(skySpan);
    for (const s of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(2.4, 11.4, 3.8), roofMechMat);
      col.position.set(s * (halfRoad + 6.5), 5.7, 0);
      bridgeGroup.add(col);
    }
    group.add(bridgeGroup);

    // Streetlamps all around the city circuit (lit at night!)
    addTracksideStreetlamps(12, isNight, true);

    // Night bayfront water sheen on far edge
    if (isNight) {
      const waterTex = createWaterTexture();
      ownedTextures.push(waterTex);
      const bayMat = new THREE.MeshPhysicalMaterial({
        color: 0x0b1a2e,
        map: waterTex,
        roughness: 0.14,
        metalness: 0.35,
        clearcoat: 0.9,
      });
      const bay = new THREE.Mesh(new THREE.PlaneGeometry(700, 1400), bayMat);
      bay.rotation.x = -Math.PI / 2;
      bay.position.set(-410, 0.04, 40);
      group.add(bay);
    }
  } else if (trackId === 'mountain-road') {
    // 3. Mountain Racing Road: Towering Sculpted Granite Peaks, Snow Caps, Cliff Walls & Dense Alpine Pines
    const rockMat = new THREE.MeshStandardMaterial({
      color: 0x5d646d,
      roughness: 0.92,
      metalness: 0.05,
      flatShading: true,
    });
    const snowMat = new THREE.MeshStandardMaterial({
      color: 0xe6edf4,
      roughness: 0.78,
      metalness: 0.02,
      flatShading: true,
    });

    // Dramatic alpine mountain ring surrounding the valley pass
    const peakSpecs: Array<[number, number, number, number]> = [
      [-125, 165, 88, 128],
      [60, 320, 115, 165],
      [255, 250, 108, 152],
      [345, 75, 118, 174],
      [310, -145, 110, 148],
      [120, -290, 120, 162],
      [-115, -220, 96, 134],
      [-175, -15, 92, 118],
      [88, 35, 34, 46], // Infield alpine ridge landmark!
    ];

    for (const [mx, mz, rad, mh] of peakSpecs) {
      const peak = new THREE.Mesh(new THREE.ConeGeometry(rad, mh, 7), rockMat);
      peak.position.set(mx, mh * 0.46, mz);
      peak.rotation.y = rand() * Math.PI;
      group.add(peak);

      if (mh > 95) {
        const capH = mh * 0.34;
        const cap = new THREE.Mesh(new THREE.ConeGeometry(rad * 0.34, capH, 7), snowMat);
        cap.position.set(mx, mh * 0.96 - capH * 0.5, mz);
        cap.rotation.y = peak.rotation.y;
        group.add(cap);
      }
    }

    // Instanced granite roadside boulders
    const rockCount = Math.max(20, Math.round(55 * sceneryScale));
    const boulderGeo = new THREE.DodecahedronGeometry(2.2, 0);
    const boulders = new THREE.InstancedMesh(boulderGeo, rockMat, rockCount);
    let bPlaced = 0;
    let bTries = 0;
    while (bPlaced < rockCount && bTries < rockCount * 8) {
      bTries++;
      const x = -110 + rand() * 440;
      const z = -220 + rand() * 480;
      if (!isClearOfRoad(x, z, roadSamples, halfRoad + 7.5)) continue;
      const sx = 0.7 + rand() * 2.1;
      const sy = 0.5 + rand() * 1.4;
      const sz = 0.7 + rand() * 2.0;
      dummy.position.set(x, sy * 0.9, z);
      dummy.rotation.set(rand(), rand() * Math.PI, rand());
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      boulders.setMatrixAt(bPlaced++, dummy.matrix);
    }
    boulders.count = bPlaced;
    boulders.instanceMatrix.needsUpdate = true;
    group.add(boulders);

    // Dense alpine pine forests
    addInstancedEvergreenForest(220, halfRoad + 11, [0x1f3a29, 0x264731, 0x1b3224, 0x2e5339], [0.95, 1.75]);
  } else if (trackId === 'coastal-speedring') {
    // 4. Coastal Highway: Ocean Bay, Cable-Stayed Viaduct Bridge, Cliffs & Mediterranean Trees
    const waterTex = createWaterTexture();
    ownedTextures.push(waterTex);
    const oceanMat = new THREE.MeshPhysicalMaterial({
      color: 0x1d5b86,
      map: waterTex,
      roughness: 0.16,
      metalness: 0.25,
      clearcoat: 0.85,
      clearcoatRoughness: 0.14,
    });
    const ocean = new THREE.Mesh(new THREE.PlaneGeometry(920, 1700), oceanMat);
    ocean.rotation.x = -Math.PI / 2;
    ocean.position.set(-472, 0.08, 45);
    group.add(ocean);

    // Dramatic Cable-Stayed Coastal Suspension Bridge along the opening bayfront straight!
    const pylonMat = new THREE.MeshStandardMaterial({ color: 0xd9d4c7, roughness: 0.72, metalness: 0.08 });
    const cableMat = new THREE.MeshStandardMaterial({ color: 0xd4dbe3, metalness: 0.78, roughness: 0.28 });

    for (const zPylon of [52, 118]) {
      const pylonGroup = new THREE.Group();
      pylonGroup.position.set(0, 0, zPylon);
      for (const side of [-1, 1]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(1.6, 36, 2.2), pylonMat);
        leg.position.set(side * (halfRoad + 2.8), 18, 0);
        leg.castShadow = true;
        pylonGroup.add(leg);

        // Stay-cables fanning down to bridge deck
        for (let k = 1; k <= 4; k++) {
          const spanZ = k * 7.5;
          for (const dir of [-1, 1]) {
            const pTop = new THREE.Vector3(side * (halfRoad + 2.6), 31 - k * 2.2, 0);
            const pBot = new THREE.Vector3(side * (halfRoad + 2.2), 1.4, dir * spanZ);
            const len = pTop.distanceTo(pBot);
            const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, len, 6), cableMat);
            cable.position.copy(pTop).add(pBot).multiplyScalar(0.5);
            cable.quaternion.setFromUnitVectors(
              new THREE.Vector3(0, 1, 0),
              pTop.clone().sub(pBot).normalize()
            );
            pylonGroup.add(cable);
          }
        }
      }
      // Upper A-frame bridge crossbeams
      const beamTop = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 7.2, 2.0, 2.0), pylonMat);
      beamTop.position.set(0, 32, 0);
      const beamMid = new THREE.Mesh(new THREE.BoxGeometry(roadWidth + 6.8, 1.5, 1.8), pylonMat);
      beamMid.position.set(0, 14, 0);
      pylonGroup.add(beamTop, beamMid);
      group.add(pylonGroup);
    }

    // Coastal limestone cliffs & headlands on inland side
    const cliffMat = new THREE.MeshStandardMaterial({ color: 0x9b8568, roughness: 0.9, flatShading: true });
    const cliffSpecs: Array<[number, number, number, number]> = [
      [340, 210, 95, 52],
      [365, -20, 110, 58],
      [285, -235, 102, 46],
      [115, 340, 105, 42],
    ];
    for (const [cx, cz, rad, ch] of cliffSpecs) {
      const cliff = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.65, rad, ch, 9), cliffMat);
      cliff.position.set(cx, ch * 0.45, cz);
      group.add(cliff);
    }

    addInstancedEvergreenForest(110, halfRoad + 14, [0x3d5c3a, 0x4f6d42, 0x2f4e32], [0.85, 1.4]);
    addTracksideStreetlamps(18, false, false);
  } else if (trackId === 'desert-highway') {
    // 5. Desert Highway: Sculpted Red Sandstone Mesas, Canyon Buttes, Boulders & Highway Signs
    const mesaBaseMat = new THREE.MeshStandardMaterial({
      color: 0xb6623c,
      roughness: 0.92,
      flatShading: true,
    });
    const mesaCapMat = new THREE.MeshStandardMaterial({
      color: 0xcf7c4f,
      roughness: 0.88,
      flatShading: true,
    });

    // Iconic flat-topped layered sandstone mesas & canyon monoliths
    const mesaSpecs: Array<[number, number, number, number]> = [
      [-115, 130, 62, 48],
      [75, 345, 96, 66],
      [345, 220, 88, 62],
      [360, -45, 94, 58],
      [275, -260, 82, 52],
      [-115, -185, 76, 46],
      [115, 48, 28, 32], // Infield sandstone monolith landmark!
    ];

    for (const [mx, mz, rad, mh] of mesaSpecs) {
      const lower = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.72, rad, mh * 0.62, 8), mesaBaseMat);
      lower.position.set(mx, mh * 0.3, mz);
      lower.rotation.y = rand() * Math.PI;
      group.add(lower);

      const upper = new THREE.Mesh(new THREE.CylinderGeometry(rad * 0.56, rad * 0.68, mh * 0.42, 8), mesaCapMat);
      upper.position.set(mx, mh * 0.78, mz);
      upper.rotation.y = lower.rotation.y + 0.25;
      group.add(upper);
    }

    // Highway reflective mile-marker posts along road edges
    const postMat = new THREE.MeshStandardMaterial({ color: 0xe6e8eb, roughness: 0.5 });
    const postGeo = new THREE.BoxGeometry(0.14, 1.05, 0.08);
    const postCount = 64;
    const posts = new THREE.InstancedMesh(postGeo, postMat, postCount);
    for (let i = 0; i < postCount; i++) {
      const t = i / postCount;
      const p = curve.getPointAt(t);
      const tan = curve.getTangentAt(t).normalize();
      const right = new THREE.Vector3().crossVectors(tan, upVec).normalize();
      const side = i % 2 === 0 ? -1 : 1;
      const pos = p.clone().addScaledVector(right, side * (halfRoad + 2.2));
      dummy.position.set(pos.x, 0.52, pos.z);
      dummy.rotation.set(0, Math.atan2(tan.x, tan.z), 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      posts.setMatrixAt(i, dummy.matrix);
    }
    posts.instanceMatrix.needsUpdate = true;
    group.add(posts);

    // Instanced desert boulders & scrub bushes
    const rockCount = Math.max(24, Math.round(70 * sceneryScale));
    const boulderGeo = new THREE.DodecahedronGeometry(1.9, 0);
    const boulders = new THREE.InstancedMesh(boulderGeo, mesaBaseMat, rockCount);
    let placed = 0;
    let tries = 0;
    while (placed < rockCount && tries < rockCount * 8) {
      tries++;
      const x = -140 + rand() * 520;
      const z = -240 + rand() * 560;
      if (!isClearOfRoad(x, z, roadSamples, halfRoad + 9)) continue;
      const s = 0.6 + rand() * 2.3;
      dummy.position.set(x, s * 0.55, z);
      dummy.rotation.set(rand(), rand() * Math.PI, rand());
      dummy.scale.set(s * 1.2, s * 0.75, s);
      dummy.updateMatrix();
      boulders.setMatrixAt(placed++, dummy.matrix);
    }
    boulders.count = placed;
    boulders.instanceMatrix.needsUpdate = true;
    group.add(boulders);
  }

  // ==========================================================================
  // 7. Track Pose Sampling Helper (Zero GC when `out` provided)
  // ==========================================================================
  const tmpUp = new THREE.Vector3(0, 1, 0);
  const tmpAheadTan = new THREE.Vector3();
  const getPoseAtDistance = (
    distanceM: number,
    laneOffset = 0,
    out?: TrackPose
  ): TrackPose => {
    const wrapped = ((distanceM % totalLength) + totalLength) % totalLength;
    const u = wrapped / totalLength;
    const uAhead = ((wrapped + 7.5) % totalLength) / totalLength;
    const pose: TrackPose = out ?? {
      position: new THREE.Vector3(),
      tangent: new THREE.Vector3(),
      right: new THREE.Vector3(),
      headingYaw: 0,
      curvature: 0,
    };
    curve.getPointAt(u, pose.position);
    curve.getTangentAt(u, pose.tangent).normalize();
    curve.getTangentAt(uAhead, tmpAheadTan).normalize();
    pose.right.crossVectors(pose.tangent, tmpUp).normalize();
    pose.position.addScaledVector(pose.right, laneOffset);
    pose.position.y = 0.055;
    pose.headingYaw = Math.atan2(pose.tangent.x, pose.tangent.z);
    // Signed curvature from tangent dot right
    pose.curvature = tmpAheadTan.dot(pose.right);
    return pose;
  };

  return {
    trackId,
    group,
    curve,
    roadWidth,
    totalLength,
    roadMaterial,
    lampLightAnchors,
    setCountdownLights,
    getPoseAtDistance,
    dispose() {
      for (const tex of ownedTextures) tex.dispose();
      group.traverse((obj) => {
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
