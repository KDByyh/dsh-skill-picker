# Changelog

## 0.2.1

- Fix the level options: the hint had landed in the radio's 16px grid column and wrapped one character per line. The three levels are now one compact row, with the active level's hint below it.
- Keep the panel inside the window: its height is capped to the space above the chip and the body scrolls, so options and the skill list no longer spill over the composer.
- Re-anchor the panel when the window is resized.

## 0.2.0

- Add the composer chip and panel for choosing detail level and described skills.
- Add `dsh.client`, the `./client` export, locale resources, and the icon so the browser half is distributed.
- Canonicalize working-directory keys across the Host route, snapshot filter, and store.
- Persist freezes by count instead of a 30-day TTL.
- Wait for the state file before serving the first route request.
- Add generated-client drift checks, packaging checks, and CI tests.

## 0.1.0

- Initial host-only implementation of per-directory preferences and per-session freezes.
