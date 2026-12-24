# Northern Ghana Handball Tournament — Operations Platform

A tournament operations platform for the Northern Ghana Handball Tournament. It covers:

- the public website
- team and participant registration
- accreditation badges and lanyard artwork
- QR verification
- fixtures, live scores, standings and statistics
- administration and reporting

> **Status:** built in phases. See [Roadmap](#roadmap) for what is in place.

## Technology

| Area | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router, Cache Components, Turbopack), React 19, TypeScript |
| Styling | Tailwind CSS 4, shadcn/ui (Radix), Motion |
| Data | PostgreSQL 17, Prisma ORM 7 (`@prisma/adapter-pg`) |
| Auth | Auth.js v5 (credentials, JWT sessions re-validated against the database on every request) |
| Validation | Zod 4, React Hook Form |
| Files | Local disk (development) or Supabase Storage (production) |
| Documents | PDFKit (badges and reports), ExcelJS (spreadsheets), `qrcode` |
| Tests | Vitest (unit and integration) |

## Quick start (local development)

Prerequisites: Node.js 22 or later, npm 11, and Docker (for PostgreSQL).

```bash
# 1. Install dependencies (also generates the Prisma client)
npm install

# 2. Configure the environment
cp .env.example .env
#    then set AUTH_SECRET and IP_HASH_SALT, e.g.:
#    node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"

# 3. Start PostgreSQL (listens on 127.0.0.1:5450)
npm run db:up

# 4. Create the schema and seed default configuration
npm run db:migrate
npm run db:seed

# 5. Run the app
npm run dev
```

Open <http://localhost:3000>. The administration area is at `/admin`. Sign in with the `SEED_ADMIN_EMAIL` and `SEED_ADMIN_PASSWORD` you set in `.env`, then **change the password immediately**.

### What the seed creates

The seed is idempotent, so it is safe to run again. It creates:

- roles, permissions and the default role-to-permission mapping (applied once, so administrator changes are kept)
- the tournament, the current edition and its settings
- competition categories: Men's Senior and Women's Senior
- accreditation categories with badge colours and access zones
- the default 100 × 140 mm badge template, the lanyard template and the venue checkpoints
- the About page content (editable)
- the first super administrator, only if none exists yet

It creates **no** teams, players, results or statistics.

Set `SEED_DEMO_DATA=true` (development only) to add demonstration records. Each one is labelled `[DEV]` or uses reserved `example.org` addresses, and the seed refuses to run them when `NODE_ENV=production`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server |
| `npm run build` / `npm start` | Production build and server |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript, no emit |
| `npm test` / `npm run test:coverage` | Vitest |
| `npm run db:up` | Start the PostgreSQL container |
| `npm run db:migrate` | Create and apply a development migration |
| `npm run db:deploy` | Apply migrations in production |
| `npm run db:seed` | Seed default configuration |
| `npm run db:studio` | Prisma Studio |

## Project layout

```
prisma/               schema, migrations, seed
src/app/              routes: (public) website, /portal, /admin, /verify, /api
src/components/       ui (shadcn), brand, layout, feature components
src/lib/              auth, permissions, db, validation, formatting, branding
src/services/         domain services (registration, accreditation, competition…)
src/generated/prisma  generated Prisma client (not committed)
assets/fonts/         Barlow font files for PDF generation (SIL OFL 1.1)
tests/                unit and integration tests
```

## Security and privacy

- Every permission is checked on the server. Hiding a link in the interface is never the only protection.
- Passwords are hashed with bcrypt. Sign-in is rate-limited per IP address and per account.
- Sessions are invalidated when a user is deactivated or their roles change.
- Identification numbers, emergency contacts, phone numbers and documents are never shown publicly. Only roles holding `participants.viewSensitive` can see them.
- QR codes contain a random verification token only, never personal data.
- Raw IP addresses are never stored; audit and verification logs keep a salted hash.
- Personal data is handled in line with Ghana's Data Protection Act, 2012 (Act 843).
- Secrets are read from environment variables only. `.env` files are never committed.

## Brand

The palette is Forest Green `#174C3C`, Deep Green `#103629`, Warm Gold `#C69A45`, Sand `#E9DCC3`, Cream `#F7F3EA` and Charcoal `#202522`.

Typography is Barlow and Barlow Condensed. Patterns draw on Sirigu wall painting, Sudano-Sahelian architecture and fugu smock weaving.

The default emblem is an original design. Administrators can upload the official logo, which then replaces the default everywhere, including badges and lanyards.

## Roadmap

1. **Foundation & branding**: schema, auth, roles and permissions, design system, layouts ✅
2. Public website
3. Authentication & portals
4. Registration management
5. Accreditation & lanyard
6. QR verification
7. Tournament engine
8. Admin dashboard & reports
9. QA, documentation & deployment
