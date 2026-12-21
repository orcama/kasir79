import { PosScreen } from "@/components/kasir/pos-screen";
import { requireRole } from "@/server/auth/guard";
import { listMenu } from "@/server/services/sale-queries";

export default async function KasirPage() {
  await requireRole("OWNER", "KASIR");
  const menu = await listMenu();
  return <PosScreen menu={menu} />;
}