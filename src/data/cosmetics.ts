import type { CarDecalId, CarModelId, WheelStyleId } from '../types/game';

export type CosmeticRarity =
  | 'common'
  | 'uncommon'
  | 'rare'
  | 'epic'
  | 'legendary'
  | 'special-edition';

export type CurrencyType = 'coins' | 'points';

export type PaintFinishId = 'gloss' | 'metallic' | 'matte' | 'gradient' | 'carbon-fiber';

export type SpoilerStyleId = 'stock' | 'ducktail' | 'gt-wing' | 'swan-neck' | 'hyper-wing';

export type BodyKitId = 'stock' | 'gt-aero' | 'widebody' | 'endurance-pro';

export type WindowTintId = 'clear' | 'smoked' | 'midnight' | 'amber-gold' | 'cobalt-mirror';

export type HeadlightStyleId = 'xenon-white' | 'gt-yellow' | 'ice-blue' | 'crimson-halo';

export type UnderglowId =
  | 'none'
  | 'apex-orange'
  | 'cyan-pulse'
  | 'emerald-track'
  | 'gold-lux'
  | 'violet-hyper';

export type VisualEffectId = 'none' | 'ember-shimmer' | 'telemetry-pulse' | 'champion-aura';

export type DashboardThemeId =
  | 'classic-racing'
  | 'modern-sport'
  | 'professional-gt'
  | 'minimal'
  | 'night-racing'
  | 'digital-performance'
  | 'luxury'
  | 'neon'
  | 'dark-carbon'
  | 'legendary-edition';

export type CosmeticShopCategory =
  | 'featured'
  | 'skins'
  | 'wheels'
  | 'spoilers'
  | 'decals'
  | 'paint-effects'
  | 'dashboard-themes'
  | 'collections';

export type CosmeticSlotType =
  | 'skin'
  | 'car'
  | 'wheel'
  | 'spoiler'
  | 'body-kit'
  | 'decal'
  | 'paint-finish'
  | 'window-tint'
  | 'headlight'
  | 'underglow'
  | 'visual-effect'
  | 'dashboard-theme'
  | 'avatar'
  | 'frame'
  | 'title';

export interface CarCosmeticLoadout {
  skinId: string;
  paintHex: string;
  secondaryHex: string;
  paintFinish: PaintFinishId;
  decalId: CarDecalId;
  wheelStyle: WheelStyleId;
  spoilerId: SpoilerStyleId;
  bodyKitId: BodyKitId;
  windowTintId: WindowTintId;
  headlightStyleId: HeadlightStyleId;
  underglowId: UnderglowId;
  numberPlateText: string;
  visualEffectId: VisualEffectId;
}

export interface DashboardCustomization {
  speedometerStyle: 'dial' | 'digital' | 'bar';
  rpmBarStyle: 'segmented' | 'smooth' | 'minimal';
  accentOverride: string; // '' = use theme default
  animationsEnabled: boolean;
  compactPanels: boolean;
}

export interface DashboardThemeDef {
  id: DashboardThemeId;
  itemId: string;
  name: string;
  subtitle: string;
  rarity: CosmeticRarity;
  currency: CurrencyType;
  price: number;
  // Visual styling tokens (purely cosmetic — never alters telemetry values)
  panelBg: string;
  panelBorder: string;
  accentHex: string;
  secondaryHex: string;
  textHex: string;
  mutedHex: string;
  rpmColors: [string, string, string]; // low, mid, redline
  speedometerStyle: 'dial' | 'digital' | 'bar';
  glowShadow: string;
  cardRadius: string;
}

export interface CosmeticProductDef {
  id: string;
  name: string;
  slot: CosmeticSlotType;
  shopCategories: CosmeticShopCategory[];
  collectionName: string;
  rarity: CosmeticRarity;
  description: string;
  currency: CurrencyType;
  price: number;
  featured?: boolean;
  milestoneOnly?: boolean;
  milestoneDays?: number;
  unlockHint?: string;
  accentHex: string;
  secondaryHex?: string;
  // Payload applied visually when equipped (ZERO physics/performance impact)
  skinPreset?: {
    paintHex: string;
    secondaryHex: string;
    paintFinish: PaintFinishId;
    decalId?: CarDecalId;
    underglowId?: UnderglowId;
    headlightStyleId?: HeadlightStyleId;
    visualEffectId?: VisualEffectId;
    styleTag: string;
  };
  carId?: CarModelId;
  decalId?: CarDecalId;
  wheelStyle?: WheelStyleId;
  spoilerId?: SpoilerStyleId;
  bodyKitId?: BodyKitId;
  paintFinish?: PaintFinishId;
  windowTintId?: WindowTintId;
  headlightStyleId?: HeadlightStyleId;
  underglowId?: UnderglowId;
  visualEffectId?: VisualEffectId;
  dashboardThemeId?: DashboardThemeId;
}

export const RARITY_META: Record<
  CosmeticRarity,
  { label: string; color: string; bg: string; border: string }
> = {
  common: {
    label: 'Common',
    color: '#CBD5E1',
    bg: 'rgba(148,163,184,0.12)',
    border: 'rgba(148,163,184,0.3)',
  },
  uncommon: {
    label: 'Uncommon',
    color: '#35B779',
    bg: 'rgba(53,183,121,0.14)',
    border: 'rgba(53,183,121,0.35)',
  },
  rare: {
    label: 'Rare',
    color: '#38BDF8',
    bg: 'rgba(56,189,248,0.14)',
    border: 'rgba(56,189,248,0.4)',
  },
  epic: {
    label: 'Epic',
    color: '#C084FC',
    bg: 'rgba(192,132,252,0.14)',
    border: 'rgba(192,132,252,0.4)',
  },
  legendary: {
    label: 'Legendary',
    color: '#F5C542',
    bg: 'rgba(245,197,66,0.16)',
    border: 'rgba(245,197,66,0.45)',
  },
  'special-edition': {
    label: 'Special Edition',
    color: '#FF6B2C',
    bg: 'rgba(255,107,44,0.18)',
    border: 'rgba(255,107,44,0.5)',
  },
};

export const DASHBOARD_THEMES: DashboardThemeDef[] = [
  {
    id: 'classic-racing',
    itemId: 'dash-classic-racing',
    name: 'Classic Racing',
    subtitle: 'Signature TYPE RUSH orange-and-obsidian motorsport cluster.',
    rarity: 'common',
    currency: 'coins',
    price: 0,
    panelBg: 'rgba(14, 15, 19, 0.88)',
    panelBorder: 'rgba(255, 107, 44, 0.35)',
    accentHex: '#FF6B2C',
    secondaryHex: '#F3F4F6',
    textHex: '#F3F4F6',
    mutedHex: '#9CA3AF',
    rpmColors: ['#35B779', '#F5C542', '#EF4444'],
    speedometerStyle: 'dial',
    glowShadow: '0 8px 28px rgba(0, 0, 0, 0.5)',
    cardRadius: '0.75rem',
  },
  {
    id: 'modern-sport',
    itemId: 'dash-modern-sport',
    name: 'Modern Sport',
    subtitle: 'Clean titanium-blue track telemetry with crisp geometric gauges.',
    rarity: 'uncommon',
    currency: 'coins',
    price: 220,
    panelBg: 'rgba(15, 22, 34, 0.9)',
    panelBorder: 'rgba(56, 189, 248, 0.42)',
    accentHex: '#38BDF8',
    secondaryHex: '#E0F2FE',
    textHex: '#F8FAFC',
    mutedHex: '#94A3B8',
    rpmColors: ['#38BDF8', '#22D3EE', '#F97316'],
    speedometerStyle: 'bar',
    glowShadow: '0 8px 30px rgba(56, 189, 248, 0.16)',
    cardRadius: '0.75rem',
  },
  {
    id: 'professional-gt',
    itemId: 'dash-professional-gt',
    name: 'Professional GT',
    subtitle: 'Endurance pit-wall telemetry layout inspired by GT3 cockpits.',
    rarity: 'rare',
    currency: 'coins',
    price: 380,
    panelBg: 'rgba(12, 14, 18, 0.94)',
    panelBorder: 'rgba(234, 179, 8, 0.4)',
    accentHex: '#EAB308',
    secondaryHex: '#35B779',
    textHex: '#F9FAFB',
    mutedHex: '#A1A1AA',
    rpmColors: ['#22C55E', '#EAB308', '#EF4444'],
    speedometerStyle: 'digital',
    glowShadow: '0 10px 30px rgba(0, 0, 0, 0.65)',
    cardRadius: '0.5rem',
  },
  {
    id: 'minimal',
    itemId: 'dash-minimal',
    name: 'Minimal Dashboard',
    subtitle: 'Distraction-free ultra-clean translucent telemetry strips.',
    rarity: 'uncommon',
    currency: 'points',
    price: 180,
    panelBg: 'rgba(18, 19, 24, 0.72)',
    panelBorder: 'rgba(255, 255, 255, 0.14)',
    accentHex: '#F3F4F6',
    secondaryHex: '#A1A1AA',
    textHex: '#FFFFFF',
    mutedHex: '#A1A1AA',
    rpmColors: ['#CBD5E1', '#F8FAFC', '#FF6B2C'],
    speedometerStyle: 'bar',
    glowShadow: '0 4px 18px rgba(0, 0, 0, 0.35)',
    cardRadius: '0.5rem',
  },
  {
    id: 'night-racing',
    itemId: 'dash-night-racing',
    name: 'Night Racing',
    subtitle: 'Low-glare crimson & amber cockpit illumination for twilight stints.',
    rarity: 'rare',
    currency: 'coins',
    price: 420,
    panelBg: 'rgba(18, 10, 14, 0.92)',
    panelBorder: 'rgba(239, 68, 68, 0.42)',
    accentHex: '#EF4444',
    secondaryHex: '#FB923C',
    textHex: '#FEF2F2',
    mutedHex: '#FCA5A5',
    rpmColors: ['#FB923C', '#F87171', '#DC2626'],
    speedometerStyle: 'dial',
    glowShadow: '0 8px 32px rgba(239, 68, 68, 0.2)',
    cardRadius: '0.75rem',
  },
  {
    id: 'digital-performance',
    itemId: 'dash-digital-performance',
    name: 'Digital Performance',
    subtitle: 'High-contrast emerald motorsport LCD readout with rapid RPM segments.',
    rarity: 'rare',
    currency: 'points',
    price: 360,
    panelBg: 'rgba(8, 20, 18, 0.92)',
    panelBorder: 'rgba(53, 183, 121, 0.48)',
    accentHex: '#35B779',
    secondaryHex: '#6EE7B7',
    textHex: '#ECFDF5',
    mutedHex: '#6EE7B7',
    rpmColors: ['#10B981', '#34D399', '#F59E0B'],
    speedometerStyle: 'digital',
    glowShadow: '0 8px 28px rgba(16, 185, 129, 0.18)',
    cardRadius: '0.5rem',
  },
  {
    id: 'luxury',
    itemId: 'dash-luxury',
    name: 'Luxury Dashboard',
    subtitle: 'Champagne-gold and brushed-espresso grand tourer instrument bezel.',
    rarity: 'epic',
    currency: 'coins',
    price: 680,
    panelBg: 'rgba(20, 17, 15, 0.94)',
    panelBorder: 'rgba(217, 179, 108, 0.5)',
    accentHex: '#E5C17B',
    secondaryHex: '#F7E7C6',
    textHex: '#FFFDF7',
    mutedHex: '#C8B89A',
    rpmColors: ['#D4AF37', '#F5C542', '#FF6B2C'],
    speedometerStyle: 'dial',
    glowShadow: '0 10px 32px rgba(212, 175, 55, 0.18)',
    cardRadius: '0.85rem',
  },
  {
    id: 'neon',
    itemId: 'dash-neon',
    name: 'Neon Dashboard',
    subtitle: 'Electric violet and cyan track lighting accents with high readability.',
    rarity: 'epic',
    currency: 'points',
    price: 550,
    panelBg: 'rgba(13, 11, 26, 0.92)',
    panelBorder: 'rgba(192, 132, 252, 0.52)',
    accentHex: '#C084FC',
    secondaryHex: '#22D3EE',
    textHex: '#FAF5FF',
    mutedHex: '#A5B4FC',
    rpmColors: ['#22D3EE', '#A855F7', '#F43F5E'],
    speedometerStyle: 'bar',
    glowShadow: '0 8px 34px rgba(168, 85, 247, 0.28)',
    cardRadius: '0.75rem',
  },
  {
    id: 'dark-carbon',
    itemId: 'dash-dark-carbon',
    name: 'Dark Carbon',
    subtitle: 'Monochrome matte carbon fiber housing with precision white telemetry.',
    rarity: 'epic',
    currency: 'coins',
    price: 720,
    panelBg: 'rgba(10, 11, 13, 0.96)',
    panelBorder: 'rgba(148, 163, 184, 0.34)',
    accentHex: '#E2E8F0',
    secondaryHex: '#FF6B2C',
    textHex: '#F8FAFC',
    mutedHex: '#94A3B8',
    rpmColors: ['#94A3B8', '#F8FAFC', '#FF6B2C'],
    speedometerStyle: 'digital',
    glowShadow: '0 10px 36px rgba(0, 0, 0, 0.78)',
    cardRadius: '0.5rem',
  },
  {
    id: 'legendary-edition',
    itemId: 'dash-legendary-edition',
    name: 'Legendary Edition',
    subtitle: 'Gold-and-ember Championship Pit Telemetry with animated shift accents.',
    rarity: 'legendary',
    currency: 'coins',
    price: 1250,
    panelBg: 'rgba(18, 14, 10, 0.95)',
    panelBorder: 'rgba(245, 197, 66, 0.65)',
    accentHex: '#F5C542',
    secondaryHex: '#FF6B2C',
    textHex: '#FFFBEB',
    mutedHex: '#FCD34D',
    rpmColors: ['#FF6B2C', '#F5C542', '#EF4444'],
    speedometerStyle: 'dial',
    glowShadow: '0 10px 40px rgba(245, 197, 66, 0.25)',
    cardRadius: '0.85rem',
  },
];

export const DASHBOARD_THEME_MAP: Record<DashboardThemeId, DashboardThemeDef> = DASHBOARD_THEMES.reduce(
  (acc, t) => {
    acc[t.id] = t;
    return acc;
  },
  {} as Record<DashboardThemeId, DashboardThemeDef>
);

export const DEFAULT_DASHBOARD_CUSTOMIZATION: DashboardCustomization = {
  speedometerStyle: 'dial',
  rpmBarStyle: 'segmented',
  accentOverride: '',
  animationsEnabled: true,
  compactPanels: false,
};

export const DEFAULT_CAR_LOADOUT: CarCosmeticLoadout = {
  skinId: 'skin-papaya-factory',
  paintHex: '#FF6B2C',
  secondaryHex: '#17191D',
  paintFinish: 'gloss',
  decalId: 'none',
  wheelStyle: 'alloy-silver',
  spoilerId: 'stock',
  bodyKitId: 'stock',
  windowTintId: 'smoked',
  headlightStyleId: 'xenon-white',
  underglowId: 'none',
  numberPlateText: 'RUSH-27',
  visualEffectId: 'none',
};

// ============================================================================
// COMPLETE VIRTUAL COSMETIC CATALOG (100% VISUAL · ZERO PAY-TO-WIN · NO REAL MONEY)
// ============================================================================

export const COSMETIC_PRODUCTS: CosmeticProductDef[] = [
  // ---- CAR SKINS (18 Original Designs across all requested styles) ----
  {
    id: 'skin-papaya-factory',
    name: 'Papaya Factory Gloss',
    slot: 'skin',
    shopCategories: ['skins'],
    collectionName: 'Factory Sports',
    rarity: 'common',
    description: 'Signature TYPE RUSH glossy papaya orange motorsport finish.',
    currency: 'coins',
    price: 0,
    accentHex: '#FF6B2C',
    secondaryHex: '#17191D',
    skinPreset: {
      paintHex: '#FF6B2C',
      secondaryHex: '#17191D',
      paintFinish: 'gloss',
      decalId: 'none',
      styleTag: 'Sports · Glossy',
    },
  },
  {
    id: 'skin-alpine-track',
    name: 'Alpine White Sport',
    slot: 'skin',
    shopCategories: ['skins'],
    collectionName: 'Factory Sports',
    rarity: 'common',
    description: 'High-gloss ceramic white track finish with clean carbon trim.',
    currency: 'coins',
    price: 150,
    accentHex: '#F3F5F7',
    secondaryHex: '#FF6B2C',
    skinPreset: {
      paintHex: '#F3F5F7',
      secondaryHex: '#FF6B2C',
      paintFinish: 'gloss',
      decalId: 'apex-twin-stripes',
      styleTag: 'Sports · Glossy',
    },
  },
  {
    id: 'skin-crimson-corsa',
    name: 'Crimson Corsa GT',
    slot: 'skin',
    shopCategories: ['skins', 'featured'],
    collectionName: 'Track Racing',
    rarity: 'uncommon',
    description: 'Deep circuit crimson gloss with precision motorsport center bands.',
    currency: 'coins',
    price: 260,
    featured: true,
    accentHex: '#D92B2B',
    secondaryHex: '#F3F4F6',
    skinPreset: {
      paintHex: '#D92B2B',
      secondaryHex: '#F3F4F6',
      paintFinish: 'gloss',
      decalId: 'apex-twin-stripes',
      styleTag: 'Racing · Glossy',
    },
  },
  {
    id: 'skin-cobalt-metallic',
    name: 'Cobalt Velocity Metallic',
    slot: 'skin',
    shopCategories: ['skins'],
    collectionName: 'Metallic Series',
    rarity: 'uncommon',
    description: 'Deep metallic cobalt lacquer engineered to shimmer under circuit floodlights.',
    currency: 'points',
    price: 240,
    accentHex: '#1F6FEB',
    secondaryHex: '#93C5FD',
    skinPreset: {
      paintHex: '#1F6FEB',
      secondaryHex: '#93C5FD',
      paintFinish: 'metallic',
      styleTag: 'Supercar · Metallic',
    },
  },
  {
    id: 'skin-emerald-grand-tour',
    name: 'Emerald Grand Tourer',
    slot: 'skin',
    shopCategories: ['skins'],
    collectionName: 'Luxury Collection',
    rarity: 'rare',
    description: 'Rich heritage circuit green metallic paired with subtle gold accents.',
    currency: 'coins',
    price: 380,
    accentHex: '#15803D',
    secondaryHex: '#F5C542',
    skinPreset: {
      paintHex: '#15803D',
      secondaryHex: '#F5C542',
      paintFinish: 'metallic',
      decalId: 'gp-heritage',
      styleTag: 'Luxury · Metallic',
    },
  },
  {
    id: 'skin-stealth-matte',
    name: 'Obsidian Stealth Matte',
    slot: 'skin',
    shopCategories: ['skins', 'featured'],
    collectionName: 'Matte Tactical',
    rarity: 'rare',
    description: 'Non-reflective satin-matte obsidian finish with crisp orange aero pin-striping.',
    currency: 'coins',
    price: 440,
    featured: true,
    accentHex: '#1E222A',
    secondaryHex: '#FF6B2C',
    skinPreset: {
      paintHex: '#1E222A',
      secondaryHex: '#FF6B2C',
      paintFinish: 'matte',
      styleTag: 'Supercar · Matte',
    },
  },
  {
    id: 'skin-titanium-matte',
    name: 'Arctic Titanium Matte',
    slot: 'skin',
    shopCategories: ['skins'],
    collectionName: 'Matte Tactical',
    rarity: 'rare',
    description: 'Brushed satin titanium coat with icy blue headlight accents.',
    currency: 'points',
    price: 390,
    accentHex: '#94A3B8',
    secondaryHex: '#38BDF8',
    skinPreset: {
      paintHex: '#94A3B8',
      secondaryHex: '#38BDF8',
      paintFinish: 'matte',
      headlightStyleId: 'ice-blue',
      styleTag: 'Sports · Matte',
    },
  },
  {
    id: 'skin-sunset-gradient',
    name: 'Solar Horizon Gradient',
    slot: 'skin',
    shopCategories: ['skins', 'featured', 'collections'],
    collectionName: 'Gradient Aero',
    rarity: 'epic',
    description: 'Two-tone sunset orange-to-crimson aerodynamic gradient wrap.',
    currency: 'coins',
    price: 680,
    featured: true,
    accentHex: '#FF6B2C',
    secondaryHex: '#991B1B',
    skinPreset: {
      paintHex: '#FF6B2C',
      secondaryHex: '#991B1B',
      paintFinish: 'gradient',
      decalId: 'monza-chevrons',
      styleTag: 'Hypercar · Gradient',
    },
  },
  {
    id: 'skin-aurora-gradient',
    name: 'Pacific Dusk Gradient',
    slot: 'skin',
    shopCategories: ['skins', 'collections'],
    collectionName: 'Gradient Aero',
    rarity: 'epic',
    description: 'Seamless ocean-cobalt to electric-cyan metallic gradient coachwork.',
    currency: 'points',
    price: 620,
    accentHex: '#0EA5E9',
    secondaryHex: '#6366F1',
    skinPreset: {
      paintHex: '#0EA5E9',
      secondaryHex: '#6366F1',
      paintFinish: 'gradient',
      underglowId: 'cyan-pulse',
      styleTag: 'Hypercar · Gradient',
    },
  },
  {
    id: 'skin-raw-carbon',
    name: 'Exposed Weave Carbon-Fiber',
    slot: 'skin',
    shopCategories: ['skins', 'featured', 'collections'],
    collectionName: 'Carbon Works',
    rarity: 'epic',
    description: 'Full exposed twill carbon-fiber body weave with clear motorsport lacquer.',
    currency: 'coins',
    price: 790,
    featured: true,
    accentHex: '#272A32',
    secondaryHex: '#FF6B2C',
    skinPreset: {
      paintHex: '#272A32',
      secondaryHex: '#FF6B2C',
      paintFinish: 'carbon-fiber',
      decalId: 'gold-telemetry',
      styleTag: 'Hypercar · Carbon-Fiber',
    },
  },
  {
    id: 'skin-champagne-luxury',
    name: 'Sovereign Champagne Gold',
    slot: 'skin',
    shopCategories: ['skins', 'collections'],
    collectionName: 'Luxury Collection',
    rarity: 'epic',
    description: 'Bespoke champagne-gold metallic luxury touring paint with warm amber glow.',
    currency: 'coins',
    price: 820,
    accentHex: '#D4AF37',
    secondaryHex: '#1F1A14',
    skinPreset: {
      paintHex: '#D4AF37',
      secondaryHex: '#1F1A14',
      paintFinish: 'metallic',
      underglowId: 'gold-lux',
      styleTag: 'Luxury · Metallic',
    },
  },
  {
    id: 'skin-monaco-endurance',
    name: 'Circuit 24H Endurance',
    slot: 'skin',
    shopCategories: ['skins', 'collections'],
    collectionName: 'Track Racing',
    rarity: 'rare',
    description: 'Authentic 24-hour endurance livery with yellow GT headlamps and checkered tail.',
    currency: 'coins',
    price: 520,
    accentHex: '#1D4ED8',
    secondaryHex: '#FACC15',
    skinPreset: {
      paintHex: '#1D4ED8',
      secondaryHex: '#FACC15',
      paintFinish: 'gloss',
      decalId: 'checkered-flag',
      headlightStyleId: 'gt-yellow',
      styleTag: 'Racing · Endurance',
    },
  },
  {
    id: 'skin-amethyst-hyper',
    name: 'Phantom Violet Hypercar',
    slot: 'skin',
    shopCategories: ['skins', 'collections'],
    collectionName: 'Hypercar Atelier',
    rarity: 'legendary',
    description: 'Deep metallic amethyst-to-midnight gradient paired with subtle violet aura.',
    currency: 'points',
    price: 980,
    accentHex: '#7C3AED',
    secondaryHex: '#1E1B4B',
    skinPreset: {
      paintHex: '#7C3AED',
      secondaryHex: '#1E1B4B',
      paintFinish: 'gradient',
      underglowId: 'violet-hyper',
      visualEffectId: 'telemetry-pulse',
      styleTag: 'Hypercar · Legendary',
    },
  },
  {
    id: 'skin-apex-champion-gold',
    name: 'Apex Champion Edition',
    slot: 'skin',
    shopCategories: ['skins', 'featured', 'collections'],
    collectionName: 'Apex Championship',
    rarity: 'legendary',
    description: 'Forged carbon weave infused with burnished gold telemetry stripes and ember shimmer.',
    currency: 'coins',
    price: 1450,
    featured: true,
    accentHex: '#F5C542',
    secondaryHex: '#FF6B2C',
    skinPreset: {
      paintHex: '#232018',
      secondaryHex: '#F5C542',
      paintFinish: 'carbon-fiber',
      decalId: 'gold-telemetry',
      underglowId: 'gold-lux',
      visualEffectId: 'champion-aura',
      styleTag: 'Legendary · Carbon Gold',
    },
  },
  {
    id: 'skin-ember-foundry-se',
    name: 'Ember Foundry Special Edition',
    slot: 'skin',
    shopCategories: ['skins', 'featured', 'collections'],
    collectionName: 'Special Editions',
    rarity: 'special-edition',
    description: 'Limited-edition Type Rush collector skin blending molten orange gradient, carbon fiber, and ember pulse.',
    currency: 'coins',
    price: 1650,
    featured: true,
    accentHex: '#FF5500',
    secondaryHex: '#141519',
    skinPreset: {
      paintHex: '#FF5500',
      secondaryHex: '#141519',
      paintFinish: 'gradient',
      decalId: 'monza-chevrons',
      headlightStyleId: 'crimson-halo',
      underglowId: 'apex-orange',
      visualEffectId: 'ember-shimmer',
      styleTag: 'Special Edition · Animated',
    },
  },
  {
    id: 'skin-solar-carbon',
    name: 'Solar Carbon GT Livery',
    slot: 'skin',
    shopCategories: ['skins', 'collections'],
    collectionName: 'Streak Exclusives',
    rarity: 'special-edition',
    description: '30-Day Streak exclusive gold-telemetry forged carbon finish.',
    currency: 'coins',
    price: 0,
    milestoneOnly: true,
    milestoneDays: 30,
    unlockHint: 'Reach a 30-Day Daily Typing Streak',
    accentHex: '#F5C542',
    secondaryHex: '#18181B',
    decalId: 'gold-telemetry',
    skinPreset: {
      paintHex: '#18181B',
      secondaryHex: '#F5C542',
      paintFinish: 'carbon-fiber',
      decalId: 'gold-telemetry',
      visualEffectId: 'ember-shimmer',
      styleTag: 'Special Edition · Streak',
    },
  },

  // ---- CARS (Chassis Styles — Identical Physics!) ----
  {
    id: 'car-apex-gtr',
    name: 'Apex GT-R Evo',
    slot: 'car',
    shopCategories: ['collections'],
    collectionName: 'Factory Chassis',
    rarity: 'common',
    description: 'Widebody carbon endurance coupe chassis (cosmetic body silhouette).',
    currency: 'coins',
    price: 0,
    accentHex: '#FF6B2C',
    carId: 'apex-gtr',
  },
  {
    id: 'car-stratos-f10',
    name: 'Stratos Formula V10',
    slot: 'car',
    shopCategories: ['collections'],
    collectionName: 'Factory Chassis',
    rarity: 'common',
    description: 'Open-wheel grand prix silhouette (cosmetic chassis only).',
    currency: 'coins',
    price: 0,
    accentHex: '#D92B2B',
    carId: 'stratos-f10',
  },
  {
    id: 'car-valkyrie-lmp',
    name: 'Valkyrie LMP-1',
    slot: 'car',
    shopCategories: ['collections'],
    collectionName: 'Factory Chassis',
    rarity: 'rare',
    description: 'Closed-cockpit endurance prototype silhouette (cosmetic chassis only).',
    currency: 'coins',
    price: 0,
    accentHex: '#1F6FEB',
    carId: 'valkyrie-lmp',
  },
  {
    id: 'car-zenith-gt0',
    name: 'Zenith GT-Zero Hypercar',
    slot: 'car',
    shopCategories: ['featured', 'collections'],
    collectionName: 'Hypercar Atelier',
    rarity: 'legendary',
    description: 'Collector hypercar chassis — identical race physics, unmistakable silhouette.',
    currency: 'coins',
    price: 1800,
    milestoneDays: 60,
    unlockHint: 'Unlock with Rush Coins, 60-Day Streak, or Career Milestones',
    accentHex: '#EAB308',
    carId: 'zenith-gt0',
  },

  // ---- WHEELS & RIM DESIGNS ----
  {
    id: 'wheel-alloy-silver',
    name: 'Forged Alloy Silver',
    slot: 'wheel',
    shopCategories: ['wheels'],
    collectionName: 'Wheel Works',
    rarity: 'common',
    description: 'Classic multi-spoke forged aluminum track rims.',
    currency: 'coins',
    price: 0,
    accentHex: '#CBD5E1',
    wheelStyle: 'alloy-silver',
  },
  {
    id: 'wheel-satin-black',
    name: 'Satin Carbon Black Rims',
    slot: 'wheel',
    shopCategories: ['wheels'],
    collectionName: 'Wheel Works',
    rarity: 'uncommon',
    description: 'Stealth satin-black track rims with crimson brake calipers.',
    currency: 'coins',
    price: 200,
    accentHex: '#334155',
    wheelStyle: 'satin-black',
  },
  {
    id: 'wheel-championship-gold',
    name: 'Championship Gold Rims',
    slot: 'wheel',
    shopCategories: ['wheels', 'featured'],
    collectionName: 'Wheel Works',
    rarity: 'rare',
    description: 'Anodized gold center-lock racing wheels.',
    currency: 'coins',
    price: 450,
    accentHex: '#F5C542',
    wheelStyle: 'championship-gold',
  },
  {
    id: 'wheel-carbon-orange',
    name: 'Apex Carbon Orange Lip',
    slot: 'wheel',
    shopCategories: ['wheels'],
    collectionName: 'Wheel Works',
    rarity: 'epic',
    description: 'Exposed carbon spokes with high-contrast Type Rush orange barrel lip.',
    currency: 'points',
    price: 480,
    accentHex: '#FF6B2C',
    wheelStyle: 'carbon-orange',
  },

  // ---- SPOILERS & BODY APPEARANCE KITS (Visual Only!) ----
  {
    id: 'spoiler-stock',
    name: 'Factory Aero Wing',
    slot: 'spoiler',
    shopCategories: ['spoilers'],
    collectionName: 'Aero Studio',
    rarity: 'common',
    description: 'Original factory rear wing profile.',
    currency: 'coins',
    price: 0,
    accentHex: '#94A3B8',
    spoilerId: 'stock',
  },
  {
    id: 'spoiler-ducktail',
    name: 'Sculpted Carbon Ducktail',
    slot: 'spoiler',
    shopCategories: ['spoilers'],
    collectionName: 'Aero Studio',
    rarity: 'uncommon',
    description: 'Low-profile integrated carbon lip spoiler for clean silhouette.',
    currency: 'points',
    price: 200,
    accentHex: '#64748B',
    spoilerId: 'ducktail',
  },
  {
    id: 'spoiler-gt-wing',
    name: 'GT3 High-Mount Wing',
    slot: 'spoiler',
    shopCategories: ['spoilers', 'featured'],
    collectionName: 'Aero Studio',
    rarity: 'rare',
    description: 'Twin-pylon motorsport carbon wing with sculpted endplates (visual only).',
    currency: 'coins',
    price: 360,
    accentHex: '#FF6B2C',
    spoilerId: 'gt-wing',
  },
  {
    id: 'spoiler-swan-neck',
    name: 'Swan-Neck Endurance Wing',
    slot: 'spoiler',
    shopCategories: ['spoilers'],
    collectionName: 'Aero Studio',
    rarity: 'epic',
    description: 'Top-mounted swan-neck uprights inspired by endurance prototypes.',
    currency: 'coins',
    price: 620,
    accentHex: '#38BDF8',
    spoilerId: 'swan-neck',
  },
  {
    id: 'spoiler-hyper-wing',
    name: 'Dual-Plane Hyper Wing',
    slot: 'spoiler',
    shopCategories: ['spoilers', 'collections'],
    collectionName: 'Hypercar Atelier',
    rarity: 'legendary',
    description: 'Active-style dual-element carbon wing with golden trim endplates.',
    currency: 'coins',
    price: 940,
    accentHex: '#F5C542',
    spoilerId: 'hyper-wing',
  },
  {
    id: 'kit-stock',
    name: 'Factory Bodywork',
    slot: 'body-kit',
    shopCategories: ['spoilers'],
    collectionName: 'Aero Studio',
    rarity: 'common',
    description: 'Clean factory body lines.',
    currency: 'coins',
    price: 0,
    accentHex: '#94A3B8',
    bodyKitId: 'stock',
  },
  {
    id: 'kit-gt-aero',
    name: 'GT Aero Splitter & Canards',
    slot: 'body-kit',
    shopCategories: ['spoilers'],
    collectionName: 'Aero Studio',
    rarity: 'rare',
    description: 'Extended front carbon splitter, dive-plane canards, and rear diffuser fins.',
    currency: 'coins',
    price: 480,
    accentHex: '#FF6B2C',
    bodyKitId: 'gt-aero',
  },
  {
    id: 'kit-widebody',
    name: 'Track Widebody Kit',
    slot: 'body-kit',
    shopCategories: ['spoilers', 'collections'],
    collectionName: 'Aero Studio',
    rarity: 'epic',
    description: 'Flared sculpted fenders, deep side skirts, and aggressive front aero lip.',
    currency: 'points',
    price: 640,
    accentHex: '#C084FC',
    bodyKitId: 'widebody',
  },
  {
    id: 'kit-endurance-pro',
    name: 'Endurance Pro Carbon Kit',
    slot: 'body-kit',
    shopCategories: ['spoilers', 'collections'],
    collectionName: 'Carbon Works',
    rarity: 'legendary',
    description: 'Complete visual carbon endurance package with roof snorkel and aero fins.',
    currency: 'coins',
    price: 1050,
    accentHex: '#F5C542',
    bodyKitId: 'endurance-pro',
  },

  // ---- RACING STRIPES & DECALS ----
  {
    id: 'skin-apex-stripes',
    name: 'Apex Twin Stripes',
    slot: 'decal',
    shopCategories: ['decals'],
    collectionName: 'Track Graphics',
    rarity: 'common',
    description: 'Classic center motorsport twin racing stripes.',
    currency: 'coins',
    price: 250,
    accentHex: '#FF6B2C',
    decalId: 'apex-twin-stripes',
  },
  {
    id: 'skin-checkered-flag',
    name: 'Checkered Heritage Decal',
    slot: 'decal',
    shopCategories: ['decals'],
    collectionName: 'Track Graphics',
    rarity: 'rare',
    description: 'High-contrast checkered flag racing graphic.',
    currency: 'coins',
    price: 400,
    accentHex: '#E5E7EB',
    decalId: 'checkered-flag',
  },
  {
    id: 'skin-monza-chevrons',
    name: 'Monza Aero Chevrons',
    slot: 'decal',
    shopCategories: ['decals', 'featured'],
    collectionName: 'Track Graphics',
    rarity: 'rare',
    description: 'Directional aerodynamic chevron graphics along hood & flanks.',
    currency: 'points',
    price: 380,
    accentHex: '#38BDF8',
    decalId: 'monza-chevrons',
  },
  {
    id: 'skin-gp-heritage',
    name: 'Grand Prix Heritage Bands',
    slot: 'decal',
    shopCategories: ['decals'],
    collectionName: 'Track Graphics',
    rarity: 'epic',
    description: 'Iconic endurance side-band motorsport livery graphic.',
    currency: 'coins',
    price: 750,
    accentHex: '#35B779',
    decalId: 'gp-heritage',
  },

  // ---- PAINT FINISHES, WINDOW TINTS, HEADLIGHTS & UNDERGLOW (Paint Effects) ----
  {
    id: 'finish-matte',
    name: 'Satin Matte Coat',
    slot: 'paint-finish',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'uncommon',
    description: 'Apply stealth matte clearcoat over any paint color.',
    currency: 'points',
    price: 180,
    accentHex: '#64748B',
    paintFinish: 'matte',
  },
  {
    id: 'finish-metallic',
    name: 'Liquid Metallic Flake',
    slot: 'paint-finish',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'rare',
    description: 'Deep metallic flake clearcoat with mirror highlights.',
    currency: 'coins',
    price: 320,
    accentHex: '#38BDF8',
    paintFinish: 'metallic',
  },
  {
    id: 'finish-gradient',
    name: 'Two-Tone Aero Gradient',
    slot: 'paint-finish',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'epic',
    description: 'Smooth dual-tone gradient blend across body panels.',
    currency: 'coins',
    price: 580,
    accentHex: '#FF6B2C',
    paintFinish: 'gradient',
  },
  {
    id: 'finish-carbon-fiber',
    name: 'Twill Carbon-Fiber Weave',
    slot: 'paint-finish',
    shopCategories: ['paint-effects', 'featured'],
    collectionName: 'Carbon Works',
    rarity: 'epic',
    description: 'Visible woven carbon-fiber texture tinted with your chosen paint.',
    currency: 'coins',
    price: 690,
    accentHex: '#272A32',
    paintFinish: 'carbon-fiber',
  },
  {
    id: 'tint-midnight',
    name: 'Midnight Limo Glass Tint',
    slot: 'window-tint',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'uncommon',
    description: 'Deep obsidian canopy tint with glossy reflections.',
    currency: 'points',
    price: 150,
    accentHex: '#0F172A',
    windowTintId: 'midnight',
  },
  {
    id: 'tint-amber-gold',
    name: 'Visor Gold Canopy Tint',
    slot: 'window-tint',
    shopCategories: ['paint-effects'],
    collectionName: 'Luxury Collection',
    rarity: 'rare',
    description: 'Helmet-visor metallic gold reflective windshield tint.',
    currency: 'coins',
    price: 340,
    accentHex: '#F5C542',
    windowTintId: 'amber-gold',
  },
  {
    id: 'tint-cobalt-mirror',
    name: 'Cobalt Mirror Tint',
    slot: 'window-tint',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'rare',
    description: 'Cool sapphire mirrored glass finish.',
    currency: 'points',
    price: 290,
    accentHex: '#38BDF8',
    windowTintId: 'cobalt-mirror',
  },
  {
    id: 'headlight-gt-yellow',
    name: 'GT Endurance Yellow Lamps',
    slot: 'headlight',
    shopCategories: ['paint-effects'],
    collectionName: 'Track Racing',
    rarity: 'uncommon',
    description: 'Classic 24-hour endurance golden-yellow headlamp beams.',
    currency: 'points',
    price: 160,
    accentHex: '#FACC15',
    headlightStyleId: 'gt-yellow',
  },
  {
    id: 'headlight-ice-blue',
    name: 'Laser Ice-Blue Headlights',
    slot: 'headlight',
    shopCategories: ['paint-effects'],
    collectionName: 'Paint Lab',
    rarity: 'rare',
    description: 'Crisp sapphire-white laser headlamp emitters.',
    currency: 'coins',
    price: 280,
    accentHex: '#38BDF8',
    headlightStyleId: 'ice-blue',
  },
  {
    id: 'headlight-crimson-halo',
    name: 'Crimson Apex Halo Lamps',
    slot: 'headlight',
    shopCategories: ['paint-effects'],
    collectionName: 'Special Editions',
    rarity: 'epic',
    description: 'Aggressive ruby-amber motorsport halo DRL signature.',
    currency: 'coins',
    price: 490,
    accentHex: '#EF4444',
    headlightStyleId: 'crimson-halo',
  },
  {
    id: 'underglow-apex-orange',
    name: 'Apex Orange Underglow',
    slot: 'underglow',
    shopCategories: ['paint-effects', 'featured'],
    collectionName: 'Track Lighting',
    rarity: 'rare',
    description: 'Warm motorsport orange underbody asphalt illumination.',
    currency: 'coins',
    price: 390,
    accentHex: '#FF6B2C',
    underglowId: 'apex-orange',
  },
  {
    id: 'underglow-cyan-pulse',
    name: 'Cyan Velocity Underglow',
    slot: 'underglow',
    shopCategories: ['paint-effects'],
    collectionName: 'Track Lighting',
    rarity: 'rare',
    description: 'Cool electric-cyan underbody track glow.',
    currency: 'points',
    price: 340,
    accentHex: '#22D3EE',
    underglowId: 'cyan-pulse',
  },
  {
    id: 'underglow-emerald-track',
    name: 'Emerald Track Underglow',
    slot: 'underglow',
    shopCategories: ['paint-effects'],
    collectionName: 'Track Lighting',
    rarity: 'rare',
    description: 'Vibrant emerald green chassis accent glow.',
    currency: 'points',
    price: 340,
    accentHex: '#35B779',
    underglowId: 'emerald-track',
  },
  {
    id: 'underglow-gold-lux',
    name: 'Sovereign Gold Underglow',
    slot: 'underglow',
    shopCategories: ['paint-effects', 'collections'],
    collectionName: 'Luxury Collection',
    rarity: 'epic',
    description: 'Prestigious warm gold chassis lighting.',
    currency: 'coins',
    price: 620,
    accentHex: '#F5C542',
    underglowId: 'gold-lux',
  },
  {
    id: 'underglow-violet-hyper',
    name: 'Hyper Violet Underglow',
    slot: 'underglow',
    shopCategories: ['paint-effects', 'collections'],
    collectionName: 'Hypercar Atelier',
    rarity: 'epic',
    description: 'Rich ultraviolet chassis illumination.',
    currency: 'coins',
    price: 640,
    accentHex: '#A855F7',
    underglowId: 'violet-hyper',
  },
  {
    id: 'effect-ember-shimmer',
    name: 'Ember Shimmer Aura',
    slot: 'visual-effect',
    shopCategories: ['paint-effects', 'collections'],
    collectionName: 'Special Editions',
    rarity: 'legendary',
    description: 'Subtle animated ember-pulse highlight along your chassis trim.',
    currency: 'coins',
    price: 880,
    accentHex: '#FF6B2C',
    visualEffectId: 'ember-shimmer',
  },
  {
    id: 'effect-champion-aura',
    name: 'Champion Telemetry Aura',
    slot: 'visual-effect',
    shopCategories: ['paint-effects', 'collections'],
    collectionName: 'Apex Championship',
    rarity: 'special-edition',
    description: 'Golden championship light pulse for podium veterans (100% visual).',
    currency: 'points',
    price: 920,
    accentHex: '#F5C542',
    visualEffectId: 'champion-aura',
  },

  // ---- 10 DASHBOARD THEMES ----
  ...DASHBOARD_THEMES.map<CosmeticProductDef>((t) => ({
    id: t.itemId,
    name: t.name,
    slot: 'dashboard-theme',
    shopCategories:
      t.rarity === 'legendary' || t.id === 'modern-sport'
        ? ['dashboard-themes', 'featured']
        : ['dashboard-themes'],
    collectionName: 'Cockpit Telemetry',
    rarity: t.rarity,
    description: t.subtitle,
    currency: t.currency,
    price: t.price,
    featured: t.rarity === 'legendary',
    accentHex: t.accentHex,
    secondaryHex: t.secondaryHex,
    dashboardThemeId: t.id,
  })),

  // ---- PROFILE AVATARS, FRAMES & TITLES (Preserved from Rewards System) ----
  {
    id: 'avatar-apex-helmet',
    name: 'Apex Racing Helmet',
    slot: 'avatar',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'common',
    description: 'Signature full-face carbon visor emblem.',
    currency: 'coins',
    price: 0,
    accentHex: '#FF6B2C',
  },
  {
    id: 'avatar-checkered-crest',
    name: 'Checkered Crest',
    slot: 'avatar',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'uncommon',
    description: 'Twin-flag Grand Prix driver crest.',
    currency: 'coins',
    price: 220,
    accentHex: '#35B779',
  },
  {
    id: 'avatar-turbo-piston',
    name: 'Twin-Turbo Piston',
    slot: 'avatar',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'rare',
    description: 'Precision machined telemetry emblem.',
    currency: 'points',
    price: 320,
    accentHex: '#38BDF8',
  },
  {
    id: 'avatar-telemetry-crown',
    name: 'Velocity Crown',
    slot: 'avatar',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'epic',
    description: 'Elite league championship crest.',
    currency: 'coins',
    price: 850,
    accentHex: '#F5C542',
  },
  {
    id: 'frame-slate-steel',
    name: 'Slate Steel Frame',
    slot: 'frame',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'common',
    description: 'Clean motorsport carbon border.',
    currency: 'coins',
    price: 0,
    accentHex: '#4B5563',
  },
  {
    id: 'frame-racing-orange',
    name: 'Apex Orange Trim',
    slot: 'frame',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'rare',
    description: 'High-visibility TYPE RUSH racing trim.',
    currency: 'coins',
    price: 300,
    accentHex: '#FF6B2C',
  },
  {
    id: 'frame-carbon-flame',
    name: 'Carbon Apex Flame',
    slot: 'frame',
    shopCategories: ['collections'],
    collectionName: 'Streak Exclusives',
    rarity: 'special-edition',
    description: '14-Day Streak exclusive forged carbon & ember frame.',
    currency: 'coins',
    price: 0,
    milestoneOnly: true,
    milestoneDays: 14,
    unlockHint: 'Reach a 14-Day Daily Typing Streak',
    accentHex: '#38BDF8',
  },
  {
    id: 'frame-gold-circuit',
    name: 'Championship Gold Ring',
    slot: 'frame',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'epic',
    description: 'Brushed gold telemetry border.',
    currency: 'coins',
    price: 700,
    accentHex: '#F5C542',
  },
  {
    id: 'frame-grandmaster-halo',
    name: 'Grandmaster Crimson Halo',
    slot: 'frame',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'legendary',
    description: 'Prestigious crimson-titanium border for elite drivers.',
    currency: 'coins',
    price: 1400,
    accentHex: '#EF4444',
  },
  {
    id: 'title-rookie-driver',
    name: 'Circuit Driver',
    slot: 'title',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'common',
    description: 'Official TYPE RUSH grid license title.',
    currency: 'coins',
    price: 0,
    accentHex: '#A5A9B0',
  },
  {
    id: 'title-apex-hunter',
    name: 'Apex Hunter',
    slot: 'title',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'uncommon',
    description: 'Earned by drivers who live on the racing line.',
    currency: 'points',
    price: 200,
    accentHex: '#FF6B2C',
  },
  {
    id: 'title-precision-ace',
    name: 'Precision Ace',
    slot: 'title',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'rare',
    description: 'Reserved for crisp, mistake-free keystroke control.',
    currency: 'coins',
    price: 500,
    accentHex: '#35B779',
  },
  {
    id: 'title-velocity-architect',
    name: 'Velocity Architect',
    slot: 'title',
    shopCategories: ['collections'],
    collectionName: 'Driver Identity',
    rarity: 'epic',
    description: 'Master of sustained high-WPM endurance pace.',
    currency: 'points',
    price: 750,
    accentHex: '#38BDF8',
  },
  {
    id: 'title-grand-apex-legend',
    name: 'Grand Apex Typist',
    slot: 'title',
    shopCategories: ['collections'],
    collectionName: 'Streak Exclusives',
    rarity: 'special-edition',
    description: '100-Day Streak Legendary Typing Title.',
    currency: 'coins',
    price: 0,
    milestoneOnly: true,
    milestoneDays: 100,
    unlockHint: 'Reach a 100-Day Daily Typing Streak',
    accentHex: '#EF4444',
  },
];

export const COSMETIC_PRODUCT_MAP: Record<string, CosmeticProductDef> = COSMETIC_PRODUCTS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<string, CosmeticProductDef>
);

export const DEFAULT_OWNED_COSMETIC_IDS: string[] = COSMETIC_PRODUCTS.filter(
  (p) => p.price === 0 && !p.milestoneOnly
).map((p) => p.id);
