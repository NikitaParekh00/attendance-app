"use client";

import { useMemo, useState } from "react";
import { StatusPill } from "@/components/AppShell";
import { useApp } from "@/lib/app-context";
import { DEVICE_LOCK_ENABLED, shortDeviceId } from "@/lib/device";
import {
  dateKey,
  datesInMonth,
  formatDateLabel,
  formatMinutes,
  formatTime,
  monthKey,
} from "@/lib/time";
import type { AttendanceDay, DailyLog, User } from "@/lib/types";

type ViewMode = "day" | "person";

export default function TeamPage() {
  const { currentUser, state, resetDevice } = useApp();
  const today = dateKey(new Date().toISOString(), state.settings.timezone);
  const [view, setView] = useState<ViewMode>("day");
  const [selectedDate, setSelectedDate] = useState(today);
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [month, setMonth] = useState(() => monthKey(today));
  const [showAllDays, setShowAllDays] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);
  const canReset = currentUser?.role === "admin" || currentUser?.role === "manager";

  const people = useMemo(
    () => state.users.filter((u) => u.role !== "admin"),
    [state.users],
  );
  const selectedUser = people.find((u) => u.id === selectedUserId) ?? people[0] ?? null;

  const dayRows = useMemo(() => {
    return people.map((user) => {
      const day = state.days.find((d) => d.userId === user.id && d.date === selectedDate);
      const log = state.logs.find((l) => l.userId === user.id && l.date === selectedDate);
      const device = state.deviceBindings.find((d) => d.userId === user.id);
      return { user, day, log, device };
    });
  }, [people, state.days, state.logs, state.deviceBindings, selectedDate]);

  const personDays = useMemo(() => {
    if (!selectedUser) return [];
    return datesInMonth(month, today)
      .slice()
      .reverse()
      .map((date) => {
        const day = state.days.find((d) => d.userId === selectedUser.id && d.date === date);
        const log = state.logs.find((l) => l.userId === selectedUser.id && l.date === date);
        const punches = state.clockEvents
          .filter(
            (e) =>
              e.userId === selectedUser.id &&
              dateKey(e.serverTime, state.settings.timezone) === date,
          )
          .sort((a, b) => a.serverTime.localeCompare(b.serverTime));
        return { date, day, log, punches };
      });
  }, [selectedUser, month, today, state.days, state.logs, state.clockEvents, state.settings.timezone]);

  const personSummary = useMemo(() => {
    const counts = { present: 0, late: 0, half_day: 0, absent: 0 };
    for (const row of personDays) {
      const status = row.day?.status ?? "absent";
      counts[status] += 1;
    }
    return counts;
  }, [personDays]);

  const visiblePersonDays = useMemo(() => {
    if (showAllDays) return personDays;
    return personDays.filter(
      (row) => row.day || row.log || row.punches.length > 0 || row.date === today,
    );
  }, [personDays, showAllDays, today]);

  function openPerson(user: User) {
    setSelectedUserId(user.id);
    setMonth(monthKey(selectedDate));
    setView("person");
  }

  if (currentUser?.role === "employee") {
    return <p className="text-sm text-slate-500">Team view is for managers and admin.</p>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Team attendance</h1>
          <p className="text-sm text-slate-500">
            {view === "day" ? formatDateLabel(selectedDate, state.settings.timezone) : selectedUser?.name}
          </p>
        </div>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setView("day")}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              view === "day" ? "bg-teal-700 text-white" : "text-slate-600"
            }`}
          >
            Day wise
          </button>
          <button
            type="button"
            onClick={() => {
              if (!selectedUserId && people[0]) setSelectedUserId(people[0].id);
              setView("person");
            }}
            className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
              view === "person" ? "bg-teal-700 text-white" : "text-slate-600"
            }`}
          >
            People wise
          </button>
        </div>
      </div>

      {view === "day" ? (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              value={selectedDate}
              max={today}
              onChange={(e) => setSelectedDate(e.target.value || today)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            />
            <button
              type="button"
              onClick={() => setSelectedDate(today)}
              className="rounded-xl bg-slate-900 px-3 py-2 text-sm font-medium text-white"
            >
              Today
            </button>
            <p className="text-sm text-slate-500">{dayRows.length} people</p>
          </div>

          <section className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-800">Attendance</h2>
            {resetError && <p className="text-sm text-rose-600">{resetError}</p>}
            <DayTable
              rows={dayRows}
              timezone={state.settings.timezone}
              canReset={canReset}
              onReset={async (userId) => {
                setResetError(null);
                try {
                  await resetDevice(userId);
                } catch (err) {
                  setResetError(err instanceof Error ? err.message : "Could not reset device");
                }
              }}
              onOpenPerson={openPerson}
            />
          </section>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={selectedUser?.id ?? ""}
              onChange={(e) => setSelectedUserId(e.target.value)}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            >
              {people.map((user) => (
                <option key={user.id} value={user.id}>
                  {user.name}
                </option>
              ))}
            </select>
            <input
              type="month"
              value={month}
              max={monthKey(today)}
              onChange={(e) => setMonth(e.target.value || monthKey(today))}
              className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
            />
            <label className="flex items-center gap-2 text-sm text-slate-600">
              <input
                type="checkbox"
                checked={showAllDays}
                onChange={(e) => setShowAllDays(e.target.checked)}
              />
              Show every day in the month
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <SummaryCard label="Present" value={personSummary.present} />
            <SummaryCard label="Late" value={personSummary.late} />
            <SummaryCard label="Half day" value={personSummary.half_day} />
            <SummaryCard label="Absent" value={personSummary.absent} />
          </div>

          <PersonHistory
            rows={visiblePersonDays}
            timezone={state.settings.timezone}
            onOpenDay={(date) => {
              setSelectedDate(date);
              setView("day");
            }}
          />
        </>
      )}
    </div>
  );
}

function SummaryCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold text-slate-900">{value}</p>
    </div>
  );
}

function DayTable({
  rows,
  timezone,
  canReset,
  onReset,
  onOpenPerson,
}: {
  rows: {
    user: User;
    day?: AttendanceDay;
    log?: DailyLog;
    device?: { deviceId: string };
  }[];
  timezone: string;
  canReset: boolean;
  onReset: (userId: string) => Promise<void>;
  onOpenPerson: (user: User) => void;
}) {
  return (
    <>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">In</th>
              <th className="px-4 py-3 font-medium">Out</th>
              <th className="px-4 py-3 font-medium">Hours</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Activity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ user, day, log, device }) => (
              <tr key={user.id} className="border-t border-slate-100 align-top">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpenPerson(user)}
                    className="text-left font-medium text-teal-800 hover:underline"
                  >
                    {user.name}
                  </button>
                  <p className="text-xs capitalize text-slate-500">{user.role}</p>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.firstIn ? formatTime(day.firstIn, timezone) : "—"}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.lastOut ? formatTime(day.lastOut, timezone) : "—"}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.minutesWorked ? formatMinutes(day.minutesWorked) : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={day?.status ?? "absent"} />
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {log ? log.pointers.join(" · ") : "Not submitted"}
                  {DEVICE_LOCK_ENABLED && (
                    <p className="mt-1 text-xs text-slate-400">
                      Device {device ? shortDeviceId(device.deviceId) : "not locked yet"}
                    </p>
                  )}
                  {DEVICE_LOCK_ENABLED && canReset && device && (
                    <button
                      type="button"
                      onClick={() => onReset(user.id)}
                      className="mt-1 text-xs text-teal-700"
                    >
                      Reset device lock
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map(({ user, day, log, device }) => (
          <article key={user.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between">
              <button type="button" onClick={() => onOpenPerson(user)} className="text-left">
                <p className="font-medium text-teal-800">{user.name}</p>
                <p className="text-xs capitalize text-slate-500">{user.role}</p>
              </button>
              <StatusPill status={day?.status ?? "absent"} />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              In {day?.firstIn ? formatTime(day.firstIn, timezone) : "—"} · Out{" "}
              {day?.lastOut ? formatTime(day.lastOut, timezone) : "—"}
              {day?.minutesWorked ? ` · ${formatMinutes(day.minutesWorked)}` : ""}
            </p>
            {DEVICE_LOCK_ENABLED && (
              <p className="mt-1 text-xs text-slate-400">
                Device {device ? shortDeviceId(device.deviceId) : "not locked yet"}
              </p>
            )}
            {log ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {log.pointers.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">Activity sheet not submitted</p>
            )}
          </article>
        ))}
      </div>
    </>
  );
}

function PersonHistory({
  rows,
  timezone,
  onOpenDay,
}: {
  rows: {
    date: string;
    day?: AttendanceDay;
    log?: DailyLog;
    punches: { id: string; kind: string; serverTime: string; locationName: string }[];
  }[];
  timezone: string;
  onOpenDay: (date: string) => void;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-semibold text-slate-800">Day by day</h2>
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Date</th>
              <th className="px-4 py-3 font-medium">In</th>
              <th className="px-4 py-3 font-medium">Out</th>
              <th className="px-4 py-3 font-medium">Hours</th>
              <th className="px-4 py-3 font-medium">Status</th>
              <th className="px-4 py-3 font-medium">Activity</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(({ date, day, log }) => (
              <tr key={date} className="border-t border-slate-100 align-top">
                <td className="px-4 py-3">
                  <button
                    type="button"
                    onClick={() => onOpenDay(date)}
                    className="font-medium text-teal-800 hover:underline"
                  >
                    {formatDateLabel(date, timezone)}
                  </button>
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.firstIn ? formatTime(day.firstIn, timezone) : "—"}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.lastOut ? formatTime(day.lastOut, timezone) : "—"}
                </td>
                <td className="px-4 py-3 text-slate-700">
                  {day?.minutesWorked ? formatMinutes(day.minutesWorked) : "—"}
                </td>
                <td className="px-4 py-3">
                  <StatusPill status={day?.status ?? "absent"} />
                </td>
                <td className="px-4 py-3 text-slate-600">
                  {log ? log.pointers.join(" · ") : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map(({ date, day, log, punches }) => (
          <article key={date} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <button
                type="button"
                onClick={() => onOpenDay(date)}
                className="text-left font-medium text-teal-800"
              >
                {formatDateLabel(date, timezone)}
              </button>
              <StatusPill status={day?.status ?? "absent"} />
            </div>
            <p className="mt-2 text-sm text-slate-600">
              In {day?.firstIn ? formatTime(day.firstIn, timezone) : "—"} · Out{" "}
              {day?.lastOut ? formatTime(day.lastOut, timezone) : "—"}
              {day?.minutesWorked ? ` · ${formatMinutes(day.minutesWorked)}` : ""}
            </p>
            {punches.length > 0 && (
              <p className="mt-1 text-xs text-slate-400">
                {punches
                  .map((p) => `${p.kind === "in" ? "In" : "Out"} ${formatTime(p.serverTime, timezone)}`)
                  .join(" · ")}
              </p>
            )}
            {log ? (
              <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-600">
                {log.pointers.map((p) => (
                  <li key={p}>{p}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 text-xs text-slate-400">Activity sheet not submitted</p>
            )}
          </article>
        ))}
      </div>
    </section>
  );
}
