# ADR 0027: iOS design language and navigation

- **Status:** accepted
- **Scope:** the React client (`client/`). No backend, API or CSP change.
- **Note:** this record lives in this repository because the planning repository it was meant for was not reachable when the rework landed; move or mirror it there if you keep ADRs elsewhere.

## Context

The client was dark-only (a blue/purple gradient with hex values scattered through components), had four or five tabs with an arbitrary Settings/Account split, one long Dashboard that mixed every linked person's timeline with todos, notes, entries, weight and the plan, inline editing in lists, no navigation stack and no page titles.

The goal is a PWA that feels like a native iOS app: minimal, large titles, grouped lists, sheets, and the best interaction quality a PWA can reach for reasonable effort.

## Decisions

| Topic | Decision |
|---|---|
| Theme | Light and dark follow `prefers-color-scheme`, using iOS semantic colors. The dark page is true black. |
| Tint | Forest: `#25643D` (light) and `#5FC184` (dark). Nothing of the old brand is kept. |
| Material | iOS 26 Liquid Glass on **chrome only**, with an opaque fallback and a budget (below). |
| Tabs | **Today · Trends · Settings.** No Sharing tab, no person switcher. |
| Linked people | Settings › Linked accounts › person opens that person's **read-only day**, with its own date navigation. Requests, invite, label and sharing switches live there too. |
| Entry editing | List rows are read-only. Tapping opens the entry page; swipe-left (touch) and right-click / long-press (context menu) delete with Undo. |
| Wide screens (≥ 1024px) | A translucent sidebar with the same three sections, a readable content column, and sheets as centered form sheets. |
| Delivery | One shippable branch with green CI at each commit boundary (see Consequences). |

### Glass on chrome only

`.material-chrome` (blur ≤ 20px, saturation 180%) is used by the tab bar, the nav bar while the page is scrolled, the toast and the basket bar: at most four blurred surfaces on screen. Cells, rows, sheets and alerts are opaque — a blurred list is slower and harder to read, and blur over blur is both. The material has four opaque fallbacks: `prefers-reduced-transparency`, `prefers-contrast: more`, no `backdrop-filter` support, and a user switch (Settings › Display, `data-transparency="reduced"`) that Safari needs because it has no media query for it. A **frame probe** (`lib/transparency.ts`) measures real scrolling once: if the 95th percentile of frame gaps is over 24ms across at least 90 frames it switches transparency off and remembers it; an explicit user choice in either direction is never overridden.

### Type

The system font stack and the iOS text scale as named utilities (`text-large-title` … `text-caption2`), so Dynamic Type-style sizing is one place. Inputs are ≥ 16px (Safari zooms smaller ones on focus); touch targets are ≥ 44px. The calorie field keeps `inputmode="tel"`.

### An app-level navigation stack

A child route is a **pushed layer over its still-mounted parent**. `Page` renders a `StackOutlet`; each layer is a `StackLayer` portaled into the shell's `#stack-root` with a depth-based z-index, and the page below goes `inert`. Because the parent stays mounted it keeps its scroll position and state, and Back is a real transition rather than a re-render. The interactive edge-swipe back is enabled only in the **installed (standalone), touch** case: in a browser tab the system gesture already exists and the two would fight. Tabs are roots: switching keeps each tab's scroll position; re-tapping resets it.

SPA paths must never equal a server GET path (`/settings/nutrition`, `/settings/linked`, not `/settings/macros` or `/settings/link`), because a hard reload sends the path to the Go router first. `e2e/routes.spec.ts` deep-loads every SPA path; the Vite dev proxy matches anchored patterns for the same reason. Retired paths (`/dashboard`, `/plan`, `/account`, `/admin`, `/delete`, `/entries/:id`) redirect through `LEGACY_REDIRECTS`.

### Entry editing lives on the entry page

A row in the list shows an entry; it does not edit it. The entry page edits the name, time and amounts in `CommitFieldRow`s (commit on blur or Enter) and manages components. Deleting is always available there as a visible button; swipe and context menu are shortcuts, never the only path, and are absent on a linked person's day.

### Add sheet and basket

Add food is one sheet with pages (manual, search, favorites, scan/photo) and a **basket**: pick several foods, adjust quantities, Log once. A favorite is still a *Direkteintrag* (a saved set of numbers), not yet a recipe; the basket line carries its quantity stepper. Recipes are a separate decision.

### Day part is derived on the client

Frühstück / Mittag / Snack / Abend / Spät is computed in `lib/dayPart.ts` from the entry's local `HH:MM` in the creator's timezone. It is derived, not stored, so the boundaries can change without a migration.

### German glossary

Eintrag, Favoriten, erfassen, Direkteintrag. A vitest guard fails on the retired words (`docs/i18n.md`).

## Alternatives considered

- **Keep the dark brand and add a light theme.** Rejected: the brand was the source of the hard-coded colors; a clean token set and a new identity were cheaper than a second theme over it.
- **Four tabs, or a Sharing tab.** Rejected: sharing is a relationship setting, not a daily destination; the person switcher was the Dashboard's main source of complexity.
- **Avatar-menu Settings.** Rejected: Settings is used weekly, not occasionally; a tab is honest.
- **A person switcher on Today.** Rejected for the same reason; a linked person's day is a place you go, not a mode you toggle.
- **Glass everywhere.** Rejected: it fails the "only if performant and snappy" condition and the contrast budget.
- **The View Transitions API for pushes.** Rejected: uneven support, and it cannot do the interactive edge swipe.
- **A native app.** Out of scope; see ADR 0001.

## Consequences

- One look to maintain, tested by `noHardcodedColors.test.ts`, the contrast test over the token pairs, and the light/dark matrix in `docs/manual-test-checklist.md`.
- WebKit gets its own smoke project (`ios-smoke`), because Chromium cannot prove a blurred tab bar or a safe-area bug.
- The work shipped as one branch and one pull request rather than one pull request per phase; the phases are still separate commits that each build and pass the client checks.
- Some legacy section components (email, password, two-factor, passkeys, macros, AI, API tokens, report) are kept as the content of their new pages rather than rewritten as list rows; they use the token aliases (`Card`, `Input`, `Alert`) and can move to list primitives one at a time.
