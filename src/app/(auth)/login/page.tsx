import { AuthError } from "next-auth";
import { redirect } from "next/navigation";
import { signIn } from "@/server/auth/auth";

async function login(formData: FormData) {
  "use server";
  try {
    await signIn("credentials", {
      username: String(formData.get("username") ?? ""),
      password: String(formData.get("password") ?? ""),
      redirectTo: "/",
    });
  } catch (error) {
    if (error instanceof AuthError) redirect("/login?error=1");
    throw error;
  }
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; berakhir?: string }>;
}) {
  const { error, berakhir } = await searchParams;

    return (
    <main className="flex min-h-screen items-center justify-center bg-gray-50 p-6">
      <form
        action={login}
        className="w-full max-w-sm space-y-4 rounded-xl bg-white p-8 text-gray-900 shadow"
      >
        <h1 className="text-2xl font-semibold">Masuk</h1>
        {berakhir && !error && (
          <p role="alert" className="rounded bg-yellow-50 p-3 text-sm text-yellow-900">
            Akun Anda tidak aktif atau sesi sudah berakhir. Silakan masuk lagi.
          </p>
        )}
        {error && (
          <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">
            Nama pengguna atau kata sandi salah.
          </p>
        )}
        <label className="block text-sm font-medium">
          Nama pengguna atau email
          <input
            name="username"
            required
            autoFocus
            className="mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900"
          />
        </label>
        <label className="block text-sm font-medium">
          Kata sandi
          <input
            name="password"
            type="password"
            required
            className="mt-1 h-12 w-full rounded border border-gray-300 bg-white px-3 text-gray-900"
          />
        </label>
        <button type="submit" className="h-12 w-full rounded bg-emerald-600 font-semibold text-white">
          Masuk
        </button>
      </form>
    </main>
  );
}