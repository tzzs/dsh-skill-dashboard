import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const json = async (path) => JSON.parse(await readFile(new URL(path, root), 'utf8'));
const config = await json('release-please-config.json');
const manifest = await json('.release-please-manifest.json');
assert.deepEqual(Object.keys(config.packages).sort(), ['skill-dashboard']);
assert.deepEqual(Object.keys(manifest).sort(), ['skill-dashboard']);
const release = config.packages['skill-dashboard'];
assert.equal(release['release-type'], 'node');
assert.equal(release['include-component-in-tag'], false);
assert.equal(release['include-v-in-tag'], true);
assert.equal(release['changelog-path'], 'CHANGELOG.md');

const pkg = await json('skill-dashboard/package.json');
const lock = await json('skill-dashboard/package-lock.json');
assert.match(pkg.version, /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/);
assert.equal(manifest['skill-dashboard'], pkg.version, 'release manifest must match package version');
assert.equal(lock.version, pkg.version, 'lockfile version must match package version');
assert.equal(lock.packages[''].version, pkg.version, 'lockfile root must match package version');
assert.equal(lock.name, pkg.name);
// The plugin is published to the public registry, so the scope must be installable
// and the bundle must not be marked private.
assert.equal(pkg.private, undefined, 'a published package must not be private');
assert.equal(pkg.publishConfig?.access, 'public', 'the package must publish with public access');
assert.equal(pkg.publishConfig?.registry, 'https://registry.npmjs.org/', 'publishing must target the public registry');
assert.match(pkg.name, /^@[a-z0-9-]+\/dsh-skill-dashboard$/, 'the package must live under the maintainer scope');
assert.equal(pkg.license, 'MIT', 'the package must declare the repository license');
for (const path of ['index.js', 'client.js', 'cordis.patch.yml', 'icon.svg', 'locale/zh.json', 'locale/en.json', 'LICENSE', 'README.md', 'README.zh.md']) {
  await access(new URL('skill-dashboard/' + path, root));
}
// The client factory id and the Host patch row must match the published name,
// otherwise the bundle loads under one id and resolves under another.
const clientSource = await readFile(new URL('skill-dashboard/client.js', root), 'utf8');
assert.match(clientSource, new RegExp(`id: '${pkg.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}'`),
  'the client factory id must equal the package name');
const patch = await readFile(new URL('skill-dashboard/cordis.patch.yml', root), 'utf8');
assert.ok(patch.includes(`name: '${pkg.name}'`), 'the Host patch row must reference the package name');
// The repository is public: both language entry points and the license must resolve.
for (const path of ['LICENSE', 'README.md', 'README.zh.md']) await access(new URL(path, root));
const license = await readFile(new URL('LICENSE', root), 'utf8');
assert.match(license, /^MIT License\n/, 'the repository license file must stay MIT');
console.log(`Release metadata is consistent: ${pkg.name}@${pkg.version}`);
