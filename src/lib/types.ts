export type Role = "employee" | "manager" | "admin";
export type ClockKind = "in" | "out";
export type DayStatus = "present" | "late" | "half_day" | "absent";
export type ExpenseStatus = "pending" | "approved" | "rejected";

export type User = {
  id: string;
  name: string;
  email: string;
  role: Role;
  dailyRate: number;
};

export type CompanySettings = {
  timezone: string;
  shiftStart: string;
  graceMinutes: number;
  halfDayAfter: string;
  minFullDayMinutes: number;
  minHalfDayMinutes: number;
  latePenalty: number;
};

export type ClockEvent = {
  id: string;
  userId: string;
  kind: ClockKind;
  serverTime: string;
  lat: number | null;
  lng: number | null;
  locationName: string;
  deviceId: string | null;
};

export type DeviceBinding = {
  userId: string;
  deviceId: string;
  userAgent: string | null;
  boundAt: string;
};

export type AttendanceDay = {
  userId: string;
  date: string;
  firstIn: string | null;
  lastOut: string | null;
  status: DayStatus;
  minutesWorked: number;
  lateMinutes: number;
};

export type DailyLog = {
  id: string;
  userId: string;
  date: string;
  pointers: string[];
  submittedAt: string;
};

export type Expense = {
  id: string;
  userId: string;
  amount: number;
  note: string;
  date: string;
  fileName: string | null;
  fileDataUrl: string | null;
  status: ExpenseStatus;
  createdAt: string;
};

export type AppNotification = {
  id: string;
  message: string;
  createdAt: string;
  audience: Role[];
};

export type AppState = {
  users: User[];
  settings: CompanySettings;
  clockEvents: ClockEvent[];
  days: AttendanceDay[];
  logs: DailyLog[];
  expenses: Expense[];
  notifications: AppNotification[];
  deviceBindings: DeviceBinding[];
  currentUserId: string | null;
};
