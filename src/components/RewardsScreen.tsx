import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Award,
  Check,
  Coins,
  Flame,
  Gift,
  History,
  Layers,
  ShoppingBag,
  Star,
  Wrench,
} from 'lucide-react';
import type { UserProfile } from '../types/game';
import {
  COSMETIC_PRODUCTS,
  COSMETIC_PRODUCT_MAP,
  RARITY_META,
  type CosmeticProductDef,
} from '../data/cosmetics';
import { BADGE_CATALOG, DEFAULT_OWNED_ITEM_IDS } from '../engine/progressionEngine';

interface RewardsScreenProps {
  profile: UserProfile;
  onEquipItem: (itemId: string) => Promise<{ ok: boolean; error?: string }>;
  onOpenShop: () => void;
  onOpenGarage: () => void;
  onBack: () => void;
}

type InventoryTab = 'all' | 'skins' | 'aero' | 'lighting' | 'dashboard' | 'identity';

export const RewardsScreen: React.FC<RewardsScreenProps> = ({
  profile,
  onEquipItem,
  onOpenShop,
  onOpenGarage,
  onBack,
}) => {
  const [invTab, setInvTab] = useState<InventoryTab>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const ownedIds = useMemo(() => {
    const s = new Set<string>([
      ...DEFAULT_OWNED_ITEM_IDS,
      ...(profile.inventory?.ownedItemIds || []),
    ]);
    for (const prod of COSMETIC_PRODUCTS) {
      if (prod.carId && profile.unlockedCars?.includes(prod.carId)) s.add(prod.id);
      if (prod.decalId && profile.unlockedDecals?.includes(prod.decalId)) s.add(prod.id);
    }
    return s;
  }, [profile.inventory, profile.unlockedCars, profile.unlockedDecals]);

  const ownedProducts = useMemo(
    () => COSMETIC_PRODUCTS.filter((p) => ownedIds.has(p.id)),
    [ownedIds]
  );

  const collectionStats = useMemo(() => {
    const group = (label: string, filter: (p: CosmeticProductDef) => boolean) => {
      const total = COSMETIC_PRODUCTS.filter(filter).length;
      const owned = ownedProducts.filter(filter).length;
      return {
        label,
        owned,
        total,
        pct: total > 0 ? Math.round((owned / total) * 100) : 0,
      };
    };
    return [
      group('Car Skins', (p) => p.slot === 'skin'),
      group('Wheels', (p) => p.slot === 'wheel'),
      group('Spoilers & Body Kits', (p) => p.slot === 'spoiler' || p.slot === 'body-kit'),
      group(
        'Paint, Tint & Lighting',
        (p) =>
          p.slot === 'paint-finish' ||
          p.slot === 'window-tint' ||
          p.slot === 'headlight' ||
          p.slot === 'underglow' ||
          p.slot === 'visual-effect' ||
          p.slot === 'decal'
      ),
      group('Dashboard Themes', (p) => p.slot === 'dashboard-theme'),
      group('Driver Identity', (p) => p.slot === 'avatar' || p.slot === 'frame' || p.slot === 'title'),
    ];
  }, [ownedProducts]);

  const visibleOwned = useMemo(() => {
    return ownedProducts.filter((p) => {
      if (invTab === 'all') return true;
      if (invTab === 'skins') return p.slot === 'skin' || p.slot === 'car';
      if (invTab === 'aero') return p.slot === 'spoiler' || p.slot === 'body-kit' || p.slot === 'wheel';
      if (invTab === 'lighting')
        return (
          p.slot === 'paint-finish' ||
          p.slot === 'window-tint' ||
          p.slot === 'headlight' ||
          p.slot === 'underglow' ||
          p.slot === 'visual-effect' ||
          p.slot === 'decal'
        );
      if (invTab === 'dashboard') return p.slot === 'dashboard-theme';
      return p.slot === 'avatar' || p.slot === 'frame' || p.slot === 'title';
    });
  }, [ownedProducts, invTab]);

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

  const equippedSkinName =
    COSMETIC_PRODUCT_MAP[profile.carLoadout?.skinId || 'skin-papaya-factory']?.name || 'Papaya Factory Orange';
  const skinsUnlockedCount = ownedProducts.filter((p) => p.slot === 'skin').length;
  const badgesUnlockedCount = Object.keys(profile.unlockedAchievements || {}).length;

  const handleEquip = async (item: CosmeticProductDef) => {
    setBusyId(item.id);
    const res = await onEquipItem(item.id);
    setBusyId(null);
    if (res.ok) {
      setNotice(`Equipped ${item.name} from your permanent inventory.`);
      window.setTimeout(() => setNotice(null), 2600);
    }
  };

  return (
    <div className="fixed inset-0 z-10 bg-[#15171B]/97 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6 pb-10">
        {/* Header */}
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
                <Gift className="w-6 h-6 text-[#F5C542]" />
                <span>REWARDS & PERMANENT INVENTORY</span>
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                Track virtual Rush Coins & Rush Points, collection progress, and freely switch owned cosmetics
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenGarage}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#363B45] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Wrench className="w-4 h-4" />
              <span>3D Garage</span>
            </button>
            <button
              type="button"
              onClick={onOpenShop}
              className="h-10 px-4 rounded-md bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Cosmetic Shop</span>
            </button>
          </div>
        </div>

        {notice && (
          <div className="bg-[#35B779]/15 border border-[#35B779]/45 rounded-md px-4 py-2.5 text-xs text-[#DCFCE7]">
            {notice}
          </div>
        )}

        {/* Top Wallet & Collection Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-[#202329] border border-[#F5C542]/40 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#A5A9B0]">
              <span>Rush Coins</span>
              <Coins className="w-4 h-4 text-[#F5C542]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#F5C542] mt-1">
              {(profile.rushCoins || 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-[#9BA1AB] mt-1">
              Earned {(profile.totalCoinsEarned || 0).toLocaleString()} · Spent{' '}
              {(profile.totalCoinsSpent || 0).toLocaleString()}
            </div>
          </div>

          <div className="bg-[#202329] border border-[#38BDF8]/40 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#A5A9B0]">
              <span>Rush Points</span>
              <Star className="w-4 h-4 text-[#38BDF8]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-[#38BDF8] mt-1">
              {(profile.rushPoints || 0).toLocaleString()}
            </div>
            <div className="text-[11px] text-[#9BA1AB] mt-1">
              Earned {(profile.totalPointsEarned || 0).toLocaleString()} · Spent{' '}
              {(profile.totalPointsSpent || 0).toLocaleString()}
            </div>
          </div>

          <div className="bg-[#202329] border border-[#323742] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#A5A9B0]">
              <span>Items Collected</span>
              <Layers className="w-4 h-4 text-[#FF6B2C]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {ownedProducts.length} / {COSMETIC_PRODUCTS.length}
            </div>
            <div className="text-[11px] text-[#9BA1AB] mt-1">
              {skinsUnlockedCount} Skins · Active: <strong className="text-white">{equippedSkinName}</strong>
            </div>
          </div>

          <div className="bg-[#202329] border border-[#323742] rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-[#A5A9B0]">
              <span>Career Milestones</span>
              <Award className="w-4 h-4 text-[#35B779]" />
            </div>
            <div className="font-mono-num text-2xl font-bold text-white mt-1">
              {badgesUnlockedCount} / {BADGE_CATALOG.length} Badges
            </div>
            <div className="text-[11px] text-[#9BA1AB] mt-1 flex items-center gap-1.5">
              <Flame className="w-3.5 h-3.5 text-[#FF6B2C]" />
              <span>{profile.streak?.currentStreak || 0}d Streak</span>
              <span>·</span>
              <span className="truncate">{profile.favoriteCollection || 'Factory Motorsport'}</span>
            </div>
          </div>
        </div>

        {/* Collection Progress Bars */}
        <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-5 space-y-3">
          <h2 className="font-display font-bold text-lg uppercase text-white">
            Cosmetic Collection Progress
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {collectionStats.map((stat) => (
              <div key={stat.label} className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[#D1D5DB] font-medium">{stat.label}</span>
                  <span className="font-mono-num text-[#9BA1AB]">
                    {stat.owned} / {stat.total} ({stat.pct}%)
                  </span>
                </div>
                <div className="h-2 rounded-full bg-[#14161A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#FF6B2C]"
                    style={{ width: `${stat.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Permanent Inventory Switcher */}
        <div className="bg-[#202329] border border-[#2F343D] rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display font-bold text-lg uppercase text-white">
                Permanent Inventory ({ownedProducts.length} Owned)
              </h2>
              <p className="text-xs text-[#9BA1AB]">
                Switch freely between any owned cosmetic anytime — zero repeat cost
              </p>
            </div>
            <div className="flex flex-wrap gap-1 bg-[#16181D] p-1 rounded border border-[#2C313B]">
              {(
                [
                  { id: 'all', label: 'All' },
                  { id: 'skins', label: 'Skins & Cars' },
                  { id: 'aero', label: 'Aero & Wheels' },
                  { id: 'lighting', label: 'Paint & Lights' },
                  { id: 'dashboard', label: 'HUD Themes' },
                  { id: 'identity', label: 'Identity' },
                ] as Array<{ id: InventoryTab; label: string }>
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setInvTab(t.id)}
                  className={`h-7 px-2.5 rounded text-xs font-semibold cursor-pointer ${
                    invTab === t.id
                      ? 'bg-[#FF6B2C] text-white'
                      : 'text-[#9BA1AB] hover:text-white'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {visibleOwned.map((item) => {
              const equipped = isEquipped(item);
              const rarity = RARITY_META[item.rarity];
              return (
                <div
                  key={item.id}
                  className="bg-[#17191E] border rounded-md p-3 flex items-center justify-between gap-3"
                  style={{ borderColor: equipped ? '#35B779' : '#2D323C' }}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="w-8 h-8 rounded-md border border-white/15 shrink-0"
                      style={{
                        background: `linear-gradient(135deg, ${item.accentHex}, ${item.secondaryHex || '#14161A'})`,
                      }}
                    />
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-white truncate">{item.name}</div>
                      <div className="text-[10px] uppercase tracking-wider" style={{ color: rarity.color }}>
                        {rarity.label} · {item.slot.replace('-', ' ')}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={equipped || busyId === item.id}
                    onClick={() => handleEquip(item)}
                    className={`h-8 px-3 rounded text-xs font-semibold shrink-0 cursor-pointer inline-flex items-center gap-1 ${
                      equipped
                        ? 'bg-[#35B779]/20 text-[#35B779] cursor-default'
                        : 'bg-[#262B34] hover:bg-[#FF6B2C] text-white'
                    }`}
                  >
                    {equipped ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Active</span>
                      </>
                    ) : (
                      <span>Equip</span>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {/* Recent Rewards & Currency Ledger */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-[#202329] border border-[#2F343D] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#2C313B] flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#FF6B2C]" />
              <h3 className="font-display font-bold text-base uppercase text-white">
                Recent Unlocks & Rewards
              </h3>
            </div>
            {!profile.rewardHistory || profile.rewardHistory.length === 0 ? (
              <div className="p-5 text-xs text-[#9BA1AB]">
                Complete races, maintain daily streaks, or unlock cosmetics to see your reward feed.
              </div>
            ) : (
              <div className="divide-y divide-[#2A2F38] max-h-72 overflow-y-auto">
                {profile.rewardHistory.slice(0, 15).map((rec) => (
                  <div key={rec.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div>
                      <div className="font-semibold text-white">{rec.title}</div>
                      <div className="text-[11px] text-[#9BA1AB]">{rec.detail}</div>
                    </div>
                    <span className="font-mono-num text-[10px] text-[#8E95A0] shrink-0">
                      {rec.dateIso.slice(0, 10)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="bg-[#202329] border border-[#2F343D] rounded-lg overflow-hidden">
            <div className="px-4 py-3 border-b border-[#2C313B] flex items-center gap-2">
              <History className="w-4 h-4 text-[#38BDF8]" />
              <h3 className="font-display font-bold text-base uppercase text-white">
                Virtual Currency Ledger
              </h3>
            </div>
            {!profile.coinTransactions || profile.coinTransactions.length === 0 ? (
              <div className="p-5 text-xs text-[#9BA1AB]">
                No virtual currency transactions recorded yet. Finish a race to earn Rush Coins & Rush Points!
              </div>
            ) : (
              <div className="divide-y divide-[#2A2F38] max-h-72 overflow-y-auto">
                {profile.coinTransactions.slice(0, 20).map((tx) => (
                  <div key={tx.id} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <div className="text-white truncate">{tx.description}</div>
                      <div className="text-[10px] font-mono-num text-[#8E95A0]">
                        {tx.dateIso.slice(0, 10)} · {tx.currency === 'points' ? 'Rush Points' : 'Rush Coins'}
                      </div>
                    </div>
                    <span
                      className={`font-mono-num font-bold shrink-0 ${
                        tx.amount >= 0 ? 'text-[#35B779]' : 'text-[#FF6B2C]'
                      }`}
                    >
                      {tx.amount >= 0 ? `+${tx.amount}` : tx.amount}{' '}
                      {tx.currency === 'points' ? 'PTS' : 'RC'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
