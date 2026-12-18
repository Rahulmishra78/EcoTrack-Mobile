import React, { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { AlertBanner, AppButton, Badge, Card } from '../components/UIPrimitives';
import { useEcoTrack } from '../context/EcoTrackContext';
import { colors, radii, spacing } from '../theme/theme';

const DEMO_ACCOUNTS = [
  {
    key: 'citizen1',
    name: 'Demo Citizen 1 · Aarav Sharma',
    meta: 'citizen1@ecotrack.local · Indiranagar Green Block',
    email: 'citizen1@ecotrack.local',
    pass: 'CitizenPass123!',
    isAdmin: false,
  },
  {
    key: 'citizen2',
    name: 'Demo Citizen 2 · Meera Nair',
    meta: 'citizen2@ecotrack.local · Koramangala Eco Collective',
    email: 'citizen2@ecotrack.local',
    pass: 'CitizenPass123!',
    isAdmin: false,
  },
  {
    key: 'admin',
    name: 'Demo Admin Reviewer · Priya Menon',
    meta: 'admin@ecotrack.local · Evidence Review & Audit Panel',
    email: 'admin@ecotrack.local',
    pass: 'AdminPass123!',
    isAdmin: true,
  },
];

export function AuthScreen() {
  const { communities, signIn, signUp } = useEcoTrack();
  const [tab, setTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [communityId, setCommunityId] = useState<string>('');
  const [submitting, setSubmitting] = useState(false);
  const [demoLoadingKey, setDemoLoadingKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  async function handleLogin() {
    setErrorMsg(null);
    setInfoMsg(null);
    if (!email.trim() || !password) {
      setErrorMsg('Please enter both your email address and password.');
      return;
    }
    setSubmitting(true);
    try {
      await signIn(email, password);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Sign in failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegister() {
    setErrorMsg(null);
    setInfoMsg(null);
    if (displayName.trim().length < 2) {
      setErrorMsg('Please enter a display name (at least 2 characters).');
      return;
    }
    if (!email.trim().includes('@')) {
      setErrorMsg('Please enter a valid email address.');
      return;
    }
    if (password.length < 8) {
      setErrorMsg('Password must be at least 8 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await signUp({
        display_name: displayName,
        email,
        password,
        community_id: communityId || null,
      });
      if (res.needsEmailConfirmation) {
        setInfoMsg(
          'Account created! Check your inbox to confirm your email address before signing in.'
        );
        setTab('login');
      }
    } catch (err) {
      setErrorMsg((err as Error).message || 'Registration failed.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDemoLogin(acct: (typeof DEMO_ACCOUNTS)[number]) {
    setErrorMsg(null);
    setInfoMsg(null);
    setDemoLoadingKey(acct.key);
    try {
      await signIn(acct.email, acct.pass);
    } catch (err) {
      setErrorMsg((err as Error).message || 'Demo sign in failed.');
    } finally {
      setDemoLoadingKey(null);
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.brandBanner}>
            <View style={styles.brandTopRow}>
              <View style={styles.brandIconCircle}>
                <Ionicons name="leaf" size={24} color={colors.forest} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.brandTitle}>EcoTrack Mobile</Text>
                <Text style={styles.brandSub}>
                  Personal &amp; Community Carbon Footprint Platform
                </Text>
              </View>
            </View>
            <Text style={styles.brandDesc}>
              Track electricity &amp; commute CO₂e with documented emission factors, manage your
              daily carbon budget, and sync seamlessly with Supabase.
            </Text>
          </View>

          <Card>
            <View style={styles.tabRow}>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'login' ? styles.tabBtnActive : null]}
                onPress={() => {
                  setTab('login');
                  setErrorMsg(null);
                }}
              >
                <Ionicons
                  name="log-in-outline"
                  size={16}
                  color={tab === 'login' ? colors.white : colors.textMuted}
                />
                <Text style={[styles.tabTxt, tab === 'login' ? styles.tabTxtActive : null]}>
                  Sign In
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.tabBtn, tab === 'register' ? styles.tabBtnActive : null]}
                onPress={() => {
                  setTab('register');
                  setErrorMsg(null);
                }}
              >
                <Ionicons
                  name="person-add-outline"
                  size={16}
                  color={tab === 'register' ? colors.white : colors.textMuted}
                />
                <Text style={[styles.tabTxt, tab === 'register' ? styles.tabTxtActive : null]}>
                  Register Citizen
                </Text>
              </TouchableOpacity>
            </View>

            {infoMsg ? <AlertBanner tone="success" message={infoMsg} /> : null}
            {errorMsg ? <AlertBanner tone="error" message={errorMsg} /> : null}

            {tab === 'register' ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Full / Display Name</Text>
                <TextInput
                  style={styles.input}
                  value={displayName}
                  onChangeText={setDisplayName}
                  placeholder="e.g. Rohan Kulkarni"
                  placeholderTextColor={colors.textMuted}
                  autoCapitalize="words"
                />
              </View>
            ) : null}

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Email Address</Text>
              <TextInput
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
                placeholderTextColor={colors.textMuted}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
              />
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="Minimum 8 characters"
                placeholderTextColor={colors.textMuted}
                secureTextEntry
              />
              {tab === 'register' ? (
                <Text style={styles.hint}>
                  Self-registered accounts always start with the citizen role.
                </Text>
              ) : null}
            </View>

            {tab === 'register' && communities.length > 0 ? (
              <View style={styles.fieldGroup}>
                <Text style={styles.label}>Community Membership (Optional)</Text>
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
                      Decide later
                    </Text>
                  </TouchableOpacity>
                  {communities.map((c) => (
                    <TouchableOpacity
                      key={c.id}
                      style={[
                        styles.commChip,
                        communityId === c.id ? styles.commChipActive : null,
                      ]}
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
            ) : null}

            <AppButton
              title={
                tab === 'login'
                  ? submitting
                    ? 'Signing in...'
                    : 'Sign In'
                  : submitting
                    ? 'Creating Account...'
                    : 'Create Citizen Account'
              }
              icon={tab === 'login' ? 'log-in-outline' : 'person-add-outline'}
              loading={submitting}
              onPress={tab === 'login' ? handleLogin : handleRegister}
            />
          </Card>

          <Card>
            <View style={styles.demoHeader}>
              <Text style={styles.demoTitle}>Demo Accounts (Seeded for Testing)</Text>
              <Badge label="Demo Data" tone="pending" />
            </View>
            <Text style={styles.demoSub}>
              Switch between citizen and reviewer accounts to verify Supabase data isolation and
              saved footprints.
            </Text>
            <View style={{ gap: 10 }}>
              {DEMO_ACCOUNTS.map((acct) => (
                <View
                  key={acct.key}
                  style={[styles.demoCard, acct.isAdmin ? styles.demoCardAdmin : null]}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.demoName}>{acct.name}</Text>
                    <Text style={styles.demoMeta}>{acct.meta}</Text>
                  </View>
                  <AppButton
                    title="Sign In"
                    variant={acct.isAdmin ? 'primary' : 'secondary'}
                    compact
                    loading={demoLoadingKey === acct.key}
                    disabled={submitting || demoLoadingKey !== null}
                    onPress={() => handleDemoLogin(acct)}
                  />
                </View>
              ))}
            </View>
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
    paddingBottom: 40,
  },
  brandBanner: {
    backgroundColor: colors.forest,
    borderRadius: radii.lg,
    padding: spacing.xl,
    marginBottom: spacing.lg,
  },
  brandTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 10,
  },
  brandIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: '800',
    color: colors.white,
  },
  brandSub: {
    fontSize: 12.5,
    color: colors.mint,
    fontWeight: '600',
  },
  brandDesc: {
    fontSize: 13.5,
    color: 'rgba(255,255,255,0.9)',
    lineHeight: 19,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: colors.surfaceMuted,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 4,
    marginBottom: 16,
    gap: 4,
  },
  tabBtn: {
    flex: 1,
    minHeight: 40,
    borderRadius: radii.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  tabBtnActive: {
    backgroundColor: colors.forest,
  },
  tabTxt: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.textMuted,
  },
  tabTxtActive: {
    color: colors.white,
  },
  fieldGroup: {
    marginBottom: 14,
  },
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: colors.text,
    marginBottom: 6,
  },
  input: {
    minHeight: 44,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radii.sm,
    paddingHorizontal: 12,
    backgroundColor: colors.white,
    color: colors.text,
    fontSize: 14.5,
  },
  hint: {
    fontSize: 12,
    color: colors.textMuted,
    marginTop: 4,
  },
  chipWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  commChip: {
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: radii.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
  },
  commChipActive: {
    backgroundColor: colors.mint,
    borderColor: colors.fresh,
  },
  commChipTxt: {
    fontSize: 12.5,
    color: colors.textMuted,
    fontWeight: '600',
  },
  commChipTxtActive: {
    color: colors.forest,
    fontWeight: '700',
  },
  demoHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 6,
  },
  demoTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: colors.forest,
  },
  demoSub: {
    fontSize: 12.5,
    color: colors.textMuted,
    marginBottom: 12,
    lineHeight: 18,
  },
  demoCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 12,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  demoCardAdmin: {
    backgroundColor: colors.surfaceMuted,
  },
  demoName: {
    fontSize: 13.5,
    fontWeight: '700',
    color: colors.forest,
  },
  demoMeta: {
    fontSize: 11.5,
    color: colors.textMuted,
    marginTop: 2,
  },
});
