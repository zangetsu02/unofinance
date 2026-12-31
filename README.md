# UnoFinance

A single-user finance web app (Nuxt 4) with two independent areas: personal finance, and projects (clients and infrastructure costs). Each context has its own configurable dashboard.

## Setup

```sh
cp .env.example .env
# set NUXT_BETTER_AUTH_SECRET (32+ chars): openssl rand -base64 32
pnpm install
pnpm user:create   # creates the only user; stop the dev server first
pnpm dev
```

Tests: `pnpm test` (lint + unit, Nuxt and e2e projects). Without `NUXT_DATABASE_URL` the app uses a local PGlite database in `.data/db`.

## Docker

```sh
cp .env.example .env   # set NUXT_BETTER_AUTH_SECRET and NUXT_PUBLIC_BASE_URL
docker compose up -d --build
```

The database lives in the `unofinance_data` volume (`/data/db` in the container); migrations run on start.

See [AGENTS.md](AGENTS.md) for conventions, commands and architecture notes.
