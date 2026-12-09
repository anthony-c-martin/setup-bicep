# setup-bicep

A GitHub Action that installs the [Bicep CLI](https://github.com/Azure/bicep) and adds it to `PATH`, so you can run `bicep` in subsequent workflow steps.

## Features

- Installs the Bicep version specified in your Bicep configuration, or the latest release if no version is configured.
- Cross-platform — works on Linux, macOS, and Windows runners.
- Caches the download via the runner tool cache.
- Registers a [problem matcher](https://github.com/actions/toolkit/blob/main/docs/problem-matchers.md) so Bicep warnings and errors surface as inline annotations on your workflow runs and pull requests.

## Usage

See [action.yml](./action.yml) for the supported inputs.

### Basic:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: anthony-c-martin/setup-bicep@v1
  - run: bicep lint --pattern './infra/**/*.bicep'
```

### Pin to a specific version:

Set `bicep.version` in your `bicepconfig.json`:

```json
{
  "bicep": {
    "version": "0.45.6"
  }
}
```

Version resolution uses `@azure/bicep-rpc-client`, including JSON comments,
`extends` chains, and version ranges (for example, `">=0.45.0, <0.46.0"`).
For a range, the highest matching release returned by the release feed is installed.
Invalid constraints or ranges with no matching release fail the action.

Discovery starts at the GitHub workspace root and searches parent directories.
To start in another directory, set `root`:

```yaml
steps:
  - uses: actions/checkout@v4
  - uses: anthony-c-martin/setup-bicep@v1
    with:
      root: ./infra
  - run: bicep lint --pattern './infra/**/*.bicep'
```

Any warnings or errors emitted are annotated directly on the changed lines thanks to the bundled problem matcher.

## License

[MIT](./LICENSE)
