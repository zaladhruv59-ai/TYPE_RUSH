import type { CarModelId, CarSpec, PaintSwatch, WheelStyleId } from '../types/game';

export const PAINT_SWATCHES: PaintSwatch[] = [
  { id: 'racing-orange', name: 'Papaya Race Orange', hex: '#FF6B2C', finish: 'gloss' },
  { id: 'alpine-white', name: 'Alpine White', hex: '#F3F5F7', finish: 'gloss' },
  { id: 'crimson-gt', name: 'Track Crimson', hex: '#D92B2B', finish: 'gloss' },
  { id: 'cobalt-apex', name: 'Cobalt Apex Blue', hex: '#1F6FEB', finish: 'metallic' },
  { id: 'british-green', name: 'Circuit Racing Green', hex: '#1D7A52', finish: 'metallic' },
  { id: 'titanium-silver', name: 'Titanium Silver', hex: '#A5AEB8', finish: 'metallic' },
  { id: 'sunburst-gold', name: 'Solaris Yellow', hex: '#EAB308', finish: 'gloss' },
  { id: 'stealth-carbon', name: 'Satin Carbon', hex: '#2B3038', finish: 'satin' },
];

export interface WheelStyleDef {
  id: WheelStyleId;
  name: string;
  rimHex: number;
  spokeHex: number;
  caliperHex: number;
  swatchHex: string;
}

export const WHEEL_STYLES: WheelStyleDef[] = [
  {
    id: 'alloy-silver',
    name: 'Alloy Silver',
    rimHex: 0xc5ccd6,
    spokeHex: 0x24272c,
    caliperHex: 0xff6b2c,
    swatchHex: '#C5CCD6',
  },
  {
    id: 'satin-black',
    name: 'Satin Forged Black',
    rimHex: 0x202329,
    spokeHex: 0x3b414c,
    caliperHex: 0xe5484d,
    swatchHex: '#202329',
  },
  {
    id: 'championship-gold',
    name: 'Championship Gold',
    rimHex: 0xd4a428,
    spokeHex: 0x23201b,
    caliperHex: 0xff6b2c,
    swatchHex: '#D4A428',
  },
  {
    id: 'carbon-orange',
    name: 'Apex Orange Lip',
    rimHex: 0xff6b2c,
    spokeHex: 0x17191d,
    caliperHex: 0x35b779,
    swatchHex: '#FF6B2C',
  },
];

export const WHEEL_STYLE_MAP: Record<WheelStyleId, WheelStyleDef> = {
  'alloy-silver': WHEEL_STYLES[0],
  'satin-black': WHEEL_STYLES[1],
  'championship-gold': WHEEL_STYLES[2],
  'carbon-orange': WHEEL_STYLES[3],
};

export const CARS: CarSpec[] = [
  {
    id: 'apex-gtr',
    name: 'Apex GT-R Evo',
    category: 'GT3 Endurance',
    tagline: 'Widebody carbon endurance coupe engineered for balanced cornering and high-speed stability.',
    defaultColor: '#FF6B2C',
    accentColor: '#17191D',
    racingNumber: 27,
    engineProfile: 'gt3-v8',
    stats: {
      topSpeedKmh: 312,
      zeroToHundredSec: 2.7,
      horsepower: 680,
      weightKg: 1240,
      aeroIndex: 84,
    },
  },
  {
    id: 'stratos-f10',
    name: 'Stratos Formula V10',
    category: 'Open-Wheel Grand Prix',
    tagline: 'Featherweight open-wheel single-seater with high-downforce front wing and razor-sharp response.',
    defaultColor: '#D92B2B',
    accentColor: '#FFFFFF',
    racingNumber: 1,
    engineProfile: 'formula-v10',
    stats: {
      topSpeedKmh: 342,
      zeroToHundredSec: 2.1,
      horsepower: 890,
      weightKg: 798,
      aeroIndex: 98,
    },
  },
  {
    id: 'valkyrie-lmp',
    name: 'Valkyrie LMP-1',
    category: 'Endurance Prototype',
    tagline: 'Closed-cockpit endurance prototype with shark-fin stability aero and twin-turbo hybrid punch.',
    defaultColor: '#1F6FEB',
    accentColor: '#EAB308',
    racingNumber: 88,
    engineProfile: 'lmp-hybrid',
    stats: {
      topSpeedKmh: 334,
      zeroToHundredSec: 2.3,
      horsepower: 810,
      weightKg: 1030,
      aeroIndex: 93,
    },
  },
  {
    id: 'zenith-gt0',
    name: 'Zenith GT-Zero',
    category: 'Track Hypercar · Unlockable',
    tagline: 'Extreme ground-effect carbon track special with split rear wing and ultra-low drag silhouette.',
    defaultColor: '#EAB308',
    accentColor: '#FF6B2C',
    racingNumber: 0,
    engineProfile: 'hypercar-v12',
    unlockRequirement: 'Win 2 races, reach 60+ WPM, or clear a Daily Challenge',
    stats: {
      topSpeedKmh: 356,
      zeroToHundredSec: 1.9,
      horsepower: 960,
      weightKg: 920,
      aeroIndex: 99,
    },
  },
];

export const DEFAULT_UNLOCKED_CARS: CarModelId[] = ['apex-gtr', 'stratos-f10', 'valkyrie-lmp'];

export const CAR_MAP: Record<CarModelId, CarSpec> = {
  'apex-gtr': CARS[0],
  'stratos-f10': CARS[1],
  'valkyrie-lmp': CARS[2],
  'zenith-gt0': CARS[3],
};

export const AI_OPPONENT_ROSTER: Array<{
  name: string;
  carId: CarModelId;
  color: string;
  racingNumber: number;
}> = [
  { name: 'K. Takahashi', carId: 'stratos-f10', color: '#D92B2B', racingNumber: 4 },
  { name: 'E. Lindqvist', carId: 'valkyrie-lmp', color: '#1F6FEB', racingNumber: 12 },
  { name: 'M. Moretti', carId: 'apex-gtr', color: '#EAB308', racingNumber: 19 },
  { name: 'S. Al-Mansoor', carId: 'zenith-gt0', color: '#1D7A52', racingNumber: 33 },
  { name: 'C. Henderson', carId: 'apex-gtr', color: '#F3F5F7', racingNumber: 44 },
  { name: 'L. Dubois', carId: 'stratos-f10', color: '#A5AEB8', racingNumber: 77 },
  { name: 'R. Morales', carId: 'apex-gtr', color: '#2B3038', racingNumber: 91 },
];
