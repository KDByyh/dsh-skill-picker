# Changelog

## 0.2.0

- Add the composer chip and panel for choosing detail level and described skills.
- Add `dsh.client`, the `./client` export, locale resources, and the icon so the browser half is distributed.
- Canonicalize working-directory keys across the Host route, snapshot filter, and store.
- Persist freezes by count instead of a 30-day TTL.
- Wait for the state file before serving the first route request.
- Add generated-client drift checks, packaging checks, and CI tests.

## 0.1.0

- Initial host-only implementation of per-directory preferences and per-session freezes.
