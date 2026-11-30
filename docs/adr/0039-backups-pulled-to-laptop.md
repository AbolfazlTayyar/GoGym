# 0039 — Database backups are pulled to the owner's laptop, not pushed to a bucket

- Status: accepted
- Date: 2026-11-30
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

The database is the only state worth backing up, and a backup on the VPS alone dies with the
VPS. The backup task asks for an object-storage bucket off the VPS. Backups must cost nothing
for now. The VPS is in a region where many foreign services refuse its traffic (Docker Hub and
proxy.golang.org already answer 403), and paying for foreign storage is hard from there.

## Decision Drivers

- A copy that survives losing the VPS.
- Free, and reachable from the VPS's region.
- No new service to run or pay for.

## Considered Options

1. Push to a paid bucket (ArvanCloud, Backblaze B2, Cloudflare R2)
2. Push to a free consumer cloud drive with rclone
3. The VPS dumps nightly and keeps 14 days; the laptop pulls them hourly with rsync over SSH

## Decision Outcome

Chosen option: **3**. Option 1 costs money now. Option 2 depends on a foreign service the VPS
may not reach and on an OAuth token stored on the server. With option 3 the VPS needs no
credentials for anywhere else, and the laptop already has SSH access. A systemd timer with
`Persistent=true` handles a laptop that is often off, the 14 days on the VPS cover the gaps,
and a desktop notification about a dump older than two days stands in for a heartbeat service.

### Consequences

- Good: free, two scripts and a timer, and the dumps sit where the restore drill runs.
- Bad: the laptop is the only off-site copy. If the VPS dies while the laptop has been off,
  everything since the last pull is lost, and losing the laptop loses the history.
- Bad: the dumps hold athletes' personal data unencrypted on the laptop.
- Move to option 1 once the app earns money or a second coach joins; `backup.sh` then gains one
  upload line and the laptop pull can stay as a second copy.
