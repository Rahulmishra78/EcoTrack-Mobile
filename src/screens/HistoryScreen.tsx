import React, { useMemo, useState } from 'react';
import {
  Modal,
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
import { AlertBanner, AppButton, Badge, Card, EmptyStateBox } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { formatCategory } from '../domain/calculator';
import { colors, radii, spacing } from '../theme/theme';
import { EmissionLog } from '../types/ecotrack';

const PAGE_SIZE = 10;

const CAT_FILTERS = [
  { key: 'all', label: 'All' },
  { key: 'electricity', label: 'Electricity' },
  { key: 'petrol', label: 'Petrol' },
  { key: 'diesel', label: 'Diesel' },
  { key: 'public_transport', label: 'Public Transit' },
];

export function HistoryScreen() {
  const navigation = useNavigation<any>();
  const { activities, loadingData, refreshAll, editActivity, removeActivity } = useEcoTrack();

  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [inspecting, setInspecting] = useState<EmissionLog | null>(null);
  const [editing, setEditing] = useState<EmissionLog | null>(null);
  const [editQty, setEditQty] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editError, setEditError] = useState<string | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [actionMsg, setActionMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((r) => {
      if (categoryFilter !== 'all' && r.activity_type !== categoryFilter) return false;
      if (startDate.trim() && r.activity_date < startDate.trim()) return false;
      if (endDate.trim() && r.activity_date > endDate.trim()) return false;
      if (q) {
        const hay = `${r.activity_type} ${r.sub_type} ${r.notes} ${r.factor_version_snapshot} ${r.factor_source_snapshot} ${r.activity_date}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [activities, search, categoryFilter, startDate, endDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const paged = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const filteredTotalKg = filtered.reduce((acc, r) => acc + Number(r.co2e_kg || 0), 0);

  function resetFilters() {
    setSearch('');
    setCategoryFilter('all');
    setStartDate('');
    setEndDate('');
    setPage(1);
  }

  function openEdit(row: EmissionLog) {
    setEditing(row);
    setEditQty(String(row.quantity));
    setEditDate(row.activity_date);
    setEditNotes(row.notes || '');
    setEditError(null);
  }

  async function submitEdit() {
    if (!editing) return;
    setEditError(null);
    setSavingEdit(true);
    try {
      await editActivity(editing.id, {
        quantity: editQty,
        activity_date: editDate,
        notes: editNotes,
      });
      setEditing(null);
      setActionMsg({
        tone: 'success',
        text: 'Activity updated in Supabase while preserving its original factor snapshot.',
      });
    } catch (err) {
      setEditError((err as Error).message || 'Could not update activity.');
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleConfirmDelete(id: string) {
    setDeletingId(id);
    setActionMsg(null);
    try {
      await removeActivity(id);
      setConfirmDeleteId(null);
      setActionMsg({
        tone: 'success',
        text: 'Activity deleted. Dashboard totals and Daily Budget updated.',
      });
    } catch (err) {
      setActionMsg({
        tone: 'error',
        text: (err as Error).message || 'Could not delete activity.',
      });
    } finally {
      setDeletingId(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={loadingData} onRefresh={refreshAll} tintColor={colors.fresh} />
        }
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Activity History</Text>
            <Text style={styles.subtitle}>
              Inspect factor snapshots, edit quantities/dates, or delete saved records.
            </Text>
          </View>
          <AppButton
            title="Log New"
            icon="add-circle-outline"
            compact
            onPress={() => navigation.navigate('Track')}
          />
        </View>

        {actionMsg ? <AlertBanner tone={actionMsg.tone} message={actionMsg.text} /> : null}

        <Card>
          <Text style={styles.filterLabel}>Search Notes / Source / Version</Text>
          <TextInput
            style={styles.input}
            value={search}
            onChangeText={(v) => {
              setSearch(v);
              setPage(1);
            }}
            placeholder="e.g. CEA, bus, utility..."
            placeholderTextColor={colors.textMuted}
          />

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ marginVertical: 10 }}
            contentContainerStyle={{ gap: 6 }}
          >
            {CAT_FILTERS.map((c) => (
              <TouchableOpacity
                key={c.key}
                style={[styles.chip, categoryFilter === c.key ? styles.chipActive : null]}
                onPress={() => {
                  setCategoryFilter(c.key);
                  setPage(1);
                }}
              >
                <Text
                  style={[styles.chipTxt, categoryFilter === c.key ? styles.chipTxtActive : null]}
                >
                  {c.label}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          <View style={styles.dateRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.filterLabel}>From Date</Text>
              <TextInput
                style={styles.input}
                value={startDate}
                onChangeText={(v) => {
                  setStartDate(v);
                  setPage(1);
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.filterLabel}>To Date</Text>
              <TextInput
                style={styles.input}
                value={endDate}
                onChangeText={(v) => {
                  setEndDate(v);
                  setPage(1);
                }}
                placeholder="YYYY-MM-DD"
                placeholderTextColor={colors.textMuted}
              />
            </View>
          </View>

          <View style={styles.filterFooter}>
            <Text style={styles.summaryTxt}>
              {filtered.length} record(s) · {filteredTotalKg.toFixed(2)} kg CO₂e
            </Text>
            <AppButton title="Reset" variant="secondary" compact onPress={resetFilters} />
          </View>
        </Card>

        {filtered.length === 0 ? (
          <Card>
            <EmptyStateBox
              icon="time-outline"
              title="No matching activity records"
              description="Clear search/date filters or log a new activity in Carbon Tracker."
              actionLabel="Reset Filters"
              onAction={resetFilters}
            />
          </Card>
        ) : (
          <View>
            {paged.map((row) => (
              <Card key={row.id}>
                <View style={styles.recordTop}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.recordCat}>{formatCategory(row.activity_type)}</Text>
                    <Text style={styles.recordSub}>
                      {row.activity_date} · {row.sub_type.replace(/_/g, ' ')}
                    </Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.recordKg}>{Number(row.co2e_kg).toFixed(2)} kg CO₂e</Text>
                    <Text style={styles.recordQty}>
                      {Number(row.quantity).toFixed(2)} {row.unit}
                    </Text>
                  </View>
                </View>

                <View style={styles.factorLine}>
                  <Text style={styles.factorLineTxt}>
                    Factor: {row.factor_value_snapshot} {row.factor_unit_snapshot} (
                    {row.factor_version_snapshot})
                  </Text>
                  {row.source_type === 'demo_seed' ? (
                    <Badge label="Demo Seed" tone="pending" />
                  ) : null}
                </View>

                {row.notes ? <Text style={styles.notesTxt}>Notes: {row.notes}</Text> : null}

                <View style={styles.actionRow}>
                  <AppButton
                    title="Inspect"
                    variant="secondary"
                    compact
                    onPress={() => setInspecting(row)}
                  />
                  <AppButton
                    title="Edit"
                    variant="secondary"
                    compact
                    onPress={() => openEdit(row)}
                  />
                  {confirmDeleteId === row.id ? (
                    <>
                      <AppButton
                        title={deletingId === row.id ? 'Deleting...' : 'Confirm'}
                        variant="danger"
                        compact
                        loading={deletingId === row.id}
                        onPress={() => handleConfirmDelete(row.id)}
                      />
                      <AppButton
                        title="Cancel"
                        variant="secondary"
                        compact
                        onPress={() => setConfirmDeleteId(null)}
                      />
                    </>
                  ) : (
                    <AppButton
                      title="Delete"
                      variant="danger"
                      compact
                      onPress={() => setConfirmDeleteId(row.id)}
                    />
                  )}
                </View>
              </Card>
            ))}

            {totalPages > 1 ? (
              <View style={styles.paginationRow}>
                <AppButton
                  title="Previous"
                  variant="secondary"
                  compact
                  disabled={safePage <= 1}
                  onPress={() => setPage((p) => Math.max(1, p - 1))}
                />
                <Text style={styles.pageInfo}>
                  Page {safePage} of {totalPages}
                </Text>
                <AppButton
                  title="Next"
                  variant="secondary"
                  compact
                  disabled={safePage >= totalPages}
                  onPress={() => setPage((p) => Math.min(totalPages, p + 1))}
                />
              </View>
            ) : null}
          </View>
        )}

        <Modal visible={Boolean(inspecting)} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Calculation Snapshot Details</Text>
              {inspecting ? (
                <ScrollView style={{ maxHeight: 380 }}>
                  <View style={styles.modalList}>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Record ID: </Text>
                      {inspecting.id}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Activity: </Text>
                      {formatCategory(inspecting.activity_type)} (
                      {inspecting.sub_type.replace(/_/g, ' ')})
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Quantity &amp; Unit: </Text>
                      {Number(inspecting.quantity).toFixed(2)} {inspecting.unit}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Activity Date: </Text>
                      {inspecting.activity_date}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Factor Snapshot: </Text>
                      {inspecting.factor_value_snapshot} {inspecting.factor_unit_snapshot}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Version: </Text>
                      {inspecting.factor_version_snapshot}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Geography: </Text>
                      {inspecting.factor_geography_snapshot}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Source: </Text>
                      {inspecting.factor_source_snapshot}
                    </Text>
                    <Text style={styles.modalRow}>
                      <Text style={styles.bold}>Validity: </Text>
                      {inspecting.factor_valid_from_snapshot} to{' '}
                      {inspecting.factor_valid_to_snapshot}
                    </Text>
                    <Text style={styles.formulaBox}>
                      {inspecting.quantity} {inspecting.unit} × {inspecting.factor_value_snapshot}{' '}
                      {inspecting.factor_unit_snapshot} = {Number(inspecting.co2e_kg).toFixed(2)}{' '}
                      kg CO₂e
                    </Text>
                  </View>
                </ScrollView>
              ) : null}
              <AppButton title="Close" onPress={() => setInspecting(null)} />
            </View>
          </View>
        </Modal>

        <Modal visible={Boolean(editing)} transparent animationType="slide">
          <View style={styles.modalBackdrop}>
            <View style={styles.modalCard}>
              <Text style={styles.modalTitle}>Edit Activity Record</Text>
              {editing ? (
                <View style={{ gap: 10 }}>
                  <Text style={styles.modalHint}>
                    Original factor snapshot preserved: {editing.factor_value_snapshot}{' '}
                    {editing.factor_unit_snapshot} ({editing.factor_version_snapshot})
                  </Text>
                  <View>
                    <Text style={styles.filterLabel}>Quantity ({editing.unit})</Text>
                    <TextInput
                      style={styles.input}
                      value={editQty}
                      onChangeText={setEditQty}
                      keyboardType="decimal-pad"
                    />
                  </View>
                  <View>
                    <Text style={styles.filterLabel}>Activity Date (YYYY-MM-DD)</Text>
                    <TextInput
                      style={styles.input}
                      value={editDate}
                      onChangeText={setEditDate}
                    />
                  </View>
                  <View>
                    <Text style={styles.filterLabel}>Notes</Text>
                    <TextInput
                      style={styles.input}
                      value={editNotes}
                      onChangeText={setEditNotes}
                      maxLength={300}
                    />
                  </View>
                  {editError ? <AlertBanner tone="error" message={editError} /> : null}
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <AppButton
                      title="Cancel"
                      variant="secondary"
                      style={{ flex: 1 }}
                      onPress={() => setEditing(null)}
                    />
                    <AppButton
                      title={savingEdit ? 'Saving...' : 'Save'}
                      loading={savingEdit}
                      style={{ flex: 1 }}
                      onPress={submitEdit}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          </View>
        </Modal>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg, paddingBottom: 28 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    marginBottom: 14,
  },
  title: { fontSize: 21, fontWeight: '800', color: colors.forest },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  filterLabel: { fontSize: 12, fontWeight: '700', color: colors.text, marginBottom: 4 },
  input: {
    minHeight: 42,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 14,
  },
  chip: {
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  chipActive: { backgroundColor: colors.forest, borderColor: colors.forest },
  chipTxt: { fontSize: 12, fontWeight: '700', color: colors.textMuted },
  chipTxtActive: { color: colors.white },
  dateRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  filterFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  summaryTxt: { fontSize: 12.5, fontWeight: '700', color: colors.forest },
  recordTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  recordCat: { fontSize: 15.5, fontWeight: '800', color: colors.forest },
  recordSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
  recordKg: { fontSize: 16, fontWeight: '800', color: colors.forest },
  recordQty: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  factorLine: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  factorLineTxt: { fontSize: 12, color: colors.textMuted, flex: 1 },
  notesTxt: { fontSize: 12.5, color: colors.text, marginTop: 6 },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
  paginationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  pageInfo: { fontSize: 13, fontWeight: '700', color: colors.textMuted },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(12, 43, 35, 0.45)',
    justifyContent: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    backgroundColor: colors.white,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  modalTitle: { fontSize: 17, fontWeight: '800', color: colors.forest },
  modalHint: { fontSize: 12.5, color: colors.textMuted },
  modalList: { gap: 7, marginBottom: 8 },
  modalRow: { fontSize: 13, color: colors.text, lineHeight: 19 },
  bold: { fontWeight: '700', color: colors.forest },
  formulaBox: {
    backgroundColor: colors.mint,
    padding: 10,
    borderRadius: radii.sm,
    fontWeight: '700',
    fontSize: 13,
    color: colors.forest,
    marginTop: 4,
  },
});
