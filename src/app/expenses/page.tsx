"use client";

import { useState } from "react";
import { StatusPill } from "@/components/AppShell";
import { useApp } from "@/lib/app-context";
import { dateKey, rupees } from "@/lib/time";

function readFile(file: File) {
  return new Promise<{ name: string; dataUrl: string }>((resolve, reject) => {
    if (file.size > 1_500_000) {
      reject(new Error("File must be under 1.5 MB in demo mode"));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, dataUrl: String(reader.result) });
    reader.onerror = () => reject(new Error("Could not read file"));
    reader.readAsDataURL(file);
  });
}

export default function ExpensesPage() {
  const { currentUser, state, addExpense, setExpenseStatus } = useApp();
  const isReviewer = currentUser?.role === "manager" || currentUser?.role === "admin";
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);

  const mine = state.expenses.filter((e) => e.userId === currentUser?.id);
  const list = isReviewer ? state.expenses : mine;

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const value = Number(amount);
    if (!value || value <= 0) {
      setError("Enter a valid amount");
      return;
    }
    try {
      const uploaded = file ? await readFile(file) : null;
      await addExpense({
        amount: value,
        note,
        date: dateKey(new Date().toISOString(), state.settings.timezone),
        fileName: uploaded?.name ?? null,
        fileDataUrl: uploaded?.dataUrl ?? null,
      });
      setAmount("");
      setNote("");
      setFile(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save expense");
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">Expenses</h1>
        <p className="mt-1 text-sm text-slate-500">
          {isReviewer
            ? "Review team claims, or submit your own bill with a photo or PDF."
            : "Upload a bill photo or PDF with the claim."}
        </p>
      </div>

      <div
        className={`grid gap-6 ${
          currentUser?.role !== "admin" ? "lg:grid-cols-[minmax(280px,360px)_minmax(0,1fr)]" : ""
        }`}
      >
      {currentUser?.role !== "admin" && (
        <form onSubmit={onSubmit} className="h-fit space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <input
            type="number"
            min="1"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="Amount (₹)"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="What was this for?"
            className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
          />
          <input
            type="file"
            accept="image/*,.pdf"
            onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            className="w-full text-sm text-slate-600"
          />
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <button type="submit" className="w-full rounded-xl bg-slate-900 py-2.5 text-sm font-medium text-white">
            Submit claim
          </button>
        </form>
      )}

      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-slate-800">
          {isReviewer ? "All claims" : "My claims"}
        </h2>
        {list.length === 0 && <p className="text-sm text-slate-500">No expenses yet.</p>}

        {isReviewer && list.length > 0 && (
          <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white md:block">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <tr>
                  <th className="px-4 py-3 font-medium">Person</th>
                  <th className="px-4 py-3 font-medium">Amount</th>
                  <th className="px-4 py-3 font-medium">Note</th>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {list.map((expense) => {
                  const owner = state.users.find((u) => u.id === expense.userId);
                  return (
                    <tr key={expense.id} className="border-t border-slate-100 align-top">
                      <td className="px-4 py-3 font-medium text-slate-900">{owner?.name}</td>
                      <td className="px-4 py-3">{rupees(expense.amount)}</td>
                      <td className="px-4 py-3 text-slate-600">
                        {expense.note || "No note"}
                        {expense.fileDataUrl && (
                          <a
                            href={expense.fileDataUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 block text-xs text-teal-700"
                          >
                            {expense.fileName || "Open document"}
                          </a>
                        )}
                      </td>
                      <td className="px-4 py-3">{expense.date}</td>
                      <td className="px-4 py-3">
                        <StatusPill status={expense.status} />
                      </td>
                      <td className="px-4 py-3">
                        {expense.status === "pending" ? (
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => setExpenseStatus(expense.id, "approved")}
                              className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-medium text-white"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={() => setExpenseStatus(expense.id, "rejected")}
                              className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          "—"
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        <div className={isReviewer ? "space-y-3 md:hidden" : "space-y-3"}>
        {list.map((expense) => {
          const owner = state.users.find((u) => u.id === expense.userId);
          return (
            <article key={expense.id} className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="font-medium text-slate-900">{rupees(expense.amount)}</p>
                  <p className="text-sm text-slate-600">{expense.note || "No note"}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {owner?.name} · {expense.date}
                    {expense.fileName ? ` · ${expense.fileName}` : ""}
                  </p>
                </div>
                <StatusPill status={expense.status} />
              </div>
              {expense.fileDataUrl && (
                <a
                  href={expense.fileDataUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-block text-xs text-teal-700"
                >
                  Open document
                </a>
              )}
              {isReviewer && expense.status === "pending" && (
                <div className="mt-3 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setExpenseStatus(expense.id, "approved")}
                    className="flex-1 rounded-xl bg-emerald-600 py-2 text-xs font-medium text-white"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpenseStatus(expense.id, "rejected")}
                    className="flex-1 rounded-xl bg-rose-600 py-2 text-xs font-medium text-white"
                  >
                    Reject
                  </button>
                </div>
              )}
            </article>
          );
        })}
        </div>
      </section>
      </div>
    </div>
  );
}
