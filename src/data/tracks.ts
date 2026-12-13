import type { TrackId } from '../types/game';

export type TrackAtmosphere = 'daylight' | 'city-day' | 'alpine' | 'sunset' | 'desert' | 'night';
export type TrackAmbienceType = 'circuit' | 'city' | 'mountain' | 'coastal' | 'desert' | 'night-city';

export interface TrackSpec {
  id: TrackId;
  name: string;
  shortName: string;
  location: string;
  tagline: string;
  lengthPerLapM: number;
  defaultLaps: number;
  totalDistanceM: number;
  atmosphere: TrackAtmosphere;
  atmosphereLabel: string;
  ambienceType: TrackAmbienceType;
  defaultWeather: 'clear' | 'overcast' | 'rain';
  skyTopHex: number;
  skyHorizonHex: number;
  fogHex: number;
  fogDensity: number;
  sunHex: number;
  sunIntensity: number;
  sunDirection: [number, number, number];
  hemiSkyHex: number;
  hemiGroundHex: number;
  hemiIntensity: number;
  groundTintHex: number;
  isNight: boolean;
  timeTrialParSec: {
    gold: number;
    silver: number;
    bronze: number;
  };
}

export const VALID_TRACK_IDS: TrackId[] = [
  'apex-international',
  'modern-city',
  'mountain-road',
  'coastal-speedring',
  'desert-highway',
  'night-city',
];

export const TRACKS: TrackSpec[] = [
  {
    id: 'apex-international',
    name: 'Apex International Circuit',
    shortName: 'Pro Racing Circuit',
    location: 'Grand Prix Parkland',
    tagline:
      'FIA-grade championship circuit with sweeping corners, pit complex, grandstands, painted curbs, and Armco barriers.',
    lengthPerLapM: 640,
    defaultLaps: 2,
    totalDistanceM: 1280,
    atmosphere: 'daylight',
    atmosphereLabel: 'Clear Daylight',
    ambienceType: 'circuit',
    defaultWeather: 'clear',
    skyTopHex: 0x2c64a8,
    skyHorizonHex: 0xcbe0f2,
    fogHex: 0xc2d8ea,
    fogDensity: 0.0014,
    sunHex: 0xfff3de,
    sunIntensity: 2.35,
    sunDirection: [120, 155, 85],
    hemiSkyHex: 0xb7d7f4,
    hemiGroundHex: 0x454f42,
    hemiIntensity: 0.72,
    groundTintHex: 0xffffff,
    isNight: false,
    timeTrialParSec: {
      gold: 36,
      silver: 48,
      bronze: 65,
    },
  },
  {
    id: 'modern-city',
    name: 'Metro Skyline Circuit',
    shortName: 'Modern City Circuit',
    location: 'Downtown Financial District',
    tagline:
      'High-speed urban street circuit framed by glass-and-concrete skyscrapers, concrete barriers, and sweeping downtown boulevards.',
    lengthPerLapM: 680,
    defaultLaps: 2,
    totalDistanceM: 1360,
    atmosphere: 'city-day',
    atmosphereLabel: 'Urban Daylight',
    ambienceType: 'city',
    defaultWeather: 'clear',
    skyTopHex: 0x35699e,
    skyHorizonHex: 0xd4e2ee,
    fogHex: 0xc8d6e3,
    fogDensity: 0.00155,
    sunHex: 0xfff5e4,
    sunIntensity: 2.25,
    sunDirection: [110, 165, -70],
    hemiSkyHex: 0xc7dff5,
    hemiGroundHex: 0x4b4e54,
    hemiIntensity: 0.78,
    groundTintHex: 0x585c63,
    isNight: false,
    timeTrialParSec: {
      gold: 38,
      silver: 51,
      bronze: 68,
    },
  },
  {
    id: 'mountain-road',
    name: 'Alpine Ridge Pass',
    shortName: 'Mountain Racing Road',
    location: 'High-Altitude Alpine Range',
    tagline:
      'Winding alpine tarmac carved beside towering granite peaks, dense pine forests, steel guardrails, and crisp mountain mist.',
    lengthPerLapM: 660,
    defaultLaps: 2,
    totalDistanceM: 1320,
    atmosphere: 'alpine',
    atmosphereLabel: 'Alpine Mist',
    ambienceType: 'mountain',
    defaultWeather: 'overcast',
    skyTopHex: 0x4b6a88,
    skyHorizonHex: 0xd6e1ea,
    fogHex: 0xcad6e0,
    fogDensity: 0.0018,
    sunHex: 0xfff1dc,
    sunIntensity: 1.95,
    sunDirection: [-95, 130, 110],
    hemiSkyHex: 0xc5d8ea,
    hemiGroundHex: 0x3e4b3f,
    hemiIntensity: 0.82,
    groundTintHex: 0x465445,
    isNight: false,
    timeTrialParSec: {
      gold: 38,
      silver: 50,
      bronze: 68,
    },
  },
  {
    id: 'coastal-speedring',
    name: 'Riviera Coastal Highway',
    shortName: 'Coastal Highway',
    location: 'Mediterranean Cliffside',
    tagline:
      'Golden-hour cliffside highway overlooking shimmering ocean waters, linked by a cable-stayed coastal viaduct bridge.',
    lengthPerLapM: 710,
    defaultLaps: 2,
    totalDistanceM: 1420,
    atmosphere: 'sunset',
    atmosphereLabel: 'Golden Hour',
    ambienceType: 'coastal',
    defaultWeather: 'clear',
    skyTopHex: 0x264875,
    skyHorizonHex: 0xebb98b,
    fogHex: 0xdcb491,
    fogDensity: 0.00145,
    sunHex: 0xffcc8c,
    sunIntensity: 2.45,
    sunDirection: [-140, 72, -105],
    hemiSkyHex: 0xebd1ba,
    hemiGroundHex: 0x52483f,
    hemiIntensity: 0.72,
    groundTintHex: 0xb9aa8c,
    isNight: false,
    timeTrialParSec: {
      gold: 40,
      silver: 54,
      bronze: 72,
    },
  },
  {
    id: 'desert-highway',
    name: 'Red Canyon Highway',
    shortName: 'Desert Highway',
    location: 'Sandstone Mesa Basin',
    tagline:
      'Blistering wide-open desert highway cutting through layered red sandstone mesas under warm arid sunlight and horizon haze.',
    lengthPerLapM: 740,
    defaultLaps: 2,
    totalDistanceM: 1480,
    atmosphere: 'desert',
    atmosphereLabel: 'Arid Sunlight',
    ambienceType: 'desert',
    defaultWeather: 'clear',
    skyTopHex: 0x2e649c,
    skyHorizonHex: 0xe8cfb0,
    fogHex: 0xdec4a4,
    fogDensity: 0.0014,
    sunHex: 0xffe6bd,
    sunIntensity: 2.55,
    sunDirection: [145, 138, 60],
    hemiSkyHex: 0xefd9bc,
    hemiGroundHex: 0x7c5a3c,
    hemiIntensity: 0.7,
    groundTintHex: 0xc29368,
    isNight: false,
    timeTrialParSec: {
      gold: 41,
      silver: 55,
      bronze: 74,
    },
  },
  {
    id: 'night-city',
    name: 'Midnight Metro Circuit',
    shortName: 'Night City Circuit',
    location: 'Illuminated Bayfront District',
    tagline:
      'High-contrast nocturnal street circuit lit by towering illuminated skyscrapers, warm streetlamps, wet asphalt reflections, and car headlights.',
    lengthPerLapM: 690,
    defaultLaps: 2,
    totalDistanceM: 1380,
    atmosphere: 'night',
    atmosphereLabel: 'Night Wet Asphalt',
    ambienceType: 'night-city',
    defaultWeather: 'rain',
    skyTopHex: 0x070d1a,
    skyHorizonHex: 0x1a2842,
    fogHex: 0x121d30,
    fogDensity: 0.0021,
    sunHex: 0x7ca2d6,
    sunIntensity: 0.72,
    sunDirection: [-80, 115, 90],
    hemiSkyHex: 0x3b537a,
    hemiGroundHex: 0x171a22,
    hemiIntensity: 0.62,
    groundTintHex: 0x1d2129,
    isNight: true,
    timeTrialParSec: {
      gold: 39,
      silver: 52,
      bronze: 70,
    },
  },
];

export const TRACK_MAP: Record<TrackId, TrackSpec> = {
  'apex-international': TRACKS[0],
  'modern-city': TRACKS[1],
  'mountain-road': TRACKS[2],
  'coastal-speedring': TRACKS[3],
  'desert-highway': TRACKS[4],
  'night-city': TRACKS[5],
};
