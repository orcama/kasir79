import Link from "next/link";
import { ROLE_LABELS } from "@/lib/labels";
import { signOut } from "@/server/auth/auth";
import { requireRole } from "@/server/auth/guard";
import { NavLink } from "@/components/layout/nav-link";

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole("OWNER");

  return (
    <div className="flex min-h-screen bg-gray-50 text-gray-900">
      <aside className="sticky top-0 h-screen w-56 shrink-0 overflow-y-auto border-r bg-white p-4">
        <p className="mb-6 text-lg font-semibold">Pemilik</p>
        <nav className="space-y-1">
          <NavLink href="/owner" exact>
            Dashboard
          </NavLink>
          <NavLink href="/owner/laporan">Laporan</NavLink>
          <NavLink href="/owner/biaya">Biaya</NavLink>
          <NavLink href="/owner/pengguna">Pengguna</NavLink>
          <NavLink href="/gudang">Area Gudang</NavLink>
          <NavLink href="/kasir">Area Kasir</NavLink>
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