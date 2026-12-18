import React from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, radii, shadows, spacing } from '../theme/theme';

export function Card({
  children,
  style,
  accentLeft,
}: {
  children: React.ReactNode;
  style?: ViewStyle;
  accentLeft?: string;
}) {
  return (
    <View
      style={[
        styles.card,
        accentLeft ? { borderLeftWidth: 4, borderLeftColor: accentLeft } : null,
        style,
      ]}
    >
      {children}
    </View>
  );
}

export type BadgeTone = 'estimated' | 'verified' | 'pending' | 'rejected' | 'neutral' | 'points';

export function Badge({
  label,
  tone = 'neutral',
  icon,
}: {
  label: string;
  tone?: BadgeTone;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const palette: Record<BadgeTone, { bg: string; fg: string; border: string }> = {
    estimated: { bg: colors.infoBg, fg: colors.info, border: colors.infoBorder },
    verified: { bg: colors.mint, fg: colors.forest, border: colors.sage },
    pending: { bg: colors.amberBg, fg: colors.amberText, border: colors.amberBorder },
    points: { bg: colors.amberBg, fg: colors.amberText, border: colors.amberBorder },
    rejected: { bg: colors.dangerBg, fg: colors.danger, border: colors.dangerBorder },
    neutral: { bg: colors.surfaceMuted, fg: colors.textMuted, border: colors.border },
  };
  const p = palette[tone];
  return (
    <View style={[styles.badge, { backgroundColor: p.bg, borderColor: p.border }]}>
      {icon ? <Ionicons name={icon} size={13} color={p.fg} /> : null}
      <Text style={[styles.badgeText, { color: p.fg }]}>{label}</Text>
    </View>
  );
}

export function AlertBanner({
  tone = 'info',
  title,
  message,
  icon,
}: {
  tone?: 'info' | 'success' | 'warn' | 'error';
  title?: string;
  message: string;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const palette = {
    info: { bg: colors.infoBg, fg: '#1849A9', border: colors.infoBorder, iconName: 'information-circle' as const },
    success: { bg: colors.mint, fg: colors.forest, border: colors.sage, iconName: 'checkmark-circle' as const },
    warn: { bg: colors.amberBg, fg: colors.amberText, border: colors.amberBorder, iconName: 'warning' as const },
    error: { bg: colors.dangerBg, fg: colors.danger, border: colors.dangerBorder, iconName: 'alert-circle' as const },
  }[tone];

  return (
    <View style={[styles.alert, { backgroundColor: palette.bg, borderColor: palette.border }]}>
      <Ionicons name={icon || palette.iconName} size={18} color={palette.fg} style={{ marginTop: 1 }} />
      <View style={{ flex: 1 }}>
        {title ? <Text style={[styles.alertTitle, { color: palette.fg }]}>{title}</Text> : null}
        <Text style={[styles.alertMsg, { color: palette.fg }]}>{message}</Text>
      </View>
    </View>
  );
}

export function AppButton({
  title,
  onPress,
  variant = 'primary',
  disabled = false,
  loading = false,
  icon,
  compact = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  loading?: boolean;
  icon?: keyof typeof Ionicons.glyphMap;
  compact?: boolean;
  style?: ViewStyle;
}) {
  const bg =
    variant === 'primary'
      ? colors.fresh
      : variant === 'danger'
        ? colors.dangerBg
        : colors.surface;
  const border =
    variant === 'primary'
      ? colors.fresh
      : variant === 'danger'
        ? colors.dangerBorder
        : colors.border;
  const fg =
    variant === 'primary'
      ? colors.white
      : variant === 'danger'
        ? colors.danger
        : colors.forest;

  return (
    <TouchableOpacity
      activeOpacity={0.78}
      disabled={disabled || loading}
      onPress={onPress}
      style={[
        styles.button,
        compact ? styles.buttonCompact : null,
        { backgroundColor: bg, borderColor: border },
        disabled || loading ? styles.buttonDisabled : null,
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator size="small" color={fg} />
      ) : icon ? (
        <Ionicons name={icon} size={compact ? 15 : 17} color={fg} />
      ) : null}
      <Text style={[styles.buttonText, compact ? styles.buttonTextCompact : null, { color: fg }]}>
        {title}
      </Text>
    </TouchableOpacity>
  );
}

export function KpiTile({
  label,
  value,
  note,
  icon,
  badge,
  style,
}: {
  label: string;
  value: string;
  note?: string;
  icon?: keyof typeof Ionicons.glyphMap;
  badge?: { label: string; tone: BadgeTone };
  style?: ViewStyle;
}) {
  return (
    <View style={[styles.kpiTile, style]}>
      <View style={styles.kpiTop}>
        <Text style={styles.kpiLabel} numberOfLines={2}>
          {label}
        </Text>
        {icon ? (
          <View style={styles.kpiIconWrap}>
            <Ionicons name={icon} size={16} color={colors.fresh} />
          </View>
        ) : null}
      </View>
      <Text style={styles.kpiValue}>{value}</Text>
      {badge ? <Badge label={badge.label} tone={badge.tone} /> : null}
      {note ? <Text style={styles.kpiNote}>{note}</Text> : null}
    </View>
  );
}

export function EmptyStateBox({
  icon = 'leaf-outline',
  title,
  description,
  actionLabel,
  onAction,
}: {
  icon?: keyof typeof Ionicons.glyphMap;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyBox}>
      <View style={styles.emptyIconCircle}>
        <Ionicons name={icon} size={26} color={colors.fresh} />
      </View>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyDesc}>{description}</Text>
      {actionLabel && onAction ? (
        <AppButton title={actionLabel} onPress={onAction} compact style={{ marginTop: spacing.md }} />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.lg,
    padding: spacing.lg,
    marginBottom: spacing.md,
    ...shadows.card,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
  },
  badgeText: {
    fontSize: 11.5,
    fontWeight: '700',
  },
  alert: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    marginBottom: spacing.md,
  },
  alertTitle: {
    fontSize: 13.5,
    fontWeight: '700',
    marginBottom: 2,
  },
  alertMsg: {
    fontSize: 13,
    lineHeight: 18,
  },
  button: {
    minHeight: 44,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: radii.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  buttonCompact: {
    minHeight: 36,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '700',
  },
  buttonTextCompact: {
    fontSize: 13,
  },
  kpiTile: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.md,
    padding: 13,
    ...shadows.card,
  },
  kpiTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  kpiLabel: {
    fontSize: 11,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    color: colors.textMuted,
    flex: 1,
  },
  kpiIconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpiValue: {
    fontSize: 21,
    fontWeight: '800',
    color: colors.forest,
    marginTop: 6,
    marginBottom: 4,
  },
  kpiNote: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 2,
  },
  emptyBox: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 26,
    paddingHorizontal: 18,
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
  },
  emptyIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: colors.forest,
    textAlign: 'center',
    marginBottom: 4,
  },
  emptyDesc: {
    fontSize: 13,
    color: colors.textMuted,
    textAlign: 'center',
    lineHeight: 19,
  },
});
