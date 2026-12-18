import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { localTodayIso } from '../domain/calculator';
import {
  createEmissionLog,
  deleteEmissionLog,
  fetchDashboardSummary,
  fetchProfileForUser,
  listActiveFactors,
  listCommunities,
  registerCitizen,
  signInWithEmail,
  signOutAccount,
  updateEmissionLog,
  updateProfileSettings,
  upsertDailyTarget,
} from '../services/ecotrackApi';
import { supabase } from '../services/supabase';
import {
  Community,
  DashboardSummary,
  EmissionFactor,
  EmissionLog,
  PeriodFilter,
  TrendGranularity,
  UserProfile,
} from '../types/ecotrack';

interface EcoTrackContextValue {
  booting: boolean;
  user: UserProfile | null;
  communities: Community[];
  factors: EmissionFactor[];
  activities: EmissionLog[];
  dashboard: DashboardSummary | null;
  period: PeriodFilter;
  granularity: TrendGranularity;
  customStart: string;
  customEnd: string;
  loadingData: boolean;
  dataError: string | null;
  setPeriodFilters: (next: {
    period?: PeriodFilter;
    granularity?: TrendGranularity;
    customStart?: string;
    customEnd?: string;
  }) => void;
  refreshAll: () => Promise<void>;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (params: {
    display_name: string;
    email: string;
    password: string;
    community_id?: string | null;
  }) => Promise<{ needsEmailConfirmation: boolean }>;
  signOut: () => Promise<void>;
  saveActivity: (params: {
    factor_id: string;
    unit: string;
    quantity: number | string;
    activity_date: string;
    notes?: string;
  }) => Promise<EmissionLog>;
  editActivity: (
    logId: string,
    params: { quantity: number | string; activity_date: string; notes?: string }
  ) => Promise<EmissionLog>;
  removeActivity: (logId: string) => Promise<void>;
  saveDailyTarget: (params: {
    daily_target_kg: number | string;
    warning_threshold_pct?: number | string;
  }) => Promise<void>;
  saveProfile: (params: {
    display_name: string;
    community_id: string | null;
  }) => Promise<void>;
}

const EcoTrackContext = createContext<EcoTrackContextValue | null>(null);

export function EcoTrackProvider({ children }: { children: React.ReactNode }) {
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [communities, setCommunities] = useState<Community[]>([]);
  const [factors, setFactors] = useState<EmissionFactor[]>([]);
  const [activities, setActivities] = useState<EmissionLog[]>([]);
  const [dashboard, setDashboard] = useState<DashboardSummary | null>(null);
  const [period, setPeriod] = useState<PeriodFilter>('30d');
  const [granularity, setGranularity] = useState<TrendGranularity>('monthly');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);

  const loadReferenceCatalogs = useCallback(async () => {
    const [comms, facs] = await Promise.all([listCommunities(), listActiveFactors()]);
    setCommunities(comms);
    setFactors(facs);
  }, []);

  const loadUserDashboard = useCallback(
    async (
      userId: string,
      p: PeriodFilter,
      g: TrendGranularity,
      cs: string,
      ce: string
    ) => {
      setLoadingData(true);
      setDataError(null);
      try {
        const res = await fetchDashboardSummary({
          userId,
          period: p,
          granularity: g,
          customStart: cs,
          customEnd: ce,
          localDate: localTodayIso(),
        });
        setActivities(res.allLogs);
        setDashboard(res.dashboard);
      } catch (err) {
        setDataError((err as Error).message || 'Failed to load emissions data.');
      } finally {
        setLoadingData(false);
      }
    },
    []
  );

  useEffect(() => {
    let active = true;

    async function init() {
      try {
        await loadReferenceCatalogs();
        const {
          data: { session },
        } = await supabase.auth.getSession();
        if (session?.user && active) {
          const prof = await fetchProfileForUser(session.user.id);
          if (active) setUser(prof);
        }
      } catch (err) {
        if (active) setDataError((err as Error).message);
      } finally {
        if (active) setBooting(false);
      }
    }

    init();

    const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setUser(null);
        setActivities([]);
        setDashboard(null);
        setDataError(null);
        return;
      }
      fetchProfileForUser(session.user.id)
        .then((prof) => {
          if (active) setUser(prof);
        })
        .catch(() => {});
    });

    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, [loadReferenceCatalogs]);

  useEffect(() => {
    if (user?.id) {
      loadUserDashboard(user.id, period, granularity, customStart, customEnd);
    }
  }, [user?.id, period, granularity, customStart, customEnd, loadUserDashboard]);

  const setPeriodFilters = useCallback(
    (next: {
      period?: PeriodFilter;
      granularity?: TrendGranularity;
      customStart?: string;
      customEnd?: string;
    }) => {
      if (next.period !== undefined) setPeriod(next.period);
      if (next.granularity !== undefined) setGranularity(next.granularity);
      if (next.customStart !== undefined) setCustomStart(next.customStart);
      if (next.customEnd !== undefined) setCustomEnd(next.customEnd);
    },
    []
  );

  const refreshAll = useCallback(async () => {
    await loadReferenceCatalogs();
    if (user?.id) {
      await loadUserDashboard(user.id, period, granularity, customStart, customEnd);
    }
  }, [user?.id, period, granularity, customStart, customEnd, loadReferenceCatalogs, loadUserDashboard]);

  const signIn = useCallback(async (email: string, password: string) => {
    const prof = await signInWithEmail(email, password);
    setUser(prof);
  }, []);

  const signUp = useCallback(
    async (params: {
      display_name: string;
      email: string;
      password: string;
      community_id?: string | null;
    }) => {
      const res = await registerCitizen(params);
      if (res.profile) setUser(res.profile);
      return { needsEmailConfirmation: res.needsEmailConfirmation };
    },
    []
  );

  const signOut = useCallback(async () => {
    await signOutAccount();
    setUser(null);
    setActivities([]);
    setDashboard(null);
  }, []);

  const saveActivity = useCallback(
    async (params: {
      factor_id: string;
      unit: string;
      quantity: number | string;
      activity_date: string;
      notes?: string;
    }) => {
      if (!user) throw new Error('Please sign in first.');
      const created = await createEmissionLog(user.id, params);
      await loadUserDashboard(user.id, period, granularity, customStart, customEnd);
      return created;
    },
    [user, period, granularity, customStart, customEnd, loadUserDashboard]
  );

  const editActivity = useCallback(
    async (
      logId: string,
      params: { quantity: number | string; activity_date: string; notes?: string }
    ) => {
      if (!user) throw new Error('Please sign in first.');
      const updated = await updateEmissionLog(user.id, logId, params);
      await loadUserDashboard(user.id, period, granularity, customStart, customEnd);
      return updated;
    },
    [user, period, granularity, customStart, customEnd, loadUserDashboard]
  );

  const removeActivity = useCallback(
    async (logId: string) => {
      if (!user) throw new Error('Please sign in first.');
      await deleteEmissionLog(user.id, logId);
      await loadUserDashboard(user.id, period, granularity, customStart, customEnd);
    },
    [user, period, granularity, customStart, customEnd, loadUserDashboard]
  );

  const saveDailyTarget = useCallback(
    async (params: {
      daily_target_kg: number | string;
      warning_threshold_pct?: number | string;
    }) => {
      if (!user) throw new Error('Please sign in first.');
      await upsertDailyTarget(user.id, params);
      await loadUserDashboard(user.id, period, granularity, customStart, customEnd);
    },
    [user, period, granularity, customStart, customEnd, loadUserDashboard]
  );

  const saveProfile = useCallback(
    async (params: { display_name: string; community_id: string | null }) => {
      if (!user) throw new Error('Please sign in first.');
      const updated = await updateProfileSettings(user.id, params);
      setUser(updated);
    },
    [user]
  );

  return (
    <EcoTrackContext.Provider
      value={{
        booting,
        user,
        communities,
        factors,
        activities,
        dashboard,
        period,
        granularity,
        customStart,
        customEnd,
        loadingData,
        dataError,
        setPeriodFilters,
        refreshAll,
        signIn,
        signUp,
        signOut,
        saveActivity,
        editActivity,
        removeActivity,
        saveDailyTarget,
        saveProfile,
      }}
    >
      {children}
    </EcoTrackContext.Provider>
  );
}

export function useEcoTrack() {
  const ctx = useContext(EcoTrackContext);
  if (!ctx) throw new Error('useEcoTrack must be used inside EcoTrackProvider');
  return ctx;
}
