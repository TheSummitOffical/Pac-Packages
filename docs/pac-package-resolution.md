# PAC package resolution

Summit PAC resolves packages by name, operating system, and CPU architecture. Package names are normalized to use the target platform suffix, for example:

- node-linux-amd64
- node-linux-arm64
- python-linux-amd64
- llvm-linux-arm64
- rust-linux-amd64

## Version-aware installation

PAC supports both unversioned and version-specific installs:

- pac install node
- pac install node@22
- pac install node@20
- pac install python@3.12
- pac install llvm@18

The registry records a package `version` field as metadata and the PAC client may map a requested version to a package name such as `node@22-linux-arm64` or to a package entry that declares a matching semantic version.

## Architecture and OS detection

PAC compares the host environment against the registry metadata:

- OS: linux, android, macos, windows
- architecture: arm64, amd64, x86

Examples:

- Android ARM64 -> node-linux-arm64
- Linux AMD64 -> node-linux-amd64
- macOS ARM64 -> node-macos-arm64

The registry entry format remains compatible with the existing PAC server and supports both archive and directory packages:

```json
{
  "name": "node",
  "version": "22",
  "os": "linux",
  "architecture": "arm64",
  "type": "archive",
  "file": "node-linux-arm64.tgz",
  "sha256": "...",
  "size": 123456
}
```

The server continues to handle directory packages by resolving request paths under `packages/binaries/<pkg>/<file>` and archive packages by resolving the `.tgz` file in `packages/binaries/`.

## Scalability

The registry remains iterable across hundreds of packages and multiversion toolchains because each package entry is keyed by its package identity and metadata continues to describe platform, architecture, version, and executable entry point.
