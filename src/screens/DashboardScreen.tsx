import React from 'react';
import {
  ActivityIndicator,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { CategoryDonutChart, EmissionTrendChart } from '../components/Charts';
import { DailyBudgetCard } from '../components/DailyBudgetCard';
import { AlertBanner, AppButton, Badge, Card, EmptyStateBox, KpiTile } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { formatCategory } from '../domain/calculator';
import { colors, radii, spacing } from '../theme/theme';
import { PeriodFilter, TrendGranularity } from '../types/ecotrack';

function greetingForHour() {
  const hr = new Date().getHours();
  if (hr < 12) return 'Good morning';
  if (hr < 17) return 'Good afternoon';
  return 'Good evening';
}

const PERIOD_OPTIONS: Array<{ key: PeriodFilter; label: string }> = [
  { key: '7d', label: '7 Days' },
  { key: '30d', label: '30 Days' },
  { key: 'this_month', label: 'This Month' },
  { key: 'this_year', label: 'This Year' },
  { key: 'custom', label: 'Custom' },
  { key: 'all', label: 'All' },
];

const GRANULARITY_OPTIONS: Array<{ key: TrendGranularity; label: string }> = [
  { key: 'monthly', label: 'Monthly' },
  { key: 'weekly', label: 'Weekly' },
  { key: 'daily', label: 'Daily' },
];

function insightForCategory(
  breakdown: Array<{ activity_type: string; co2e_kg: number; share_pct: number }>
) {
  if (!breakdown || breakdown.length === 0) {
    return {
      title: 'Start logging activities to unlock personal insights',
      body: 'Once you save an electricity reading or commute record, EcoTrack identifies your highest emission category from your actual Supabase database records.',
      buttonLabel: 'Open Carbon Tracker',
      targetTab: 'Track' as const,
    };
  }
  const top = breakdown[0];
  const label = formatCategory(top.activity_type);
  const tips: Record<string, string> = {
    electricity:
      'Set AC thermostats to 24–26°C, clean filters regularly, and audit always-on standby appliances.',
    petrol:
      'Combine short errands into single trips and swap solo car commutes for bus or suburban rail where available.',
    diesel:
      'Reduce idling, maintain tyre pressure, and shift intercity or daily commutes to shared rail or bus routes.',
    public_transport:
      'Your highest share comes from shared public transit—prioritizing bus/rail over solo fuel travel keeps per-km intensity low.',
  };
  return {
    title: `Largest category: ${label} (${top.co2e_kg.toFixed(2)} kg CO₂e · ${top.share_pct}%)`,
    body: tips[top.activity_type] || 'Review Activity History to spot high-intensity entries.',
    buttonLabel: 'View Reports & Insights',
    targetTab: 'Reports' as const,
  };
}

export function DashboardScreen() {
  const navigation = useNavigation<any>();
  const {
    user,
    dashboard,
    period,
    granularity,
    customStart,
    customEnd,
    loadingData,
    dataError,
    setPeriodFilters,
    refreshAll,
    saveDailyTarget,
  } = useEcoTrack();

  if (!user) return null;

  const periodLabel = PERIOD_OPTIONS.find((p) => p.key === period)?.label || period;
  const est = dashboard?.estimated_emissions;
  const prev = dashboard?.previous_period;
  const insight = insightForCategory(est?.category_breakdown || []);

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={loadingData}
            onRefresh={refreshAll}
            tintColor={colors.fresh}
          />
        }
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>
              {greetingForHour()}, {user.display_name}
            </Text>
            <View style={styles.roleRow}>
              <Badge
                label={user.role.toUpperCase()}
                tone={user.role === 'admin' ? 'verified' : 'estimated'}
              />
              <Text style={styles.liveSubtitle}>Live Supabase metrics</Text>
            </View>
          </View>
          <AppButton
            title="Log Activity"
            icon="add-circle-outline"
            compact
            onPress={() => navigation.navigate('Track')}
          />
        </View>

        {dataError ? (
          <AlertBanner tone="error" title="Could not refresh dashboard" message={dataError} />
        ) : null}

        {loadingData && !dashboard ? (
          <Card>
            <View style={{ alignItems: 'center', paddingVertical: 24, gap: 10 }}>
              <ActivityIndicator size="large" color={colors.fresh} />
              <Text style={{ color: colors.textMuted, fontSize: 13.5 }}>
                Loading your emissions and daily budget from Supabase...
              </Text>
            </View>
          </Card>
        ) : null}

        {dashboard ? (
          <>
            <Card accentLeft={colors.fresh}>
              <Text style={styles.heroOverline}>
                Total Estimated Carbon Footprint · {periodLabel}
              </Text>
              <Text style={styles.heroValue}>
                {dashboard.estimated_emissions.total_co2e_kg.toFixed(2)} kg CO₂e
              </Text>
              <View style={styles.heroBadges}>
                <Badge label="Estimated CO₂e (Not Verified Credits)" tone="estimated" />
                {prev ? (
                  <Badge
                    label={`${prev.delta_kg > 0 ? '+' : ''}${prev.delta_kg.toFixed(2)} kg${
                      prev.delta_pct !== null
                        ? ` (${prev.delta_kg > 0 ? '+' : ''}${prev.delta_pct}%)`
                        : ''
                    } vs prior period`}
                    tone={prev.delta_kg <= 0 ? 'verified' : 'points'}
                  />
                ) : (
                  <Badge label="No prior-period baseline yet" tone="neutral" />
                )}
              </View>
              <View style={styles.heroActions}>
                <AppButton
                  title="Activity History"
                  variant="secondary"
                  icon="time-outline"
                  compact
                  style={{ flex: 1 }}
                  onPress={() => navigation.navigate('History')}
                />
                <AppButton
                  title="Reports & Export"
                  icon="bar-chart-outline"
                  compact
                  style={{ flex: 1 }}
                  onPress={() => navigation.navigate('Reports')}
                />
              </View>
            </Card>

            <DailyBudgetCard
              budget={dashboard.daily_budget}
              onSaveTarget={saveDailyTarget}
            />

            <View style={styles.kpiGrid}>
              <KpiTile
                label="Logged Activities"
                value={String(dashboard.estimated_emissions.entry_count)}
                icon="calculator-outline"
                note={periodLabel}
                style={styles.kpiItem}
              />
              <KpiTile
                label="Verified Activities"
                value={String(dashboard.verified_activities_count)}
                icon="shield-checkmark-outline"
                badge={{ label: 'Admin Approved', tone: 'verified' }}
                style={styles.kpiItem}
              />
              <KpiTile
                label="Pending Approvals"
                value={String(dashboard.pending_evidence_count)}
                icon="hourglass-outline"
                badge={{
                  label: dashboard.pending_evidence_count > 0 ? 'In Review' : 'None',
                  tone: dashboard.pending_evidence_count > 0 ? 'pending' : 'neutral',
                }}
                style={styles.kpiItem}
              />
              <KpiTile
                label="Reward Points"
                value={`${dashboard.reward_points_balance} pts`}
                icon="trophy-outline"
                badge={{ label: 'Server-Issued', tone: 'points' }}
                style={styles.kpiItem}
              />
            </View>

            <Card>
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>Emission Breakdown by Category</Text>
                  <Text style={styles.sectionHint}>
                    Electricity, Petrol, Diesel, and Public Transport in {periodLabel}
                  </Text>
                </View>
                <Badge label="Estimated CO₂e" tone="estimated" />
              </View>

              <View style={styles.catGrid}>
                <KpiTile
                  label="Electricity"
                  value={`${dashboard.category_totals.electricity.toFixed(2)} kg`}
                  icon="flash-outline"
                  style={styles.kpiItem}
                />
                <KpiTile
                  label="Petrol"
                  value={`${dashboard.category_totals.petrol.toFixed(2)} kg`}
                  icon="car-outline"
                  style={styles.kpiItem}
                />
                <KpiTile
                  label="Diesel"
                  value={`${dashboard.category_totals.diesel.toFixed(2)} kg`}
                  icon="bus-outline"
                  style={styles.kpiItem}
                />
                <KpiTile
                  label="Public Transit"
                  value={`${dashboard.category_totals.public_transport.toFixed(2)} kg`}
                  icon="train-outline"
                  style={styles.kpiItem}
                />
              </View>

              <CategoryDonutChart
                breakdown={dashboard.estimated_emissions.category_breakdown}
                totalKg={dashboard.estimated_emissions.total_co2e_kg}
              />
            </Card>

            <Card>
              <View style={styles.sectionHeader}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.sectionTitle}>
                    Emission Trend ({granularity.charAt(0).toUpperCase() + granularity.slice(1)})
                  </Text>
                  <Text style={styles.sectionHint}>
                    Calculated strictly from your saved records
                  </Text>
                </View>
              </View>

              <View style={styles.filterChipsWrap}>
                {PERIOD_OPTIONS.map((opt) => (
                  <TouchableOpacity
                    key={opt.key}
                    style={[styles.filterChip, period === opt.key ? styles.filterChipActive : null]}
                    onPress={() => setPeriodFilters({ period: opt.key })}
                  >
                    <Text
                      style={[
                        styles.filterChipTxt,
                        period === opt.key ? styles.filterChipTxtActive : null,
                      ]}
                    >
                      {opt.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              {period === 'custom' ? (
                <View style={styles.customDateRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dateLabel}>Start (YYYY-MM-DD)</Text>
                    <TextInput
                      style={styles.dateInput}
                      value={customStart}
                      onChangeText={(v) => setPeriodFilters({ customStart: v })}
                      placeholder="2026-01-01"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.dateLabel}>End (YYYY-MM-DD)</Text>
                    <TextInput
                      style={styles.dateInput}
                      value={customEnd}
                      onChangeText={(v) => setPeriodFilters({ customEnd: v })}
                      placeholder="2026-12-31"
                      placeholderTextColor={colors.textMuted}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.granularityRow}>
                {GRANULARITY_OPTIONS.map((g) => (
                  <TouchableOpacity
                    key={g.key}
                    style={[
                      styles.granChip,
                      granularity === g.key ? styles.granChipActive : null,
                    ]}
                    onPress={() => setPeriodFilters({ granularity: g.key })}
                  >
                    <Text
                      style={[
                        styles.granChipTxt,
                        granularity === g.key ? styles.granChipTxtActive : null,
                      ]}
                    >
                      {g.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <EmissionTrendChart series={dashboard.estimated_emissions.series} />
            </Card>

            <Card>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Activities</Text>
                <TouchableOpacity onPress={() => navigation.navigate('History')}>
                  <Text style={styles.linkTxt}>See All →</Text>
                </TouchableOpacity>
              </View>

              {dashboard.recent_logs.length === 0 ? (
                <EmptyStateBox
                  icon="leaf-outline"
                  title="No saved activities yet"
                  description="Tap Log Activity to calculate and save your first electricity or travel emission."
                  actionLabel="Open Carbon Tracker"
                  onAction={() => navigation.navigate('Track')}
                />
              ) : (
                <View style={{ gap: 8 }}>
                  {dashboard.recent_logs.map((row) => (
                    <View key={row.id} style={styles.recentRow}>
                      <View style={styles.recentIcon}>
                        <Ionicons
                          name={
                            row.activity_type === 'electricity'
                              ? 'flash-outline'
                              : row.activity_type === 'public_transport'
                                ? 'train-outline'
                                : 'car-outline'
                          }
                          size={18}
                          color={colors.forest}
                        />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.recentTitle}>{formatCategory(row.activity_type)}</Text>
                        <Text style={styles.recentMeta}>
                          {row.activity_date} · {Number(row.quantity).toFixed(2)} {row.unit}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={styles.recentKg}>{Number(row.co2e_kg).toFixed(2)} kg</Text>
                        <Text style={styles.recentVer}>{row.factor_version_snapshot}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              )}
            </Card>

            <Card accentLeft={colors.amber}>
              <Text style={styles.sectionTitle}>{insight.title}</Text>
              <Text style={styles.insightBody}>{insight.body}</Text>
              <AppButton
                title={insight.buttonLabel}
                variant="secondary"
                compact
                onPress={() => navigation.navigate(insight.targetTab)}
              />
            </Card>
          </>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  scrollContent: {
    padding: spacing.lg,
    paddingBottom: 28,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  greeting: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.forest,
  },
  roleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  liveSubtitle: {
    fontSize: 12.5,
    color: colors.textMuted,
  },
  heroOverline: {
    fontSize: 11.5,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: colors.textMuted,
  },
  heroValue: {
    fontSize: 31,
    fontWeight: '800',
    color: colors.forest,
    marginVertical: 6,
  },
  heroBadges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 14,
  },
  heroActions: {
    flexDirection: 'row',
    gap: 8,
  },
  kpiGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: spacing.md,
  },
  catGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiItem: {
    width: '48.2%',
    flexGrow: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forest,
  },
  sectionHint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  linkTxt: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.fresh,
  },
  filterChipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 10,
  },
  filterChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  filterChipActive: {
    backgroundColor: colors.forest,
    borderColor: colors.forest,
  },
  filterChipTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  filterChipTxtActive: {
    color: colors.white,
  },
  customDateRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  dateLabel: {
    fontSize: 11.5,
    fontWeight: '600',
    color: colors.textMuted,
    marginBottom: 3,
  },
  dateInput: {
    minHeight: 40,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 13.5,
  },
  granularityRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
    backgroundColor: colors.surfaceMuted,
    padding: 4,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  granChip: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 6,
    alignItems: 'center',
  },
  granChipActive: {
    backgroundColor: colors.white,
  },
  granChipTxt: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.textMuted,
  },
  granChipTxtActive: {
    color: colors.forest,
  },
  recentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  recentIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  recentTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forest,
  },
  recentMeta: {
    fontSize: 12,
    color: colors.textMuted,
  },
  recentKg: {
    fontSize: 14,
    fontWeight: '800',
    color: colors.forest,
  },
  recentVer: {
    fontSize: 11,
    color: colors.textMuted,
  },
  insightBody: {
    fontSize: 13.5,
    color: colors.textMuted,
    lineHeight: 19,
    marginVertical: 10,
  },
});
