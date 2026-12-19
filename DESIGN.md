# Fitness Design System

Design language for the fitness monorepo (coach app, future trainee app).
Source of truth for tokens: [`apps/coach/src/routes/layout.css`](apps/coach/src/routes/layout.css).

---

## Platform Rules

- **Mobile only.** There is no desktop UI. Everything is designed and built to mirror a native
  mobile app: single-column layouts, bottom-anchored navigation, touch-first interactions.
- **RTL Farsi.** The entire UI is Persian, laid out right-to-left (`dir="rtl"`). Numbers use the
  Farsi-digit variant of the font (see [Typography](#typography)).
- Never design desktop breakpoints or centered max-width "desktop" pages. If more space is
  available, the app shell simply breathes more — the layout is still the mobile shell.

## Color System

Semantic shadcn tokens, defined per theme as CSS variables and exposed to Tailwind via
`@theme inline` (e.g. `bg-primary`, `text-muted-foreground`, `border-border`).

### Light theme

| Token                    | Value                      | Description             |
| ------------------------ | -------------------------- | ----------------------- |
| `background`             | `hsl(224 0% 100%)`         | White                   |
| `foreground`             | `hsl(256 46% 11%)`         | Dark indigo-violet      |
| `card`                   | `hsl(224 0% 100%)`         | White                   |
| `card-foreground`        | `hsl(224 0% 4%)`           | Near-black              |
| `popover`                | `hsl(224 0% 100%)`         | White                   |
| `popover-foreground`     | `hsl(224 0% 4%)`           | Near-black              |
| `primary`                | `hsl(183 81% 19%)`         | **Deep teal** (brand)   |
| `primary-foreground`     | `hsl(260 100% 99%)`        | Near-white, violet tint |
| `secondary`              | `hsl(97 62% 80%)`          | Light pistachio green   |
| `secondary-foreground`   | `hsl(256 46% 11%)`         | Dark indigo-violet      |
| `muted`                  | `hsl(224 0% 96%)`          | Light gray              |
| `muted-foreground`       | `oklch(49.4% 0.013 128.8)` | Mid gray, faint green   |
| `accent`                 | `hsl(224 0% 96%)`          | Light gray              |
| `accent-foreground`      | `hsl(224 0% 9%)`           | Near-black              |
| `destructive`            | `hsl(352 100% 41%)`*       | Crimson red             |
| `destructive-foreground` | `hsl(224 0% 100%)`         | White                   |
| `border`                 | `hsl(224 0% 90%)`          | Light gray              |
| `input`                  | `hsl(224 0% 90%)`          | Light gray              |
| `ring`                   | `hsl(224 0% 63%)`          | Mid gray                |
| `sidebar`                | `hsl(224 0% 98%)`          | Off-white               |

### Dark theme

| Token                    | Value                      | Description             |
| ------------------------ | -------------------------- | ----------------------- |
| `background`             | `hsl(120 6% 7%)`           | Green-tinted near-black |
| `foreground`             | `hsl(60 19% 96%)`          | Warm cream              |
| `card`                   | `hsl(224 0% 9%)`           | Near-black              |
| `card-foreground`        | `hsl(224 0% 98%)`          | Off-white               |
| `popover`                | `hsl(100 5% 10%)`          | Green-tinted near-black |
| `popover-foreground`     | `hsl(224 0% 98%)`          | Off-white               |
| `primary`                | `hsl(78 90% 66%)`          | **Bright lime** (brand) |
| `primary-foreground`     | `hsl(100 12% 5%)`          | Very dark green         |
| `secondary`              | `hsl(100 5% 10%)`          | Green-tinted dark       |
| `secondary-foreground`   | `hsl(60 20% 96%)`          | Cream                   |
| `muted`                  | `hsl(224 0% 15%)`          | Dark gray               |
| `muted-foreground`       | `oklch(49.4% 0.013 128.8)` | Mid gray                |
| `accent`                 | `hsl(84 7% 14%)`           | Dark olive              |
| `accent-foreground`      | `hsl(78 90% 66%)`          | Bright lime             |
| `destructive`            | `hsl(359 100% 70%)`        | Warm red (brighter)     |
| `destructive-foreground` | `hsl(224 0% 98%)`          | Off-white               |
| `border`                 | `hsl(224 0% 16%)`          | Dark gray               |
| `input`                  | `hsl(224 0% 20%)`          | Dark gray               |
| `ring`                   | `hsl(224 0% 45%)`          | Mid gray                |
| `sidebar`                | `hsl(224 0% 9%)`           | Near-black              |

\* Source files use out-of-range saturation values (e.g. `hsl(351.73 123.67% 40.53%))`); they
resolve to the colors above. When writing new token files, prefer the corrected values shown.

### Chart palette

Sequential blue ramp, identical in both themes — use for progress graphs and stats:

| Token     | Value               |
| --------- | ------------------- |
| `chart-1` | `hsl(212 102% 79%)` |
| `chart-2` | `hsl(217 91% 60%)`  |
| `chart-3` | `hsl(221 86% 54%)`  |
| `chart-4` | `hsl(224 79% 48%)`  |
| `chart-5` | `hsl(227 70% 40%)`  |

### Usage guidance

- Colors are always referenced through semantic tokens, never raw literals.
- Dark mode is class-based: `.dark` on the root element
  (`@custom-variant dark (&:is(.dark *))`).
- Brand identity: light theme leads with deep teal, dark theme with bright lime — both on
  green/neutral bases. Do not introduce competing accent hues; use `secondary` (light green)
  for highlights and `destructive` for errors/negative states.

## Typography

- Family: **Shabnam** (Farsi-digit "FD" subset), locally bundled as woff2 — see
  [`apps/coach/src/lib/assets/styles/fonts.css`](apps/coach/src/lib/assets/styles/fonts.css).
- Weights: **400** (body), **500** (labels, emphasis), **700** (headings). Nothing else is
  bundled — do not reference unavailable weights.
- Font stack: `"Shabnam", ui-sans-serif, system-ui, ...` (see `--font-sans`).
- `--font-serif` and `--font-mono` stay on Tailwind defaults; the UI is set in Shabnam.
- Persian copy throughout; numbers render as Farsi digits via the FD variant. Keep spacing via
  Tailwind utilities, never manual spaces between words and digits for layout hacks.

## Corner Radius

The base radius is themed via `--radius` (calc-derived, like shadcn):

- `--radius-sm` = `--radius - 4px`
- `--radius-md` = `--radius - 2px`
- `--radius-lg` = `--radius` (0.825rem light, 0.625rem dark)
- `--radius-xl` = `24px`

**Rules (apply everywhere, both apps):**

1. **Everything is `rounded-lg` by default** — cards, buttons, inputs, dialogs, drawers, lists,
   images, toasts.
2. **Full-rounded exceptions** — these are _always_ `rounded-full`, in every context and theme:
    - **Badges**
    - **Tab buttons**
    - **Icon-only buttons**

Do not mix: a pill badge inside a card keeps `rounded-full`; the card keeps `rounded-lg`.

## Spacing & Elevation

- Spacing base unit: `0.25rem` (`--spacing`), i.e. a 4px grid. Use standard Tailwind spacing
  steps (`p-2`, `gap-3`, …); avoid arbitrary values unless justified.
- Elevation is deliberately soft and flat (mobile card feel): `--shadow-y: 1px`,
  `--shadow-blur: 3px`, `--shadow-opacity: 0.1`. The whole scale (`shadow-2xs` … `shadow-2xl`)
  differs only in spread/tint — only reach for `shadow-md` and above on floating surfaces
  (dialogs, popovers, FABs).
- Shadows are `oklch(0 0 0)` (pure black) at low opacity in both themes.

## App Shell

Every app mirrors a native mobile application:

- **Top:** `page-header` / `header` shared component — screen title plus contextual actions.
- **Content:** single scrollable column; safe-area padding (`env(safe-area-inset-*)`).
- **Bottom:** `bottom-navbar` shared component — primary navigation, thumb-reachable.
- **Touch targets:** minimum ~44px for all interactive elements.
- Sticky surfaces (navbar, header) sit above content with the soft shadow scale.

## Components / App shell

- Built on **shadcn-svelte** primitives already installed: `button`, `tabs`, `input`,
  `field`, `input-group`, `label`, `textarea`, `drawer`, `separator`, `attachment`.
- Custom shared components live in `apps/*/src/lib/components/shared` (currently
  `bottom-navbar.svelte`, `header.svelte`, `page-header.svelte`).
- Composition conventions:
    - Tabs and badges per the radius rules above.
    - Forms use `field`/`input-group` patterns with `label`; validation is Zod-backed.
    - Drawers for bottom sheets (mobile-native modality), not traditional desktop modals.

## Implementation Resources

- Tailwind CSS v4 (`@import "tailwindcss"`) with `@theme inline` token exposure in
  [`apps/coach/src/routes/layout.css`](apps/coach/src/routes/layout.css).
- Plugins/add-ons: `@tailwindcss/typography` (prose blocks), `tw-animate-css` (motion).
- New tokens must be added to `:root` / `.dark` in `layout.css` and mapped in `@theme inline`
  before use.
- Stack per AGENTS.md: SvelteKit, Zod, Drizzle & Postgres, Tailwindcss, shadcn-svelte.
