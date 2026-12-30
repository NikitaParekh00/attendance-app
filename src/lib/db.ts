import { DEVICE_LOCK_ENABLED } from "./device";
import { getSupabase } from "./supabase";
import type {
  AppNotification,
  AppState,
  AttendanceDay,
  ClockEvent,
  CompanySettings,
  DailyLog,
  DeviceBinding,
  Expense,
  ExpenseStatus,
  Role,
  User,
} from "./types";

const SESSION_KEY = "attendance-current-user";

type ProfileRow = {
  id: string;
  full_name: string;
  email: string | null;
  role: Role;
  daily_rate: number | string;
};

type SettingsRow = {
  timezone: string;
  shift_start: string;
  grace_minutes: number;
  half_day_after: string;
  min_full_day_minutes: number;
  min_half_day_minutes: number;
  late_penalty: number | string;
};

type ClockRow = {
  id: string;
  user_id: string;
  kind: ClockEvent["kind"];
  server_time: string;
  lat: number | null;
  lng: number | null;
  location_name: string | null;
  device_id: string | null;
};

type DeviceRow = {
  user_id: string;
  device_id: string;
  user_agent: string | null;
  bound_at: string;
};

type DayRow = {
  user_id: string;
  work_date: string;
  first_in: string | null;
  last_out: string | null;
  status: AttendanceDay["status"];
  minutes_worked: number;
  late_minutes: number;
};

type LogRow = {
  id: string;
  user_id: string;
  work_date: string;
  pointers: string[];
  submitted_at: string;
};

type ExpenseRow = {
  id: string;
  user_id: string;
  amount: number | string;
  note: string;
  work_date: string;
  file_name: string | null;
  file_data: string | null;
  status: ExpenseStatus;
  created_at: string;
};

type NoteRow = {
  id: string;
  message: string;
  created_at: string;
  audience: Role[];
};

function mapUser(row: ProfileRow): User {
  return {
    id: row.id,
    name: row.full_name,
    email: row.email ?? "",
    role: row.role,
    dailyRate: Number(row.daily_rate),
  };
}

function mapSettings(row: SettingsRow): CompanySettings {
  return {
    timezone: row.timezone,
    shiftStart: row.shift_start.slice(0, 5),
    graceMinutes: row.grace_minutes,
    halfDayAfter: row.half_day_after.slice(0, 5),
    minFullDayMinutes: row.min_full_day_minutes,
    minHalfDayMinutes: row.min_half_day_minutes,
    latePenalty: Number(row.late_penalty),
  };
}

export function readSessionUserId() {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(SESSION_KEY);
}

export function writeSessionUserId(id: string | null) {
  if (id) localStorage.setItem(SESSION_KEY, id);
  else localStorage.removeItem(SESSION_KEY);
}

export async function loadAppState(): Promise<AppState> {
  const supabase = getSupabase();
  const [profiles, settings, clocks, days, logs, expenses, notes, devices] = await Promise.all([
    supabase.from("profiles").select("id, full_name, email, role, daily_rate").order("full_name"),
    supabase.from("company_settings").select("*").eq("id", 1).maybeSingle(),
    supabase.from("clock_events").select("*").order("server_time", { ascending: true }),
    supabase.from("attendance_days").select("*"),
    supabase.from("daily_logs").select("*"),
    supabase.from("expenses").select("*").order("created_at", { ascending: false }),
    supabase.from("notifications").select("*").order("created_at", { ascending: false }).limit(50),
    DEVICE_LOCK_ENABLED
      ? supabase.from("device_bindings").select("*")
      : Promise.resolve({ data: [], error: null }),
  ]);

  const firstError =
    profiles.error ||
    settings.error ||
    clocks.error ||
    days.error ||
    logs.error ||
    expenses.error ||
    notes.error;
  if (firstError) throw new Error(firstError.message);

  if (!settings.data) throw new Error("company_settings is empty. Run db/schema.sql in Supabase.");

  return {
    users: ((profiles.data ?? []) as ProfileRow[]).map(mapUser),
    settings: mapSettings(settings.data as SettingsRow),
    clockEvents: ((clocks.data ?? []) as ClockRow[]).map((row) => ({
      id: row.id,
      userId: row.user_id,
      kind: row.kind,
      serverTime: row.server_time,
      lat: row.lat,
      lng: row.lng,
      locationName: row.location_name ?? "",
      deviceId: row.device_id ?? null,
    })),
    days: ((days.data ?? []) as DayRow[]).map((row) => ({
      userId: row.user_id,
      date: row.work_date,
      firstIn: row.first_in,
      lastOut: row.last_out,
      status: row.status,
      minutesWorked: row.minutes_worked,
      lateMinutes: row.late_minutes,
    })),
    logs: ((logs.data ?? []) as LogRow[]).map((row) => ({
      id: row.id,
      userId: row.user_id,
      date: row.work_date,
      pointers: row.pointers ?? [],
      submittedAt: row.submitted_at,
    })),
    expenses: ((expenses.data ?? []) as ExpenseRow[]).map((row) => ({
      id: row.id,
      userId: row.user_id,
      amount: Number(row.amount),
      note: row.note,
      date: row.work_date,
      fileName: row.file_name,
      fileDataUrl: row.file_data,
      status: row.status,
      createdAt: row.created_at,
    })),
    notifications: ((notes.data ?? []) as NoteRow[]).map((row) => ({
      id: row.id,
      message: row.message,
      createdAt: row.created_at,
      audience: row.audience ?? ["manager", "admin"],
    })),
    deviceBindings: (((devices.error ? [] : devices.data) ?? []) as DeviceRow[]).map((row) => ({
      userId: row.user_id,
      deviceId: row.device_id,
      userAgent: row.user_agent,
      boundAt: row.bound_at,
    })),
    currentUserId: readSessionUserId(),
  };
}

export async function assertAndBindDevice(userId: string, deviceId: string): Promise<DeviceBinding> {
  const supabase = getSupabase();
  const { data, error } = await supabase.from("device_bindings").select("*");
  if (error) {
    throw new Error(
      error.message.includes("device_bindings")
        ? "Run db/device-lock.sql in Supabase, then refresh."
        : error.message,
    );
  }
  const rows = (data ?? []) as DeviceRow[];
  const userBind = rows.find((row) => row.user_id === userId);
  const deviceBind = rows.find((row) => row.device_id === deviceId);

  if (userBind && userBind.device_id !== deviceId) {
    throw new Error("This account is locked to another device. Ask admin to reset the device lock.");
  }
  if (deviceBind && deviceBind.user_id !== userId) {
    throw new Error("This device is already used for another person’s attendance.");
  }
  if (userBind) {
    return {
      userId: userBind.user_id,
      deviceId: userBind.device_id,
      userAgent: userBind.user_agent,
      boundAt: userBind.bound_at,
    };
  }

  const binding = {
    user_id: userId,
    device_id: deviceId,
    user_agent: typeof navigator === "undefined" ? null : navigator.userAgent,
    bound_at: new Date().toISOString(),
  };
  const inserted = await supabase.from("device_bindings").insert(binding).select("*").single();
  if (inserted.error) throw new Error(inserted.error.message);
  const row = inserted.data as DeviceRow;
  return {
    userId: row.user_id,
    deviceId: row.device_id,
    userAgent: row.user_agent,
    boundAt: row.bound_at,
  };
}

export async function resetDeviceBinding(userId: string) {
  const { error } = await getSupabase().from("device_bindings").delete().eq("user_id", userId);
  if (error) throw error;
}

export async function insertClockEvent(event: ClockEvent) {
  const { error } = await getSupabase().from("clock_events").insert({
    id: event.id,
    user_id: event.userId,
    kind: event.kind,
    server_time: event.serverTime,
    lat: event.lat,
    lng: event.lng,
    location_name: event.locationName,
    ...(DEVICE_LOCK_ENABLED ? { device_id: event.deviceId } : {}),
  });
  if (error) throw error;
}

export async function upsertAttendanceDay(day: AttendanceDay) {
  const { error } = await getSupabase().from("attendance_days").upsert({
    user_id: day.userId,
    work_date: day.date,
    first_in: day.firstIn,
    last_out: day.lastOut,
    status: day.status,
    minutes_worked: day.minutesWorked,
    late_minutes: day.lateMinutes,
  });
  if (error) throw error;
}

export async function insertNotification(note: AppNotification) {
  const { error } = await getSupabase().from("notifications").insert({
    id: note.id,
    message: note.message,
    created_at: note.createdAt,
    audience: note.audience,
  });
  if (error) throw error;
}

export async function upsertDailyLog(log: DailyLog) {
  const { error } = await getSupabase().from("daily_logs").upsert(
    {
      user_id: log.userId,
      work_date: log.date,
      pointers: log.pointers,
      submitted_at: log.submittedAt,
    },
    { onConflict: "user_id,work_date" },
  );
  if (error) throw error;
}

export async function insertExpense(expense: Expense) {
  const { error } = await getSupabase().from("expenses").insert({
    id: expense.id,
    user_id: expense.userId,
    amount: expense.amount,
    note: expense.note,
    work_date: expense.date,
    file_name: expense.fileName,
    file_data: expense.fileDataUrl,
    status: expense.status,
    created_at: expense.createdAt,
  });
  if (error) throw error;
}

export async function updateExpenseStatus(id: string, status: ExpenseStatus) {
  const { error } = await getSupabase().from("expenses").update({ status }).eq("id", id);
  if (error) throw error;
}
