import { deriveDay } from "./rules";
import { dateKey } from "./time";
import type { AppState, ClockEvent, User } from "./types";

export const STORAGE_KEY = "attendance-app-v2";

export const seedUsers: User[] = [
  { id: "emp-riya", name: "Riya Shah", email: "riya@company.test", role: "employee", dailyRate: 2000 },
  { id: "emp-arjun", name: "Arjun Mehta", email: "arjun@company.test", role: "employee", dailyRate: 1800 },
  { id: "mgr-meera", name: "Meera Iyer", email: "meera@company.test", role: "manager", dailyRate: 3200 },
  { id: "adm-nikki", name: "Nikki Admin", email: "admin@company.test", role: "admin", dailyRate: 0 },
];

export function emptyState(): AppState {
  return {
    users: seedUsers,
    settings: {
      timezone: "Asia/Kolkata",
      shiftStart: "10:00",
      graceMinutes: 15,
      halfDayAfter: "13:00",
      minFullDayMinutes: 480,
      minHalfDayMinutes: 240,
      latePenalty: 200,
    },
    clockEvents: [],
    days: [],
    logs: [],
    expenses: [],
    notifications: [],
    deviceBindings: [],
    currentUserId: null,
  };
}

export function demoState(): AppState {
  const state = emptyState();
  const today = dateKey(new Date().toISOString(), state.settings.timezone);
  const clockEvents: ClockEvent[] = [
    {
      id: "demo-riya-in",
      userId: "emp-riya",
      kind: "in",
      serverTime: `${today}T04:52:00.000Z`,
      lat: 19.076,
      lng: 72.8777,
      locationName: "Kurla West, Mumbai",
      deviceId: null,
    },
    {
      id: "demo-arjun-in",
      userId: "emp-arjun",
      kind: "in",
      serverTime: `${today}T05:40:00.000Z`,
      lat: 19.0596,
      lng: 72.8295,
      locationName: "Bandra West, Mumbai",
      deviceId: null,
    },
  ];
  return {
    ...state,
    clockEvents,
    days: [
      deriveDay("emp-riya", today, clockEvents, state.settings),
      deriveDay("emp-arjun", today, clockEvents, state.settings),
    ],
    logs: [
      {
        id: "demo-riya-log",
        userId: "emp-riya",
        date: today,
        pointers: ["Site visit at Kurla", "Updated weekly report"],
        submittedAt: `${today}T05:10:00.000Z`,
      },
    ],
    expenses: [
      {
        id: "demo-riya-exp",
        userId: "emp-riya",
        amount: 450,
        note: "Cab to client site",
        date: today,
        fileName: null,
        fileDataUrl: null,
        status: "pending",
        createdAt: `${today}T05:15:00.000Z`,
      },
    ],
    notifications: [
      {
        id: "demo-note-1",
        message: "Riya Shah logged in at Kurla West, Mumbai (10:22 am)",
        createdAt: `${today}T04:52:00.000Z`,
        audience: ["manager", "admin"],
      },
      {
        id: "demo-note-2",
        message: "Arjun Mehta logged in at Bandra West, Mumbai (11:10 am)",
        createdAt: `${today}T05:40:00.000Z`,
        audience: ["manager", "admin"],
      },
    ],
  };
}

export function loadState(): AppState {
  if (typeof window === "undefined") return emptyState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return demoState();
    const parsed = JSON.parse(raw) as AppState;
    return { ...emptyState(), ...parsed, users: seedUsers };
  } catch {
    return demoState();
  }
}

export function saveState(state: AppState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

export function uid() {
  return crypto.randomUUID();
}
