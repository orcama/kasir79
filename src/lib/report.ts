const MONTHS = ["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"];

export type SeriesRow = { key: string; total: number; count: number };
export type SeriesPoint = { key: string; label: string; total: number; count: number };

/** Tanggal hari ini menurut WIB, format "YYYY-MM-DD". */
export function jakartaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Jakarta" }).format(now);
}

/** Awal hari WIB sebagai waktu UTC. */
export function dayStart(day: string): Date {
  return new Date(`${day}T00:00:00+07:00`);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** Bulan dalam format "YYYY-MM". */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split("-").map(Number);
  const index = y * 12 + (m - 1) + n;
  return `${Math.floor(index / 12)}-${String((index % 12) + 1).padStart(2, "0")}`;
}

/** Deret harian berurutan; hari tanpa penjualan diisi 0. */
export function buildDailySeries(rows: SeriesRow[], endDay: string, days: number): SeriesPoint[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const points: SeriesPoint[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = addDays(endDay, -i);
    const row = byKey.get(key);
    const [, m, d] = key.split("-").map(Number);
    points.push({ key, label: `${d} ${MONTHS[m - 1]}`, total: row?.total ?? 0, count: row?.count ?? 0 });
  }
  return points;
}

/** Deret bulanan berurutan; bulan tanpa penjualan diisi 0. */
export function buildMonthlySeries(rows: SeriesRow[], endMonth: string, months: number): SeriesPoint[] {
  const byKey = new Map(rows.map((r) => [r.key, r]));
  const points: SeriesPoint[] = [];
  for (let i = months - 1; i >= 0; i--) {
    const key = addMonths(endMonth, -i);
    const row = byKey.get(key);
    const [y, m] = key.split("-").map(Number);
    points.push({ key, label: `${MONTHS[m - 1]} ${y}`, total: row?.total ?? 0, count: row?.count ?? 0 });
  }
  return points;
}


export type Period = "day" | "week" | "month";

export const MAX_RANGE_DAYS = 366;

/** Tanggal "YYYY-MM-DD" yang benar-benar ada di kalender. */
export function isValidDay(value: string | undefined): value is string {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const d = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === value;
}

/** Jumlah hari dari `from` sampai `to`, keduanya ikut dihitung. */
export function daysBetween(from: string, to: string): number {
  const ms = new Date(`${to}T00:00:00Z`).getTime() - new Date(`${from}T00:00:00Z`).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

/** Membaca filter laporan dari alamat halaman. Nilai tak valid diganti bawaan, bukan error. */
export function parseRange(
  input: { from?: string; to?: string; per?: string },
  today: string = jakartaToday(),
): { from: string; to: string; per: Period; notice: string | null } {
  let to = isValidDay(input.to) ? input.to : today;
  let from = isValidDay(input.from) ? input.from : addDays(to, -29);
  let notice: string | null = null;

  if (from > to) {
    [from, to] = [to, from];
    notice = "Tanggal awal lebih besar dari tanggal akhir, jadi keduanya ditukar.";
  }
  if (daysBetween(from, to) > MAX_RANGE_DAYS) {
    from = addDays(to, -(MAX_RANGE_DAYS - 1));
    notice = `Rentang dibatasi maksimal ${MAX_RANGE_DAYS} hari.`;
  }

  const per: Period = input.per === "week" || input.per === "month" ? input.per : "day";
  return { from, to, per, notice };
}

/** Hari Senin dari minggu yang memuat tanggal ini. */
export function weekStart(day: string): string {
  const dow = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7; // Senin = 0
  return addDays(day, -dow);
}

/** Gabungkan deret harian menjadi mingguan (Senin) atau bulanan. */
export function groupSeries(points: SeriesPoint[], per: Period): SeriesPoint[] {
  if (per === "day") return points;
  const groups = new Map<string, SeriesPoint>();
  for (const p of points) {
    const key = per === "week" ? weekStart(p.key) : p.key.slice(0, 7);
    const existing = groups.get(key);
    if (existing) {
      existing.total += p.total;
      existing.count += p.count;
      continue;
    }
    const [y, m, d] = key.split("-").map(Number);
    const label = per === "week" ? `Mgg ${d} ${MONTHS[m - 1]}` : `${MONTHS[m - 1]} ${y}`;
    groups.set(key, { key, label, total: p.total, count: p.count });
  }
  return [...groups.values()];
}