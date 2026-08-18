import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '..');
const binariesDir = path.join(repoRoot, 'packages', 'binaries');

fs.mkdirSync(binariesDir, { recursive: true });

const packageSpecs = [
  // Languages & Runtimes (Core)
  { name: 'node', version: '22.11', binaries: ['node', 'npm', 'npx'], executable: 'node', description: 'Node.js JavaScript runtime' },
  { name: 'python', version: '3.12', binaries: ['python3', 'python3.12', 'pip3', 'pip', 'pydoc3'], executable: 'python3', description: 'Python interpreter' },
  { name: 'ruby', version: '3.3', binaries: ['ruby', 'gem', 'bundle', 'irb'], executable: 'ruby', description: 'Ruby interpreter' },
  { name: 'go', version: '1.23', binaries: ['go', 'gofmt'], executable: 'go', description: 'Go programming language' },
  { name: 'dotnet', version: '8.0', binaries: ['dotnet'], executable: 'dotnet', description: '.NET SDK' },
  { name: 'java-jdk', version: '21.0', binaries: ['java', 'javac', 'jar', 'jlink', 'jmod'], executable: 'java', description: 'Java Development Kit' },

  // Compilers & Toolchains (Core)
  { name: 'gcc', version: '13', binaries: ['gcc', 'cc', 'g++', 'c++', 'gfortran'], executable: 'gcc', description: 'GNU Compiler Collection' },
  { name: 'clang', version: '18', binaries: ['clang', 'clang++', 'clang-format', 'clang-tidy'], executable: 'clang', description: 'Clang/LLVM C/C++ compiler' },
  { name: 'llvm', version: '18', binaries: ['llvm-config', 'llvm-ar', 'llvm-nm', 'llvm-strip'], executable: 'llvm-config', description: 'LLVM toolchain' },
  { name: 'make', version: '4.4', binaries: ['make'], executable: 'make', description: 'GNU Make build tool' },
  { name: 'cmake', version: '3.31', binaries: ['cmake', 'cpack', 'ctest'], executable: 'cmake', description: 'CMake build system' },

  // Core Tools
  { name: 'git', version: '2.47', binaries: ['git', 'git-receive-pack', 'git-upload-pack'], executable: 'git', description: 'Git version control' },
  { name: 'curl', version: '8.9', binaries: ['curl'], executable: 'curl', description: 'HTTP client library' },
  { name: 'wget', version: '1.25', binaries: ['wget'], executable: 'wget', description: 'HTTP download utility' },
  { name: 'openssl', version: '3.0', binaries: ['openssl'], executable: 'openssl', description: 'SSL/TLS cryptography' },

  // Package Managers
  { name: 'npm', version: '11.2', binaries: ['npm', 'npx'], executable: 'npm', description: 'Node package manager' },
  { name: 'yarn', version: '4.0', binaries: ['yarn'], executable: 'yarn', description: 'Yarn package manager' },
  { name: 'pip', version: '24.0', binaries: ['pip', 'pip3'], executable: 'pip3', description: 'Python package manager' },
  { name: 'cargo', version: '1.82', binaries: ['cargo'], executable: 'cargo', description: 'Rust package manager' },

  // Tools
  { name: 'vim', version: '9.0', binaries: ['vim', 'vi', 'vimdiff'], executable: 'vim', description: 'Vi improved editor' },
  { name: 'nano', version: '8.0', binaries: ['nano'], executable: 'nano', description: 'GNU Nano editor' },
  { name: 'tar', version: '1.35', binaries: ['tar'], executable: 'tar', description: 'Archive utility' },
  { name: 'gzip', version: '1.13', binaries: ['gzip', 'gunzip', 'zcat'], executable: 'gzip', description: 'Compression utility' },
  { name: 'zip', version: '3.0', binaries: ['zip', 'unzip'], executable: 'zip', description: 'ZIP archiver' },
  { name: 'htop', version: '3.3', binaries: ['htop'], executable: 'htop', description: 'Interactive process viewer' },
  { name: 'openssh-client', version: '9.6', binaries: ['ssh', 'ssh-keygen', 'scp', 'sftp'], executable: 'ssh', description: 'OpenSSH client' },
  { name: 'less', version: '643', binaries: ['less', 'lesskey'], executable: 'less', description: 'Pager utility' },
  { name: 'grep', version: '3.11', binaries: ['grep', 'egrep', 'fgrep'], executable: 'grep', description: 'Text search utility' },
  { name: 'sed', version: '4.9', binaries: ['sed'], executable: 'sed', description: 'Stream editor' },
  { name: 'awk', version: '5.1', binaries: ['awk', 'gawk'], executable: 'gawk', description: 'Text processing language' },
  { name: 'jq', version: '1.7', binaries: ['jq'], executable: 'jq', description: 'JSON query language' },
];

function which(command) {
  try {
    return execFileSync('which', [command], { encoding: 'utf8' }).trim();
  } catch {
    return null;
  }
}

function listSharedLibraries(binary) {
  try {
    const output = execFileSync('ldd', [binary], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
    const matches = Array.from(output.matchAll(/=>\s+(\/[^\s]+)|\s+(\/[^\s]+)\s*\(/g), m => m[1] || m[2]).filter(Boolean);
    return [...new Set(matches)];
  } catch {
    return [];
  }
}

function normalizeTarget(target) {
  const [os, arch] = target.split('-');
  return { os, arch };
}

function targetList() {
  const envTargets = (process.env.PAC_TARGETS || 'linux-amd64,linux-arm64').split(',').map(t => t.trim()).filter(Boolean);
  if (envTargets.length) return envTargets;
  return ['linux-amd64', 'linux-arm64'];
}

function packageName(specName, target) {
  return `${specName}-${target}`;
}

function copyWithDeps(source, destDir) {
  const sourcePath = source.trim();
  if (!sourcePath || !fs.existsSync(sourcePath)) return;

  const targetPath = path.join(destDir, path.basename(sourcePath));
  fs.copyFileSync(sourcePath, targetPath);
  fs.chmodSync(targetPath, 0o755);

  for (const lib of listSharedLibraries(sourcePath)) {
    const out = path.join(destDir, '..', 'lib', path.basename(lib));
    fs.mkdirSync(path.dirname(out), { recursive: true });
    if (!fs.existsSync(out)) {
      fs.copyFileSync(lib, out);
    }
  }
}

function makeWrapper(binaryName, realBinaryName) {
  return `#!/bin/sh
DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
export LD_LIBRARY_PATH="$DIR/../lib\${LD_LIBRARY_PATH:+:\$LD_LIBRARY_PATH}"
export PATH="$DIR:$PATH"
exec "$DIR/${realBinaryName}" "$@"
`;
}

function writeToolPackage(spec, target) {
  const pkgName = packageName(spec.name, target);
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), `${pkgName}-`));
  const pkgDir = path.join(tmpRoot, pkgName);
  const binDir = path.join(pkgDir, 'bin');
  const libDir = path.join(pkgDir, 'lib');

  fs.mkdirSync(binDir, { recursive: true });
  fs.mkdirSync(libDir, { recursive: true });

  const installed = [];
  for (const binaryName of spec.binaries) {
    const resolved = which(binaryName);
    if (!resolved) continue;

    const realName = `${binaryName}.real`;
    fs.copyFileSync(resolved, path.join(binDir, realName));
    fs.chmodSync(path.join(binDir, realName), 0o755);

    fs.writeFileSync(path.join(binDir, binaryName), makeWrapper(binaryName, realName));
    fs.chmodSync(path.join(binDir, binaryName), 0o755);

    installed.push(binaryName);

    for (const lib of listSharedLibraries(resolved)) {
      const out = path.join(libDir, path.basename(lib));
      if (!fs.existsSync(out)) {
        fs.copyFileSync(lib, out);
      }
    }
  }

  if (!installed.length) {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
    return false;
  }

  const manifest = {
    name: spec.name,
    version: process.env.PAC_PACKAGE_VERSION || spec.version,
    os: normalizeTarget(target).os,
    architecture: normalizeTarget(target).arch,
    executable: spec.executable,
    description: spec.description || '',
    dependencies: [],
    files: installed.map(name => ({ file: `bin/${name}` }))
  };

  fs.writeFileSync(path.join(pkgDir, 'pac-manifest.json'), JSON.stringify(manifest, null, 2));

  const archivePath = path.join(binariesDir, `${pkgName}.tgz`);
  if (fs.existsSync(archivePath)) fs.rmSync(archivePath);

  execFileSync('tar', ['-czf', archivePath, '-C', tmpRoot, pkgName], { stdio: 'inherit' });

  fs.rmSync(tmpRoot, { recursive: true, force: true });
  console.log(`Built ${archivePath}`);
  return true;
}

const targets = targetList();
for (const spec of packageSpecs) {
  for (const target of targets) {
    writeToolPackage(spec, target);
  }
}

console.log(`Built PAC archives for targets: ${targets.join(', ')}`);
