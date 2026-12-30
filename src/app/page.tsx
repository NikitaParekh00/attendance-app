"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { homePath } from "@/components/AppShell";
import { useApp } from "@/lib/app-context";

export default function LoginPage() {
  const { ready, loadError, currentUser, login } = useApp();
  const router = useRouter();
  const [email, setEmail] = useState("admin@company.test");
  const [password, setPassword] = useState("attend123");
  const [error, setError] = useState<string | null>(null);

  const testAccounts = [
    { label: "Admin", email: "admin@company.test" },
    { label: "Manager", email: "meera@company.test" },
    { label: "Staff", email: "riya@company.test" },
  ];

  useEffect(() => {
    if (ready && currentUser) {
      router.replace(homePath(currentUser.role));
    }
  }, [ready, currentUser, router]);

  if (!ready) return null;
  if (currentUser) {
    return <p className="p-8 text-center text-sm text-slate-500">Opening…</p>;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const user = login(email, password);
    if (!user) {
      setError("Wrong email or password.");
      return;
    }
    window.location.assign(homePath(user.role));
  }

  const form = (
    <>
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-teal-700">Staff</p>
      <h1 className="mt-2 text-3xl font-semibold text-slate-900">Attendance</h1>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Sign in with your work email. Admin monitors the team. Managers and employees punch.
      </p>

      {loadError ? (
        <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-medium">Database is connected, but a table or column is missing.</p>
          <p className="mt-1">
            In Supabase SQL Editor run <code>db/schema.sql</code>, then refresh.
          </p>
          <p className="mt-2 text-xs">{loadError}</p>
        </div>
      ) : (
        <>
          <div className="mt-6 flex gap-2">
            {testAccounts.map((account) => (
              <button
                key={account.email}
                type="button"
                onClick={() => {
                  setEmail(account.email);
                  setPassword("attend123");
                  setError(null);
                }}
                className={`flex-1 rounded-full border px-3 py-1.5 text-xs font-medium ${
                  email === account.email
                    ? "border-teal-700 bg-teal-50 text-teal-800"
                    : "border-slate-200 text-slate-600"
                }`}
              >
                {account.label}
              </button>
            ))}
          </div>
          <form onSubmit={onSubmit} className="mt-4 space-y-3">
            <input
              type="email"
              autoComplete="username"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Work email"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-teal-600"
              required
            />
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full rounded-2xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-teal-600"
              required
            />
            {error && <p className="text-sm text-rose-600">{error}</p>}
            <button type="submit" className="w-full rounded-2xl bg-slate-900 py-3 font-medium text-white">
              Sign in
            </button>
          </form>
        </>
      )}

      <p className="mt-6 text-xs text-slate-400">
        Demo password for every account: attend123
        <br />
        Admin: admin@company.test · Manager: meera@company.test
        <br />
        Staff: riya@company.test or arjun@company.test
      </p>
    </>
  );

  return (
    <>
      <div className="flex min-h-dvh flex-col justify-center bg-white px-6 py-10 md:hidden">{form}</div>
      <div className="hidden min-h-dvh md:grid md:grid-cols-2">
        <div className="flex flex-col justify-between bg-teal-800 p-12 text-white">
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-100">Attendance</p>
          <div>
            <h2 className="max-w-md text-4xl font-semibold leading-tight">Punch, activity, expenses, and payroll in one place.</h2>
            <p className="mt-4 max-w-sm text-sm leading-6 text-teal-100">
              Staff punch from the phone. Managers review the team, late marks, and monthly pay on the web dashboard.
            </p>
          </div>
          <p className="text-xs text-teal-200">GPS · timestamps · daily sheets</p>
        </div>
        <div className="flex items-center justify-center bg-slate-50 p-12">
          <div className="w-full max-w-md rounded-3xl bg-white p-8 shadow-sm">{form}</div>
        </div>
      </div>
    </>
  );
}
