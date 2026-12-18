import { BudgetStatus, DailyBudgetSummary, EmissionLog } from '../types/ecotrack';
import { validateIsoDate } from './calculator';

export const DEFAULT_WARNING_THRESHOLD_PCT = 70;
export const EXCEEDED_THRESHOLD_PCT = 100;

export const CATEGORY_SUGGESTIONS: Record<string, string> = {
  electricity:
    'Consider shifting high-draw appliances off peak or raising cooling setpoints; actual savings depend on household usage and grid mix.',
  petrol:
    'Consider combining short errands or using shared public transit for remaining trips today; actual emissions depend on distance and vehicle efficiency.',
  diesel:
    'Consider minimizing engine idling or opting for rail/bus alternatives where practical; actual emissions depend on trip distance and vehicle load.',
  public_transport:
    'Shared bus and rail trips typically have lower per-passenger-km intensity than solo fuel travel; continue bundling trips where practical.',
};

export const STATUS_MESSAGES: Record<Exclude<BudgetStatus, 'unconfigured'>, string> = {
  within_target: 'Your estimated emissions are within your daily target.',
  approaching_target: 'You are approaching your daily emission target.',
  target_exceeded: 'Your daily emission target has been exceeded.',
};

export function validateDailyTargetKg(value: string | number): number {
  const num = Number(String(value ?? '').trim());
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Daily emission target must be greater than 0 kg CO2e.');
  }
  if (num > 10_000) {
    throw new Error('Daily emission target cannot exceed 10,000 kg CO2e.');
  }
  return Math.round(num * 1000) / 1000;
}

export function validateWarningThresholdPct(value: string | number | null | undefined): number {
  if (value === null || value === undefined || String(value).trim() === '') {
    return DEFAULT_WARNING_THRESHOLD_PCT;
  }
  const num = Number(String(value).trim());
  if (!Number.isFinite(num) || num < 10 || num >= 100) {
    throw new Error('Warning threshold percentage must be between 10 and 99.');
  }
  return Math.round(num * 10) / 10;
}

export interface TargetRow {
  daily_target_kg: number;
  warning_threshold_pct?: number | null;
  updated_at?: string | null;
}

export function evaluateDailyBudget(
  logs: EmissionLog[],
  localDate: string,
  targetRow: TargetRow | null
): DailyBudgetSummary {
  const cleanDate = validateIsoDate(localDate);
  const todayLogs = logs.filter((r) => String(r.activity_date) === cleanDate);

  let dailyRaw = 0;
  const byCat: Record<string, number> = {};
  for (const row of todayLogs) {
    const kg = Number(row.co2e_kg || 0);
    if (!Number.isFinite(kg) || kg < 0) continue;
    dailyRaw += kg;
    if (row.activity_type) {
      byCat[row.activity_type] = (byCat[row.activity_type] || 0) + kg;
    }
  }

  const dailyEmissionsKg = Math.round(dailyRaw * 1000) / 1000;
  let largestContributor: DailyBudgetSummary['largest_contributor'] = null;
  const entries = Object.entries(byCat);
  if (entries.length > 0 && dailyEmissionsKg > 0) {
    entries.sort((a, b) => b[1] - a[1]);
    const [topCat, topKg] = entries[0];
    largestContributor = {
      activity_type: topCat,
      co2e_kg: Math.round(topKg * 1000) / 1000,
      share_pct: Math.round((topKg / dailyRaw) * 1000) / 10,
      suggestion:
        CATEGORY_SUGGESTIONS[topCat] ||
        'Review today’s activity entries in Activity History to spot major drivers.',
    };
  }

  const targetConfigured =
    targetRow !== null && Number(targetRow.daily_target_kg || 0) > 0;

  if (!targetConfigured) {
    return {
      local_date: cleanDate,
      target_configured: false,
      daily_target_kg: null,
      warning_threshold_pct: DEFAULT_WARNING_THRESHOLD_PCT,
      daily_emissions_kg: dailyEmissionsKg,
      today_entry_count: todayLogs.length,
      remaining_budget_kg: null,
      excess_kg: 0,
      usage_pct: null,
      status: 'unconfigured',
      status_color: 'neutral',
      status_label: 'Target Not Set',
      warning_message:
        'Set a personal daily emission target to monitor your daily budget and smart alerts.',
      largest_contributor: largestContributor,
      updated_at: null,
    };
  }

  const targetKg = Number(targetRow.daily_target_kg);
  const rawWarn = Number(targetRow.warning_threshold_pct ?? DEFAULT_WARNING_THRESHOLD_PCT);
  const warnPct =
    Number.isFinite(rawWarn) && rawWarn >= 10 && rawWarn < 100
      ? rawWarn
      : DEFAULT_WARNING_THRESHOLD_PCT;

  const usagePct = Math.round((dailyRaw / targetKg) * 10000) / 100;
  const remainingKg = Math.round((targetKg - dailyRaw) * 1000) / 1000;
  const excessKg = Math.round(Math.max(0, dailyRaw - targetKg) * 1000) / 1000;

  let status: Exclude<BudgetStatus, 'unconfigured'>;
  let statusColor: 'green' | 'yellow' | 'red';
  let statusLabel: string;

  if (usagePct < warnPct) {
    status = 'within_target';
    statusColor = 'green';
    statusLabel = 'GREEN · Within Target';
  } else if (usagePct <= EXCEEDED_THRESHOLD_PCT) {
    status = 'approaching_target';
    statusColor = 'yellow';
    statusLabel = 'YELLOW · Approaching Target';
  } else {
    status = 'target_exceeded';
    statusColor = 'red';
    statusLabel = 'RED · Target Exceeded';
  }

  return {
    local_date: cleanDate,
    target_configured: true,
    daily_target_kg: Math.round(targetKg * 1000) / 1000,
    warning_threshold_pct: warnPct,
    daily_emissions_kg: dailyEmissionsKg,
    today_entry_count: todayLogs.length,
    remaining_budget_kg: remainingKg,
    excess_kg: excessKg,
    usage_pct: usagePct,
    status,
    status_color: statusColor,
    status_label: statusLabel,
    warning_message: STATUS_MESSAGES[status],
    largest_contributor: largestContributor,
    updated_at: targetRow.updated_at ?? null,
  };
}
