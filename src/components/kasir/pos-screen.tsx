"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createSaleAction } from "@/app/(app)/kasir/actions";
import { formatRupiah } from "@/lib/money";
import type { SaleResult } from "@/lib/sale-result";
import { formatItemName, TEMPERATURE_LABELS, TEMPERATURES, type TemperatureName } from "@/lib/temperature";

type MenuItem = {
  id: string;
  name: string;
  price: number;
  categoryName: string;
  maxServings: number;
  offersTemperature: boolean;
};
type CartLine = {
  productId: string;
  name: string;
  price: number;
  quantity: number;
  max: number;
  temperature: TemperatureName | null;
};
type Method = "CASH" | "TRANSFER" | "QRIS" | "OTHER";

const METHODS: Array<{ value: Method; label: string }> = [
  { value: "CASH", label: "Tunai" },
  { value: "TRANSFER", label: "Transfer bank" },
  { value: "QRIS", label: "QRIS" },
  { value: "OTHER", label: "Lainnya" },
];

const lineKey = (productId: string, temperature: TemperatureName | null) => `${productId}|${temperature ?? ""}`;

export function PosScreen({ menu }: { menu: MenuItem[] }) {
  const [category, setCategory] = useState("Semua");
  const [search, setSearch] = useState("");
  const [cart, setCart] = useState<CartLine[]>([]);
  const [notice, setNotice] = useState<string | null>(null);
  const [picking, setPicking] = useState<MenuItem | null>(null);
  const [payOpen, setPayOpen] = useState(false);
  const [method, setMethod] = useState<Method>("CASH");
  const [received, setReceived] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<Extract<SaleResult, { ok: true }> | null>(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const searchRef = useRef<HTMLInputElement>(null);

  const categories = useMemo(
    () => ["Semua", ...Array.from(new Set(menu.map((m) => m.categoryName))).sort()],
    [menu],
  );
  const visible = menu.filter(
    (m) =>
      (category === "Semua" || m.categoryName === category) &&
      m.name.toLowerCase().includes(search.trim().toLowerCase()),
  );

  const total = cart.reduce((sum, l) => sum + l.price * l.quantity, 0);
  const receivedNum = Number(received.replace(/\D/g, "")) || 0;
  const change = receivedNum - total;
  const canPay = !pending && cart.length > 0 && (method !== "CASH" || receivedNum >= total);

  const quickAmounts = Array.from(
    new Set(
      [total, Math.ceil(total / 10000) * 10000, Math.ceil(total / 50000) * 50000, Math.ceil(total / 100000) * 100000].filter(
        (n) => n >= total && n > 0,
      ),
    ),
  );

  // Stok dihitung per produk, jadi Hangat dan Dingin memakai stok yang sama.
  const qtyOfProduct = (productId: string) =>
    cart.filter((l) => l.productId === productId).reduce((sum, l) => sum + l.quantity, 0);

  function onMenuClick(item: MenuItem) {
    if (item.maxServings <= 0) return;
    if (item.offersTemperature) {
      setNotice(null);
      setPicking(item);
      return;
    }
    addItem(item, null);
  }

  function addItem(item: MenuItem, temperature: TemperatureName | null) {
    if (item.maxServings <= 0) return;
    setNotice(null);
    if (qtyOfProduct(item.id) >= item.maxServings) {
      setNotice(`Stok ${item.name} hanya cukup untuk ${item.maxServings} porsi.`);
      return;
    }
    const k = lineKey(item.id, temperature);
    const found = cart.find((l) => lineKey(l.productId, l.temperature) === k);
    setCart(
      found
        ? cart.map((l) => (lineKey(l.productId, l.temperature) === k ? { ...l, quantity: l.quantity + 1 } : l))
        : [
            ...cart,
            {
              productId: item.id,
              name: item.name,
              price: item.price,
              quantity: 1,
              max: item.maxServings,
              temperature,
            },
          ],
    );
  }

  function changeQty(k: string, delta: number) {
    const line = cart.find((l) => lineKey(l.productId, l.temperature) === k);
    if (!line) return;
    const next = line.quantity + delta;
    setNotice(null);
    if (next <= 0) {
      setCart(cart.filter((l) => lineKey(l.productId, l.temperature) !== k));
    } else if (delta > 0 && qtyOfProduct(line.productId) + delta > line.max) {
      setNotice(`Stok ${line.name} hanya cukup untuk ${line.max} porsi.`);
    } else {
      setCart(cart.map((l) => (lineKey(l.productId, l.temperature) === k ? { ...l, quantity: next } : l)));
    }
  }

  function openPay() {
    if (cart.length === 0) {
      setNotice("Keranjang masih kosong.");
      return;
    }
    setMethod("CASH");
    setReceived("");
    setError(null);
    setPayOpen(true);
  }

  async function submit() {
    if (!canPay) return;
    setPending(true);
    setError(null);
    try {
      const result = await createSaleAction({
        idempotencyKey: key,
        items: cart.map((l) => ({
          productId: l.productId,
          quantity: l.quantity,
          temperature: l.temperature ?? undefined,
        })),
        paymentMethod: method,
        amountReceived: method === "CASH" ? receivedNum : undefined,
      });
      if (result.ok) {
        setDone(result);
        setCart([]);
        setPayOpen(false);
        setReceived("");
        setKey(crypto.randomUUID());
      } else {
        setError(result.message);
      }
    } catch {
      setError("Terjadi gangguan. Coba lagi. Transaksi tidak akan tercatat dua kali.");
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement | null)?.tagName;
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
      if (e.key === "F9") {
        e.preventDefault();
        if (!done && !payOpen && !picking) openPay();
      }
      if (e.key === "Escape") {
        if (picking) setPicking(null);
        else if (payOpen && !pending) setPayOpen(false);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  return (
    <div className="flex h-[calc(100dvh-4rem)] text-gray-900">
      {/* Menu */}
      <section className="flex min-w-0 flex-1 flex-col gap-3 p-4">
        <input
          ref={searchRef}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Cari menu (tekan /)"
          aria-label="Cari menu"
          className="h-12 w-full rounded-lg border border-gray-300 bg-white px-4"
        />
        <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Kategori">
          {categories.map((c) => (
            <button
              key={c}
              role="tab"
              aria-selected={category === c}
              onClick={() => setCategory(c)}
              className={`h-11 shrink-0 rounded-full border px-5 text-sm font-medium ${
                category === c ? "border-emerald-600 bg-emerald-600 text-white" : "bg-white"
              }`}
            >
              {c}
            </button>
          ))}
        </div>

        <div className="grid flex-1 content-start gap-3 overflow-y-auto sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {menu.length === 0 ? (
            <p className="col-span-full rounded-xl bg-white p-8 text-center text-gray-500 shadow">
              Belum ada menu yang bisa dijual. Pastikan produk jadi sudah punya harga jual.
            </p>
          ) : visible.length === 0 ? (
            <p className="col-span-full rounded-xl bg-white p-8 text-center text-gray-500 shadow">
              Menu tidak ditemukan.
            </p>
          ) : (
            visible.map((item) => {
              const soldOut = item.maxServings <= 0;
              return (
                <button
                  key={item.id}
                  onClick={() => onMenuClick(item)}
                  disabled={soldOut}
                  className="flex min-h-28 flex-col justify-between rounded-xl border bg-white p-4 text-left shadow-sm transition active:scale-95 enabled:hover:border-emerald-500 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <span className="text-base font-semibold">
                    {item.name}
                    {item.offersTemperature && (
                      <span className="block text-xs font-normal text-gray-500">Hangat / Dingin</span>
                    )}
                  </span>
                  <span className="mt-2 flex items-center justify-between gap-2">
                    <span className="font-medium text-emerald-700">{formatRupiah(item.price)}</span>
                    {soldOut ? (
                      <span className="rounded bg-red-100 px-2 py-1 text-xs font-bold text-red-800">Habis</span>
                    ) : item.maxServings <= 5 ? (
                      <span className="rounded bg-yellow-100 px-2 py-1 text-xs font-bold text-yellow-800">
                        Sisa {item.maxServings}
                      </span>
                    ) : null}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Keranjang */}
      <aside className="flex w-96 shrink-0 flex-col border-l bg-white">
        <h2 className="border-b p-4 text-lg font-semibold">Pesanan</h2>

        <div className="flex-1 space-y-3 overflow-y-auto p-4">
          {cart.length === 0 ? (
            <p className="py-10 text-center text-gray-500">Keranjang kosong. Ketuk menu untuk menambahkan.</p>
          ) : (
            cart.map((l) => {
              const k = lineKey(l.productId, l.temperature);
              const fullName = formatItemName(l.name, l.temperature);
              return (
                <div key={k} className="rounded-lg border p-3">
                  <div className="flex justify-between gap-2">
                    <p className="font-medium">
                      {l.name}
                      {l.temperature && (
                        <span className="ml-2 rounded bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                          {TEMPERATURE_LABELS[l.temperature]}
                        </span>
                      )}
                    </p>
                    <p className="font-medium">{formatRupiah(l.price * l.quantity)}</p>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => changeQty(k, -1)}
                        aria-label={`Kurangi ${fullName}`}
                        className="h-11 w-11 rounded-lg border text-xl"
                      >
                        −
                      </button>
                      <span className="w-8 text-center font-semibold" aria-live="polite">
                        {l.quantity}
                      </span>
                      <button
                        onClick={() => changeQty(k, 1)}
                        aria-label={`Tambah ${fullName}`}
                        className="h-11 w-11 rounded-lg border text-xl"
                      >
                        +
                      </button>
                    </div>
                    <button
                      onClick={() => setCart(cart.filter((x) => lineKey(x.productId, x.temperature) !== k))}
                      className="h-11 rounded-lg px-3 text-sm text-red-700"
                    >
                      Hapus
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        <div className="space-y-3 border-t p-4">
          {notice && (
            <p role="alert" className="rounded bg-yellow-50 p-2 text-sm text-yellow-900">
              {notice}
            </p>
          )}
          <div className="flex items-center justify-between text-lg font-semibold">
            <span>Total</span>
            <span>{formatRupiah(total)}</span>
          </div>
          <button
            onClick={openPay}
            disabled={cart.length === 0}
            className="h-14 w-full rounded-lg bg-emerald-600 text-lg font-bold text-white disabled:opacity-50"
          >
            Bayar (F9)
          </button>
          {cart.length > 0 && (
            <button onClick={() => setCart([])} className="h-11 w-full rounded-lg border text-sm">
              Kosongkan pesanan
            </button>
          )}
        </div>
      </aside>

      {/* Pilih Hangat atau Dingin */}
      {picking && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Pilih Hangat atau Dingin"
        >
          <div className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-6">
            <div>
              <h2 className="text-xl font-semibold">{picking.name}</h2>
              <p className="text-sm text-gray-600">Pilih Hangat atau Dingin.</p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {TEMPERATURES.map((t) => (
                <button
                  key={t}
                  onClick={() => {
                    addItem(picking, t);
                    setPicking(null);
                  }}
                  className="h-20 rounded-xl border text-lg font-semibold"
                >
                  {TEMPERATURE_LABELS[t]}
                </button>
              ))}
            </div>
            <button onClick={() => setPicking(null)} className="h-12 w-full rounded-lg border">
              Batal
            </button>
          </div>
        </div>
      )}

      {/* Pembayaran */}
      {payOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Pembayaran">
          <div className="w-full max-w-lg space-y-4 rounded-2xl bg-white p-6">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold">Pembayaran</h2>
              <p className="text-xl font-bold">{formatRupiah(total)}</p>
            </div>

            {error && (
              <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
                {error}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2">
              {METHODS.map((m) => (
                <button
                  key={m.value}
                  onClick={() => setMethod(m.value)}
                  aria-pressed={method === m.value}
                  className={`h-14 rounded-lg border font-semibold ${
                    method === m.value ? "border-emerald-600 bg-emerald-50 text-emerald-800" : "bg-white"
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            {method === "CASH" ? (
              <div className="space-y-3">
                <label className="block text-sm font-medium">
                  Uang diterima (Rp)
                  <input
                    value={received}
                    onChange={(e) => setReceived(e.target.value)}
                    inputMode="numeric"
                    autoFocus
                    placeholder="Contoh: 50000"
                    className="mt-1 h-14 w-full rounded-lg border border-gray-300 px-4 text-xl"
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  {quickAmounts.map((n) => (
                    <button
                      key={n}
                      onClick={() => setReceived(String(n))}
                      className="h-11 rounded-lg border px-4 text-sm font-medium"
                    >
                      {n === total ? "Uang pas" : formatRupiah(n)}
                    </button>
                  ))}
                </div>
                <p
                  className={`rounded p-3 text-lg font-semibold ${
                    receivedNum === 0
                      ? "bg-gray-50 text-gray-500"
                      : change >= 0
                        ? "bg-emerald-50 text-emerald-800"
                        : "bg-red-50 text-red-700"
                  }`}
                >
                  {receivedNum === 0
                    ? "Isi uang yang diterima"
                    : change >= 0
                      ? `Kembalian: ${formatRupiah(change)}`
                      : `Uang kurang: ${formatRupiah(-change)}`}
                </p>
              </div>
            ) : (
              <p className="rounded bg-gray-50 p-3 text-sm text-gray-700">
                Pastikan pembayaran sebesar {formatRupiah(total)} sudah diterima, lalu tekan Selesai.
              </p>
            )}

            <div className="flex gap-2">
              <button
                onClick={() => setPayOpen(false)}
                disabled={pending}
                className="h-14 flex-1 rounded-lg border font-semibold disabled:opacity-50"
              >
                Kembali
              </button>
              <button
                onClick={submit}
                disabled={!canPay}
                className="h-14 flex-1 rounded-lg bg-emerald-600 font-bold text-white disabled:opacity-50"
              >
                {pending ? "Memproses..." : "Selesai"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Berhasil */}
      {done && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true" aria-label="Pembayaran berhasil">
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 text-center">
            <p className="text-2xl font-bold text-emerald-700">Pembayaran berhasil</p>
            <p className="text-sm text-gray-600">Nomor struk {done.receiptNo}</p>
            <p className="text-lg">Total {formatRupiah(done.total)}</p>
            {done.change > 0 && (
              <p className="rounded-lg bg-emerald-50 p-4 text-2xl font-bold text-emerald-800">
                Kembalian {formatRupiah(done.change)}
              </p>
            )}
            <div className="flex gap-2">
              <button
                onClick={() => window.open(`/kasir/struk/${done.saleId}?print=1`, "_blank")}
                className="h-14 flex-1 rounded-lg border font-semibold"
              >
                Cetak struk
              </button>
              <button
                onClick={() => setDone(null)}
                className="h-14 flex-1 rounded-lg bg-emerald-600 font-bold text-white"
              >
                Transaksi baru
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}