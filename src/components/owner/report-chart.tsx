"use client";

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { formatRupiah } from "@/lib/money";

type Point = { key: string; label: string; total: number; count: number };

function shortRupiah(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1).replace(".0", "")} jt`;
  if (value >= 1_000) return `${Math.round(value / 1_000)} rb`;
  return String(value);
}

export function ReportChart({ data }: { data: Point[] }) {
  if (data.every((p) => p.total === 0)) {
    return <p className="py-16 text-center text-gray-500">Belum ada penjualan pada periode ini.</p>;
  }
  return (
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
  );
}