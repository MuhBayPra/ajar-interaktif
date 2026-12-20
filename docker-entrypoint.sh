#!/bin/sh
set -e

echo "[AjarInteraktif] Menyinkronkan skema database MySQL/MariaDB..."
if [ -n "$DATABASE_URL" ]; then
  if [ -f "/opt/prisma-cli/node_modules/prisma/build/index.js" ]; then
    node /opt/prisma-cli/node_modules/prisma/build/index.js db push --skip-generate --schema=./prisma/schema.prisma || echo "[AjarInteraktif] Peringatan: db push gagal saat startup, pastikan DATABASE_URL aktif."
  else
    npx prisma db push --skip-generate --schema=./prisma/schema.prisma || echo "[AjarInteraktif] Peringatan: db push gagal saat startup, pastikan DATABASE_URL aktif."
  fi
else
  echo "[AjarInteraktif] Peringatan: DATABASE_URL belum disetel."
fi

echo "[AjarInteraktif] Menyalakan server Next.js..."
exec node server.js
