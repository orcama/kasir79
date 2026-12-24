#!/bin/sh
# Pakai: sh scripts/demo-start.sh https://alamat-tunnel.trycloudflare.com
# Untuk uji di laptop saja: sh scripts/demo-start.sh http://localhost:3200
set -e
if [ -z "$1" ]; then
  echo "Isi alamat dulu. Contoh: sh scripts/demo-start.sh http://localhost:3200"
  exit 1
fi
set -a; . ./.env; set +a
export DATABASE_URL="${DATABASE_URL%/*}/kasir_gudang_demo"
export AUTH_SECRET="$(openssl rand -base64 32)"
export AUTH_URL="$1"
export AUTH_TRUST_HOST=true
echo "Database yang dipakai: ${DATABASE_URL##*/}"
echo "Alamat aplikasi: $AUTH_URL"
exec pnpm exec next start -p 3200
