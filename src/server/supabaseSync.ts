import type {
  LeaderboardEntry,
  LeagueHistoryEntry,
  RushCoinTransaction,
  UserProfile,
} from '../types/game.ts';

/**
 * Optional server-side Supabase PostgREST sync adapter.
 * Uses exclusively server-side SUPABASE_URL & SUPABASE_SERVICE_ROLE_KEY env vars
 * so clients never receive service-role credentials and cannot self-award rewards.
 * Gracefully no-ops when Supabase credentials are not configured.
 */
function getSupabaseConfig(): { url: string; serviceKey: string } | null {
  const url = (process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
  const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
  if (!url || !serviceKey) return null;
  if (!url.startsWith('https://')) return null;
  return { url, serviceKey };
}

async function supabaseUpsert(
  table: string,
  payload: Record<string, unknown> | Array<Record<string, unknown>>,
  onConflict?: string
): Promise<boolean> {
  const cfg = getSupabaseConfig();
  if (!cfg) return false;

  const qs = onConflict ? `?on_conflict=${encodeURIComponent(onConflict)}` : '';
  try {
    const res = await fetch(`${cfg.url}/rest/v1/${encodeURIComponent(table)}${qs}`, {
      method: 'POST',
      headers: {
        apikey: cfg.serviceKey,
        Authorization: `Bearer ${cfg.serviceKey}`,
        'Content-Type': 'application/json',
        Prefer: 'resolution=merge-duplicates,return=minimal',
      },
      body: JSON.stringify(payload),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export function isSupabaseServiceConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

export async function syncCompetitiveStateToSupabase(params: {
  profile: UserProfile;
  leaderboardEntry: LeaderboardEntry;
  newBadges?: string[];
  newStreakMilestones?: Array<{ days: number; coins: number; badgeId?: string; rewardItemId?: string }>;
  newTransactions?: RushCoinTransaction[];
  leagueEvent?: LeagueHistoryEntry | null;
}): Promise<void> {
  if (!getSupabaseConfig()) return;
  const { profile, leaderboardEntry, newBadges = [], newStreakMilestones = [], newTransactions = [], leagueEvent } = params;

  // Only sync UUID-backed Supabase auth users; local non-UUID IDs stay in local server DB
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(profile.id)) return;

  await Promise.all([
    supabaseUpsert(
      'player_ranks',
      {
        user_id: profile.id,
        league: profile.league,
        ranking_points: profile.rankingPoints,
        peak_ranking_points: Math.max(profile.rankingPoints, leaderboardEntry.rankingPoints),
        demotion_shield: profile.demotionShield,
        online_races: profile.onlineRaces,
        online_wins: profile.onlineWins,
        weekly_rp: leaderboardEntry.weeklyRp,
        monthly_rp: leaderboardEntry.monthlyRp,
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    supabaseUpsert(
      'leaderboards',
      {
        user_id: profile.id,
        username: leaderboardEntry.username,
        country_code: leaderboardEntry.countryCode,
        car_id: leaderboardEntry.carId,
        league: leaderboardEntry.league,
        ranking_points: leaderboardEntry.rankingPoints,
        highest_wpm: leaderboardEntry.highestWpm,
        average_wpm: leaderboardEntry.averageWpm,
        highest_accuracy: leaderboardEntry.highestAccuracy,
        total_wins: leaderboardEntry.wins,
        online_wins: leaderboardEntry.onlineWins,
        online_races: leaderboardEntry.onlineRaces,
        total_races: leaderboardEntry.totalRaces,
        championship_points: leaderboardEntry.championshipPoints,
        best_performance_score: leaderboardEntry.bestPerformanceScore,
        weekly_wpm: leaderboardEntry.weeklyWpm,
        weekly_rp: leaderboardEntry.weeklyRp,
        monthly_wpm: leaderboardEntry.monthlyWpm,
        monthly_rp: leaderboardEntry.monthlyRp,
        current_streak: leaderboardEntry.currentStreak,
        verified: true,
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    supabaseUpsert(
      'daily_streaks',
      {
        user_id: profile.id,
        current_streak: profile.streak.currentStreak,
        longest_streak: profile.streak.longestStreak,
        total_active_days: profile.streak.totalActiveDays,
        last_qualifying_date: profile.streak.lastQualifyingDate,
        daily_challenge_completed_date: profile.streak.dailyChallengeCompletedDate,
        timezone: profile.streak.timezone,
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    supabaseUpsert(
      'personal_typing_stats',
      {
        user_id: profile.id,
        current_wpm: profile.raceHistory[0]?.averageWpm ?? profile.averageWpm,
        average_wpm: profile.averageWpm,
        highest_wpm: profile.bestWpm,
        average_accuracy: profile.averageAccuracy,
        best_accuracy: profile.bestAccuracy,
        accurate_races_count: profile.accurateRacesCount,
        total_typing_time_sec: profile.totalTypingTimeSec,
        total_races: profile.totalRaces,
        race_victories: profile.wins,
        practice_best_wpm: profile.practiceBestWpm,
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    newBadges.length > 0
      ? supabaseUpsert(
          'player_badges',
          newBadges.map((badgeId) => ({
            user_id: profile.id,
            badge_id: badgeId,
          })),
          'user_id,badge_id'
        )
      : Promise.resolve(true),
    newStreakMilestones.length > 0
      ? supabaseUpsert(
          'streak_rewards',
          newStreakMilestones.map((m) => ({
            user_id: profile.id,
            milestone_days: m.days,
            coins_awarded: m.coins,
            badge_awarded: m.badgeId ?? null,
            item_awarded: m.rewardItemId ?? null,
          })),
          'user_id,milestone_days'
        )
      : Promise.resolve(true),
    newTransactions.length > 0
      ? supabaseUpsert(
          'currency_transactions',
          newTransactions.map((tx) => ({
            user_id: profile.id,
            currency: tx.currency || 'coins',
            amount: tx.amount,
            balance_after: tx.balanceAfter,
            source: tx.source,
            description: tx.description,
            reference_id: tx.referenceId ?? null,
          }))
        )
      : Promise.resolve(true),
    supabaseUpsert(
      'player_wallets',
      {
        user_id: profile.id,
        rush_coins: profile.rushCoins || 0,
        rush_points: profile.rushPoints || 0,
        total_coins_earned: profile.totalCoinsEarned || 0,
        total_coins_spent: profile.totalCoinsSpent || 0,
        total_points_earned: profile.totalPointsEarned || 0,
        total_points_spent: profile.totalPointsSpent || 0,
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    supabaseUpsert(
      'equipped_cosmetics',
      {
        user_id: profile.id,
        selected_car_id: profile.selectedCarId,
        skin_id: profile.carLoadout?.skinId || 'skin-papaya-factory',
        paint_hex: profile.carLoadout?.paintHex || '#FF6B2C',
        secondary_hex: profile.carLoadout?.secondaryHex || '#17191D',
        paint_finish: profile.carLoadout?.paintFinish || 'gloss',
        decal_id: profile.carLoadout?.decalId || 'none',
        wheel_style: profile.carLoadout?.wheelStyle || 'alloy-silver',
        spoiler_id: profile.carLoadout?.spoilerId || 'stock',
        body_kit_id: profile.carLoadout?.bodyKitId || 'stock',
        window_tint_id: profile.carLoadout?.windowTintId || 'smoked',
        headlight_style_id: profile.carLoadout?.headlightStyleId || 'xenon-white',
        underglow_id: profile.carLoadout?.underglowId || 'none',
        number_plate_text: (profile.carLoadout?.numberPlateText || 'RUSH-27').slice(0, 10),
        visual_effect_id: profile.carLoadout?.visualEffectId || 'none',
        dashboard_theme_id: profile.equippedDashboardThemeId || 'classic-racing',
        dashboard_customization: profile.dashboardCustomization || {},
        updated_at: new Date().toISOString(),
      },
      'user_id'
    ),
    leagueEvent
      ? supabaseUpsert('league_history', {
          user_id: profile.id,
          from_league: leagueEvent.fromLeague,
          to_league: leagueEvent.toLeague,
          event_type: leagueEvent.event,
          rp_delta: leagueEvent.rpDelta,
          rp_after: leagueEvent.rpAfter,
          placement: leagueEvent.placement ?? null,
          average_wpm: leagueEvent.wpm ?? null,
          accuracy: leagueEvent.accuracy ?? null,
        })
      : Promise.resolve(true),
  ]);
}
