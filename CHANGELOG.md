# Changelog

## 0.5.0

- Replace the stacked bilingual row with a ~38px compact row: the checkbox selects, the rest of the row is a disclosure button that expands the details, so reading a description can no longer change the selection.
- Each row keeps its own expansion state, so filtering the list out, closing the panel or switching Session collapses it again without a global state array.
- Add the optional `descriptionZh` field to `skills-zh.json`: the details region prefers the full Chinese translation, otherwise shows the summary explicitly labelled as a summary plus the author's original description, and says so when neither exists. The search now matches the translation too.
- Fill in Chinese names, summaries and full translations for every skill installed in this profile: the memory, office and Univer families in addition to the existing entries.

## 0.4.0

- Show a Chinese short name plus the original skill name and a one-line summary in the panel, driven by `skills-zh.json`. The dictionary is a build input embedded into `client.js`; it never changes which skills are described.
- Group skills into always-visible extension skills and a collapsible low-level group. Exact groups in the dictionary win over the (empty) prefix list; unknown skills stay user-facing.
- Search now matches the Chinese title, summary, aliases, original name and original description, including rows inside the collapsed group.
- Keep the collapsed group out of the tab order with `inert` and announce how many low-level skills match while it is closed.

## 0.3.0

- Rebuild the panel on a namespaced stylesheet (`PANEL_CSS`) mounted with the panel: segmented level control, fixed header and footer, list-only scrolling, and a compact mode for short windows.
- Remove the inline panel style objects and the literal colour fallbacks; the panel and chip now use only DSH theme tokens.
- Keep one row per skill with an ellipsised name and a description pill, so long names no longer squeeze the pill out.
- Keep a failed save's retry affordance when the panel is closed and reopened, and drop a quiet reload that would overwrite an edit made while it was in flight.
- Widen the panel to 400x600 and use the free space as-is instead of forcing a 120px floor that could push it past the viewport edge.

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
