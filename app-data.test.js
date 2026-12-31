const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { migrateAppData } = require("./app-data");

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "postprocess-app-data-"));
const repoRoot = path.join(tempRoot, "podcast");
const appDataRoot = path.join(tempRoot, "support", "podcasts", "ths");
const oldManualDir = path.join(repoRoot, ".cache", "postprocess", "manual-images");
fs.mkdirSync(path.join(repoRoot, "data"), { recursive: true });
fs.mkdirSync(oldManualDir, { recursive: true });
fs.writeFileSync(path.join(repoRoot, "data", "youtube-oauth.json"), '{"refreshToken":"test"}\n');
fs.writeFileSync(path.join(repoRoot, "data", "todoist-projects.json"), '{"version":1,"episodes":{}}\n');
fs.writeFileSync(path.join(oldManualDir, "cover.jpg"), "image bytes");
fs.writeFileSync(
  path.join(repoRoot, "data", "chapter-image-overrides.json"),
  JSON.stringify({ intro: ".cache/postprocess/manual-images/cover.jpg" }),
);

const migrated = migrateAppData(repoRoot, appDataRoot);
assert.deepEqual(migrated.migrated.sort(), [
  "chapter-image-overrides.json",
  "manual-images/cover.jpg",
  "todoist-projects.json",
  "youtube-oauth.json",
]);
assert.deepEqual(migrated.conflicts, []);
assert.equal(fs.readFileSync(path.join(appDataRoot, "manual-images", "cover.jpg"), "utf8"), "image bytes");
assert.equal(
  JSON.parse(fs.readFileSync(path.join(appDataRoot, "chapter-image-overrides.json"), "utf8")).intro,
  path.join(appDataRoot, "manual-images", "cover.jpg"),
);
assert.equal(fs.existsSync(path.join(repoRoot, "data", "youtube-oauth.json")), true);
assert.equal(fs.statSync(path.join(appDataRoot, "youtube-oauth.json")).mode & 0o077, 0);
assert.deepEqual(migrateAppData(repoRoot, appDataRoot), { migrated: [], conflicts: [] }, "second migration is a no-op");

// After a clean migration, editing the legacy copy or profile copy does not
// re-trigger conflicts on subsequent launches.
fs.writeFileSync(path.join(repoRoot, "data", "todoist-projects.json"), '{"version":1,"episodes":{"new":true}}');
assert.deepEqual(migrateAppData(repoRoot, appDataRoot), { migrated: [], conflicts: [] });

// On a fresh profile with no completion marker, differing legacy and profile
// copies still report a conflict and leave the marker unwritten.
const conflictRoot = path.join(tempRoot, "conflict-support");
fs.mkdirSync(conflictRoot, { recursive: true });
fs.writeFileSync(
  path.join(conflictRoot, "todoist-projects.json"),
  '{"version":1,"episodes":{"profile":true}}',
);
const conflict = migrateAppData(repoRoot, conflictRoot);
assert.equal(conflict.conflicts.some((item) => item.name === "todoist-projects.json"), true);
assert.equal(fs.existsSync(path.join(conflictRoot, ".migration-complete.json")), false);

// Compare JSON values independently of formatting and insertion order.
const reordered = path.join(tempRoot, "reordered");
fs.mkdirSync(reordered);
for (const name of ["chapter-image-overrides.json", "todoist-projects.json", "youtube-oauth.json"]) {
  fs.writeFileSync(path.join(repoRoot, "data", name), '{"a":1,"b":2}');
  fs.writeFileSync(path.join(reordered, name), '{ "b": 2, "a": 1 }');
}
assert.deepEqual(migrateAppData(repoRoot, reordered).conflicts, []);

fs.rmSync(tempRoot, { recursive: true, force: true });
console.log("app data migration tests passed");
