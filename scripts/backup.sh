#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
umask 077
mkdir -p backups
backup="backups/femboy-$(date -u +%Y%m%dT%H%M%SZ).dump"
docker compose -p femboy-test exec -T database pg_dump -U femboy -d femboy -Fc > "$backup.tmp"
mv "$backup.tmp" "$backup"
echo "Respaldo creado: $backup"
