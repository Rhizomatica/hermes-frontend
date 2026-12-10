# HERMES Frontend — UI/UX & Design System Review

**Date**: 2026-12-10  
**Scope**: All four apps (`hermes-shell`, `hermes-gps`, `hermes-chat-final`, `hermes-radio`) and the shared design layer (`@hermes/ui`, `@hermes/tailwind-config`)  
**Target**: sBitx — 7-inch 800×480 touchscreen, Chromium kiosk, air-gapped (ADR-008)  
**Method**: Static review of 95 TSX files, design tokens, Tailwind presets, ADRs, layout conventions, i18n bundles, and PWA manifests. Contrast values were computed from the token hex values. No live device or browser run was performed.

---

## 1. Executive summary

The design system has a clear point of view: warm orange brand, translucent surfaces, a single page shell, and a shared navbar. The newest work (`@hermes/ui`, `AppNavbar`, `PageShell`, `PageContainer`) is a real improvement over the PoC apps. The main risk is that the system is **specified but not enforced**, and the canonical 800×480 viewport is not yet a first-class layout target.

| Area | Grade | Summary |
|---|---|---|
| Visual identity | B | Coherent orange/gray palette and consistent rounded surfaces, but no self-hosted brand font and ad-hoc color usage. |
| Design-system foundations | C | Only two semantic tokens (`background`, `foreground`); everything else is hardcoded Tailwind colors. Primitives exist but are bypassed. |
| Canonical viewport (800×480) | D | Primary navigation, the radio PTT, and GPS controls do not fit without scrolling. |
| Accessibility | D | Primary buttons fail WCAG AA contrast, focus indicators are largely absent, several targets are below 44 px. |
| Cross-app consistency | C | Shared navbar is good; page frames, inputs, dialogs, icons, and date formatting diverge per app. |
| Offline / PWA readiness | C | Air-gap assumptions are generally respected, but the PWA manifests are broken and one action depends on the public internet. |
| Localization | C | i18n is wired through next-intl, but some labels and dates bypass it. |
| Feature completeness | D | `hermes-chat-final` is a conversation-list stub whose primary links point to routes that do not exist. |

**Bottom line**: fix five P0 issues before this UI is field-ready, then treat the token/primitive layer as a contract with lint/test enforcement rather than documentation.

---

## 2. What is working well

- **One page frame**: `PageShell` + `PageContainer` + `AppHeader`/`AppNavbar` give the product a recognizable rhythm, and the width scale (`immersive`/`wide`/`content`/`form`/`auth`) is a good abstraction.
- **Theme persistence**: server-side cookie resolution in every root layout removes the light/dark flash, and the shared cookie works across ports in development.
- **Semantic markup in the right places**: `AppHeader` uses `<header>`, forms use labels, `BackLink` has an accessible name, and most icon-only buttons carry `aria-label`.
- **Clear state vocabulary**: green = RX/connected, red = TX/protection/errors, amber = warning/disconnected. This is documented in `layout-conventions.md` and mostly followed.
- **Shared primitives are tested**: `PageShell`, `PageContainer`, `AppHeader`, and token imports have tests, so the conventions have a foothold.
- **GDPR-adjacent care**: GPS cache is cleared on logout, and destructive actions use `ConfirmDialog`.

---

## 3. Findings

Severity: **P0** = blocks field use or is an accessibility blocker · **P1** = significant usability/systemic issue · **P2** = inconsistency or polish · **P3** = minor.

### P0 — Critical

#### P0-1 · Chat is a dead end: primary navigation targets routes that do not exist

**Evidence**
- `apps/hermes-chat-final/src/app/page.tsx:108-115` — the “new chat” FAB links to `/new-chat`.
- `apps/hermes-chat-final/src/components/home/ConversationList.tsx:37-39` — every conversation pushes `/chat/${station}`.
- The app tree contains only `src/app/page.tsx`; there is no `app/chat/[station]`, `app/new-chat`, or `app/radio-info` (`find apps/hermes-chat-final/src`).
- `docs/architecture/frontend-overview.md:147-192` specifies a full ChatScreen, new-chat page, and radio-info page.

**Impact**: The chat app’s only two interactions lead to a 404. On the canonical kiosk there is no address bar or back button (ADR-008 §6), so the user is stranded until they find the navbar back link.

**Recommendation**: Either (a) ship the routes described in the architecture doc, or (b) ship the list page behind a “coming soon” state and remove/disable the FAB and row navigation until the routes exist. Never expose an affordance that ends in a 404 on a kiosk.

---

#### P0-2 · Radio PTT falls below the fold at 800×480

**Evidence**
- `apps/hermes-radio/src/app/page.tsx:96-159` stacks: status strip → VFO dial → mode/profile grid → `PttButton` → refresh.
- Fixed heights from `StatusStrip` (~60 px), `VfoDial` (~230 px), band/profile row (~100 px), spacing/padding, plus the ~58 px navbar and `PageContainer` `py-8` (64 px).
- `PttButton` is the **fifth** block; its top edge lands well below 480 px (≈550 px by component math).
- `apps/hermes-radio/src/components/PttButton.tsx:80-87` gives the control a fixed 88 px height.

**Impact**: The most safety-critical control in the product (transmit) requires scrolling on the device it is designed for. A missed or delayed PTT can be operationally serious.

**Recommendation**: Make PTT a fixed bottom action bar (thumb zone), and move secondary controls (step chips, direct-entry form, profile picker) into an expandable drawer. At 800×480 the layout should be designed as: navbar → status → frequency readout → PTT, with everything else overflow.

---

#### P0-3 · Primary controls fail WCAG AA contrast in light mode

Measured contrast (WCAG 2.2, 4.5:1 for normal text, 3:1 for large text/UI):

| Pair | Ratio | Required | Result |
|---|---:|---:|---|
| White text on `orange-500` `#f97316` (all primary buttons) | **2.80:1** | 4.5:1 | Fail |
| White on `orange-600` `#ea580c` | **3.56:1** | 4.5:1 | Fail |
| `orange-600` text on `--background` `#e6e5e5` (links, active labels) | **2.83:1** | 4.5:1 | Fail |
| `orange-500` text on `--background` | **2.23:1** | 4.5:1 | Fail |
| `gray-400` `#9ca3af` labels on white | **2.54:1** | 4.5:1 | Fail |
| `orange-500` focus ring on `--background` | **2.23:1** | 3:1 (UI) | Fail |
| `foreground` on `--background` | 14.20:1 | 4.5:1 | Pass |
| `orange-500` on dark `#0f172a` | 6.37:1 | 4.5:1 | Pass |

**Evidence**: primary buttons in `login/page.tsx:101`, `ProfileForm` (`profile/page.tsx:257`), `UsersPanel.tsx:138`, `UserFormDialog.tsx:292`, `SetPasswordDialog.tsx:175`, `ConfirmDialog.tsx:72`, `VfoDial.tsx:152`, `PttButton.tsx:83`; small labels in `InfoList.tsx:20`, `AppHeader.tsx:66`, `StatusStrip.tsx:34`.

**Impact**: In outdoor/vehicle glare or low light — explicitly called out in ADR-008 — white-on-orange is difficult to read. This is an accessibility blocker and a field-legibility problem, not a cosmetic one.

**Recommendation**: Keep `orange-500` for decoration/large icons, but:
- Use `orange-700` `#c2410c` for solid primary buttons with white text (5.18:1), or keep `orange-500` with `--foreground` `#0f172a` text (6.37:1).
- Use `orange-700`/`orange-800` for orange text on the light background.
- Replace `gray-400` label text with `gray-600` (≈7.5:1).
- Use `orange-700` (not `orange-500`) for focus rings on light surfaces, or add a dark ring + offset.

---

#### P0-4 · GPS side panel overflows the 480 px height in landscape and hides controls

**Evidence**
- `apps/hermes-gps/src/components/GpsSidePanel.tsx:138` — panel is a vertical column, `landscape:w-72`.
- `GpsSidePanel.tsx:252` — in landscape the control row becomes `landscape:flex-col`, stacking refresh, recenter, share, trips, files, and trail vertically.
- Each control is 44 px + gaps, plus user block, coordinates, badges, and info strip.
- Component math: ~510 px of panel content when only ~422 px is available below the navbar.

**Impact**: On the canonical 800×480 screen, the lowest controls (files/trail, possibly trips) are clipped or require panel scroll, while the map is supposed to remain the primary surface. The critical SOS button is separately overlaid (`SosButton`), so SOS itself remains reachable, but breadcrumb/trip/file controls become unreliable.

**Recommendation**: In landscape, keep controls horizontal (icon+label row) and cap the panel to ~256–280 px width. Better, move the control row to a bottom action bar across the map. Reserve the side column for identity, coordinates, and status. Test with the 800×480 viewport as a CI/E2E target.

---

#### P0-5 · The shell app selector does not fit above the fold at 800×480

**Evidence**
- `apps/hermes-shell/src/app/page.tsx:124-200`: hero card + app card grid + two collapsible info lists.
- `AppCard.tsx:32-43`: `p-6`, 56 px icon, 28 px title, description, 20 px CTA ⇒ ≈240 px per card row.
- With GPS + Radio + Chat + Users (admin), the grid is two rows at `sm:grid-cols-2` (≥640 px), plus a ~96 px hero and `py-8` container padding.
- First card row alone plus navbar and hero already exceeds 480 px.

**Impact**: The app selector is the primary navigation hub. On the target device, users must scroll before seeing most apps, which undermines the “selector” metaphor and increases mis-taps on a 7-inch screen.

**Recommendation**: Provide an 800×480-optimized dashboard: three compact app tiles in one row (or a 2×2 grid with smaller cards), move the hero into the navbar/subtitle, and move user/radio details into a collapsed bottom section. Measure at 800×480, not at desktop widths.

---

### P1 — High

#### P1-1 · Brand fonts are declared but never loaded

`packages/tailwind-config/base.ts:62-87` specifies Inter/Geist and JetBrains Mono; ADR-008 requires self-hosted, subset fonts. There is **no `@font-face`, no `next/font`, and no font file in any production `public/` directory**. The only `next/font/google` import is in the unbuilt PoC (`apps/hermes-chat/src/app/layout.tsx:2`). Production therefore renders in the system UI font (Arial/Roboto), not the intended brand face.

**Recommendation**: Add self-hosted WOFF2 subsets to `@hermes/ui` or each app’s `public/fonts`, declare `@font-face` once in the shared theme CSS, and add a test that the declared families are actually available. Remove the Google Fonts import from the PoC to avoid normalizing an air-gap violation.

#### P1-2 · PWA manifests are broken under the deployment model

- Every `public/manifest.json` lists `/icon-512.png`, but only `icon-192.png` exists in each app’s `public/` directory. Install prompts will fail or show a missing icon.
- `start_url: "/"` is wrong for the path-based deployment (`/gps`, `/chat`, `/radio` per ADR-007): launching the installed GPS app would open the shell.
- No `scope` is defined.
- `apps/hermes-gps`, `hermes-chat-final`, and `hermes-radio` disable service worker registration (`layout.tsx` `enabled={false}`), so the “PWA for companion devices” strategy is not yet functional.

**Recommendation**: Add the 512 px icon, generate per-app manifests with the correct `start_url`/`scope`/`id`, and either implement a minimal service worker for companion installability or explicitly scope PWA support to the shell for now.

#### P1-3 · Focus visibility is largely missing

Across 95 TSX files there are **2 occurrences of `focus-visible`** and 14 focus rules, versus **78 `<button>` elements**. Inputs generally have `focus:ring`, but most buttons, links, nav controls, list rows, and cards have no focus treatment. `index.css` does not define a global `:focus-visible` fallback.

**Impact**: Companion-device keyboards, switch access, and accessibility audits fail. Even in kiosk mode, a visible focus state is needed for error recovery and future hardware keyboards.

**Recommendation**: Add a global `:focus-visible` rule in `packages/tailwind-config/theme.css` with a high-contrast ring (e.g. `outline: 3px solid #c2410c; outline-offset: 2px`), and remove `outline-none` from custom controls unless a replacement ring is present. Add a regression test/Storybook check for focus.

#### P1-4 · Touch targets below the 44 px standard

| Control | Size | Location |
|---|---|---|
| VFO step chips | 32 px | `VfoDial.tsx:122-128` |
| Radio mode chips | 36 px | `BandModeBar.tsx:37-43` |
| Search input | ~40 px | `SearchInput.tsx:17` (`py-2` + 16 px text) |
| Profile/User form inputs | ~40 px | `profile/page.tsx:19`, `UserFormDialog.tsx:37`, `SetPasswordDialog.tsx:25` (`py-2` + 16 px text) |
| InfoList rows | 44+ only because of text; no explicit min | `InfoList.tsx:19` |
| Password dialog eye toggle | ~24 px, also `tabIndex={-1}` and unnamed | `PasswordDialog.tsx:67-74` |

The project has tokens (`min-h-touch`, `w-touch`) but uses them only **7 times**, versus **26 inline `minHeight`** and **9 inline `minWidth`** styles.

**Recommendation**: Make 44 px the default for every interactive control via a shared `Control`/`IconButton` primitive. Enforce the tokens in review/lint. Fix the password eye toggle (44 px, `aria-label`, remove `tabIndex={-1}`).

#### P1-5 · The token layer stops at two colors

`packages/tailwind-config/theme.css` defines only `--background` and `--foreground`. Everything else is raw Tailwind: `orange-500`, `red-600`, `green-500`, `amber-100`, `gray-200/700/800`, `bg-white/70`, etc. The result is:
- 23 direct `bg-white` uses and 8 hand-written copies of the “surface” recipe.
- Input surfaces split between `bg-gray-100` (shell forms) and `bg-background` (login, radio), violating `layout-conventions.md:95-97`.
- Status colors and focus rings are not semantic, so a brand or contrast fix requires a project-wide search-and-replace.

**Recommendation**: Add semantic tokens and map Tailwind colors to them: `primary`, `primary-foreground`, `surface`, `surface-muted`, `border`, `muted-foreground`, `focus-ring`, `success`, `warning`, `danger`, `info`. Add dark variants in the same file. Then migrate components incrementally.

#### P1-6 · Primitives are bypassed, and the component inventory is inconsistent

- `Surface` is rendered **3 times**; the raw surface recipe `rounded-2xl border border-gray-200/70 bg-white/70` appears **8 times** outside it (shell hero, profile sections, UsersPanel, etc.).
- Dialogs have three distinct recipes: `ConfirmDialog` (`max-w-sm`, `p-6`, red confirm), `PasswordDialog` (`w-80`, `text-base` title), `UserFormDialog` (`max-w-lg`), `SetPasswordDialog` (`max-w-sm`).
- `AppHeader.variant` is declared (`AppHeader.tsx:10`) but never read — both variants render identically.

**Recommendation**: Build `Card`/`Section` on top of `Surface`, a `Dialog` base (with `aria-labelledby`, consistent size scale and action row), and `Button` variants (`primary`, `secondary`, `danger`, `ghost`, `icon`). Delete or implement `AppHeader.variant`.

#### P1-7 · Error and status feedback is not announced

- `ErrorBanner` is a plain `<div>` with no `role="alert"` or `aria-live` (`ErrorBanner.tsx:5-10`).
- Field errors in `UserFormDialog`, `SetPasswordDialog`, and profile are visual `<span>`s not linked via `aria-describedby`; only the login page connects its error (`login/page.tsx:71`).
- `LoadingSpinner` has an `aria-label` on the SVG but no `role="status"` or live region; `InlineSpinner` does.
- Dialogs do not set `aria-labelledby`; native `<dialog>` has no accessible name unless labelled.

**Recommendation**: `ErrorBanner` → `role="alert"`; field errors → `aria-describedby` + `aria-invalid`; spinner container → `role="status"`; every dialog → `aria-labelledby` pointing at its `<h2>`. Add these in the shared primitives so app code cannot forget.

#### P1-8 · “Share location” depends on the public internet

`apps/hermes-gps/src/components/ShareLocationButton.tsx:15-17,53-68` builds an `https://www.openstreetmap.org/...` URL and copies it (or passes it to the Web Share API). On the air-gapped sBitx the link is unreachable, and `navigator.share` may not exist.

**Impact**: A visible action produces a link that cannot be opened on the target device, and the clipboard fallback still includes the dead URL.

**Recommendation**: On the kiosk, share coordinates only, or pipe them into a chat message / GPS file. If a link is useful for companion devices on a LAN, make it configurable and label it as “copy coordinates” rather than “share”.

#### P1-9 · Two icon systems: Lucide + emoji + raw text

- Lucide is the documented icon set and is used widely.
- Emoji appear as product icons: `💬` empty state (`ConversationList.tsx:31`), `📎` attachment marker (`ConversationItem.tsx:30`), `🔄` refresh (`page.tsx:79`), `+` FAB (`page.tsx:113`).
- `StatusStrip` mixes custom text readouts with Lucide elsewhere.

**Impact**: Emoji rendering depends on system fonts/Noto Color Emoji. On a minimal Raspberry Pi image, they can render as tofu boxes; their visual weight and color do not match the rest of the UI.

**Recommendation**: Replace all product emoji with Lucide icons (`MessageSquare`, `Paperclip`, `RefreshCw`, `Plus`) and use icon+label buttons for actions. Keep emoji out of functional UI.

#### P1-10 · Viewport zoom is disabled for every deployment, including companion devices

All four layouts set `maximumScale: 1, userScalable: false` (`*/layout.tsx:8-14`). ADR-008 mandates this for kiosk mode, but the same code serves companion tablets/phones.

**Impact**: Low-vision users on companion devices cannot pinch-zoom (WCAG 1.4.4).

**Recommendation**: Apply the restrictive viewport only when `NEXT_PUBLIC_KIOSK=true` (or when `display-mode: standalone` on the kiosk), and allow zoom elsewhere. If kiosk-only is acceptable for now, document that companion PWA accessibility is deferred.

#### P1-11 · Hover is still the primary feedback in a touch product

Cards translate on hover (`AppCard.tsx:32`), rows change background on hover (`ConversationItem.tsx:38`), and numerous buttons only define `hover:` states. ADR-008 says “no hover-dependent UI; use `:active`”.

**Recommendation**: Add `active:`/`aria-pressed`/pressed-scale feedback to every tappable surface and treat hover as an enhancement. Ensure list rows have a visible pressed state and focus ring.

#### P1-12 · Typography tokens contradict actual usage

`base.ts:94-103` says 18 px body and 16 px minimum, with 14 px for “labels only”. In practice:
- `text-xs` is 14 px and is used for substantial secondary text (timestamps, descriptions, panel labels).
- `text-[10px]`/`text-[11px]` are used for readout labels and InfoList headings (`StatusStrip.tsx:34`, `InfoList.tsx:20,45`).
- `text-sm` is overridden to 16 px, which is good, but the team also reaches for `text-xs` to get “small”.

**Impact**: Small labels become hard to read at arm’s length on a 7-inch screen, especially in the field.

**Recommendation**: Raise the minimum UI text to 14 px only for non-essential metadata; use 16 px for labels that users must read (station, status, field names). Replace arbitrary `text-[10px]` with a named token (`text-2xs`) and limit its use to decorative/readout units.

---

### P2 — Medium

| ID | Finding | Evidence | Recommendation |
|---|---|---|---|
| P2-1 | `AppHeader.variant` is a dead prop; `brand` and `app` render the same. | `AppHeader.tsx:10,47` | Implement brand sizing/spacing or remove the prop. |
| P2-2 | Input surface inconsistency: shell uses `bg-gray-100`, others use `bg-background`. | `profile/page.tsx:19`, `UserFormDialog.tsx:38`, `SetPasswordDialog.tsx:26` vs `login/page.tsx:72`, `VfoDial.tsx:146` | One `Input` primitive using `bg-background` + `border` per layout conventions. |
| P2-3 | Locale is hardcoded in GPS UI and dates. | `GpsSidePanel.tsx:64` (`Intl.DateTimeFormat('en')`), `GpsSidePanel.tsx:172,187` (`Lat`/`Lon`), `TripsPanel.tsx:21`, `GpsFilesPanel.tsx:28` (`Intl.DateTimeFormat(undefined)`) | Use the active locale from `useLocale()` and `t()` keys for “Lat”/“Lon”. |
| P2-4 | Chat relative time is not localized. | `formatting.ts:55-57` returns literal `'now'`; `ConversationItem.tsx:48` calls `formatRelativeTime` without locale | Pass locale and add a `now` message key. |
| P2-5 | Dialogs are centered modals, not bottom sheets as ADR-008 specifies. | `ConfirmDialog.tsx:50`, `PasswordDialog.tsx:52`, `UserFormDialog.tsx:167` | On `sbitx`/portrait, anchor dialogs to the bottom with full width and thumb-reachable actions. |
| P2-6 | Full-height layouts use `min-h-screen` rather than dynamic viewport units. | `PageShell.tsx:24`, `layout.tsx` bodies | Use `min-h-dvh` (with `100vh` fallback) so companion browser chrome does not push controls off-screen; for the GPS map, use `h-dvh` with an internal scroll region. |
| P2-7 | Dark-mode logo uses a CSS invert/hue-rotate filter. | `apps/hermes-shell/src/app/globals.css:7-9` | Ship a proper light-on-dark logo asset; filters distort brand colors. |
| P2-8 | Dark background gradient does not match the token. | `PageShell.tsx:4-5` uses `dark:via-gray-950`/`to-gray-950` (`#030712`) while `--background` is `#0f172a`. | Use `dark:via-background dark:to-background` or add a dedicated `--background-elevated`. |
| P2-9 | No reduced-motion handling. | `LoadingSpinner.tsx:17,21`, `SosButton.tsx:40` (`animate-pulse`), `AppCard.tsx:32` (`hover:-translate-y-0.5`) | Add `motion-reduce:animate-none` / `motion-reduce:transition-none` and a global reduced-motion rule. |
| P2-10 | Conversation rows are not links and use nested interactive semantics. | `ConversationList.tsx:44-58` (`onClick` on `<li>`), `ConversationItem.tsx:34-38` (`role="button" tabIndex={0}` inside) | Render the row as a single `<Link>`; remove the inner `role="button"` and duplicate key handler. |
| P2-11 | Tooltips (`title`) carry important explanations on a touch device. | `BandModeBar.tsx:36` (digital read-only), `GpsSidePanel.tsx:215,239`, `GpsFilesPanel.tsx:189` | Make explanations visible text or an inline info badge; tooltips are inaccessible on touch. |
| P2-12 | Empty and loading states are inconsistent. | Chat uses emoji + text; GPS/radio use `LoadingSpinner`; lists use plain text. | Add an `EmptyState` primitive (icon, title, description, optional action) and use it everywhere. |
| P2-13 | Chat list FAB is absolutely positioned without a positioned ancestor and can cover the last row. | `hermes-chat-final/src/app/page.tsx:108`; `PageShell` has no `relative` | Use `fixed` with safe-area inset, and add bottom padding to the list. |
| P2-14 | Chat app has no bottom navigation despite ADR-008 recommending bottom tab bars for thumb reach. | Whole app | For the kiosk, a bottom tab bar (Chats / New / Radio info) would match the hardware guidance better than a top navbar-only pattern. |

---

### P3 — Minor

- `InfoList` uses array index keys (`InfoList.tsx:59`); fine for static lists but worth a stable key if items change.
- `Surface`’s `as` prop is typed to `'section' | 'div'`, excluding common `<article>`/`<aside>`.
- `AppHeader` subtitle uses `text-xs` (14 px) for station name; consider 16 px for the canonical station identifier.
- `AppCard` hover lift is decorative only; no `focus-visible` equivalent.
- `GpsStatusBadge` renders a bare `<LucideFileWarning />` at default 24 px inside a 14 px badge (`GpsSidePanel.tsx:217`), which can distort the pill height.
- `SearchInput` has no visible label, only a placeholder; add an `aria-label` or visually hidden label.
- `PasswordDialog` uses `autoComplete="current-password"` for both self-service and admin reset; admin reset should use `new-password`.
- `apps/hermes-chat/tailwind.config.ts` contains unresolved merge-conflict markers (`<<<<<<< HEAD`), even though it is a reference app. Clean or delete the PoC to avoid accidental use.

---

## 4. Screen-by-screen review

### 4.1 Shell — login

**Strengths**: centered auth layout, branded gradient, large logo, clear labels, 44 px fields and submit button, localized errors.

**Issues**:
- Primary button is white-on-orange-500 (2.8:1) — P0-3.
- Error banner is not announced — P1-7.
- The logo is a 112 px Tailwind box (`h-28 w-28`) using a PNG; no dark variant, no width/height attributes (layout shift on slow SD card).
- No “show password” affordance; on a touchscreen with an on-screen keyboard this increases typo risk.

### 4.2 Shell — app selector

**Strengths**: warm greeting, clear app cards, admin-only Users card, radio/user info available.

**Issues**:
- Primary navigation does not fit 800×480 — P0-5.
- Hero card duplicates `Surface` instead of using it — P1-6.
- App cards are large; at 800 px wide the 2-column grid wastes horizontal space that could show all apps at once.
- Radio/chat feature flags hide apps based on env; the empty grid has no explanation when a disabled app is expected.
- “Radio Information” and “User Information” are collapsed by default; good, but their 11 px headings are below the legibility target.

### 4.3 Shell — profile / users

**Strengths**: complete CRUD flows, field-level server errors, destructive confirmations, role gating, root-account protection.

**Issues**:
- Inputs use a different surface from the design conventions — P2-2.
- Field errors are visual-only, not associated with inputs — P1-7.
- Dialog set is inconsistent and not bottom-anchored — P1-6/P2-5.
- Users table becomes a long stacked card list at 800×480; the action buttons (44 px) are good, but each row is tall. Consider a compact row with an overflow menu.
- The “You” / “Root” / “Disabled” badges are 14 px text on tinted pills; contrast is generally okay, but badge styles are duplicated across files.

### 4.4 GPS

**Strengths**: immersive map, compact coordinates, copy-on-tap, cached-position indicator, fix-quality badges, SOS separated from routine controls, trip/file drawers with confirmations.

**Issues**:
- Side panel overflows in landscape — P0-4.
- `Lat`/`Lon`, fix time, and date formatting bypass locale — P2-3.
- Share action depends on the public internet — P1-8.
- Control icons rely on `title` for meaning; landscape labels appear only at ≥ some width via `hidden landscape:inline`, and portrait shows icon-only buttons with no visible labels. On a touch device, discoverability is weak.
- SOS is a floating pill on the map; it can overlap MapLibre attribution/zoom controls depending on map padding. Ensure a reserved safe zone.
- The side panel visually competes with the map: five stacked surfaces (user, coords, badges, info, controls) in a 288 px column. Consolidate into two groups.

### 4.5 Radio

**Strengths**: strong information hierarchy in `StatusStrip` (TX/RX, S-meter, SWR, power), clear active states, optimistic frequency updates, read-only/disconnected banners, protection reset confirmation, latch/hold PTT with Escape release.

**Issues**:
- PTT below the fold — P0-2.
- Mode chips are 36 px and digital modes are disabled with only a `title` explanation — P1-4/P2-11.
- Step chips are 32 px — P1-4.
- Frequency readout is excellent (`font-mono text-4xl tabular-nums`), but the unit label `MHz` is 14 px and low contrast.
- Profile selection uses a native `<select>`; on Chromium kiosk this opens a platform menu that may not be touch-optimized. Consider a segmented/list picker.
- Refresh is a small text button in the bottom-right with `text-xs`, visually demoted compared with other actions; okay as secondary, but its tap target is only 44 px by inline style.

### 4.6 Chat

**Strengths**: clean conversation rows, initials avatars, unread badges, relative timestamps, search, loading/empty/error states.

**Issues**:
- Dead-end navigation — P0-1.
- Emoji icons — P1-9.
- Rows are not links — P2-10.
- The FAB is a raw `+` character rather than a Lucide `Plus` icon, and has no pressed state — P1-9/P1-11.
- The app is visually a list screen only; message bubbles, delivery pipeline, attachments, encryption, and radio info from the architecture doc are not implemented, so the design system has not been exercised against the hardest chat surfaces (long text, RTL, file previews, delivery states).

---

## 5. Design-system assessment

### 5.1 Color

**Current**: two CSS variables + a large vocabulary of raw Tailwind colors. The orange brand is applied directly in ~100 class strings.

**Problems**:
- No semantic distinction between “brand”, “primary action”, “link”, “focus”, and “warning”.
- Light mode primary action fails contrast.
- `gray-400` is used for meaningful labels, not just decoration.
- Dark mode is generally healthier (orange-400/orange-500 on `#0f172a` pass), so the imbalance is specifically a light-theme problem.

**Proposed token set**:

```css
:root {
  --background: #e6e5e5;
  --foreground: #0f172a;
  --surface: #ffffff;
  --surface-muted: #f1f5f9;
  --border: #cbd5e1;
  --muted-foreground: #475569; /* 7.5:1 on white */
  --primary: #c2410c;          /* 5.18:1 with white */
  --primary-foreground: #ffffff;
  --focus-ring: #9a3412;       /* 7.3:1 on white */
  --success: #15803d;
  --warning: #b45309;
  --danger: #b91c1c;
}
```

Keep `orange-500` as `--brand` for decorative gradients/icons, but do not use it for text or primary buttons on light surfaces.

### 5.2 Typography

- Declared families are not loaded — P1-1.
- The scale is sensible (18 px body, 16 px `sm`), but `text-xs` = 14 px is overused for meaningful metadata, and arbitrary 10–11 px sizes bypass the scale — P1-12.
- Numeric readouts correctly use `font-mono tabular-nums`; extend that rule to all changing numbers (coordinates, frequencies, timers) to prevent layout jitter.
- Line heights are generous; good for field readability.

### 5.3 Spacing, radius, elevation

- Touch tokens exist but are bypassed (26 inline `minHeight`, 9 inline `minWidth` vs 7 token uses).
- Radius is consistently `rounded-2xl` for cards/dialogs and `rounded-lg`/`xl` for controls. This is coherent.
- Surface elevation is weak (`shadow-sm`) but appropriate for a matte 7-inch screen. Avoid adding more shadow; use borders.

### 5.4 Components

| Primitive | Status | Gap |
|---|---|---|
| `PageShell` | Good | `min-h-screen` vs dynamic viewport; dark gradient mismatch. |
| `PageContainer` | Good | Width scale is documented; `immersive` is GPS-only. |
| `AppHeader` / `AppNavbar` | Good | `variant` unused; no focus ring on controls. |
| `Surface` | Underused | 3 uses vs 8 hand-written equivalents. |
| `ConfirmDialog` | Good start | No `aria-labelledby`; centered, not bottom sheet; danger-only. |
| `PasswordDialog` | Weak | Inconsistent sizing; unnamed eye toggle; no error association. |
| `SearchInput` | Weak | No label; 40 px height. |
| `ErrorBanner` | Weak | No live-region semantics. |
| `LoadingSpinner` | Good | No `role="status"` on the main variant. |
| `BackLink` | Good | Correct token use and accessible name. |
| `AppCard` | Shell-local | Should become a shared `NavigationCard` if chat/radio need tiles. |
| `InfoList` | Shell-local | Duplicates card surface; 11 px headings. |
| `EmptyState` | Missing | Three apps hand-roll empty states. |
| `Button` / `IconButton` | Missing | 78 raw buttons with drifting styles. |
| `Dialog` base | Missing | Four dialog implementations. |
| `Input` / `Select` / `Field` | Missing | Duplicated classes in shell forms. |

**Recommendation**: Add the missing primitives to `@hermes/ui`, then migrate one app per commit. Do not attempt a single “big bang” restyle; the existing tests give you a safety net.

### 5.5 Iconography

- Lucide is the right choice: tree-shakeable, offline, consistent stroke.
- Emoji must be removed from functional UI — P1-9.
- Enforce icon sizes via a wrapper (`h-4 w-4`, `h-5 w-5`) rather than leaving default 24 px inside small badges.

### 5.6 Motion

- Only `animate-spin` and `animate-pulse` are used.
- No reduced-motion handling.
- Card hover lift is desktop-only decoration and does nothing on touch.
- Add a motion token (`--duration-fast: 120ms`, `--ease-out`) and `motion-reduce` fallbacks.

---

## 6. Accessibility checklist

| Criterion | Status | Notes |
|---|---|---|
| 1.4.3 Contrast (minimum) | ❌ | Primary buttons and orange text fail light mode — P0-3. |
| 1.4.4 Resize text / zoom | ❌ | `userScalable: false` on all deployments — P1-10. |
| 1.4.11 Non-text contrast | ❌ | Focus ring `orange-500` on `#e6e5e5` = 2.23:1. |
| 2.1.1 Keyboard | ⚠️ | Dialogs and forms are keyboard-usable, but many controls lack focus visibility. |
| 2.4.7 Focus visible | ❌ | Only 2 `focus-visible` usages — P1-3. |
| 2.5.5 Target size (AAA 44 px) | ❌ | Step/mode chips and icon toggles below 44 px — P1-4. |
| 2.5.8 Target size (AA 24 px) | ⚠️ | Most pass; password eye toggle is borderline and unnamed. |
| 3.3.1 Error identification | ⚠️ | Errors are textual but not always programmatically associated — P1-7. |
| 4.1.2 Name, role, value | ⚠️ | Icon-only eye button unnamed; conversation rows have nested roles. |
| 4.1.3 Status messages | ❌ | `ErrorBanner` and main spinner lack live-region semantics. |
| 2.3.3 Animation from interactions | ⚠️ | No reduced-motion handling — P2-9. |
| 1.3.1 Info and relationships | ⚠️ | Lists use `role="list"` correctly; some cards/rows are generic divs. |

**Priority a11y fixes**: contrast tokens, global focus-visible, 44 px controls, `role="alert"`/`role="status"`, dialog labelling, and real links for conversation rows.

---

## 7. Canonical viewport (800×480) analysis

The product is designed for a landscape 800×480 screen, but the layouts behave like responsive web pages that happen to compress, not like an appliance UI designed for that frame.

| Screen | Fits 800×480? | What breaks |
|---|---|---|
| Login | ✅ | Fits; logo + form are centered. |
| Shell dashboard | ❌ | Hero + card grid exceed 480 px; apps below the fold — P0-5. |
| Profile | ⚠️ | Scrolls; acceptable for a form, but actions fall below the fold. |
| Users | ⚠️ | Scrolls; long stacked rows. |
| GPS | ❌ | Side panel overflow in landscape — P0-4. |
| Radio | ❌ | PTT below the fold — P0-2. |
| Chat list | ✅ | List fits; FAB overlaps the last row. |

**Design rules to adopt for the sBitx frame**:
1. **One primary action per screen must be visible without scrolling** (PTT, SOS, send, login).
2. **Navigation must be reachable in the thumb zone** (bottom bar or bottom-anchored actions).
3. **No critical control inside a scrolling panel** on the map screen.
4. **Design at 800×480 first**, then scale up (`sm`/`md`/`lg` are enhancements, not the base).
5. **Reserve a 44 px safe margin** around edges for capacitive touch and map attribution.

Add a Playwright project with a fixed `800×480` viewport and screenshot assertions for these five rules. That is the single highest-leverage process change.

---

## 8. Offline / air-gap / PWA implications

| Issue | Impact | Recommendation |
|---|---|---|
| Google Fonts only in PoC; no self-hosted fonts | Brand font missing; using a CDN import in any built app would fail offline. | Self-host subsets; remove Google Fonts. |
| Missing `icon-512.png` | PWA install/launch icon broken. | Generate 512 px assets. |
| `start_url: "/"` in GPS/chat/radio manifests | Installed sub-app opens the shell. | Per-app `start_url`/`scope`. |
| Service workers disabled in 3 of 4 apps | “PWA for companion devices” not functional. | Add minimal SW or narrow the promise. |
| OSM share link | Dead action offline. | Copy coordinates or send via chat. |
| Emoji icons | Font-dependent glyphs may not render on a minimal image. | Lucide icons. |
| `theme_color`/`background_color` only in manifest | Browser chrome color can flash. | Add `themeColor` to the Next viewport export. |
| Map tiles | `brazil.pmtiles` is present; good. | Keep the tile-error overlay; it exists in i18n. |

---

## 9. Localization review

- **Coverage is good** in shell, radio, and GPS; chat’s message bundle is minimal but matches current scope.
- **Bypasses**:
  - `Lat`/`Lon` hardcoded (`GpsSidePanel.tsx:172,187`).
  - `Intl.DateTimeFormat('en')` for fix time (`GpsSidePanel.tsx:64`).
  - `Intl.DateTimeFormat(undefined)` for trips/files (`TripsPanel.tsx:21`, `GpsFilesPanel.tsx:28`) — uses the OS locale, which may differ from the app locale.
  - `formatRelativeTime` returns `'now'` and is called without a locale (`formatting.ts:55`, `ConversationItem.tsx:48`).
- **Pluralization**: `unreadCount` uses `{count}` without ICU plural forms; Portuguese and English both need singular/plural handling.
- **Text expansion**: Portuguese strings are often ~15–30% longer. Fixed-height pills and 2-column grids should be tested with `pt`; the radio mode labels and navbar may truncate.
- **Direction**: only en/pt, so RTL is not a concern.

**Recommendation**: Add an ESLint rule or test that fails on hardcoded user-visible strings in TSX (the architecture doc already lists `no-hardcoded-strings` as a standard). Add a locale-aware `useFormatters()` hook so apps stop constructing `Intl` objects locally.

---

## 10. Cross-app consistency matrix

| Concern | Shell | GPS | Radio | Chat | Consistent? |
|---|---|---|---|---|---|
| Page frame | `PageShell` | `PageShell` | `PageShell` | `PageShell` | ✅ |
| Navbar | `AppNavbar` | `AppNavbar` | `AppNavbar` | `AppNavbar` | ✅ |
| Card surface | hand-written | hand-written | `Surface` | hand-written | ❌ |
| Input surface | `bg-gray-100` | n/a | `bg-background` | n/a | ❌ |
| Primary button | orange-500 | orange-500 | orange-500 | orange-500 | ✅ (but contrast) |
| Danger button | red-600 | red-600 | red-600 | n/a | ✅ |
| Icon set | Lucide | Lucide | Lucide | Lucide + emoji | ❌ |
| Empty state | text only | text only | n/a | emoji + text | ❌ |
| Error banner | shared | shared | shared | shared | ✅ (semantics) |
| Dialog | shared + 3 local | local drawer | none | none | ❌ |
| Touch tokens | inline styles | inline styles | inline + tokens | raw classes | ❌ |
| Focus styles | inputs only | inputs only | inputs only | inputs only | ❌ |
| Locale handling | next-intl | mostly | next-intl | partial | ⚠️ |
| Dark mode | ✅ | ✅ + map tokens | ✅ | ✅ | ✅ |

---

## 11. Prioritized remediation plan

### Phase 1 — Field blockers (1–2 days)

1. **Fix chat dead ends** (P0-1): hide/disable the FAB and rows, or add minimal `/chat/[station]` and `/new-chat` routes.
2. **Make PTT fixed and always visible** (P0-2).
3. **Fix primary contrast** (P0-3): introduce `--primary`/`--primary-foreground`, switch buttons and orange text; re-measure.
4. **Rework GPS landscape panel** (P0-4): horizontal control row or bottom action bar.
5. **Compact the shell dashboard** (P0-5): three tiles in one row at 800 px, move info lists below.

### Phase 2 — System hardening (3–5 days)

6. **Add global focus-visible styles** and audit all 78 buttons (P1-3).
7. **Add `Button`, `IconButton`, `Input`, `Field`, `Dialog`, `EmptyState`** primitives (P1-6).
8. **Sweep touch targets to ≥44 px** and replace inline styles with tokens (P1-4).
9. **Add semantic tokens** (`surface`, `border`, `muted`, `focus`, status) and migrate (P1-5).
10. **Fix a11y semantics**: `role="alert"`, `role="status"`, `aria-describedby`, `aria-labelledby` (P1-7).
11. **Self-host fonts** (P1-1) and remove Google Fonts from the PoC.
12. **Ship a11y test**: axe-core in Vitest/Playwright on the four core screens.

### Phase 3 — Product polish (1 week)

13. Fix PWA manifests/icons/service workers (P1-2).
14. Replace emoji with Lucide icons (P1-9).
15. Replace external OSM share with an offline-safe action (P1-8).
16. Localize GPS labels/dates and chat relative time (P2-3/P2-4).
17. Bottom-sheet dialogs on sBitx (P2-5).
18. Dynamic viewport units and safe-area handling (P2-6).
19. Add reduced-motion support (P2-9).
20. Add the 800×480 Playwright screenshots and the five layout rules to CI.

---

## 12. Appendix — measurements

| Metric | Count |
|---|---:|
| TSX files reviewed | 95 |
| Inline `style={{ minHeight }}` | 26 |
| Inline `style={{ minWidth }}` | 9 |
| `min-h-touch` / `h-touch` / `w-touch` uses | 7 |
| `focus-visible` occurrences | 2 |
| `focus:ring` / `focus:border` / `focus:outline` occurrences | 14 |
| `<button>` elements | 78 |
| Direct `bg-white` occurrences | 23 |
| Hand-written surface recipe (`rounded-2xl border … bg-white/70`) | 8 |
| `Surface` component uses | 3 |
| `text-[10px]` / `text-[11px]` occurrences | 3 |
| Product emoji occurrences | 4 |
| Apps with a 512 px PWA icon | 0 of 4 |
| Apps with a registered service worker | 1 of 4 (`shell`) |

### Contrast reference (computed)

| Foreground | Background | Ratio |
|---|---|---:|
| `#ffffff` | `#f97316` (orange-500) | 2.80 |
| `#ffffff` | `#ea580c` (orange-600) | 3.56 |
| `#ffffff` | `#c2410c` (orange-700) | 5.18 |
| `#0f172a` | `#f97316` (orange-500) | 6.37 |
| `#ea580c` | `#e6e5e5` (background) | 2.83 |
| `#c2410c` | `#e6e5e5` (background) | 4.12 |
| `#9a3412` | `#e6e5e5` (background) | 5.81 |
| `#9ca3af` (gray-400) | `#ffffff` | 2.54 |
| `#4b5563` (gray-600) | `#ffffff` | 7.58 |
| `#0f172a` | `#e6e5e5` | 14.20 |
| `#e2e8f0` | `#0f172a` | 14.48 |
| `#f97316` | `#0f172a` | 6.37 |

---

## 13. Conclusion

HERMES has the ingredients of a strong appliance UI: a clear brand, a documented layout model, thoughtful offline behavior, and primitives that are starting to be shared. The gap is between **documented intent and enforced implementation**. Fix the five field blockers first, then make the token and primitive layer the only way to build UI. Add an 800×480 screenshot gate to CI so “designed for the sBitx” remains true after every change.
