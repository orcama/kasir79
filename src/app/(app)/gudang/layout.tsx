import Link from "next/link";
import { ROLE_LABELS } from "@/lib/labels";
import { signOut } from "@/server/auth/auth";
import { requireRole } from "@/server/auth/guard";

export default async function GudangLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      <aside className="w-56 shrink-0 border-r bg-white p-4">
        <p className="mb-6 text-lg font-semibold">Gudang</p>
        <nav className="space-y-1">
          {user.role === "OWNER" && (
          <Link href="/owner" className="block rounded px-3 py-3 font-medium text-emerald-700 hover:bg-gray-100">
            &larr; Dashboard Pemilik
          </Link>
          )}
          <Link href="/gudang/persediaan" className="block rounded px-3 py-3 hover:bg-gray-100">
            Persediaan
          </Link>
          <Link href="/gudang/pembelian" className="block rounded px-3 py-3 hover:bg-gray-100">
            Pembelian
          </Link>
          <Link href="/gudang/pengolahan" className="block rounded px-3 py-3 hover:bg-gray-100">
            Pengolahan
          </Link>
          <Link href="/gudang/resep" className="block rounded px-3 py-3 hover:bg-gray-100">
            Resep
          </Link>
          <Link href="/gudang/riwayat" className="block rounded px-3 py-3 hover:bg-gray-100">
            Riwayat Stok
          </Link>
          <Link href="/gudang/cek-stok" className="block rounded px-3 py-3 hover:bg-gray-100">
            Cek Stok
          </Link>
          <Link href="/gudang/terbuang" className="block rounded px-3 py-3 hover:bg-gray-100">
            Bahan Terbuang
          </Link>
          <Link href="/gudang/barang" className="block rounded px-3 py-3 hover:bg-gray-100">
            Barang
          </Link>
          <Link href="/gudang/pemasok" className="block rounded px-3 py-3 hover:bg-gray-100">
            Data Master
          </Link>
        </nav>
      </aside>
      <div className="flex-1">
        <header className="flex items-center justify-end gap-4 border-b bg-white px-6 py-3">
          <span className="text-sm">
            {user.name} ({ROLE_LABELS[user.role]})
          </span>
          <form
            action={async () => {
              "use server";
              await signOut({ redirectTo: "/login" });
            }}
          >
            <button className="h-10 rounded border px-4 text-sm">Keluar</button>
          </form>
        </header>
        <div className="p-6">{children}</div>
      </div>
    </div>
  );
}