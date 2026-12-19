import { signOut } from "@/server/auth/auth";
import { requireRole } from "@/server/auth/guard";

export default async function Page() {
  const user = await requireRole("OWNER", "KASIR");
  return (
    <main className="p-8 text-gray-900">
      <h1 className="text-2xl font-semibold">Area Kasir</h1>
      <p className="mt-2">Halo, {user.name}</p>
      <form
        action={async () => {
          "use server";
          await signOut({ redirectTo: "/login" });
        }}
      >
        <button className="mt-4 h-11 rounded border px-4">Keluar</button>
      </form>
    </main>
  );
}