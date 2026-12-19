import "dotenv/config";

const url = process.env.TEST_DATABASE_URL;

if (!url) {
  throw new Error("TEST_DATABASE_URL belum diisi di .env");
}
// Tes ini mengosongkan semua tabel, jadi hanya boleh jalan di database khusus tes.
if (!/\/[^/?]*_test(\?.*)?$/.test(url)) {
  throw new Error("TEST_DATABASE_URL harus mengarah ke database yang namanya berakhiran _test");
}

process.env.DATABASE_URL = url;