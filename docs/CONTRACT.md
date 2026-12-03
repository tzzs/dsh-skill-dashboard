# Skill Dashboard — build contract

Long-lived DSH plugin bundle that adds a **Skill dashboard** entry to the DSH Web UI left
rail (`sidebar.panellist`, beside the shipped Plugins and Automation-tasks entries) and a
full central panel (`main`, key `skill-dashboard`).

Everything below is decided; builders implement it and do not renegotiate it. If something
here is impossible, report it to the Lead instead of silently deviating.

## 1. Package layout and file ownership

Bundle root: `E:\workspaces\dsh-skills-dashboard\skill-dashboard\`

| File | Owner | Notes |
|:--|:--|:--|
| `package.json` | Lead | manifest, `dsh.bundle.patch` + `dsh.client` |
| `cordis.patch.yml` | Lead | inserts the Host row |
| `index.js` | **host-builder** | Host half: catalog reads/writes, usage store, registry install, HTTP routes |
| `client.js` | **ui-builder** | Client half: sidebar icon + main panel |
| `locale/en.json` | **ui-builder** | `meta.title` / `meta.description` + all UI strings |
| `locale/zh.json` | **ui-builder** | same keys, Chinese |
| `icon.svg` | **ui-builder** | original artwork, 64×64 viewBox, ≤256 KiB |
| `docs/*` | researchers / Lead | not shipped |

Package name: `@tanzz/dsh-skill-dashboard`. Client factory id must equal the package name.

## 2. Runtime environment facts (verified)

- Installed DSH: `<install>/resources/app.asar/dsh`. Sidebar panel ids
  already taken: `plugins` (order 0), `schedules` (order 10). Use a fresh id.
- User skills live in `$DSH_AGENTS_HOME/skills/<name>/SKILL.md` (source label
  `user-agents`, usually `~/.agents/skills`) and optionally `$DSH_HOME/skills`
  (`user-dsh`). Project roots: `<projectRoot>/.dsh/skills`, `<projectRoot>/.agents/skills`.
  Bundled skills resolve from inside `app.asar` (read-only). A skill is either
  `<root>/<name>/SKILL.md` or a flat `<root>/<name>.md`; discovery is one level deep.
- **Model invocation is native frontmatter.** `disable-model-invocation: true` keeps a skill out
  of the model catalog and out of the `skill` loader tool. It is the **only** invocation key the
  dashboard writes. `user-invocable: false` keeps a skill out of `/name` commands, but is
  **read-only** here: it is absent from the Agent Skills specification, only a few hosts honour
  it, and the panel reports an author's declaration instead of rewriting it. `set-invocation`
  rejects a `userInvocable` field. Deletion is a separate, universal mechanism: it moves the
  bundle out of every agent root that can read it and into a recoverable Trash entry.
- Host services available for `ctx.get(...)`: `skills`, `agentPresets`, `agents`, `tools`,
  `webServer`, `connection`, `fs`, `session`, `sessions`.
- `skills.list({ scope?, cwd? })` returns `SkillSummary[]`:
  `{ name, description, whenToUse?, invocation:{modelInvocable,userInvocable}, source,
     provider, path?, resourceBase?, rank? }`.
- `agentPresets.list()` → presets with `id` (and a title-ish field); `agentPresets.acquireScope(id)`
  → `{ key } & AsyncDisposable`; pass `key` as `skills.list({ scope: key })`.
- Tool usage is observable on the Host event `'tools/result'(exec, result)` where
  `exec.name` is the tool name, `exec.arguments` is the parsed input object, and
  `exec.agent?.id` is the calling SessionId (map it to a preset with
  `agentPresets.presetForSession(session)` if that resolves; otherwise record the SessionId).
  A skill load is `exec.name === 'skill'` with `exec.arguments.name === '<skill name>'`
  and a non-error result. `'skills/change'()` fires when the catalog changed.

## 3. Transport: Client ⇄ Host

No generated Remote namespace is available to a plain-JS bundle. Use **exact HTTP routes on
the Host** plus same-origin `fetch` from the Client — the pattern proven by the installed
`dsh-idle-power` plugin (`<profile>/node_modules/dsh-idle-power/`).

Host: `ctx.effect(() => ctx.webServer.register({ kind: 'exact', path: '/skill-dashboard/state', handler }), label)`
and the same for the other two paths. Every handler starts with the trust fence:

```js
function rejected (req, res) {
  const connection = ctx.get('connection')
  const rejection = connection === undefined ? undefined : connection.requestRejection(req)
  if (rejection === undefined) return false
  res.statusCode = rejection
  res.end()
  return true
}
```

Client: `fetch('skill-dashboard/state')` — a **relative** path, no leading slash.

Read `dsh-idle-power/index.js` and `client.js` for the surrounding mechanics (bounded body
read, `sendJson`, JSON content-type check, 10 s fetch abort). Do not copy its power-management
logic.

## 4. Host HTTP API (exact)

All responses are `application/json`. Failures use a nonzero HTTP status and
`{ ok: false, code: string, message: string }`.

### `GET /skill-dashboard/state`

```jsonc
{
  "ok": true,
  "generatedAt": 1763000000000,
  "agents": [
    { "id": "default", "title": "Default", "description": "...", "isDefault": true }
  ],
  "runtimes": [
    { "id": "claude-code", "title": "Claude Code", "skillCount": 1 },
    { "id": "dsh", "title": "DSH", "skillCount": 42 }
  ],
  "skills": [
    {
      "name": "code-review",
      "description": "…",
      "whenToUse": "…",                     // optional
      "source": "user-agents",              // SkillSummary.source verbatim
      "provider": "filesystem",
      "path": "C:\\Users\\you\\.agents\\skills\\code-review\\SKILL.md",
      "dir": "C:\\Users\\you\\.agents\\skills\\code-review",  // null for flat .md skills
      "agents": ["default"],                // agent ids whose catalog resolves this skill
      "runtimes": ["claude-code", "dsh"],   // coding agents that read this skill
      "modelInvocable": false,              // resolved: false if disabled for the model
      "userInvocable": true,
      "writable": true,                     // dashboard may edit this file
      "usage": {
        "count": 12,
        "sessions": 4,
        "lastUsedAt": 1763000000000,        // null when never used
        "days": [0,1,0,3,0,0,2,0,0,5,0,1,0,0]   // 14 buckets, oldest → today
      }
    }
  ],
  "trash": [
    { "id": "demo-skill-20261128T051234-ab12", "name": "demo-skill",
      "target": "C:\\Users\\you\\.agents\\skills\\demo-skill",
      "deletedAt": 1796000000000, "kind": "directory", "mirrors": 1 }
  ],
  "usage": {
    "totalCount": 42,
    "activeSkills": 9,
    "dayBuckets": [{ "date": "2026-11-04", "count": 3 }],   // 14 entries, oldest → today
    "recent": [{ "name": "code-review", "at": 1763000000000, "agentId": "default" }], // newest first, max 20
    "retentionDays": 60,
    "history": [{ "date": "2026-09-20", "count": 0 }], // 60 entries, oldest → today
    "skillUsage": [{ "name": "code-review", "count": 12, "byModel": 10, "byUser": 2,
      "lastUsedAt": 1763000000000,
      "dayBuckets": [{ "date": "2026-09-20", "count": 0 }] }] // 60 entries per recorded name, including names outside catalog
  },
  "sources": [
    { "id": "skills-sh", "title": "skills.sh", "status": "ready", "note": null },
    { "id": "tencent",  "title": "腾讯 Skill 源", "status": "ready", "note": null }
  ],
  "updates": {
    "checkedAt": 1796000000000,
    "available": [
      { "name": "code-review", "changedPaths": ["SKILL.md"], "checkedAt": 1796000000000 }
    ]
  }
}
```

Rules:
- `skills` is the union over all agents by `name`; per-agent differences collapse into
  `agents`, and a name wins the summary of its highest-ranked resolution.
- `agents` is the DSH **preset** dimension and stays as it was: usage records are keyed by
  preset, and the bundled catalog comes from the preset-scoped reads.
- `runtimes` is the independent **coding agent** dimension: the real agents (Claude Code,
  Codex, Cursor, …) that read skill directories on this machine, detected from their own
  skill roots. Only agents with at least one skill are listed, in registry order, `dsh`
  last. The registry mirrors `vercel-labs/skills/src/agents.ts`.
- `skills[].runtimes` lists the agents that read that skill and always contains `dsh`. A
  universal agent (one that reads the canonical `.agents/skills` roots) sees a skill whose
  resolved directory lies inside a canonical root; a non-universal agent only sees a skill
  that resolves to an entry of its own root. Every path is resolved first, so a broken
  junction claims nothing. A flat `.md` skill is never claimed by a non-universal agent.
- The detection is cached for 30 seconds and invalidated together with the state cache.
- `writable` is true only when `path` is a real file outside the DSH installation, i.e.
  reachable and not under `app.asar`.
- Sort by `usage.count` desc, then `name` asc.
- Existing 14-day `skills[].usage.days` / `usage.dayBuckets` remain compatible.
  `usage.history` and `usage.skillUsage[].dayBuckets` expose 60 dated daily totals.
  These use Host-local date keys; the Client selects inclusive bounds without UTC shifts.
  Per-period counts use these buckets, not `recent` (max 20) or all-time counters.
  Cumulative `count`/`byModel`/`byUser` survive pruning; historical per-day channel splits
  were not recorded and must not be inferred. A current catalog name with no stored record
  is shown as zero-use; historical names outside the catalog retain their recorded usage.
- `updates` is the last update-check result: `checkedAt` is the oldest record among tracked
  skills, 0 while any tracked skill has no record, so an interrupted walk resumes on the next
  mount. `available` lists only names still in `skills`, sorted by name; `changedPaths` are the
  fetched relative paths whose bytes differ from the local skill directory. The block is absent
  on an older Host; the Client then renders no update affordance and starts no check.
- `sources` lists only the registries Discover can search, so it stays skills.sh and Tencent.
  A source without a `search` method (the well-known archive locator) is followed from a recorded
  reference and never offered for browsing.

### `POST /skill-dashboard/action`

Body: `{ "action": "<name>", ... }`, `content-type: application/json`.

| action | body | success result |
|:--|:--|:--|
| `set-invocation` | `{ path, modelInvocable: boolean }` | `{ ok: true, skill: <state.skills entry> }` |
| `remove` | `{ name, path }` | `{ ok: true, removed: ["<abs path or dir>"], trash: { id, name, path, mirrors } }` |
| `restore` | `{ id }` | `{ ok: true, name, restored: ["<abs path>"], mirrors: { restored, failed }, metadata: { lock, installed } }` |
| `install` | `{ ref, source?, name? }` | `{ ok: true, name, path }` |
| `update` | `{ name, path?, ref? }` | `{ ok: true, name, path, changed: boolean }` |
| `check-updates` | `{ cursor?, limit?, refresh? }` | `{ ok: true, total, cursor, nextCursor, done, checked: [{ name, available, changedPaths, error? }], checkedAt }` |
| `refresh` | `{}` | `{ ok: true, generatedAt }` |
| `keep` | `{ name, keep: boolean }` | `{ ok: true, name, keptAt }` |
| `cleanup` | `{ mode: "disable" \| "remove", targets: [{ name, path }] }` | `{ ok: true, mode, succeeded, failed, results: [{ name, ok, code?, message? }] }` |

`keep` writes or clears the one diagnosis decision the Host cannot derive, and is idempotent.
`cleanup` is a closed loop over the existing `set-invocation` (mode `disable` turns off the model
path only) / `remove` handlers: sequential, at
most 100 targets, always HTTP 200 for a well-formed request with one result per target, so a
read-only row degrades instead of failing the batch. A malformed request returns 400. Neither
action adds a route.

`ref` is one canonical reference, parsed once by `parseRef` (exported, pure): `<slug>` for Tencent
SkillHub and `<owner>/<repo>[@<rev>][#<path>]` for a GitHub source. `owner/repo/path/segments` is a
subpath; `.git`, a trailing `/`, and a trailing `/SKILL.md` are dropped; and
`https://github.com/<owner>/<repo>[/tree/<rev>[/<path>]]` or `/blob/<rev>/…/SKILL.md` (with optional
`http(s)://`, `www.`, or a bare `github.com/` prefix) parse to the same canonical form. A public
`https://` URL whose path ends in `.tar.gz` is a `well-known` reference: the URL is its own
canonical form and is both the fetch address and the stored record, so no name, revision, or path
is derived from it. A single-label host, `localhost`, or an address literal is refused, because
that URL is fetched on a check without a user gesture. A canonical
`ref` is a fixed point of `parseRef`. `install` derives the source from `ref`; an explicit `source`
that disagrees is 400 `bad-request`, and a `name` hint that contradicts the fetched `SKILL.md` name
is 422 `invalid-skill` (the skill identity is the declared name; a contradicting hint would create a
folder the catalog cannot name). `update` without a stored origin needs `ref` (the one-time link
gesture) and may carry `path`, the catalog skill file the row holds, so a skill outside the default
install root is reachable. Every update reads the source now: it bypasses the payload, tree and
commit caches an install may populate. `changed` is a byte comparison only.
New 409 codes: `name-mismatch` (a link or re-point whose source declares another skill, or a clicked
row whose file declares another name or no name), `subpath-required` (the repository holds several
skills and the reference names none), `flat-skill` (a flat `<name>.md` cannot be updated in place).

`update` falls back, in order, to `installed.json`, the skill's `.skill-source.json`, and the skills
CLI's `<agentsHome>/.skill-lock.json`. A lock entry supplies a reference only when the catalog
skill's directory is exactly `<installRoot>/<name>`. The lock key is the installed name, so the
recorded folder may differ from it, and one entry may share a folder with another. For a GitHub
entry (`sourceType` absent or `github`) `source` must be `owner/repo` and `skillPath` must end in
`SKILL.md` with no `.`, `..`, or empty segment; the derived folder is the prefix before
`/SKILL.md`, and the ref is `owner/repo` or `owner/repo#<folder>`. For a `well-known` entry the
recorded `sourceUrl` must parse as an archive reference, and the ref is that URL. A lock entry
that names a genuinely different skill still maps, and the fetched `SKILL.md` name is what
refuses its update with `name-mismatch`. Reading the lock writes nothing; its parse is reused for
5 s and revalidated by mtime.

`check-updates` is a read-only comparison over the tracked skills (`state.skills` entries with a
non-null `installed` and a resolved directory), sorted by name. One call covers
`[cursor, cursor + limit)` with `limit` defaulting to 4 and capped at 8. A per-skill cached result
younger than 6 h is reused unless `refresh: true`; otherwise the Host resolves the stored ref,
fetches the source, and compares the fetched files with the local directory through the same
helper `update` uses. A per-skill failure records `{ error: code }` in that row and never fails the
action. `done` becomes true when `nextCursor` reaches `total`. Checking writes no skill file and no
provenance; it only records the result and drops the merged-state cache so the next `GET` carries
it. A check run refreshes each repository tree once per chunk and keys the per-skill payloads by
that tree revision, so a moved branch is never compared against old bytes; `refresh: true` re-reads
the payloads as well. A source without a `warm` method (the well-known archive locator) spends no
warm request; its per-skill archive download is cached by URL for ten minutes, and `refresh`
bypasses that cache.

`set-invocation` rewrites only `disable-model-invocation` in the existing `SKILL.md`
(or flat `<name>.md`), preserving every other line byte-for-byte, including an author's
`user-invocable` line; when the key returns to the harness default it removes that line. A body
carrying `userInvocable` is refused with 400 `bad-request`: that field is read-only transport,
and silently ignoring it would be a lie about what the panel can change.

`remove` is the universal, reversible deletion: after verifying the resolved path is inside a
known writable skill root, it (1) moves the bundle to `$DSH_HOME/skill-dashboard/trash/<id>/`,
(2) writes `manifest.json` beside it with the original path, kind, timestamp, aliases, lock entry
and provenance record, (3) unlinks every symlink or junction in a known agent root that resolves
to *that exact bundle* (a real directory copy is another skill and is never touched; a bundle
that is itself a link is moved by renaming it or copying its contents and unlinking the link,
never by deleting through it), and (4) drops the matching `$DSH_AGENTS_HOME/.skill-lock.json`
entry and the plugin's `installed.json` record. The manifest is written before steps 3–4, so a
crash later still leaves a restorable entry; if the manifest cannot be written the bundle is
moved back and the request fails.

`restore` takes one trash id (one path segment, `^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$`, no `..`),
reads its manifest, and refuses when the entry is gone (404 `not-found`), unreadable
(422 `unreadable-manifest`), the original root is no longer writable (403 `read-only`), or
something already occupies the original path (409 `conflict`). Otherwise it moves the bundle
back, rebuilds the recorded aliases (`failed` counts a link that could not be recreated, which
does not fail the restore), restores the lock entry and the provenance record, and removes the
trash entry. Nothing is ever overwritten or guessed: the publish step reports `conflict` instead of
letting a rename failure fall through to a recursive delete of a directory this call did not
create, and `metadata` says per record whether it was `restored`, `failed`, or `absent` so a
partial restore is never reported as complete.

Refuse `install`/`update`/`remove` for `writable: false` with `code: 'read-only'`.

### `POST /skill-dashboard/discover`

Body: `{ "source": "skills-sh" | "tencent", "query": string, "limit"?: number }`.

Only a source with a `search` method is accepted, so the well-known archive locator answers
400 `unknown-source` here even though `update` and `check-updates` use it.

```jsonc
{ "ok": true, "source": "skills-sh", "items": [
  { "id": "owner/repo/skill", "ref": "owner/repo", "name": "skill", "description": "…",
    "source": "skills-sh", "version": "1.2.0", "updatedAt": "2026-10-01",
    "url": "https://github.com/…", "installed": false }
] }
```

Network failures return `{ ok: false, code: 'source-unavailable', message }` with
HTTP 502; the Client shows the message and offers the other source. Never let a slow
external request hang the route: bound it (~10 s) and honour the request abort signal.

### `POST /skill-dashboard/preview`

Installed body: `{ "path": "<exact catalog skill path>", "file"?: "references/guide.md" }`.
Online body: `{ "source": "skills-sh" | "tencent", "ref": string, "name"?: string, "file"?: string }`.
`ref` uses the same canonical grammar as `install`, so a GitHub subpath previews as
`skills-sh` with `owner/repo@rev#path`; `name` is required only when the reference names no path.
Only the two browsing sources carry a preview adapter, so a `well-known` archive reference is
refused here with 400 `bad-request`.
The omitted file defaults to `SKILL.md`, or the flat skill filename. Both body forms also
accept `fileOnly?: boolean` and `refresh?: boolean`. `fileOnly:true` returns `ok`, `skill`,
and `file` while omitting `files`/`truncatedFiles`; the Client merges its prior listing.
`refresh:true` bypasses preview caches and requests fresh metadata/content.

```jsonc
{
  "ok": true,
  "skill": { "name": "demo", "description": "…", "source": "custom", "path": "…/SKILL.md", "version": null, "readonly": false, "agents": ["default"], "runtimes": ["dsh"] },
  "files": [{ "path": "SKILL.md", "size": 350, "kind": "text" }],
  "file": { "path": "SKILL.md", "size": 350, "kind": "text", "content": "…", "truncated": false },
  "truncatedFiles": false
}
```

`kind` is `text`, `binary`, or `unavailable`; non-text content is `null`.
Preview is read-only and never stages, installs or executes content. Same trust, method,
JSON and request-abort fences as other routes. Local paths must exactly match the current
merged catalog; file paths must be safe relative paths. Flat skills never expose siblings.
Directory previews exclude symlinks and VCS/dependency/cache folders; limit 200 files,
2,000 scanned entries and six nested levels. Read at most 128 KiB of UTF-8 per selected file.
List/file caps are explicit through `truncatedFiles` and `file.truncated`.
Local listing is metadata-only (no content sniff per listed file). Host listings are cached
15 seconds / max 32 entries with root/main identity checks; selected file containment is
revalidated on every read. Client contents are cached 30 seconds / max six skills and eight
files per skill; explicit refresh bypasses both, successful mutations clear the client cache.
Online preview fetches up to 40 file metadata records and only the selected text file.
Known binary files are metadata-only; unknown types are classified on selected-file read.
Upstream metadata keeps the 4 MiB JSON fence; selected streams retain at most 128 KiB+1
bytes and cancel unread content. `size` uses upstream metadata/Content-Length when known,
or is an observed lower bound for an oversized stream of unknown length. GitHub rate-limit
fallback exposes only conventional `SKILL.md`, marked `truncatedFiles:true`.
Existing install adapters and their 40-file / 1 MiB payload limits are unchanged.
Errors include `bad-request` (400), `skill-not-found` / `file-not-found` (404),
`preview-unavailable` (403/404) and upstream `source-unavailable` / `source-rate-limited` (502).

## 5. Host behavior

- **Usage store** — JSON at `$DSH_HOME/skill-dashboard/usage.json`, shape
  `{ version: 1, skills: { "<name>": { count, sessions: [sessionId…(cap 200)], lastUsedAt, days: {"YYYY-MM-DD": n} } }, recent: [ {name, at, agentId} ] }`.
  Keep 60 day-buckets; derive the 14-day windows in the response. Write with a debounced
  flush (≤1 s) and `mkdir -p`. A corrupt file must not crash the plugin: start empty.
- **Provenance store** — same directory, `installed.json`:
  `{ version: 1, skills: { "<name>": { source, ref, commit, name, version, installedAt, path } } }`.
  `source` is `skills-sh`, `tencent`, or `well-known`. `commit` is the 40-hex commit the written
  files were read from, or `null` when the channel that served them could not pin one (an archive
  has no commit); `version` is Tencent's version string and `null` for git and archives. The same
  record minus `path` is mirrored into `<skill>/.skill-source.json`. A record only describes the
  directory it was written for: `update` ignores a same-named record whose `path` is another
  directory.
  `discover` marks `installed` from it; `update` uses it when the caller passes no `ref`.
  `state.skills[].installed` stays exactly `{ source, ref, version, installedAt }`. When neither
  store names an origin, a `skills.sh`-installed skill still reports its lock provenance from
  `<agentsHome>/.skill-lock.json` as `{ source: "github", ref, version: null, installedAt }`, and a
  well-known registry skill reports `{ source: "well-known", ref, version: null, installedAt }`
  whose `ref` is the archive URL the lock recorded (see §4); reading it writes nothing.
- **Update-check store** — same directory, `updates.json`:
  `{ version: 1, skills: { "<name>": { available, changedPaths, checkedAt } | { error, checkedAt } } }`.
  Written atomically; a result is authoritative for 6 h unless the caller passes `refresh: true`.
  A successful `update` clears the name's `available` record. Corrupt or missing reads as empty.
  `state.updates` is derived from it (`checkedAt` is the oldest tracked record, 0 while any tracked skill is unchecked; an error record is retried after ten minutes instead of six hours).
- **Usage listener** — `ctx.on('tools/result', (exec, result) => …)`; ignore cases where
  `exec.name !== 'skill'`, the skill name is missing, or `result.isError === true`.
- **Invalidation** — after a pull/write/delete/restore, the filesystem provider's watcher refreshes
  its catalog on its own. Use `ctx.get('fs')` (writeText/readText/deleteFile/list) when it is
  present so the provider invalidates synchronously, and fall back to `node:fs/promises`.
- **Trash** — one directory per deletion under `$DSH_HOME/skill-dashboard/trash/<id>/`, holding
  `bundle/` (or `bundle.md`) and `manifest.json` (`{ version: 1, id, name, kind, target,
  realTarget, root, deletedAt, mirrors: [{ path, kind }], lock: { path, key, entry } | null,
  installed: object | null }`). `root` is the writable root `remove` validated, so a restore still
  works after the catalog stopped reporting the skill. `state.trash` reads at most 40 directories,
  newest first by directory mtime, and publishes the ten newest by `deletedAt`; a damaged manifest
  is skipped, never fatal. Lock entries are removed only
  for a bundle that sits exactly at `<agentsHome>/skills/<folder>` and whose recorded folder
  agrees, and unrelated entries are preserved byte for byte in meaning.
- `export const inject = ['webServer', 'skills']`; read optional services with `ctx.get`.
- Never throw out of a route handler: convert to a JSON failure response.

## 6. Client behavior

Registrations (verified against the shipped Schedule panel, `@deepseek-ai/dsh-client-ui-schedule`):

```js
ctx.slots.inject('main', () => ctx.slots.register({
  name: 'main', key: 'skill-dashboard', locale: NS,
}, SkillDashboardPage))

ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
  name: 'sidebar.panellist', id: 'skill-dashboard', order: 20, locale: NS,
  label: () => t('panel.label'),
}, SkillDashboardIcon))
```

- `inject: ['slots', 'locale']`; `SkillDashboardIcon({ size, active })` renders an inline
  SVG that inherits `currentColor` (`stroke="currentColor"`), no text.
- Panel layout: a title row (title + subtitle + agent filter chips + refresh button), a tab
  bar (已安装 / 发现 / 统计 / 诊断 — `installed` / `discover` / `usage` / `diagnosis`), and the
  tab body. The body scrolls inside the panel; the page fills the main column height.
- Data: fetch `skill-dashboard/state` on mount and after every mutation; re-fetch on tab
  switch only when older than 5 s. Show an inline error banner with a retry button when a
  request fails — never a blank panel.
- Updates start only from a user gesture. No mount effect, no background scan, and no
  auto-apply exist; the page header's flat `检查更新` / `可更新 N` trigger is the only entry and
  renders beside the sync status on every tab. It opens one modal overlay (an in-page portal,
  like the preview) that starts nothing by itself. Closing the overlay never cancels a running
  check or apply: the trigger keeps reporting `检查中 {done}/{total}` /
  `更新中 {done}/{total}`, and a close after a finished apply only clears the receipt.
- The check walks the Host in chunks of 4 (`check-updates`, single-flight) over the tracked
  set (a recorded `installed` block and a resolved `dir`, sorted by code point like the Host),
  and always sends `refresh: true`: a click means "tell me the truth now". Progress comes from
  `{ done, total, cursor }`. A chunk the Host cannot answer is retried once at the same cursor
  after 600 ms; a second failure ends the walk with `status: 'failed'`, the Host code and the
  partial progress, after one state read. A collapsed chunk total is retried at the same
  cursor up to two stalls. The walk's own `available` verdicts feed the review list only until
  a state read lands, so an update that clears a Host record can never leave a stale candidate
  behind; when that read fails, the walk's verdicts are the fallback.
- The overlay renders one phase derived from the two run records (checking > applying > result
  > review > latest > idle). Checking shows a determinate native `<progress>`,
  `正在检查更新 {done}/{total}`, the current batch of up to four names, and
  `已发现 N 个可更新`. Review lists every available skill with a checkbox (all selected by
  default), `N 个文件` per row with the changed paths in its `title`, `全选` / `清空`,
  `再次检查`, and one primary action: `全部更新 (N)` when all are selected, `更新选中 (N)`
  otherwise. A failed walk also shows `检查中断，已完成 {done}/{total}，可再次检查` with the
  code in its `title`; review rows stay usable.
- Apply is sequential through the existing `update` action: one HTTP call per selected name
  (with the catalog path when one is known), one state read at the end. Rows read `等待` /
  `正在更新…` / `已更新` / `更新失败 · <localized code>`, the bar advances per name, and a
  failure never stops the names after it; a dropped connection marks the rest `offline`
  without another post. The receipt reads `已更新 {ok} 个技能，{failed} 个失败`, failed rows
  stay with their code, and `重试失败项 (N)` re-applies exactly those names. The `调用状态`
  filter keeps `可更新` when the Host supports updates, so the same rows can be isolated in
  the list. All strings live in the four dictionaries.
- The Client bounds every request at 10 s except one `check-updates` chunk, which gets 25 s
  because a cold chunk may pay a repository tree warm plus four per-skill reads. Checking
  never writes a skill tree or provenance; an older Host without the action answers
  `unknown-action`, which the overlay shows as an interrupted check.
- Installed tab rows: skill name, description (2 lines, ellipsis), badges
  (source label, the detected coding agent, `已调用 N 次`, `只读` when not writable,
  and `仅模型可用` when the author declared `user-invocable: false` while the model path is still
  open — read-only, with the author's intent in its `title`), one switch for
  “模型自动调用” (`modelInvocable`), and a row menu with 更新 / 删除 / 查看路径; a row that is
  writable but has no recorded origin
  offers 关联来源 instead of 更新 and opens one inline form that links the source and updates in the
  same Host call. A row with a recorded origin shows a quiet `来源 <ref>` line under its
  description (`skill.origin` / `skill.originVersion`); an archive URL renders as its host plus
  the archived skill name, with the full reference in that line's `title`, so one long URL never
  wraps the row. High usage must be visually flaggable:
  rows whose `usage.count` ≥ the panel's own 75th percentile get a subtle “高频” badge.
  The installed list paints in batches of 15 rows on animation frames, marks itself `aria-busy`
  until the whole filtered set is mounted, and memoizes each row, so a large library never renders
  in one blocking task. The diagnosis queue mounts its filtered set in one commit and memoizes each
  row: its five buckets bound it at the catalog size, and repeated 15-row batches re-rendered every
  mounted row while the user was already scrolling, which showed up as a stall on the queue and as
  whole-page jank at 1.75 DPR. Offscreen diagnosis rows use `content-visibility: auto` with an
  intrinsic block size; row callbacks are stable, so a snapshot tick (an update-check chunk, for
  example) does not hand rows new props. The search input value stays urgent while the filtered
  list reads a deferred value; both degrade to plain synchronous rendering when the host React
  lacks the API.
- The agent filter offers the detected coding agents (`runtimes`), each with its skill
  count, and hides itself when none was detected. A row badge names the agent when only
  one reads the skill (`仅 {agent}`), counts them when only some do (`{count}/{total} 个
  Agent`), and stays away when they all do.
- Discover tab: one quiet leaderboard per source. The tab loads its source's popular listing
  on first entry (no idle card and no extra click), then renders a `#` / 技能 / 安装量 mono
  column head over rule-separated rows: a plain rank (foreground and bold for the top three),
  the heading with an inline repository and version, a one-line description, a compact install
  count (`4.6M`, `457万`) with the exact figure in its `title`, the update date under it, and
  one quiet text action. Installed rows read muted `✓ 已安装` and blocked rows muted `不可安装`
  with the reason in the `title`, never a disabled button. One underlined search line replaces
  the boxed form and submits through the native form (IME-safe); the source selector is
  underlined text tabs. A submitted query shows its scope line and result count; an empty
  query is the popular listing and the Host's `suggestions` note is suppressed for it. A quiet
  `从 GitHub 安装` disclosure holds the direct-reference field, accepts the same reference
  grammar as before, and posts `install` with no `source`; a repository is not searchable, so
  it is not a third source in the selector. Loading paints eight skeleton rows in the same
  grid; empty, error and unavailable keep the shared state block. Rows are memoized with
  stable install/preview verbs, typing or a snapshot tick does not re-render them, and the
  compact number formatter is cached per language.
- Usage tab: summary cards (总调用, 活跃技能, 今日调用), a 14-day bar chart, and the recent
  activity list. The chart is plain divs sized from the data — no chart library.
- The skill preview is one in-page overlay, never a native `<dialog>` or top layer: `createPortal`
  mounts `.skd-previewOverlay` (fixed, inset 0, above the app chrome) on `<body>`, holding a plain
  translucent `.skd-previewBackdrop` mask with no `backdrop-filter`, and a
  `.skd-page.skd-previewDialog` panel with `role="dialog"`, `aria-modal="true"` and
  `aria-labelledby`. Nothing in the host page turns inert. Focus moves to the close button when it
  opens, Tab and Shift+Tab stay inside the panel, `Escape` or a backdrop click closes it, focus
  returns to the triggering row, and a tab switch closes it. The same shell (portal, backdrop, focus trap, Escape, focus return) hosts the update overlay through one shared component. The Electron renderer fails to paint a
  top-layer dialog with a blurred backdrop, which is why the overlay is drawn in the page's layer.
- Every visible string comes from the locale dictionaries. Use only `--dsw-alias-*` theme
  tokens for colors, borders, surfaces, text and focus rings; no literal colors, no
  `!important` overrides of host selectors, and no host-DOM writes outside the preview
  overlay's own portal into `<body>`.
- Load styles once through the module's `styles.insert(css)` builtin (it is cleaned up with
  the client run) and prefix every class with `skd-`.
- Do not `require` any `@deepseek-ai/*` package.
- Factories stay side-effect free; all subscriptions/timers are created inside `apply`
  with `ctx.effect`.

## 7. Definition of done

- `node --check index.js` and `node --check client.js` pass; the manifest parses.
- `plugin_manager` `install_bundle` on the directory reports `application: applied`.
- Host rows appear via `cordis_inspect_query` (Config.listConfigs / live entries), and the
  Client slot registrations appear via `Slots.listSubTree` with root `main` (key
  `skill-dashboard`) and root `sidebar.panellist` (id `skill-dashboard`).
- `GET /skill-dashboard/state` returns the real ~150 user skills, and
  `POST /skill-dashboard/action {"action":"set-invocation",...}` flips a real skill's
  frontmatter and puts it back.
- `GET /skill-dashboard/state` carries a `diagnosis` block whose `skills` covers every catalog
  name exactly once, and `POST /skill-dashboard/action {"action":"cleanup",...}` disables a real
  skill and puts it back.

## 8. Skill diagnosis

Answers two questions about the whole library from the call history the Host already records:
which skills are in use, and which have gone quiet long enough to be worth cleaning up.

### 8.1 Policy

One exported constant, the only place a day threshold appears.

```js
export const DIAGNOSIS_POLICY = Object.freeze({
  activeDays: 14,  // called within the Usage tab's own window
  staleDays: 30,   // one month of silence
  watchDays: 3,    // the smallest window in which "not called" means anything
})
```

`keep` has no expiry. A keep is valid while `lastUsedAt === null || lastUsedAt <= keptAt`, so a
later call voids it without a writer.

### 8.2 Reference measuring

- `now` is captured once in `buildState` and published as `diagnosis.evaluatedAt`.
- `days(from, to) = max(0, floor((to - from) / 86_400_000))`; a backwards clock yields 0, never a
  false silence.
- `observedDays = days(since, now)` describes the store, not a skill.
- `watchedDays` is how long a call to that skill could have been observed:
  `days(firstSeenAt, now)`, where `firstSeenAt` is the persisted stamp of §8.4.

### 8.3 Verdict, bucket, and eligibility (Host only)

Verdicts, first match wins:

1. `active` — `lastUsedAt !== null && idleDays <= activeDays`
2. `kept` — a valid keep (§8.1)
3. `unknown` — `watchedDays < watchDays`
4. `unused` — `lastUsedAt === null`
5. `stale` — `idleDays >= staleDays`
6. `cooling` — otherwise

`closed` is `!modelInvocable && !userInvocable`: the skill is off both paths.

Buckets partition the catalog, in this order:

| bucket | when |
|:--|:--|
| `kept` | verdict `kept` |
| `unknown` | verdict `unknown` |
| `dormant` | `closed`, and verdict `stale` or `unused` |
| `active` | verdict `active` or `cooling` |
| `cleanup` | everything else (`stale` or `unused`, still open) |

Eligibility travels on the wire so the Client never derives it:

- `can.keep` — `verdict !== 'active'`
- `can.disable` — `writable && modelInvocable && (verdict === 'stale' || verdict === 'unused')`. The
  switch is model-only, so a row whose model path is already off has nothing left to disable even
  when `/name` still works.
- `can.remove` — `writable && (verdict === 'stale' || verdict === 'unused')`

A read-only cleanup candidate therefore shows `只读`, offers only `保留`, and is never sent to
`cleanup`.

Ordering inside `diagnosis.skills`: bucket rank `cleanup` (0) → `dormant` (1) → `unknown` (2) →
`kept` (3) → `active` (4); inside `cleanup`, `stale` before `unused`, then `idleDays` desc then
`watchedDays` desc; inside `active`, `idleDays` asc (most recent first); ties by `compareNames`.
The Client may re-sort for display; it may not re-classify.

### 8.4 Store additions

`usage.json` stays `version: 1` and keeps every existing key. Three additive facts:

```jsonc
{
  "version": 1,
  "since": 1795000000000,                  // write-once observation epoch, 0 when unknown
  "catalog": { "code-review": 1795000000000 },  // firstSeenAt per name, never rewritten
  "skills": { "code-review": { /* … */, "keptAt": 1796000000000 } },  // keptAt only when kept
  "recent": []
}
```

- `emptyUsageStore()` returns `since: 0` and `catalog: {}`. Returning a clock here would silently
  re-date every existing store on load.
- `usageEpoch(state, now)` answers `state.since` when positive, else the oldest provable instant
  among `lastUsedAt` and the surviving day keys, else `now`. It never mutates.
- `stampUsage(usage, catalog, presence, now)` fills `since` once and stamps each unseen name.
  The stamp is `clamp(presence ?? now, since, now)`, where `presence` is the skill file's creation
  time when the platform reports one and the path exists. It returns whether anything changed;
  `buildState` schedules a flush only then.
- `keptAt` is written by `keep` and read by `diagnoseSkills`; `applyUsageEvent` must not touch it.

### 8.5 Wire

`GET /skill-dashboard/state` gains one top-level key. Nothing existing changes shape or order.

```jsonc
"diagnosis": {
  "evaluatedAt": 1796000000000,
  "since": 1795000000000,
  "observedDays": 11,
  "thresholds": { "activeDays": 14, "staleDays": 30, "watchDays": 3 },
  "counts": { "active": 10, "cleanup": 132, "dormant": 4, "kept": 2, "unknown": 2, "total": 150 },
  "skills": [
    { "name": "pdf-merge", "verdict": "stale", "bucket": "cleanup",
      "idleDays": 41, "watchedDays": 11, "lastUsedAt": 1792500000000, "useCount": 2,
      "keptAt": null, "closed": false, "writable": true,
      "can": { "disable": true, "remove": true, "keep": true } }
  ]
}
```

Rules:

- `skills` covers every name in `state.skills` exactly once; `counts.total === skills.length`.
- `idleDays` is `null` exactly when `lastUsedAt` is `null`.
- `lastUsedAt` is the raw record timestamp, so the Client formats it with the existing helper.
- `thresholds` is copy only. The Client must not branch on it.
- The block is absent on an older Host; the Client renders one "update the plugin" state.

### 8.6 Pure Host functions (exported for `node --test`)

```js
export const DIAGNOSIS_POLICY
export function usageEpoch(state, now)                       // number, never mutates
export function stampUsage(usage, catalog, presence, now)    // boolean changed
export function diagnoseSkills(catalog, usage, context)      // the §8.5 document
```

`catalog` entries carry `name`, `modelInvocable`, `userInvocable`, `writable`.
`context` is `{ now, since?, presence?, thresholds? }`. `diagnoseSkills` must not mutate its
inputs.

### 8.7 Client: the Diagnosis tab

A fourth tab after Usage. The Client computes: the selected bucket (default `cleanup`; `active`
when cleanup is empty), the search needle over names, sort, and the selection set. It renders
Host verdicts verbatim.

The selection set is keyed by name and survives scrolling, search and sort. Choosing another
bucket starts a fresh selection; the sticky rail is the persistent tally while the selected rows
may be off screen.

Structure, top to bottom:

1. `SectionHeading` with the one-line basis: judged only from calls the dashboard observed.
2. Horizon line: `观察自 {date} · {days} 天 · {total} 个技能，其中 {active} 个最近 14 天被调用过`.
3. Bucket strip, five segments carrying Host counts: 可清理 / 已停用 / 在用 / 已保留 / 观察中.
   Disabled buckets are not hidden: `观察中` and `已保留` are real answers.
4. Queue toolbar: bucket count, search with a visible label, and select-all for the rows that
   carry the bucket's action.
5. Rows: checkbox, name button opening the existing preview overlay, badges (verdict, `只读`,
   `已停用`), an evidence line built only from wire numbers, and actions in the order
   `停用` (primary, no confirmation), `删除` (inline confirmation), `保留`.
6. Sticky bulk rail while a selection exists: tally (`已选 N · 可停用 N · 可删除 N · 只读 N`),
   then `停用` / `删除` / `保留` / `清除选择`. Delete opens the same inline confirmation, naming
   the count and the first names. Nothing is sent for a row whose `can` flag is false.
7. A `判断依据` details block restating the three thresholds and that 保留 stops the reminder.
8. `回收站` section from `state.trash`, newest first: name, `{time} 删除 · {mirrors} 个镜像`, and one
   `恢复 {name}` button. Restore sends only the id; a partial result (`mirrors.failed` or a
   `metadata.*` of `failed`) reads `已恢复 {name}，但有部分镜像或安装记录未能还原`.
9. Empty states: nothing to clean (with the watch-window sentence), no selection, old Host,
   offline. Never a blank panel.

Bulk sends one `cleanup` request per group (disable, remove) and one `keep` request per name,
then one state read, then a receipt naming succeeded and failed counts. A failed row stays in
place carrying the Host's message.

All strings come from the dictionaries, in all four places (inline `zh`, inline `en`,
`locale/zh.json`, `locale/en.json`). Reuse existing classes and primitives; new classes keep the
`skd-` prefix; no new dependency, no build step.

### 8.8 Tests

- `test/diagnosis.test.mjs` — boundary table at 13/14 and 29/30 idle days, 2/3 watched days,
  never-called vs long-silent, keep voided by a later call, keep on a never-called skill, closed
  escalation to `dormant`, read-only `can`, counts partition, input immutability, store epoch
  derivation and one-time stamping, corrupt record tolerance.
- `test/apply.test.mjs` — the real routes: state carries the diagnosis; `keep` survives a reload;
  `cleanup` degrades per row (one read-only target beside a writable one) and reports both;
  unknown verbs still 400.
- `test/client.test.mjs` — the queue projection: bucket filtering, search, tally, and that a
  read-only row never enters a disable target list.
- No console errors from a crashed slot entry; the page reads correctly in light and dark.
