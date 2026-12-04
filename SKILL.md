---
name: kiro-wrapped
description: Use when someone says "kiro wrapped", "/kiro-wrapped", "my year with Kiro", or asks for a Spotify Wrapped style recap of how they used Kiro. Reads local Kiro history on this computer and builds a story page with a shareable summary card. Nothing is uploaded.
argument-hint: [--year 2026] [--name Alex]
---

# Kiro Wrapped

Builds a story page from local Kiro history (`~/.kiro/sessions` and older IDE `.chat` files). Everything runs on this computer.

## Run it

1. Check Node is 18 or newer: `node --version`.
2. Build the page. `--kiro` is required.

   ```bash
   node "<this skill folder>/scripts/wrapped.mjs" --kiro
   ```

   Other arguments: `--name`, `--year`, `--out <dir>` (default `~/kiro-wrapped/`), `--no-open`.
3. Read `kiro-wrapped-<year>.json` next to the page, give a short teaser without spoiling the reveals, then give the page path.

## Notes

- No token counts, so there are no value or top-percent slides.
- The page shows the first prompt and project names. Only the share card is safe to post.
