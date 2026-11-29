# Deployment — ALPHA TRADING

Powered by Sasith.

## Environment variables
Copy `apps/server/.env.example` → `apps/server/.env`. Key vars:

| Var | Purpose |
|-----|---------|
| `DATABASE_URL` | `file:./dev.db` (SQLite dev) or `postgresql://…` (prod) |
| `JWT_ACCESS_SECRET` | **Required.** Long random string. |
| `MARKET_DATA_SOURCE` | `BINANCE` (real) or `DEMO` (labelled synthetic) |
| `SUPER_ADMIN_EMAIL/PASSWORD/USERNAME` | Owner bootstrap account |
| `PAYHERE_MERCHANT_ID/SECRET` | Card payments (optional) |
| `BANK_*` | Bank transfer display details |
| `OPENAI_API_KEY` | Optional, enables LLM Copilot narrative |

## Switch to PostgreSQL (production)
1. In `apps/server/prisma/schema.prisma` set `provider = "postgresql"`.
2. Set `DATABASE_URL` to your Postgres connection string.
3. `pnpm --filter @alpha/server db:migrate` (or `db:push`).

## Build & run
```bash
pnpm install
pnpm build
# serve the web build + API. The web build calls /api on its own origin,
# so serve apps/web/dist behind a reverse proxy that also routes /api and /ws to :4000.
```

### Reverse proxy (nginx) sketch
```
location /api/ { proxy_pass http://127.0.0.1:4000; }
location /ws   { proxy_pass http://127.0.0.1:4000; proxy_http_version 1.1; proxy_set_header Upgrade $http_upgrade; proxy_set_header Connection "upgrade"; }
location /     { root /path/to/apps/web/dist; try_files $uri /index.html; }
```

## Admin bootstrap
On first server start, if `SUPER_ADMIN_EMAIL` does not exist, a `SUPER_ADMIN`
user is created (plan PRO_ACTIVE). Log in and change the password immediately.
Only this role can reach `/api/admin/*` and the `/admin` UI.

## Payments
- **Bank transfer**: user submits amount + reference + optional receipt URL →
  status `PAYMENT_PENDING` → admin approves in `/admin` → Pro activated, audit logged.
- **Card (PayHere)**: `/api/billing/card-checkout` returns a hosted-checkout payload
  with a server-computed MD5 hash. Activation happens **only** in `/api/payments/webhook`
  after server-side signature verification. Never trust the browser return URL.

## Docker
`docker-compose.yml` (repo root) builds the server + web and runs Postgres.
```bash
docker compose up --build
```

## Backups
- SQLite: copy `apps/server/prisma/dev.db` regularly.
- Postgres: `pg_dump` on a schedule.
- Audit logs (`AuditLog`) and payments are the source of truth for billing.