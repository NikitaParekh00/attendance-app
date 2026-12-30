"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  assertAndBindDevice,
  insertClockEvent,
  insertExpense,
  insertNotification,
  loadAppState,
  resetDeviceBinding,
  updateExpenseStatus,
  upsertAttendanceDay,
  upsertDailyLog,
  writeSessionUserId,
} from "./db";
import { DEVICE_LOCK_ENABLED, getDeviceId } from "./device";
import { sendPunchPush } from "./push";
import { deriveDay } from "./rules";
import { emptyState } from "./store";
import { dateKey } from "./time";
import type {
  AppNotification,
  AppState,
  ClockKind,
  DailyLog,
  Expense,
  ExpenseStatus,
  User,
} from "./types";

type PunchInput = {
  kind: ClockKind;
  lat: number | null;
  lng: number | null;
  locationName: string;
  serverTime: string;
};

type AppContextValue = {
  ready: boolean;
  loadError: string | null;
  state: AppState;
  currentUser: User | null;
  login: (email: string, password: string) => User | null;
  logout: () => void;
  punch: (input: PunchInput) => Promise<void>;
  submitActivity: (pointers: string[]) => Promise<void>;
  addExpense: (input: Omit<Expense, "id" | "userId" | "status" | "createdAt">) => Promise<void>;
  setExpenseStatus: (id: string, status: ExpenseStatus) => Promise<void>;
  resetDevice: (userId: string) => Promise<void>;
  visibleNotifications: AppNotification[];
};

const AppContext = createContext<AppContextValue | null>(null);

function newId() {
  return crypto.randomUUID();
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(emptyState);
  const [ready, setReady] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const next = await loadAppState();
        if (!cancelled) {
          setState(next);
          setLoadError(null);
        }
      } catch (err) {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : "Could not load database");
        }
      } finally {
        if (!cancelled) setReady(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.users, state.currentUserId],
  );

  const login = useCallback((email: string, password: string) => {
    if (password !== "attend123") return null;
    const user = state.users.find((u) => u.email.toLowerCase() === email.trim().toLowerCase());
    if (!user) return null;
    writeSessionUserId(user.id);
    setState((prev) => ({ ...prev, currentUserId: user.id }));
    return user;
  }, [state.users]);

  const logout = useCallback(() => {
    writeSessionUserId(null);
    setState((prev) => ({ ...prev, currentUserId: null }));
  }, []);

  const punch = useCallback(async (input: PunchInput) => {
    const user = state.users.find((u) => u.id === state.currentUserId);
    if (!user) return;
    if (user.role === "admin") {
      throw new Error("Admin accounts do not punch");
    }
    const deviceId = DEVICE_LOCK_ENABLED ? getDeviceId() : null;
    const binding = DEVICE_LOCK_ENABLED && deviceId ? await assertAndBindDevice(user.id, deviceId) : null;
    const event = {
      id: newId(),
      userId: user.id,
      kind: input.kind,
      serverTime: input.serverTime,
      lat: input.lat,
      lng: input.lng,
      locationName: input.locationName,
      deviceId,
    };
    const clockEvents = [...state.clockEvents, event];
    const date = dateKey(input.serverTime, state.settings.timezone);
    const day = deriveDay(user.id, date, clockEvents, state.settings);
    const action = input.kind === "in" ? "logged in" : "logged out";
    const notification: AppNotification = {
      id: newId(),
      message: `${user.name} ${action} at ${input.locationName} (${new Date(input.serverTime).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" })})`,
      createdAt: input.serverTime,
      audience: ["manager", "admin"],
    };
    await insertClockEvent(event);
    await upsertAttendanceDay(day);
    await insertNotification(notification);
    await sendPunchPush(notification.message, user.id);
    setState((prev) => ({
      ...prev,
      clockEvents: [...prev.clockEvents, event],
      days: [...prev.days.filter((d) => !(d.userId === user.id && d.date === date)), day],
      notifications: [notification, ...prev.notifications].slice(0, 50),
      deviceBindings: binding
        ? [...prev.deviceBindings.filter((d) => d.userId !== user.id), binding]
        : prev.deviceBindings,
    }));
  }, [state.users, state.currentUserId, state.clockEvents, state.settings]);

  const submitActivity = useCallback(
    async (pointers: string[]) => {
      if (!state.currentUserId) return;
      const user = state.users.find((u) => u.id === state.currentUserId);
      if (user?.role === "admin") return;
      const date = dateKey(new Date().toISOString(), state.settings.timezone);
      const log: DailyLog = {
        id: newId(),
        userId: state.currentUserId,
        date,
        pointers,
        submittedAt: new Date().toISOString(),
      };
      await upsertDailyLog(log);
      setState((prev) => ({
        ...prev,
        logs: [...prev.logs.filter((l) => !(l.userId === log.userId && l.date === date)), log],
      }));
    },
    [state.currentUserId, state.users, state.settings.timezone],
  );

  const addExpense = useCallback(
    async (input: Omit<Expense, "id" | "userId" | "status" | "createdAt">) => {
      if (!state.currentUserId) return;
      const expense: Expense = {
        ...input,
        id: newId(),
        userId: state.currentUserId,
        status: "pending",
        createdAt: new Date().toISOString(),
      };
      await insertExpense(expense);
      setState((prev) => ({ ...prev, expenses: [expense, ...prev.expenses] }));
    },
    [state.currentUserId],
  );

  const setExpenseStatus = useCallback(async (id: string, status: ExpenseStatus) => {
    await updateExpenseStatus(id, status);
    setState((prev) => ({
      ...prev,
      expenses: prev.expenses.map((e) => (e.id === id ? { ...e, status } : e)),
    }));
  }, []);

  const resetDevice = useCallback(async (userId: string) => {
    await resetDeviceBinding(userId);
    setState((prev) => ({
      ...prev,
      deviceBindings: prev.deviceBindings.filter((d) => d.userId !== userId),
    }));
  }, []);

  const visibleNotifications = useMemo(() => {
    if (!currentUser) return [];
    return state.notifications.filter((n) => n.audience.includes(currentUser.role));
  }, [currentUser, state.notifications]);

  const value = useMemo(
    () => ({
      ready,
      loadError,
      state,
      currentUser,
      login,
      logout,
      punch,
      submitActivity,
      addExpense,
      setExpenseStatus,
      resetDevice,
      visibleNotifications,
    }),
    [
      ready,
      loadError,
      state,
      currentUser,
      login,
      logout,
      punch,
      submitActivity,
      addExpense,
      setExpenseStatus,
      resetDevice,
      visibleNotifications,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used inside AppProvider");
  return ctx;
}
