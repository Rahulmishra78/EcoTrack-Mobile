import {
  ActivityType,
  CalculationPreview,
  CategoryBreakdownItem,
  EmissionFactor,
  EmissionLog,
  PeriodFilter,
  PreviousPeriodComparison,
  TrendGranularity,
  TrendPoint,
} from '../types/ecotrack';

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function localTodayIso(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatCategory(cat: string): string {
  if (cat === 'public_transport') return 'Public Transport';
  return cat
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (m) => m.toUpperCase());
}

export function validateIsoDate(value: string): string {
  const clean = String(value || '').trim();
  if (!ISO_DATE_RE.test(clean)) {
    throw new Error('Activity date must be in YYYY-MM-DD format.');
  }
  const [y, m, d] = clean.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() + 1 !== m ||
    dt.getUTCDate() !== d
  ) {
    throw new Error('Activity date is not a valid calendar date.');
  }
  return clean;
}

export function validateQuantity(raw: string | number): number {
  const s = String(raw ?? '').trim();
  if (!s) {
    throw new Error('Quantity is required.');
  }
  const num = Number(s);
  if (!Number.isFinite(num) || num <= 0) {
    throw new Error('Quantity must be strictly greater than zero.');
  }
  if (num > 1_000_000) {
    throw new Error('Quantity exceeds maximum single-entry limit (1,000,000).');
  }
  return Math.round(num * 1_000_000) / 1_000_000;
}

export function previewCalculation(params: {
  factor: EmissionFactor | undefined;
  unit: string;
  quantity: string | number;
  activity_date: string;
}): CalculationPreview {
  const { factor, unit, quantity, activity_date } = params;
  if (!factor || !factor.active) {
    throw new Error('Please choose an active emission factor first.');
  }
  const cleanQty = validateQuantity(quantity);
  const cleanDate = validateIsoDate(activity_date);
  const cleanUnit = String(unit || '').trim();
  if (cleanUnit !== factor.activity_unit) {
    throw new Error(
      `Incompatible unit "${cleanUnit}". ${factor.label} requires ${factor.activity_unit}.`
    );
  }
  if (cleanDate < factor.valid_from || cleanDate > factor.valid_to) {
    throw new Error(
      `Activity date ${cleanDate} falls outside factor validity (${factor.valid_from} to ${factor.valid_to}).`
    );
  }
  const rawKg = cleanQty * Number(factor.factor_value);
  return {
    quantity: cleanQty,
    unit: cleanUnit,
    activity_date: cleanDate,
    estimated_co2e_kg: Math.round(rawKg * 1_000_000) / 1_000_000,
    estimated_co2e_display: Math.round(rawKg * 100) / 100,
    factor,
  };
}

function addDaysIso(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yy}-${mm}-${dd}`;
}

export function computePeriodBounds(
  period: PeriodFilter,
  todayIso: string,
  customStart?: string,
  customEnd?: string
): { start: string | null; end: string | null; prevStart: string | null; prevEnd: string | null } {
  if (period === 'all') {
    return { start: null, end: null, prevStart: null, prevEnd: null };
  }
  if (period === '7d') {
    const start = addDaysIso(todayIso, -6);
    const prevEnd = addDaysIso(start, -1);
    const prevStart = addDaysIso(prevEnd, -6);
    return { start, end: todayIso, prevStart, prevEnd };
  }
  if (period === '30d') {
    const start = addDaysIso(todayIso, -29);
    const prevEnd = addDaysIso(start, -1);
    const prevStart = addDaysIso(prevEnd, -29);
    return { start, end: todayIso, prevStart, prevEnd };
  }
  if (period === 'this_month') {
    const [y, m] = todayIso.split('-').map(Number);
    const start = `${y}-${String(m).padStart(2, '0')}-01`;
    const prevMonthEndDt = new Date(Date.UTC(y, m - 1, 0));
    const py = prevMonthEndDt.getUTCFullYear();
    const pm = String(prevMonthEndDt.getUTCMonth() + 1).padStart(2, '0');
    const pd = String(prevMonthEndDt.getUTCDate()).padStart(2, '0');
    return {
      start,
      end: todayIso,
      prevStart: `${py}-${pm}-01`,
      prevEnd: `${py}-${pm}-${pd}`,
    };
  }
  if (period === 'this_year') {
    const year = Number(todayIso.slice(0, 4));
    return {
      start: `${year}-01-01`,
      end: todayIso,
      prevStart: `${year - 1}-01-01`,
      prevEnd: `${year - 1}-12-31`,
    };
  }
  // custom
  if (customStart && customEnd && ISO_DATE_RE.test(customStart) && ISO_DATE_RE.test(customEnd)) {
    const s = customStart <= customEnd ? customStart : customEnd;
    const e = customStart <= customEnd ? customEnd : customStart;
    return { start: s, end: e, prevStart: null, prevEnd: null };
  }
  return { start: addDaysIso(todayIso, -29), end: todayIso, prevStart: null, prevEnd: null };
}

function isoWeekBucket(isoDate: string): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function aggregateLogs(logs: EmissionLog[], granularity: TrendGranularity) {
  const categoryTotals: Record<ActivityType, number> = {
    electricity: 0,
    petrol: 0,
    diesel: 0,
    public_transport: 0,
  };
  const counts: Record<string, number> = {};
  const seriesMap = new Map<string, { co2e_kg: number; count: number }>();

  let total = 0;
  for (const row of logs) {
    const kg = Number(row.co2e_kg || 0);
    if (!Number.isFinite(kg)) continue;
    total += kg;
    if (row.activity_type in categoryTotals) {
      categoryTotals[row.activity_type as ActivityType] += kg;
    }
    counts[row.activity_type] = (counts[row.activity_type] || 0) + 1;

    const d = String(row.activity_date || '');
    const bucket =
      granularity === 'daily'
        ? d
        : granularity === 'weekly'
          ? isoWeekBucket(d)
          : d.slice(0, 7);

    const cur = seriesMap.get(bucket) || { co2e_kg: 0, count: 0 };
    cur.co2e_kg += kg;
    cur.count += 1;
    seriesMap.set(bucket, cur);
  }

  const breakdown: CategoryBreakdownItem[] = Object.entries(counts)
    .map(([activity_type, count]) => {
      const catKg = categoryTotals[activity_type as ActivityType] || 0;
      return {
        activity_type,
        co2e_kg: Math.round(catKg * 1000) / 1000,
        count,
        share_pct: total > 0 ? Math.round((catKg / total) * 1000) / 10 : 0,
      };
    })
    .sort((a, b) => b.co2e_kg - a.co2e_kg);

  const roundedCategoryTotals: Record<ActivityType, number> = {
    electricity: Math.round(categoryTotals.electricity * 1000) / 1000,
    petrol: Math.round(categoryTotals.petrol * 1000) / 1000,
    diesel: Math.round(categoryTotals.diesel * 1000) / 1000,
    public_transport: Math.round(categoryTotals.public_transport * 1000) / 1000,
  };

  const series: TrendPoint[] = [...seriesMap.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, val]) => ({
      period,
      co2e_kg: Math.round(val.co2e_kg * 1000) / 1000,
      count: val.count,
    }));

  return {
    total_co2e_kg: Math.round(total * 1000) / 1000,
    entry_count: logs.length,
    categoryTotals: roundedCategoryTotals,
    breakdown,
    series,
  };
}

export function buildPreviousComparison(
  allLogs: EmissionLog[],
  currentTotal: number,
  prevStart: string | null,
  prevEnd: string | null
): PreviousPeriodComparison | null {
  if (!prevStart || !prevEnd) return null;
  const prevLogs = allLogs.filter(
    (l) => l.activity_date >= prevStart && l.activity_date <= prevEnd
  );
  if (prevLogs.length === 0) return null;
  const prevTotal = prevLogs.reduce((acc, r) => acc + Number(r.co2e_kg || 0), 0);
  const deltaKg = Math.round((currentTotal - prevTotal) * 1000) / 1000;
  const deltaPct =
    prevTotal > 0 ? Math.round(((currentTotal - prevTotal) / prevTotal) * 1000) / 10 : null;
  return {
    previous_start: prevStart,
    previous_end: prevEnd,
    previous_total_kg: Math.round(prevTotal * 1000) / 1000,
    delta_kg: deltaKg,
    delta_pct: deltaPct,
  };
}

function csvCell(val: string | number | null | undefined): string {
  const s = String(val ?? '');
  return `"${s.replace(/"/g, '""')}"`;
}

export function buildActivitiesCsv(rows: EmissionLog[]): string {
  const header = [
    'Record ID',
    'Activity Date',
    'Category',
    'Sub-Type',
    'Quantity',
    'Unit',
    'Factor Value',
    'Factor Unit',
    'Factor Version',
    'Factor Source',
    'Estimated CO2e (kg)',
    'Source Type',
    'Notes',
  ];
  const lines = [
    header.map(csvCell).join(','),
    ...rows.map((r) =>
      [
        r.id,
        r.activity_date,
        formatCategory(r.activity_type),
        r.sub_type,
        r.quantity,
        r.unit,
        r.factor_value_snapshot,
        r.factor_unit_snapshot,
        r.factor_version_snapshot,
        r.factor_source_snapshot,
        r.co2e_kg,
        r.source_type,
        r.notes || '',
      ]
        .map(csvCell)
        .join(',')
    ),
  ];
  return lines.join('\r\n');
}
