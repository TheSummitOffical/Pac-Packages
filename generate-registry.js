import fs from "fs";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from "url";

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

const packages = {};

for (const item of fs.readdirSync(binaryDir)) {
  const full = path.join(binaryDir, item);

  if (fs.statSync(full).isDirectory()) {
    packages[item] = {
      type: "directory",
      files: collectFiles(full, full)
    };
  }

  else if (item.endsWith(".tgz")) {
    const name = item.replace(/\.tgz$/, "");

    packages[name] = {
      type: "archive",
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
