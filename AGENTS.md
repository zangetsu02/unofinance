# AGENTS.md

Guidance for contributors and AI agents working in this repo.

## High-Level Instructions

- UnoFinance is a single-user web app with two separate areas, chosen from a context switcher at the top:
  - **Personal finance**: multiple bank accounts, CSV import with a saved column mapping per bank, categories with learned rules, transfers and card payments matched and excluded from reports, savings jars as earmarked amounts inside an account, bills, monthly reports.
  - **Projects**: each project has clients (one-off fee + fixed monthly fee, with start/end dates) and infrastructure resources (VPS, domains, storage, with cost period and renewal date).
- The two areas are independent: project figures are entered by hand and are never derived from bank transactions.
- Every context has its own dashboard, and the user picks which widgets it shows. There is no global dashboard.
- Out of scope for now: revenue connectors (Stripe and similar), open banking, budgets, investments, multiple users, multiple currencies.

## UI

- Build all UI with [ui-sdk](https://ui-sdk.dev) (`@ui-sdk/vue`, registered as a Nuxt module). Do not add another component library.
- Before using ui-sdk, read `node_modules/@ui-sdk/vue/docs/llms.txt`. To build a new component, also search `node_modules/@ui-sdk/vue/docs/core.md` by heading and read `rendering.md` next to it.
- The accent color is for fills, indicators and focus rings, never for text color.
- ui-sdk is in beta and its version is pinned: check the installed docs, not memory.
- The visual system is described in `DESIGN.md`. In short: panels use the `card` utility; text sizes come from the scale in `app/assets/css/main.css` (`text-meta`, `text-sm` body, `text-section`, `text-card-lead`, `text-page`, `text-lead`), with no ad hoc pixel sizes.
- Green and red mean money in and out. `MoneyAmount` takes `tone="auto"` for flows and `tone="debt"` for balances, which colours only what is below zero.
- A category's colour and icon are data (`color`, `icon`): show a category with `PersonalCategoryBadge`, and apply a hue with `data-hue` plus `--hue-fg` / `--hue-bg`, never with a raw colour.

## Internationalization

- UI is Italian (default) and English via `@nuxtjs/i18n` (`strategy: 'no_prefix'`, cookie `uf-locale`). Messages live in `i18n/locales/it.json` and `en.json`.
- All UI copy goes through i18n keys (`t('...')`) with the key present in both files; a unit test checks they match. `@intlify/vue-i18n/no-raw-text` fails the lint on raw text in `app/**/*.vue` templates.
- Shared data holds keys, not text (`labelKey` in `shared/shortcuts.ts` and `shared/widgets.ts`). Server error messages stay English.
- Format money and dates with `formatMoney` / `formatDate` from `shared/format.ts`, passing the current locale.

## Stack

- Nuxt (latest) with Vue (latest), app code in `app/`.
- ESLint through `@nuxt/eslint`, configured in `eslint.config.mjs`.
- Tailwind CSS v4 (`@tailwindcss/vite`). Design tokens live in `shared/theme.ts` and are mirrored by hand in `app/assets/css/tokens.css`; a unit test checks contrast and that the two match.
- Vitest with two projects: `unit` (`test/unit/**`, node) and `nuxt` (`test/nuxt/**`, Nuxt environment via `@nuxt/test-utils`).

## Everyday commands

Setup: copy `.env.example` to `.env`. `NUXT_BETTER_AUTH_SECRET` (32+ chars, `openssl rand -base64 32`) is required: the server refuses to start auth without it. Create the only user with `pnpm user:create`, with the dev server stopped (PGlite is single-process). The database is configured only through `NUXT_DATABASE_URL` (app, `user:create` and drizzle-kit); `DATABASE_URL` is not read.

| Command          | Purpose                          |
| ---------------- | -------------------------------- |
| `pnpm dev`       | Dev server                       |
| `pnpm build`     | Production build                 |
| `pnpm lint`      | ESLint over the whole repo       |
| `pnpm lint:fix`  | ESLint with autofix              |
| `pnpm typecheck` | `nuxt typecheck`                 |
| `pnpm test`      | Lint, then all Vitest projects   |
| `pnpm test:unit` | Vitest unit project only         |
| `pnpm user:create` | Create the single user (once)  |

## Package manager

This repo uses pnpm 12 (see `packageManager`). Use `pnpm`, not `npm` or `yarn`. Build scripts are allowed per package in `pnpm-workspace.yaml` (`allowBuilds`).

## Git conventions

These rules apply to every agent and every contributor working in this repository.

### Commits: Conventional Commits 1.0.0

- Format: `<type>(<optional scope>): <description>`, for example `feat(core): add task worktrees` or `fix(cli): explain daemon start failures`.
- Types: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, `revert`.
- Write the description in English, in the imperative mood and in lowercase, with no trailing period.
- Use the body to explain why, not what.
- Mark a breaking change with `!` after the type or scope, or with a `BREAKING CHANGE:` footer.
- Do not sign commits as an AI: no `Co-Authored-By` trailer for Claude and no "Generated with" lines.
- Spec: https://www.conventionalcommits.org/en/v1.0.0/

### Branches: Conventional Branch 1.1.0

- Format: `<type>/<description>`, for example `feature/daemon-cli-workspaces` or `fix/socket-path-length`.
- Types: `feature` (alias `feat`), `bugfix` (alias `fix`), `hotfix`, `release`, `chore`, plus the AI-agent types `ai`, `claude`, `codex`, `copilot` and `cursor`.
- The description uses only lowercase letters, digits and hyphens. Dots are allowed only in version numbers such as `release/v1.2.0`. Hyphens and dots must never be doubled, leading or trailing.
- Describe what the branch contains in words anyone on the team understands. Do not use internal labels such as milestone numbers.
- `main` takes no prefix. Never commit to it directly: every change reaches `main` through a pull request.
- Spec: https://conventionalbranch.org/
