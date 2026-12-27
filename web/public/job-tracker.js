(function exposeJobTracker(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) {
    module.exports = api;
  }
  root.PostprocessJobTracker = api;
})(typeof globalThis === "object" ? globalThis : window, function createApi() {
  const TERMINAL_STATUSES = new Set([
    "completed",
    "failed",
    "cancelled",
    "interrupted",
  ]);
  const MISSING_READ_LIMIT = 3;
  const NETWORK_ERROR_LIMIT = 3;
  const MAX_RETRY_DELAY_MS = 30_000;

  function createJobTracker({
    fetchState,
    sleep = (milliseconds) =>
      new Promise((resolve) => setTimeout(resolve, milliseconds)),
  }) {
    if (typeof fetchState !== "function") {
      throw new TypeError("createJobTracker needs a fetchState function");
    }

    const tracked = new Map();
    const keyFor = (episodeDir, jobName) => `${episodeDir}\n${jobName}`;

    async function poll({ episodeDir, jobName, intervalMs, onEvent }) {
      let missingReads = 0;
      let networkErrors = 0;
      let degraded = false;
      let nextDelay = intervalMs;

      for (;;) {
        await sleep(nextDelay);

        let data;
        try {
          data = await fetchState(episodeDir);
        } catch (error) {
          networkErrors += 1;
          if (networkErrors >= NETWORK_ERROR_LIMIT && !degraded) {
            degraded = true;
            onEvent({
              type: "connection",
              status: "degraded",
              error,
              consecutiveErrors: networkErrors,
            });
          }
          nextDelay = degraded
            ? Math.min(
                intervalMs * 2 ** Math.max(1, networkErrors - NETWORK_ERROR_LIMIT + 1),
                MAX_RETRY_DELAY_MS,
              )
            : intervalMs;
          continue;
        }

        if (degraded) {
          onEvent({ type: "connection", status: "restored" });
        }
        degraded = false;
        networkErrors = 0;
        nextDelay = intervalMs;

        const job = data?.exists ? data.jobs?.[jobName] : null;
        if (!job || !job.status) {
          missingReads += 1;
          if (missingReads >= MISSING_READ_LIMIT) {
            const outcome = { status: "missing", episodeDir, jobName };
            onEvent({ type: "missing", ...outcome });
            return outcome;
          }
          continue;
        }

        missingReads = 0;
        if (TERMINAL_STATUSES.has(job.status)) {
          const outcome = { status: job.status, episodeDir, jobName, job, data };
          onEvent({ type: "terminal", ...outcome });
          return outcome;
        }
        onEvent({ type: "state", episodeDir, jobName, job, data });
      }
    }

    function track({ episodeDir, jobName, intervalMs, onEvent = () => {} }) {
      const normalizedEpisodeDir = String(episodeDir || "").trim();
      const normalizedJobName = String(jobName || "").trim();
      const normalizedInterval = Number(intervalMs);
      if (!normalizedEpisodeDir || !normalizedJobName) {
        return Promise.reject(new Error("episodeDir and jobName are required"));
      }
      if (!Number.isFinite(normalizedInterval) || normalizedInterval <= 0) {
        return Promise.reject(new Error("intervalMs must be positive"));
      }

      const key = keyFor(normalizedEpisodeDir, normalizedJobName);
      const existing = tracked.get(key);
      if (existing) {
        return existing.promise;
      }

      const entry = { episodeDir: normalizedEpisodeDir, jobName: normalizedJobName };
      const promise = poll({
        episodeDir: normalizedEpisodeDir,
        jobName: normalizedJobName,
        intervalMs: normalizedInterval,
        onEvent,
      }).finally(() => {
        if (tracked.get(key) === entry) {
          tracked.delete(key);
        }
      });
      entry.promise = promise;
      tracked.set(key, entry);
      return promise;
    }

    return {
      track,
      isTracking(jobName, episodeDir = null) {
        if (episodeDir !== null) {
          return tracked.has(keyFor(String(episodeDir), String(jobName)));
        }
        return [...tracked.values()].some((entry) => entry.jobName === jobName);
      },
      trackedEpisodeDirs(jobName) {
        return [...tracked.values()]
          .filter((entry) => entry.jobName === jobName)
          .map((entry) => entry.episodeDir);
      },
    };
  }

  return { createJobTracker };
});
