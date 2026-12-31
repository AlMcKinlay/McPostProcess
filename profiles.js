const fs = require("node:fs");
const path = require("node:path");
const { runCommand } = require("./utils");

const PROFILE_SCHEMA_VERSION = 1;

function repositoryIdentity(origin) {
  const match = /^(?:git@github\.com:|ssh:\/\/git@github\.com(?::22)?\/|https:\/\/github\.com(?::443)?\/)([\w.-]+\/[\w.-]+?)(?:\.git)?\/?$/i.exec(origin);
  return match ? match[1].toLowerCase() : null;
}

function canonicalRepoRoot(repoPath, githubRepository) {
  const resolved = fs.realpathSync(path.resolve(String(repoPath || "")));
  const result = runCommand("git", ["rev-parse", "--show-toplevel"], {
    cwd: resolved,
  });
  if (result.status !== 0) {
    throw new Error(`Selected podcast folder is not a Git repository: ${resolved}`);
  }
  const root = fs.realpathSync(result.stdout.trim());
  if (root !== resolved) {
    throw new Error(`Select the repository root, not a subfolder: ${root}`);
  }
  const remote = runCommand("git", ["remote", "get-url", "origin"], {
    cwd: root,
  });
  if (remote.status !== 0 || !remote.stdout.trim()) {
    throw new Error("Selected podcast repository needs an origin remote.");
  }
  const origin = remote.stdout.trim();
  if (githubRepository && repositoryIdentity(origin) !== githubRepository.toLowerCase()) {
    throw new Error(`Choose a checkout of github.com/${githubRepository}. The selected repository has a different origin.`);
  }
  return { repoRoot: root, origin };
}

function readProfiles(filePath) {
  if (!fs.existsSync(filePath)) {
    return { schemaVersion: PROFILE_SCHEMA_VERSION, activeProfileId: null, profiles: [] };
  }
  const config = JSON.parse(fs.readFileSync(filePath, "utf8"));
  if (config.schemaVersion !== PROFILE_SCHEMA_VERSION || !Array.isArray(config.profiles)) {
    throw new Error(`Unsupported podcast profiles file: ${filePath}`);
  }
  return config;
}

function writeProfiles(filePath, config) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const temporaryPath = `${filePath}.${process.pid}.tmp`;
  fs.writeFileSync(temporaryPath, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 });
  fs.renameSync(temporaryPath, filePath);
}

function savePodcastProfile(filePath, { id, name, repoPath, githubRepository, settings = {} }) {
  if (!/^[a-z0-9][a-z0-9-]*$/.test(String(id || ""))) {
    throw new Error("Profile id must use lowercase letters, numbers, and hyphens.");
  }
  if (!String(name || "").trim()) throw new Error("Profile name is required.");
  const workspace = canonicalRepoRoot(repoPath, githubRepository);
  const config = readProfiles(filePath);
  const profile = { id, name: String(name).trim(), ...workspace, settings };
  const existingIndex = config.profiles.findIndex((entry) => entry.id === id);
  if (existingIndex === -1) config.profiles.push(profile);
  else config.profiles[existingIndex] = profile;
  config.activeProfileId = id;
  writeProfiles(filePath, config);
  return profile;
}

function getActiveProfile(filePath, githubRepository) {
  const config = readProfiles(filePath);
  const profile = config.profiles.find((entry) => entry.id === config.activeProfileId);
  if (!profile) return null;
  const workspace = canonicalRepoRoot(profile.repoRoot, githubRepository);
  if (workspace.origin !== profile.origin &&
      (!githubRepository || repositoryIdentity(profile.origin) !== githubRepository.toLowerCase())) {
    throw new Error(`Podcast repository remote changed for profile "${profile.name}". Re-select its checkout.`);
  }
  return { ...profile, repoRoot: workspace.repoRoot };
}

module.exports = {
  PROFILE_SCHEMA_VERSION,
  canonicalRepoRoot,
  getActiveProfile,
  readProfiles,
  savePodcastProfile,
  writeProfiles,
};
