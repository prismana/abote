# PIN Protection Upscale Guide

The app ships in **single-user mode**: no login wall, every request allowed. That is safe
as long as it is not reachable by strangers. This guide covers two ways to protect it when
you expose it — one with zero code, one as a native in-app upgrade.

Current state of the guard (`server/middleware/auth.ts`):

- `APP_PIN` unset → `await next()`, zero friction (v1 behaviour).
- `APP_PIN` set → requests to `/api/*` must carry the PIN, either as the `x-app-pin`
  header or the `app_pin` cookie, compared in constant time (SHA-256 + `timingSafeEqual`).
- `/api/health` and `/api/auth/*` are always public so a client can probe the mode and
  reach an unlock endpoint.

That is a functional short form, not a finished auth system: the PIN is compared in
plaintext from the environment, there is no session lifetime, no signed cookie, and no
brute-force protection.

---

## Option 1 — Zero-code protection (do this today)

Put a password in front of the whole app. No server code changes, and the workout data
stays exactly where it is.

### Caddy (automatic HTTPS + basic auth)

```bash
# generate an Argon2/bcrypt hash (Caddy accepts bcrypt)
caddy hash-password --plaintext 'your-long-password'
```

```caddyfile
workout.example.com {
    basic_auth {
        you $2a$14$HASH_FROM_ABOVE
    }
    reverse_proxy 127.0.0.1:3000
}
```

```bash
sudo systemctl reload caddy
```

### Nginx (HTTP Basic Auth)

```bash
sudo apt install -y apache2-utils
sudo htpasswd -c /etc/nginx/.htpasswd you
```

```nginx
server {
    listen 443 ssl http2;
    server_name workout.example.com;

    # certbot manages these two lines
    ssl_certificate     /etc/letsencrypt/live/workout.example.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/workout.example.com/privkey.pem;

    location / {
        auth_basic "Workout";
        auth_basic_user_file /etc/nginx/.htpasswd;
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Cloudflare Zero Trust Access

Create an Access application for `workout.example.com`, add an allow policy for your email
(or Google/GitHub identity), and route traffic through Cloudflare Tunnel
(`docs/DEPLOYMENT.md` §4). Every request is authenticated at the edge; the app never sees
an unauthenticated visitor.

> Trade-off: all of these prompt once per browser session at the proxy level and cannot
> tell the PWA apart from a browser tab. They are ideal for "just protect it now".

---

## Option 2 — Built-in App PIN lock (native upscale)

Goal: a numeric PIN screen inside the app, a signed session cookie, and an API that
returns `401` until the device is unlocked. Data and schema stay untouched.

### 2.1 Environment

```bash
# 1. hash the PIN (Argon2id by default with Bun.password)
bun -e 'console.log(await Bun.password.hash("123456"))'
# => $argon2id$v=19$m=65536,t=2,p=1$...

# 2. 32-byte secret for cookie signing
openssl rand -hex 32
```

`.env`:

```env
APP_PIN_HASH=$argon2id$v=19$m=65536,t=2,p=1$...
AUTH_SECRET=9f2c...64-hex-chars
```

Keep `APP_PIN` unused/removed once `APP_PIN_HASH` is in place; the two must not be mixed
in one deployment.

### 2.2 Middleware (`server/middleware/auth.ts`)

Replace the plaintext comparison with a signed-cookie check:

1. Read the `workout_session` cookie: `payload.signature` where
   `payload = base64url(JSON.stringify({ exp }))`.
2. Verify with `crypto.createHmac("sha256", env.AUTH_SECRET)` and `timingSafeEqual`, then
   check `exp > Date.now()`.
3. Public paths stay as they are: `/api/health`, `/api/auth/*`.
4. Anything else without a valid cookie → `401 { error: "unauthorized" }`.

Cookie attributes for the unlock response:

```text
workout_session=<payload>.<sig>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=2592000
```

30-day rolling expiry: refresh the cookie whenever a valid request arrives with less than
7 days left.

### 2.3 Auth routes (`server/routes/auth.ts`, mount at `/api/auth`)

| Method | Endpoint | Behaviour |
| --- | --- | --- |
| POST | `/api/auth/unlock` | Body `{ pin }`. Rate-limited per IP; on success verify with `await Bun.password.verify(pin, env.APP_PIN_HASH)` and set the cookie; returns `{ ok: true }` |
| POST | `/api/auth/lock` | Clears the cookie (`Max-Age=0`); returns `{ ok: true }` |
| GET | `/api/auth/status` | `{ protected: boolean, authenticated: boolean }` |

Brute-force limiter (in-memory, no dependency):

```ts
const attempts = new Map<string, { count: number; blockedUntil: number }>();
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

function checkRateLimit(ip: string): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = attempts.get(ip);
  if (!entry) return { allowed: true, retryAfterSec: 0 };
  if (entry.blockedUntil > now) {
    return { allowed: false, retryAfterSec: Math.ceil((entry.blockedUntil - now) / 1000) };
  }
  if (now - entry.blockedUntil > WINDOW_MS) attempts.delete(ip);
  return { allowed: true, retryAfterSec: 0 };
}

function recordFailure(ip: string): void {
  const entry = attempts.get(ip) ?? { count: 0, blockedUntil: 0 };
  entry.count += 1;
  if (entry.count >= MAX_ATTEMPTS) {
    entry.blockedUntil = Date.now() + WINDOW_MS;
    entry.count = 0;
  }
  attempts.set(ip, entry);
}
```

Respond with `429 { error: "rate_limited", retryAfterSec }` while blocked, and answer
`401` identically for wrong PIN and expired cookie (no oracle).

### 2.4 Frontend

1. **`client/src/pages/PinLockScreen.tsx`** — a 4–6 digit numeric keypad (12 large keys,
   ≥ 44 px), masked dots, shake-on-error, disabled while a request is in flight. Call
   `POST /api/auth/unlock`; on success reload the app shell.
2. **Wire the existing stub** in `client/src/lib/api.ts`:

```ts
const PIN_MODE_ENABLED = true; // flip together with the /unlock route
const UNLOCK_PATH = "/unlock";
```

   The `request()` helper already calls `handleUnauthorized()` on any `401`, which
   redirects to `/unlock`. Add that route in `App.tsx` (full-screen, no bottom nav) and
   have it call `/api/auth/status` first so it renders the keypad only when
   `protected === true`.
3. **Lock action** — add a "Lock app" button in the Stats header menu that calls
   `POST /api/auth/lock` and navigates to `/unlock`.

### 2.5 Migration checklist (data-safe)

The auth layer adds no tables and no columns, so existing workouts are untouched.

1. Back up: `sqlite3 data/workout.db ".backup 'data/pre-pin-backup.db'"` (see
   `docs/DEPLOYMENT.md` §6). A JSON export from Stats works too.
2. Generate `APP_PIN_HASH` and `AUTH_SECRET`; add them to `.env` (never commit; `.env`
   is gitignored).
3. Deploy the middleware change + `/api/auth` routes + `/unlock` screen in one release.
4. Verify, with the server running:
   ```bash
   curl -i http://localhost:3000/api/health            # 200, authMode "pin"
   curl -i http://localhost:3000/api/routines          # 401
   curl -i -X POST http://localhost:3000/api/auth/unlock \
        -H 'content-type: application/json' -d '{"pin":"123456"}'   # 200 + Set-Cookie
   curl -i --cookie 'workout_session=…' http://localhost:3000/api/routines  # 200
   ```
5. Open the app on the phone: keypad → unlock → start a workout → finish it → check Stats
   still shows the pre-existing history.
6. If you also protect the proxy (Option 1), keep only one of the two once the in-app lock
   is verified, so the user does not type two passwords.

### 2.6 Threat model notes

The PIN guards against casual access on a shared network. It is not a substitute for
HTTPS — without TLS the PIN and cookie travel in clear text. Always terminate TLS at
Caddy/Nginx/Cloudflare, keep `Secure; HttpOnly; SameSite=Strict` on the cookie, and treat
`AUTH_SECRET` rotation as a "log everyone out" operation.
