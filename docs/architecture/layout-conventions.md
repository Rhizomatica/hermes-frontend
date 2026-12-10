# Layout & component conventions

Status: adopted 2026-12-10. Shared primitives live in `@hermes/ui`.

The goal is one container scale and one header pattern across apps, so a page
looks like part of the same product on the shell, GPS, chat and radio.

## Width scale

Use `PageContainer` instead of hand-written `mx-auto max-w-*` wrappers.

| `width` | Class | Use |
| --- | --- | --- |
| `immersive` | — | GPS: full-bleed map, no max width |
| `wide` (default) | `max-w-5xl` | Every content page (shell, radio, chat, profile, users) |
| `content` | `max-w-3xl` | Reserved for a deliberately narrow page |
| `form` | `max-w-2xl` | Reserved for a deliberately narrow form |
| `auth` | `max-w-sm` | Login |

`PageContainer` and `AppHeader`/`AppNavbar` default to `wide`, so a new page
matches the shell without passing a width. Only GPS passes `immersive`.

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
orange-tinted hover: `hover:bg-orange-50 hover:text-orange-600` /
`dark:hover:bg-orange-500/10 dark:hover:text-orange-400`. The size never
changes on hover or focus.

Spacing pattern:

- 8px (`gap-2`) between navbar controls.
- 8px between a status badge/custom action and the default controls.
- 12px (`gap-3`) in the left cluster (back link, logo, title).
- `BackLink` stays a pill (icon + text); the round controls are icon/text
  actions only, never the back link.

The navbar is sticky, `bg-background/80 backdrop-blur-md`, `border-b`, and uses
the same `PageContainer` width as the page. Both default to `wide`; GPS passes
`immersive`. Keep navbar and content widths in sync.

## Surfaces and links

- `Surface` is the card/panel shell (`rounded-2xl border bg-white/70 p-4`); add
  `p-5` or `space-y-4` via `className`.
- `BackLink` is the only back-navigation style (orange, chevron, `min-h-touch`).
- `AuthLayout` wraps the login page.
- Touch targets use the `min-h-touch` / `min-w-touch` tokens, not inline
  `style={{ minHeight: 44 }}`.

## Backgrounds

- Every content page uses `PageShell`, which applies the branded gradient
  (`from-orange-50/60 via-background to-background`, dark `gray-900→950`).
- `AuthLayout` uses the same background constant for the login page.
- Immersive pages use `PageShell` too; the GPS map fills the remaining flex
  area below the navbar instead of opting out.

## Colours

- **Brand:** `orange-500` for decorative gradients, map markers and icons.
- **Primary actions:** `orange-700` background with white text (5.18:1);
  `orange-800` on hover. Do not use `orange-500` with white text — it fails
  WCAG AA (2.80:1).
- **Orange text/links:** `orange-800` on light surfaces (5.81:1 on
  `--background`), `orange-400` on dark.
- **Focus rings:** `orange-700` on light (4.12:1 against `--background`).
- **Muted text:** `gray-600` on light (6.01:1 on `--background`), `gray-400`
  on dark. Avoid `gray-500`/`gray-400` for meaningful text in light mode.
- **Surfaces:** `bg-white/70` light / `bg-gray-800/60` dark with
  `border-gray-200/70` / `dark:border-gray-800`.
- **Theme tokens:** defined once in
  `packages/tailwind-config/theme.css` and imported by every app's
  `globals.css`:
  `@import '@hermes/tailwind-config/theme.css';`.
  Never redefine `--background`/`--foreground` in an app; a test enforces the
  import.
- **Controls** (inputs, selects): `bg-background` with
  `border-gray-200` / `dark:border-gray-700`, so they follow the theme
  variable instead of a hard-coded white.
- **State:** green = RX/connected, red = TX/protection/errors, amber =
  warning/disconnected.
- Do not introduce blue links or solid white cards; they break the theme.

## Component boundaries

- Presentational components take props and do not call app data hooks. A page
  or a small container component attaches hooks (`useRadio`, `usePtt`, ...).
- Add a component to `@hermes/ui` when a second app needs it; keep it app-local
  until then (`AppCard` is still shell-local).
- Do not duplicate route handlers: the auth proxies are identical across apps
  and should be extracted into a shared server helper.
