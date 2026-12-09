import path from 'path';
import fs from 'fs/promises';
import { Bicep, resolveConfigChain, selectHighestSatisfyingVersion } from '@azure/bicep-rpc-client';

export async function getVersion(root: string): Promise<string | undefined> {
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
