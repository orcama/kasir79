import { redirect } from "next/navigation";
import { requireRole } from "@/server/auth/guard";

const HOME = { OWNER: "/owner", ADMIN_GUDANG: "/gudang", KASIR: "/kasir" } as const;

// Pintu masuk: belum login → /login (diurus requireRole), sudah login → halaman sesuai peran.
export default async function Home() {
  const user = await requireRole("OWNER", "ADMIN_GUDANG", "KASIR");
  redirect(HOME[user.role]);
}