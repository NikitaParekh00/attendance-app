"use client";

import { useMemo, useState } from "react";
import { useApp } from "@/lib/app-context";
import { payableAmount } from "@/lib/rules";
import { dateKey, monthKey, rupees } from "@/lib/time";

export default function PayrollPage() {
  const { currentUser, state } = useApp();
  const [month, setMonth] = useState(() =>
    monthKey(dateKey(new Date().toISOString(), state.settings.timezone)),
  );

  const rows = useMemo(() => {
    return state.users
      .filter((u) => u.role !== "admin")
      .map((user) => {
        const days = state.days.filter((d) => d.userId === user.id && monthKey(d.date) === month);
        const present = days.filter((d) => d.status === "present").length;
        const late = days.filter((d) => d.status === "late").length;
        const half = days.filter((d) => d.status === "half_day").length;
        const wages = days.reduce(
          (sum, day) => sum + payableAmount(day, user.dailyRate, state.settings.latePenalty),
          0,
        );
        const expenses = state.expenses
          .filter((e) => e.userId === user.id && e.status === "approved" && e.date.startsWith(month))
          .reduce((sum, e) => sum + e.amount, 0);
        return { user, present, late, half, wages, expenses, total: wages + expenses };
      });
  }, [state.users, state.days, state.expenses, state.settings.latePenalty, month]);

  function exportCsv() {
    const header = ["Name", "Present", "Late", "Half day", "Wages", "Expenses", "Total"];
    const lines = [
      header.join(","),
      ...rows.map((r) =>
        [r.user.name, r.present, r.late, r.half, r.wages, r.expenses, r.total].join(","),
      ),
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `payroll-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  if (currentUser?.role !== "admin" && currentUser?.role !== "manager") {
    return <p className="text-sm text-slate-500">Payroll is for managers and admin.</p>;
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Payroll</h1>
        <p className="mt-1 text-sm text-slate-500">
          Full day = daily rate. Half day = 50%. Late = rate minus ₹{state.settings.latePenalty}.
          Approved expenses are added.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <input
          type="month"
          value={month}
          onChange={(e) => setMonth(e.target.value)}
          className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"
        />
        <button
          type="button"
          onClick={exportCsv}
          className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white"
        >
          Export CSV
        </button>
      </div>

      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
        <table className="w-full text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-4 py-3 font-medium">Name</th>
              <th className="px-4 py-3 font-medium">Present</th>
              <th className="px-4 py-3 font-medium">Late</th>
              <th className="px-4 py-3 font-medium">Half day</th>
              <th className="px-4 py-3 font-medium">Wages</th>
              <th className="px-4 py-3 font-medium">Expenses</th>
              <th className="px-4 py-3 font-medium">Total</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.user.id} className="border-t border-slate-100">
                <td className="px-4 py-3 font-medium text-slate-900">{row.user.name}</td>
                <td className="px-4 py-3">{row.present}</td>
                <td className="px-4 py-3">{row.late}</td>
                <td className="px-4 py-3">{row.half}</td>
                <td className="px-4 py-3">{rupees(row.wages)}</td>
                <td className="px-4 py-3">{rupees(row.expenses)}</td>
                <td className="px-4 py-3 font-semibold text-teal-800">{rupees(row.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="space-y-3 md:hidden">
        {rows.map((row) => (
          <article key={row.user.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between">
              <p className="font-medium text-slate-900">{row.user.name}</p>
              <p className="font-semibold text-teal-800">{rupees(row.total)}</p>
            </div>
            <p className="mt-1 text-sm text-slate-600">
              {row.present} present · {row.late} late · {row.half} half day
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Wages {rupees(row.wages)} · expenses {rupees(row.expenses)}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
