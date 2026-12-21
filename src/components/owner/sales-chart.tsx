"use client";

import { useState } from "react";
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatRupiah } from "@/lib/money";

type Point = { key: string; label: string; total: number; count: number };

function shortRupiah(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(".0", "")} jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} rb`;
  return String(value);
}

export function SalesChart({ daily, monthly }: { daily: Point[]; monthly: Point[] }) {
  const [mode, setMode] = useState<"daily" | "monthly">("daily");
  const data = mode === "daily" ? daily : monthly;
  const periodTotal = data.reduce((sum, p) => sum + p.total, 0);
  const periodCount = data.reduce((sum, p) => sum + p.count, 0);

  return (
    <section className="rounded-xl bg-white p-5 text-gray-900 shadow" aria-label="Grafik penjualan">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold">Penjualan</h2>
        <div className="flex gap-2" role="tablist" aria-label="Rentang grafik">
          {(
            [
              ["daily", "30 hari"],
              ["monthly", "12 bulan"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              role="tab"
              aria-selected={mode === value}
              onClick={() => setMode(value)}
              className={`h-10 rounded-full border px-4 text-sm font-medium ${
                mode === value ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <p className="mb-2 text-sm text-gray-600">
        Total periode ini: <strong>{formatRupiah(periodTotal)}</strong> dari {periodCount} transaksi
      </p>

      {periodTotal === 0 ? (
        <p className="py-16 text-center text-gray-500">Belum ada penjualan pada periode ini.</p>
      ) : (
        <div className="h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="label" interval="preserveStartEnd" tick={{ fontSize: 12 }} />
              <YAxis tickFormatter={(v: number) => shortRupiah(v)} width={56} tick={{ fontSize: 12 }} />
              <Tooltip formatter={(value) => formatRupiah(Number(value))} />
              <Bar dataKey="total" name="Pendapatan" fill="#059669" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}