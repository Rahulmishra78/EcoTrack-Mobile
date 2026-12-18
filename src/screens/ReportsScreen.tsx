import React, { useMemo, useState } from 'react';
import { Platform, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import { EmissionTrendChart } from '../components/Charts';
import { AlertBanner, AppButton, Badge, Card, EmptyStateBox, KpiTile } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { buildActivitiesCsv, formatCategory, localTodayIso } from '../domain/calculator';
import { colors, radii, spacing } from '../theme/theme';

interface MonthlyRow {
  period: string;
  entries: number;
  electricity: number;
  transport: number;
  co2e_kg: number;
}

interface YearlyRow {
  year: string;
  entries: number;
  co2e_kg: number;
}

export function ReportsScreen() {
  const { user, activities, loadingData, refreshAll } = useEcoTrack();
  const [exportingCsv, setExportingCsv] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportMsg, setExportMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(
    null
  );

  const { totalCo2e, monthlyRows, yearlyRows, trendSeries } = useMemo(() => {
    const byMonth = new Map<string, MonthlyRow>();
    const byYear = new Map<string, YearlyRow>();
    let total = 0;

    for (const r of activities) {
      const kg = Number(r.co2e_kg || 0);
      total += kg;
      const m = String(r.activity_date).slice(0, 7);
      const y = String(r.activity_date).slice(0, 4);

      const mRow = byMonth.get(m) || {
        period: m,
        entries: 0,
        electricity: 0,
        transport: 0,
        co2e_kg: 0,
      };
      mRow.entries += 1;
      mRow.co2e_kg += kg;
      if (r.activity_type === 'electricity') {
        mRow.electricity += kg;
      } else {
        mRow.transport += kg;
      }
      byMonth.set(m, mRow);

      const yRow = byYear.get(y) || { year: y, entries: 0, co2e_kg: 0 };
      yRow.entries += 1;
      yRow.co2e_kg += kg;
      byYear.set(y, yRow);
    }

    const sortedMonths = [...byMonth.values()].sort((a, b) => a.period.localeCompare(b.period));
    const sortedYears = [...byYear.values()].sort((a, b) => b.year.localeCompare(a.year));
    return {
      totalCo2e: total,
      monthlyRows: sortedMonths,
      yearlyRows: sortedYears,
      trendSeries: sortedMonths.map((m) => ({
        period: m.period,
        co2e_kg: m.co2e_kg,
        count: m.entries,
      })),
    };
  }, [activities]);

  async function handleExportCsv() {
    if (activities.length === 0) return;
    setExportMsg(null);
    setExportingCsv(true);
    try {
      const csv = buildActivitiesCsv(activities);
      const filename = `ecotrack-report-${localTodayIso()}.csv`;

      if (Platform.OS === 'web' && typeof document !== 'undefined') {
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        setExportMsg({ tone: 'success', text: `Downloaded ${filename}` });
      } else {
        const file = new File(Paths.cache, filename);
        file.create({ overwrite: true });
        file.write(csv);
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(file.uri, {
            mimeType: 'text/csv',
            dialogTitle: 'Export EcoTrack CSV Report',
          });
        }
        setExportMsg({ tone: 'success', text: `CSV generated (${activities.length} rows).` });
      }
    } catch (err) {
      setExportMsg({ tone: 'error', text: (err as Error).message || 'CSV export failed.' });
    } finally {
      setExportingCsv(false);
    }
  }

  async function handleExportPdf() {
    if (activities.length === 0) return;
    setExportMsg(null);
    setExportingPdf(true);
    try {
      const rowsHtml = activities
        .slice(0, 60)
        .map(
          (r) =>
            `<tr>
              <td>${r.activity_date}</td>
              <td>${formatCategory(r.activity_type)}</td>
              <td>${Number(r.quantity).toFixed(2)} ${r.unit}</td>
              <td>${r.factor_value_snapshot} ${r.factor_version_snapshot}</td>
              <td><strong>${Number(r.co2e_kg).toFixed(2)} kg</strong></td>
            </tr>`
        )
        .join('');

      const html = `
        <html>
          <head>
            <style>
              body { font-family: sans-serif; color: #12241D; padding: 24px; }
              h1 { color: #123D32; margin-bottom: 4px; }
              p { color: #52685F; font-size: 13px; }
              table { width: 100%; border-collapse: collapse; margin-top: 16px; font-size: 12px; }
              th, td { border-bottom: 1px solid #DCEBE4; padding: 8px; text-align: left; }
              th { background: #F2F6F4; color: #123D32; }
            </style>
          </head>
          <body>
            <h1>EcoTrack Carbon Footprint Report</h1>
            <p>Account: ${user?.display_name || ''} (${user?.email || ''}) · Total Estimated CO₂e: ${totalCo2e.toFixed(2)} kg across ${activities.length} record(s).</p>
            <table>
              <thead>
                <tr><th>Date</th><th>Category</th><th>Quantity</th><th>Factor Snapshot</th><th>Estimated CO₂e</th></tr>
              </thead>
              <tbody>${rowsHtml}</tbody>
            </table>
          </body>
        </html>
      `;

      if (Platform.OS === 'web') {
        await Print.printAsync({ html });
        setExportMsg({ tone: 'success', text: 'Print / PDF dialog opened.' });
      } else {
        const { uri } = await Print.printToFileAsync({ html });
        const canShare = await Sharing.isAvailableAsync();
        if (canShare) {
          await Sharing.shareAsync(uri, {
            mimeType: 'application/pdf',
            dialogTitle: 'Export EcoTrack PDF Report',
          });
        }
        setExportMsg({ tone: 'success', text: 'PDF report generated.' });
      }
    } catch (err) {
      setExportMsg({ tone: 'error', text: (err as Error).message || 'PDF export failed.' });
    } finally {
      setExportingPdf(false);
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
            <Text style={styles.title}>Reports &amp; Insights</Text>
            <Text style={styles.subtitle}>
              Monthly and yearly aggregations from your saved Supabase emission records.
            </Text>
          </View>
        </View>

        <View style={styles.exportRow}>
          <AppButton
            title={exportingCsv ? 'Exporting...' : 'Export CSV'}
            variant="secondary"
            icon="download-outline"
            disabled={activities.length === 0}
            loading={exportingCsv}
            style={{ flex: 1 }}
            onPress={handleExportCsv}
          />
          <AppButton
            title={exportingPdf ? 'Generating...' : 'Export PDF'}
            icon="document-text-outline"
            disabled={activities.length === 0}
            loading={exportingPdf}
            style={{ flex: 1 }}
            onPress={handleExportPdf}
          />
        </View>

        {exportMsg ? <AlertBanner tone={exportMsg.tone} message={exportMsg.text} /> : null}

        <View style={styles.kpiRow}>
          <KpiTile
            label="Reported Total"
            value={`${totalCo2e.toFixed(2)} kg`}
            icon="bar-chart-outline"
            badge={{ label: 'Estimated CO₂e', tone: 'estimated' }}
            style={styles.kpiHalf}
          />
          <KpiTile
            label="Months Covered"
            value={String(monthlyRows.length)}
            icon="calendar-outline"
            note={`${yearlyRows.length} year(s) · ${activities.length} record(s)`}
            style={styles.kpiHalf}
          />
        </View>

        <Card>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Monthly Emissions Trajectory</Text>
            <Badge label="Actual Records" tone="estimated" />
          </View>
          <EmissionTrendChart series={trendSeries} />
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Monthly Category Comparison</Text>
          {monthlyRows.length === 0 ? (
            <EmptyStateBox
              icon="bar-chart-outline"
              title="No monthly data yet"
              description="Log an activity first to generate monthly category totals."
            />
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {monthlyRows.map((m) => (
                <View key={m.period} style={styles.summaryCard}>
                  <View style={styles.summaryTop}>
                    <Text style={styles.summaryPeriod}>{m.period}</Text>
                    <Text style={styles.summaryTotal}>{m.co2e_kg.toFixed(2)} kg CO₂e</Text>
                  </View>
                  <Text style={styles.summaryMeta}>
                    {m.entries} entries · Electricity: {m.electricity.toFixed(2)} kg · Transport &amp;
                    Fuel: {m.transport.toFixed(2)} kg
                  </Text>
                </View>
              ))}
            </View>
          )}
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Yearly Summary</Text>
          {yearlyRows.length === 0 ? (
            <EmptyStateBox
              icon="calendar-outline"
              title="No yearly data yet"
              description="Log an activity first to generate yearly totals."
            />
          ) : (
            <View style={{ gap: 10, marginTop: 10 }}>
              {yearlyRows.map((y) => (
                <View key={y.year} style={styles.summaryCard}>
                  <View style={styles.summaryTop}>
                    <Text style={styles.summaryPeriod}>{y.year}</Text>
                    <Text style={styles.summaryTotal}>{y.co2e_kg.toFixed(2)} kg CO₂e</Text>
                  </View>
                  <Text style={styles.summaryMeta}>{y.entries} saved record(s)</Text>
                </View>
              ))}
            </View>
          )}
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg, paddingBottom: 28 },
  headerRow: { marginBottom: 12 },
  title: { fontSize: 21, fontWeight: '800', color: colors.forest },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  exportRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  kpiRow: { flexDirection: 'row', gap: 10, marginBottom: 12 },
  kpiHalf: { flex: 1 },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 10,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest },
  summaryCard: {
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 12,
  },
  summaryTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  summaryPeriod: { fontSize: 15, fontWeight: '800', color: colors.forest },
  summaryTotal: { fontSize: 15, fontWeight: '800', color: colors.fresh },
  summaryMeta: { fontSize: 12.5, color: colors.textMuted },
});
