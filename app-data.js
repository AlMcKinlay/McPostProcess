const fs = require("node:fs");
const path = require("node:path");
const { chapterImageOverridesPath, readJson, writeJson } = require("./utils");

function migrateAppData(repoRoot, appDataRoot) {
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
  fs.mkdirSync(appDataRoot, { recursive: true });
  for (const [source, destination] of files) {
    if (fs.existsSync(source) && !fs.existsSync(destination)) {
      fs.copyFileSync(source, destination, fs.constants.COPYFILE_EXCL);
      fs.chmodSync(destination, 0o600);
      migrated.push(path.basename(destination));
    }
  }

  if (fs.existsSync(legacyManualImageDir)) {
    const destinationExisted = fs.existsSync(manualImageDir);
    fs.cpSync(legacyManualImageDir, manualImageDir, {
      recursive: true,
      force: false,
      errorOnExist: false,
    });
    if (!destinationExisted) migrated.push("manual-images");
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
  return migrated;
}

module.exports = { migrateAppData };
