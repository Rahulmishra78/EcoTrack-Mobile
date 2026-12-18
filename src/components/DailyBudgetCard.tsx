import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { formatCategory } from '../domain/calculator';
import { colors, radii, spacing } from '../theme/theme';
import { DailyBudgetSummary } from '../types/ecotrack';
import { AlertBanner, AppButton, Badge, BadgeTone, Card } from './UIPrimitives';

function statusMeta(budget: DailyBudgetSummary): {
  badgeTone: BadgeTone;
  barColor: string;
  alertTone: 'info' | 'success' | 'warn' | 'error';
  iconName: keyof typeof Ionicons.glyphMap;
} {
  if (!budget.target_configured) {
    return {
      badgeTone: 'neutral',
      barColor: colors.sage,
      alertTone: 'info',
      iconName: 'analytics-outline',
    };
  }
  if (budget.status === 'within_target') {
    return {
      badgeTone: 'verified',
      barColor: colors.fresh,
      alertTone: 'success',
      iconName: 'checkmark-circle',
    };
  }
  if (budget.status === 'approaching_target') {
    return {
      badgeTone: 'pending',
      barColor: colors.amber,
      alertTone: 'warn',
      iconName: 'warning',
    };
  }
  return {
    badgeTone: 'rejected',
    barColor: colors.danger,
    alertTone: 'error',
    iconName: 'notifications',
  };
}

export function DailyBudgetCard({
  budget,
  onSaveTarget,
}: {
  budget: DailyBudgetSummary;
  onSaveTarget: (params: {
    daily_target_kg: number | string;
    warning_threshold_pct?: number | string;
  }) => Promise<void>;
}) {
  const [editing, setEditing] = useState(!budget.target_configured);
  const [targetInput, setTargetInput] = useState(
    budget.daily_target_kg !== null ? String(budget.daily_target_kg) : ''
  );
  const [warnInput, setWarnInput] = useState(String(budget.warning_threshold_pct ?? 70));
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    setTargetInput(budget.daily_target_kg !== null ? String(budget.daily_target_kg) : '');
    setWarnInput(String(budget.warning_threshold_pct ?? 70));
    if (!budget.target_configured) {
      setEditing(true);
    }
  }, [budget.daily_target_kg, budget.warning_threshold_pct, budget.target_configured]);

  const meta = statusMeta(budget);
  const usagePct = budget.usage_pct ?? 0;
  const barWidthPct = Math.min(100, Math.max(0, usagePct));
  const contributor = budget.largest_contributor;

  async function handleSave() {
    setFormError(null);
    setSaving(true);
    try {
      await onSaveTarget({
        daily_target_kg: targetInput,
        warning_threshold_pct: warnInput,
      });
      setEditing(false);
    } catch (err) {
      setFormError((err as Error).message || 'Could not update daily target.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card accentLeft={meta.barColor}>
      <View style={styles.headerRow}>
        <View style={{ flex: 1, gap: 6 }}>
          <Text style={styles.title}>Personal Carbon Emission Budget</Text>
          <View style={styles.badgeRow}>
            <Badge label={`Today: ${budget.local_date}`} tone="neutral" icon="calendar-outline" />
            <Badge label={budget.status_label} tone={meta.badgeTone} icon={meta.iconName} />
          </View>
        </View>
        {budget.target_configured ? (
          <AppButton
            title={editing ? 'Cancel' : 'Edit Target'}
            variant="secondary"
            compact
            onPress={() => {
              setFormError(null);
              setEditing((prev) => !prev);
            }}
          />
        ) : null}
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Daily Target</Text>
          <Text style={styles.statVal}>
            {budget.target_configured && budget.daily_target_kg !== null
              ? `${budget.daily_target_kg.toFixed(2)} kg`
              : 'Not set'}
          </Text>
          <Text style={styles.statHint}>Personal planning goal</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Today&apos;s Emissions</Text>
          <Text style={styles.statVal}>{budget.daily_emissions_kg.toFixed(2)} kg</Text>
          <Text style={styles.statHint}>{budget.today_entry_count} activity(s) today</Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>
            {budget.excess_kg > 0 ? 'Exceeded By' : 'Remaining Budget'}
          </Text>
          <Text
            style={[
              styles.statVal,
              budget.excess_kg > 0 ? { color: colors.danger } : null,
            ]}
          >
            {!budget.target_configured
              ? '—'
              : budget.excess_kg > 0
                ? `+${budget.excess_kg.toFixed(2)} kg`
                : `${(budget.remaining_budget_kg ?? 0).toFixed(2)} kg`}
          </Text>
          <Text style={styles.statHint}>
            {budget.excess_kg > 0 ? 'Over daily target' : 'Available today'}
          </Text>
        </View>

        <View style={styles.statBox}>
          <Text style={styles.statLabel}>Target Used</Text>
          <Text style={styles.statVal}>
            {budget.target_configured ? `${usagePct.toFixed(1)}%` : '—'}
          </Text>
          <Text style={styles.statHint}>
            Warn at {budget.warning_threshold_pct.toFixed(0)}% · Max 100%
          </Text>
        </View>
      </View>

      {budget.target_configured ? (
        <View style={styles.progressSection}>
          <View style={styles.progressTrack}>
            <View
              style={[
                styles.progressFill,
                { width: `${barWidthPct}%`, backgroundColor: meta.barColor },
              ]}
            />
          </View>
          <View style={styles.progressLabels}>
            <Text style={styles.progressLabelTxt}>0%</Text>
            <Text style={styles.progressLabelTxt}>
              Warn ({budget.warning_threshold_pct.toFixed(0)}%)
            </Text>
            <Text style={styles.progressLabelTxt}>
              100% ({(budget.daily_target_kg ?? 0).toFixed(2)} kg)
            </Text>
          </View>
        </View>
      ) : null}

      <AlertBanner
        tone={meta.alertTone}
        icon={meta.iconName}
        title={budget.warning_message}
        message={
          budget.excess_kg > 0
            ? `Today's estimated emissions exceed your personal daily target by ${budget.excess_kg.toFixed(2)} kg CO₂e.`
            : `Based strictly on your saved ${budget.local_date} activity logs in kg CO₂e.`
        }
      />

      {contributor ? (
        <View style={styles.contributorBox}>
          <View style={styles.contributorHeader}>
            <Text style={styles.contributorTitle}>
              Largest contributor today: {formatCategory(contributor.activity_type)}
            </Text>
            <Text style={styles.contributorVal}>
              {contributor.co2e_kg.toFixed(2)} kg CO₂e ({contributor.share_pct}%)
            </Text>
          </View>
          <Text style={styles.contributorTip}>Suggestion: {contributor.suggestion}</Text>
        </View>
      ) : budget.target_configured ? (
        <Text style={styles.noTodayHint}>
          No activities recorded for {budget.local_date} yet (0.00 kg CO₂e). Log an activity in
          Track to update today&apos;s budget.
        </Text>
      ) : null}

      {editing ? (
        <View style={styles.editPanel}>
          <Text style={styles.editHeading}>
            {budget.target_configured
              ? 'Update Personal Daily Target'
              : 'Configure Personal Daily Target'}
          </Text>

          <View style={styles.presetsRow}>
            {['5', '8', '12'].map((preset) => (
              <TouchableOpacity
                key={preset}
                style={[
                  styles.presetChip,
                  targetInput === preset ? styles.presetChipActive : null,
                ]}
                onPress={() => setTargetInput(preset)}
              >
                <Text
                  style={[
                    styles.presetChipTxt,
                    targetInput === preset ? styles.presetChipTxtActive : null,
                  ]}
                >
                  {preset} kg/day
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <View style={styles.inputRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Daily Target (kg CO₂e)</Text>
              <TextInput
                style={styles.input}
                keyboardType="decimal-pad"
                value={targetInput}
                onChangeText={setTargetInput}
                placeholder="e.g. 5"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.inputLabel}>Yellow Warning (%)</Text>
              <TextInput
                style={styles.input}
                keyboardType="numeric"
                value={warnInput}
                onChangeText={setWarnInput}
                placeholder="70"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          <Text style={styles.scientificNote}>
            Note: There is no single universally accepted daily personal emission limit. Changing
            your planning target does not alter historical emission logs.
          </Text>

          {formError ? <AlertBanner tone="error" message={formError} /> : null}

          <AppButton
            title={saving ? 'Saving Target...' : 'Save Daily Target'}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={handleSave}
          />
        </View>
      ) : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 12,
  },
  title: {
    fontSize: 16.5,
    fontWeight: '800',
    color: colors.forest,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  statBox: {
    width: '48.5%',
    flexGrow: 1,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 10,
  },
  statLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
  statVal: {
    fontSize: 17,
    fontWeight: '800',
    color: colors.forest,
    marginTop: 3,
  },
  statHint: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  progressSection: {
    marginBottom: 12,
  },
  progressTrack: {
    height: 12,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.pill,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: radii.pill,
  },
  progressLabels: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  progressLabelTxt: {
    fontSize: 11,
    color: colors.textMuted,
  },
  contributorBox: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.fresh,
    borderRadius: radii.md,
    padding: 11,
  },
  contributorHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    gap: 4,
    marginBottom: 4,
  },
  contributorTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forest,
  },
  contributorVal: {
    fontSize: 13,
    fontWeight: '800',
    color: colors.forest,
  },
  contributorTip: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
  noTodayHint: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
  editPanel: {
    marginTop: 14,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: 10,
  },
  editHeading: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.forest,
  },
  presetsRow: {
    flexDirection: 'row',
    gap: 8,
    flexWrap: 'wrap',
  },
  presetChip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  presetChipActive: {
    backgroundColor: colors.mint,
    borderColor: colors.fresh,
  },
  presetChipTxt: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.forest,
  },
  presetChipTxtActive: {
    color: colors.forest,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: colors.text,
    marginBottom: 4,
  },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 11,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 14,
  },
  scientificNote: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
});
