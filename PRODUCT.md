# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

One person: a developer who builds websites for clients (a one-off fee plus a monthly fee that covers domain, VPS and hosting). They have several bank accounts, a card with a monthly debit, and use cash. They review their money at the desktop (import CSVs, categorise, read reports) and also want to check balances and due dates from the phone.

## Product Purpose

One private place for two things that are otherwise scattered:

1. Understanding where personal money goes each month, starting from bank CSV statements.
2. Keeping each side project under control: what clients pay, what is offered to them, what the infrastructure costs, and when renewals fall due.

Success: at a glance the user knows how the month is going, what needs attention (uncategorised movements, bills and renewals due), and the margin of each project.

## Positioning

A single-user tool that puts personal finance and small-project bookkeeping side by side but never mixes them: each context has its own dashboard. Project figures are declared by hand, never derived from bank transactions. Learned category rules, transfer and card-payment matching, and savings jars as earmarked amounts keep spending figures honest.

## Operating Context

- Context switcher at the top: Personal finance, then one entry per project.
- Monthly ritual: import each bank's CSV with its saved template, review the preview, categorise, confirm transfers, check reports.
- Frequent quick checks: balances, upcoming bills, project renewals, from desktop or phone.
- Keyboard-first on desktop: command palette (Ctrl K), go-to sequences, list shortcuts (J/K, E, X, L for category, T for transfer).

## Capabilities and Constraints

- Personal: accounts (checking, card, cash, deposit), CSV import with per-bank templates and duplicate detection, two-level categories with learned rules (direction-specific), transfers and card payments excluded from reports, savings jars, bills and subscriptions detected automatically, monthly reports, per-context widget dashboards.
- Projects: clients (one-off fee and monthly fee with start/end), resources (VPS, domain, storage, other) with payments, cost period and renewal date; monthly and yearly margin.
- UI must be built with ui-sdk (`@ui-sdk/vue`); no other component library. Tailwind v4; tokens in `shared/theme.ts` mirrored in `app/assets/css/tokens.css`.
- Italian (default) and English; all copy through i18n keys. Money in EUR only, formatted per locale.
- Light and dark themes plus follow-system; accent chosen from verified presets. The accent is for fills, indicators and focus rings, never text colour.
- Green and red are reserved for income and spending; yellow for due dates and "needs fixing".
- Out of scope: budgets, investments, multiple users, multiple currencies, open banking, revenue connectors.

## Brand Commitments

- Name: UnoFinance.
- No Sankey charts: the user dislikes them. Bars, lines and clear tables.
- Keyboard-first precision is a confirmed quality bar.
- The current look (grey, Linear-like, graphite accent) is rejected by the user as cold, flat and admin-like; a new visual world replaces it.
- Standing preference (2026-12-30): the category standard, played straight, at the craft level of Sure (ex Maybe) and Actual Budget. No themed metaphors (passbook, metro, departure board were rejected as forced), no bottle green, navy or violet as identity colours. Light and dark must be equally polished.

## Evidence on Hand

No real user data in the repo. Demo data must be synthetic. No logos or brand assets beyond the name.

## Product Principles

- Show the state of the month first; details on demand.
- What needs attention (uncategorised, due, over-allocated) is always visible and one action away.
- Honest numbers: never count transfers, card payments or jar moves as spending.
- Every action reachable from the keyboard on desktop; touch-friendly on phone.
- The two contexts look like one product but never mix their figures.

## Accessibility & Inclusion

WCAG AA contrast on both themes (checked by a unit test); functional text never below 11px; tabular figures for money.
