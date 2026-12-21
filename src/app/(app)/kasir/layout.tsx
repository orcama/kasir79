import Link from "next/link";
import { ROLE_LABELS } from "@/lib/labels";
import { signOut } from "@/server/auth/auth";
import { requireRole } from "@/server/auth/guard";
import { canViewSalesHistory } from "@/server/services/sale-queries";

export default async function KasirLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("OWNER", "KASIR");
  const showHistory = await canViewSalesHistory(user.id);

  return (
    <div className="min-h-screen bg-gray-50 text-gray-900">
      <header className="flex h-16 items-center justify-between border-b bg-white px-4 print:hidden">
        <nav className="flex items-center gap-2">
          <span className="mr-2 text-lg font-semibold">Kasir</span>
          {user.role === "OWNER" && (
            <Link href="/owner" className="rounded px-3 py-2 text-emerald-700 hover:bg-gray-100">
                &larr; Dashboard
            </Link>
          )}
          <Link href="/kasir" className="rounded px-3 py-2 hover:bg-gray-100">
            Penjualan
          </Link>
          {showHistory && (
            <Link href="/kasir/riwayat" className="rounded px-3 py-2 hover:bg-gray-100">
              Riwayat Transaksi
            </Link>
          )}
        </nav>
        <div className="flex items-center gap-4">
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
        </div>
      </header>
      {children}
    </div>
  );
}