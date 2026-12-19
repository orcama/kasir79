import { redirect } from "next/navigation";
import { ROLE_HOME } from "@/lib/labels";
import { auth } from "./auth";

type RoleName = "OWNER" | "ADMIN_GUDANG" | "KASIR";

export async function requireRole(...roles: RoleName[]) {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (!roles.includes(session.user.role)) redirect(ROLE_HOME[session.user.role]);
  return session.user;
}