const fs = require("node:fs");
const path = require("node:path");
const { expandHome } = require("./episode-discovery");
const { formatZonedTimestamp } = require("./utils");
const { resolveSeasonInfo } = require("./pipeline");

function canonical(dir) {
  if (fs.lstatSync(dir, { throwIfNoEntry: false })) return fs.realpathSync(dir);
  return path.join(canonical(path.dirname(dir)), path.basename(dir));
}

function archiveRoot(config) {
  const episodes = path.resolve(expandHome(config.episodesRoot));
  const archive = path.resolve(episodes, expandHome(config.archiveRoot || "../Archive"));
  const relative = path.relative(canonical(episodes), canonical(archive));
  if (!relative || !relative.startsWith("../") || !path.relative(canonical(archive), canonical(episodes)).startsWith("../")) {
    throw new Error("Choose separate Episodes and Archive folders.");
  }
  return archive;
}

function entries(dir) {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false });
  if (!stat) return [];
  if (!stat.isDirectory()) throw new Error(`Expected a local directory at ${dir}`);
  return fs.readdirSync(dir, { withFileTypes: true });
}

function archivedCodes(config) {
  const root = archiveRoot(config);
  const codes = new Set();
  for (const season of entries(root)) {
    if (!/^\d+\s*[-–—]/.test(season.name)) continue;
    for (const item of entries(path.join(root, season.name))) {
      const match = /^(\d{1,2})-(\d{2})(?:\D|$)/.exec(item.name);
      if (match && item.isDirectory()) codes.add(match[1].padStart(2, "0") + "-" + match[2]);
    }
  }
  return codes;
}

function releaseTime(date, config) {
  if (!date) return null;
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    const [year, month, day] = date.split("-").map(Number);
    date = formatZonedTimestamp({ year, month, day, time: config.releaseTimeLocal, timezone: config.timezone });
  }
  return Date.parse(date) || null;
}

function outstanding(state) {
  const steps = [];
  if (state?.mp3Upload?.acl !== "public-read") steps.push("Make the MP3 public");
  const youtube = state?.youtubeUpload;
  if (!youtube?.videoId || Date.parse(youtube.publishAt) > Date.now()) steps.push("Publish on YouTube");
  if (state?.jobs?.socialPosts?.status !== "completed") steps.push("Create social posts");
  const outputs = state?.jobs?.clipGeneration?.outputs || [];
  const scheduled = new Set((state?.clipSchedule || [])
    .filter(entry => !entry.status || entry.status === "completed")
    .map(entry => entry.fileName));
  if (!outputs.length || outputs.some(o => !scheduled.has(path.basename(o.outputPath || "")))) {
    steps.push("Schedule clips");
  }
  return steps;
}

function planArchive(config, episode) {
  if (!episode?.folderPath || !episode.archiveAt || Date.now() < episode.archiveAt) {
    throw new Error("A local episode folder and a past release time are required.");
  }
  const source = path.resolve(episode.folderPath);
  const root = archiveRoot(config);
  const seasonCode = episode.code.slice(0, 2);
  const { seasonName, year } = resolveSeasonInfo({ seasonCode, seasonNumber: Number(seasonCode) });
  const season = path.join(root, `${seasonCode} - ${seasonName} ${year}`);
  const destination = path.join(season, path.basename(source));
  const stat = fs.lstatSync(source);
  const episodes = fs.realpathSync(expandHome(config.episodesRoot));
  if (!stat.isDirectory() || !fs.realpathSync(source).startsWith(episodes + path.sep)) {
    throw new Error("Invalid episode folder.");
  }
  if (archivedCodes(config).has(episode.code) || fs.lstatSync(destination, { throwIfNoEntry: false })) {
    throw new Error(`Archive already contains ${episode.code}. No files moved.`);
  }
  return { code: episode.code, source, destination, inode: String(stat.ino), steps: episode.archiveSteps };
}

function moveArchive(plan) {
  fs.mkdirSync(path.dirname(plan.destination), { recursive: true });
  fs.renameSync(plan.source, plan.destination);
}

module.exports = { archivedCodes, releaseTime, outstanding, planArchive, moveArchive };
