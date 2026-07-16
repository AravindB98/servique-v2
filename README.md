# ServiQue v2 — Service Booking Platform

Production-ready rewrite of **ServiQue v1**, the INFO 5100 Java Swing + DB4O desktop app. v2 keeps the same domain — a unified platform connecting customers with home & personal care service providers — and rebuilds it as a modern, deployable web application.

| | v1 (original) | v2 (this repo) |
|---|---|---|
| UI | Java Swing desktop | React 18 + TypeScript SPA |
| API | — (in-process) | Node 22 + Express REST API, versioned (`/api/v1`) |
| Database | DB4O (discontinued) | SQLite via Prisma ORM (one-line switch to PostgreSQL) |
| Auth | In-app accounts | JWT access tokens + rotating refresh tokens, bcrypt |
| Tests | None | 24 integration tests (Vitest + Supertest) |
| Deployment | Manual jar | Docker Compose, GitHub Actions CI |

## Domain

Customers browse a catalog of services (salon, appliance repair, cleaning & pest control, car care, home decor), place and pay for orders, and rate completed work. Staff roles run the fulfilment pipeline:

**Order lifecycle:** `PENDING → ASSIGNED → IN_PROGRESS → COMPLETED` (or `CANCELLED`)

| Role | Capabilities |
|---|---|
| Customer | Browse, book, pay, cancel, rate completed orders |
| Supervisor | Assign service agents to pending orders, track work |
| Service Agent | Start and complete assigned jobs |
| Service Manager | Manage service catalog and categories, request stock |
| Inventory Manager | Manage warehouse items, approve/reject stock requests (approval atomically decrements stock) |
| Quality Auditor | Audit completed orders, review customer feedback |
| System Admin | Manage users, everything above, dashboard metrics |

## Quick start (local)

Requires Node 20+.

```bash
# API
cd server
cp .env.example .env          # then replace the JWT secrets
npm install
npx prisma generate
npm run db:push               # create SQLite schema
npm run db:seed               # demo data + one user per role
npm run dev                   # http://localhost:4000

# Web (second terminal)
cd web
npm install
npm run dev                   # http://localhost:5173 (proxies /api to :4000)
```

Seeded logins (password `Passw0rd!`, configurable via `SEED_PASSWORD`):
`admin@` · `customer@` · `supervisor@` · `manager@` · `agent@` · `inventory@` · `auditor@` — all `@servique.com`.

API reference (Swagger UI): `http://localhost:4000/api/v1/docs`

## Quick start (Docker)

```bash
cp .env.example .env          # set JWT_ACCESS_SECRET / JWT_REFRESH_SECRET (openssl rand -hex 32)
docker compose up --build     # app at http://localhost:8080
```

Data persists in the `servique-data` volume. Seed demo data with:
`docker compose exec server npx tsx prisma/seed.ts` (or create users via the admin UI).

## Tests & quality gates

```bash
cd server
npm run lint && npm run typecheck && npm test
```

CI (`.github/workflows/ci.yml`) runs lint, typecheck, tests, and both production builds on every push/PR, then verifies the Docker images build.

## Architecture

```
web/   React SPA — role-based navigation, JWT refresh handling, Vite build served by nginx
server/
  src/config     zod-validated environment (fails fast on misconfig)
  src/lib        prisma client, pino logger, JWT + refresh-token rotation, error types
  src/middleware auth (bearer + RBAC), zod validation, rate limiting, central error handler
  src/modules    auth · users · catalog · orders · inventory · quality · stats
  prisma/        schema, seed
  tests/         integration tests against a throwaway SQLite database
```

Production hardening included: helmet security headers, CORS allowlist, rate limiting (tight on auth endpoints), request logging with secret redaction, graceful shutdown, non-root Docker user, container healthchecks, soft-deletes to preserve order history, payment/stock state transitions guarded by DB transactions.

### Switching to PostgreSQL

1. In `server/prisma/schema.prisma` set `provider = "postgresql"`.
2. Point `DATABASE_URL` at your Postgres instance.
3. `npx prisma migrate dev` locally, `npx prisma migrate deploy` in production (swap the `db push` in the server Dockerfile CMD).

### Deliberate simplifications

- Payment is a simulated capture endpoint — swap in Stripe/PSP webhooks for real money movement.
- The four v1 "enterprise admin" sub-roles are consolidated into `SYSTEM_ADMIN` + per-domain manager roles.
- Email notifications (v1 used javax.mail) are omitted; add a queue + provider (e.g. Resend/SES) at the order-transition points.

## v1 artifacts

The original proposal, UML class diagram, and architecture diagram live in the
[v1 folder](https://github.com/AravindB98/Projects/tree/main/ServiQue%20-Service%20Booking%20System) of the Projects repo.

---

## 🧒 Explain Like I'm 5

A booking website for local services (think: find a plumber, pick a slot, book it) — rebuilt from a 2019 desktop-app class project into a modern, production-grade web platform with proper security, tests, and deployment.

## 🧰 Tech Stack

TypeScript · Node.js + Express · Prisma ORM · React SPA · JWT auth with RBAC · Docker · CI

## 🌍 Real-Life Applications

- Ready-to-adapt service marketplace / booking platform
- Case study of modernizing a legacy Java Swing app to a web stack
- Portfolio-grade full-stack reference implementation

## 🤝 Contributing

Contributions of every size are welcome!

1. ⭐ **Star this repo** — it helps more people discover the project.
2. 🍴 **Fork it** and create a feature branch (`git checkout -b feature/your-idea`).
3. Commit your changes with clear messages.
4. Open a Pull Request describing what you improved and why.

Found a bug or have an idea? [Open an issue](https://github.com/AravindB98/servique-v2/issues). And if this project helped you, please **star ⭐ and fork 🍴** — it genuinely helps the project grow.

## 🔭 Future Scope

- Payments integration (Stripe)
- Provider calendars and availability sync
- Mobile-friendly PWA
