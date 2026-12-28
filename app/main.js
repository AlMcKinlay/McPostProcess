const fs = require("node:fs");
const path = require("node:path");
const util = require("node:util");
const { app, BrowserWindow, dialog, nativeImage, shell } = require("electron");

if (process.env.THSPP_USER_DATA_DIR) {
  app.setPath("userData", path.resolve(process.env.THSPP_USER_DATA_DIR));
}

const PORT = Number(process.env.THS_APP_PORT) || 4173;

// Dock-launched apps have no terminal: stdout vanishes and an uncaught exception kills
// the process with zero trace. Everything console-printed is teed into a log file
// (~/Library/Logs/THS Post-Process/main.log), and process-level failures are recorded
// before the app dies, so "the server just closed" is never a mystery again.
const logDir = app.getPath("logs");
fs.mkdirSync(logDir, { recursive: true });
const logPath = path.join(logDir, "main.log");

function logLine(level, parts) {
  const text = util.format(...parts);
  try {
    fs.appendFileSync(
      logPath,
      `${new Date().toISOString()} [${level}] ${text}\n`,
    );
  } catch {
    // Logging must never take the app down.
  }
}

for (const level of ["log", "warn", "error"]) {
  const original = console[level].bind(console);
  console[level] = (...parts) => {
    logLine(level, parts);
    original(...parts);
  };
}

process.on("uncaughtException", (error) => {
  logLine("fatal", [`uncaughtException: ${error?.stack || error}`]);
  process.exit(1);
});
process.on("unhandledRejection", (reason) => {
  logLine("fatal", [`unhandledRejection: ${reason?.stack || reason}`]);
});

logLine("log", [`app starting (pid ${process.pid}, port ${PORT})`]);
app.on("quit", () => logLine("log", ["app quit"]));

function resolveRuntimeRoot() {
  const root = app.isPackaged
    ? path.join(process.resourcesPath, "runtime")
    : path.resolve(__dirname, "..");
  if (!fs.existsSync(path.join(root, "cli.js"))) {
    throw new Error(`The app runtime is missing from ${root}`);
  }
  for (const required of ["embed_chapter_images.py", "todoist-template.json"]) {
    if (!fs.existsSync(path.join(root, required))) {
      throw new Error(`The app runtime is missing required file ${required}`);
    }
  }
  return root;
}

function profilePaths() {
  const support = path.join(app.getPath("userData"), "profiles");
  return {
    profilesFile: path.join(app.getPath("userData"), "profiles.json"),
    profilesDir: support,
  };
}

async function selectOrLoadProfile(
  runtimeRoot,
  getActiveProfile,
  savePodcastProfile,
  brand,
) {
  const { profilesFile, profilesDir } = profilePaths();
  let profile;
  try {
    profile = getActiveProfile(profilesFile);
  } catch (error) {
    const choice = dialog.showMessageBoxSync({
      type: "warning",
      buttons: ["Choose Checkout", "Quit"],
      defaultId: 0,
      cancelId: 1,
      message: "The configured podcast checkout is unavailable.",
      detail: `${error.message}\n\nChoose the checkout again to repair this profile.`,
    });
    if (choice !== 0) return null;
  }
  if (!profile) {
    const selected = await dialog.showOpenDialog({
      title: "Choose the THS podcast repository",
      properties: ["openDirectory"],
      buttonLabel: "Use This Repository",
    });
    if (selected.canceled || selected.filePaths.length !== 1) return null;

    const profileId = brand.defaultProfileId;
    const configPath = path.join(profilesDir, `${profileId}.json`);
    const legacyConfig = path.join(selected.filePaths[0], "postprocess.config.json");
    const exampleConfig = path.join(runtimeRoot, "postprocess.config.example.json");
    const seedConfigPath = fs.existsSync(legacyConfig)
      ? legacyConfig
      : exampleConfig;
    const initialSettings = fs.existsSync(seedConfigPath)
      ? JSON.parse(fs.readFileSync(seedConfigPath, "utf8"))
      : {};
    fs.mkdirSync(profilesDir, { recursive: true });
    fs.writeFileSync(configPath, `${JSON.stringify(initialSettings, null, 2)}\n`, {
      mode: 0o600,
    });
    const savedProfile = savePodcastProfile(profilesFile, {
      id: profileId,
      name: brand.defaultProfileName,
      repoPath: selected.filePaths[0],
      settings: { configPath },
    });
    const previousProfile = JSON.parse(fs.readFileSync(profilesFile, "utf8"))
      .profiles.find((entry) => entry.id === profileId);
    profile = { ...savedProfile, settings: previousProfile.settings };
    const legacySecretsPath = path.join(savedProfile.repoRoot, "postprocess.config.local.json");
    const profileSecretsPath = path.join(profilesDir, `${profileId}.local.json`);
    if (fs.existsSync(legacySecretsPath) && !fs.existsSync(profileSecretsPath)) {
      fs.copyFileSync(legacySecretsPath, profileSecretsPath, fs.constants.COPYFILE_EXCL);
      fs.chmodSync(profileSecretsPath, 0o600);
    }
  }
  const configPath = profile.settings?.configPath;
  if (!configPath || !fs.existsSync(configPath)) {
    throw new Error(`Profile configuration is missing for ${profile.name}.`);
  }
  return {
    ...profile,
    configPath,
    appDataRoot: path.join(app.getPath("userData"), "podcasts", profile.id),
  };
}

// Dock-launched apps get the minimal system PATH, which is missing homebrew - where
// ffmpeg/ffprobe (and possibly python3) live. The pipeline resolves tools from PATH.
process.env.PATH = [
  "/opt/homebrew/bin",
  "/usr/local/bin",
  process.env.PATH || "",
].join(":");

function createWindow(url, server) {
  const window = new BrowserWindow({
    width: 1280,
    height: 960,
    title: "THS Post-Process",
  });
  window.loadURL(url);

  // window.open from the UI (the social compose pages) goes to the system browser,
  // where the user is actually logged in - an in-app window would have a blank
  // session.
  window.webContents.setWindowOpenHandler(({ url: openUrl }) => {
    if (/^https?:/i.test(openUrl)) {
      shell.openExternal(openUrl);
    }
    return { action: "deny" };
  });

  // Closing the window kills the in-process server - and any render with it - so an
  // active job earns a confirmation instead of dying silently.
  window.on("close", (event) => {
    if (!server?.hasActiveJobs?.()) {
      return;
    }
    const choice = dialog.showMessageBoxSync(window, {
      type: "warning",
      buttons: ["Keep Running", "Quit Anyway"],
      defaultId: 0,
      cancelId: 0,
      message: "A render or clip generation is still in progress.",
      detail: "Quitting now will kill it partway through.",
    });
    if (choice === 0) {
      event.preventDefault();
    }
  });

  if (process.env.THS_APP_SMOKE) {
    window.webContents.once("did-finish-load", () => {
      console.log(`SMOKE_OK ${url}`);
      app.quit();
    });
  }
}

app.whenReady().then(async () => {
  let runtimeRoot;
  let repoRoot;
  let profile;
  let launch;
  let buildUiLaunchUrl;
  let startServer;
  try {
    runtimeRoot = resolveRuntimeRoot();
    const { getActiveProfile, savePodcastProfile } = require(
      path.join(runtimeRoot, "profiles.js"),
    );
    const brand = JSON.parse(
      fs.readFileSync(path.join(runtimeRoot, "app", "brand.json"), "utf8"),
    );
    profile = await selectOrLoadProfile(
      runtimeRoot,
      getActiveProfile,
      savePodcastProfile,
      brand,
    );
    if (!profile) {
      app.quit();
      return;
    }
    repoRoot = profile.repoRoot;
    process.env.POSTPROCESS_CONFIG_PATH = profile.configPath;
    const cli = require(path.join(runtimeRoot, "cli.js"));
    buildUiLaunchUrl = cli.buildUiLaunchUrl;
    startServer = require(path.join(runtimeRoot, "web", "server.js")).startServer;
    launch = cli.prepareLaunch({ repoRoot });
  } catch (error) {
    dialog.showErrorBox(
      "THS Post-Process",
      `Could not prepare the next episode:\n\n${error.message}`,
    );
    app.quit();
    return;
  }

  if (process.platform === "darwin") {
    const iconPath = path.join(__dirname, "build", "icon.png");
    if (fs.existsSync(iconPath)) {
      app.dock.setIcon(nativeImage.createFromPath(iconPath));
    }
  }

  const server = startServer({
    port: PORT,
    repoRoot,
    appDataRoot: path.join(app.getPath("userData"), "podcasts", profile.id),
    onPortConflict: () => {
      dialog.showErrorBox(
        "THS Post-Process",
        `Port ${PORT} is already in use - is the terminal version ` +
          "(npm run postprocess) already running?",
      );
      app.quit();
    },
  });

  server.once("listening", () => {
    createWindow(buildUiLaunchUrl(PORT, launch.defaults), server);
  });
});

// This is a weekly appliance: closing the window means "done", so the server dies with
// it rather than lingering as a dockless background process.
app.on("window-all-closed", () => {
  app.quit();
});
