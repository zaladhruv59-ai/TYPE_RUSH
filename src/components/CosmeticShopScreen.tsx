import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Coins,
  Eye,
  Lock,
  Palette,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Star,
  X,
} from 'lucide-react';
import type { UserProfile } from '../types/game';
import {
  COSMETIC_PRODUCTS,
  DASHBOARD_THEME_MAP,
  RARITY_META,
  type CosmeticProductDef,
  type CosmeticRarity,
  type CosmeticShopCategory,
} from '../data/cosmetics';
import { DEFAULT_OWNED_ITEM_IDS } from '../engine/progressionEngine';

interface CosmeticShopScreenProps {
  profile: UserProfile;
  onPurchaseItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onEquipItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onPreviewInGarage: (item: CosmeticProductDef) => void;
  onOpenRewards: () => void;
  onBack: () => void;
}

const SHOP_CATEGORIES: Array<{ id: CosmeticShopCategory; label: string }> = [
  { id: 'featured', label: 'Featured' },
  { id: 'skins', label: 'Car Skins' },
  { id: 'wheels', label: 'Wheels' },
  { id: 'spoilers', label: 'Spoilers & Kits' },
  { id: 'decals', label: 'Decals' },
  { id: 'paint-effects', label: 'Paint & Lighting' },
  { id: 'dashboard-themes', label: 'Dashboard Themes' },
  { id: 'collections', label: 'Collections' },
];

const RARITY_FILTERS: Array<{ id: CosmeticRarity | 'all'; label: string }> = [
  { id: 'all', label: 'All Rarities' },
  { id: 'common', label: 'Common' },
  { id: 'uncommon', label: 'Uncommon' },
  { id: 'rare', label: 'Rare' },
  { id: 'epic', label: 'Epic' },
  { id: 'legendary', label: 'Legendary' },
  { id: 'special-edition', label: 'Special Edition' },
];

export const CosmeticShopScreen: React.FC<CosmeticShopScreenProps> = ({
  profile,
  onPurchaseItem,
  onEquipItem,
  onPreviewInGarage,
  onOpenRewards,
  onBack,
}) => {
  const [category, setCategory] = useState<CosmeticShopCategory>('featured');
  const [rarityFilter, setRarityFilter] = useState<CosmeticRarity | 'all'>('all');
  const [confirmItem, setConfirmItem] = useState<CosmeticProductDef | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const ownedSet = useMemo(() => {
    const s = new Set<string>([
      ...DEFAULT_OWNED_ITEM_IDS,
      ...(profile.inventory?.ownedItemIds || []),
    ]);
    return s;
  }, [profile.inventory]);

  const isOwned = (item: CosmeticProductDef) => {
    if (ownedSet.has(item.id)) return true;
    if (item.carId && profile.unlockedCars?.includes(item.carId)) return true;
    if (item.decalId && profile.unlockedDecals?.includes(item.decalId)) return true;
    return false;
  };

  const isEquipped = (item: CosmeticProductDef) => {
    const loadout = profile.carLoadout;
    switch (item.slot) {
      case 'skin':
        return loadout?.skinId === item.id;
      case 'car':
        return profile.selectedCarId === item.carId;
      case 'wheel':
        return loadout?.wheelStyle === item.wheelStyle;
      case 'spoiler':
        return loadout?.spoilerId === item.spoilerId;
      case 'body-kit':
        return loadout?.bodyKitId === item.bodyKitId;
      case 'decal':
        return loadout?.decalId === item.decalId;
      case 'paint-finish':
        return loadout?.paintFinish === item.paintFinish;
      case 'window-tint':
        return loadout?.windowTintId === item.windowTintId;
      case 'headlight':
        return loadout?.headlightStyleId === item.headlightStyleId;
      case 'underglow':
        return loadout?.underglowId === item.underglowId;
      case 'visual-effect':
        return loadout?.visualEffectId === item.visualEffectId;
      case 'dashboard-theme':
        return profile.equippedDashboardThemeId === item.dashboardThemeId;
      case 'avatar':
        return profile.inventory?.equippedAvatarId === item.id;
      case 'frame':
        return profile.inventory?.equippedFrameId === item.id;
      case 'title':
        return profile.inventory?.equippedTitleId === item.id;
      default:
        return false;
    }
  };

  const filteredItems = useMemo(() => {
    return COSMETIC_PRODUCTS.filter((item) => {
      if (!item.shopCategories.includes(category)) return false;
      if (rarityFilter !== 'all' && item.rarity !== rarityFilter) return false;
      return true;
    });
  }, [category, rarityFilter]);

  const showToast = (type: 'ok' | 'err', text: string) => {
    setNotice({ type, text });
    window.setTimeout(() => setNotice(null), 3200);
  };

  const handleConfirmPurchase = async () => {
    if (!confirmItem) return;
    setBusyId(confirmItem.id);
    const res = await onPurchaseItem(confirmItem.id);
    setBusyId(null);
    if (res.ok) {
      showToast('ok', `Unlocked ${confirmItem.name}! Added permanently to your Garage & Inventory.`);
      setConfirmItem(null);
    } else {
      showToast('err', res.error || 'Could not complete unlock.');
    }
  };

  const handleEquip = async (item: CosmeticProductDef) => {
    setBusyId(item.id);
    const res = await onEquipItem(item.id);
    setBusyId(null);
    if (res.ok) {
      showToast('ok', `Equipped ${item.name}.`);
    } else {
      showToast('err', res.error || 'Unable to equip item.');
    }
  };

  const canPreviewInGarage = (item: CosmeticProductDef) =>
    item.slot !== 'avatar' && item.slot !== 'frame' && item.slot !== 'title';

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-5 pb-10">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-bold text-3xl text-white leading-none flex items-center gap-2">
                <ShoppingBag className="w-6 h-6 text-[#FF6B2C]" />
                <span>COSMETIC SHOP</span>
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Unlock skins, aero kits, lighting, and HUD themes using earned virtual currency
              </p>
            </div>
          </div>

          {/* Dual Virtual Currency Wallet */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="bg-[#202329] border border-[#F5C542]/40 rounded-md px-3.5 py-2 flex items-center gap-2">
              <Coins className="w-4 h-4 text-[#F5C542]" />
              <div>
                <div className="font-mono-num text-sm font-bold text-[#F5C542] leading-none">
                  {(profile.rushCoins || 0).toLocaleString()}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Rush Coins</div>
              </div>
            </div>
            <div className="bg-[#202329] border border-[#38BDF8]/40 rounded-md px-3.5 py-2 flex items-center gap-2">
              <Star className="w-4 h-4 text-[#38BDF8]" />
              <div>
                <div className="font-mono-num text-sm font-bold text-[#38BDF8] leading-none">
                  {(profile.rushPoints || 0).toLocaleString()}
                </div>
                <div className="text-[10px] uppercase tracking-wider text-[#A5A9B0]">Rush Points</div>
              </div>
            </div>
            <button
              type="button"
              onClick={onOpenRewards}
              className="h-10 px-3.5 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#363B45] text-xs font-semibold text-white cursor-pointer"
            >
              My Inventory
            </button>
          </div>
        </div>

        {/* Fair Racing & Virtual-Only Banner */}
        <div className="bg-[#1C2026] border border-[#35B779]/35 rounded-md px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="inline-flex items-center gap-2 text-[#D9F9E6]">
            <ShieldCheck className="w-4 h-4 text-[#35B779] shrink-0" />
            <span>
              <strong>100% Visual Customization Only:</strong> Every vehicle has identical speed,
              acceleration, and race physics regardless of skin, spoiler, or rarity.
            </span>
          </div>
          <span className="text-[11px] text-[#9BA1AB] font-medium">
            Virtual Currency Only · No Real-Money Purchases
          </span>
        </div>

        {notice && (
          <div
            className={`rounded-md px-4 py-2.5 text-xs font-medium border ${
              notice.type === 'ok'
                ? 'bg-[#35B779]/15 border-[#35B779]/45 text-[#DCFCE7]'
                : 'bg-[#E5484D]/15 border-[#E5484D]/45 text-[#FEE2E2]'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Category Tabs */}
        <div className="flex flex-wrap gap-1.5 bg-[#202329] border border-[#2F343D] rounded-md p-1.5">
          {SHOP_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setCategory(cat.id)}
              className={`h-9 px-3.5 rounded text-xs font-semibold cursor-pointer transition-colors ${
                category === cat.id
                  ? 'bg-[#FF6B2C] text-white'
                  : 'text-[#A5A9B0] hover:text-white hover:bg-[#17191D]'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Rarity Filter Strip */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {RARITY_FILTERS.map((rf) => {
              const active = rarityFilter === rf.id;
              return (
                <button
                  key={rf.id}
                  type="button"
                  onClick={() => setRarityFilter(rf.id)}
                  className={`h-7 px-2.5 rounded text-[11px] font-semibold border cursor-pointer ${
                    active
                      ? 'bg-[#2C313B] border-[#FF6B2C] text-white'
                      : 'bg-[#1C1F25] border-[#2C3038] text-[#9BA1AB] hover:text-white'
                  }`}
                >
                  {rf.label}
                </button>
              );
            })}
          </div>
          <div className="text-xs text-[#9BA1AB]">
            Showing <strong className="text-white">{filteredItems.length}</strong> cosmetic items
          </div>
        </div>

        {/* Item Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredItems.map((item) => {
            const owned = isOwned(item);
            const equipped = isEquipped(item);
            const rarity = RARITY_META[item.rarity];
            const balance = item.currency === 'points' ? profile.rushPoints || 0 : profile.rushCoins || 0;
            const affordable = balance >= item.price;
            const dashTheme = item.dashboardThemeId
              ? DASHBOARD_THEME_MAP[item.dashboardThemeId]
              : null;

            return (
              <div
                key={item.id}
                className="bg-[#202329] border rounded-lg overflow-hidden flex flex-col justify-between transition-colors"
                style={{
                  borderColor: equipped ? '#35B779' : rarity.border,
                }}
              >
                {/* Visual Swatch Banner */}
                <div>
                  <div
                    className="h-24 relative p-3 flex flex-col justify-between overflow-hidden"
                    style={{
                      background: dashTheme
                        ? `linear-gradient(135deg, ${dashTheme.panelBg}, ${dashTheme.accentHex}38)`
                        : item.skinPreset?.paintFinish === 'carbon-fiber'
                          ? `repeating-linear-gradient(45deg, #16181D 0px, #16181D 6px, #232730 6px, #232730 12px)`
                          : `linear-gradient(135deg, ${item.accentHex} 0%, ${item.secondaryHex || '#17191D'} 100%)`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border backdrop-blur-sm"
                        style={{
                          color: rarity.color,
                          backgroundColor: 'rgba(14,16,20,0.82)',
                          borderColor: rarity.border,
                        }}
                      >
                        {rarity.label}
                      </span>
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[#111318]/80 text-[#E5E7EB]">
                        {item.skinPreset?.styleTag || item.collectionName}
                      </span>
                    </div>

                    {dashTheme && (
                      <div className="flex items-center gap-1.5 bg-[#0E1015]/80 rounded px-2 py-1 border border-white/10 w-fit">
                        <span className="font-mono-num text-xs font-bold" style={{ color: dashTheme.accentHex }}>
                          248 KM/H
                        </span>
                        <span className="text-[10px] text-[#A5A9B0]">·</span>
                        <div className="flex gap-0.5">
                          {dashTheme.rpmColors.map((c, idx) => (
                            <span
                              key={idx}
                              className="w-3 h-1.5 rounded-sm"
                              style={{ backgroundColor: c }}
                            />
                          ))}
                        </div>
                      </div>
                    )}

                    {!dashTheme && (
                      <div className="flex items-center justify-between text-[10px] text-white/90 font-semibold">
                        <span className="bg-[#111318]/75 px-2 py-0.5 rounded uppercase tracking-wider">
                          {item.slot.replace('-', ' ')}
                        </span>
                        <span className="bg-[#111318]/75 px-2 py-0.5 rounded inline-flex items-center gap-1">
                          <Palette className="w-3 h-3" />
                          Visual Only
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Body */}
                  <div className="p-4 space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="font-display font-bold text-lg text-white leading-tight">
                        {item.name}
                      </h3>
                      {equipped && (
                        <span className="px-2 py-0.5 rounded bg-[#35B779]/20 border border-[#35B779]/50 text-[10px] font-bold uppercase text-[#35B779] shrink-0">
                          Equipped
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#A5A9B0] leading-relaxed min-h-[36px]">
                      {item.description}
                    </p>
                  </div>
                </div>

                {/* Footer Actions */}
                <div className="px-4 pb-4 pt-2 border-t border-[#2B2F38] flex items-center justify-between gap-2">
                  {canPreviewInGarage(item) ? (
                    <button
                      type="button"
                      onClick={() => onPreviewInGarage(item)}
                      className="h-8 px-2.5 rounded bg-[#17191D] hover:bg-[#2A2E37] border border-[#343942] text-xs font-medium text-[#D1D5DB] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Preview</span>
                    </button>
                  ) : (
                    <span className="text-[11px] text-[#8E95A0]">Profile Identity</span>
                  )}

                  {owned ? (
                    <button
                      type="button"
                      disabled={equipped || busyId === item.id}
                      onClick={() => handleEquip(item)}
                      className={`h-8 px-3.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        equipped
                          ? 'bg-[#35B779]/20 text-[#35B779] border border-[#35B779]/40 cursor-default'
                          : 'bg-[#FF6B2C] hover:bg-[#ff7d46] text-white'
                      }`}
                    >
                      {equipped ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          <span>Equipped</span>
                        </>
                      ) : (
                        <span>Equip Free</span>
                      )}
                    </button>
                  ) : item.milestoneOnly ? (
                    <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#F5C542]">
                      <Lock className="w-3.5 h-3.5" />
                      <span>{item.unlockHint || `${item.milestoneDays}-Day Streak`}</span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmItem(item)}
                      className={`h-8 px-3.5 rounded text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                        affordable
                          ? 'bg-[#FF6B2C] hover:bg-[#ff7d46] text-white'
                          : 'bg-[#2A2E37] hover:bg-[#323742] text-[#A5A9B0]'
                      }`}
                    >
                      {item.currency === 'points' ? (
                        <Star className="w-3.5 h-3.5 text-[#38BDF8]" />
                      ) : (
                        <Coins className="w-3.5 h-3.5 text-[#F5C542]" />
                      )}
                      <span className="font-mono-num">{item.price.toLocaleString()}</span>
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Purchase Confirmation Modal */}
        {confirmItem && (
          <div className="fixed inset-0 z-50 bg-[#0B0D11]/82 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="w-full max-w-md rounded-xl bg-[#1E2128] border border-[#383E4A] p-6 space-y-4 shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-widest text-[#FF6B2C]">
                    Confirm Virtual Cosmetic Unlock
                  </div>
                  <h2 className="font-display font-bold text-2xl text-white mt-0.5">
                    {confirmItem.name}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => setConfirmItem(null)}
                  className="w-8 h-8 rounded bg-[#292D36] hover:bg-[#343945] text-[#A5A9B0] hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <p className="text-xs text-[#C1C6CE] leading-relaxed">{confirmItem.description}</p>

              <div className="bg-[#15171C] border border-[#2C313B] rounded-lg p-3.5 space-y-2 text-xs">
                <div className="flex justify-between">
                  <span className="text-[#9BA1AB]">Currency Type</span>
                  <span className="font-semibold text-white">
                    {confirmItem.currency === 'points' ? 'Rush Points (Virtual)' : 'Rush Coins (Virtual)'}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA1AB]">Current Balance</span>
                  <span className="font-mono-num font-bold text-white">
                    {(confirmItem.currency === 'points'
                      ? profile.rushPoints || 0
                      : profile.rushCoins || 0
                    ).toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#9BA1AB]">Unlock Cost</span>
                  <span className="font-mono-num font-bold text-[#FF6B2C]">
                    -{confirmItem.price.toLocaleString()}
                  </span>
                </div>
                <div className="pt-2 border-t border-[#2A2F38] flex justify-between">
                  <span className="text-[#9BA1AB]">Balance After Unlock</span>
                  <span
                    className={`font-mono-num font-bold ${
                      (confirmItem.currency === 'points'
                        ? profile.rushPoints || 0
                        : profile.rushCoins || 0) >= confirmItem.price
                        ? 'text-[#35B779]'
                        : 'text-[#E5484D]'
                    }`}
                  >
                    {(
                      (confirmItem.currency === 'points'
                        ? profile.rushPoints || 0
                        : profile.rushCoins || 0) - confirmItem.price
                    ).toLocaleString()}
                  </span>
                </div>
              </div>

              <div className="text-[11px] text-[#9BA1AB] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#35B779] shrink-0" />
                <span>
                  Purely visual cosmetic — permanently added to your inventory. No real money involved.
                </span>
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setConfirmItem(null)}
                  className="h-10 px-4 rounded-md bg-[#282C34] hover:bg-[#333844] text-xs font-semibold text-[#D1D5DB] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={
                    busyId === confirmItem.id ||
                    (confirmItem.currency === 'points'
                      ? profile.rushPoints || 0
                      : profile.rushCoins || 0) < confirmItem.price
                  }
                  onClick={handleConfirmPurchase}
                  className="h-10 px-5 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] disabled:opacity-45 disabled:cursor-not-allowed text-xs font-semibold text-white cursor-pointer"
                >
                  {(confirmItem.currency === 'points'
                    ? profile.rushPoints || 0
                    : profile.rushCoins || 0) < confirmItem.price
                    ? 'Earn More in Races'
                    : busyId === confirmItem.id
                      ? 'Unlocking...'
                      : 'Confirm Unlock'}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
