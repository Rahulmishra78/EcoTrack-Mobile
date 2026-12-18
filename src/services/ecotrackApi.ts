import {
  aggregateLogs,
  buildPreviousComparison,
  computePeriodBounds,
  localTodayIso,
  validateIsoDate,
  validateQuantity,
} from '../domain/calculator';
import {
  evaluateDailyBudget,
  TargetRow,
  validateDailyTargetKg,
  validateWarningThresholdPct,
} from '../domain/dailyBudget';
import {
  Community,
  DashboardSummary,
  EmissionFactor,
  EmissionLog,
  PeriodFilter,
  TrendGranularity,
  UserProfile,
} from '../types/ecotrack';
import { supabase } from './supabase';

export async function listCommunities(): Promise<Community[]> {
  const { data, error } = await supabase
    .from('communities')
    .select('id, name, locality, description, is_demo')
    .order('name', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as Community[];
}

export async function listActiveFactors(): Promise<EmissionFactor[]> {
  const { data, error } = await supabase
    .from('emission_factors')
    .select('*')
    .eq('active', true)
    .order('activity_type', { ascending: true })
    .order('id', { ascending: true });
  if (error) throw new Error(error.message);
  return (data || []) as EmissionFactor[];
}

export async function fetchProfileForUser(userId: string): Promise<UserProfile | null> {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, display_name, role, community_id, is_demo, created_at')
    .eq('id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as UserProfile | null) ?? null;
}

export async function signInWithEmail(email: string, password: string): Promise<UserProfile> {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw new Error(error.message);
  if (!data.user) throw new Error('Authentication did not return a user session.');
  const profile = await fetchProfileForUser(data.user.id);
  if (!profile) throw new Error('Profile record not found for authenticated account.');
  return profile;
}

export async function registerCitizen(params: {
  display_name: string;
  email: string;
  password: string;
  community_id?: string | null;
}): Promise<{ profile: UserProfile | null; needsEmailConfirmation: boolean }> {
  const cleanName = params.display_name.trim();
  const cleanEmail = params.email.trim().toLowerCase();
  if (cleanName.length < 2) {
    throw new Error('Display name must be at least 2 characters.');
  }
  if (params.password.length < 8) {
    throw new Error('Password must be at least 8 characters.');
  }

  const { data, error } = await supabase.auth.signUp({
    email: cleanEmail,
    password: params.password,
    options: {
      data: {
        display_name: cleanName,
        community_id: params.community_id || null,
      },
    },
  });
  if (error) throw new Error(error.message);
  if (!data.session || !data.user) {
    return { profile: null, needsEmailConfirmation: true };
  }
  const profile = await fetchProfileForUser(data.user.id);
  return { profile, needsEmailConfirmation: false };
}

export async function signOutAccount(): Promise<void> {
  const { error } = await supabase.auth.signOut();
  if (error) throw new Error(error.message);
}

export async function updateProfileSettings(
  userId: string,
  params: { display_name: string; community_id: string | null }
): Promise<UserProfile> {
  const cleanName = params.display_name.trim();
  if (cleanName.length < 2 || cleanName.length > 80) {
    throw new Error('Display name must be between 2 and 80 characters.');
  }
  const { data, error } = await supabase
    .from('profiles')
    .update({
      display_name: cleanName,
      community_id: params.community_id || null,
    })
    .eq('id', userId)
    .select('id, email, display_name, role, community_id, is_demo, created_at')
    .single();
  if (error) throw new Error(error.message);
  return data as UserProfile;
}

export async function listUserEmissionLogs(
  userId: string,
  filters?: { category?: string; start_date?: string; end_date?: string }
): Promise<EmissionLog[]> {
  let query = supabase
    .from('emission_logs')
    .select('*')
    .eq('user_id', userId)
    .order('activity_date', { ascending: false })
    .order('created_at', { ascending: false });

  if (filters?.category && filters.category !== 'all') {
    query = query.eq('activity_type', filters.category);
  }
  if (filters?.start_date) {
    query = query.gte('activity_date', filters.start_date);
  }
  if (filters?.end_date) {
    query = query.lte('activity_date', filters.end_date);
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data || []) as EmissionLog[];
}

export async function createEmissionLog(
  userId: string,
  params: {
    factor_id: string;
    unit: string;
    quantity: number | string;
    activity_date: string;
    notes?: string;
  }
): Promise<EmissionLog> {
  const cleanQty = validateQuantity(params.quantity);
  const cleanDate = validateIsoDate(params.activity_date);
  const cleanUnit = params.unit.trim();
  const cleanNotes = (params.notes || '').trim().slice(0, 300);

  const { data, error } = await supabase
    .from('emission_logs')
    .insert({
      user_id: userId,
      factor_id: params.factor_id,
      unit: cleanUnit,
      quantity: cleanQty,
      activity_date: cleanDate,
      source_type: 'manual',
      notes: cleanNotes,
    })
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(
        'A duplicate activity record with identical category, quantity, date, and notes already exists.'
      );
    }
    throw new Error(error.message);
  }
  return data as EmissionLog;
}

export async function updateEmissionLog(
  userId: string,
  logId: string,
  params: { quantity: number | string; activity_date: string; notes?: string }
): Promise<EmissionLog> {
  const cleanQty = validateQuantity(params.quantity);
  const cleanDate = validateIsoDate(params.activity_date);
  const cleanNotes = (params.notes || '').trim().slice(0, 300);

  const { data, error } = await supabase
    .from('emission_logs')
    .update({
      quantity: cleanQty,
      activity_date: cleanDate,
      notes: cleanNotes,
    })
    .eq('id', logId)
    .eq('user_id', userId)
    .select('*')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error('Another record already has these exact values on this date.');
    }
    throw new Error(error.message);
  }
  return data as EmissionLog;
}

export async function deleteEmissionLog(userId: string, logId: string): Promise<void> {
  const { error } = await supabase
    .from('emission_logs')
    .delete()
    .eq('id', logId)
    .eq('user_id', userId);
  if (error) throw new Error(error.message);
}

export async function getDailyTarget(userId: string): Promise<TargetRow | null> {
  const { data, error } = await supabase
    .from('daily_emission_targets')
    .select('daily_target_kg, warning_threshold_pct, updated_at')
    .eq('user_id', userId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  return (data as TargetRow | null) ?? null;
}

export async function upsertDailyTarget(
  userId: string,
  params: { daily_target_kg: number | string; warning_threshold_pct?: number | string }
): Promise<TargetRow> {
  const targetKg = validateDailyTargetKg(params.daily_target_kg);
  const warnPct = validateWarningThresholdPct(params.warning_threshold_pct);
  const updatedAt = new Date().toISOString();

  const { data, error } = await supabase
    .from('daily_emission_targets')
    .upsert(
      {
        user_id: userId,
        daily_target_kg: targetKg,
        warning_threshold_pct: warnPct,
        updated_at: updatedAt,
      },
      { onConflict: 'user_id' }
    )
    .select('daily_target_kg, warning_threshold_pct, updated_at')
    .single();

  if (error) throw new Error(error.message);
  return data as TargetRow;
}

export async function fetchDashboardSummary(params: {
  userId: string;
  period: PeriodFilter;
  granularity: TrendGranularity;
  customStart?: string;
  customEnd?: string;
  localDate?: string;
}): Promise<{
  dashboard: DashboardSummary;
  allLogs: EmissionLog[];
  targetRow: TargetRow | null;
}> {
  const todayIso = params.localDate || localTodayIso();

  const [logsRes, targetRes, evRes, rewRes] = await Promise.all([
    supabase
      .from('emission_logs')
      .select('*')
      .eq('user_id', params.userId)
      .order('activity_date', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('daily_emission_targets')
      .select('daily_target_kg, warning_threshold_pct, updated_at')
      .eq('user_id', params.userId)
      .maybeSingle(),
    supabase
      .from('evidence')
      .select('review_status')
      .eq('user_id', params.userId),
    supabase
      .from('reward_transactions')
      .select('points_delta')
      .eq('user_id', params.userId),
  ]);

  if (logsRes.error) throw new Error(logsRes.error.message);
  if (targetRes.error) throw new Error(targetRes.error.message);
  if (evRes.error) throw new Error(evRes.error.message);
  if (rewRes.error) throw new Error(rewRes.error.message);

  const allLogs = (logsRes.data || []) as EmissionLog[];
  const targetRow = (targetRes.data as TargetRow | null) ?? null;

  const bounds = computePeriodBounds(
    params.period,
    todayIso,
    params.customStart,
    params.customEnd
  );

  const periodLogs = allLogs.filter((l) => {
    if (bounds.start && l.activity_date < bounds.start) return false;
    if (bounds.end && l.activity_date > bounds.end) return false;
    return true;
  });

  const agg = aggregateLogs(periodLogs, params.granularity);
  const previousPeriod = buildPreviousComparison(
    allLogs,
    agg.total_co2e_kg,
    bounds.prevStart,
    bounds.prevEnd
  );
  const dailyBudget = evaluateDailyBudget(allLogs, todayIso, targetRow);

  const evRows = (evRes.data || []) as Array<{ review_status: string }>;
  const verifiedCount = evRows.filter((e) => e.review_status === 'approved').length;
  const pendingCount = evRows.filter((e) => e.review_status === 'pending').length;

  const pointsBalance = ((rewRes.data || []) as Array<{ points_delta: number }>).reduce(
    (acc, r) => acc + Number(r.points_delta || 0),
    0
  );

  const dashboard: DashboardSummary = {
    period: params.period,
    period_start: bounds.start,
    period_end: bounds.end,
    previous_period: previousPeriod,
    daily_budget: dailyBudget,
    category_totals: agg.categoryTotals,
    estimated_emissions: {
      total_co2e_kg: agg.total_co2e_kg,
      entry_count: agg.entry_count,
      granularity: params.granularity,
      category_breakdown: agg.breakdown,
      series: agg.series,
    },
    verified_activities_count: verifiedCount,
    pending_evidence_count: pendingCount,
    reward_points_balance: pointsBalance,
    recent_logs: allLogs.slice(0, 6),
  };

  return { dashboard, allLogs, targetRow };
}
