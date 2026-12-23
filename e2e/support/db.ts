import { execFileSync } from "node:child_process";
import { Client } from "pg";

export function testDatabaseUrl(): string {
  const url = process.env.TEST_DATABASE_URL;
  if (!url || !/\/[^/?]*_test(\?.*)?$/.test(url)) {
    throw new Error("TEST_DATABASE_URL harus ada dan namanya berakhiran _test");
  }
  return url;
}

/** Menjalankan satu perintah SQL di database tes. */
export async function runSql(sql: string, params: unknown[] = []) {
  const client = new Client({ connectionString: testDatabaseUrl() });
  await client.connect();
  try {
    return await client.query(sql, params);
  } finally {
    await client.end();
  }
}

/** Mengosongkan semua tabel lalu mengisi ulang dengan seed asli proyek. */
export async function resetDatabase() {
  const url = testDatabaseUrl();

  const { rows } = await runSql(
    `SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`,
  );
  if (rows.length > 0) {
    const list = rows.map((r: { tablename: string }) => `"${r.tablename}"`).join(", ");
    await runSql(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
  }

  try {
    execFileSync("pnpm", ["exec", "prisma", "db", "seed"], {
      env: { ...process.env, DATABASE_URL: url },
      stdio: "pipe",
    });
  } catch (e) {
    const err = e as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(`Seed gagal:\n${err.stdout?.toString() ?? ""}\n${err.stderr?.toString() ?? ""}`);
  }
}

/** Menambah Air Mineral (dijual langsung dari stok, stok 3) ke database tes. */
export function seedAirMineral() {
  try {
    execFileSync("pnpm", ["exec", "tsx", "e2e/support/seed-selling.ts"], {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl() },
      stdio: "pipe",
    });
  } catch (e) {
    const err = e as { stdout?: Buffer; stderr?: Buffer };
    throw new Error(`Data Air Mineral gagal dibuat:\n${err.stdout?.toString() ?? ""}\n${err.stderr?.toString() ?? ""}`);
  }
}