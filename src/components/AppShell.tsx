"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect } from "react";
import { NotificationBell } from "@/components/NotificationBell";
import { useApp } from "@/lib/app-context";

export function homePath(role: string) {
  return role === "employee" ? "/punch" : "/team";
}

const employeeNav = [
  { href: "/punch", label: "Punch" },
  { href: "/history", label: "History" },
  { href: "/activity", label: "Today" },
  { href: "/expenses", label: "Expenses" },
];

const managerNav = [
  { href: "/team", label: "Team" },
  { href: "/punch", label: "Punch" },
  { href: "/activity", label: "Today" },
  { href: "/expenses", label: "Expenses" },
  { href: "/payroll", label: "Payroll" },
];

const adminNav = [
  { href: "/team", label: "Team" },
  { href: "/payroll", label: "Payroll" },
  { href: "/expenses", label: "Expenses" },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const { ready, currentUser, logout } = useApp();
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    if (!ready) return;
    if (!currentUser && pathname !== "/") {
      router.replace("/");
      return;
    }
    if (currentUser && pathname === "/") {
      router.replace(homePath(currentUser.role));
      return;
    }
    if (
      currentUser?.role === "admin" &&
      (pathname === "/punch" || pathname === "/activity" || pathname === "/history")
    ) {
      router.replace("/team");
    }
  }, [ready, currentUser, pathname, router]);

  if (!ready) {
    return (
      <div className="flex min-h-dvh items-center justify-center text-sm text-slate-500">
        Loading…
      </div>
    );
  }

  if (!currentUser) {
    if (pathname !== "/") return null;
    return <>{children}</>;
  }

  const nav =
    currentUser.role === "admin"
      ? adminNav
      : currentUser.role === "manager"
        ? managerNav
        : employeeNav;

  function signOut() {
    logout();
    router.replace("/");
  }

  return (
    <div className="flex min-h-dvh bg-slate-100">
      <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200 bg-white md:flex">
        <div className="border-b border-slate-100 px-5 py-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700">Attendance</p>
          <p className="mt-2 font-semibold text-slate-900">{currentUser.name}</p>
          <p className="text-xs capitalize text-slate-500">{currentUser.role}</p>
        </div>
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-xl px-3 py-2.5 text-sm font-medium ${
                  active ? "bg-teal-50 text-teal-800" : "text-slate-600 hover:bg-slate-50"
                }`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-slate-100 p-3">
          <button
            type="button"
            onClick={signOut}
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-h-dvh min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-white px-4 py-3 md:hidden">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-teal-700">Attendance</p>
            <p className="font-semibold text-slate-900">{currentUser.name}</p>
            <p className="text-xs capitalize text-slate-500">{currentUser.role}</p>
          </div>
          <div className="flex items-center gap-2">
            <NotificationBell />
            <button
              type="button"
              onClick={signOut}
              className="rounded-full border border-slate-200 px-3 py-1 text-xs text-slate-600"
            >
              Sign out
            </button>
          </div>
        </header>

        <div className="hidden items-center justify-end border-b border-slate-200 bg-white px-8 py-3 md:flex">
          <NotificationBell />
        </div>

        <main className="flex-1 overflow-y-auto bg-white px-4 py-4 pb-24 md:bg-transparent md:p-8 md:pb-8">
          <div className="mx-auto w-full max-w-6xl">{children}</div>
        </main>

        <nav
          className="fixed inset-x-0 bottom-0 z-10 grid border-t border-slate-200 bg-white md:hidden"
          style={{ gridTemplateColumns: `repeat(${nav.length}, 1fr)` }}
        >
          {nav.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`py-3 text-center text-xs font-medium ${active ? "text-teal-700" : "text-slate-500"}`}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>
      </div>
    </div>
  );
}

export function StatusPill({ status }: { status: string }) {
  const styles: Record<string, string> = {
    present: "bg-emerald-50 text-emerald-700",
    late: "bg-amber-50 text-amber-700",
    half_day: "bg-orange-50 text-orange-700",
    absent: "bg-slate-100 text-slate-600",
    pending: "bg-amber-50 text-amber-700",
    approved: "bg-emerald-50 text-emerald-700",
    rejected: "bg-rose-50 text-rose-700",
  };
  return (
    <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium capitalize ${styles[status] ?? "bg-slate-100"}`}>
      {status.replace("_", " ")}
    </span>
  );
}
