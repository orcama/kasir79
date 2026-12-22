import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/lib/labels";
import { prisma } from "@/lib/prisma";
import { auth } from "./auth";

type RoleName = "OWNER" | "ADMIN_GUDANG" | "KASIR";

export async function requireRole(...roles: RoleName[]) {
  const session = await auth();
  if (!session?.user) redirect("/login");

  // Periksa database: akun yang dinonaktifkan atau diubah perannya langsung berlaku,
  // tidak menunggu token login habis.
  const current = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { name: true, role: true, isActive: true },
  });
  if (!current || !current.isActive) redirect("/login?berakhir=1");
  if (!roles.includes(current.role)) redirect(ROLE_HOME[current.role]);

  return { ...session.user, name: current.name, role: current.role };
}