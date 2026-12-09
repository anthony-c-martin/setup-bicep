import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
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
