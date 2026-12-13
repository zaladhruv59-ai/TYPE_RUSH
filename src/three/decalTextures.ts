import * as THREE from 'three';
import type { CarDecalId } from '../types/game';

export interface DecalTextureSet {
  topMap: THREE.CanvasTexture;
  sideMap: THREE.CanvasTexture;
}

const textureCache = new Map<CarDecalId, DecalTextureSet>();

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  return [canvas, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

function drawTopDecal(decalId: CarDecalId): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);

  if (decalId === 'apex-twin-stripes') {
    // Bold dual center-line motorsport stripes with racing-orange outer pinstripes
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(184, 0, 56, 512);
    ctx.fillRect(272, 0, 56, 512);
    ctx.fillStyle = '#FF6B2C';
    ctx.fillRect(166, 0, 12, 512);
    ctx.fillRect(334, 0, 12, 512);
  } else if (decalId === 'checkered-flag') {
    // Championship diagonal checkered flag sweep with orange trim border
    ctx.save();
    ctx.translate(256, 256);
    ctx.rotate(-0.22);
    const cell = 36;
    const cols = 6;
    const rows = 16;
    const startX = -(cols * cell) / 2;
    const startY = -(rows * cell) / 2;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#17191D';
        ctx.fillRect(startX + c * cell, startY + r * cell, cell, cell);
      }
    }
    ctx.fillStyle = '#FF6B2C';
    ctx.fillRect(startX - 10, startY, 10, rows * cell);
    ctx.fillRect(startX + cols * cell, startY, 10, rows * cell);
    ctx.restore();
  } else if (decalId === 'monza-chevrons') {
    // Forward-swept aerodynamic orange & charcoal racing chevrons
    const drawChevron = (yBase: number, color: string, thickness: number) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(256, yBase);
      ctx.lineTo(448, yBase + 112);
      ctx.lineTo(448, yBase + 112 + thickness);
      ctx.lineTo(256, yBase + thickness);
      ctx.lineTo(64, yBase + 112 + thickness);
      ctx.lineTo(64, yBase + 112);
      ctx.closePath();
      ctx.fill();
    };
    drawChevron(24, '#FF6B2C', 52);
    drawChevron(104, '#17191D', 36);
    drawChevron(168, '#FFFFFF', 22);
    drawChevron(232, '#FF6B2C', 52);
    drawChevron(312, '#17191D', 36);
  } else if (decalId === 'gp-heritage') {
    // Classic white nose band + crisp white racing roundel with bold #01
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 38, 512, 46);
    ctx.fillStyle = '#D92B2B';
    ctx.fillRect(0, 84, 512, 16);

    ctx.beginPath();
    ctx.arc(256, 296, 134, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#17191D';
    ctx.stroke();

    ctx.fillStyle = '#17191D';
    ctx.font = '900 132px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', 256, 304);
  } else if (decalId === 'gold-telemetry') {
    // Championship brushed gold center spine + precision telemetry pinstripes
    const grad = ctx.createLinearGradient(150, 0, 362, 0);
    grad.addColorStop(0, '#B48312');
    grad.addColorStop(0.5, '#FACC15');
    grad.addColorStop(1, '#B48312');

    ctx.fillStyle = '#17191D';
    ctx.fillRect(184, 0, 144, 512);

    ctx.fillStyle = grad;
    ctx.fillRect(172, 0, 16, 512);
    ctx.fillRect(324, 0, 16, 512);
    ctx.fillRect(244, 0, 24, 512);

    // Subtle precision sector ticks
    ctx.fillStyle = '#FACC15';
    for (let y = 32; y < 500; y += 64) {
      ctx.fillRect(198, y, 36, 6);
      ctx.fillRect(278, y, 36, 6);
    }
  }

  return finalizeTexture(canvas);
}

function drawSideDecal(decalId: CarDecalId): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 256);

  if (decalId === 'apex-twin-stripes') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(18, 92, 476, 34);
    ctx.fillStyle = '#FF6B2C';
    ctx.fillRect(18, 134, 476, 18);
    ctx.fillStyle = '#17191D';
    ctx.fillRect(356, 76, 118, 86);
    ctx.fillStyle = '#FFFFFF';
    ctx.font = '800 34px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('APEX', 415, 119);
  } else if (decalId === 'checkered-flag') {
    const cell = 28;
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 16; c++) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#F8FAFC' : '#17191D';
        ctx.fillRect(32 + c * cell, 72 + r * cell, cell, cell);
      }
    }
    ctx.fillStyle = '#FF6B2C';
    ctx.fillRect(32, 62, 16 * cell, 8);
    ctx.fillRect(32, 72 + 4 * cell, 16 * cell, 8);
  } else if (decalId === 'monza-chevrons') {
    // Swept forward-slanted aero slash bars
    const slashes = [
      { x: 64, w: 62, color: '#FF6B2C' },
      { x: 144, w: 46, color: '#17191D' },
      { x: 206, w: 28, color: '#FFFFFF' },
      { x: 256, w: 186, color: '#FF6B2C' },
    ];
    for (const s of slashes) {
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.moveTo(s.x + 36, 56);
      ctx.lineTo(s.x + s.w + 36, 56);
      ctx.lineTo(s.x + s.w, 198);
      ctx.lineTo(s.x, 198);
      ctx.closePath();
      ctx.fill();
    }
  } else if (decalId === 'gp-heritage') {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(24, 112, 464, 24);
    ctx.fillStyle = '#D92B2B';
    ctx.fillRect(24, 140, 464, 10);

    ctx.beginPath();
    ctx.arc(256, 128, 76, 0, Math.PI * 2);
    ctx.fillStyle = '#FFFFFF';
    ctx.fill();
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#17191D';
    ctx.stroke();

    ctx.fillStyle = '#17191D';
    ctx.font = '900 76px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('01', 256, 132);
  } else if (decalId === 'gold-telemetry') {
    const grad = ctx.createLinearGradient(0, 60, 512, 190);
    grad.addColorStop(0, '#B48312');
    grad.addColorStop(0.5, '#FACC15');
    grad.addColorStop(1, '#B48312');

    ctx.fillStyle = '#17191D';
    ctx.fillRect(24, 88, 464, 72);
    ctx.fillStyle = grad;
    ctx.fillRect(24, 74, 464, 12);
    ctx.fillRect(24, 162, 464, 12);

    ctx.fillStyle = '#FACC15';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('TYPE RUSH · 01', 256, 125);
  }

  return finalizeTexture(canvas);
}

/**
 * Retrieve cached transparent CanvasTexture pair (top + side) for any exclusive car decal.
 */
export function getDecalTextureSet(decalId: CarDecalId): DecalTextureSet | null {
  if (decalId === 'none') return null;
  const cached = textureCache.get(decalId);
  if (cached) return cached;
  const set: DecalTextureSet = {
    topMap: drawTopDecal(decalId),
    sideMap: drawSideDecal(decalId),
  };
  textureCache.set(decalId, set);
  return set;
}
