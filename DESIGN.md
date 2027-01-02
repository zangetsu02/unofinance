# DESIGN.md

The visual system of UnoFinance, taken from the shipped code. Product context is in `PRODUCT.md`.

## Direction

The finance-app standard, played straight, at the craft level of Sure (ex Maybe) and Actual Budget. Calm neutral surfaces, one accent, colour spent on meaning (money in and out, categories), dense lists you can drive from the keyboard. No themed metaphors and no decorative colour. Light and dark get the same care.

## Tokens

Defined in `shared/theme.ts` and mirrored in `app/assets/css/tokens.css`. A unit test checks contrast and that the two match.

| Role | Tokens |
| --- | --- |
| Surfaces | `bg` page, `panel` cards, `raise` bands and tracks, `hover` |
| Lines | `line` dividers, `line-strong` control borders |
| Text | `text`, `muted` secondary, `faint` axis and table labels |
| Money | `pos` income, `neg` spending and debt, `warn` needs attention |
| Accent | `acc` and `on-acc`; presets `blu` (default), `grafite`, `smeraldo`, `ambra` |

The neutrals are warm in light (`#f6f6f4` page, white cards) and near-black in dark (`#111113`, `#19191c`). The accent fills buttons, checkboxes, counts and focus rings. It is never a text colour.

## Category hues

There are 12 hues: slate, coral, orange, amber, lime, green, teal, cyan, blue, indigo, pink, brown. Each has a foreground and a soft background per theme, applied through `[data-hue]` and the `--hue-fg` / `--hue-bg` variables. Categories store a hue and a Lucide icon. A child inherits its parent's hue when it is created.

## Type

Geist, self-hosted, with tabular figures for money (`.num`).

| Utility | Size | Use |
| --- | --- | --- |
| `text-micro` | 11/14 | keycaps, small status pills, chart axes: the floor, never body copy |
| `text-meta` | 12/16 | table headers, meta lines, badges |
| `text-sm` | 14 | body, default |
| `text-section` | 16, 600 | card and section titles |
| `text-card-lead` | 20, 600 | summary figures in a strip |
| `text-figure` | 28/36, 600 | the month's figures on a dashboard strip (from `sm` up) |
| `text-page` | 26/32, 600 | the page title, the only `h1` |
| `text-lead` | 40/44, 600 | one headline figure per page |

`MoneyAmount` keeps the cents muted. At `size="lead"` it also shrinks them, so the euros read first.

## Components and layout

- **Card**: the `card` utility gives panel background, a 1px `line` border, a 12px radius and a soft shadow in light mode only. Every panel uses it. Widgets share `DashboardWidgetCard`: a title in `text-section`, with the link on the right.
- **Shell**: a 248px sidebar, with the context switcher, search, main pages, account balances, then the "Gestisci" group. Below `md` the phone gets an app shell. The top bar holds menu (or back, on pages that set `definePageMeta({ back })`) and search. The bottom tab bar follows Material 3 sizes: 64×32 active pill, 24px icons, 12px labels. It holds the dashboard, the context's daily pages (Movimenti carries the "da rivedere" count) and "Altro", which opens the sidebar as a swipeable left `Drawer`. Dialogs, selects and menus take `presentation="auto"`, so on a touch phone they open as ui-sdk bottom sheets, with a grip, swipe to dismiss and safe-area padding. Alert dialogs stay centred. Fixed bars sit above the tab bar with `--tab-bar-h`. On touch screens controls grow to at least 40px, fields use 16px text so iOS doesn't zoom, and keycaps are hidden. Content is capped at 1280px.
- **Movements**: day bands on `raise`, 40px rows with a merchant avatar, the account as a meta line and a clickable category badge. A selection gets a floating bar at the bottom. On phones the row stacks and the badge moves under the description.
- **Dashboard**: the lead row holds the money available beside the month's income, spending and net. Charts span both columns, and cards align to the top.
- **Charts**: monthly columns side by side, with the current month at full strength and earlier months at 45%. Horizontal bars use the category hue. There are no line charts and no Sankey charts. Every chart carries a screen-reader table.
- **Badges**: pills in `text-meta`. Status badges use `warn` at 10% with a 40% border. A missing category shows as a dashed warn pill.

## Rules

- No coloured side stripes on cards or rows, and no eyebrow labels above headings.
- No functional text below 11px, and padding of at least 12px inside panels.
- Shadows have offset and blur; dark mode uses borders instead.
