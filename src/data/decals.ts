import type { CarDecalId } from '../types/game';

export interface CarDecalDef {
  id: CarDecalId;
  name: string;
  tagline: string;
  accentHex: string;
  secondaryHex: string;
  isExclusiveDaily: boolean;
  unlockHint: string;
}

export const CAR_DECALS: CarDecalDef[] = [
  {
    id: 'none',
    name: 'Factory Clean',
    tagline: 'Pure clearcoat factory finish with zero livery overlays.',
    accentHex: '#A5A9B0',
    secondaryHex: '#24272C',
    isExclusiveDaily: false,
    unlockHint: 'Default factory finish',
  },
  {
    id: 'apex-twin-stripes',
    name: 'Apex Twin Stripes',
    tagline: 'Classic dual center-line motorsport stripes running nose to rear deck.',
    accentHex: '#FFFFFF',
    secondaryHex: '#FF6B2C',
    isExclusiveDaily: true,
    unlockHint: 'Earned via Daily Featured Challenge',
  },
  {
    id: 'checkered-flag',
    name: 'Checkered Champion',
    tagline: 'Championship checkered flag flank & hood motorsport graphic.',
    accentHex: '#F3F5F7',
    secondaryHex: '#17191D',
    isExclusiveDaily: true,
    unlockHint: 'Earned via Daily Featured Challenge',
  },
  {
    id: 'monza-chevrons',
    name: 'Velocity Aero Chevrons',
    tagline: 'Swept high-velocity orange & charcoal aero chevron livery.',
    accentHex: '#FF6B2C',
    secondaryHex: '#17191D',
    isExclusiveDaily: true,
    unlockHint: 'Earned via Daily Featured Challenge',
  },
  {
    id: 'gp-heritage',
    name: 'Grand Prix Heritage #01',
    tagline: 'Iconic white roundel racing number badge and nose band.',
    accentHex: '#FFFFFF',
    secondaryHex: '#D92B2B',
    isExclusiveDaily: true,
    unlockHint: 'Earned via Daily Featured Challenge',
  },
  {
    id: 'gold-telemetry',
    name: 'Endurance Gold Livery',
    tagline: 'Precision championship gold pinstripe and racing accent trim.',
    accentHex: '#EAB308',
    secondaryHex: '#17191D',
    isExclusiveDaily: true,
    unlockHint: 'Earned via Daily Featured Challenge',
  },
];

export const DECAL_MAP: Record<CarDecalId, CarDecalDef> = {
  none: CAR_DECALS[0],
  'apex-twin-stripes': CAR_DECALS[1],
  'checkered-flag': CAR_DECALS[2],
  'monza-chevrons': CAR_DECALS[3],
  'gp-heritage': CAR_DECALS[4],
  'gold-telemetry': CAR_DECALS[5],
};

export const EXCLUSIVE_DECAL_IDS: CarDecalId[] = CAR_DECALS.filter(
  (d) => d.isExclusiveDaily
).map((d) => d.id);
