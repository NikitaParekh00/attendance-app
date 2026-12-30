"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useApp } from "@/lib/app-context";
import {
  currentPushPermission,
  enablePush,
  isIosSafari,
  isStandaloneApp,
  pushSupported,
  syncPushIfAllowed,
} from "@/lib/push";
import { formatInZone } from "@/lib/time";

function seenKey(userId: string) {
  return `attendance-notes-seen-${userId}`;
}

export function NotificationBell() {
  const { currentUser, visibleNotifications, state } = useApp();
  const [open, setOpen] = useState(false);
  const [seenAt, setSeenAt] = useState<string | null>(null);
  const [pushState, setPushState] = useState<"idle" | "on" | "off" | "busy">("idle");
  const [pushError, setPushError] = useState<string | null>(null);
  const [pushUi, setPushUi] = useState({ supported: false, ios: false, standalone: false });
  const rootRef = useRef<HTMLDivElement>(null);

  const canSee = currentUser?.role === "admin" || currentUser?.role === "manager";

  useEffect(() => {
    if (!currentUser) return;
    setSeenAt(localStorage.getItem(seenKey(currentUser.id)));
  }, [currentUser]);

  useEffect(() => {
    setPushUi({
      supported: pushSupported(),
      ios: isIosSafari(),
      standalone: isStandaloneApp(),
    });
  }, []);

  useEffect(() => {
    if (!canSee || !currentUser) return;
    void (async () => {
      const permission = await currentPushPermission();
      if (permission !== "granted") {
        setPushState("off");
        return;
      }
      try {
        const saved = await syncPushIfAllowed(currentUser.id);
        setPushState(saved ? "on" : "off");
      } catch (err) {
        setPushState("off");
        setPushError(err instanceof Error ? err.message : "Could not refresh phone alerts");
      }
    })();
  }, [canSee, currentUser]);

  useEffect(() => {
    if (!open) return;
    function onPointer(event: MouseEvent) {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const unread = useMemo(() => {
    if (!seenAt) return visibleNotifications.length;
    return visibleNotifications.filter((note) => note.createdAt > seenAt).length;
  }, [visibleNotifications, seenAt]);

  if (!canSee || !currentUser) return null;

  function toggle() {
    setOpen((prev) => {
      const next = !prev;
      if (next && currentUser) {
        const latest = visibleNotifications.reduce(
          (max, note) => (note.createdAt > max ? note.createdAt : max),
          new Date().toISOString(),
        );
        localStorage.setItem(seenKey(currentUser.id), latest);
        setSeenAt(latest);
      }
      return next;
    });
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-label="Login and logout notifications"
        aria-expanded={open}
        className="relative rounded-full border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50"
      >
        <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="1.8">
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M15 17h5l-1.4-1.4A2 2 0 0 1 18 14.2V11a6 6 0 1 0-12 0v3.2c0 .5-.2 1-.6 1.4L4 17h5m6 0a3 3 0 1 1-6 0m6 0H9"
          />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-rose-600 px-1.5 text-center text-[10px] font-semibold leading-5 text-white">
            {unread > 9 ? "9+" : unread}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 z-30 mt-2 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-lg">
          <div className="border-b border-slate-100 px-4 py-3">
            <p className="text-sm font-semibold text-slate-900">Login / logout</p>
            <p className="text-xs text-slate-500">Staff punch messages</p>
            {pushUi.supported && pushState !== "on" && (
              <button
                type="button"
                disabled={pushState === "busy"}
                onClick={async () => {
                  setPushError(null);
                  setPushState("busy");
                  try {
                    await enablePush(currentUser.id);
                    setPushState("on");
                  } catch (err) {
                    setPushState("off");
                    setPushError(err instanceof Error ? err.message : "Could not enable phone alerts");
                  }
                }}
                className="mt-3 w-full rounded-xl bg-teal-700 px-3 py-2 text-xs font-medium text-white hover:bg-teal-800 disabled:opacity-60"
              >
                {pushState === "busy" ? "Enabling…" : "Enable phone alerts"}
              </button>
            )}
            {pushState === "on" && (
              <p className="mt-2 text-xs text-teal-800">Phone alerts are on for this device.</p>
            )}
            {pushUi.ios && !pushUi.standalone && (
              <p className="mt-2 text-xs text-slate-500">
                On iPhone, tap Share → Add to Home Screen, open the app from there, then enable alerts.
              </p>
            )}
            {pushError && <p className="mt-2 text-xs text-rose-600">{pushError}</p>}
          </div>
          <div className="max-h-80 space-y-2 overflow-y-auto p-3">
            {visibleNotifications.length === 0 && (
              <p className="px-1 py-3 text-sm text-slate-500">No punches yet.</p>
            )}
            {visibleNotifications.map((note) => (
              <article key={note.id} className="rounded-xl bg-slate-50 px-3 py-2">
                <p className="break-words text-sm leading-5 text-slate-700">{note.message}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {formatInZone(note.createdAt, state.settings.timezone)}
                </p>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
