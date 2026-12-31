const { isDeepStrictEqual } = require("node:util");
const fs = require("node:fs");
const path = require("node:path");
const { chapterImageOverridesPath, readJson, writeJson } = require("./utils");

const MIGRATION_MARKER_FILE = ".migration-complete.json";

function migrateAppData(repoRoot, appDataRoot) {
  const markerPath = path.join(appDataRoot, MIGRATION_MARKER_FILE);
  if (fs.existsSync(markerPath)) {
    return { migrated: [], conflicts: [] };
  }
  const legacyManualImageDir = path.join(repoRoot, ".cache", "postprocess", "manual-images");
  const manualImageDir = path.join(appDataRoot, "manual-images");
  const legacyOverridesPath = chapterImageOverridesPath(repoRoot);
  const overridesPath = path.join(appDataRoot, "chapter-image-overrides.json");
  const files = [
    [path.join(repoRoot, "data", "youtube-oauth.json"), path.join(appDataRoot, "youtube-oauth.json")],
    [legacyOverridesPath, overridesPath],
    [path.join(repoRoot, "data", "todoist-projects.json"), path.join(appDataRoot, "todoist-projects.json")],
  ];
  const migrated = [];
  const conflicts = [];
  fs.mkdirSync(appDataRoot, { recursive: true });
  for (const [source, destination] of files) {
    if (fs.existsSync(source)) {
      if (!fs.existsSync(destination)) {
        fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
        fs.chmodSync(destination, 0o600);
        migrated.push(path.basename(destination));
      } else if (path.basename(destination) === "chapter-image-overrides.json") {
        const oldPrefix = path.relative(repoRoot, legacyManualImageDir).split(path.sep).join("/");
        const sourceOverrides = readJson(source, false);
        const destinationOverrides = readJson(destination, false);
        for (const [key, value] of Object.entries(sourceOverrides)) {
          if (typeof value === "string" && value.startsWith(`${oldPrefix}/`)) {
            sourceOverrides[key] = path.join(manualImageDir, value.slice(oldPrefix.length + 1));
          }
        }
        if (!sourceOverrides || !isDeepStrictEqual(sourceOverrides, destinationOverrides)) {
          conflicts.push({ name: path.basename(destination), source, destination });
        }
      } else if (!isDeepStrictEqual(readJson(source, Symbol()), readJson(destination, Symbol()))) {
        conflicts.push({ name: path.basename(destination), source, destination });
      }
    }
  }

  if (fs.existsSync(legacyManualImageDir)) {
    fs.mkdirSync(manualImageDir, { recursive: true });
    for (const entry of fs.readdirSync(legacyManualImageDir, { withFileTypes: true })) {
      const source = path.join(legacyManualImageDir, entry.name);
      const destination = path.join(manualImageDir, entry.name);
      if (!fs.existsSync(destination)) {
        fs.cpSync(source, destination, { recursive: true, force: false });
        migrated.push(`manual-images/${entry.name}`);
      } else if (entry.isFile() && fs.statSync(destination).isFile() &&
          !fs.readFileSync(source).equals(fs.readFileSync(destination))) {
        conflicts.push({ name: `manual-images/${entry.name}`, source, destination });
      }
    }
  }

  if (fs.existsSync(overridesPath)) {
    const overrides = readJson(overridesPath, {});
    const oldPrefix = path.relative(repoRoot, legacyManualImageDir)
      .split(path.sep)
      .join("/");
    let changed = false;
    for (const [key, value] of Object.entries(overrides)) {
      if (typeof value === "string" && value.startsWith(`${oldPrefix}/`)) {
        overrides[key] = path.join(manualImageDir, value.slice(oldPrefix.length + 1));
        changed = true;
      }
    }
    if (changed) writeJson(overridesPath, overrides);
  }
  if (conflicts.length === 0) {
    writeJson(markerPath, {
      version: 1,
      completedAt: new Date().toISOString(),
    });
  }
  return { migrated, conflicts };
}

module.exports = { migrateAppData };
