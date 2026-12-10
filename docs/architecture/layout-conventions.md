# Layout & component conventions

Status: adopted 2026-12-10. Shared primitives live in `@hermes/ui`.

The goal is one container scale and one header pattern across apps, so a page
looks like part of the same product on the shell, GPS, chat and radio.

## Width scale

Use `PageContainer` instead of hand-written `mx-auto max-w-*` wrappers.

| `width` | Class | Use |
| --- | --- | --- |
| `immersive` | — | Full-bleed views (GPS map, split panels) |
| `wide` | `max-w-5xl` | Shell dashboard and app selector |
| `content` | `max-w-3xl` | Normal app pages (radio, chat, users) |
| `form` | `max-w-2xl` | Single-column forms (profile) |
| `auth` | `max-w-sm` | Login |

Padding: `px-4` everywhere except immersive. Vertical: `py-6` for content and
forms, `py-8` for the dashboard. Do not add another `max-w-*` to a page.

`paddingX={false}` is for lists whose children already carry `px-4` (chat).

## Headers

Use `AppHeader` for every top bar.

- `variant="brand"` — shell dashboard: logo, title, subtitle, theme/locale.
- `variant="app"` — sub-app pages: optional `← Back` (`backHref`/`backLabel`),
  title, optional `status`, then `actions`.

The header is sticky, `bg-background/80 backdrop-blur-md`, `border-b`, and uses
the same `PageContainer` width as the page. Keep the header and content widths
in sync (`wide`/`wide`, `content`/`content`, `form`/`form`).

Immersive pages (GPS) may overlay `BackLink` instead of rendering a header.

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
- Immersive pages (GPS map) render their own `<main>` and opt out.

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
