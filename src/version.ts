import path from 'path';
import fs from 'fs/promises';
import * as core from '@actions/core';
import { Bicep, resolveConfigChain, selectHighestSatisfyingVersion } from '@azure/bicep-rpc-client';

export async function getVersion(root: string, requestedVersion?: string): Promise<string | undefined> {
  if (requestedVersion) {
    core.warning('The "version" input is deprecated. Please set bicep.version in bicepconfig.json instead.');
    return requestedVersion === 'latest' ? undefined : requestedVersion.replace(/^v/, '');
  }

  if (!(await fs.stat(root)).isDirectory()) {
    throw new Error(`Bicep configuration root is not a directory: ${root}`);
  }

  const { bicepVersionRange, declaringConfigPath } = await resolveConfigChain(path.join(root, 'bicepconfig.json'));
  if (!bicepVersionRange) {
    return undefined;
  }

  if (bicepVersionRange.isExactVersion) {
    return bicepVersionRange.toString();
  }

  const version = selectHighestSatisfyingVersion(bicepVersionRange, await Bicep.listReleases());
  if (!version) {
    throw new Error(`No published Bicep release satisfies "${bicepVersionRange}" from ${declaringConfigPath}.`);
  }

  return version;
}
