import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  Check,
  Coins,
  Columns2,
  Gauge,
  Lock,
  Palette,
  Play,
  RotateCcw,
  RotateCw,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  Volume2,
  Wrench,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { soundEngine } from '../audio/soundEngine';
import type {
  CarDecalId,
  CarModelId,
  UserProfile,
  WheelStyleId,
} from '../types/game';
import { CARS, PAINT_SWATCHES } from '../data/cars';
import {
  COSMETIC_PRODUCTS,
  COSMETIC_PRODUCT_MAP,
  DASHBOARD_THEMES,
  DEFAULT_CAR_LOADOUT,
  DEFAULT_DASHBOARD_CUSTOMIZATION,
  RARITY_META,
  type CarCosmeticLoadout,
  type CosmeticProductDef,
  type DashboardCustomization,
} from '../data/cosmetics';
import { DEFAULT_OWNED_ITEM_IDS } from '../engine/progressionEngine';

type GarageTab = 'skins' | 'aero' | 'dashboard' | 'compare';
type GarageAngle = 'hero' | 'front' | 'side' | 'rear' | 'top';

interface GarageScreenProps {
  profile: UserProfile;
  disabledCars: CarModelId[];
  initialPreviewItem?: CosmeticProductDef | null;
  onPreviewCar: (
    carId: CarModelId,
    color: string,
    decalId: CarDecalId,
    wheelStyle: WheelStyleId,
    cosmeticLoadout?: CarCosmeticLoadout
  ) => void;
  onRotateCar: (deltaYaw: number) => void;
  onZoomGarage: (deltaZoom: number) => void;
  onSetGarageAngle: (angle: GarageAngle) => void;
  onSaveGarageSetup: (params: {
    carId: CarModelId;
    color: string;
    decalId: CarDecalId;
    wheelStyle: WheelStyleId;
    numberPlateText: string;
    secondaryHex: string;
    dashboardCustomization: DashboardCustomization;
  }) => void;
  onEquipItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onPurchaseItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenShop: () => void;
  onOpenDailyChallenge: () => void;
  onBack: () => void;
  onStartRaceWithCar: (
    carId: CarModelId,
    color: string,
    decalId: CarDecalId,
    wheelStyle: WheelStyleId
  ) => void;
}

const CAMERA_ANGLES: Array<{ id: GarageAngle; label: string }> = [
  { id: 'hero', label: 'Hero' },
  { id: 'front', label: 'Front' },
  { id: 'side', label: 'Side' },
  { id: 'rear', label: 'Rear' },
  { id: 'top', label: 'Top' },
];

export const GarageScreen: React.FC<GarageScreenProps> = ({
  profile,
  disabledCars,
  initialPreviewItem,
  onPreviewCar,
  onRotateCar,
  onZoomGarage,
  onSetGarageAngle,
  onSaveGarageSetup,
  onEquipItem,
  onPurchaseItem,
  onOpenShop,
  onOpenDailyChallenge,
  onBack,
  onStartRaceWithCar,
}) => {
  const [tab, setTab] = useState<GarageTab>(() =>
    initialPreviewItem?.slot === 'dashboard-theme' ? 'dashboard' : 'skins'
  );
  const [selectedId, setSelectedId] = useState<CarModelId>(profile.selectedCarId);
  const [activeAngle, setActiveAngle] = useState<GarageAngle>('hero');
  const [loadoutDraft, setLoadoutDraft] = useState<CarCosmeticLoadout>(() => ({
    ...DEFAULT_CAR_LOADOUT,
    ...(profile.carLoadout || {}),
    paintHex:
      profile.carLoadout?.paintHex ||
      profile.carColors[profile.selectedCarId] ||
      CARS[0].defaultColor,
    decalId: profile.carLoadout?.decalId || profile.carDecals[profile.selectedCarId] || 'none',
    wheelStyle:
      profile.carLoadout?.wheelStyle || profile.carWheels[profile.selectedCarId] || 'alloy-silver',
  }));
  const [dashDraft, setDashDraft] = useState<DashboardCustomization>(() => ({
    ...DEFAULT_DASHBOARD_CUSTOMIZATION,
    ...(profile.dashboardCustomization || {}),
  }));
  const [previewThemeId, setPreviewThemeId] = useState(
    initialPreviewItem?.dashboardThemeId || profile.equippedDashboardThemeId || 'classic-racing'
  );
  const [previewLockedItem, setPreviewLockedItem] = useState<CosmeticProductDef | null>(
    initialPreviewItem || null
  );
  const [compareLeftId, setCompareLeftId] = useState<string>('skin-papaya-factory');
  const [compareRightId, setCompareRightId] = useState<string>('skin-apex-champion-gold');
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const ownedSet = useMemo(() => {
    const s = new Set<string>([
      ...DEFAULT_OWNED_ITEM_IDS,
      ...(profile.inventory?.ownedItemIds || []),
    ]);
    for (const p of COSMETIC_PRODUCTS) {
      if (p.carId && profile.unlockedCars?.includes(p.carId)) s.add(p.id);
      if (p.decalId && profile.unlockedDecals?.includes(p.decalId)) s.add(p.id);
    }
    return s;
  }, [profile.inventory, profile.unlockedCars, profile.unlockedDecals]);

  const skins = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'skin'), []);
  const wheels = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'wheel'), []);
  const spoilers = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'spoiler'), []);
  const bodyKits = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'body-kit'), []);
  const paintFinishes = useMemo(
    () => COSMETIC_PRODUCTS.filter((p) => p.slot === 'paint-finish'),
    []
  );
  const decals = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'decal'), []);
  const windowTints = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'window-tint'), []);
  const headlights = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'headlight'), []);
  const underglows = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'underglow'), []);
  const effects = useMemo(() => COSMETIC_PRODUCTS.filter((p) => p.slot === 'visual-effect'), []);

  const activeCar = CARS.find((c) => c.id === selectedId) || CARS[0];
  const isCarUnlocked =
    (profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp']).includes(selectedId) &&
    !disabledCars.includes(selectedId);

  const notify = (msg: string) => {
    setSavedNotice(msg);
    window.setTimeout(() => setSavedNotice(null), 2400);
  };

  const apply3DPreview = (carId: CarModelId, nextLoadout: CarCosmeticLoadout) => {
    setLoadoutDraft(nextLoadout);
    onPreviewCar(
      carId,
      nextLoadout.paintHex,
      nextLoadout.decalId,
      nextLoadout.wheelStyle,
      nextLoadout
    );
  };

  const handleSelectCar = (carId: CarModelId) => {
    setSelectedId(carId);
    apply3DPreview(carId, loadoutDraft);
  };

  const handleSelectCosmetic = async (item: CosmeticProductDef) => {
    const owned = ownedSet.has(item.id);
    const nextLoadout: CarCosmeticLoadout = { ...loadoutDraft };

    if (item.slot === 'skin' && item.skinPreset) {
      nextLoadout.skinId = item.id;
      nextLoadout.paintHex = item.skinPreset.paintHex;
      nextLoadout.secondaryHex = item.skinPreset.secondaryHex;
      nextLoadout.paintFinish = item.skinPreset.paintFinish;
      if (item.skinPreset.decalId) nextLoadout.decalId = item.skinPreset.decalId;
      if (item.skinPreset.underglowId) nextLoadout.underglowId = item.skinPreset.underglowId;
      if (item.skinPreset.headlightStyleId)
        nextLoadout.headlightStyleId = item.skinPreset.headlightStyleId;
      if (item.skinPreset.visualEffectId)
        nextLoadout.visualEffectId = item.skinPreset.visualEffectId;
    } else if (item.slot === 'wheel' && item.wheelStyle) {
      nextLoadout.wheelStyle = item.wheelStyle;
    } else if (item.slot === 'spoiler' && item.spoilerId) {
      nextLoadout.spoilerId = item.spoilerId;
    } else if (item.slot === 'body-kit' && item.bodyKitId) {
      nextLoadout.bodyKitId = item.bodyKitId;
    } else if (item.slot === 'paint-finish' && item.paintFinish) {
      nextLoadout.paintFinish = item.paintFinish;
    } else if (item.slot === 'decal' && item.decalId) {
      nextLoadout.decalId = item.decalId;
    } else if (item.slot === 'window-tint' && item.windowTintId) {
      nextLoadout.windowTintId = item.windowTintId;
    } else if (item.slot === 'headlight' && item.headlightStyleId) {
      nextLoadout.headlightStyleId = item.headlightStyleId;
    } else if (item.slot === 'underglow' && item.underglowId) {
      nextLoadout.underglowId = item.underglowId;
    } else if (item.slot === 'visual-effect' && item.visualEffectId) {
      nextLoadout.visualEffectId = item.visualEffectId;
    }

    apply3DPreview(selectedId, nextLoadout);

    if (owned) {
      setPreviewLockedItem(null);
      setBusyId(item.id);
      const res = await onEquipItem(item.id);
      setBusyId(null);
      if (res.ok) notify(`Equipped ${item.name}`);
    } else {
      setPreviewLockedItem(item);
    }
  };

  const handleQuickUnlockPreview = async () => {
    if (!previewLockedItem) return;
    setBusyId(previewLockedItem.id);
    const res = await onPurchaseItem(previewLockedItem.id);
    setBusyId(null);
    if (res.ok) {
      await onEquipItem(previewLockedItem.id);
      notify(`Unlocked & Equipped ${previewLockedItem.name}!`);
      setPreviewLockedItem(null);
    } else {
      notify(res.error || 'Insufficient virtual currency.');
    }
  };

  const handleSave = () => {
    if (!isCarUnlocked) return;
    onSaveGarageSetup({
      carId: selectedId,
      color: loadoutDraft.paintHex,
      decalId: loadoutDraft.decalId,
      wheelStyle: loadoutDraft.wheelStyle,
      numberPlateText: loadoutDraft.numberPlateText,
      secondaryHex: loadoutDraft.secondaryHex,
      dashboardCustomization: dashDraft,
    });
    notify('Garage & Dashboard Setup Saved');
  };

  const activeDashTheme =
    DASHBOARD_THEMES.find((t) => t.id === previewThemeId) || DASHBOARD_THEMES[0];
  const compareLeft = COSMETIC_PRODUCT_MAP[compareLeftId] || skins[0];
  const compareRight = COSMETIC_PRODUCT_MAP[compareRightId] || skins[1] || skins[0];

  const renderSlotChips = (label: string, items: CosmeticProductDef[], currentVal: string, getVal: (p: CosmeticProductDef) => string) => (
    <div className="space-y-1">
      <div className="text-[11px] font-semibold text-[#A5A9B0] uppercase tracking-wider">{label}</div>
      <div className="flex flex-wrap gap-1.5">
        {items.map((item) => {
          const owned = ownedSet.has(item.id);
          const active = currentVal === getVal(item);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectCosmetic(item)}
              className={`h-7 px-2.5 rounded border text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? 'bg-[#FF6B2C]/22 border-[#FF6B2C] text-white'
                  : owned
                    ? 'bg-[#1D2026] border-[#303540] text-[#D1D5DB] hover:border-white/30'
                    : 'bg-[#15171C] border-[#292D36] text-[#8E95A0] hover:text-white'
              }`}
            >
              <span
                className="w-2.5 h-2.5 rounded-full border border-white/25"
                style={{ backgroundColor: item.accentHex }}
              />
              {!owned && <Lock className="w-3 h-3 text-[#F5C542]" />}
              <span>{item.name}</span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-10 pointer-events-none flex flex-col justify-between p-3 md:p-5">
      {/* Top Bar: Unobstructed 3D Showroom Center */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="pointer-events-auto flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onBack}
            className="h-10 px-3.5 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Home</span>
          </button>

          <div className="bg-[#17191D]/92 border border-[#2E333B] rounded-md px-3.5 py-2">
            <h1 className="font-display font-bold text-xl tracking-wide text-white leading-none flex items-center gap-2">
              <span>{activeCar.name}</span>
              {!isCarUnlocked && <Lock className="w-4 h-4 text-[#FF6B2C]" />}
            </h1>
            <p className="text-[11px] text-[#A5A9B0] mt-0.5 inline-flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 text-[#35B779]" />
              <span>Visual Customization Only · Identical Race Physics</span>
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2 bg-[#17191D]/92 border border-[#2E333B] rounded-md px-3 py-1.5 text-xs">
            <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#F5C542]">
              <Coins className="w-3.5 h-3.5" />
              {(profile.rushCoins || 0).toLocaleString()}
            </span>
            <span className="text-[#4B515C]">|</span>
            <span className="inline-flex items-center gap-1 font-mono-num font-bold text-[#38BDF8]">
              <Star className="w-3.5 h-3.5" />
              {(profile.rushPoints || 0).toLocaleString()}
            </span>
            <button
              type="button"
              onClick={onOpenShop}
              className="ml-1 h-7 px-2.5 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-[11px] font-semibold text-white inline-flex items-center gap-1 cursor-pointer"
            >
              <ShoppingBag className="w-3 h-3" />
              <span>Shop</span>
            </button>
          </div>
        </div>

        {/* 3D Camera Rotation, Zoom, Engine Rev & Angle Preset Controls */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => soundEngine.playCarSelect(activeCar.engineProfile)}
            className="h-9 px-3 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#FF6B2C]/60 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Volume2 className="w-3.5 h-3.5 text-[#FF6B2C]" />
            <span>Rev Engine</span>
          </button>
          <div className="flex items-center gap-1 bg-[#17191D]/92 border border-[#343942] rounded-md p-1">
            <Camera className="w-3.5 h-3.5 text-[#FF6B2C] mx-1.5" />
            {CAMERA_ANGLES.map((ang) => (
              <button
                key={ang.id}
                type="button"
                onClick={() => {
                  setActiveAngle(ang.id);
                  onSetGarageAngle(ang.id);
                }}
                className={`h-7 px-2 rounded text-[11px] font-semibold cursor-pointer ${
                  activeAngle === ang.id
                    ? 'bg-[#FF6B2C] text-white'
                    : 'text-[#A5A9B0] hover:text-white'
                }`}
              >
                {ang.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            aria-label="Zoom in"
            onClick={() => onZoomGarage(-0.8)}
            className="h-9 w-9 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#343942] text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomIn className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Zoom out"
            onClick={() => onZoomGarage(0.8)}
            className="h-9 w-9 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#343942] text-white flex items-center justify-center cursor-pointer"
          >
            <ZoomOut className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Rotate car left"
            onClick={() => onRotateCar(-0.55)}
            className="h-9 w-9 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#343942] text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Rotate car right"
            onClick={() => onRotateCar(0.55)}
            className="h-9 w-9 rounded-md bg-[#17191D]/92 hover:bg-[#24272C] border border-[#343942] text-white flex items-center justify-center cursor-pointer"
          >
            <RotateCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Previewing Locked Cosmetic Banner */}
      {previewLockedItem && (
        <div className="pointer-events-auto self-center bg-[#17191D]/95 border border-[#F5C542]/55 rounded-md px-4 py-2 flex flex-wrap items-center gap-3 text-xs shadow-lg">
          <span className="text-white">
            Live 3D Preview: <strong className="text-[#F5C542]">{previewLockedItem.name}</strong>{' '}
            ({RARITY_META[previewLockedItem.rarity].label})
          </span>
          {previewLockedItem.milestoneOnly ? (
            <span className="text-[#FF6B2C] font-semibold">
              {previewLockedItem.unlockHint || `${previewLockedItem.milestoneDays}-Day Streak Reward`}
            </span>
          ) : (
            <button
              type="button"
              disabled={busyId === previewLockedItem.id}
              onClick={handleQuickUnlockPreview}
              className="h-7 px-3 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-white font-semibold cursor-pointer"
            >
              Unlock for {previewLockedItem.price.toLocaleString()}{' '}
              {previewLockedItem.currency === 'points' ? 'Rush Points' : 'Rush Coins'}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenShop}
            className="text-[#A5A9B0] hover:text-white underline cursor-pointer"
          >
            Open Shop
          </button>
        </div>
      )}

      {/* Unified Bottom Garage Customization Dock */}
      <div className="pointer-events-auto w-full max-w-6xl mx-auto bg-[#17191D]/95 border border-[#2E333B] rounded-lg p-3.5 md:p-4 space-y-3 max-h-[46vh] overflow-y-auto">
        {/* Dock Tab Bar + Save/Race Controls */}
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-[#2A2E35]">
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'skins', label: 'Chassis & Skins', icon: <Palette className="w-3.5 h-3.5" /> },
                { id: 'aero', label: 'Aero, Paint & Lighting', icon: <Wrench className="w-3.5 h-3.5" /> },
                { id: 'dashboard', label: 'Dashboard HUD Themes', icon: <Gauge className="w-3.5 h-3.5" /> },
                { id: 'compare', label: 'Compare Styles', icon: <Columns2 className="w-3.5 h-3.5" /> },
              ] as Array<{ id: GarageTab; label: string; icon: React.ReactNode }>
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`h-8 px-3 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                  tab === t.id
                    ? 'bg-[#FF6B2C] text-white'
                    : 'bg-[#22252C] text-[#A5A9B0] hover:text-white'
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {savedNotice && (
              <span className="text-xs font-semibold text-[#35B779] hidden sm:inline">
                {savedNotice}
              </span>
            )}
            <button
              type="button"
              disabled={!isCarUnlocked}
              onClick={handleSave}
              className="h-9 px-3.5 rounded-md bg-[#24272C] hover:bg-[#2F343C] disabled:opacity-45 border border-[#3A404A] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Check className="w-3.5 h-3.5 text-[#35B779]" />
              <span>Save Setup</span>
            </button>
            <button
              type="button"
              disabled={!isCarUnlocked}
              onClick={() => {
                handleSave();
                onStartRaceWithCar(
                  selectedId,
                  loadoutDraft.paintHex,
                  loadoutDraft.decalId,
                  loadoutDraft.wheelStyle
                );
              }}
              className="h-9 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] disabled:opacity-45 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" />
              <span>Race</span>
            </button>
          </div>
        </div>

        {/* TAB 1: Chassis & 16 Car Skins */}
        {tab === 'skins' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {CARS.map((car) => {
                const isSelected = car.id === selectedId;
                const unlocked =
                  (profile.unlockedCars || ['apex-gtr', 'stratos-f10', 'valkyrie-lmp']).includes(
                    car.id
                  ) && !disabledCars.includes(car.id);
                return (
                  <button
                    key={car.id}
                    type="button"
                    onClick={() => handleSelectCar(car.id)}
                    className={`p-2 rounded-md border text-left cursor-pointer ${
                      isSelected
                        ? 'bg-[#24272C] border-[#FF6B2C] text-white'
                        : 'bg-[#1D2025] border-[#2E333B] text-[#A5A9B0] hover:text-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display font-bold text-sm truncate">{car.name}</span>
                      {!unlocked && <Lock className="w-3 h-3 text-[#FF6B2C] shrink-0" />}
                    </div>
                    <div className="text-[10px] text-[#A5A9B0] truncate">
                      {unlocked ? car.category.replace(' · Unlockable', '') : 'Unlockable Chassis'}
                    </div>
                  </button>
                );
              })}
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#A5A9B0] uppercase tracking-wider">
                  Original Car Skins ({skins.length} Visual Liveries — Click any to Preview in 3D)
                </span>
                <button
                  type="button"
                  onClick={onOpenShop}
                  className="text-xs font-semibold text-[#FF6B2C] hover:underline cursor-pointer"
                >
                  Browse Full Cosmetic Shop
                </button>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
                {skins.map((skin) => {
                  const owned = ownedSet.has(skin.id);
                  const active = loadoutDraft.skinId === skin.id;
                  const rarity = RARITY_META[skin.rarity];
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      onClick={() => handleSelectCosmetic(skin)}
                      className={`p-2 rounded-md border text-left transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#252A33] border-[#FF6B2C]'
                          : 'bg-[#1B1E24] border-[#2E333D] hover:border-white/30'
                      }`}
                    >
                      <div
                        className="h-6 rounded-sm mb-1.5 border border-white/15"
                        style={{
                          background: `linear-gradient(135deg, ${skin.accentHex}, ${skin.secondaryHex || '#17191D'})`,
                        }}
                      />
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-[11px] font-semibold text-white truncate">
                          {skin.name}
                        </span>
                        {!owned && <Lock className="w-3 h-3 text-[#F5C542] shrink-0" />}
                      </div>
                      <div className="text-[9px] uppercase font-bold" style={{ color: rarity.color }}>
                        {rarity.label}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: Aero, Paint, Wheels, Spoilers, Lights, Underglow & Number Plate */}
        {tab === 'aero' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-semibold text-[#A5A9B0] uppercase">Base Paint</span>
                {PAINT_SWATCHES.map((swatch) => {
                  const active = loadoutDraft.paintHex.toLowerCase() === swatch.hex.toLowerCase();
                  return (
                    <button
                      key={swatch.id}
                      type="button"
                      title={swatch.name}
                      onClick={() =>
                        apply3DPreview(selectedId, { ...loadoutDraft, paintHex: swatch.hex })
                      }
                      className={`w-6 h-6 rounded-full border-2 cursor-pointer ${
                        active ? 'border-white scale-110' : 'border-[#3A3F47]'
                      }`}
                      style={{ backgroundColor: swatch.hex }}
                    />
                  );
                })}
              </div>

              <div className="flex items-center gap-2">
                <label htmlFor="garage-plate" className="text-[11px] font-semibold text-[#A5A9B0] uppercase">
                  Number Plate
                </label>
                <input
                  id="garage-plate"
                  type="text"
                  maxLength={8}
                  value={loadoutDraft.numberPlateText}
                  onChange={(e) => {
                    const cleaned = e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, '');
                    apply3DPreview(selectedId, { ...loadoutDraft, numberPlateText: cleaned });
                  }}
                  placeholder="RUSH-01"
                  className="w-28 h-7 px-2 rounded bg-[#14161A] border border-[#363C47] font-mono-num text-xs text-white uppercase"
                />
                <button
                  type="button"
                  onClick={onOpenDailyChallenge}
                  className="text-[11px] font-semibold text-[#FF6B2C] hover:underline cursor-pointer"
                >
                  Daily Decals
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {renderSlotChips('Paint Finishes', paintFinishes, loadoutDraft.paintFinish, (p) => p.paintFinish || '')}
              {renderSlotChips('Wheel Rims', wheels, loadoutDraft.wheelStyle, (p) => p.wheelStyle || '')}
              {renderSlotChips('Rear Spoilers', spoilers, loadoutDraft.spoilerId, (p) => p.spoilerId || '')}
              {renderSlotChips('Body Kits', bodyKits, loadoutDraft.bodyKitId, (p) => p.bodyKitId || '')}
              {renderSlotChips('Racing Decals', decals, loadoutDraft.decalId, (p) => p.decalId || '')}
              {renderSlotChips('Window Tints', windowTints, loadoutDraft.windowTintId, (p) => p.windowTintId || '')}
              {renderSlotChips('Headlight Styles', headlights, loadoutDraft.headlightStyleId, (p) => p.headlightStyleId || '')}
              {renderSlotChips('Underglow & Effects', [...underglows, ...effects], loadoutDraft.underglowId, (p) => p.underglowId || p.visualEffectId || '')}
            </div>
          </div>
        )}

        {/* TAB 3: 10 Dashboard HUD Themes & Instrument Settings */}
        {tab === 'dashboard' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            <div className="lg:col-span-7 space-y-2">
              <div className="text-[11px] font-semibold text-[#A5A9B0] uppercase tracking-wider">
                10 Live Race Dashboard Themes (All Speed, WPM & Accuracy Readings Stay 100% Accurate)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                {DASHBOARD_THEMES.map((theme) => {
                  const owned = ownedSet.has(theme.itemId);
                  const equipped = profile.equippedDashboardThemeId === theme.id;
                  const selected = previewThemeId === theme.id;
                  return (
                    <button
                      key={theme.id}
                      type="button"
                      onClick={async () => {
                        setPreviewThemeId(theme.id);
                        const prod = COSMETIC_PRODUCT_MAP[theme.itemId];
                        if (owned) {
                          setPreviewLockedItem(null);
                          const res = await onEquipItem(theme.itemId);
                          if (res.ok) notify(`Equipped ${theme.name} Dashboard`);
                        } else if (prod) {
                          setPreviewLockedItem(prod);
                        }
                      }}
                      className={`p-2 rounded-md border text-left cursor-pointer ${
                        selected
                          ? 'border-[#FF6B2C] bg-[#252A33]'
                          : 'border-[#2E333D] bg-[#1B1E24] hover:border-white/30'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span
                          className="w-3 h-3 rounded-full"
                          style={{ backgroundColor: theme.accentHex }}
                        />
                        {equipped ? (
                          <Check className="w-3 h-3 text-[#35B779]" />
                        ) : !owned ? (
                          <Lock className="w-3 h-3 text-[#F5C542]" />
                        ) : null}
                      </div>
                      <div className="text-[11px] font-semibold text-white truncate mt-1">
                        {theme.name}
                      </div>
                      <div className="text-[9px] text-[#9BA1AB] uppercase">{theme.speedometerStyle}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Mini HUD Preview + Instrument Toggles */}
            <div className="lg:col-span-5 space-y-2.5">
              <div
                className="rounded-lg p-3 border"
                style={{
                  backgroundColor: activeDashTheme.panelBg,
                  borderColor: activeDashTheme.panelBorder,
                  boxShadow: activeDashTheme.glowShadow,
                }}
              >
                <div className="flex items-center justify-between text-[10px] uppercase tracking-wider" style={{ color: activeDashTheme.mutedHex }}>
                  <span>{activeDashTheme.name} Preview</span>
                  <span style={{ color: activeDashTheme.accentHex }}>POS P1 / 8</span>
                </div>
                <div className="flex items-baseline justify-between mt-1.5">
                  <div>
                    <span className="font-mono-num text-2xl font-bold" style={{ color: activeDashTheme.textHex }}>
                      264
                    </span>
                    <span className="text-[10px] ml-1" style={{ color: activeDashTheme.mutedHex }}>
                      KM/H
                    </span>
                  </div>
                  <div className="font-mono-num text-sm font-bold" style={{ color: activeDashTheme.accentHex }}>
                    82 WPM · 98.4%
                  </div>
                </div>
                <div className="mt-2 flex gap-1">
                  {Array.from({ length: 12 }).map((_, i) => (
                    <div
                      key={i}
                      className="h-1.5 flex-1 rounded-xs"
                      style={{
                        backgroundColor:
                          i < 9
                            ? i < 5
                              ? activeDashTheme.rpmColors[0]
                              : i < 8
                                ? activeDashTheme.rpmColors[1]
                                : activeDashTheme.rpmColors[2]
                            : 'rgba(255,255,255,0.12)',
                      }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                <select
                  aria-label="Speedometer style"
                  value={dashDraft.speedometerStyle}
                  onChange={(e) =>
                    setDashDraft((prev) => ({
                      ...prev,
                      speedometerStyle: e.target.value as DashboardCustomization['speedometerStyle'],
                    }))
                  }
                  className="h-8 px-2 rounded bg-[#14161A] border border-[#343A46] text-white"
                >
                  <option value="dial">Speedometer: Dial</option>
                  <option value="digital">Speedometer: Digital</option>
                  <option value="bar">Speedometer: Bar</option>
                </select>
                <select
                  aria-label="RPM gauge style"
                  value={dashDraft.rpmBarStyle}
                  onChange={(e) =>
                    setDashDraft((prev) => ({
                      ...prev,
                      rpmBarStyle: e.target.value as DashboardCustomization['rpmBarStyle'],
                    }))
                  }
                  className="h-8 px-2 rounded bg-[#14161A] border border-[#343A46] text-white"
                >
                  <option value="segmented">RPM: Segmented</option>
                  <option value="smooth">RPM: Smooth Bar</option>
                  <option value="minimal">RPM: Minimal</option>
                </select>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: Side-by-Side Cosmetic Style Comparison */}
        {tab === 'compare' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold text-white inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#35B779]" />
                Side-by-Side Visual Comparison — Both Styles Have 100% Identical Race Physics
              </span>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { val: compareLeftId, setVal: setCompareLeftId, item: compareLeft, label: 'Style A' },
                { val: compareRightId, setVal: setCompareRightId, item: compareRight, label: 'Style B' },
              ].map((side) => (
                <div
                  key={side.label}
                  className="bg-[#1B1E24] border border-[#2F343E] rounded-md p-3 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase text-[#A5A9B0]">{side.label}</span>
                    <select
                      value={side.val}
                      onChange={(e) => side.setVal(e.target.value)}
                      className="h-7 px-2 rounded bg-[#14161A] border border-[#343A46] text-xs text-white"
                    >
                      {skins.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({RARITY_META[s.rarity].label})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div
                    className="h-10 rounded border border-white/15"
                    style={{
                      background: `linear-gradient(135deg, ${side.item.accentHex}, ${side.item.secondaryHex || '#14161A'})`,
                    }}
                  />
                  <div className="grid grid-cols-3 gap-2 text-[11px]">
                    <div>
                      <span className="text-[#8E95A0] block">Finish</span>
                      <strong className="text-white uppercase">
                        {side.item.skinPreset?.paintFinish || 'gloss'}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#8E95A0] block">Rarity</span>
                      <strong style={{ color: RARITY_META[side.item.rarity].color }}>
                        {RARITY_META[side.item.rarity].label}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[#8E95A0] block">Physics Bonus</span>
                      <strong className="text-[#35B779]">0% (Fair)</strong>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
