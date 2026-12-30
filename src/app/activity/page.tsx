"use client";

import { useEffect, useState } from "react";
import { useApp } from "@/lib/app-context";
import { dateKey, formatDateLabel, formatInZone } from "@/lib/time";

export default function ActivityPage() {
  const { currentUser, state, submitActivity } = useApp();
  const today = dateKey(new Date().toISOString(), state.settings.timezone);
  const existing = state.logs.find((l) => l.userId === currentUser?.id && l.date === today);
  const [text, setText] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    setText(existing?.pointers.join("\n") ?? "");
  }, [existing?.id, existing?.submittedAt]);

  if (currentUser?.role === "admin") {
    return <p className="text-sm text-slate-500">Admin accounts monitor attendance and do not submit activity.</p>;
  }

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pointers = text
      .split("\n")
      .map((line) => line.replace(/^[-*]\s*/, "").trim())
      .filter(Boolean);
    if (pointers.length === 0) return;
    await submitActivity(pointers);
    setSaved(true);
  }

  const preview = text
    .split("\n")
    .map((line) => line.replace(/^[-*]\s*/, "").trim())
    .filter(Boolean);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Daily activity</h1>
        <p className="mt-1 text-sm text-slate-500">
          One pointer per line for {formatDateLabel(today, state.settings.timezone)}.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={onSubmit} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
          <textarea
            value={text}
            onChange={(e) => {
              setText(e.target.value);
              setSaved(false);
            }}
            rows={10}
            placeholder={"Client visit at Andheri\nSent weekly report\nFollowed up on invoices"}
            className="w-full rounded-2xl border border-slate-200 p-4 text-sm outline-none focus:border-teal-600"
          />
          <button type="submit" className="w-full rounded-2xl bg-teal-700 py-3 font-medium text-white md:w-auto md:px-6">
            {existing ? "Update today’s sheet" : "Submit today’s sheet"}
          </button>
          {saved && <p className="text-sm text-emerald-700">Saved.</p>}
          {existing && (
            <p className="text-xs text-slate-400">Last submitted {formatInZone(existing.submittedAt)}</p>
          )}
        </form>

        <section className="rounded-2xl border border-slate-200 bg-white p-4 md:p-5">
          <h2 className="text-sm font-semibold text-slate-800">Today’s sheet</h2>
          {preview.length === 0 ? (
            <p className="mt-3 text-sm text-slate-500">Add your work pointers to preview them here.</p>
          ) : (
            <ul className="mt-3 list-disc space-y-2 pl-5 text-sm text-slate-700">
              {preview.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
