# Office v1 — Design Constitution

The working design memory for this monorepo. Read this before any
visual decision; update it (don't delete) when the project changes.

---

## Register

**Product.** Internal tool, not a brand surface. Operators open this
on Monday morning and use it for the rest of the day. The interface
earns trust through consistency, density, and speed — not through
visual personality.

The current visible surfaces are all product:
- `/dashboard` — KPI overview + recent orders (Monitor)
- `/dashboard/customers` — customer account list (Compare)
- `/dashboard/orders` — order queue (Operate)
- `/dashboard/products` — catalog list (Compare)
- `/dashboard/settings` — workspace configuration (Configure)

There is no marketing site, no landing page, no blog, no docs surface
in this repo. The seed route `/` redirects to `/dashboard`. If a brand
surface is added later, it gets its own constitution file.

---

## Users and context

**Primary user:** an internal admin or operator ("Admin User" in the
seed). They are signed in. They know the data. They open the app
many times per day. They are not exploring — they are working.

**Pressure:** time-sensitive, mid-task. The interface must not slow
them down with marketing preamble, decorative motion, or modal
interruption unless the action is irreversible.

**Job vocabulary:** monitor business health, compare rows, operate on
records, configure workspace, search and filter.

**Acceptable motion to them:** subtle, fast, and clearly caused by
their input. Not ambient. Not theatrical.

---

## Product purpose

Give an internal admin a single, dense, keyboard-friendly workspace
for monitoring the business (revenue, customers, products, orders)
and acting on the data (search, filter, edit, configure).

It is the operator's instrument, not a presentation.

---

## Voice

**Concrete and unadorned.** "Save changes", not "Make it so".
"Delete workspace", not "Are you sure?" (the question lives in the
dialog). The label on a button is the verb, not the consequence.

**Named objects.** Errors say which record and why. Toasts say which
row was acted on. Empty states name the missing thing.

**Calm, never urgent.** The product does not yell. Destructive
actions are explicit but not theatrical. Success is acknowledged in
a single beat and then the user is back to work.

**Anti-voice: cheerful, exclamatory, friendly-confetti, or
passive-aggressive prompts ("Oops! Something went wrong.").**

---

## Anti-references

Visual patterns this product is **not**:

- Marketing landing pages with a centered hero, three feature cards,
  and a gradient CTA
- Consumer dashboards with vibrant accent colors, glassmorphism, or
  oversized illustration
- "Friendly" SaaS with rounded-everything, lots of pastel, and
  mascots
- Dark-mode developer tools with neon accent and terminal mono
- Anything that would make a stranger say "AI made that" in two
  seconds

Specifically: the palette is neutral (OKLCH, near-grayscale) with
the destructive hue being the only saturated color. Charts use the
chart-1..5 scale, not random bright hues. The brand mark is a small
monogram, not a logo lockup.

---

## Design principles

These guide tradeoffs in this specific project.

1. **Density before decoration.** A row that fits is a row that
   reads. Padded-out cards hide data.
2. **The keyboard path is the primary path.** Mouse is a
   convenience. Tab order, focus visibility, and shortcut keys
   (`Cmd/Ctrl+B` toggles the sidebar) are first-class.
3. **Touch targets are 40-44px.** Even desktop density targets; phones
   use the same surface.
4. **Inputs never auto-zoom on iOS.** Every form control uses
   `text-base sm:text-sm` so the font is at least 16px below 640px.
5. **Color is rarely load-bearing.** Status badges carry an icon and
   the word, not just hue. Trends carry a number, an icon, and a hue.
6. **Reduced motion is the default.** Every animation lives inside
   `@media (prefers-reduced-motion: no-preference)`. The static
   state is the source of truth.
7. **Safe areas are honored on the chrome.** The sticky header
   extends past the notch; the dashboard footer-area sits above the
   home indicator; the toaster clears the safe area.
8. **No screen has a single state.** Empty, loading, error, success
   are designed in parallel. A row that only renders when it has
   data is a bug.
9. **Destructive actions are reversible, then confirmed, then
   spoken.** Undo is preferred. Confirm dialogs only for
   irreversible destruction. Every confirm result is announced.
10. **Tables, not cards, when the data is row-shaped.** The customers
    / orders / products lists are real `<table>` elements. Cards
    would be the wrong tool.

---

## Accessibility expectations

This is a paid product. Accessibility is not optional and not
patched at the end.

- **Single source of truth for focus visibility.** One global
  `:focus-visible` rule using `--ring`. No `outline: none` anywhere.
- **Every interactive element has an accessible name.** Icon-only
  buttons carry `aria-label`. Decorative icons carry
  `aria-hidden="true"`.
- **Landmarks are real.** One `<main>`, named `<nav aria-label>`,
  labeled `<aside>`, named `<header>`. Skip link jumps to a
  focusable `<div id="main" tabIndex={-1}>`.
- **Forms label with `<label htmlFor>`, not placeholders.** Errors
  live in `aria-describedby`-linked `<p>` elements. `aria-invalid`
  on the field. First invalid field gets focus on submit.
- **Live regions announce async changes.** Filtered count,
  save-state, sort changes all use a polite `role="status"` region.
- **Reduced motion is a first-class state**, not a fallback.
- **All form controls are 16px+ on narrow screens** (iOS Safari
  zoom prevention, see `responsive.md` in the design skill).
- **Touch targets ≥ 40px.** Smaller visual controls use
  `::after`/`::before` to expand the hit area.
- **Light-on-dark gets extra weight and line-height.** Body text on
  dark surfaces uses 1.5 line-height minimum.

---

## Visual foundation

**Tailwind v4 + CSS variables (OKLCH).** The token set is in
`apps/web/app/globals.css`. Tailwind v4's `@theme inline` maps the
CSS variables to utility classes (`bg-background`, `text-foreground`,
etc.), so the design system lives in the cascade, not in Tailwind
config.

**Palette (current, light mode):**
- `--background: oklch(1 0 0)` — pure white surface
- `--foreground: oklch(0.145 0 0)` — near-black ink
- `--muted-foreground: oklch(0.556 0 0)` — secondary ink
- `--destructive: oklch(0.577 0.245 27.325)` — the only saturated
  color, used only for delete/error
- `--chart-1..5` — categorical data colors, used by Recharts
- `--radius: 0.625rem` — 10px base radius, scaled to sm/md/lg/xl

**Dark mode** is the same OKLCH values, inverted lightness, baked
into the `.dark` selector. Driven by `next-themes`.

**Type:**
- Sans: Geist (loaded via `next/font/google`)
- Mono: Geist Mono
- One display size, one body size, one small size. No fluid type.
  Product UI keeps predictable scales.

**Icons:** lucide-react, 16-20px typical, 24px in touch contexts.
Decorative icons are `aria-hidden`; functional icons are named.

**Component library:** shadcn/ui (style: `new-york`, base: `neutral`),
locally owned under `apps/web/components/ui/`. Modifications are
made in place, not vendored.

**Motion:** opt-in via `.press`, `.enter-up`, `.stagger`, `.pop`,
`.spin`, `.fade-in`, `.sidebar-selection` classes. All gated by
`prefers-reduced-motion: no-preference`. Easing:
`cubic-bezier(0.2, 0, 0, 1)`. Durations: 150ms tactile, 220ms
success, 320ms entrance, 800ms spinner.

**Layout grids:**
- Stat cards: 1 col → 2 col (`sm:`) → 4 col (`lg:`)
- Chart + recent orders: stacked → side-by-side at `xl:` (1280px)
- Data table toolbar: stacked → inline at `sm:`
- Card padding: 24px (`p-6`) at all widths (cards are tight, not
  roomy)

**Safe areas:** `safe-top` and `safe-bottom` utilities in
`globals.css` use `max(env(safe-area-inset-*), 0px)`. The
`viewport` export declares `viewportFit: "cover"`.

---

## Component rules

- **Button** carries `.press` for tactile feedback. Variants:
  `default`, `destructive`, `outline`, `secondary`, `ghost`, `link`.
  Sizes: `default` (36px), `sm` (32px), `lg` (40px), `icon` (36px).
- **Input / Select** use `text-base sm:text-sm` (iOS zoom prevention).
- **Card** has a real heading via `CardTitle as="h2"` (or
  appropriate level). No `div` pretending to be a heading.
- **DataTable** is a real `<table>` with `<caption>`, sortable `<th>`
  carrying `aria-sort`, live-region count announcements, and a
  "Clear search" affordance.
- **Sidebar** uses the `complementary` landmark with
  `aria-label="Primary"`. Mobile sheet uses the same label inside a
  `SheetTitle`.
- **Stat card** is non-interactive. Its trend indicator carries
  `role="status"` and a verbal label so screen readers hear the
  direction and magnitude.
- **Form submit** is enabled until the request starts. While in
  flight, the button shows a spinner, keeps its original label, and
  is `aria-busy="true"`. Success appears in a polite live region
  with a `pop` animation.
- **Destructive actions** open a Dialog that names the object,
  states the consequence, requires a typed confirmation, and uses
  the destructive Button variant.

---

## Stack and conventions

- **Framework:** Next.js 16 (App Router), React 19, TypeScript
- **Styling:** Tailwind v4, OKLCH tokens, `tw-animate-css` for
  Radix-driven open/close
- **Components:** shadcn/ui (new-york, neutral), locally owned
- **Database:** Drizzle ORM, better-sqlite3, file at
  `packages/db/office.db`
- **State:** React Server Components for data fetching, local
  `useState` for client-only views, no global store
- **Toasts:** Sonner (`<Toaster>` at root, `position="top-right"`,
  safe-area-aware `marginTop`)
- **Charts:** Recharts via shadcn `<ChartContainer>`, categorical
  colors from CSS variables
- **Typechecking:** `pnpm exec tsc --noEmit` from inside
  `apps/web` — the canonical verification step
- **Linting:** `pnpm exec eslint app/ components/`

---

## Working notes for future design passes

- The chart in `/dashboard` is the only data viz on the surface.
  If a second chart ships, lift `chartConfig` to a shared module.
- The dashboard layout uses a single `<main>` landmark. Any new
  route group needs the same care.
- The seed data is admin-flavored ("Admin User", "Acme HQ",
  "office.dev"). Real data will look different. Status badge colors
  must continue to carry icons, not just hue, when real status
  strings land.
- The `danger zone` pattern in Settings is the only place where
  destructive-without-undo is allowed. New destructive flows should
  follow the same shape: name the object, require typed
  confirmation, show the spinner, announce the result.
- The `SidebarInset` is the `<main>`. The inner `<div id="main">`
  is the skip-link target. Don't merge them — they serve different
  jobs.
