#!/bin/bash
# Nightly database dump on the VPS; the laptop copies the files off with pull-backups.sh.
set -euo pipefail
# Dumps hold every athlete's data, so keep them readable by root only.
umask 077

BACKUP_DIR="$HOME/gogym-backups"
# Two weeks, so a laptop that stays off that long still finds every night waiting here.
KEEP=14

cd "$(dirname "$0")/.."
mkdir -p "$BACKUP_DIR"

file="$BACKUP_DIR/gogym-$(date -u +%Y-%m-%dT%H-%M).dump"

# Written under a temporary name so a failed dump never looks like a finished one.
trap 'rm -f "$file.part"' EXIT
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" -Fc "$POSTGRES_DB"' > "$file.part"
mv "$file.part" "$file"
echo "$(date -u +%FT%TZ) saved $file ($(du -h "$file" | cut -f1))"

ls -1t "$BACKUP_DIR"/gogym-*.dump | tail -n +$((KEEP + 1)) | xargs -r rm --
