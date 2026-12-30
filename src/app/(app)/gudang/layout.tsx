import Link from "next/link";
import { ROLE_LABELS } from "@/lib/labels";
import { signOut } from "@/server/auth/auth";
import { requireRole } from "@/server/auth/guard";
import { NavLink } from "@/components/layout/nav-link";

export default async function GudangLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("OWNER", "ADMIN_GUDANG");

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      <aside className="sticky top-0 h-screen w-56 shrink-0 overflow-y-auto border-r bg-white p-4">
        <p className="mb-6 text-lg font-semibold">Gudang</p>
        <nav className="space-y-1">
          {user.role === "OWNER" && (
            <Link href="/owner" className="block rounded px-3 py-3 font-medium text-emerald-700 hover:bg-gray-100">
              &larr; Dashboard Pemilik
            </Link>
          )}
          <NavLink href="/gudang/persediaan">Persediaan</NavLink>
          <NavLink href="/gudang/pembelian">Pembelian</NavLink>
          <NavLink href="/gudang/pengolahan">Pengolahan</NavLink>
          <NavLink href="/gudang/resep">Resep</NavLink>
          <NavLink href="/gudang/riwayat">Riwayat Stok</NavLink>
          <NavLink href="/gudang/cek-stok">Cek Stok</NavLink>
          <NavLink href="/gudang/terbuang">Bahan Terbuang</NavLink>
          <NavLink href="/gudang/barang">Barang</NavLink>
          <NavLink href="/gudang/pemasok" also={["/gudang/satuan", "/gudang/kategori"]}>
            Data Master
          </NavLink>
        </nav>
      </aside>
      <div className="min-w-0 flex-1">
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