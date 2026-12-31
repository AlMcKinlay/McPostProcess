const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { execFileSync } = require("node:child_process");
const { getActiveProfile, readProfiles, savePodcastProfile } = require("./profiles");

const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), "postprocess-profile-"));
const repoRoot = path.join(tempRoot, "podcast");
const profilesPath = path.join(tempRoot, "support", "profiles.json");
fs.mkdirSync(repoRoot, { recursive: true });
execFileSync("git", ["init", "-q"], { cwd: repoRoot });
execFileSync("git", ["config", "user.email", "test@example.invalid"], { cwd: repoRoot });
execFileSync("git", ["config", "user.name", "Test"], { cwd: repoRoot });
fs.writeFileSync(path.join(repoRoot, "README.md"), "fixture\n");
execFileSync("git", ["add", "README.md"], { cwd: repoRoot });
execFileSync("git", ["commit", "-qm", "fixture"], { cwd: repoRoot });
execFileSync("git", ["remote", "add", "origin", "https://example.invalid/test/podcast.git"], { cwd: repoRoot });

assert.deepEqual(readProfiles(profilesPath).profiles, []);
const profile = savePodcastProfile(profilesPath, {
  id: "ths",
  name: "THS",
  repoPath: repoRoot,
  settings: { timezone: "Europe/London" },
});
assert.equal(profile.repoRoot, fs.realpathSync(repoRoot));
assert.equal(getActiveProfile(profilesPath).name, "THS");
assert.equal(fs.statSync(profilesPath).mode & 0o077, 0, "profile file must be user-only");

const elsewhere = path.join(tempRoot, "elsewhere");
fs.mkdirSync(elsewhere);
assert.throws(() => savePodcastProfile(profilesPath, {
  id: "other",
  name: "Other",
  repoPath: elsewhere,
}), /not a Git repository/);

const { githubRepository } = require("./app/brand.json");
const setOrigin = (url) => execFileSync("git", ["remote", "set-url", "origin", url], { cwd: repoRoot });
const load = () => getActiveProfile(profilesPath, githubRepository);
const save = () => savePodcastProfile(profilesPath, {
  id: "ths", name: "THS", repoPath: repoRoot, githubRepository,
});
assert.throws(load, /different origin/);
setOrigin("git@github.com:YaManicKill/ths.git");
save();
for (const url of ["https://github.com/yamanickill/ths", "ssh://git@github.com/YaManicKill/ths.git"]) {
  setOrigin(url);
  assert.equal(load().id, "ths");
}
const before = fs.readFileSync(profilesPath);
for (const url of ["https://github.com/other/ths", "git@github.com:YaManicKill/other.git",
  "https://github.com.example.invalid/YaManicKill/ths.git"]) {
  setOrigin(url);
  assert.throws(load, /different origin/);
  assert.throws(save, /different origin/);
  assert.deepEqual(fs.readFileSync(profilesPath), before);
}
fs.rmSync(tempRoot, { recursive: true, force: true });
console.log("profile tests passed");
