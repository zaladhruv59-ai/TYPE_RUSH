import * as THREE from 'three';
import type { TrackId } from '../types/game';

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generate realistic road asphalt albedo, micro-aggregate bump, and wet-patch roughness textures
 * customized for each of the 6 racing environments.
 */
export function createAsphaltTextures(
  trackId: TrackId,
  maxAnisotropy = 4
): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const size = 512;
  const rand = mulberry32(
    trackId === 'modern-city'
      ? 20261
      : trackId === 'mountain-road'
        ? 30371
        : trackId === 'desert-highway'
          ? 40481
          : trackId === 'night-city'
            ? 50591
            : 10151
  );

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = size;
  colorCanvas.height = size;
  const ctx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = size;
  bumpCanvas.height = size;
  const bctx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = size;
  roughCanvas.height = size;
  const rctx = roughCanvas.getContext('2d')!;

  // Base tarmac tone per environment
  const baseTone =
    trackId === 'night-city'
      ? '#1d2129'
      : trackId === 'desert-highway'
        ? '#3b3937'
        : trackId === 'modern-city'
          ? '#32363e'
          : trackId === 'mountain-road'
            ? '#2e333a'
            : '#2c3037';

  ctx.fillStyle = baseTone;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, size, size);

  // Roughness base (darker = glossier wet streaks, brighter = matte dry aggregate)
  rctx.fillStyle = trackId === 'night-city' ? '#686868' : '#c6c6c6';
  rctx.fillRect(0, 0, size, size);

  // Fine mineral stone aggregate speckles
  const imgData = ctx.getImageData(0, 0, size, size);
  const bumpData = bctx.getImageData(0, 0, size, size);
  const data = imgData.data;
  const bdata = bumpData.data;

  for (let i = 0; i < data.length; i += 4) {
    const n = (rand() - 0.5) * 28;
    const fine = (rand() - 0.5) * 14;
    data[i] = Math.max(12, Math.min(255, data[i] + n));
    data[i + 1] = Math.max(12, Math.min(255, data[i + 1] + n));
    data[i + 2] = Math.max(14, Math.min(255, data[i + 2] + n));

    const bVal = Math.max(0, Math.min(255, 128 + n * 1.9 + fine));
    bdata[i] = bVal;
    bdata[i + 1] = bVal;
    bdata[i + 2] = bVal;
  }
  ctx.putImageData(imgData, 0, 0);
  bctx.putImageData(bumpData, 0, 0);

  // Realistic tire rubber racing grooves + subtle longitudinal wear
  const grooveAlpha = trackId === 'apex-international' ? 0.22 : 0.14;
  for (const gx of [size * 0.28, size * 0.72]) {
    const g = ctx.createLinearGradient(gx - 54, 0, gx + 54, 0);
    g.addColorStop(0, 'rgba(10,12,16,0)');
    g.addColorStop(0.5, `rgba(10,12,16,${grooveAlpha})`);
    g.addColorStop(1, 'rgba(10,12,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(gx - 54, 0, 108, size);

    // Slightly smoother polished rubber track in roughness map
    const rg = rctx.createLinearGradient(gx - 48, 0, gx + 48, 0);
    rg.addColorStop(0, 'rgba(40,40,40,0)');
    rg.addColorStop(0.5, 'rgba(35,35,35,0.45)');
    rg.addColorStop(1, 'rgba(40,40,40,0)');
    rctx.fillStyle = rg;
    rctx.fillRect(gx - 48, 0, 96, size);
  }

  // Wet reflection patches on night-city or rain-ready roughness variation
  for (let p = 0; p < 18; p++) {
    const px = rand() * size;
    const py = rand() * size;
    const pr = 26 + rand() * 58;
    const pg = rctx.createRadialGradient(px, py, 4, px, py, pr);
    const wetAlpha = trackId === 'night-city' ? 0.55 : 0.16;
    pg.addColorStop(0, `rgba(18,18,18,${wetAlpha})`);
    pg.addColorStop(1, 'rgba(18,18,18,0)');
    rctx.fillStyle = pg;
    rctx.fillRect(px - pr, py - pr, pr * 2, pr * 2);
  }

  // Subtle desert dust drift along road edges
  if (trackId === 'desert-highway') {
    for (const edge of [0, size - 48]) {
      const dg = ctx.createLinearGradient(edge, 0, edge + 48, 0);
      dg.addColorStop(edge === 0 ? 0 : 1, 'rgba(196,154,108,0.45)');
      dg.addColorStop(edge === 0 ? 1 : 0, 'rgba(196,154,108,0)');
      ctx.fillStyle = dg;
      ctx.fillRect(edge, 0, 48, size);
    }
  }

  // Outer solid white road edge lines
  ctx.fillStyle = trackId === 'desert-highway' ? 'rgba(235, 228, 212, 0.82)' : 'rgba(238, 242, 248, 0.86)';
  ctx.fillRect(22, 0, 9, size);
  ctx.fillRect(size - 31, 0, 9, size);

  // Environment-authentic lane markings
  if (trackId === 'modern-city' || trackId === 'night-city') {
    // 3-lane urban boulevard dashed white lines + subtle yellow center median
    ctx.fillStyle = 'rgba(236, 240, 246, 0.65)';
    for (let y = 0; y < size; y += 96) {
      ctx.fillRect(size * 0.34 - 3, y, 6, 46);
      ctx.fillRect(size * 0.66 - 3, y, 6, 46);
    }
    ctx.fillStyle = 'rgba(234, 179, 8, 0.72)';
    ctx.fillRect(size * 0.5 - 2, 0, 4, size);
  } else if (trackId === 'mountain-road' || trackId === 'desert-highway') {
    // Authentic highway double-yellow center divider
    ctx.fillStyle = 'rgba(232, 176, 36, 0.85)';
    ctx.fillRect(size * 0.5 - 8, 0, 5, size);
    ctx.fillRect(size * 0.5 + 3, 0, 5, size);
  } else if (trackId === 'coastal-speedring') {
    // Crisp coastal highway dashed white centerline
    ctx.fillStyle = 'rgba(244, 246, 250, 0.78)';
    for (let y = 0; y < size; y += 84) {
      ctx.fillRect(size * 0.5 - 4, y, 8, 42);
    }
  } else {
    // Professional racing circuit subtle dashed guide
    ctx.fillStyle = 'rgba(235, 240, 245, 0.22)';
    for (let y = 0; y < size; y += 96) {
      ctx.fillRect(size * 0.5 - 2, y, 4, 34);
    }
  }

  const map = new THREE.CanvasTexture(colorCanvas);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = maxAnisotropy;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAnisotropy;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAnisotropy;

  return { map, bumpMap, roughnessMap };
}

/**
 * Painted FIA red/white circuit curbs or black/white urban street curbs.
 */
export function createCurbTexture(style: 'circuit' | 'city' | 'coastal' = 'circuit'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  const colorA = style === 'city' ? '#2c313a' : style === 'coastal' ? '#d4742a' : '#c92a2a';
  const colorB = style === 'city' ? '#e5e9f0' : '#f1f3f6';

  const stripes = 4;
  const h = c.height / stripes;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? colorA : colorB;
    ctx.fillRect(0, i * h, c.width, h);
    // Subtle concrete wear seam
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, i * h, c.width, 3);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Realistic checkered start/finish line tarmac texture.
 */
export function createFinishLineTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const cols = 16;
  const rows = 4;
  const cw = c.width / cols;
  const ch = c.height / rows;
  for (let r = 0; r < rows; r++) {
    for (let col = 0; col < cols; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f4f6f8' : '#181a1f';
      ctx.fillRect(col * cw, r * ch, cw, ch);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Environment-specific realistic ground/terrain textures (parkland grass, urban concrete,
 * alpine rocky meadow, Mediterranean coastal sandstone, desert ochre dunes, night concrete).
 */
export function createTerrainTexture(trackId: TrackId, maxAnisotropy = 4): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const rand = mulberry32(91823 + trackId.length * 131);

  if (trackId === 'modern-city' || trackId === 'night-city') {
    ctx.fillStyle = trackId === 'night-city' ? '#171c25' : '#4a4f57';
    ctx.fillRect(0, 0, 512, 512);
    // Architectural sidewalk/plaza slab grid
    ctx.strokeStyle = trackId === 'night-city' ? 'rgba(42,54,74,0.4)' : 'rgba(30,34,40,0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 32) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    for (let i = 0; i < 4200; i++) {
      const shade = trackId === 'night-city' ? 20 + Math.floor(rand() * 20) : 64 + Math.floor(rand() * 26);
      ctx.fillStyle = `rgba(${shade},${shade + 3},${shade + 7},0.28)`;
      ctx.fillRect(rand() * 512, rand() * 512, 3, 3);
    }
  } else if (trackId === 'desert-highway') {
    ctx.fillStyle = '#bd8e63';
    ctx.fillRect(0, 0, 512, 512);
    // Wind-blown sand striations
    for (let y = 0; y < 512; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(220,178,132,0.22)' : 'rgba(148,96,56,0.18)';
      ctx.fillRect(0, y, 512, 4);
    }
    for (let i = 0; i < 6500; i++) {
      const warm = rand() > 0.5;
      ctx.fillStyle = warm ? 'rgba(232,192,146,0.28)' : 'rgba(128,78,44,0.24)';
      ctx.fillRect(rand() * 512, rand() * 512, 3, 2);
    }
  } else if (trackId === 'mountain-road') {
    ctx.fillStyle = '#3c4a3b';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 7000; i++) {
      const r = rand();
      ctx.fillStyle =
        r > 0.65
          ? 'rgba(92,98,104,0.26)' // granite gravel patches
          : r > 0.3
            ? 'rgba(72,92,66,0.34)'
            : 'rgba(34,48,34,0.32)';
      ctx.fillRect(rand() * 512, rand() * 512, 4, 4);
    }
  } else if (trackId === 'coastal-speedring') {
    ctx.fillStyle = '#7e755c';
    ctx.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 6500; i++) {
      const r = rand();
      ctx.fillStyle =
        r > 0.6
          ? 'rgba(176,158,122,0.28)'
          : r > 0.25
            ? 'rgba(98,112,74,0.28)'
            : 'rgba(66,62,48,0.24)';
      ctx.fillRect(rand() * 512, rand() * 512, 4, 4);
    }
  } else {
    // Parkland racing circuit turf with realistic subtle mowed bands
    ctx.fillStyle = '#3b4e38';
    ctx.fillRect(0, 0, 512, 512);
    for (let x = 0; x < 512; x += 64) {
      ctx.fillStyle = (x / 64) % 2 === 0 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.035)';
      ctx.fillRect(x, 0, 64, 512);
    }
    for (let i = 0; i < 6500; i++) {
      const g = rand() > 0.5 ? 'rgba(78,104,68,0.32)' : 'rgba(38,54,36,0.34)';
      ctx.fillStyle = g;
      ctx.fillRect(rand() * 512, rand() * 512, 3, 4);
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(36, 36);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

/**
 * Architectural glass-and-concrete skyscraper facade textures for Modern City (day) & Night City (lit).
 * Produces both diffuse map and emissive map for realistic downtown skylines (Reference Image 2).
 */
export function createSkyscraperFacadeTextures(
  isNight: boolean,
  variant: 0 | 1 | 2
): {
  map: THREE.CanvasTexture;
  emissiveMap: THREE.CanvasTexture | null;
} {
  const w = 256;
  const h = 512;
  const rand = mulberry32(44100 + variant * 777 + (isNight ? 9999 : 0));

  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;

  const ec = isNight ? document.createElement('canvas') : null;
  if (ec) {
    ec.width = w;
    ec.height = h;
  }
  const ectx = ec?.getContext('2d') ?? null;

  // Architectural concrete/stone/steel facade mullions
  const dayPalettes = [
    { frame: '#a89f92', glass: '#36586b', glassLit: '#548299' }, // warm limestone + teal glass (matches Ref Image 2!)
    { frame: '#6e7682', glass: '#2c4663', glassLit: '#496e94' }, // steel-gray + blue glass tower
    { frame: '#8a857e', glass: '#3c515c', glassLit: '#617a87' }, // modern commercial curtain wall
  ];
  const nightPalettes = [
    { frame: '#161b24', glass: '#0c131f' },
    { frame: '#1a1f2a', glass: '#0e1624' },
    { frame: '#141820', glass: '#0a101a' },
  ];

  const palDay = dayPalettes[variant];
  const palNight = nightPalettes[variant];

  ctx.fillStyle = isNight ? palNight.frame : palDay.frame;
  ctx.fillRect(0, 0, w, h);

  if (ectx) {
    ectx.fillStyle = '#000000';
    ectx.fillRect(0, 0, w, h);
  }

  const cols = variant === 1 ? 8 : 6;
  const rows = variant === 2 ? 20 : 16;
  const padX = 5;
  const padY = 6;
  const cellW = w / cols;
  const cellH = h / rows;

  for (let r = 0; r < rows; r++) {
    const floorLitProb = isNight ? 0.25 + rand() * 0.45 : 0;
    for (let col = 0; col < cols; col++) {
      const x = col * cellW + padX * 0.5;
      const y = r * cellH + padY * 0.5;
      const ww = cellW - padX;
      const wh = cellH - padY;

      if (!isNight) {
        const skyReflect = rand() > 0.45 ? palDay.glassLit : palDay.glass;
        ctx.fillStyle = skyReflect;
        ctx.fillRect(x, y, ww, wh);
        // Subtle diagonal daylight window sheen
        ctx.fillStyle = 'rgba(218,236,252,0.16)';
        ctx.fillRect(x, y, ww, wh * 0.35);
      } else {
        const lit = rand() < floorLitProb;
        if (lit) {
          const warm = rand() > 0.36;
          const color = warm
            ? rand() > 0.5
              ? '#ffd699'
              : '#f5b867'
            : '#a5d4ff';
          ctx.fillStyle = color;
          ctx.fillRect(x, y, ww, wh);
          if (ectx) {
            ectx.fillStyle = color;
            ectx.fillRect(x, y, ww, wh);
          }
        } else {
          ctx.fillStyle = palNight.glass;
          ctx.fillRect(x, y, ww, wh);
        }
      }
    }

    // Subtle horizontal spandrel shadow line between stories
    ctx.fillStyle = isNight ? 'rgba(0,0,0,0.45)' : 'rgba(24,28,34,0.22)';
    ctx.fillRect(0, r * cellH, w, 2);
  }

  const map = new THREE.CanvasTexture(c);
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.colorSpace = THREE.SRGBColorSpace;

  let emissiveMap: THREE.CanvasTexture | null = null;
  if (ec) {
    emissiveMap = new THREE.CanvasTexture(ec);
    emissiveMap.wrapS = THREE.RepeatWrapping;
    emissiveMap.wrapT = THREE.RepeatWrapping;
    emissiveMap.colorSpace = THREE.SRGBColorSpace;
  }

  return { map, emissiveMap };
}

/**
 * Dynamic overhead start/finish race gantry banner featuring original TYPE RUSH branding
 * and the active circuit name.
 */
export function createGantryBannerTexture(trackName = 'APEX INTERNATIONAL'): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  ctx.fillStyle = '#15181e';
  ctx.fillRect(0, 0, 512, 128);
  ctx.fillStyle = '#FF6B2C';
  ctx.fillRect(0, 0, 512, 10);
  ctx.fillRect(0, 118, 512, 10);

  // Subtle checkered end accents
  for (let r = 0; r < 6; r++) {
    for (let col = 0; col < 2; col++) {
      ctx.fillStyle = (r + col) % 2 === 0 ? '#f1f5f9' : '#252a33';
      ctx.fillRect(10 + col * 14, 22 + r * 14, 14, 14);
      ctx.fillRect(474 + col * 14, 22 + r * 14, 14, 14);
    }
  }

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TYPE RUSH', 256, 52);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 17px monospace';
  ctx.fillText(trackName.toUpperCase().slice(0, 28), 256, 94);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Subtle ocean wave ripple texture for Coastal Highway & Night City bayfront.
 */
export function createWaterTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#19456b';
  ctx.fillRect(0, 0, 256, 256);

  const rand = mulberry32(60711);
  for (let i = 0; i < 420; i++) {
    const x = rand() * 256;
    const y = rand() * 256;
    const len = 12 + rand() * 34;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(180,218,245,0.14)' : 'rgba(10,32,54,0.18)';
    ctx.fillRect(x, y, len, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(24, 24);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
