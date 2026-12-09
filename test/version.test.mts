import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Bicep } from '@azure/bicep-rpc-client';
import { getVersion } from '../src/version.ts';

let root: string;

beforeEach(async () => {
  root = await fs.mkdtemp(path.join(os.tmpdir(), 'setup-bicep-test-'));
});

afterEach(async () => {
  mock.restoreAll();
  await fs.rm(root, { recursive: true, force: true });
});

async function writeConfig(config: object) {
  await fs.writeFile(path.join(root, 'bicepconfig.json'), JSON.stringify(config));
}

test('uses latest when no config or version constraint is present', async () => {
  assert.equal(await getVersion(root), undefined);
  await writeConfig({});
  assert.equal(await getVersion(root), undefined);
});

test('rejects missing roots and file paths instead of installing latest', async () => {
  await assert.rejects(getVersion(path.join(root, 'missing')), /ENOENT/);
  await writeConfig({});
  await assert.rejects(getVersion(path.join(root, 'bicepconfig.json')), /not a directory/);
});

test('resolves exact pins without querying the release feed', async () => {
  const releases = mock.method(Bicep, 'listReleases', async () => {
    throw new Error('Exact pins should not query releases');
  });
  await writeConfig({ bicep: { version: '0.45.6' } });
  assert.equal(await getVersion(root), '0.45.6');
  assert.equal(releases.mock.callCount(), 0);
});

test('preserves deprecated version overrides and warns to migrate to Bicep config', async () => {
  await writeConfig({ bicep: { version: '0.44.1' } });
  const warnings: string[] = [];
  mock.method(process.stdout, 'write', (chunk: string | Uint8Array) => {
    warnings.push(chunk.toString());
    return true;
  });
  for (const version of ['v0.45.6', '0.45.6']) {
    assert.equal(await getVersion(root, version), '0.45.6');
  }
  assert.equal(await getVersion(root, 'latest'), undefined);
  assert.equal(warnings.filter(message => message.includes('::warning::') &&
    message.includes('deprecated') && message.includes('bicepconfig.json')).length, 3);
});

test('bundled action rejects version combined with any explicit root before installation', () => {
  for (const rootInput of ['.', 'infra']) {
    const result = spawnSync(process.execPath, [fileURLToPath(new URL('../dist/index.cjs', import.meta.url))], {
      env: { ...process.env, INPUT_VERSION: 'v0.45.6', INPUT_ROOT: rootInput },
      encoding: 'utf8',
      timeout: 10000,
    });
    assert.ifError(result.error);
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /::error::Error: The "version" and "root" inputs cannot be used together/);
    assert.doesNotMatch(result.stdout, /Downloading bicep/);
  }
});

test('resolves inherited pins from an overridden root and accepts JSON comments', async () => {
  await fs.mkdir(path.join(root, 'infra'));
  await writeConfig({ bicep: { version: '0.44.1' } });
  await fs.writeFile(path.join(root, 'infra', 'bicepconfig.json'), `{
    // Override the workspace configuration through a shared config.
    "extends": "../shared.json",
  }`);
  await fs.writeFile(path.join(root, 'shared.json'), JSON.stringify({ bicep: { version: '0.45.6' } }));
  assert.equal(await getVersion(path.join(root, 'infra')), '0.45.6');
});

test('selects the highest matching published version for a range', async () => {
  mock.method(Bicep, 'listReleases', async () => ['0.46.0', '0.45.1', '0.45.6', '0.44.1']);
  await writeConfig({ bicep: { version: '>=0.45.0, <0.46.0' } });
  assert.equal(await getVersion(root), '0.45.6');
});

test('fails rather than installing latest when no published release matches', async () => {
  mock.method(Bicep, 'listReleases', async () => ['0.44.1', '0.46.0']);
  await writeConfig({ bicep: { version: '>=0.45.0, <0.46.0' } });
  await assert.rejects(getVersion(root), /No published Bicep release satisfies/);
});

test('surfaces invalid constraints, broken extends chains, and release feed errors', async () => {
  await writeConfig({ bicep: { version: 'invalid' } });
  await assert.rejects(getVersion(root), /not a valid Bicep version/);
  await writeConfig({ extends: './missing.json' });
  await assert.rejects(getVersion(root), /Config file not found/);
  mock.method(Bicep, 'listReleases', async () => {
    throw new Error('Release feed unavailable');
  });
  await writeConfig({ bicep: { version: '>=0.45.0' } });
  await assert.rejects(getVersion(root), /Release feed unavailable/);
});
