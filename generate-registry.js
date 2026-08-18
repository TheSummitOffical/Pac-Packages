import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";
import { execFileSync } from "child_process";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const binaryDir = path.join(
  __dirname,
  "packages",
  "binaries"
);

const registryPath = path.join(
  __dirname,
  "registry.json"
);

const ignored = [
  ".git",
  ".gitignore",
  ".DS_Store",
  ".",
  "README.md",
  ".md",
  "readme.md",
  "LICENSE",
  "license",
];

const ignoredExtensions = [
  ".tgz",
  ".tar.gz"
];

function shouldIgnore(name) {
  return ignoredExtensions.some(ext =>
    name.endsWith(ext)
  );
}

function hash(file) {
  return crypto
    .createHash("sha256")
    .update(fs.readFileSync(file))
    .digest("hex");
}

function collectFiles(dir, base) {
  let files = [];

  for (const item of fs.readdirSync(dir)) {

    if (ignored.includes(item)) {
      continue;
    }

    const full = path.join(dir, item);

    if (fs.statSync(full).isDirectory()) {
      files.push(...collectFiles(full, base));
    } else {
      files.push({
        file: path.relative(base, full),
        size: fs.statSync(full).size,
        sha256: hash(full)
      });
    }
  }

  return files;
}

function parsePackageManifest(archivePath, archiveName) {
  try {
    const entries = execFileSync(
      "tar",
      ["-tzf", archivePath],
      { encoding: "utf8" }
    );

    const manifestEntry = entries
      .split(/\r?\n/)
      .find(line => line.endsWith("/pac-manifest.json") || line === "pac-manifest.json");

    if (!manifestEntry) {
      return null;
    }

    const contents = execFileSync(
      "tar",
      ["-xOf", archivePath, manifestEntry],
      { encoding: "utf8" }
    );

    const manifest = JSON.parse(contents);
    const packageName = manifest.name || archiveName.replace(/\.tgz$/, "");

    return {
      name: packageName,
      version: manifest.version || "latest",
      os: manifest.os || "linux",
      architecture: manifest.architecture || "amd64",
      executable: manifest.executable || "",
      dependencies: manifest.dependencies || [],
      ...manifest
    };
  } catch {
    return null;
  }
}

const packages = {};

for (const item of fs.readdirSync(binaryDir)) {
  const full = path.join(binaryDir, item);

  if (fs.statSync(full).isDirectory()) {
    const manifestPath = path.join(full, "pac-manifest.json");
    const manifest = fs.existsSync(manifestPath)
      ? JSON.parse(fs.readFileSync(manifestPath, "utf8"))
      : {};

    packages[item] = {
      type: "directory",
      name: manifest.name || item,
      version: manifest.version || "latest",
      os: manifest.os || "linux",
      architecture: manifest.architecture || "amd64",
      executable: manifest.executable || "",
      dependencies: manifest.dependencies || [],
      files: collectFiles(full, full)
    };
  }

  else if (item.endsWith(".tgz")) {
    const name = item.replace(/\.tgz$/, "");
    const archiveMeta = parsePackageManifest(full, name) || {};

    packages[name] = {
      type: "archive",
      name: archiveMeta.name || name,
      version: archiveMeta.version || "latest",
      os: archiveMeta.os || "linux",
      architecture: archiveMeta.architecture || "amd64",
      executable: archiveMeta.executable || "",
      dependencies: archiveMeta.dependencies || [],
      file: item,
      size: fs.statSync(full).size,
      sha256: hash(full)
    };
  }
}

fs.writeFileSync(
  registryPath,
  JSON.stringify(
    {
      name: "Summit PAC Registry",
      version: "1.0.0",
      packages
    },
    null,
    2
  )
);

console.log("PAC registry generated");
