#!/bin/bash
# Copies the VPS's nightly dumps to this laptop and warns on the desktop when the newest is too old.
set -uo pipefail

LOCAL_DIR="$HOME/GoGym-backups"
# "gogym-vps" is a Host entry in ~/.ssh/config, so the server's address stays out of the repo.
REMOTE="gogym-vps:gogym-backups/"
STALE_MINUTES=$((48 * 60))

mkdir -p "$LOCAL_DIR"

# No --delete: the laptop keeps every dump, including the ones the VPS has already rotated away.
# A failed copy is only logged; the timer runs again in an hour, and the age check below
# catches it if it keeps failing.
rsync -t --timeout=60 "$REMOTE"gogym-*.dump "$LOCAL_DIR/" || echo "rsync failed with code $?"

if ! find "$LOCAL_DIR" -name 'gogym-*.dump' -mmin -"$STALE_MINUTES" | grep -q .; then
  newest=$(ls -1t "$LOCAL_DIR"/gogym-*.dump 2>/dev/null | head -n 1)
  msg="Newest backup on this laptop: ${newest:-none}. Check the VPS backup job, or whether the VPS is reachable."
  echo "$msg"
  notify-send -u critical "GoGym backup is more than 2 days old" "$msg"
  exit 1
fi
