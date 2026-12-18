import React, { useEffect, useMemo, useState } from 'react';
import {
  KeyboardAvoidingView,
  Linking,
  Platform,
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
import { AlertBanner, AppButton, Badge, Card } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { formatCategory, localTodayIso, previewCalculation } from '../domain/calculator';
import { colors, radii, spacing } from '../theme/theme';
import { ActivityType, CalculationPreview } from '../types/ecotrack';

const CATEGORY_TILES: Array<{
  key: ActivityType;
  label: string;
  hint: string;
  icon: keyof typeof Ionicons.glyphMap;
}> = [
  { key: 'electricity', label: 'Electricity', hint: 'Grid kWh billing', icon: 'flash-outline' },
  { key: 'petrol', label: 'Petrol', hint: 'Litres or car km', icon: 'car-outline' },
  { key: 'diesel', label: 'Diesel', hint: 'Litres or car km', icon: 'bus-outline' },
  {
    key: 'public_transport',
    label: 'Public Transport',
    hint: 'Bus or rail pax-km',
    icon: 'train-outline',
  },
];

export function TrackerScreen() {
  const navigation = useNavigation<any>();
  const { factors, saveActivity } = useEcoTrack();

  const [category, setCategory] = useState<ActivityType>('electricity');
  const [factorId, setFactorId] = useState<string>('');
  const [quantity, setQuantity] = useState<string>('');
  const [activityDate, setActivityDate] = useState<string>(() => localTodayIso());
  const [notes, setNotes] = useState<string>('');
  const [preview, setPreview] = useState<CalculationPreview | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const categoryFactors = useMemo(
    () => factors.filter((f) => f.activity_type === category),
    [factors, category]
  );

  useEffect(() => {
    if (categoryFactors.length > 0) {
      const stillValid = categoryFactors.some((f) => f.id === factorId);
      if (!stillValid) {
        setFactorId(categoryFactors[0].id);
        setPreview(null);
      }
    }
  }, [categoryFactors, factorId]);

  const selectedFactor = useMemo(
    () => categoryFactors.find((f) => f.id === factorId) || categoryFactors[0],
    [categoryFactors, factorId]
  );

  function selectCategory(nextCat: ActivityType) {
    setCategory(nextCat);
    const matching = factors.filter((f) => f.activity_type === nextCat);
    setFactorId(matching[0]?.id || '');
    setPreview(null);
    setFormError(null);
    setSaveSuccessMsg(null);
  }

  function handlePreview() {
    setFormError(null);
    setSaveSuccessMsg(null);
    try {
      const res = previewCalculation({
        factor: selectedFactor,
        unit: selectedFactor?.activity_unit || '',
        quantity,
        activity_date: activityDate,
      });
      setPreview(res);
    } catch (err) {
      setPreview(null);
      setFormError((err as Error).message || 'Invalid activity input.');
    }
  }

  async function handleSave() {
    if (!preview || saving) return;
    setFormError(null);
    setSaveSuccessMsg(null);
    setSaving(true);
    try {
      const saved = await saveActivity({
        factor_id: preview.factor.id,
        unit: preview.unit,
        quantity: preview.quantity,
        activity_date: preview.activity_date,
        notes,
      });
      setSaveSuccessMsg(
        `Saved ${formatCategory(saved.activity_type)}: ${Number(saved.co2e_kg).toFixed(
          2
        )} kg CO₂e (${saved.activity_date}). Dashboard & Daily Budget updated.`
      );
      setPreview(null);
      setQuantity('');
      setNotes('');
    } catch (err) {
      setFormError((err as Error).message || 'Could not save activity.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.headerRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>Carbon Tracker</Text>
              <Text style={styles.subtitle}>
                CO₂e (kg) = activity quantity × compatible emission factor
              </Text>
            </View>
            <AppButton
              title="History"
              variant="secondary"
              icon="time-outline"
              compact
              onPress={() => navigation.navigate('History')}
            />
          </View>

          <Card>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>1. Choose Activity &amp; Input</Text>
              <Badge label="Estimated CO₂e" tone="estimated" />
            </View>

            <View style={styles.tileGrid}>
              {CATEGORY_TILES.map((tile) => {
                const active = category === tile.key;
                return (
                  <TouchableOpacity
                    key={tile.key}
                    style={[styles.catTile, active ? styles.catTileActive : null]}
                    onPress={() => selectCategory(tile.key)}
                  >
                    <View style={styles.catTileIcon}>
                      <Ionicons name={tile.icon} size={18} color={colors.mint} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.catTileLabel}>{tile.label}</Text>
                      <Text style={styles.catTileHint}>{tile.hint}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <Text style={styles.fieldLabel}>Measurement Method &amp; Compatible Unit</Text>
            <View style={styles.methodList}>
              {categoryFactors.map((fac) => {
                const selected = selectedFactor?.id === fac.id;
                return (
                  <TouchableOpacity
                    key={fac.id}
                    style={[styles.methodChip, selected ? styles.methodChipActive : null]}
                    onPress={() => {
                      setFactorId(fac.id);
                      setPreview(null);
                      setFormError(null);
                    }}
                  >
                    <Ionicons
                      name={selected ? 'radio-button-on' : 'radio-button-off'}
                      size={18}
                      color={selected ? colors.fresh : colors.textMuted}
                    />
                    <Text
                      style={[
                        styles.methodTxt,
                        selected ? { color: colors.forest, fontWeight: '700' } : null,
                      ]}
                    >
                      {fac.label} ({fac.activity_unit})
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>
            <Text style={styles.hint}>
              Per-litre and per-km factors are strictly separated to prevent unit mismatches.
            </Text>

            <View style={styles.inputRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>
                  Quantity ({selectedFactor?.activity_unit || 'unit'})
                </Text>
                <TextInput
                  style={styles.input}
                  value={quantity}
                  onChangeText={(val) => {
                    setQuantity(val);
                    setPreview(null);
                    setFormError(null);
                  }}
                  keyboardType="decimal-pad"
                  placeholder="e.g. 120"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.fieldLabel}>Activity Date</Text>
                <TextInput
                  style={styles.input}
                  value={activityDate}
                  onChangeText={(val) => {
                    setActivityDate(val);
                    setPreview(null);
                    setFormError(null);
                  }}
                  placeholder="YYYY-MM-DD"
                  placeholderTextColor={colors.textMuted}
                />
              </View>
            </View>

            <View style={{ marginTop: 12 }}>
              <Text style={styles.fieldLabel}>Notes (Optional)</Text>
              <TextInput
                style={styles.input}
                value={notes}
                onChangeText={setNotes}
                maxLength={300}
                placeholder="e.g. Monthly home electricity bill or metro commute"
                placeholderTextColor={colors.textMuted}
              />
            </View>

            {formError ? (
              <View style={{ marginTop: 12 }}>
                <AlertBanner tone="error" message={formError} />
              </View>
            ) : null}

            <View style={styles.btnStack}>
              <AppButton
                title="Step 1 · Preview Calculation"
                variant="secondary"
                icon="calculator-outline"
                onPress={handlePreview}
              />
              <AppButton
                title={saving ? 'Saving to Supabase...' : 'Step 2 · Save Calculation'}
                icon="checkmark-circle-outline"
                disabled={!preview}
                loading={saving}
                onPress={handleSave}
              />
              {preview ? (
                <AppButton
                  title="Reset Preview"
                  variant="secondary"
                  compact
                  onPress={() => setPreview(null)}
                />
              ) : null}
            </View>
          </Card>

          <Card>
            <View style={styles.cardHeader}>
              <Text style={styles.cardTitle}>2. Factor Disclosure &amp; Breakdown</Text>
              <Badge label={formatCategory(category)} tone="neutral" />
            </View>

            {selectedFactor ? (
              <View style={styles.factorBox}>
                <Text style={styles.factorTitle}>{selectedFactor.label}</Text>
                <View style={styles.metaGrid}>
                  <Text style={styles.metaItem}>
                    <Text style={styles.metaBold}>Factor: </Text>
                    {selectedFactor.factor_value} {selectedFactor.factor_unit}
                  </Text>
                  <Text style={styles.metaItem}>
                    <Text style={styles.metaBold}>Unit: </Text>
                    {selectedFactor.activity_unit}
                  </Text>
                  <Text style={styles.metaItem}>
                    <Text style={styles.metaBold}>Geography: </Text>
                    {selectedFactor.geography}
                  </Text>
                  <Text style={styles.metaItem}>
                    <Text style={styles.metaBold}>Version: </Text>
                    {selectedFactor.version}
                  </Text>
                  <Text style={styles.metaItem}>
                    <Text style={styles.metaBold}>Validity: </Text>
                    {selectedFactor.valid_from} to {selectedFactor.valid_to}
                  </Text>
                  <TouchableOpacity
                    onPress={() => {
                      if (selectedFactor.source_url) {
                        Linking.openURL(selectedFactor.source_url).catch(() => {});
                      }
                    }}
                  >
                    <Text style={styles.metaLink}>
                      Source: {selectedFactor.source_name}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ) : (
              <AlertBanner
                tone="warn"
                message="Emission factors are loading from Supabase..."
              />
            )}

            {preview ? (
              <View style={styles.breakdownBox}>
                <Text style={styles.breakdownOverline}>
                  Calculation Breakdown (Confirm to Save)
                </Text>
                <Text style={styles.breakdownResult}>
                  {preview.estimated_co2e_kg.toFixed(2)} kg CO₂e
                </Text>
                <Text style={styles.breakdownFormula}>
                  {preview.quantity} {preview.unit} × {preview.factor.factor_value}{' '}
                  {preview.factor.factor_unit} = {preview.estimated_co2e_kg.toFixed(2)} kg CO₂e
                </Text>
                <Text style={styles.breakdownMeta}>
                  Activity Date: {preview.activity_date} · Source: {preview.factor.source_name} (
                  {preview.factor.version})
                </Text>
              </View>
            ) : (
              <View style={styles.checklistBox}>
                <Text style={styles.checklistTitle}>Calculation Workflow Checklist</Text>
                <Text style={styles.checklistItem}>
                  • Method:{' '}
                  {selectedFactor
                    ? `${selectedFactor.label} (${selectedFactor.activity_unit})`
                    : 'Loading...'}
                </Text>
                <Text style={styles.checklistItem}>
                  • Quantity: Enter a positive number (&gt; 0) and tap Step 1 · Preview Calculation.
                </Text>
                <Text style={styles.checklistItem}>
                  • Persistence: Postgres computes and locks the immutable factor snapshot on save.
                </Text>
              </View>
            )}

            {saveSuccessMsg ? (
              <View style={{ marginTop: 12, gap: 8 }}>
                <AlertBanner tone="success" title="Saved to Supabase" message={saveSuccessMsg} />
                <AppButton
                  title="View Saved Record in History"
                  variant="secondary"
                  icon="time-outline"
                  compact
                  onPress={() => navigation.navigate('History')}
                />
              </View>
            ) : null}
          </Card>
        </ScrollView>
      </KeyboardAvoidingView>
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
  title: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.forest,
  },
  subtitle: {
    fontSize: 12.5,
    color: colors.textMuted,
    marginTop: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: colors.forest,
  },
  tileGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  catTile: {
    width: '48.5%',
    flexGrow: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    padding: 10,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  catTileActive: {
    backgroundColor: colors.mint,
    borderColor: colors.fresh,
  },
  catTileIcon: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: colors.forest,
    alignItems: 'center',
    justifyContent: 'center',
  },
  catTileLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forest,
  },
  catTileHint: {
    fontSize: 11,
    color: colors.textMuted,
  },
  fieldLabel: {
    fontSize: 12.5,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 5,
  },
  methodList: {
    gap: 8,
    marginBottom: 6,
  },
  methodChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 10,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  methodChipActive: {
    backgroundColor: colors.mint,
    borderColor: colors.fresh,
  },
  methodTxt: {
    flex: 1,
    fontSize: 13,
    color: colors.text,
  },
  hint: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginBottom: 12,
  },
  inputRow: {
    flexDirection: 'row',
    gap: 10,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 11,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 14,
  },
  btnStack: {
    gap: 10,
    marginTop: 14,
  },
  factorBox: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderLeftWidth: 4,
    borderLeftColor: colors.fresh,
    borderRadius: radii.md,
    padding: 12,
  },
  factorTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: colors.forest,
    marginBottom: 8,
  },
  metaGrid: {
    gap: 5,
  },
  metaItem: {
    fontSize: 12.5,
    color: colors.text,
  },
  metaBold: {
    fontWeight: '700',
  },
  metaLink: {
    fontSize: 12.5,
    color: colors.fresh,
    fontWeight: '600',
    textDecorationLine: 'underline',
    marginTop: 2,
  },
  breakdownBox: {
    marginTop: 14,
    backgroundColor: colors.mint,
    borderWidth: 1,
    borderColor: colors.sage,
    borderRadius: radii.md,
    padding: 14,
  },
  breakdownOverline: {
    fontSize: 11,
    fontWeight: '800',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    color: colors.forest,
  },
  breakdownResult: {
    fontSize: 28,
    fontWeight: '800',
    color: colors.forest,
    marginVertical: 4,
  },
  breakdownFormula: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.forestDark,
    backgroundColor: colors.white,
    padding: 8,
    borderRadius: radii.sm,
    marginVertical: 6,
  },
  breakdownMeta: {
    fontSize: 12,
    color: colors.textMuted,
    lineHeight: 17,
  },
  checklistBox: {
    marginTop: 14,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 13,
    gap: 6,
  },
  checklistTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: colors.forest,
    marginBottom: 2,
  },
  checklistItem: {
    fontSize: 12.5,
    color: colors.textMuted,
    lineHeight: 18,
  },
});
