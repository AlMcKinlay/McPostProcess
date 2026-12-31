const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { once } = require("node:events");
const { startServer } = require("./server");
const state = require("../episode-state");
const { releaseTime, outstanding } = require("../episode-archive");

test("archive uses local release time and recognises scheduled clips", () => {
  assert.equal(releaseTime("2026-07-01", { timezone: "Europe/London", releaseTimeLocal: "19:00:00" }),
    Date.parse("2026-07-01T18:00:00Z"));
  assert.deepEqual(outstanding({
    mp3Upload: { acl: "public-read" }, youtubeUpload: { videoId: "video" },
    jobs: { socialPosts: { status: "completed" }, clipGeneration: { outputs: [{ outputPath: "/clips/a.mp4" }] } },
    clipSchedule: [{ fileName: "a.mp4", status: "completed", dueAt: "2099-01-01" }],
  }), []);
});

test("archive previews, checks again, moves once and detects manual restoration", async t => {
  const repoRoot = fs.mkdtempSync(path.join(os.tmpdir(), "archive-"));
  const episodesRoot = path.join(repoRoot, "Episodes");
  const code = "12-25";
  const source = path.join(episodesRoot, code + " - Example");
  const season = path.join(repoRoot, "Archive", "12 - Winter 3");
  fs.mkdirSync(path.join(source, "Recordings"), { recursive: true });
  fs.writeFileSync(path.join(source, "Recordings", "sample"), "audio");
  const config = { episodesRoot, notion: { episodesDatabaseId: "db", apiKey: "fixture" } };
  fs.writeFileSync(path.join(repoRoot, "postprocess.config.json"), JSON.stringify(config));
  const item = { code, seasonNumber: 12, episodeNumber: 25, subject: "Example",
    status: "Planned", greenhouse: false, releaseDate: "2099-01-01" };
  const server = startServer({ repoRoot, port: 0, listNotionEpisodesImpl: async () => [item] });
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    fs.rmSync(repoRoot, { recursive: true, force: true });
  });
  await once(server, "listening");
  const url = "http://127.0.0.1:" + server.address().port + "/api/";
  const post = async plan => (await fetch(url + "archive-episode", {
    method: "POST", body: JSON.stringify({ code, confirm: !!plan, plan }),
  })).json();
  const list = async () => (await (await fetch(url + "episode-list")).json()).episodes;
  assert.equal((await post()).success, false);
  item.releaseDate = "2020-01-01";
  const { plan } = await post();
  assert.equal(plan.destination, path.join(season, path.basename(source)));
  assert.equal(plan.steps.length, 4);
  assert.equal(fs.existsSync(season), false);
  assert.equal((await post({ ...plan, destination: repoRoot })).success, false);
  const dir = path.join(repoRoot, "content/episode/year3/winter/12-25-example");
  await state.startJob(dir, "mp4Render");
  assert.match((await post(plan)).error, /jobs/);
  await state.finishJob(dir, "mp4Render", { status: "completed" });
  assert.equal((await post(plan)).success, true);
  assert.equal(fs.readFileSync(path.join(plan.destination, "Recordings/sample"), "utf8"), "audio");
  item.releaseDate = "2099-01-01";
  assert.deepEqual(await list(), []);
  fs.renameSync(plan.destination, source);
  assert.equal((await list())[0].code, code);
  item.releaseDate = "2020-01-01";
  fs.mkdirSync(path.join(season, "12-25 - Other title"));
  assert.match((await post(plan)).error, /already contains/);
  assert.ok(fs.existsSync(source));
});
