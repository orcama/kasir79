import Link from "next/link";
import { CreateExpenseForm, EditExpenseForm, VoidExpenseForm } from "@/components/owner/expense-forms";
import { EXPENSE_LABELS } from "@/lib/expenses";
import { formatRupiah } from "@/lib/money";
import { addDays, daysBetween, jakartaToday, parseRange } from "@/lib/report";
import { requireRole } from "@/server/auth/guard";
import { getExpenseTotals, listExpenses } from "@/server/services/expense-service";

const fmtDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("id-ID", { timeZone: "UTC", dateStyle: "medium" });

export default async function BiayaPage({
  searchParams,
}: {
  searchParams: Promise<{ from?: string; to?: string }>;
}) {
  await requireRole("OWNER");
  const sp = await searchParams;
  const { from, to, notice } = parseRange(sp);
  const today = jakartaToday();

  const [expenses, totals] = await Promise.all([listExpenses(from, to), getExpenseTotals(from, to)]);
  const key = crypto.randomUUID();

  const quick = [
    { label: "Hari ini", from: today, to: today },
    { label: "30 hari", from: addDays(today, -29), to: today },
    { label: "Bulan ini", from: `${today.slice(0, 8)}01`, to: today },
  ];

  return (
    <div className="space-y-6 text-gray-900">
      <div>
        <h1 className="text-2xl font-semibold">Biaya Operasional</h1>
        <p className="mt-1 text-sm text-gray-600">
          Periode {fmtDay(from)} sampai {fmtDay(to)} ({daysBetween(from, to)} hari)
        </p>
      </div>

      {notice && (
        <p role="alert" className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
          {notice}
        </p>
      )}

      <form action="/owner/biaya" className="flex flex-wrap items-end gap-3 rounded-xl bg-white p-4 shadow">
        <label className="text-sm font-medium">
          Dari
          <input type="date" name="from" defaultValue={from} className="mt-1 block h-11 rounded border border-gray-300 bg-white px-3" />
        </label>
        <label className="text-sm font-medium">
          Sampai
          <input type="date" name="to" defaultValue={to} className="mt-1 block h-11 rounded border border-gray-300 bg-white px-3" />
        </label>
        <button className="h-11 rounded bg-emerald-600 px-5 font-semibold text-white">Terapkan</button>
        <div className="flex flex-wrap gap-2">
          {quick.map((q) => (
            <Link
              key={q.label}
              href={`/owner/biaya?from=${q.from}&to=${q.to}`}
              className="flex h-11 items-center rounded border px-4 text-sm"
            >
              {q.label}
            </Link>
          ))}
        </div>
      </form>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-5 shadow">
          <p className="text-sm text-gray-600">Total biaya periode ini</p>
          <p className="mt-2 text-2xl font-bold">{formatRupiah(totals.total)}</p>
          <p className="mt-1 text-xs text-gray-500">{totals.count} catatan (yang dibatalkan tidak dihitung)</p>
        </div>
        <div className="rounded-xl bg-white p-5 shadow">
          <p className="mb-2 text-sm text-gray-600">Per jenis</p>
          {totals.byCategory.length === 0 ? (
            <p className="text-sm text-gray-500">Belum ada biaya.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {totals.byCategory.map((c) => (
                <li key={c.category} className="flex justify-between">
                  <span>{EXPENSE_LABELS[c.category]}</span>
                  <span className="font-medium">{formatRupiah(c.total)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <details className="rounded-xl bg-white p-5 shadow">
        <summary className="cursor-pointer text-lg font-semibold">Catat biaya baru</summary>
        <div className="mt-4">
          <CreateExpenseForm today={today} idempotencyKey={key} />
        </div>
      </details>

      {expenses.length === 0 ? (
        <p className="rounded-xl bg-white p-8 text-center text-gray-500 shadow">
          Belum ada biaya pada periode ini.
        </p>
      ) : (
        <div className="space-y-3">
          {expenses.map((e) =>
            e.voided ? (
              <div key={e.id} className="rounded-xl bg-white p-5 text-gray-400 shadow">
                <p className="line-through">
                  {fmtDay(e.date)} · {EXPENSE_LABELS[e.category]} · {e.description} · {formatRupiah(e.amount)}
                </p>
                <p className="mt-1 text-sm">Dibatalkan: {e.voidReason}</p>
              </div>
            ) : (
              <details key={e.id} className="rounded-xl bg-white p-5 shadow">
                <summary className="cursor-pointer">
                  <span className="text-lg font-semibold">{e.description}</span>
                  <span className="ml-3 font-medium text-emerald-800">{formatRupiah(e.amount)}</span>
                  <span className="mt-1 block text-sm text-gray-600">
                    {fmtDay(e.date)} · {EXPENSE_LABELS[e.category]} · dicatat {e.createdByName}
                    {e.note ? ` · ${e.note}` : ""}
                  </span>
                </summary>
                <div className="mt-5 grid gap-8 border-t pt-5 lg:grid-cols-2">
                  <EditExpenseForm
                    expense={{
                      id: e.id,
                      date: e.date,
                      category: e.category,
                      description: e.description,
                      amount: e.amount,
                      note: e.note,
                    }}
                  />
                  <VoidExpenseForm id={e.id} description={e.description} />
                </div>
              </details>
            ),
          )}
        </div>
      )}
    </div>
  );
}