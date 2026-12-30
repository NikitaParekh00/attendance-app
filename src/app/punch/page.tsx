"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusPill } from "@/components/AppShell";
import { useApp } from "@/lib/app-context";
import { getGps, reverseGeocode, serverNow, shortLocation } from "@/lib/location";
import { dateKey, formatDateLabel, formatMinutes, formatTime } from "@/lib/time";

export default function PunchPage() {
  const { currentUser, state, punch } = useApp();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const today = dateKey(new Date().toISOString(), state.settings.timezone);
  const day = state.days.find((d) => d.userId === currentUser?.id && d.date === today);
  const events = useMemo(
    () =>
      state.clockEvents
        .filter((e) => e.userId === currentUser?.id && dateKey(e.serverTime, state.settings.timezone) === today)
        .sort((a, b) => b.serverTime.localeCompare(a.serverTime)),
    [state.clockEvents, currentUser?.id, state.settings.timezone, today],
  );

  const chronological = [...events].reverse();
  const last = chronological.at(-1);
  const nextKind = last?.kind === "in" ? "out" : "in";
  const punchedIn = last?.kind === "in";
  const outTime =
    day?.firstIn && day.lastOut && day.lastOut > day.firstIn ? day.lastOut : null;

  if (currentUser?.role === "admin") {
    return <p className="text-sm text-slate-500">Admin accounts monitor attendance and do not punch.</p>;
  }

  async function onPunch() {
    setBusy(true);
    setError(null);
    try {
      const serverTime = await serverNow();
      let lat: number | null = null;
      let lng: number | null = null;
      let locationName = "Location unavailable";
      try {
        const coords = await getGps();
        lat = coords.lat;
        lng = coords.lng;
        locationName = `${coords.lat.toFixed(5)}, ${coords.lng.toFixed(5)}`;
        try {
          locationName = await reverseGeocode(coords.lat, coords.lng);
        } catch {
          // Keep coordinates if reverse geocode is rate-limited.
        }
      } catch (gpsErr) {
        setError(gpsErr instanceof Error ? `${gpsErr.message}. Punched with time only.` : "GPS unavailable");
      }
      await punch({
        kind: nextKind,
        lat,
        lng,
        locationName,
        serverTime,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Punch failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Punch</h1>
          <p className="text-sm text-slate-500">{formatDateLabel(today, state.settings.timezone)}</p>
        </div>
        <Link href="/history" className="text-sm font-medium text-teal-800 hover:underline">
          My attendance history
        </Link>
      </div>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.1fr)_minmax(280px,0.9fr)]">
        <section className="space-y-4">
          <div className="rounded-2xl bg-teal-700 p-5 text-white md:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-teal-100">{punchedIn ? "Currently in" : "Currently out"}</p>
                <p className="mt-1 text-2xl font-semibold capitalize">
                  {day ? day.status.replace("_", " ") : "Not punched yet"}
                </p>
              </div>
              {day && <StatusPill status={day.status} />}
            </div>
            <p className="mt-3 text-sm text-teal-100">
              Shift {state.settings.shiftStart} · grace {state.settings.graceMinutes} min · half-day after{" "}
              {state.settings.halfDayAfter}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat label="In" value={day?.firstIn ? formatTime(day.firstIn, state.settings.timezone) : "—"} />
            <Stat label="Out" value={outTime ? formatTime(outTime, state.settings.timezone) : "—"} />
            <Stat
              label="Hours"
              value={day?.minutesWorked ? formatMinutes(day.minutesWorked) : "—"}
            />
            <Stat
              label="Late"
              value={day?.lateMinutes ? `${day.lateMinutes} min` : "—"}
            />
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={onPunch}
            className={`w-full rounded-2xl py-4 text-lg font-semibold text-white disabled:opacity-60 ${
              nextKind === "in" ? "bg-teal-700" : "bg-slate-900"
            }`}
          >
            {busy ? "Getting GPS…" : nextKind === "in" ? "Punch in" : "Punch out"}
          </button>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <p className="text-xs text-slate-500">
            Time comes from the server. Location is captured from GPS. Allow location access when asked.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-sm font-semibold text-slate-800">Today’s timeline</h2>
          <div className="rounded-2xl border border-slate-200 bg-white p-4">
            {events.length === 0 && <p className="text-sm text-slate-500">No punches yet.</p>}
            <ol className="space-y-4">
              {events.map((event, index) => (
                <li key={event.id} className="flex gap-3">
                  <div className="flex flex-col items-center">
                    <span
                      className={`mt-1 h-2.5 w-2.5 rounded-full ${
                        event.kind === "in" ? "bg-teal-600" : "bg-slate-400"
                      }`}
                    />
                    {index < events.length - 1 && <span className="mt-1 w-px flex-1 bg-slate-200" />}
                  </div>
                  <div className="min-w-0 flex-1 pb-1">
                    <div className="flex items-center justify-between gap-3">
                      <p className="font-medium text-slate-900">{event.kind === "in" ? "Login" : "Logout"}</p>
                      <p className="text-sm text-slate-500">
                        {formatTime(event.serverTime, state.settings.timezone)}
                      </p>
                    </div>
                    <p className="mt-1 break-words text-sm text-slate-600" title={event.locationName}>
                      {shortLocation(event.locationName)}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4">
      <p className="text-xs uppercase tracking-wide text-slate-500">{label}</p>
      <p className="mt-1 text-lg font-semibold text-slate-900">{value}</p>
    </div>
  );
}
