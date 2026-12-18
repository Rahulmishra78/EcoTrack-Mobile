import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect, Text as SvgText } from 'react-native-svg';
import { formatCategory } from '../domain/calculator';
import { categoryColors, colors, radii } from '../theme/theme';
import { CategoryBreakdownItem, TrendPoint } from '../types/ecotrack';
import { EmptyStateBox } from './UIPrimitives';

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeArc(cx: number, cy: number, r: number, startAngle: number, endAngle: number) {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArcFlag = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${start.x} ${start.y} A ${r} ${r} 0 ${largeArcFlag} 0 ${end.x} ${end.y}`;
}

export function CategoryDonutChart({
  breakdown,
  totalKg,
}: {
  breakdown: CategoryBreakdownItem[];
  totalKg: number;
}) {
  if (!breakdown || breakdown.length === 0 || totalKg <= 0) {
    return (
      <EmptyStateBox
        icon="pie-chart-outline"
        title="No emissions in this period"
        description="Log an activity in Carbon Tracker to see your category share breakdown."
      />
    );
  }

  let cursorAngle = 0;
  const segments = breakdown.map((item) => {
    const sweep = Math.max(2, (item.co2e_kg / totalKg) * 360);
    const start = cursorAngle;
    const end = Math.min(359.99, cursorAngle + sweep);
    cursorAngle += sweep;
    return {
      ...item,
      start,
      end,
      color: categoryColors[item.activity_type] || colors.fresh,
    };
  });

  return (
    <View style={styles.donutContainer}>
      <View style={styles.donutSvgWrap}>
        <Svg width={170} height={170} viewBox="0 0 170 170">
          <G>
            {segments.length === 1 ? (
              <Circle
                cx={85}
                cy={85}
                r={60}
                stroke={segments[0].color}
                strokeWidth={24}
                fill="none"
              />
            ) : (
              segments.map((seg) => (
                <Path
                  key={seg.activity_type}
                  d={describeArc(85, 85, 60, seg.start, seg.end)}
                  stroke={seg.color}
                  strokeWidth={24}
                  strokeLinecap="butt"
                  fill="none"
                />
              ))
            )}
            <SvgText
              x={85}
              y={80}
              textAnchor="middle"
              fontSize={18}
              fontWeight="800"
              fill={colors.forest}
            >
              {totalKg.toFixed(1)}
            </SvgText>
            <SvgText
              x={85}
              y={98}
              textAnchor="middle"
              fontSize={11}
              fontWeight="600"
              fill={colors.textMuted}
            >
              kg CO₂e
            </SvgText>
          </G>
        </Svg>
      </View>

      <View style={styles.legendList}>
        {segments.map((seg) => (
          <View key={seg.activity_type} style={styles.legendRow}>
            <View style={[styles.legendDot, { backgroundColor: seg.color }]} />
            <View style={{ flex: 1 }}>
              <Text style={styles.legendLabel}>{formatCategory(seg.activity_type)}</Text>
              <Text style={styles.legendSub}>{seg.count} record(s)</Text>
            </View>
            <View style={{ alignItems: 'flex-end' }}>
              <Text style={styles.legendVal}>{seg.co2e_kg.toFixed(2)} kg</Text>
              <Text style={styles.legendSub}>{seg.share_pct}%</Text>
            </View>
          </View>
        ))}
      </View>
    </View>
  );
}

export function EmissionTrendChart({ series }: { series: TrendPoint[] }) {
  if (!series || series.length === 0) {
    return (
      <EmptyStateBox
        icon="trending-up-outline"
        title="No trend points yet"
        description="Save activities across dates to visualize your weekly or monthly trend."
      />
    );
  }

  const visible = series.slice(-8);
  const width = 320;
  const height = 185;
  const padLeft = 40;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 34;
  const chartW = width - padLeft - padRight;
  const chartH = height - padTop - padBottom;
  const maxVal = Math.max(1, ...visible.map((p) => p.co2e_kg)) * 1.15;

  const coords = visible.map((pt, i) => {
    const x =
      visible.length === 1
        ? padLeft + chartW / 2
        : padLeft + (i * chartW) / (visible.length - 1);
    const y = padTop + chartH - (pt.co2e_kg / maxVal) * chartH;
    return { ...pt, x, y };
  });

  const linePath = coords
    .map((c, idx) => `${idx === 0 ? 'M' : 'L'} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(' ');

  return (
    <View style={styles.trendWrap}>
      <Svg width="100%" height={height} viewBox={`0 0 ${width} ${height}`}>
        {[0, 0.5, 1].map((frac) => {
          const y = padTop + chartH * (1 - frac);
          const val = maxVal * frac;
          return (
            <G key={frac}>
              <Line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke={colors.border}
                strokeWidth={1}
              />
              <SvgText
                x={padLeft - 6}
                y={y + 4}
                textAnchor="end"
                fontSize={10}
                fill={colors.textMuted}
              >
                {val >= 10 ? val.toFixed(0) : val.toFixed(1)}
              </SvgText>
            </G>
          );
        })}

        {coords.map((c) => {
          const barW = Math.min(26, Math.max(12, chartW / Math.max(visible.length * 2, 4)));
          const barH = Math.max(2, padTop + chartH - c.y);
          return (
            <Rect
              key={`bar-${c.period}`}
              x={c.x - barW / 2}
              y={c.y}
              width={barW}
              height={barH}
              rx={4}
              fill={colors.mint}
              stroke={colors.sage}
            />
          );
        })}

        {coords.length > 1 ? (
          <Path d={linePath} stroke={colors.fresh} strokeWidth={2.5} fill="none" />
        ) : null}

        {coords.map((c, idx) => {
          const showLabel =
            visible.length <= 5 || idx === 0 || idx === visible.length - 1 || idx % 2 === 0;
          return (
            <G key={c.period}>
              <Circle
                cx={c.x}
                cy={c.y}
                r={4.2}
                fill={colors.forest}
                stroke={colors.white}
                strokeWidth={1.5}
              />
              {showLabel ? (
                <SvgText
                  x={c.x}
                  y={height - 10}
                  textAnchor="middle"
                  fontSize={9.5}
                  fill={colors.textMuted}
                >
                  {c.period.length > 7 ? c.period.slice(5) : c.period}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>

      <View style={styles.trendSummaryRow}>
        {visible.slice(-3).map((pt) => (
          <View key={pt.period} style={styles.trendChip}>
            <Text style={styles.trendChipPeriod}>{pt.period}</Text>
            <Text style={styles.trendChipVal}>{pt.co2e_kg.toFixed(2)} kg</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  donutContainer: {
    gap: 14,
  },
  donutSvgWrap: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  legendList: {
    gap: 8,
  },
  legendRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: colors.surfaceMuted,
    paddingHorizontal: 12,
    paddingVertical: 9,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  legendDot: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  legendLabel: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forest,
  },
  legendSub: {
    fontSize: 11.5,
    color: colors.textMuted,
  },
  legendVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: colors.forest,
  },
  trendWrap: {
    gap: 8,
  },
  trendSummaryRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  trendChip: {
    flexGrow: 1,
    minWidth: 92,
    backgroundColor: colors.surfaceMuted,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  trendChipPeriod: {
    fontSize: 11,
    color: colors.textMuted,
    fontWeight: '600',
  },
  trendChipVal: {
    fontSize: 13,
    color: colors.forest,
    fontWeight: '800',
  },
});
