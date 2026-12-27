const assert = require("node:assert/strict");
const test = require("node:test");

const { createJobTracker } = require("./public/job-tracker");

function scriptedTracker(reads, delays = []) {
  const fetchState = async () => {
    const next = reads.shift();
    if (next instanceof Error) throw next;
    return next;
  };
  return createJobTracker({
    fetchState,
    sleep: async (milliseconds) => delays.push(milliseconds),
  });
}

const state = (jobName, job) => ({ exists: true, jobs: { [jobName]: job } });

test("missing requires three successful reads; network errors do not count", async () => {
  const delays = [];
  const reads = [new Error("offline"), { exists: false }, {}, {}, {}];
  const tracker = scriptedTracker(reads, delays);
  const events = [];

  const outcome = await tracker.track({
    episodeDir: "/episode/a",
    jobName: "mp4Render",
    intervalMs: 5000,
    onEvent: (event) => events.push(event.type),
  });

  assert.equal(outcome.status, "missing");
  assert.equal(delays.length, 4);
  assert.deepEqual(events, ["missing"]);
  assert.equal(tracker.isTracking("mp4Render"), false);
});

test("degraded connection backs off from 2x and successful read restores cadence", async () => {
  const delays = [];
  const reads = [
    new Error("offline"), new Error("offline"), new Error("offline"),
    state("aiAnalysis", { status: "running" }),
    new Error("offline"), new Error("offline"), new Error("offline"),
    new Error("offline"), new Error("offline"), new Error("offline"),
    state("aiAnalysis", { status: "completed" }),
  ];
  const tracker = scriptedTracker(reads, delays);
  const events = [];

  const outcome = await tracker.track({
    episodeDir: "/episode/a",
    jobName: "aiAnalysis",
    intervalMs: 5000,
    onEvent: (event) => events.push(`${event.type}:${event.status || ""}`),
  });

  assert.equal(outcome.status, "completed");
  assert.deepEqual(delays, [5000, 5000, 5000, 10000, 5000, 5000, 5000, 10000, 20000, 30000, 30000]);
  assert.deepEqual(events, [
    "connection:degraded", "connection:restored", "state:",
    "connection:degraded", "connection:restored", "terminal:completed",
  ]);
});

test("deduplicates an episode and job while allowing other jobs and episodes", async () => {
  const releases = [];
  let reads = 0;
  const tracker = createJobTracker({
    fetchState: async (episodeDir) => {
      reads += 1;
      return {
        exists: true,
        jobs: {
          mp4Render: { status: "completed", episodeDir },
          clipGeneration: { status: "completed", episodeDir },
        },
      };
    },
    sleep: () => new Promise((resolve) => { releases.push(resolve); }),
  });
  const first = tracker.track({ episodeDir: "/episode/a", jobName: "mp4Render", intervalMs: 5000 });
  const duplicate = tracker.track({ episodeDir: "/episode/a", jobName: "mp4Render", intervalMs: 5000 });
  const otherEpisode = tracker.track({ episodeDir: "/episode/b", jobName: "mp4Render", intervalMs: 5000 });
  const otherJob = tracker.track({ episodeDir: "/episode/a", jobName: "clipGeneration", intervalMs: 2000 });

  assert.equal(first, duplicate);
  assert.equal(tracker.trackedEpisodeDirs("mp4Render").length, 2);
  assert.equal(tracker.isTracking("clipGeneration", "/episode/a"), true);
  await new Promise((resolve) => setImmediate(resolve));
  for (const release of releases) release();
  await Promise.all([first, otherEpisode, otherJob]);
  assert.equal(reads, 3);
  assert.equal(tracker.trackedEpisodeDirs("mp4Render").length, 0);
});

test("preserves terminal status values", async () => {
  for (const status of ["completed", "failed", "interrupted", "cancelled"]) {
    const tracker = scriptedTracker([state("clipGeneration", { status })]);
    const outcome = await tracker.track({
      episodeDir: `/episode/${status}`,
      jobName: "clipGeneration",
      intervalMs: 2000,
    });
    assert.equal(outcome.status, status);
  }
});
