# setup-bicep

A GitHub Action that installs the [Bicep CLI](https://github.com/Azure/bicep) and adds it to `PATH`, so you can run `bicep` in subsequent workflow steps.

## Features

- Installs the Bicep version specified in your Bicep configuration, or the latest release if no version is configured.
- Cross-platform — works on Linux, macOS, and Windows runners.
- Caches the download via the runner tool cache.
- Registers a [problem matcher](https://github.com/actions/toolkit/blob/main/docs/problem-matchers.md) so Bicep warnings and errors surface as inline annotations on your workflow runs and pull requests.

## Usage

See [action.yml](./action.yml) for the supported inputs.

### Install Bicep

Check out your repository before running the action so it can read your Bicep
configuration. If no version is configured, the action installs the latest release.

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: anthony-c-martin/setup-bicep@v1
  - run: bicep lint --pattern './infra/**/*.bicep'
```

### Pin your Bicep version

Commit a `bicepconfig.json` file with `bicep.version` set to keep your workflow
on a specific Bicep release:

```json
{
  "bicep": {
    "version": "0.45.6"
  }
}
```

You can also use a version range, such as `">=0.45.0, <0.46.0"`, to install the
newest available release within those bounds. If the version constraint is invalid
or no available release matches the range, the action fails instead of installing
a different version.

Configuration files can include JSON comments and inherit settings from another
file using `extends`.

### Use configuration from another directory

By default, the action looks for `bicepconfig.json` in your repository root, then
in parent directories. Set `root` to start the search in a different directory,
such as the folder containing your infrastructure:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: anthony-c-martin/setup-bicep@v1
    with:
      root: ./infra
  - run: bicep lint --pattern './infra/**/*.bicep'
```

Any warnings or errors emitted are annotated directly on the changed lines thanks to the bundled problem matcher.

### Deprecated `version` input

The optional `version` input is still supported for compatibility, but emits a
warning. Please migrate to `bicep.version` in `bicepconfig.json`.
When supplied, `version` overrides configuration-based version selection and accepts
exact versions with or without a leading `v`, or `latest`.
Combining `version` with an explicitly supplied `root` (including `root: .`) fails
the action.

## License

[MIT](./LICENSE)
