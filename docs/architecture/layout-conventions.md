# Layout & component conventions

Status: adopted 2026-12-10. Shared primitives live in `@hermes/ui`.

The goal is one container scale and one header pattern across apps, so a page
looks like part of the same product on the shell, GPS, chat and radio.

## Width scale

Use `PageContainer` instead of hand-written `mx-auto max-w-*` wrappers.

| `width` | Class | Use |
| --- | --- | --- |
| `immersive` | — | GPS: full-bleed map, no max width |
| `app` (default) | `max-w-app` (1480px) | Every app page (shell, radio, chat) and the navbar |
| `wide` | `max-w-5xl` | Narrow content pages (profile, users, radio setup) |
| `content` | `max-w-3xl` | Reserved for a deliberately narrow page |
| `form` | `max-w-2xl` | Reserved for a deliberately narrow form |
| `auth` | `max-w-sm` | Login |

`PageContainer` and `AppHeader`/`AppNavbar` default to `app`, so a new page
matches the shell without passing a width. GPS passes `immersive`; narrow
sub-pages (profile, users, radio setup) pass `wide`. The `app` value is defined
once in `packages/tailwind-config/base.ts` (`theme.extend.maxWidth.app`).

Padding: `px-4` everywhere except immersive. Vertical: `py-8` by default; chat
uses `paddingY="none"` because its list scrolls under the navbar. Do not add
another `max-w-*` to a page.

`paddingX={false}` is for lists whose children already carry `px-4` (chat).

## Navbar

Use `AppNavbar` (from `@hermes/shared-auth`) for every app top bar. It wraps
`AppHeader` and ships a default control set:

- dark/light theme toggle,
- language toggle (en ↔ pt),
- logout (calls `useAuth().logout()`; the page's `useAuthGuard` redirects).

Customization:

- `variant="brand"` (shell dashboard) or `variant="app"` (sub-app).
- `title`, `subtitle`, `logo`, `backHref`/`backLabel`, `status`.
- `showThemeToggle`, `showLocaleToggle`, `showLogout` to hide a default.
- `actions` appends extra buttons before the defaults. Wrap them in
  `NavbarButton` (exported by `@hermes/shared-auth`) so their hover matches
  the defaults.
- `renderActions` replaces the default controls entirely.
- `onLogout` overrides the logout handler.

Every navbar item is a fixed 44×44 (`h-touch w-touch`) circle with the same
neutral hover: `hover:bg-elevated hover:text-foreground`, and an orange
active state: `active:bg-brand-soft active:text-primary`. The size never
changes on hover or focus.

Spacing pattern:

- 8px (`gap-2`) between navbar controls.
- 8px between a status badge/custom action and the default controls.
- 12px (`gap-3`) in the left cluster (back link, logo, title).
- `BackLink` stays a pill (icon + text); the round controls are icon/text
  actions only, never the back link.

The navbar is sticky, `bg-background/85 backdrop-blur-md`, `border-b`, and uses
the same `PageContainer` width as the page. Both default to `app`; GPS passes
`immersive`, and narrow sub-pages pass `wide`. Keep navbar and content widths in
sync.

## Surfaces and links

- `Surface` is the card/panel shell (`rounded-xl border border-border bg-card p-4`); add
  `p-5` or `space-y-4` via `className`.
- `BackLink` is the only back-navigation style (`text-primary`, chevron,
  `min-h-touch`).
- `AuthLayout` wraps the login page.
- Touch targets use the `min-h-touch` / `min-w-touch` tokens, not inline
  `style={{ minHeight: 44 }}`.

## Backgrounds

- Every content page uses `PageShell`, which applies the neutral
  `bg-background` canvas. There are no branded gradients behind content.
- `AuthLayout` uses the same background constant for the login page.
- Immersive pages use `PageShell` too; the GPS map fills the remaining flex
  area below the navbar instead of opting out.

## Colours

The system is **Swiss minimalist**: neutral surfaces, thin borders, one brand
accent. Components never use raw palette utilities (`bg-gray-800`,
`text-orange-700`, ...); they use the semantic tokens below. A test
(`packages/ui/src/design-tokens.test.ts`) enforces this.

- **Tokens:** defined once in `packages/tailwind-config/theme.css` and exposed
  to Tailwind in `packages/tailwind-config/base.ts`. Every app imports the
  stylesheet in `globals.css`:
  `@import '@hermes/tailwind-config/theme.css';`. Never redefine tokens in an
  app.
- **Surfaces:** `bg-background` (page), `bg-card` (cards, dialogs, inputs,
  panels), `bg-elevated` (hover/secondary fills). Use
  `border-border` for dividers and `border-input` for form-control borders.
- **Text:** `text-foreground`, `text-muted-foreground`, `text-disabled`.
- **Brand:** `bg-brand` / `text-brand` is Rhizomatica orange (`#F28C28`).
  Reserve it for identity, the loader beacon and selected markers; never use
  it as a large surface.
- **Primary actions:** `bg-primary` with `text-primary-foreground`, hover
  `bg-primary-hover`. The light theme uses deep orange (`#B45309`) with white
  text; the dark theme uses light orange (`#F6A04D`) with graphite text, so
  both clear WCAG AA.
- **Soft brand tint:** `bg-brand-soft` for selected rows, badges and navbar
  active states (paired with `text-primary`).
- **Focus rings:** `focus:ring-ring` / `focus-visible:ring-ring`. A global
  `:focus-visible` outline in `theme.css` covers links and buttons that do not
  set their own ring.
- **State colours:** `text-success` / `bg-success-soft`, `text-warning` /
  `bg-warning-soft`, `text-error` / `bg-error-soft`, `text-info` /
  `bg-info-soft`. Solid destructive actions use `bg-destructive` +
  `text-destructive-foreground`. Always pair a status colour with a label or
  icon; colour alone is not an accessible signal.
- **Controls** (inputs, selects): `bg-elevated` with `border-input` and
  `focus:ring-ring`.
- **Themes:** `:root` defines the light palette and `.dark` the dark palette.
  The same component classes render both; there are no per-theme component
  variants. `ThemeProvider` persists the choice in the shared `hermes-theme`
  cookie (and `localStorage` for dev), and `ThemeScript` applies the system
  preference before first paint when no choice is stored.
- Do not introduce blue links, teal/cyan/purple accents, decorative gradients
  or heavy shadows. A thin border is the default separation.

## Component boundaries

- Presentational components take props and do not call app data hooks. A page
  or a small container component attaches hooks (`useRadio`, `usePtt`, ...).
- Add a component to `@hermes/ui` when a second app needs it; keep it app-local
  until then (`AppCard` is still shell-local).
- Do not duplicate route handlers: the auth proxies are identical across apps
  and should be extracted into a shared server helper.
