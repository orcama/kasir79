// Menyalin isi database dev ke database demo, lalu mengganti password semua akun demo.
// Hanya MEMBACA database dev. Hanya MENULIS ke kasir_gudang_demo.
require("dotenv/config");
const { Client } = require("pg");
const bcrypt = require("bcryptjs");

const DEMO_NAME = "kasir_gudang_demo";

function fail(message) {
  console.error("BERHENTI: " + message);
  process.exit(1);
}

const devUrl = process.env.DATABASE_URL;
const password = process.env.DEMO_PASSWORD ?? "";
if (!devUrl) fail("DATABASE_URL belum diisi di .env");
if (password.length < 8) fail("Isi DEMO_PASSWORD (minimal 8 karakter) untuk semua akun demo.");

const url = new URL(devUrl);
const devName = decodeURIComponent(url.pathname.slice(1));
if (devName === DEMO_NAME) fail("DATABASE_URL di .env sudah menunjuk ke database demo.");
if (devName.endsWith("_test")) fail("DATABASE_URL menunjuk ke database tes.");
url.pathname = "/" + DEMO_NAME;
const demoUrl = url.toString();

const quote = (name) => '"' + name.replace(/"/g, '""') + '"';

const TABLES_SQL = `
  SELECT table_name FROM information_schema.tables
  WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'
  ORDER BY table_name`;
const COLUMNS_SQL = `
  SELECT table_name || '.' || column_name AS c FROM information_schema.columns
  WHERE table_schema = 'public' AND table_name <> '_prisma_migrations'
  ORDER BY 1`;

async function main() {
  const dev = new Client({ connectionString: devUrl });
  const demo = new Client({ connectionString: demoUrl });
  await dev.connect();
  await demo.connect();

  console.log(`Sumber : ${devName}`);
  console.log(`Tujuan : ${DEMO_NAME}`);

  // 1. Struktur harus sama, kalau tidak data bisa hilang diam-diam.
  const [devTables, demoTables] = await Promise.all([dev.query(TABLES_SQL), demo.query(TABLES_SQL)]);
  const [devCols, demoCols] = await Promise.all([dev.query(COLUMNS_SQL), demo.query(COLUMNS_SQL)]);
  const same = (a, b) => JSON.stringify(a.rows) === JSON.stringify(b.rows);
  if (!same(devTables, demoTables) || !same(devCols, demoCols)) {
    fail(
      "Struktur database dev dan demo berbeda. Jalankan dulu:\n" +
        '  DATABASE_URL="$DEMO_DB" pnpm exec prisma migrate deploy',
    );
  }
  const tables = devTables.rows.map((r) => r.table_name);

  // 2. Baca dev dalam satu potret yang konsisten.
  await dev.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
  const payload = new Map();
  const devCounts = new Map();
  for (const t of tables) {
    const count = await dev.query(`SELECT count(*)::int AS n FROM ${quote(t)}`);
    devCounts.set(t, count.rows[0].n);
    const data = await dev.query(
      `SELECT COALESCE(jsonb_agg(to_jsonb(x)), '[]'::jsonb)::text AS j FROM ${quote(t)} x`,
    );
    payload.set(t, data.rows[0].j);
  }
  await dev.query("ROLLBACK");

  // 3. Tulis ke demo dalam satu transaksi.
  const hash = await bcrypt.hash(password, 10);
  await demo.query("BEGIN");
  try {
    await demo.query("SET LOCAL session_replication_role = replica");
    await demo.query(`TRUNCATE ${tables.map(quote).join(", ")} RESTART IDENTITY CASCADE`);
    for (const t of tables) {
      await demo.query(
        `INSERT INTO ${quote(t)} SELECT * FROM jsonb_populate_recordset(NULL::${quote(t)}, $1::jsonb)`,
        [payload.get(t)],
      );
    }
    await demo.query(`UPDATE users SET "passwordHash" = $1`, [hash]);
    await demo.query("COMMIT");
  } catch (error) {
    await demo.query("ROLLBACK");
    throw error;
  }

  // 4. Periksa hasilnya.
  const rows = [];
  let ok = true;
  for (const t of tables) {
    const res = await demo.query(`SELECT count(*)::int AS n FROM ${quote(t)}`);
    const match = res.rows[0].n === devCounts.get(t);
    if (!match) ok = false;
    rows.push({ tabel: t, dev: devCounts.get(t), demo: res.rows[0].n, sama: match ? "ya" : "TIDAK" });
  }
  console.table(rows);

  const users = await demo.query(`SELECT username, role, "isActive" FROM users ORDER BY username`);
  console.log("Akun di database demo (semua memakai DEMO_PASSWORD):");
  console.table(users.rows);

  await dev.end();
  await demo.end();
  if (!ok) fail("Ada tabel yang jumlah barisnya tidak sama. Jangan dipakai dulu.");
  console.log("Selesai. Database demo sekarang sama dengan database dev.");
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});