# 0041 — The backup pull uses its own read-only SSH key

- Status: accepted
- Date: 2026-12-03
- Deciders: Abolfazl Tayyar

## Context and Problem Statement

The hourly pull from [0039](0039-backups-pulled-to-laptop.md) logged in with the laptop's main
SSH key, which is root on the VPS. A timer can't type a passphrase, so that key had none: anyone
with the laptop, or malware on it, had root on the server.

## Decision Drivers

- The main key gets a passphrase.
- The hourly pull keeps running without anyone typing.

## Considered Options

1. Keep one key without a passphrase
2. Give the main key a passphrase and let the timer use ssh-agent
3. A second key, without a passphrase, that the VPS limits with `restrict,command="rrsync -ro /root/gogym-backups"`

## Decision Outcome

Chosen option: **3**. Option 1 is the problem itself. Option 2 makes backups stop whenever the
agent isn't unlocked, and while it is, the timer's key is still full root. With option 3 the
unprotected key can only read the backup folder: no shell, no writes, no paths outside it.

### Consequences

- Good: a stolen laptop exposes the dumps it already holds, not the server.
- Bad: two keys and two `~/.ssh/config` hosts (`gogym-vps`, `gogym-backup`) to set up on a new laptop.
- Paths in `pull-backups.sh` are relative to the backup folder, because rrsync anchors them there.
