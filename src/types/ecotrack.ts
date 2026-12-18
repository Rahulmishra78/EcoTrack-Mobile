export type ActivityType = 'electricity' | 'petrol' | 'diesel' | 'public_transport';

export type PeriodFilter = '7d' | '30d' | 'this_month' | 'this_year' | 'custom' | 'all';
export type TrendGranularity = 'daily' | 'weekly' | 'monthly';

export interface UserProfile {
  id: string;
  email: string;
  display_name: string;
  role: 'citizen' | 'admin' | string;
  community_id: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface Community {
  id: string;
  name: string;
  locality: string;
  description: string;
  is_demo: boolean;
}

export interface EmissionFactor {
  id: string;
  activity_type: ActivityType;
  sub_type: string;
  label: string;
  factor_value: number;
  factor_unit: string;
  activity_unit: string;
  geography: string;
  source_name: string;
  source_url: string;
  valid_from: string;
  valid_to: string;
  version: string;
  active: boolean;
}

export interface EmissionLog {
  id: string;
  user_id: string;
  activity_type: ActivityType;
  sub_type: string;
  quantity: number;
  unit: string;
  factor_id: string;
  factor_value_snapshot: number;
  factor_unit_snapshot: string;
  factor_source_snapshot: string;
  factor_geography_snapshot: string;
  factor_version_snapshot: string;
  factor_valid_from_snapshot: string;
  factor_valid_to_snapshot: string;
  co2e_kg: number;
  activity_date: string;
  source_type: string;
  notes: string;
  dedup_key: string;
  created_at: string;
}

export interface CalculationPreview {
  quantity: number;
  unit: string;
  activity_date: string;
  estimated_co2e_kg: number;
  estimated_co2e_display: number;
  factor: EmissionFactor;
}

export interface CategoryBreakdownItem {
  activity_type: ActivityType | string;
  co2e_kg: number;
  count: number;
  share_pct: number;
}

export interface TrendPoint {
  period: string;
  co2e_kg: number;
  count: number;
}

export interface PreviousPeriodComparison {
  previous_start: string;
  previous_end: string;
  previous_total_kg: number;
  delta_kg: number;
  delta_pct: number | null;
}

export type BudgetStatus = 'unconfigured' | 'within_target' | 'approaching_target' | 'target_exceeded';

export interface DailyBudgetSummary {
  local_date: string;
  target_configured: boolean;
  daily_target_kg: number | null;
  warning_threshold_pct: number;
  daily_emissions_kg: number;
  today_entry_count: number;
  remaining_budget_kg: number | null;
  excess_kg: number;
  usage_pct: number | null;
  status: BudgetStatus;
  status_color: 'neutral' | 'green' | 'yellow' | 'red';
  status_label: string;
  warning_message: string;
  largest_contributor: {
    activity_type: ActivityType | string;
    co2e_kg: number;
    share_pct: number;
    suggestion: string;
  } | null;
  updated_at: string | null;
}

export interface DashboardSummary {
  period: PeriodFilter;
  period_start: string | null;
  period_end: string | null;
  previous_period: PreviousPeriodComparison | null;
  daily_budget: DailyBudgetSummary;
  category_totals: Record<ActivityType, number>;
  estimated_emissions: {
    total_co2e_kg: number;
    entry_count: number;
    granularity: TrendGranularity;
    category_breakdown: CategoryBreakdownItem[];
    series: TrendPoint[];
  };
  verified_activities_count: number;
  pending_evidence_count: number;
  reward_points_balance: number;
  recent_logs: EmissionLog[];
}
