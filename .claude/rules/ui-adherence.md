---
paths:
  - "packages/ui/**"
  - "packages/theme/**"
  - "apps/mobile/src/**"
  - "apps/mobile/App.tsx"
  - "apps/web/app/**"
  - "apps/web/lib/**"
  - "apps/web/features/**"
---

# UI — theme only, compose don't invent, separate rendering from logic

## Visual values

- **No raw values and no inline style on a screen** (Biome `raw-colour*`, `raw-white*`,
  `screen-size*` hold the raw values, and `ui-type-radius*` a type size or a radius in
  `packages/ui`; review holds the inline style): a size or colour the
  tokens lack is added to `packages/theme/src/tokens/` first, in light and dark, with its contrast
  pair, never typed into the app.
- A chosen option is OneOhm's quiet choice, never the accent wash: a segment or a scope is the
  raised thumb on the sunken track (`SegmentedControl`) — `--surface-raised`, white in light and a
  step lighter than the track in dark; a chip, a filter pill or a stage is ink words
  inside an ink outline on the fill it had; a chosen row is the control fill. The ink pill is the
  sidebar's and a tooltip's alone. The logo gradient is spent once per screen — the hero's top line,
  a progress fill, the brand mark — and is never information.
- **Every colour works in light, dark and field mode** — how each platform reads it:
  `packages/theme/CLAUDE.md`.
- **Text is never smaller than 12px**; the 11px uppercase overline is the one exception. A size is a
  role of the short screen scale (`TYPE_ROLES`), never a size of its own; only a part drawn at a
  document's scale takes the document's roles (`DOCUMENT_TYPE`) — `packages/ui/CLAUDE.md`.
- **An icon-only control is an `IconButton`**; a `Button` always has words.
- **An icon replaces a word only where the glyph alone says the act** — edit (pencil), close,
  more (⋯), search, add, delete, call. A card's edit is a pencil `IconButton` in its top-right
  corner (`HeroPanel`'s `edit`), never a worded "Edit …" button inside it. An act no common glyph
  names (Assign, Mark won, Reopen, Disqualify), a screen's main act, and a choice between two acts
  keep their words. Every icon-only control still speaks its full act ("Edit details").

## A screen follows the approved language

The build follows the approved design or the sample the owner picked (`CLAUDE.md` §3) and the language of `CLAUDE.md` §10.
Never drop a part silently.
- A part whose feature is not built yet is a placeholder in its place that tells the user it is
  coming (a 3D card's cover: "3D preview coming soon"; a thumb too small for words keeps the
  design's glyph). The task that builds the feature replaces it.
- A mistake in the design (a broken rule, a missing state, a misfit) is fixed in the UI, never in
  the design, and named in the report (`CLAUDE.md` §3).

The app shell draws the top bar, nav and sidebar; the words come from the catalog.

## Compose from the primitives, don't re-answer them

Every component is built from `packages/ui/src/primitives/`. Two parts hold product law, not
style, and a component that re-implements either is a defect:

- **`Pressable` owns the 44px minimum touch target.** Never re-implement a pressable.
- **`StatusMark` owns "status is never carried by colour alone"** — always a label plus a Lucide
  mark (`components/StatusMark`, a component because it draws through `ShellGlyph`).

**Semantics go through `Pressable`:** a checkbox, radio, tab or menu row passes `accessibilityRole`
and `accessibilityState` to it; reaching for the platform pressable loses the 44px floor and focus
ring.

**State goes on the node that is the accessibility element**, never on a wrapper that holds
controls (Biome `folded-control`).

A surface the design system does not cover is COMPOSED from the existing vocabulary, never new
visuals. No user-visible English lives in `packages/ui` (`packages/ui/CLAUDE.md`).

## Traps no check sees

- **A control never renders smaller than it was designed.** A `width` or `height` with a smaller
  `min-width` or `min-height` in a flex row shrinks silently, and the touch check then measures the
  floor and passes. Wrap, or set `flex-shrink: 0`.
- **No container is drawn around content that is absent.** An optional icon, badge or slot renders
  its box only when it has something in it.
- **`white-space: nowrap` and `numberOfLines` belong on NUMBERS, never on caller text.** A number is
  one token and wrapping it is worse than any overflow; a translated string clips, and it holds in
  English and breaks in Hindi and Marathi.
- **`--text-tertiary` is the quiet role.** If a caller depends on reading it, it is
  `--text-secondary` — a state word, a count, a limit and a delivery channel are information.
- **A component never states a value it was not told** — a default that invents a limit, a size or
  a ceiling promises one thing while the caller refuses another.

## List page top

Every list page opens with `ListTop` (`packages/ui`), filled by its screen's logic: the summary as
the page's one `HeroPanel`, whose list when there is a choice, the search — its hint names what it
finds — with the filter beside it, then the quick chips in one row that scrolls, a chip with nothing
in it left out. In the narrow room the order is the filter sheet's first choice, so the search keeps
one circle, whose list is a switch across the width above the search, and a summary figure that
presses is a pill ending in a chevron; where the room is wide the order is a named menu beside the
filter's side panel. On the phone each row is its own card (`CardRows` `separate`).

## States, saves and focus — decided before the markup

The plan names them for each read and each action a screen has; the code builds
what the plan names (`F7-23` N5 and N10, `F7-43` items 2 and 3):

- **A read** draws loading, empty and failed. Failed says what happened and offers its retry; a
  part whose read is still out draws its loading, never nothing.
- **An action**, while it is out: its fields and acts are inert, every other way out waits for its
  answer, and a second press sends nothing. Its failure shows where the person acted, never
  swallowed and never only in another part.
- **A control that removes itself or swaps its card** when pressed — *Try again*, *Undo*,
  *Remove*, *Dismiss*, a toast's act — moves focus to where the person goes next: what replaced
  it, else its heading. Both halves do it, through the component's focus handle.

## Motion — calm, and never a dropped frame

What motion is for and its four floors are `F7-51`; which tool does which job is
`docs/engineering/03-tech-stack.md` §11, *Motion*. Motion lives in a `packages/ui` component: a
screen turns it on by a prop and never animates by hand, a move between screens is the
navigator's, and a 3D scene animates in its own code under the same floors. Build it so:

- **Durations and easings come from `theme.motion`** (web: `var(--dur-*)`, `var(--ease-*)`) — never a
  typed `ms` or a bezier (Biome `raw-motion`, `raw-motion-css`). A spring is a `SPRING` token:
  `Animated.spring` with it spread in on the phone, `var(--dur-spring-*) var(--ease-spring-*)` (the
  same spring sampled into `linear()`) on the web. `fade` is opacity alone and the one duration
  reduced motion keeps.
- **Animate only `transform` and `opacity`** (and a shader's uniforms). A width, height, top, left,
  margin or padding that animates lays the page out again on every frame. A colour may fade once,
  over one token's duration — on the phone on the JS driver, which alone can carry it — never in a
  loop.
- **On the phone all other motion runs on the UI thread** — `useNativeDriver: true`, or a Reanimated
  worklet. No `setState` per frame.
- **Reduced motion is read through one shared hook** in `packages/ui`, with a web and a phone half —
  never a new `AccessibilityInfo` or `matchMedia` call for it (Biome `reduced-motion-in-one-place`;
  a query held in a constant, review): it is
  `useReducedMotion` (`packages/ui/src/primitives/use-reduced-motion{,.native}.ts`). A one-shot CSS motion needs no
  hook: its duration tokens fall to `1ms` on their own. A CSS loop does — at `1ms` it spins a thousand times a
  second — unless the design system's `keyframes.css` gives it a reduced keyframe, as `hg-spin` has.
  With it on, the end state shows at once.
- **A loop stops** when its state ends, when its view leaves the screen and when the app or tab goes
  to the background (web: `IntersectionObserver`, `visibilitychange`; phone: screen blur, `AppState`).
  A loop that never stops also keeps Android from going idle, and every Android view-tree read then fails.
- **Calm ambient motion is the one loop that runs on**: the drifting light and solar
  grid behind a door or a page's top glow, and nothing else. It is `AmbientSky` and the door's
  `SolarSky` (its glints, clouds, stars and the energy on its wires): slow (cycles from
  `theme.motion`), transform, opacity or a shader's uniforms only, never carrying information, and
  it costs no frame on a mid-range Android emulator. It pauses off-screen and in the background and
  stops under reduced motion — which Android reports when the animator scale is 0, as CI's emulator
  sets it (`disable-animations: true`), so the phone flows still read a settled tree. A local
  Android check that reads the view tree sets that scale to 0 first.
- **Nothing waits on an animation.** Content renders at once; motion runs over what is already there.
  No `onAnimationEnd` gates a control or the data, and the rows of a list never arrive one by one.
- **Heavy motion loads late.** A shader, a motion library or a Lottie file loads lazily (`import()` /
  `next/dynamic`), never in a screen's first-load bundle; one live shader canvas per screen at most,
  with its still frame as the fallback when the GPU path is missing.
- **Lottie is `LottieMoment`, and only there.** Each file is original, tiny (under 30 KB, no
  raster), brand-coloured and plays once; it pauses off-screen and shows its last frame under
  reduced motion.

## Screens

Hindi and Marathi words are written once, in the catalog, when a screen's words are built. A word
another screen already shows is reused as it stands. A newly drafted line is listed in the PR body's
*Notes* for a native review. A frame drawn in another language is never a word source: it is a second copy.

Every word a screen shows comes from `@heliogrid/i18n`, as `packages/i18n/CLAUDE.md` says. No check
finds a bare English literal in an app's JSX.

## Presentation and logic live in different files

**Style never lives in a web component file** — it is `<Name>.css`; a phone screen's layout is its
`styles.ts` (`apps/mobile/CLAUDE.md`), and a `packages/ui` native half keeps its `StyleSheet` below
its markup. Three roles:
a **container** (`<Name>Screen.tsx`) composes what its pair's `packages/data` hook assembles and
calls no `domain` function (Biome plugin `screen-assembly`); a **presentational**
component takes props and returns markup, with no data access and no navigation; **logic** both
platforms need lives in a shared package — a view model per screen pair, declared and filled by
its `data` hook over `domain`'s pure builders (Law 11) — and an app's `use-<thing>.ts` is its platform adapter only (`apps/web/CLAUDE.md`,
`apps/mobile/CLAUDE.md`). A `.tsx` holding both a data-fetching effect chain and the markup it
feeds is a review finding.

## Where state lives

One change renders only the parts that show it, and no part ever shows or acts on an old value.

- **A value Undo, Redo, Back, Save, a delete or a change of job acts on** lives in the screen's
  `data` hook. Its moves read the newest state when they run (a reducer's `dispatch`, a store's
  `get`, or a ref written only where the state is set) and are made once (`useStableMoves`), so
  their identity never changes.
- **A value only one part shows, that nothing above acts on** — a menu open, a measured size, a
  finger's aim, a texture — lives in that part, in `useState`.
- **A value that changes on every move or frame** — a number in hand, a hover, a drag, a playing
  clock — stays in the one model the screen builds, so what a tap reads and what shows never
  disagree. The fields it moves are named once beside the model (the studio's
  `STUDIO_HELD_FIELDS`), and a part that does not show it takes the steady rest
  (`useSteadyStudio`) under `memo`. One commit ends the hold, and the same path that drops it on
  Undo, a delete or a job change drops it everywhere.
- **The view model hands each part its own slice**, the same object while nothing in it changed;
  a part never takes the whole screen's model.
- **No ref is written while rendering** (Biome plugin `render-ref-write`): a render React repeats or
  throws away would leave a value the screen never showed. A ref a listener or an effect reads is
  written in `useInsertionEffect`, which runs before every layout effect; one a handler reads may
  be written where the change is made. `useEffectEvent` is refused by the same plugin.

## Done means

The per-screen Definition of Done, `F7-43` (`docs/prd/foundations/F7-design-language.md`) — for a
component: at 375 and 1536, in Hindi, both halves on the one `<Name>.types.ts`.
