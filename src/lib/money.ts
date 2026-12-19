/** Format bilangan bulat Rupiah, contoh: 12500 -> "Rp 12.500". */
export function formatRupiah(amount: number | bigint): string {
  const negative = amount < 0;
  const abs = negative ? -BigInt(amount) : BigInt(amount);
  const digits = abs.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${negative ? "-" : ""}Rp ${digits}`;
}

/** Ubah input pengguna ("12.500", "Rp 12.500") menjadi bilangan bulat; null jika tidak valid. */
export function parseRupiah(input: string): number | null {
  const cleaned = input.replace(/rp/i, "").replace(/[.\s]/g, "");
  if (!/^-?\d+$/.test(cleaned)) return null;
  const n = Number(cleaned);
  return Number.isSafeInteger(n) ? n : null;
}
