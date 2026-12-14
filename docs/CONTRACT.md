# Skill Dashboard — design constraints

This file records only what the code cannot say for itself. Every other promise the
plugin used to make in prose is now a check: `scripts/check-contracts.mjs` verifies the
route set, the action set, the error-code/localization pairs, the diagnosis thresholds,
the coding-agent registry, the CSS token rules, and the READMEs' own claims.

## Transport

No generated Remote namespace is available to a plain-JS bundle, so the Client talks to
the Host over four exact HTTP routes with same-origin `fetch`. WebServer admits each route
before its handler runs (`auth` defaults to `required`), so the plugin does not re-check
the connection itself. The Client must never fetch a third-party host: both registries
send no CORS headers, so every registry call is proxied through the Host. (Checked.)

## Invocation policy

Model invocation is native frontmatter. The panel writes exactly one key,
`disable-model-invocation`, and preserves every other line byte-for-byte.
`user-invocable` is author-declared and read-only: it is absent from the Agent Skills
specification, only some hosts honour it, and rewriting it would claim a reach the panel
does not have. Deletion is the separate, universal, recoverable mechanism.

## Deletion is reversible by construction

`remove` moves the bundle into `$DSH_HOME/skill-dashboard/trash/<id>/`, writes the
manifest *before* unlinking aliases or dropping lock and provenance records, and restores
report per-record `restored` / `failed` / `absent`. A conflict at the original path is
reported, never overwritten; a failure to write the manifest moves the bundle back.
The invariant that matters: no path this call did not create is ever deleted recursively.

## Diagnosis is Host-only

The Client renders Host verdicts verbatim and never compares day counts itself. `keep` is
the one decision the Host cannot derive; it is voided by a later call. A skill is
"closed" only when both the model and the `/name` paths are off.

## UI constraints that are judgement, not checks

- Single-layer DSH-native styling: one stylesheet bound to `--dsw-*` / `--ds-*`, no
  separate theme provider, no Tailwind build step, no JSX.
- The preview and update overlays live in the page's own layer, never a native
  `<dialog>` / top layer: the Electron renderer fails to paint a top-layer dialog with a
  blurred backdrop and can leave the page stuck.
- The interface lifts every visible string from the dictionaries. Skill names and
  author-written descriptions are source data and are not translated.
- Desktop-first density: one-line descriptions with the full text in `title` and the
  preview overlay; a leaderboard rather than a card grid, because install counts are
  compared down a column.
