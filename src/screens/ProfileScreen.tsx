import React, { useState } from 'react';
import {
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
import { AlertBanner, AppButton, Badge, Card } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { colors, radii, spacing } from '../theme/theme';

export function ProfileScreen() {
  const navigation = useNavigation<any>();
  const { user, communities, dashboard, saveProfile, signOut } = useEcoTrack();

  const [displayName, setDisplayName] = useState(user?.display_name || '');
  const [communityId, setCommunityId] = useState<string>(user?.community_id || '');
  const [saving, setSaving] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [msg, setMsg] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  if (!user) return null;

  const activeCommunity = communities.find((c) => c.id === user.community_id);
  const budget = dashboard?.daily_budget;

  async function handleSaveProfile() {
    setMsg(null);
    setSaving(true);
    try {
      await saveProfile({
        display_name: displayName,
        community_id: communityId || null,
      });
      setMsg({ tone: 'success', text: 'Profile and community preference saved to Supabase.' });
    } catch (err) {
      setMsg({ tone: 'error', text: (err as Error).message || 'Could not update profile.' });
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOut();
    } finally {
      setSigningOut(false);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={false} onRefresh={() => {}} />}
      >
        <View style={styles.headerRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.title}>Profile &amp; Settings</Text>
            <Text style={styles.subtitle}>
              Manage account details, community preference, and review security boundaries.
            </Text>
          </View>
        </View>

        <Card>
          <View style={styles.cardHeader}>
            <Text style={styles.cardTitle}>Personal Profile</Text>
            <View style={{ flexDirection: 'row', gap: 6 }}>
              <Badge
                label={`Role: ${user.role.toUpperCase()}`}
                tone={user.role === 'admin' ? 'verified' : 'estimated'}
              />
              {user.is_demo ? <Badge label="Demo Account" tone="pending" /> : null}
            </View>
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Account Email</Text>
            <TextInput
              style={[styles.input, styles.inputDisabled]}
              value={user.email}
              editable={false}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Display Name</Text>
            <TextInput
              style={styles.input}
              value={displayName}
              onChangeText={setDisplayName}
              maxLength={80}
              placeholder="Your display name"
              placeholderTextColor={colors.textMuted}
            />
          </View>

          <View style={styles.fieldGroup}>
            <Text style={styles.label}>Community Membership</Text>
            <View style={styles.chipWrap}>
              <TouchableOpacity
                style={[styles.commChip, communityId === '' ? styles.commChipActive : null]}
                onPress={() => setCommunityId('')}
              >
                <Text
                  style={[
                    styles.commChipTxt,
                    communityId === '' ? styles.commChipTxtActive : null,
                  ]}
                >
                  No community
                </Text>
              </TouchableOpacity>
              {communities.map((c) => (
                <TouchableOpacity
                  key={c.id}
                  style={[styles.commChip, communityId === c.id ? styles.commChipActive : null]}
                  onPress={() => setCommunityId(c.id)}
                >
                  <Text
                    style={[
                      styles.commChipTxt,
                      communityId === c.id ? styles.commChipTxtActive : null,
                    ]}
                  >
                    {c.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {msg ? <AlertBanner tone={msg.tone} message={msg.text} /> : null}

          <AppButton
            title={saving ? 'Saving Changes...' : 'Save Changes'}
            icon="checkmark-circle-outline"
            loading={saving}
            onPress={handleSaveProfile}
          />
        </Card>

        <Card>
          <Text style={styles.cardTitle}>Daily Emission Budget &amp; Account Security</Text>

          <View style={styles.settingsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Personal Daily Carbon Target</Text>
              <Text style={styles.rowHint}>
                {budget?.target_configured && budget.daily_target_kg !== null
                  ? `${budget.daily_target_kg.toFixed(2)} kg CO₂e/day · Warn at ${budget.warning_threshold_pct.toFixed(0)}%`
                  : 'Not configured yet — set target on Dashboard'}
              </Text>
            </View>
            <AppButton
              title="Open"
              variant="secondary"
              compact
              onPress={() => navigation.navigate('Dashboard')}
            />
          </View>

          <View style={styles.settingsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Active Community</Text>
              <Text style={styles.rowHint}>
                {activeCommunity
                  ? `${activeCommunity.name} (${activeCommunity.locality})`
                  : 'Not joined to a community'}
              </Text>
            </View>
            <Ionicons name="people-outline" size={20} color={colors.fresh} />
          </View>

          <View style={styles.settingsRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Role Access Control</Text>
              <Text style={styles.rowHint}>
                Account roles are locked server-side and cannot be altered via mobile settings.
              </Text>
            </View>
            <Badge label="Protected" tone="neutral" icon="shield-outline" />
          </View>

          <View style={[styles.settingsRow, { borderBottomWidth: 0 }]}>
            <View style={{ flex: 1 }}>
              <Text style={styles.rowTitle}>Private Activity Isolation</Text>
              <Text style={styles.rowHint}>
                Supabase Row Level Security scopes all emission logs and targets strictly to your
                user ID.
              </Text>
            </View>
            <Badge label="Enforced" tone="verified" />
          </View>
        </Card>

        <AppButton
          title={signingOut ? 'Signing Out...' : 'Sign Out'}
          variant="danger"
          icon="log-out-outline"
          loading={signingOut}
          onPress={handleSignOut}
        />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.bg },
  scrollContent: { padding: spacing.lg, paddingBottom: 32 },
  headerRow: { marginBottom: 14 },
  title: { fontSize: 21, fontWeight: '800', color: colors.forest },
  subtitle: { fontSize: 12.5, color: colors.textMuted, marginTop: 2 },
  cardHeader: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  cardTitle: { fontSize: 16, fontWeight: '800', color: colors.forest, marginBottom: 6 },
  fieldGroup: { marginBottom: 12 },
  label: { fontSize: 12.5, fontWeight: '700', color: colors.text, marginBottom: 5 },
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
  inputDisabled: {
    backgroundColor: colors.surfaceMuted,
    color: colors.textMuted,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  commChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  commChipActive: { backgroundColor: colors.mint, borderColor: colors.fresh },
  commChipTxt: { fontSize: 12.5, color: colors.textMuted, fontWeight: '600' },
  commChipTxtActive: { color: colors.forest, fontWeight: '700' },
  settingsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  rowTitle: { fontSize: 13.5, fontWeight: '700', color: colors.forest },
  rowHint: { fontSize: 12, color: colors.textMuted, marginTop: 2, lineHeight: 17 },
});
