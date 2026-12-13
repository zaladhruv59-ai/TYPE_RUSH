-- TYPE RUSH — Complete Competitive Ranking, Badges, Streaks & Rewards Supabase Schema
-- Enforces strict constraints, indexes, unique anti-duplicate keys, and Row Level Security (RLS).
-- Security Model: Clients can NEVER directly grant themselves Rush Coins, badges, streaks, or Ranking Points.
-- All competitive & reward mutations execute exclusively via authenticated server routes using service_role.

-- 1. Core Profiles Table
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  username TEXT UNIQUE NOT NULL CHECK (char_length(username) BETWEEN 2 AND 24),
  bio TEXT DEFAULT 'TYPE RUSH Championship Contender' CHECK (char_length(bio) <= 160),
  country_code TEXT NOT NULL DEFAULT 'US' CHECK (char_length(country_code) BETWEEN 2 AND 8),
  timezone TEXT NOT NULL DEFAULT 'UTC' CHECK (char_length(timezone) BETWEEN 2 AND 64),
  avatar_url TEXT,
  avatar_color TEXT NOT NULL DEFAULT '#FF6B2C',
  selected_car_id TEXT NOT NULL DEFAULT 'apex-gtr',
  rush_coins INTEGER NOT NULL DEFAULT 0 CHECK (rush_coins >= 0),
  total_races INTEGER NOT NULL DEFAULT 0 CHECK (total_races >= 0),
  wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
  consecutive_wins INTEGER NOT NULL DEFAULT 0 CHECK (consecutive_wins >= 0),
  best_wpm INTEGER NOT NULL DEFAULT 0 CHECK (best_wpm BETWEEN 0 AND 240),
  average_wpm NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (average_wpm BETWEEN 0 AND 220),
  average_accuracy NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (average_accuracy BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Player Ranks & Ranking Points (RP)
CREATE TABLE IF NOT EXISTS public.player_ranks (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  league TEXT NOT NULL DEFAULT 'bronze' CHECK (
    league IN ('bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'grandmaster')
  ),
  ranking_points INTEGER NOT NULL DEFAULT 0 CHECK (ranking_points >= 0),
  peak_ranking_points INTEGER NOT NULL DEFAULT 0 CHECK (peak_ranking_points >= 0),
  demotion_shield INTEGER NOT NULL DEFAULT 0 CHECK (demotion_shield BETWEEN 0 AND 5),
  online_races INTEGER NOT NULL DEFAULT 0 CHECK (online_races >= 0),
  online_wins INTEGER NOT NULL DEFAULT 0 CHECK (online_wins >= 0),
  weekly_rp INTEGER NOT NULL DEFAULT 0,
  monthly_rp INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. League Promotion / Demotion / Match History
CREATE TABLE IF NOT EXISTS public.league_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  race_reference_id TEXT,
  from_league TEXT NOT NULL CHECK (
    from_league IN ('bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'grandmaster')
  ),
  to_league TEXT NOT NULL CHECK (
    to_league IN ('bronze', 'silver', 'gold', 'platinum', 'diamond', 'master', 'grandmaster')
  ),
  event_type TEXT NOT NULL CHECK (event_type IN ('promotion', 'demotion', 'match')),
  rp_delta INTEGER NOT NULL CHECK (rp_delta BETWEEN -100 AND 150),
  rp_after INTEGER NOT NULL CHECK (rp_after >= 0),
  placement INTEGER CHECK (placement BETWEEN 1 AND 8),
  average_wpm INTEGER CHECK (average_wpm BETWEEN 0 AND 220),
  accuracy NUMERIC(5,2) CHECK (accuracy BETWEEN 0 AND 100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Multi-Board Competitive Leaderboards
CREATE TABLE IF NOT EXISTS public.leaderboards (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  username TEXT NOT NULL,
  country_code TEXT NOT NULL DEFAULT 'US',
  car_id TEXT NOT NULL DEFAULT 'apex-gtr',
  league TEXT NOT NULL DEFAULT 'bronze',
  ranking_points INTEGER NOT NULL DEFAULT 0 CHECK (ranking_points >= 0),
  highest_wpm INTEGER NOT NULL DEFAULT 0 CHECK (highest_wpm BETWEEN 0 AND 240),
  average_wpm INTEGER NOT NULL DEFAULT 0 CHECK (average_wpm BETWEEN 0 AND 220),
  highest_accuracy NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (highest_accuracy BETWEEN 0 AND 100),
  total_wins INTEGER NOT NULL DEFAULT 0 CHECK (total_wins >= 0),
  online_wins INTEGER NOT NULL DEFAULT 0 CHECK (online_wins >= 0),
  online_races INTEGER NOT NULL DEFAULT 0 CHECK (online_races >= 0),
  total_races INTEGER NOT NULL DEFAULT 0 CHECK (total_races >= 0),
  championship_points INTEGER NOT NULL DEFAULT 0 CHECK (championship_points >= 0),
  best_performance_score NUMERIC(7,2) NOT NULL DEFAULT 0 CHECK (best_performance_score >= 0),
  weekly_wpm INTEGER NOT NULL DEFAULT 0 CHECK (weekly_wpm BETWEEN 0 AND 240),
  weekly_rp INTEGER NOT NULL DEFAULT 0,
  monthly_wpm INTEGER NOT NULL DEFAULT 0 CHECK (monthly_wpm BETWEEN 0 AND 240),
  monthly_rp INTEGER NOT NULL DEFAULT 0,
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Permanent Achievements Catalog
CREATE TABLE IF NOT EXISTS public.achievements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL CHECK (category IN ('speed', 'accuracy', 'consistency', 'racing', 'streak')),
  coin_reward INTEGER NOT NULL DEFAULT 0 CHECK (coin_reward >= 0),
  requirement_label TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. Player Unlocked Badges (Primary Key prevents duplicate unlocks)
CREATE TABLE IF NOT EXISTS public.player_badges (
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  badge_id TEXT NOT NULL REFERENCES public.achievements(id) ON DELETE CASCADE,
  unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, badge_id)
);

-- 7. Daily Typing Streaks (Server Timestamp + Player Timezone)
CREATE TABLE IF NOT EXISTS public.daily_streaks (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_streak INTEGER NOT NULL DEFAULT 0 CHECK (current_streak >= 0),
  longest_streak INTEGER NOT NULL DEFAULT 0 CHECK (longest_streak >= 0),
  total_active_days INTEGER NOT NULL DEFAULT 0 CHECK (total_active_days >= 0),
  last_qualifying_date DATE,
  daily_challenge_completed_date DATE,
  timezone TEXT NOT NULL DEFAULT 'UTC',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Streak Milestone Rewards (Unique constraint prevents duplicate milestone claims)
CREATE TABLE IF NOT EXISTS public.streak_rewards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  milestone_days INTEGER NOT NULL CHECK (milestone_days IN (3, 7, 14, 30, 60, 100)),
  coins_awarded INTEGER NOT NULL DEFAULT 0 CHECK (coins_awarded >= 0),
  badge_awarded TEXT,
  item_awarded TEXT,
  claimed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, milestone_days)
);

-- 9. Player Cosmetic Inventory (Zero Pay-to-Win)
CREATE TABLE IF NOT EXISTS public.player_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  item_id TEXT NOT NULL,
  item_category TEXT NOT NULL CHECK (item_category IN ('car', 'skin', 'wheel', 'avatar', 'frame', 'title')),
  is_equipped BOOLEAN NOT NULL DEFAULT FALSE,
  acquired_source TEXT NOT NULL DEFAULT 'default',
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, item_id)
);

-- 10. Rush Coins Audit Ledger (Append-Only Transactions)
CREATE TABLE IF NOT EXISTS public.rush_coins_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  amount INTEGER NOT NULL CHECK (amount <> 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  source TEXT NOT NULL CHECK (
    source IN (
      'race-victory',
      'race-completion',
      'daily-challenge',
      'typing-milestone',
      'achievement-unlock',
      'streak-milestone',
      'weekly-competition',
      'reward-purchase'
    )
  ),
  description TEXT NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 11. Personal Typing Statistics & Historical Telemetry
CREATE TABLE IF NOT EXISTS public.personal_typing_stats (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  current_wpm INTEGER NOT NULL DEFAULT 0 CHECK (current_wpm BETWEEN 0 AND 220),
  average_wpm NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (average_wpm BETWEEN 0 AND 220),
  highest_wpm INTEGER NOT NULL DEFAULT 0 CHECK (highest_wpm BETWEEN 0 AND 240),
  average_accuracy NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (average_accuracy BETWEEN 0 AND 100),
  best_accuracy NUMERIC(5,2) NOT NULL DEFAULT 100 CHECK (best_accuracy BETWEEN 0 AND 100),
  accurate_races_count INTEGER NOT NULL DEFAULT 0 CHECK (accurate_races_count >= 0),
  total_typing_time_sec NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (total_typing_time_sec >= 0),
  total_races INTEGER NOT NULL DEFAULT 0 CHECK (total_races >= 0),
  race_victories INTEGER NOT NULL DEFAULT 0 CHECK (race_victories >= 0),
  practice_best_wpm INTEGER NOT NULL DEFAULT 0 CHECK (practice_best_wpm BETWEEN 0 AND 240),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Supporting Tables (Vehicles, Tracks, Races, Typing Sessions, Settings)
CREATE TABLE IF NOT EXISTS public.cars (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  category TEXT NOT NULL,
  top_speed_kmh INTEGER NOT NULL,
  horsepower INTEGER NOT NULL,
  weight_kg INTEGER NOT NULL,
  default_color TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.car_customizations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  car_id TEXT NOT NULL REFERENCES public.cars(id),
  paint_hex TEXT NOT NULL,
  is_selected BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(user_id, car_id)
);

CREATE TABLE IF NOT EXISTS public.races (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_race_id TEXT UNIQUE,
  track_id TEXT,
  mode TEXT NOT NULL CHECK (mode IN ('ai', 'multiplayer', 'time-trial', 'championship', 'daily')),
  difficulty TEXT NOT NULL,
  room_code TEXT,
  timed_out BOOLEAN NOT NULL DEFAULT FALSE,
  end_reason TEXT,
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  finished_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.typing_results (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_key TEXT UNIQUE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  mode TEXT NOT NULL CHECK (mode IN ('race', 'practice', 'multiplayer', 'daily', 'time-trial', 'championship')),
  average_wpm INTEGER NOT NULL CHECK (average_wpm BETWEEN 0 AND 220),
  highest_wpm INTEGER NOT NULL CHECK (highest_wpm BETWEEN 0 AND 240),
  accuracy NUMERIC(5,2) NOT NULL CHECK (accuracy BETWEEN 0 AND 100),
  correct_chars INTEGER NOT NULL DEFAULT 0 CHECK (correct_chars >= 0),
  correct_words INTEGER NOT NULL DEFAULT 0 CHECK (correct_words >= 0),
  incorrect_chars INTEGER NOT NULL DEFAULT 0 CHECK (incorrect_chars >= 0),
  duration_sec NUMERIC(8,2) NOT NULL CHECK (duration_sec >= 0.5 AND duration_sec <= 3600),
  verified BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.player_settings (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  graphics_quality TEXT NOT NULL DEFAULT 'high',
  master_volume NUMERIC(3,2) NOT NULL DEFAULT 0.70,
  engine_volume NUMERIC(3,2) NOT NULL DEFAULT 0.55,
  sfx_volume NUMERIC(3,2) NOT NULL DEFAULT 0.75,
  muted BOOLEAN NOT NULL DEFAULT FALSE,
  default_camera TEXT NOT NULL DEFAULT 'third-person',
  default_difficulty TEXT NOT NULL DEFAULT 'intermediate',
  race_time_limit_sec INTEGER NOT NULL DEFAULT 180 CHECK (race_time_limit_sec BETWEEN 30 AND 600),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEXES FOR FAST MULTI-BOARD LEADERBOARDS & QUERIES
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_player_ranks_rp ON public.player_ranks(ranking_points DESC);
CREATE INDEX IF NOT EXISTS idx_league_history_user ON public.league_history(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_rp ON public.leaderboards(ranking_points DESC, best_performance_score DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_weekly ON public.leaderboards(weekly_rp DESC, weekly_wpm DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_monthly ON public.leaderboards(monthly_rp DESC, monthly_wpm DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_country ON public.leaderboards(country_code, ranking_points DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_wpm ON public.leaderboards(highest_wpm DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_accuracy ON public.leaderboards(highest_accuracy DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_wins ON public.leaderboards(total_wins DESC);
CREATE INDEX IF NOT EXISTS idx_leaderboards_online ON public.leaderboards(online_races DESC, ranking_points DESC);
CREATE INDEX IF NOT EXISTS idx_player_badges_user ON public.player_badges(user_id);
CREATE INDEX IF NOT EXISTS idx_streak_rewards_user ON public.streak_rewards(user_id);
CREATE INDEX IF NOT EXISTS idx_player_inventory_user ON public.player_inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_rush_coins_tx_user ON public.rush_coins_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_typing_results_user ON public.typing_results(user_id, created_at DESC);

-- ============================================================================
-- SEED ACHIEVEMENTS CATALOG (IDEMPOTENT)
-- ============================================================================
INSERT INTO public.achievements (id, title, description, category, coin_reward, requirement_label)
VALUES
  ('speed-starter', 'Speed Starter', 'Reach 30+ WPM in a completed typing race or challenge.', 'speed', 50, '30 WPM'),
  ('speed-runner', 'Speed Runner', 'Reach 40+ WPM in a completed typing race or challenge.', 'speed', 75, '40 WPM'),
  ('speed-demon', 'Speed Demon', 'Blaze through the track at 60+ WPM average speed.', 'speed', 125, '60 WPM'),
  ('lightning-fingers', 'Lightning Fingers', 'Hit 80+ WPM in a verified race or typing challenge.', 'speed', 200, '80 WPM'),
  ('typing-legend', 'Typing Legend', 'Achieve an elite 100+ WPM average in a completed session.', 'speed', 350, '100 WPM'),
  ('accurate', 'Accurate', 'Finish a race or challenge with 95% or higher accuracy.', 'accuracy', 75, '95% Accuracy'),
  ('precision-master', 'Precision Master', 'Maintain 98% or higher typing accuracy to the checkered flag.', 'accuracy', 150, '98% Accuracy'),
  ('perfect-typist', 'Perfect Typist', 'Deliver surgical precision with 99%+ typing accuracy.', 'accuracy', 250, '99% Accuracy'),
  ('consistent-racer', 'Consistent Racer', 'Maintain stable WPM across 5 consecutive races.', 'consistency', 150, '5 Stable Races'),
  ('focus-master', 'Focus Master', 'Complete 10 accurate races with 95% or higher accuracy.', 'consistency', 200, '10 Accurate Races'),
  ('improvement-champion', 'Improvement Champion', 'Surpass your previous personal best WPM in a completed race.', 'consistency', 125, 'Beat Personal Best'),
  ('first-victory', 'First Victory', 'Take the checkered flag in 1st place.', 'racing', 100, '1 Race Win'),
  ('wins-10', '10 Race Wins', 'Claim 10 checkered-flag victories across competitive grids.', 'racing', 200, '10 Wins'),
  ('wins-25', '25 Race Wins', 'Dominate the field with 25 career race victories.', 'racing', 350, '25 Wins'),
  ('wins-50', '50 Race Wins', 'Cement championship legacy with 50 career victories.', 'racing', 600, '50 Wins'),
  ('multiplayer-champion', 'Multiplayer Champion', 'Win a verified online multiplayer race against live opponents.', 'racing', 250, 'Online MP Win'),
  ('streak-7-flame', '7-Day Iron Streak', 'Complete 7 consecutive qualifying daily typing sessions (60s+ each).', 'streak', 0, '7-Day Streak')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- ROW LEVEL SECURITY (RLS) — STRICT ANTI-CHEAT AUTHORITY
-- Clients can READ their own records & public leaderboards, NEVER self-award RP/coins/badges/streaks.
-- ============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_ranks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.league_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leaderboards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_badges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.daily_streaks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.streak_rewards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rush_coins_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.personal_typing_stats ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.car_customizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.typing_results ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_settings ENABLE ROW LEVEL SECURITY;

-- Public read-only competitive views
CREATE POLICY "Public profiles are viewable" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Public ranks are viewable" ON public.player_ranks FOR SELECT USING (true);
CREATE POLICY "Leaderboards are publicly readable" ON public.leaderboards FOR SELECT USING (true);
CREATE POLICY "Achievements catalog is publicly readable" ON public.achievements FOR SELECT USING (true);
CREATE POLICY "Public badges are viewable" ON public.player_badges FOR SELECT USING (true);

-- Owner read-only for server-authoritative progression tables (NO client INSERT/UPDATE/DELETE)
CREATE POLICY "Users view own league history" ON public.league_history FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own daily streak" ON public.daily_streaks FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own streak rewards" ON public.streak_rewards FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own inventory" ON public.player_inventory FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own coin transactions" ON public.rush_coins_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own typing stats" ON public.personal_typing_stats FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own typing results" ON public.typing_results FOR SELECT USING (auth.uid() = user_id);

-- Owner-managed safe settings & visual customizations
CREATE POLICY "Users manage own settings" ON public.player_settings FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own car customizations" ON public.car_customizations FOR ALL USING (auth.uid() = user_id);

-- ============================================================================
-- VIRTUAL REWARDS, DUAL CURRENCY WALLET & COSMETIC CUSTOMIZATION TABLES
-- Strict Rule: 100% Visual Cosmetic Only · Zero Pay-to-Win · No Real Money
-- ============================================================================

-- 12. Player Virtual Wallets (Rush Coins + Rush Points, non-negative constraints)
CREATE TABLE IF NOT EXISTS public.player_wallets (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  rush_coins INTEGER NOT NULL DEFAULT 0 CHECK (rush_coins >= 0),
  rush_points INTEGER NOT NULL DEFAULT 0 CHECK (rush_points >= 0),
  total_coins_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_coins_earned >= 0),
  total_coins_spent INTEGER NOT NULL DEFAULT 0 CHECK (total_coins_spent >= 0),
  total_points_earned INTEGER NOT NULL DEFAULT 0 CHECK (total_points_earned >= 0),
  total_points_spent INTEGER NOT NULL DEFAULT 0 CHECK (total_points_spent >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. Dual-Currency Virtual Ledger (Coins & Points)
CREATE TABLE IF NOT EXISTS public.currency_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  currency TEXT NOT NULL CHECK (currency IN ('coins', 'points')),
  amount INTEGER NOT NULL CHECK (amount <> 0),
  balance_after INTEGER NOT NULL CHECK (balance_after >= 0),
  source TEXT NOT NULL,
  description TEXT NOT NULL,
  reference_id TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Visual-Only Cosmetic Products Catalog
CREATE TABLE IF NOT EXISTS public.cosmetic_products (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  slot TEXT NOT NULL,
  collection_name TEXT NOT NULL DEFAULT 'Factory Sports',
  rarity TEXT NOT NULL CHECK (
    rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary', 'special-edition')
  ),
  currency TEXT NOT NULL DEFAULT 'coins' CHECK (currency IN ('coins', 'points')),
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  milestone_only BOOLEAN NOT NULL DEFAULT FALSE,
  milestone_days INTEGER,
  description TEXT NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Player Cosmetic Inventory (Permanent Unlocks, Unique per User+Product)
CREATE TABLE IF NOT EXISTS public.player_cosmetic_inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  acquired_currency TEXT CHECK (acquired_currency IN ('coins', 'points', 'milestone', 'default')),
  acquired_price INTEGER NOT NULL DEFAULT 0 CHECK (acquired_price >= 0),
  acquired_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, product_id)
);

-- 16. Equipped Cosmetics Loadout (Visual Car Appearance + Dashboard Theme)
CREATE TABLE IF NOT EXISTS public.equipped_cosmetics (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  selected_car_id TEXT NOT NULL DEFAULT 'apex-gtr',
  skin_id TEXT NOT NULL DEFAULT 'skin-papaya-factory',
  paint_hex TEXT NOT NULL DEFAULT '#FF6B2C',
  secondary_hex TEXT NOT NULL DEFAULT '#17191D',
  paint_finish TEXT NOT NULL DEFAULT 'gloss',
  decal_id TEXT NOT NULL DEFAULT 'none',
  wheel_style TEXT NOT NULL DEFAULT 'alloy-silver',
  spoiler_id TEXT NOT NULL DEFAULT 'stock',
  body_kit_id TEXT NOT NULL DEFAULT 'stock',
  window_tint_id TEXT NOT NULL DEFAULT 'smoked',
  headlight_style_id TEXT NOT NULL DEFAULT 'xenon-white',
  underglow_id TEXT NOT NULL DEFAULT 'none',
  number_plate_text TEXT NOT NULL DEFAULT 'RUSH-27' CHECK (char_length(number_plate_text) <= 10),
  visual_effect_id TEXT NOT NULL DEFAULT 'none',
  dashboard_theme_id TEXT NOT NULL DEFAULT 'classic-racing',
  dashboard_customization JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 17. Dashboard Themes Reference Table
CREATE TABLE IF NOT EXISTS public.dashboard_themes (
  id TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  name TEXT NOT NULL,
  rarity TEXT NOT NULL CHECK (
    rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary', 'special-edition')
  ),
  currency TEXT NOT NULL CHECK (currency IN ('coins', 'points')),
  price INTEGER NOT NULL DEFAULT 0 CHECK (price >= 0),
  theme_tokens JSONB NOT NULL DEFAULT '{}'::jsonb
);

-- 18. Unified Reward History Feed
CREATE TABLE IF NOT EXISTS public.reward_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('coin-earn', 'point-earn', 'cosmetic-unlock', 'badge', 'streak-milestone')),
  title TEXT NOT NULL,
  detail TEXT NOT NULL,
  accent_hex TEXT NOT NULL DEFAULT '#FF6B2C',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_currency_tx_user ON public.currency_transactions(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_cosmetic_inv_user ON public.player_cosmetic_inventory(user_id);
CREATE INDEX IF NOT EXISTS idx_reward_history_user ON public.reward_history(user_id, created_at DESC);

ALTER TABLE public.player_wallets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.currency_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cosmetic_products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_cosmetic_inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.equipped_cosmetics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dashboard_themes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reward_history ENABLE ROW LEVEL SECURITY;

-- Public catalog read-only; wallet/inventory/transactions are strictly read-only for clients
-- (All currency credits, debits, and unlocks execute exclusively on the authenticated server via service_role)
CREATE POLICY "Cosmetic catalog is publicly readable" ON public.cosmetic_products FOR SELECT USING (true);
CREATE POLICY "Dashboard themes are publicly readable" ON public.dashboard_themes FOR SELECT USING (true);
CREATE POLICY "Users view own wallet" ON public.player_wallets FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own currency transactions" ON public.currency_transactions FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own cosmetic inventory" ON public.player_cosmetic_inventory FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own equipped cosmetics" ON public.equipped_cosmetics FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users view own reward history" ON public.reward_history FOR SELECT USING (auth.uid() = user_id);

