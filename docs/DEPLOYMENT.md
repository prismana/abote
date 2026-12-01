# Deployment Guide

Everything ships as one Bun process that serves the API and the compiled SPA on a single
port. Pick the path that matches your setup:

1. [Docker Compose](#1-docker-compose-recommended)
2. [VPS behind Caddy](#2-vps-ubuntu--debian) (automatic HTTPS, recommended)
3. [VPS behind Nginx + Certbot](#3-vps-with-nginx--certbot)
4. [Cloudflare Tunnel](#4-cloudflare-tunnel-no-open-ports)
5. [Native systemd](#5-native-systemd-no-docker)
6. [SQLite backup & restore](#6-sqlite-backup--restore)

---

## 1. Docker Compose (recommended)

```bash
git clone <your-repo-url> workout-app
cd workout-app
cp .env.example .env          # optional locally; compose sets the container values

docker compose up -d --build  # build + start
docker compose ps             # should show "healthy" after ~20s
docker compose logs -f        # follow logs
```

Open <http://localhost:3000>. The SQLite file lives in `./data/workout.db` on the host
(`./data` is bind-mounted to `/app/data`), so rebuilding never loses workouts.

Notes:

- The app inside the container always listens on `3000`. To avoid clashing with another
  local service, publish a different host port: `APP_PORT=8080 docker compose up -d`.
- `docker compose stop` / `down` keep the `./data` volume intact; `down -v` is not needed
  and will not touch it because the mount is a bind mount, not a named volume.

### Updating without losing data

```bash
git pull
docker compose up -d --build     # new image, same ./data mount
docker compose logs -f           # verify "[db] ready (54 exercises)" and no errors
```

Migrations run on boot, so a schema change is applied automatically before the first
request. Take a backup first if the update touches the schema (see §6).

### Health & logs

```bash
docker inspect --format '{{.State.Health.Status}}' workout-app   # healthy
docker logs --tail 50 workout-app
```

The image ships a `HEALTHCHECK` that calls `http://127.0.0.1:3000/api/health`.

---

## 2. VPS (Ubuntu / Debian)

Assumes Ubuntu 22.04/24.04, a domain pointed at the server, and Docker installed
(`curl -fsSL https://get.docker.com | sh`).

```bash
# firewall: only SSH + HTTP(S) exposed
sudo ufw allow OpenSSH
sudo ufw allow 80,443/tcp
sudo ufw enable

mkdir -p /opt/workout-app && cd /opt/workout-app
git clone <your-repo-url> .
cp .env.example .env
# bind the app to loopback only; Caddy terminates TLS in front of it
# (compose publishes 3000:3000 — restrict it in the next step or use a proxy network)
docker compose up -d --build
```

### Caddy (automatic HTTPS via Let's Encrypt) — recommended

```bash
sudo apt install -y debian-keyring debian-archive-keyring apt-transport-https curl
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | sudo gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' | sudo tee /etc/apt/sources.list.d/caddy-stable.list
sudo apt update && sudo apt install -y caddy
```

`/etc/caddy/Caddyfile`:

```caddyfile
workout.example.com {
    encode zstd gzip

    # Optional: password-protect before the app has its own PIN lock.
    # basic_auth {
    #     you $2a$14$replace_with_caddy_hash_password_output
    # }

    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo caddy validate --config /etc/caddy/Caddyfile
sudo systemctl reload caddy
sudo journalctl -u caddy -f      # watch the certificate issuance
```

If you prefer the container bound to loopback only, edit `docker-compose.yml`:

```yaml
    ports:
      - "127.0.0.1:${APP_PORT:-3000}:3000"
```

Caddy sets `X-Forwarded-*`; the service worker and PWA install work over HTTPS only, so
always test the installed app behind your real domain.

---

## 3. VPS with Nginx + Certbot

```bash
sudo apt update && sudo apt install -y nginx certbot python3-certbot-nginx
```

`/etc/nginx/sites-available/workout`:

```nginx
server {
    listen 80;
    server_name workout.example.com;

    client_max_body_size 2m;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_read_timeout 120s;
    }
}
```

```bash
sudo ln -s /etc/nginx/sites-available/workout /etc/nginx/sites-enabled/workout
sudo nginx -t && sudo systemctl reload nginx
sudo certbot --nginx -d workout.example.com --redirect
sudo certbot renew --dry-run          # verify auto-renewal
```

Optional HTTP Basic Auth in front of everything:

```bash
sudo apt install -y apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd you
# then inside the location block:
#   auth_basic "Workout";
#   auth_basic_user_file /etc/nginx/.htpasswd;
sudo nginx -t && sudo systemctl reload nginx
```

---

## 4. Cloudflare Tunnel (no open ports)

Good for a home server behind CGNAT. Create a tunnel in the Cloudflare Zero Trust
dashboard, add a public hostname → `http://localhost:3000`, then:

```bash
curl -L https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 -o cloudflared
sudo install -m 755 cloudflared /usr/local/bin/cloudflared
cloudflared tunnel login
cloudflared tunnel create workout
cloudflared tunnel route dns workout workout.example.com
cloudflared tunnel run --url http://localhost:3000 workout   # test
```

As a service:

```bash
sudo cloudflared service install <TOKEN_FROM_DASHBOARD>
sudo systemctl enable --now cloudflared
sudo systemctl status cloudflared --no-pager
```

Because nothing is exposed publicly, you can also enable **Cloudflare Access** in the
dashboard to require email or Google login before any request reaches the app.

---

## 5. Native systemd (no Docker)

```bash
# install Bun for the service user
curl -fsSL https://bun.sh/install | bash
sudo mv /root/.bun/bin/bun /usr/local/bin/bun

sudo useradd --system --home /opt/workout-app --shell /usr/sbin/nologin workout
sudo mkdir -p /opt/workout-app && sudo chown -R workout:workout /opt/workout-app
sudo -u workout git clone <your-repo-url> /opt/workout-app
cd /opt/workout-app
sudo -u workout cp .env.example .env
sudo -u workout bun install --frozen-lockfile
sudo -u workout bun run build
```

`/etc/systemd/system/workout-app.service`:

```ini
[Unit]
Description=Workout Tracker
After=network.target

[Service]
Type=simple
User=workout
WorkingDirectory=/opt/workout-app
Environment=NODE_ENV=production
Environment=PORT=3000
Environment=DATABASE_PATH=/opt/workout-app/data/workout.db
ExecStart=/usr/local/bin/bun server/index.ts
Restart=always
RestartSec=3
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

```bash
sudo systemctl daemon-reload
sudo systemctl enable --now workout-app
sudo systemctl status workout-app --no-pager
sudo journalctl -u workout-app -f
```

Migrations and seeding run on every start, so a `git pull && bun install && bun run build
&& sudo systemctl restart workout-app` is a complete update.

---

## 6. SQLite backup & restore

The app runs SQLite in WAL mode. Never copy the `.db` file while the server is writing —
use SQLite's online backup API, which is consistent under WAL.

### One-off backup

```bash
mkdir -p /opt/workout-app/backups
sqlite3 /opt/workout-app/data/workout.db ".backup '/opt/workout-app/backups/workout-$(date +%F-%H%M).db'"
```

With Docker, `./data` is a bind mount, so run the same command on the host against
`./data/workout.db`. The alpine image has no `sqlite3` CLI, but Bun can make a consistent
snapshot with `VACUUM INTO`:

```bash
docker exec workout-app bun -e 'import { Database } from "bun:sqlite"; const db = new Database("/app/data/workout.db"); db.exec(`VACUUM INTO "/app/data/backup-${new Date().toISOString().slice(0,10)}.db"`); db.close();'
```

### Nightly cron with 14-day retention

```bash
sudo crontab -e
```

```cron
15 3 * * * sqlite3 /opt/workout-app/data/workout.db ".backup '/opt/workout-app/backups/workout-$(date +\%F).db'" && find /opt/workout-app/backups -name 'workout-*.db' -mtime +14 -delete
```

(`\%` escapes are required inside crontab.)

Also export a portable JSON snapshot any time from **Stats → Export Data (JSON)**, which
downloads `workout-backup-YYYY-MM-DD.json` containing routines, sessions and every set.

### Restore

```bash
# 1. stop the app so nothing writes during the restore
docker compose stop          # or: sudo systemctl stop workout-app

# 2. keep a safety copy of the current file, then restore
cp /opt/workout-app/data/workout.db /opt/workout-app/data/workout.db.before-restore
cp /opt/workout-app/backups/workout-2026-12-01.db /opt/workout-app/data/workout.db
rm -f /opt/workout-app/data/workout.db-wal /opt/workout-app/data/workout.db-shm

# 3. start again and verify
docker compose start         # or: sudo systemctl start workout-app
curl -s http://localhost:3000/api/health
curl -s http://localhost:3000/api/routines | head -c 120
```

If a restore is impossible, the plain JSON export can be read by hand — it is a flat
snapshot, not a database dump.

---

## Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `EADDRINUSE` on start | another service holds the port | `PORT=4000 bun server/index.ts`, or `APP_PORT=8080 docker compose up -d` |
| Container unhealthy | app crashed on boot | `docker logs workout-app` — usually a bad `DATABASE_PATH` or unwritable `./data` |
| `SQLITE_CANTOPEN` | `data/` missing or not writable | `mkdir -p data && chown -R $USER data` (or fix the volume mount) |
| PWA install prompt missing | served over plain HTTP | use HTTPS (Caddy/Nginx/Cloudflare Tunnel) or `localhost` |
| Service worker serves stale UI | old shell cache | reload twice, or bump `SHELL_CACHE` in `client/public/sw.js` and rebuild |
