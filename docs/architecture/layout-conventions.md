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

Every navbar item uses the same neutral hover (`hover:bg-gray-100`,
`dark:hover:bg-gray-800`); the shell’s control hover is the reference.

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

- **Primary/brand:** `orange-500` / `orange-600` (primary buttons, focus
  rings, back links, active toggles).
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
