import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
import test from 'node:test';

// Exercise the shipped factory without a browser or an additional test dependency.
const source = await readFile(new URL('../client.js', import.meta.url), 'utf8');
/** Load the shipped factory in a sandbox; `timers` can record the request fences, `lang` sets the page language. */
function loadClient(fetch = async () => ({ ok: true, json: async () => ({ ok: true }) }), timers = { setTimeout, clearTimeout }, lang = undefined) {
  let api;
  const context = {
    window: { __ModuleLoader__: { load(module) {
      api = module.factory(() => ({ createElement() {}, forwardRef: (render) => render, Component: class {} }));
    } } },
    fetch, AbortController, setTimeout: timers.setTimeout, clearTimeout: timers.clearTimeout, console, URL,
    ...(typeof lang === 'string' ? { document: { documentElement: { lang } } } : {}),
  };
  vm.runInNewContext(source.replace('    // ---------------------------------------------------------------- mount',
    '    return { filterSkills, runtimeBadge, createRuntime, trackedUpdateSkills, updateViewOf, updateCandidatesOf, updateTargetsOf, toggleUpdateTarget, canApplyUpdates, formatCompactNumber, Segmented, TabBar, usagePeriodProjection, diagnosisRows, diagnosisTally, previewFileTree, cachedPreview, rememberPreview, PREVIEW_MEMORY, originLabel, REQUEST_TIMEOUT_MS, UPDATE_CHECK_REQUEST_TIMEOUT_MS, UPDATE_CHECK_CHUNK, ROW_BATCH, nextRowLimit, trapFocus, zh, en };\n    // ---------------------------------------------------------------- mount'), context);
  return api;
}
const {
  filterSkills, runtimeBadge, originLabel, REQUEST_TIMEOUT_MS, UPDATE_CHECK_REQUEST_TIMEOUT_MS, UPDATE_CHECK_CHUNK, zh, en,
} = loadClient();
const skills = [
  { name: 'beta', description: 'PDF tools', source: 'user-agents', agents: ['a'], runtimes: ['claude-code', 'codex', 'dsh'], modelInvocable: true, writable: true, usage: { count: 12, lastUsedAt: 5 } },
  { name: 'Alpha', description: '文档处理', source: 'bundled', agents: ['a', 'b'], runtimes: ['codex', 'dsh'], modelInvocable: false, writable: false, usage: { count: 2, lastUsedAt: 20 } },
  { name: 'gamma', description: '', source: 'custom', agents: ['b'], runtimes: ['dsh'], modelInvocable: true, writable: true, usage: null },
];
const names = (items) => Array.from(items, (item) => item.name);

test('library combines text, agent and permission filters without mutating its snapshot', () => {
  assert.deepEqual(names(filterSkills(skills, { runtime: 'codex', query: '  pDf ', status: 'enabled' })), ['beta']);
  assert.deepEqual(names(filterSkills(skills, { query: '文档' })), ['Alpha']);
  assert.deepEqual(names(filterSkills(skills, { query: 'BUNDLED' })), ['Alpha']);
  assert.deepEqual(names(filterSkills(skills, { runtime: 'dsh', status: 'writable' })), ['beta', 'gamma']);
  assert.deepEqual(names(filterSkills(skills, { status: 'disabled' })), ['Alpha']);
  assert.equal(filterSkills(skills, { query: 'nothing' }).length, 0);
  assert.deepEqual(names(skills), ['beta', 'Alpha', 'gamma']);
});

test('library can filter to skills with an available update', () => {
  const updatable = new Set(['beta']);
  assert.deepEqual(names(filterSkills(skills, { status: 'updatable', updatable })), ['beta']);
  assert.deepEqual(names(filterSkills(skills, { status: 'updatable', updatable: new Set() })), []);
  assert.deepEqual(names(filterSkills(skills, { status: 'updatable' })), [], 'no set means no update rows');
});

test('library sorting handles usage, recency and missing counters', () => {
  assert.deepEqual(names(filterSkills(skills)), ['beta', 'Alpha', 'gamma']);
  assert.deepEqual(names(filterSkills(skills, { sort: 'name' })), ['Alpha', 'beta', 'gamma']);
  assert.deepEqual(names(filterSkills(skills, { sort: 'recent' })), ['Alpha', 'beta', 'gamma']);
});

test('the agent badge names the only agent, counts the rest, and stays away otherwise', () => {
  const runtimes = [
    { id: 'claude-code', title: 'Claude Code', skillCount: 1 },
    { id: 'codex', title: 'Codex', skillCount: 2 },
    { id: 'dsh', title: 'DSH', skillCount: 3 },
  ];
  const shared = runtimeBadge({ runtimes: ['claude-code', 'codex', 'dsh'] }, runtimes);
  assert.equal(shared.kind, 'none', 'every agent reads it, so no badge');
  const one = runtimeBadge({ runtimes: ['dsh'] }, runtimes);
  assert.equal(one.kind, 'one');
  assert.equal(one.agent, 'DSH');
  const some = runtimeBadge({ runtimes: ['codex', 'dsh'] }, runtimes);
  assert.equal(some.kind, 'some');
  assert.equal(some.count, 2);
  assert.equal(some.total, 3);
  assert.equal(some.title, 'Codex · DSH', 'the title names every agent');
  assert.equal(runtimeBadge({ runtimes: [] }, runtimes).kind, 'none');
  assert.equal(runtimeBadge({ runtimes: ['dsh'] }, []).kind, 'none', 'without a detected agent there is no badge');
});

test('the origin line shortens an archive URL and leaves a repository reference alone', () => {
  assert.equal(originLabel('acme/lock#skills/taste-skill'), 'acme/lock#skills/taste-skill');
  assert.equal(originLabel('multi-search-engine'), 'multi-search-engine');
  const lark = 'https://open.feishu.cn/lark-cli/skills/regular/.well-known/agent-skills/lark-doc.tar.gz';
  assert.equal(originLabel(lark), 'open.feishu.cn/lark-doc');
  assert.ok(originLabel(lark).length < lark.length / 2, 'the label fits one short line');
  assert.equal(originLabel('https://example.com'), 'example.com', 'a URL without a path is its host');
  assert.equal(originLabel('HTTPS://Example.COM/a/Skill.tar.gz'), 'example.com/Skill', 'the host is normalized by URL');
  assert.equal(originLabel(''), '');
  assert.equal(originLabel(undefined), '');
});

test('discovery uses the same-origin Host route for both external registries', async () => {
  const calls = [];
  const { createRuntime } = loadClient(async (url, init) => {
    calls.push({ url, method: init.method });
    return { ok: true, json: async () => ({ ok: true, items: [] }) };
  });
  const runtime = createRuntime();
  for (const source of ['skills-sh', 'tencent']) {
    runtime.selectSource(source);
    await runtime.runDiscover(source, 'example');
  }
  assert.deepEqual(calls, [
    { url: 'skill-dashboard/discover', method: 'POST' },
    { url: 'skill-dashboard/discover', method: 'POST' },
  ]);
});

test('switching discovery source invalidates pending success and failure responses', async () => {
  for (const ok of [true, false]) {
    let answer;
    const { createRuntime } = loadClient(() => new Promise((resolve) => { answer = resolve; }));
    const runtime = createRuntime();
    runtime.selectSource('skills-sh');
    const oldSearch = runtime.runDiscover('skills-sh', '');
    runtime.selectSource('tencent');
    answer({ ok, status: ok ? 200 : 502, json: async () => ({ ok, items: [{ name: 'wrong-source', ref: 'owner/repo' }] }) });
    assert.equal(await oldSearch, false);
    const state = runtime.store.getSnapshot().discover;
    assert.equal(state.source, 'tencent');
    assert.equal(state.status, 'idle');
    assert.equal(state.items.length, 0);
    runtime.dispose();
  }
});

test('the latest discovery search wins even when older requests finish last', async () => {
  const pending = [];
  const { createRuntime } = loadClient(() => new Promise((resolve) => pending.push(resolve)));
  const runtime = createRuntime();
  const first = runtime.runDiscover('tencent', 'first');
  const second = runtime.runDiscover('tencent', 'second');
  pending[1]({ ok: true, json: async () => ({ ok: true, items: [{ name: 'second' }] }) });
  await second;
  pending[0]({ ok: true, json: async () => ({ ok: true, items: [{ name: 'first' }] }) });
  await first;
  assert.equal(runtime.store.getSnapshot().discover.items[0].name, 'second');
  runtime.dispose();
});

test('a row update sends its path, and a bind reference only when the form supplies one', async () => {
  const posts = [];
  let reply = { ok: true, name: 'pdf', path: 'C:\\skills\\pdf', changed: false };
  const { createRuntime } = loadClient(async (route, init) => {
    if (route === 'skill-dashboard/action') posts.push(JSON.parse(init.body));
    return { ok: true, json: async () => reply };
  });
  const runtime = createRuntime();
  const skill = { name: 'pdf', path: 'C:\\skills\\pdf' };
  try {
    await runtime.updateSkill(skill);
    assert.deepEqual(posts.at(-1), { action: 'update', name: 'pdf', path: 'C:\\skills\\pdf' });
    assert.equal(runtime.store.getSnapshot().note.key, 'status.upToDate');

    reply = { ...reply, changed: true };
    await runtime.updateSkill(skill);
    assert.equal(runtime.store.getSnapshot().note.key, 'status.updatedSkill');

    reply = { ...reply, changed: false };
    await runtime.updateSkill(skill, 'anthropics/skills#skills/pdf');
    assert.deepEqual(posts.at(-1),
      { action: 'update', name: 'pdf', path: 'C:\\skills\\pdf', ref: 'anthropics/skills#skills/pdf' });
    assert.equal(runtime.store.getSnapshot().note.key, 'status.boundSource', 'a bind with no byte change is a link receipt');
  } finally {
    runtime.dispose();
  }
});

test('the GitHub install form posts a bare reference and takes the name from the Host reply', async () => {
  const posts = [];
  const { createRuntime } = loadClient(async (route, init) => {
    if (route === 'skill-dashboard/action') posts.push(JSON.parse(init.body));
    return { ok: true, json: async () => ({ ok: true, name: 'pdf', path: 'C:\\skills\\pdf' }) };
  });
  const runtime = createRuntime();
  try {
    assert.equal(await runtime.installSkill({ ref: 'anthropics/skills#skills/pdf' }, ''), true);
    assert.deepEqual(posts.at(-1), { action: 'install', ref: 'anthropics/skills#skills/pdf' });
    assert.equal(runtime.store.getSnapshot().note.params.name, 'pdf');

    assert.equal(await runtime.installSkill({ name: 'pdf', ref: 'skills/pdf' }, 'skills-sh'), true);
    assert.deepEqual(posts.at(-1), { action: 'install', source: 'skills-sh', ref: 'skills/pdf', name: 'pdf' });
  } finally {
    runtime.dispose();
  }
});

test('period projection counts retained daily calls instead of cumulative or recent records', () => {
  const { usagePeriodProjection: project } = loadClient();
  const dates = Array.from({ length: 60 }, (_, i) => new Date(Date.UTC(2026, 10, 18 - 59 + i)).toISOString().slice(0, 10));
  const buckets = (n) => dates.map((date) => ({ date, count: n }));
  const data = { skills: [{ name: 'alpha' }, { name: 'idle' }], usage: {
    totalCount: 999, history: buckets(3), skillUsage: [
      { name: 'alpha', count: 500, dayBuckets: buckets(2) },
      { name: 'removed', count: 499, dayBuckets: buckets(1) },
    ], recent: [{ name: 'alpha', at: 0 }],
  } };
  for (const days of [1, 7, 14, 30, 60]) {
    const p = project(data, { period: String(days), query: 'ALP', selected: 'removed' });
    assert.equal(p.total, days * 3); assert.equal(p.active, 2); assert.equal(p.trendTotal, days);
    assert.equal(p.rows.length, 1); assert.equal(p.rows[0].count, days * 2); assert.equal(p.rows[0].share, 2 / 3);
    assert.equal(p.allRows.find((row) => row.name === 'idle').count, 0);
    assert.equal(p.allRows.find((row) => row.name === 'removed').removed, true);
  }
  assert.equal(project(data, { period: 'custom', start: '2026-11-17', end: '2026-11-18' }).total, 6);
  for (const [start, end, error] of [['', '', 'required'], ['2026-11-18', '2026-11-17', 'order'], ['2026-02-30', '2026-11-18', 'invalid'], ['2025-01-01', '2026-11-18', 'bounds']]) {
    assert.equal(project(data, { period: 'custom', start, end }).error, error);
  }
  const legacy = { skills: [{ name: 'old', usage: { days: Array(14).fill(2) } }], usage: { dayBuckets: buckets(2).slice(-14) } };
  const old = project(legacy, { period: '60' });
  assert.equal(old.total, 28); assert.equal(old.rows[0].count, 28); assert.equal(old.bounded, true);
});

test('a skill named all has a distinct trend from the aggregate', () => {
  const { usagePeriodProjection: project } = loadClient();
  const date = '2026-11-18';
  const data = {
    skills: [{ name: 'all' }, { name: 'other' }],
    usage: {
      history: [{ date, count: 5 }],
      skillUsage: [{ name: 'all', count: 2, dayBuckets: [{ date, count: 2 }] }],
    },
  };
  assert.equal(project(data).trendTotal, 5);
  assert.equal(project(data, { selected: 'all' }).trendTotal, 2);
});

test('preview hierarchy retains paths and cached file-only responses retain the tree', () => {
  const { previewFileTree, rememberPreview, cachedPreview, PREVIEW_MEMORY } = loadClient();
  const files = ['SKILL.md', 'references/nested/guide.md', 'references/quick.md', '__proto__/safe.txt'].map((path) => ({ path, kind: 'text' }));
  const tree = previewFileTree(files);
  const references = tree.find((node) => node.name === 'references');
  assert.equal(references.children.find((node) => node.name === 'nested').children[0].file.path, 'references/nested/guide.md');
  assert.equal(tree.find((node) => node.name === '__proto__').children[0].path, '__proto__/safe.txt');
  rememberPreview('demo', { ok: true, files, skill: { name: 'demo' }, file: { path: 'SKILL.md', kind: 'text', content: 'main' } });
  rememberPreview('demo', { ok: true, file: { path: 'references/quick.md', kind: 'binary', content: null } });
  assert.equal(cachedPreview('demo', 'references/quick.md').files.length, 4);
  assert.equal(cachedPreview('demo', '').file.content, 'main');
  assert.equal(cachedPreview('demo', 'references/quick.md').files.find((f) => f.path === 'references/quick.md').kind, 'binary');
  PREVIEW_MEMORY.get('demo').at = Date.now() - 31_000;
  assert.equal(cachedPreview('demo', ''), null);
});

test('both lists grow in fixed batches that stop at the filtered total', () => {
  const { ROW_BATCH, nextRowLimit } = loadClient();
  assert.equal(ROW_BATCH, 15);
  assert.equal(nextRowLimit(ROW_BATCH, 130), 30, 'the first paint is one fold, not the whole queue');
  assert.equal(nextRowLimit(120, 130), 130, 'the last frame mounts only the remainder');
  assert.equal(nextRowLimit(130, 130), 130, 'a complete list stops growing');
  assert.equal(nextRowLimit(15, 3), 3, 'a short list never asks for more rows than it has');
});

test('the preview focus trap wraps Tab and Shift+Tab inside the panel', () => {
  const { trapFocus } = loadClient();
  const items = ['refresh', 'close', 'file', 'retry'];
  assert.equal(trapFocus(items, 'refresh', false), 'close', 'Tab moves on');
  assert.equal(trapFocus(items, 'retry', false), 'refresh', 'Tab from the last stop wraps');
  assert.equal(trapFocus(items, 'refresh', true), 'retry', 'Shift+Tab from the first stop wraps');
  assert.equal(trapFocus(items, 'close', true), 'refresh');
  assert.equal(trapFocus(items, null, false), 'refresh', 'a Tab from outside the panel enters at the start');
  assert.equal(trapFocus(items, null, true), 'retry', 'a Shift+Tab from outside enters at the end');
  assert.equal(trapFocus([], null, false), null, 'nothing focusable leaves the browser to it');
});

test('both shipped dictionaries stay synchronized with runtime strings in both directions', async () => {
  assert.deepEqual(Object.keys(zh).sort(), Object.keys(en).sort());
  for (const [lang, dictionary] of [['zh', zh], ['en', en]]) {
    const disk = JSON.parse(await readFile(new URL(`../locale/${lang}.json`, import.meta.url), 'utf8'));
    assert.equal(typeof disk.meta?.title, 'string', `${lang}:meta.title`);
    assert.equal(disk.meta.title.length > 0, true, `${lang}:meta.title empty`);
    assert.equal(typeof disk.meta?.description, 'string', `${lang}:meta.description`);
    assert.equal(disk.meta.description.length > 0, true, `${lang}:meta.description empty`);
    const diskKeys = Object.keys(disk).filter((key) => key !== 'meta').sort();
    assert.deepEqual(diskKeys, Object.keys(dictionary).sort(), `${lang} key sets match`);
    for (const [key, value] of Object.entries(dictionary)) assert.equal(disk[key], value, `${lang}:${key}`);
  }
});

test('install counts read compact in the page language, with a dash for none', () => {
  const { formatCompactNumber: compactEn } = loadClient(undefined, undefined, 'en');
  const { formatCompactNumber: compactZh } = loadClient(undefined, undefined, 'zh');
  assert.equal(compactEn(4_600_000), '4.6M');
  assert.equal(compactZh(4_570_000), '457万');
  assert.equal(compactEn(1_000_000), '1M');
  assert.equal(compactEn(123), '123');
  assert.equal(compactEn(0), '—', 'no count is a dash, not a zero');
  assert.equal(compactEn(undefined), '—');
});

test('the leaderboard and manual-update copy replaces the old idle and auto-update strings', () => {
  assert.equal(zh['discover.columnRank'], '#');
  assert.equal(en['discover.columnRank'], '#');
  assert.equal(zh['discover.notInstallable'], '不可安装');
  assert.equal(en['discover.notInstallable'], 'Not installable');
  assert.equal(en['updates.eyebrow'], 'SKILL UPDATES');
  for (const [lang, dictionary] of [['zh', zh], ['en', en]]) {
    for (const key of ['discover.eyebrow', 'discover.installsExact', 'updates.idleBody', 'updates.retryFailed', 'updates.rowFailed']) {
      assert.equal(typeof dictionary[key], 'string', `${lang}:${key} is missing`);
      assert.equal(dictionary[key].length > 0, true, `${lang}:${key} is empty`);
    }
    for (const key of [
      'discover.title', 'discover.body', 'discover.popular', 'discover.popularScope',
      'discover.idle.title', 'discover.idle.body', 'discover.installsUnit',
      'updates.autoToggle', 'updates.autoHint', 'updates.appliedAuto', 'updates.onlyAvailable',
    ]) {
      assert.equal(Object.hasOwn(dictionary, key), false, `${lang}:${key} should be gone`);
    }
  }
});

test('the preview file count, model-only switch, Trash, and Host errors stay localized', () => {
  assert.equal(zh['preview.fileCount'], '共 {count} 个文件');
  assert.equal(en['preview.fileCount'], '{count} files');
  assert.equal(zh['skill.model'], '自动调用');
  assert.equal(en['skill.model'], 'Auto-invoke');
  assert.equal(zh['skill.modelSwitchAria'], '自动调用：{name}');
  assert.equal(en['skill.modelSwitchAria'], 'Auto-invoke: {name}');
  for (const dictionary of [zh, en]) {
    assert.equal(Object.hasOwn(dictionary, 'skill.user'), false, 'the retired /name switch has no dictionary key');
    assert.equal(Object.hasOwn(dictionary, 'skill.userSwitchAria'), false);
    assert.equal(Object.hasOwn(dictionary, 'skill.userHint'), false);
  }
  const errorCodes = [
    'read-only', 'source-unavailable', 'source-rate-limited', 'invalid-response',
    'preview-unavailable', 'preview-failed', 'skill-not-found', 'file-not-found',
    'bad-request', 'not-found', 'unknown-action', 'unknown-source',
    'invalid-frontmatter', 'missing-frontmatter', 'write-failed', 'delete-failed',
    'trash-unavailable', 'move-failed', 'restore-failed', 'unreadable-manifest', 'conflict',
    'name-mismatch', 'payload-too-large', 'state-unavailable', 'internal-error',
    'already-installed', 'not-installed', 'not-installable', 'install-failed', 'update-failed',
  ];
  for (const [lang, dictionary] of [['zh', zh], ['en', en]]) {
    for (const key of [
      'skill.modelHint', 'skill.modelOnly', 'skill.modelOnlyHint',
      'trash.title', 'trash.body', 'trash.empty', 'trash.meta', 'trash.restore', 'trash.restored', 'trash.restoredPartial', 'trash.restoreAction',
    ]) {
      assert.equal(typeof dictionary[key], 'string', `${lang}:${key} is missing`);
      assert.equal(dictionary[key].length > 0, true, `${lang}:${key} is empty`);
    }
    for (const code of errorCodes) {
      const key = 'error.' + code;
      assert.equal(typeof dictionary[key], 'string', `${lang}:${key} is missing`);
      assert.equal(dictionary[key].length > 0, true, `${lang}:${key} is empty`);
    }
  }
});

test('the detected agent strings exist in both dictionaries and the old badge is gone', () => {
  for (const dictionary of [zh, en]) {
    for (const key of ['filter.agentOption', 'skill.runtimesOne', 'skill.runtimesSome', 'overview.agents']) {
      assert.equal(typeof dictionary[key], 'string', `${key} is missing`);
      assert.equal(dictionary[key].length > 0, true, `${key} is empty`);
    }
    assert.equal(Object.hasOwn(dictionary, 'skill.agents'), false, 'the preset badge string is gone');
  }
  assert.equal(zh['skill.runtimesSome'], '{count}/{total} 个 Agent');
  assert.equal(en['skill.runtimesSome'], '{count}/{total} agents');
  assert.equal(zh['skill.runtimesOne'], '仅 {agent}');
  assert.equal(en['skill.runtimesOne'], '{agent} only');
  assert.equal(zh['overview.agents'], '已检测 Agent');
  assert.equal(en['overview.agents'], 'Detected agents');
});

test('concurrent refreshes coalesce and background refresh failures preserve loaded state', async () => {
  let calls = 0;
  let resolveFirst;
  const { createRuntime } = loadClient(() => {
    calls += 1;
    if (calls === 1) return new Promise((resolve) => { resolveFirst = resolve; });
    return Promise.reject(new Error('network down'));
  });
  const runtime = createRuntime();
  const a = runtime.refresh();
  const b = runtime.refresh();
  assert.equal(calls, 1, 'concurrent refreshes share one in-flight request');
  resolveFirst({ ok: true, json: async () => ({ ok: true, skills: [{ name: 'alpha' }] }) });
  assert.deepEqual(await Promise.all([a, b]), [true, true]);
  assert.equal(runtime.store.getSnapshot().status, 'ready');
  assert.equal(runtime.store.getSnapshot().syncError, false);

  const ok = await runtime.refresh();
  assert.equal(ok, false);
  const after = runtime.store.getSnapshot();
  assert.equal(after.status, 'ready', 'working UI stays mounted when a background refresh fails');
  assert.equal(after.syncError, true);
  assert.equal(after.data.skills[0].name, 'alpha');
  runtime.dispose();
});

test('initial load failure transitions to offline when no snapshot exists', async () => {
  const { createRuntime } = loadClient(async () => { throw new Error('offline'); });
  const runtime = createRuntime();
  assert.equal(await runtime.refresh(), false);
  const snap = runtime.store.getSnapshot();
  assert.equal(snap.data, null);
  assert.equal(snap.status, 'offline');
  assert.equal(snap.syncError, true);
  runtime.dispose();
});

test('mutations apply inline state or perform one authoritative refresh without a delayed refetch', async () => {
  const urls = [];
  const { createRuntime } = loadClient(async (url) => {
    urls.push(url);
    if (url.endsWith('/action')) return { ok: true, json: async () => ({ ok: true }) };
    return { ok: true, json: async () => ({ ok: true, skills: [{ name: 'alpha', modelInvocable: false }] }) };
  });
  const runtime = createRuntime();
  const ok = await runtime.setInvocation({ path: '/tmp/alpha/SKILL.md' }, { modelInvocable: false });
  assert.equal(ok, true);
  assert.deepEqual(urls, ['skill-dashboard/action', 'skill-dashboard/state']);
  assert.equal(runtime.store.getSnapshot().data.skills[0].modelInvocable, false);
  runtime.dispose();
});

test('a restore posts only the trash id and reports a partial rebuild honestly', async () => {
  const bodies = [];
  const { createRuntime } = loadClient(async (url, init) => {
    if (String(url).endsWith('/action')) {
      bodies.push(JSON.parse(init.body));
      return {
        ok: true,
        json: async () => ({
          ok: true, name: 'alpha', restored: ['/tmp/alpha'],
          mirrors: { restored: 1, failed: 0 }, metadata: { lock: 'restored', installed: 'absent' },
        }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, skills: [] }) };
  });
  const runtime = createRuntime();
  assert.equal(await runtime.restoreSkill('alpha-20261128T051234-abc123'), true);
  assert.deepEqual(bodies, [{ action: 'restore', id: 'alpha-20261128T051234-abc123' }], 'the Host, not the client, chooses the destination');
  assert.equal(runtime.store.getSnapshot().note.key, 'trash.restored');
  runtime.dispose();

  const partialClient = loadClient(async (url) => (String(url).endsWith('/action')
    ? {
      ok: true,
      json: async () => ({
        ok: true, name: 'alpha',
        mirrors: { restored: 0, failed: 1 }, metadata: { lock: 'failed', installed: 'absent' },
      }),
    }
    : { ok: true, json: async () => ({ ok: true, skills: [] }) }));
  const partial = partialClient.createRuntime();
  assert.equal(await partial.restoreSkill('alpha-20261128T051234-abc123'), true);
  assert.equal(partial.store.getSnapshot().note.key, 'trash.restoredPartial', 'a failed install record is not reported as a clean restore');
  partial.dispose();
});

test('the installation keeps one invocation switch and never writes user-invocable', async () => {
  const index = await readFile(new URL('../index.js', import.meta.url), 'utf8');
  assert.equal(/userInvocable:\s*body\.userInvocable/.test(index), false, 'set-invocation must not forward a user-invocable write');
  assert.equal(source.includes("action: 'restore'"), true, 'the Trash restore action is wired');
  assert.equal(source.includes('userInvocable: next'), false, 'the retired /name switch cannot come back');
});

test('the installed list shows no per-row call count column', () => {
  assert.equal(source.includes('skill.callsLabel'), false, 'the calls column label is gone');
  assert.equal(source.includes('skd-metric'), false, 'the metric cell is gone');
  assert.match(source, /\.skd-row\{[^}]*grid-template-columns:minmax\(0,1fr\) 10\.5rem 2\.25rem/, 'rows keep identity, switch, and menu tracks');
});

const updateCheckOf = (runtime) => runtime.store.getSnapshot().updateCheck;
const updateApplyOf = (runtime) => runtime.store.getSnapshot().updateApply;
const updateCheckShape = (record) => record === null ? null : {
  status: record.status,
  done: record.done,
  total: record.total,
  cursor: record.cursor,
  found: Array.from(record.found ?? [], (entry) => entry.name),
  failure: record.failure,
  completedAt: record.completedAt,
};
const trackedCatalog = (count) => ({
  skills: Array.from({ length: count }, (_, index) => ({
    name: 'skill-' + String(index).padStart(2, '0'),
    path: '/skills/skill-' + index + '/SKILL.md',
    installed: { ref: 'owner/repo#skill-' + index },
    dir: '/skills/skill-' + index,
  })),
});

test('the update surface derives one phase from two records, in one order', () => {
  const { updateViewOf, canApplyUpdates } = loadClient();
  const running = { status: 'running', done: 1, total: 4, cursor: 4, found: [], failure: null, completedAt: 0 };
  const done = { status: 'done', done: 4, total: 4, cursor: 4, found: [], failure: null, completedAt: 9 };
  const failed = { ...done, status: 'failed', failure: 'source-unavailable' };
  const applying = { status: 'running', done: 1, total: 2, results: [] };
  const applied = { status: 'done', done: 2, total: 2, results: [] };
  assert.equal(updateViewOf({ check: running, apply: applied, availableCount: 2, checkedAt: 5 }), 'checking',
    'a running walk outranks everything');
  assert.equal(updateViewOf({ check: done, apply: applying, availableCount: 0, checkedAt: 5 }), 'applying',
    'a running apply outranks a stale list');
  assert.equal(updateViewOf({ check: done, apply: applied, availableCount: 3, checkedAt: 5 }), 'result',
    'a finished apply outranks the list it produced');
  assert.equal(updateViewOf({ check: done, apply: null, availableCount: 3, checkedAt: 5 }), 'review');
  assert.equal(updateViewOf({ check: done, apply: null, availableCount: 0, checkedAt: 5 }), 'latest');
  assert.equal(updateViewOf({ check: null, apply: null, availableCount: 0, checkedAt: 0 }), 'idle');
  assert.equal(updateViewOf({ check: failed, apply: null, availableCount: 0, checkedAt: 0 }), 'latest',
    'an interrupted first walk still has a result view');
  assert.equal(updateViewOf({ check: null, apply: null, availableCount: 2, checkedAt: 0 }), 'review',
    'a stored result opens on review without a walk');
  assert.equal(canApplyUpdates(running, applied), false);
  assert.equal(canApplyUpdates(done, applying), false);
  assert.equal(canApplyUpdates(done, applied), true);
  assert.equal(canApplyUpdates(null, null), true);
});

test('a review list keeps walk verdicts until a state read clears them', () => {
  const { updateCandidatesOf } = loadClient();
  const shape = (rows) => Array.from(rows, (row) => [row.name, Array.from(row.changedPaths)]);
  const block = { updates: { checkedAt: 2, available: [{ name: 'beta', changedPaths: ['a', 'b'] }] } };
  const walk = { status: 'failed', found: [{ name: 'alpha', changedPaths: ['x'] }] };
  const cleared = { ...walk, found: [] };
  assert.deepEqual(shape(updateCandidatesOf(block, walk)), [['alpha', ['x']]],
    'non-empty walk verdicts win over an old Host block');
  assert.deepEqual(shape(updateCandidatesOf(block, cleared)), [['beta', ['a', 'b']]],
    'a landed state read makes the Host block authoritative');
  assert.deepEqual(shape(updateCandidatesOf({ updates: { checkedAt: 0, available: [] } }, cleared)), [],
    'an empty landed Host block stays empty');
  assert.deepEqual(shape(updateCandidatesOf(null, walk)), [['alpha', ['x']]],
    'a missing Host block falls back to the walk');
  assert.deepEqual(shape(updateCandidatesOf(null, null)), []);
});

test('only skills with a recorded source and a directory can be checked', () => {
  const { trackedUpdateSkills } = loadClient();
  const catalog = [
    { name: 'gamma', installed: { ref: 'a/b' }, dir: '/skills/gamma' },
    { name: 'Zeta', installed: { ref: 'a/z' }, dir: '/skills/Zeta' },
    { name: 'alpha', installed: { ref: 'a/c' }, dir: '/skills/alpha' },
    { name: 'flat', installed: { ref: 'a/d' }, dir: null },
    { name: 'untracked', installed: null, dir: '/skills/untracked' },
    { name: 'blank', installed: { ref: 'a/e' }, dir: '' },
    null,
    'not a skill',
    { name: '', installed: { ref: 'a/f' }, dir: '/skills/blank-name' },
  ];
  assert.deepEqual(Array.from(trackedUpdateSkills(catalog)), ['Zeta', 'alpha', 'gamma'],
    'code points, like the Host, so the walk slices line up');
  assert.deepEqual(Array.from(trackedUpdateSkills(null)), []);
});

test('a pick follows the live list and never sends a name the Host dropped', () => {
  const { updateTargetsOf } = loadClient();
  assert.deepEqual(Array.from(updateTargetsOf(null, ['alpha', 'beta'])), ['alpha', 'beta'], 'null means every live name');
  assert.deepEqual(Array.from(updateTargetsOf(['beta', 'gone'], ['alpha', 'beta'])), ['beta'], 'dead names drop out');
  assert.deepEqual(Array.from(updateTargetsOf(['beta', 'alpha'], ['alpha', 'beta'])), ['alpha', 'beta'],
    'the Host order decides, not the click order');
  assert.deepEqual(Array.from(updateTargetsOf([], ['alpha'])), [], 'an empty pick stays empty');
});

test('toggling one name or every name keeps the Host order', () => {
  const { toggleUpdateTarget } = loadClient();
  const names = ['alpha', 'beta', 'gamma'];
  assert.equal(toggleUpdateTarget(['alpha'], names, null), null, 'all-on follows the live list');
  assert.deepEqual(Array.from(toggleUpdateTarget(null, names, null)), [], 'all-off is a real choice');
  assert.deepEqual(Array.from(toggleUpdateTarget(null, names, 'beta')), ['alpha', 'gamma']);
  assert.deepEqual(Array.from(toggleUpdateTarget([], names, 'gamma')), ['gamma']);
  const off = toggleUpdateTarget(null, names, 'beta');
  assert.deepEqual(Array.from(toggleUpdateTarget(off, names, 'beta')), ['alpha', 'beta', 'gamma'],
    'toggling twice restores the Host order');
});

test('a check walks every tracked skill fresh, in chunks of four, and lands one state read', async () => {
  const posts = [];
  const urls = [];
  const { createRuntime } = loadClient(async (url, init) => {
    urls.push(url);
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      posts.push(body);
      const nextCursor = Math.min(body.cursor + 4, 10);
      const checked = body.cursor === 0
        ? [
          { name: 'skill-00', available: true, changedPaths: ['SKILL.md', 'references/a.md'] },
          { name: 'skill-01', available: true, error: 'source-unavailable' },
          { name: 'skill-02', available: false },
          { name: 'skill-03', available: true, changedPaths: [] },
        ]
        : [];
      return {
        ok: true,
        json: async () => ({ ok: true, total: 10, cursor: body.cursor, nextCursor, done: nextCursor >= 10, checked }),
      };
    }
    return {
      ok: true,
      json: async () => ({
        ok: true,
        ...trackedCatalog(10),
        updates: {
          checkedAt: 11,
          available: [
            { name: 'skill-03', changedPaths: [] },
            { name: 'skill-00', changedPaths: ['SKILL.md', 'references/a.md'] },
          ],
        },
      }),
    };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    urls.length = 0;
    let merged = null;
    runtime.store.subscribe(() => {
      const record = updateCheckOf(runtime);
      if (record !== null && Array.isArray(record.found) && record.found.length > 0) merged = record.found;
    });
    const run = runtime.checkUpdates();
    const started = updateCheckOf(runtime);
    assert.equal(started.status, 'running');
    assert.equal(started.total, 10, 'the tracked count is the total before the first chunk answers');
    assert.equal(started.done, 0);
    assert.equal(await run, true);
    assert.deepEqual(posts.map((body) => [body.action, body.cursor, body.limit, body.refresh]), [
      ['check-updates', 0, UPDATE_CHECK_CHUNK, true],
      ['check-updates', 4, UPDATE_CHECK_CHUNK, true],
      ['check-updates', 8, UPDATE_CHECK_CHUNK, true],
    ], 'every chunk asks for the truth, four skills at a time');
    assert.deepEqual(posts.filter((body) => body.action !== 'check-updates'), [], 'a check never writes a skill');
    const finished = updateCheckOf(runtime);
    assert.equal(finished.status, 'done');
    assert.equal(finished.done, 10);
    assert.equal(finished.total, 10);
    assert.equal(finished.completedAt > 0, true);
    assert.deepEqual(Array.from(merged, (entry) => [entry.name, Array.from(entry.changedPaths)]),
      [['skill-00', ['SKILL.md', 'references/a.md']], ['skill-03', []]],
      'the walk keeps available rows and drops errored and unavailable ones');
    assert.deepEqual(Array.from(finished.found), [],
      'a landed state read makes the Host block the only truth');
    assert.equal(urls.filter((url) => url === 'skill-dashboard/state').length, 1, 'one state read lands the block');
    assert.equal(runtime.store.getSnapshot().data.updates.checkedAt, 11);
  } finally {
    runtime.dispose();
  }
});

test('a failed post-walk state read keeps the walk as the review list', async () => {
  const catalog = {
    skills: [{ name: 'alpha', path: '/skills/alpha/SKILL.md', installed: { ref: 'owner/repo#alpha' }, dir: '/skills/alpha' }],
  };
  let failState = false;
  const { createRuntime, updateCandidatesOf, updateViewOf } = loadClient(async (url) => {
    if (url.endsWith('/action')) {
      return {
        ok: true,
        json: async () => ({
          ok: true, total: 1, cursor: 0, nextCursor: 1, done: true,
          checked: [{ name: 'alpha', available: true, changedPaths: ['SKILL.md'] }],
        }),
      };
    }
    if (failState) {
      return { ok: false, status: 503, json: async () => ({ ok: false, code: 'state-unavailable' }) };
    }
    return {
      ok: true,
      json: async () => ({
        ok: true,
        ...catalog,
        updates: { checkedAt: 2, available: [{ name: 'beta', changedPaths: ['old.md'] }] },
      }),
    };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    failState = true;
    assert.equal(await runtime.checkUpdates(), true, 'the walk itself completed');
    const snapshot = runtime.store.getSnapshot();
    const { completedAt, ...checkShape } = updateCheckShape(updateCheckOf(runtime));
    assert.equal(completedAt > 0, true);
    assert.deepEqual(checkShape, {
      status: 'done', done: 1, total: 1, cursor: 1, found: ['alpha'], failure: null,
    });
    assert.equal(snapshot.data.updates.available[0].name, 'beta', 'the old Host block stayed in memory');
    const candidates = updateCandidatesOf(snapshot.data, snapshot.updateCheck);
    assert.deepEqual(Array.from(candidates, (row) => row.name), ['alpha'], 'review shows the new walk rows');
    assert.equal(updateViewOf({
      check: snapshot.updateCheck,
      apply: snapshot.updateApply,
      availableCount: candidates.length,
      checkedAt: snapshot.data.updates.checkedAt,
    }), 'review');
  } finally {
    runtime.dispose();
  }
});

test('a failed chunk retries the same cursor instead of restarting the walk', async () => {
  const cursors = [];
  const urls = [];
  let failed = false;
  const { createRuntime } = loadClient(async (url, init) => {
    urls.push(url);
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      cursors.push(body.cursor);
      if (body.cursor === 4 && failed === false) {
        failed = true;
        return { ok: false, status: 502, json: async () => ({ ok: false, code: 'source-unavailable' }) };
      }
      const nextCursor = Math.min(body.cursor + 4, 12);
      return {
        ok: true,
        json: async () => ({ ok: true, total: 12, cursor: body.cursor, nextCursor, done: nextCursor >= 12, checked: [] }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, ...trackedCatalog(12), updates: { checkedAt: 5, available: [] } }) };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    urls.length = 0;
    assert.equal(await runtime.checkUpdates(), true);
    assert.deepEqual(cursors, [0, 4, 4, 8], 'the retry asks for the failed cursor again');
    assert.equal(updateCheckOf(runtime).status, 'done');
    assert.equal(urls.filter((url) => url === 'skill-dashboard/state').length, 1, 'one state read at the end');
  } finally {
    runtime.dispose();
  }
});

test('a walk that keeps failing stops at the same cursor and keeps its partial progress', async () => {
  const cursors = [];
  const urls = [];
  const { createRuntime } = loadClient(async (url, init) => {
    urls.push(url);
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      cursors.push(body.cursor);
      if (body.cursor === 4) {
        return { ok: false, status: 502, json: async () => ({ ok: false, code: 'source-rate-limited' }) };
      }
      const nextCursor = Math.min(body.cursor + 4, 8);
      return {
        ok: true,
        json: async () => ({ ok: true, total: 8, cursor: body.cursor, nextCursor, done: false, checked: [] }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, ...trackedCatalog(8), updates: { checkedAt: 0, available: [] } }) };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    urls.length = 0;
    assert.equal(await runtime.checkUpdates(), false);
    assert.deepEqual(cursors, [0, 4, 4], 'one retry at the same cursor, then stop');
    const finished = updateCheckOf(runtime);
    assert.equal(finished.status, 'failed');
    assert.equal(finished.failure, 'source-rate-limited');
    assert.equal(finished.done, 4, 'the verdicts already written stay visible');
    assert.equal(finished.total, 8);
    assert.equal(finished.completedAt > 0, true);
    assert.equal(urls.filter((url) => url === 'skill-dashboard/state').length, 1,
      'a failed walk still re-reads the verdicts the Host already wrote');
    assert.equal(runtime.store.getSnapshot().note, null, 'the overlay band is the error surface');
  } finally {
    runtime.dispose();
  }
});

test('a collapsed chunk total is retried at the same cursor', async () => {
  const cursors = [];
  let calls = 0;
  const { createRuntime } = loadClient(async (url, init) => {
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      cursors.push(body.cursor);
      calls += 1;
      if (calls === 2) {
        return {
          ok: true,
          json: async () => ({ ok: true, total: 0, cursor: body.cursor, nextCursor: 0, done: true, checked: [] }),
        };
      }
      const nextCursor = Math.min(body.cursor + 4, 8);
      return {
        ok: true,
        json: async () => ({ ok: true, total: 8, cursor: body.cursor, nextCursor, done: nextCursor >= 8, checked: [] }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, ...trackedCatalog(8), updates: { checkedAt: 0, available: [] } }) };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    assert.equal(await runtime.checkUpdates(), true);
    assert.deepEqual(cursors, [0, 4, 4], 'the collapsed cursor is retried before the walk ends');
    assert.equal(updateCheckOf(runtime).done, 8);
  } finally {
    runtime.dispose();
  }
});

test('one check chunk runs on a wider request envelope than every other route', async () => {
  const delays = [];
  const timers = {
    setTimeout: (callback, ms) => {
      delays.push(ms);
      return setTimeout(callback, ms);
    },
    clearTimeout,
  };
  const { createRuntime } = loadClient(async (url) => {
    if (url.endsWith('/action')) {
      return {
        ok: true,
        json: async () => ({ ok: true, total: 4, cursor: 0, nextCursor: 4, done: true, checked: [] }),
      };
    }
    return { ok: true, json: async () => ({ ok: true, skills: [], updates: { checkedAt: 5, available: [] } }) };
  }, timers);
  const runtime = createRuntime();
  try {
    delays.length = 0;
    await runtime.checkUpdates();
    assert.equal(delays.filter((ms) => ms === UPDATE_CHECK_REQUEST_TIMEOUT_MS).length, 1, 'the chunk request gets 25 s');
    assert.equal(delays.filter((ms) => ms === REQUEST_TIMEOUT_MS).length, 1, 'only the state read after it keeps 10 s');
    assert.equal(UPDATE_CHECK_REQUEST_TIMEOUT_MS, 25000);
    assert.equal(REQUEST_TIMEOUT_MS, 10000);

    delays.length = 0;
    await runtime.refresh();
    assert.deepEqual(delays.filter((ms) => ms === UPDATE_CHECK_REQUEST_TIMEOUT_MS), [], 'no other route widens its fence');
    assert.equal(delays.filter((ms) => ms === REQUEST_TIMEOUT_MS).length, 1);
  } finally {
    runtime.dispose();
  }
});

test('check and apply are single-flight against each other', async () => {
  let release;
  const posts = [];
  const { createRuntime } = loadClient(async (url, init) => {
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      posts.push(body);
      if (body.action === 'check-updates') {
        return new Promise((resolve) => {
          release = () => resolve({
            ok: true,
            json: async () => ({ ok: true, total: 4, cursor: 0, nextCursor: 4, done: true, checked: [] }),
          });
        });
      }
      return { ok: true, json: async () => ({ ok: true, name: body.name, changed: true }) };
    }
    return {
      ok: true,
      json: async () => ({
        ok: true,
        skills: [{ name: 'alpha', path: '/skills/alpha/SKILL.md' }],
        updates: { checkedAt: 3, available: [] },
      }),
    };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    const run = runtime.checkUpdates();
    assert.equal(runtime.checkUpdates(), run, 'a second gesture joins the running walk');
    assert.equal(await runtime.applyUpdates(['alpha']), false, 'an apply cannot start under a running walk');
    assert.deepEqual(posts.filter((body) => body.action === 'update'), []);
    release();
    assert.equal(await run, true);
  } finally {
    runtime.dispose();
  }
});

test('an apply posts every selected name in order and reports each result', async () => {
  const catalog = {
    skills: ['alpha', 'beta', 'gamma'].map((name) => ({ name, path: '/skills/' + name + '/SKILL.md' })),
  };
  const posts = [];
  const stateReads = [];
  const { createRuntime } = loadClient(async (url, init) => {
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      posts.push(body);
      if (body.action === 'update' && body.name === 'beta') {
        return { ok: false, status: 502, json: async () => ({ ok: false, code: 'update-failed', message: 'source unavailable' }) };
      }
      return { ok: true, json: async () => ({ ok: true, name: body.name, changed: true }) };
    }
    stateReads.push(url);
    return { ok: true, json: async () => ({ ok: true, ...catalog }) };
  });
  const runtime = createRuntime();
  const progress = [];
  runtime.store.subscribe(() => {
    const running = updateApplyOf(runtime);
    if (running !== null && running.status === 'running' && progress.at(-1) !== running.done) progress.push(running.done);
  });
  try {
    await runtime.refresh();
    stateReads.length = 0;
    const interrupted = {
      status: 'failed', done: 1, total: 3, cursor: 1,
      found: [{ name: 'alpha', changedPaths: ['SKILL.md'] }],
      failure: 'source-rate-limited', completedAt: 12,
    };
    runtime.store.set((current) => ({ ...current, updateCheck: interrupted }));
    const applying = runtime.applyUpdates(['alpha', 'beta', 'gamma']);
    assert.deepEqual(updateCheckShape(updateCheckOf(runtime)), { ...updateCheckShape(interrupted), found: [] },
      'apply clears only found and keeps the interrupted check record');
    assert.equal(await runtime.checkUpdates(), false, 'a check cannot start under a running apply');
    assert.equal(await applying, false, 'one refused name makes the receipt a failure');
    assert.deepEqual(posts.filter((body) => body.action !== 'update'), []);
    assert.deepEqual(posts.map((body) => body.name), ['alpha', 'beta', 'gamma'], 'a refusal never stops the next name');
    assert.deepEqual(posts.map((body) => body.path), [
      '/skills/alpha/SKILL.md', '/skills/beta/SKILL.md', '/skills/gamma/SKILL.md',
    ], 'each name carries the path the catalog listed');
    assert.deepEqual(progress, [0, 1, 2, 3], 'the bar advances once per name');
    assert.equal(stateReads.length, 1, 'one state read at the end');
    const snapshot = runtime.store.getSnapshot();
    assert.deepEqual(updateCheckShape(snapshot.updateCheck), { ...updateCheckShape(interrupted), found: [] },
      'a finished apply keeps the check successful or interrupted exactly as it was');
    assert.equal(snapshot.updateApply.status, 'done');
    assert.equal(snapshot.updateApply.done, 3);
    assert.deepEqual(Array.from(snapshot.updateApply.results, (entry) => ({ name: entry.name, ok: entry.ok, code: entry.code })), [
      { name: 'alpha', ok: true, code: null },
      { name: 'beta', ok: false, code: 'update-failed' },
      { name: 'gamma', ok: true, code: null },
    ]);
    assert.equal(snapshot.note.key, 'updates.applied');
    assert.deepEqual({ ...snapshot.note.params }, { ok: 2, failed: 1 });
    runtime.resetUpdateReceipt();
    assert.equal(updateApplyOf(runtime), null, 'closing a finished receipt clears it');
  } finally {
    runtime.dispose();
  }
});

test('a dropped connection fails the remaining names without another post', async () => {
  const catalog = {
    skills: ['alpha', 'beta', 'gamma'].map((name) => ({ name, path: '/skills/' + name + '/SKILL.md' })),
  };
  const posts = [];
  const { createRuntime } = loadClient(async (url, init) => {
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      posts.push(body);
      if (body.name === 'beta') throw new Error('offline');
      return { ok: true, json: async () => ({ ok: true, name: body.name, changed: true }) };
    }
    return { ok: true, json: async () => ({ ok: true, ...catalog }) };
  });
  const runtime = createRuntime();
  try {
    await runtime.refresh();
    assert.equal(await runtime.applyUpdates(['alpha', 'beta', 'gamma']), false);
    assert.deepEqual(posts.map((body) => body.name), ['alpha', 'beta'], 'nothing is posted after the connection drops');
    assert.deepEqual(
      Array.from(updateApplyOf(runtime).results, (entry) => ({ name: entry.name, ok: entry.ok, code: entry.code })),
      [
        { name: 'alpha', ok: true, code: null },
        { name: 'beta', ok: false, code: 'offline' },
        { name: 'gamma', ok: false, code: 'offline' },
      ],
    );
    assert.equal(updateApplyOf(runtime).done, 3, 'the bar still reaches the total');
  } finally {
    runtime.dispose();
  }
});

test('an applied walk cannot resurrect its rows once the receipt closes', async () => {
  const catalog = {
    skills: ['alpha', 'beta'].map((name) => ({
      name,
      path: '/skills/' + name + '/SKILL.md',
      installed: { ref: 'owner/repo#' + name },
      dir: '/skills/' + name,
    })),
  };
  let available = [];
  const { createRuntime, updateCandidatesOf, updateViewOf } = loadClient(async (url, init) => {
    if (url.endsWith('/action')) {
      const body = JSON.parse(init.body);
      if (body.action === 'check-updates') {
        available = catalog.skills.map((skill) => ({ name: skill.name, changedPaths: ['SKILL.md'] }));
        return {
          ok: true,
          json: async () => ({
            ok: true,
            total: catalog.skills.length,
            cursor: 0,
            nextCursor: catalog.skills.length,
            done: true,
            checked: catalog.skills.map((skill) => ({ name: skill.name, available: true, changedPaths: ['SKILL.md'] })),
          }),
        };
      }
      available = available.filter((entry) => entry.name !== body.name);
      return { ok: true, json: async () => ({ ok: true, name: body.name, changed: true }) };
    }
    return {
      ok: true,
      json: async () => ({
        ok: true,
        ...catalog,
        updates: { checkedAt: available.length > 0 ? 9 : 0, available },
      }),
    };
  });
  const runtime = createRuntime();
  const candidates = () => Array.from(
    updateCandidatesOf(runtime.store.getSnapshot().data, updateCheckOf(runtime)),
    (row) => row.name,
  );
  try {
    await runtime.refresh();
    assert.equal(await runtime.checkUpdates(), true);
    assert.deepEqual(candidates(), ['alpha', 'beta'], 'review reads the landed Host block');
    assert.equal(await runtime.applyUpdates(['alpha', 'beta']), true);
    runtime.resetUpdateReceipt();
    const snapshot = runtime.store.getSnapshot();
    assert.equal(updateCheckOf(runtime).status, 'done', 'a successful check stays successful after apply');
    assert.equal(updateCheckOf(runtime).failure, null);
    assert.deepEqual(Array.from(updateCheckOf(runtime).found), [], 'the walk kept no stale copy');
    assert.deepEqual(candidates(), [], 'the applied rows are gone from review');
    const view = updateViewOf({
      check: updateCheckOf(runtime),
      apply: snapshot.updateApply,
      availableCount: candidates().length,
      checkedAt: snapshot.data.updates.checkedAt,
    });
    assert.notEqual(view, 'review', `a closed, applied run must not review its own rows (was ${view})`);
  } finally {
    runtime.dispose();
  }
});

const diagnosis = {
  evaluatedAt: 1796000000000,
  since: 1795000000000,
  observedDays: 11,
  thresholds: { activeDays: 14, staleDays: 30, watchDays: 3 },
  counts: { active: 2, cleanup: 3, dormant: 1, kept: 1, unknown: 1, total: 8 },
  skills: [
    { name: 'pdf-merge', verdict: 'stale', bucket: 'cleanup', idleDays: 41, watchedDays: 11, lastUsedAt: 1792500000000, useCount: 2, keptAt: null, closed: false, writable: true, can: { disable: true, remove: true, keep: true } },
    { name: 'never-used', verdict: 'unused', bucket: 'cleanup', idleDays: null, watchedDays: 11, lastUsedAt: null, useCount: 0, keptAt: null, closed: false, writable: true, can: { disable: true, remove: true, keep: true } },
    { name: 'bundled-tool', verdict: 'unused', bucket: 'cleanup', idleDays: null, watchedDays: 30, lastUsedAt: null, useCount: 0, keptAt: null, closed: false, writable: false, can: { disable: false, remove: false, keep: true } },
    { name: 'old-notes', verdict: 'stale', bucket: 'dormant', idleDays: 53, watchedDays: 60, lastUsedAt: 1791500000000, useCount: 4, keptAt: null, closed: true, writable: true, can: { disable: false, remove: true, keep: true } },
    { name: 'code-review', verdict: 'active', bucket: 'active', idleDays: 2, watchedDays: 60, lastUsedAt: 1795800000000, useCount: 12, keptAt: null, closed: false, writable: true, can: { disable: false, remove: false, keep: false } },
    { name: 'archived', verdict: 'kept', bucket: 'kept', idleDays: 70, watchedDays: 60, lastUsedAt: 1790000000000, useCount: 1, keptAt: 1795000000000, closed: false, writable: true, can: { disable: true, remove: true, keep: true } },
    { name: 'just-added', verdict: 'unknown', bucket: 'unknown', idleDays: null, watchedDays: 1, lastUsedAt: null, useCount: 0, keptAt: null, closed: false, writable: true, can: { disable: false, remove: false, keep: true } },
    { name: 'cooling-skill', verdict: 'cooling', bucket: 'active', idleDays: 22, watchedDays: 60, lastUsedAt: 1794100000000, useCount: 3, keptAt: null, closed: false, writable: true, can: { disable: false, remove: false, keep: false } },
  ],
};

test('diagnosis queue filters by bucket and searches names without regard to case', () => {
  const { diagnosisRows } = loadClient();
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'cleanup' })), ['pdf-merge', 'never-used', 'bundled-tool']);
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'cleanup', query: '  PDF ' })), ['pdf-merge']);
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'cleanup', query: 'never' })), ['never-used']);
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'active' })), ['code-review', 'cooling-skill']);
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'cleanup', query: 'nothing' })), []);
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: 'cleanup', sort: 'name' })), ['bundled-tool', 'never-used', 'pdf-merge']);
  assert.equal(diagnosisRows(diagnosis, { bucket: 'cleanup' })[0].verdict, 'stale', 'the Host verdict is copied, not recomputed');
  assert.equal(diagnosisRows(diagnosis, { bucket: 'cleanup' })[0].can.remove, true);
  assert.equal(diagnosis.skills[0].name, 'pdf-merge', 'the projection does not mutate its input');
});

test('the five buckets partition the catalog and match the Host counts', () => {
  const { diagnosisRows } = loadClient();
  const buckets = ['cleanup', 'dormant', 'active', 'kept', 'unknown'];
  const lists = buckets.map((bucket) => diagnosisRows(diagnosis, { bucket }));
  const all = lists.flat();
  assert.equal(all.length, diagnosis.counts.total);
  assert.equal(all.length, diagnosis.skills.length);
  assert.equal(new Set(all.map((row) => row.name)).size, diagnosis.counts.total);
  buckets.forEach((bucket, index) => assert.equal(lists[index].length, diagnosis.counts[bucket], bucket));
  assert.deepEqual(names(diagnosisRows(diagnosis, { bucket: '' })), diagnosis.skills.map((skill) => skill.name));
});

test('a read-only row never enters a disable target list', () => {
  const { diagnosisRows, diagnosisTally } = loadClient();
  const rows = diagnosisRows(diagnosis, { bucket: 'cleanup' });
  const tally = diagnosisTally(rows, ['pdf-merge', 'bundled-tool']);
  assert.deepEqual(Array.from(tally.names), ['pdf-merge', 'bundled-tool']);
  assert.deepEqual(Array.from(tally.disable), ['pdf-merge']);
  assert.deepEqual(Array.from(tally.remove), ['pdf-merge']);
  assert.deepEqual(Array.from(tally.readonly), ['bundled-tool']);
  assert.deepEqual(Array.from(tally.keep, (entry) => ({ name: entry.name, keep: entry.keep })),
    [{ name: 'pdf-merge', keep: true }, { name: 'bundled-tool', keep: true }]);
  const dormant = diagnosisTally(diagnosisRows(diagnosis, { bucket: 'dormant' }), ['old-notes']);
  assert.deepEqual(Array.from(dormant.disable), [], 'a closed skill cannot be disabled');
  assert.deepEqual(Array.from(dormant.remove), ['old-notes']);
  assert.deepEqual(Array.from(diagnosisTally(rows, []).names), []);
  assert.deepEqual(Array.from(diagnosisTally(rows, ['code-review']).names), [], 'a row outside the queue is not a target');
});

test('a kept row in the tally offers unkeep rather than keep', () => {
  const { diagnosisRows, diagnosisTally } = loadClient();
  const tally = diagnosisTally(diagnosisRows(diagnosis, { bucket: 'kept' }), ['archived']);
  assert.deepEqual(Array.from(tally.keep, (entry) => ({ name: entry.name, keep: entry.keep })), [{ name: 'archived', keep: false }]);
  assert.equal(tally.keep[0].keep, false);
  assert.deepEqual(Array.from(diagnosisTally(diagnosisRows(diagnosis, { bucket: 'active' }), ['code-review']).keep), [],
    'a row the Host marked cannot be kept is not a target');
});

test('discover source tabs keep a text-only hover, with no boxed background', () => {
  // The generic segmented hover paints --skd-hover; with the discover tabs' zero
  // horizontal padding that reads as a grey slab hugging the label. The underline
  // appearance must cancel it inside the hover-capable media block.
  const hoverBlock = source.slice(source.indexOf('@media (hover:hover){'));
  const rule = '.skd-discover .skd-segment:not(:disabled):not([data-active]):hover{background:none}';
  assert.ok(hoverBlock.includes(rule), 'the discover hover override lives in the hover media block');
  assert.ok(source.indexOf(rule) > source.indexOf('.skd-segment:not(:disabled):not([data-active]):hover'),
    'the override follows the generic hover rule it cancels');
});
