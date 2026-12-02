# Particles

`@timmo001/particles`: particle effects for three.js, published to npm and shared by Cardstock (timmo001/cardstock) and Overlay effects for Home Assistant (timmo001/ha-overlay-effects). Each app picks the effects it offers and gives them its own ids.

## Layout

- `src/define.ts`: what an effect is. Every length is in CSS pixels.
- `src/effects.ts`: every effect, by name, with its shape drawn on a 2D canvas.
- `src/particles.ts`: the renderer. A TSL compute pass moves the particles, drifting or bursting, and a `SpriteNodeMaterial` draws them. Apps in other units pass `scale`.
- `gallery/`: a page with every effect over light and dark backgrounds, for checking how they look. `mise run gallery` serves it in the foreground; `mise run gallery:build` writes one self-contained HTML file.

## Stack

- Bun and TypeScript, pinned with mise. Dependencies are pinned exactly, except `three`, a peer dependency left open from the release it was built against, as three's 0.x minors would otherwise each need a release here.
- Read the installed `three` source for the TSL and WebGPU API.
- Open each hand-written source file with a short header comment saying what it is.

## Checks

- `mise run check` builds, lints with the shared Oxlint rules, type-checks and checks formatting. `mise run format` writes formatting.
- `hk.pkl` is the pre-push hook: the shared Markdown, YAML, Actions and shell lints, plus Oxlint. Install it once with `hk install`.

## Rollout

- Changes go straight to `main`, with a short imperative commit subject.
- A release is a published GitHub release whose tag is the version, without a `v`. Bump `version` in `package.json` first. The Publish workflow publishes it to npm with trusted publishing.
- After a release, bump the package in Cardstock (`packages/card`) and in Overlay effects (`frontend`). A new effect needs adding to each app's own list of ids too.
