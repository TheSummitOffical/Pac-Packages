import express from "express";
import multer from "multer";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { exec } from "child_process";

const app = express();

const PUBLISH_PASSWORD = "PacBinPacBinPacBinPacBin";

const upload = multer({
  dest: "./packages/binaries"
});


const PORT = process.env.PORT || 3000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const registryPath = path.join(
  __dirname,
  "registry.json"
);

const binariesPath = path.join(
  __dirname,
  "packages",
  "binaries"
);

app.get("/", (req, res) => {
  res.send("Summit PAC Registry Online");
});

app.get("/registry", (req, res) => {
  if (!fs.existsSync(registryPath)) {
    return res.status(500).json({
      error: "Registry unavailable"
    });
  }

  const registry = fs.readFileSync(
    registryPath,
    "utf8"
  );

  res.json(JSON.parse(registry));
});

app.get("/package/:name", (req, res) => {
  const registry = JSON.parse(
    fs.readFileSync(registryPath, "utf8")
  );

  const pkg = registry.packages[req.params.name];

  if (!pkg) {
    return res.status(404).json({
      error: "Package not found"
    });
  }

  res.json(pkg);
});

app.get("/packages/:file", (req, res) => {
  const filePath = path.join(
    binariesPath,
    req.params.file
  );

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({
      error: "Binary not found"
    });
  }

  res.download(filePath);
});


function updateRegistry() {
  exec("node generate-registry.js", (error) => {
    if (error) {
      console.error("Registry update failed:", error);
      return;
    }

    console.log("Registry updated");
  });
}

fs.watch(
  binariesPath,
  { recursive: true },
  (event, filename) => {
    console.log("Package change detected:", filename);
    updateRegistry();
  }
);



app.get("/packages/:pkg", (req, res) => {
  const pkg = req.params.pkg;

  const packagePath = path.join(
    __dirname,
    "packages",
    "binaries",
    pkg
  );

  if (!fs.existsSync(packagePath)) {
    return res.status(404).json({
      error: "Package not found"
    });
  }

  res.json({
    package: pkg,
    message: "Package exists"
  });
});




app.get("/packages/:pkg/:file", (req, res) => {
  const pkg = req.params.pkg;
  const file = req.params.file;

  const packagePath = path.join(
    __dirname,
    "packages",
    "binaries",
    pkg,
    file
  );

  const archivePath = path.join(
    __dirname,
    "packages",
    "binaries",
    file
  );

  const resolvedPath = fs.existsSync(packagePath)
    ? packagePath
    : archivePath;

  if (!fs.existsSync(resolvedPath)) {
    return res.status(404).json({
      error: "Package archive not found"
    });
  }

  res.download(
    resolvedPath,
    file
  );
});










app.post("/admin/import/:pkg", (req, res) => {
  const pkg = req.params.pkg;

  const source = path.join(
    __dirname,
    "incoming",
    pkg
  );

  const destination = path.join(
    __dirname,
    "packages",
    "binaries",
    pkg
  );

  if (!fs.existsSync(source)) {
    return res.status(404).json({
      error: "Incoming package not found"
    });
  }

  fs.mkdirSync(destination, {
    recursive: true
  });

  exec(
    `cp -r ${source}/* ${destination}/ && node generate-registry.js`,
    (error) => {
      if (error) {
        return res.status(500).json({
          error: "Import failed"
        });
      }

      res.json({
        status: "imported",
        package: pkg
      });
    }
  );
});



app.post("/publish/:pkg", upload.single("package"), (req, res) => {
  const password = req.headers["x-pac-password"];

  if (password !== PUBLISH_PASSWORD) {
    return res.status(401).json({
      error: "Invalid publish password"
    });
  }

  const pkg = req.params.pkg;

  if (!req.file) {
    return res.status(400).json({
      error: "No package uploaded"
    });
  }

  const destination = path.join(
    __dirname,
    "packages",
    "binaries",
    pkg
  );

  fs.mkdirSync(destination, {
    recursive: true
  });

  exec(
    `tar -xzf ${req.file.path} -C ${destination}`,
    (error) => {
      if (error) {
        return res.status(500).json({
          error: "Extraction failed"
        });
      }

      exec("node generate-registry.js", () => {
        res.json({
          status: "published",
          package: pkg
        });
      });
    }
  );
});


app.listen(PORT, () => {
  console.log(
    `Summit PAC Registry running on port ${PORT}`
  );
});
