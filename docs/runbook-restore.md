# Backups and restore runbook

The whole app state is the Postgres database. Code is in git, and Caddy's certificates are
issued again on their own. Keep a copy of the server's `.env` in a password manager:
`JWT_SECRET` and `DB_PASSWORD` are not in any backup.

## How backups work

- **VPS:** cron runs `scripts/backup.sh` every day at 18:00 Iran time (the server clock is +0330). It writes
  `~/gogym-backups/gogym-<date>.dump` (a `pg_dump -Fc` file) and keeps the newest 14.
- **Laptop:** a systemd user timer runs `scripts/pull-backups.sh` every hour and copies new
  dumps to `~/GoGym-backups/`, which keeps them all. If the newest dump there is more than
  two days old, a desktop notification says so.
- If the laptop stays off for more than 14 days, the oldest dumps are rotated off the VPS
  before they are copied. If the VPS dies while the laptop is off, everything since the last
  copy is lost. Before a long trip, run `scripts/pull-backups.sh` by hand.

## Setup

### VPS

```sh
cd ~/GoGym && git pull
scripts/backup.sh                     # one dump by hand, to check it works
apt install -y cron rsync             # small Debian images leave both out
crontab -e                            # add the line below
```

```
0 18 * * * /root/GoGym/scripts/backup.sh >> /root/gogym-backups/backup.log 2>&1
```

### Laptop

The timer can't type a passphrase, so it gets its own key without one. The server limits
that key to reading the backup folder, so a stolen laptop can't use it for anything else.

Add to `~/.ssh/config`:

```
Host gogym-vps
    HostName <the VPS IP>
    User root

Host gogym-backup
    HostName <the VPS IP>
    User root
    IdentityFile ~/.ssh/gogym_backup
    IdentitiesOnly yes
```

```sh
ssh-keygen -t ed25519 -N "" -C gogym-backup-pull -f ~/.ssh/gogym_backup
# Add the key on the VPS, read-only and limited to the backup folder:
ssh gogym-vps "echo 'restrict,command=\"/usr/bin/rrsync -ro /root/gogym-backups\" $(cat ~/.ssh/gogym_backup.pub)' >> ~/.ssh/authorized_keys"
mkdir -p ~/.config/systemd/user
cp ~/GoGym/scripts/systemd/gogym-backup-pull.* ~/.config/systemd/user/
systemctl --user daemon-reload
systemctl --user enable --now gogym-backup-pull.timer
systemctl --user start gogym-backup-pull.service    # one run now
journalctl --user -u gogym-backup-pull.service -n 20
```

## Restore drill (on the laptop)

Run it after any change to the backup scripts, and every few months anyway.
The first one, on 2026-12-01, restored the production dump in 11 seconds (image already built).

```sh
cd ~/GoGym
DUMP=$(ls -1t ~/GoGym-backups/gogym-*.dump | head -n 1)
docker compose -f docker-compose.restore.yml up -d --wait db
docker compose -f docker-compose.restore.yml exec -T db \
  pg_restore -U gogym -d gogym --no-owner --no-acl --exit-on-error < "$DUMP"
# proxy.golang.org is blocked here; without another proxy the build hangs.
GOPROXY=https://goproxy.cn,https://goproxy.io,direct \
  docker compose -f docker-compose.restore.yml up -d --build api
curl -s localhost:8081/healthz
docker compose -f docker-compose.restore.yml exec db \
  psql -U gogym -c "SELECT count(*) FROM athlete"
docker compose -f docker-compose.restore.yml down -v    # throw it away
```

`/healthz` must answer `{"status":"ok"}`, and the athlete count must match the app.

## Restoring production (the database is lost or broken)

1. On the laptop, pick the dump to restore, usually the newest:
   `ls -lt ~/GoGym-backups/ | head`
2. Copy it to the VPS:
   `scp ~/GoGym-backups/<file>.dump gogym-vps:restore.dump`
3. On the VPS, in `~/GoGym`, stop the api so nothing writes during the restore:
   `docker compose stop api`
4. If the db container is gone or won't start, bring it up empty:
   `docker compose up -d db`. Never run `docker compose down -v`; it deletes the database volume.
5. Empty the database and restore the dump:
   ```sh
   docker compose exec db sh -c 'dropdb -U "$POSTGRES_USER" --force "$POSTGRES_DB" && createdb -U "$POSTGRES_USER" "$POSTGRES_DB"'
   docker compose exec -T db sh -c 'pg_restore -U "$POSTGRES_USER" -d "$POSTGRES_DB" --no-owner --no-acl --exit-on-error' < ~/restore.dump
   ```
6. Start everything again: `docker compose up -d`. `migrate` finds the restored
   `schema_migrations` table and only applies migrations newer than the dump.
7. Check `https://<domain>/healthz` and log in as the coach.
8. Anything written after the dump's time is gone. Tell the coach which time the data is from.
