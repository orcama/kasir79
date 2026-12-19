# Aplikasi Kasir & Manajemen Gudang

Tahap 1 (Fondasi) - sebagian selesai: skema database, helper uang/satuan/istilah, seed, dan unit test.

## Menjalankan di laptop
1. Pasang Node 22+, pnpm, dan PostgreSQL.
2. `pnpm install`
3. Salin `.env.example` ke `.env`, sesuaikan `DATABASE_URL` dan isi `AUTH_SECRET`.
4. Buat database kosong, lalu: `pnpm db:generate && pnpm db:migrate --name init && pnpm db:seed`
5. `pnpm test` dan `pnpm dev`

Login demo setelah seed: `owner`, `gudang`, `kasir` dengan password `password123` (ganti sebelum produksi).

## Belum dikerjakan di tahap 1
Auth.js + `src/proxy.ts` (penjagaan akses), halaman login, dan UI master barang.
