"use client";

import { useMemo, useState } from "react";
import { StatusPill } from "@/components/AppShell";
import { useApp } from "@/lib/app-context";
import { shortLocation } from "@/lib/location";
import {
  dateKey,
  datesInMonth,
  formatDateLabel,
  formatMinutes,
  formatTime,
  monthKey,
} from "@/lib/time";

export default function HistoryPage() {
  const { currentUser, state } = useApp();
  const today = dateKey(new Date().toISOString(), state.settings.timezone);
  const [month, setMonth] = useState(() => monthKey(today));
  const [showAllDays, setShowAllDays] = useState(false);

  const rows = useMemo(() => {
    if (!currentUser) return [];
    return datesInMonth(month, today)
      .slice()
      .reverse()
      .map((date) => {
        const day = state.days.find((d) => d.userId === currentUser.id && d.date === date);
        const log = state.logs.find((l) => l.userId === currentUser.id && l.date === date);
        const punches = state.clockEvents
          .filter(
            (e) =>
              e.userId === currentUser.id && dateKey(e.serverTime, state.settings.timezone) === date,
          )
          .sort((a, b) => a.serverTime.localeCompare(b.serverTime));
        return { date, day, log, punches };
      });
  }, [currentUser, month, today, state.days, state.logs, state.clockEvents, state.settings.timezone]);

  const summary = useMemo(() => {
    const counts = { present: 0, late: 0, half_day: 0, absent: 0 };
    for (const row of rows) counts[row.day?.status ?? "absent"] += 1;
    return counts;
  }, [rows]);

  const visible = showAllDays
    ? rows
    : rows.filter((row) => row.day || row.log || row.punches.length > 0 || row.date === today);

  if (currentUser?.role === "admin") {
    return <p className="text-sm text-slate-500">Admin accounts monitor the team from Team attendance.</p>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">My attendance</h1>
        <p className="text-sm text-slate-500">Your punches, hours, and activity for the month.</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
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
        <SummaryCard label="Present" value={summary.present} />
        <SummaryCard label="Late" value={summary.late} />
        <SummaryCard label="Half day" value={summary.half_day} />
        <SummaryCard label="Absent" value={summary.absent} />
      </div>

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
            {visible.map(({ date, day, log }) => {
              const outTime =
                day?.firstIn && day.lastOut && day.lastOut > day.firstIn ? day.lastOut : null;
              return (
                <tr key={date} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3 font-medium text-slate-900">
                    {formatDateLabel(date, state.settings.timezone)}
                  </td>
                  <td className="px-4 py-3">{day?.firstIn ? formatTime(day.firstIn, state.settings.timezone) : "—"}</td>
                  <td className="px-4 py-3">{outTime ? formatTime(outTime, state.settings.timezone) : "—"}</td>
                  <td className="px-4 py-3">{day?.minutesWorked ? formatMinutes(day.minutesWorked) : "—"}</td>
                  <td className="px-4 py-3">
                    <StatusPill status={day?.status ?? "absent"} />
                  </td>
                  <td className="px-4 py-3 text-slate-600">{log ? log.pointers.join(" · ") : "—"}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {visible.map(({ date, day, log, punches }) => {
          const outTime =
            day?.firstIn && day.lastOut && day.lastOut > day.firstIn ? day.lastOut : null;
          return (
            <article key={date} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <p className="font-medium text-slate-900">{formatDateLabel(date, state.settings.timezone)}</p>
                <StatusPill status={day?.status ?? "absent"} />
              </div>
              <p className="mt-2 text-sm text-slate-600">
                In {day?.firstIn ? formatTime(day.firstIn, state.settings.timezone) : "—"} · Out{" "}
                {outTime ? formatTime(outTime, state.settings.timezone) : "—"}
                {day?.minutesWorked ? ` · ${formatMinutes(day.minutesWorked)}` : ""}
              </p>
              {punches.length > 0 && (
                <p className="mt-1 text-xs text-slate-400">
                  {punches
                    .map(
                      (p) =>
                        `${p.kind === "in" ? "In" : "Out"} ${formatTime(p.serverTime, state.settings.timezone)} · ${shortLocation(p.locationName)}`,
                    )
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
          );
        })}
      </div>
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
