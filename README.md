# Episode Post-Processing

## Prerequisites

- Node 24+ (declared in `engines`, and enforced by `.npmrc`)
- `ffmpeg` and `ffprobe` on PATH, built with `libfreetype` and `libass`. Homebrew core
  ships without them; use `brew install homebrew-ffmpeg/ffmpeg/ffmpeg` instead.
- `python3` on PATH with `mutagen` installed (`python3 -m pip install --user mutagen`),
  used to embed per-chapter images into the MP3.

## Running It

```bash
npm start
```

The THS desktop app asks you to select the THS Git checkout on first launch. It stores a
named THS podcast profile in the app's per-user data directory, starts the bundled app
runtime, and opens the UI. Select an episode to check out its episode branch in the THS
checkout. Podcast settings live in the profile config; the app repository does not need
to be cloned into THS. Discovery does not write episode output until you press
**Approve**.

| Flag                           | Effect                                                                                                                                                        |
| ------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--new-season`                 | Force the next season, episode 01, instead of incrementing the episode number.                                                                                |
| `--episode-number <EE\|SS-EE>` | Target a specific episode and infer its publish date from that position in the sequence. `5` keeps the inferred season; `12-05` sets both season and episode. |

Pressing Approve creates the `ep-SS-EE` branch off master (approving from another
episode's branch can't sweep that episode's files into this one's PR; a branch
carrying tool changes master lacks is refused instead, since cutting from master
would revert the running tool's files). Approving with uncommitted changes while
on some other branch is blocked until they're committed. Approve then generates `index.md`, the transcripts
and a podcast-namespace `chapters.json` (advertised from the feed as
`<podcast:chapters>`), embeds chapter images into the MP3 (keeping a `.bak`, and
syncing its ID3 title to the chosen episode title), and renders the full-episode MP4.
The AI transcript check and clip selection continue as a background job alongside the
render; their results appear when ready. Re-approves are incremental: the MP3 embed
and the MP4 render are skipped when their inputs (title, chapters, images, audio)
haven't changed, so fixing a transcript never re-renders the video or invalidates a
staged upload. Clip videos are generated separately from the
suggestion cards; they use the show logo rather than chapter images, and carry the
episode title, burned-in subtitles and a progress bar.

## The UI

- **Episode picker**: Planned THS episodes from Notion are listed with local Drive
  and repository state. It shows the most recently released episode, today's and
  upcoming episodes, and undated records at the end; past episodes without a local
  Drive folder and older released episodes are omitted. Past episodes show Done
  (meaning fully released: MP3 public, YouTube live,
  Social Posts pressed, clips scheduled - a recent release missing a step shows
  "Live - missing: ..." instead). Generated and in-progress episodes show their
  progress. Notion episodes can be selected before recording to review their details
  in Prep; Generation, Clips, Social, and Publish remain disabled until the MP3 and
  both transcripts exist. A single status badge shows
  Not Prepped when the local folder or complete Todoist project is missing, Prepped
  when both exist but there are no recordings, or Recorded when recordings exist
  while one or more post-processing inputs are missing. Once all inputs exist, the
  previous generation/release status is shown. On an empty app startup, the earliest
  episode dated today or later is selected from the cached list immediately, then
  reconciled with live Notion results; an episode already loaded at startup is
  preserved. If Notion is not configured or
  temporarily unavailable, the picker visibly falls back to local Drive folders only;
  authentication and schema errors are shown rather than hidden. Loading a ready
  episode also checks out its branch when that is safe: the tree is clean and the
  branch carries unmerged work.
  Prep can create the episode folder and `Recordings/` inside the configured,
  locally synced Episodes root; it does not create or share a folder through Drive.
  Prep can also create a Todoist sub-project under the configured parent project
  from the editable `todoist-template.json`; a Notion Release Date is required,
  and a missing Record date is derived as four days before release. Reset Task
  Dates recalculates due dates without changing task completion, and Remove
  Todoist Project is confirmation-gated. Todoist project and task IDs are stored
  locally in the THS profile's per-user app data, not in Notion.
  The browser renders its cached Notion list immediately and refreshes it in the
  background; when there is no cache, the preselected current episode is shown while
  Notion loads. An episode's publish date is inferred from its slot in the weekly
  sequence, so a future episode gets its own Wednesday, not this week's.
- **Title Suggestions**: when the episode title is still a "THS XX-YY" placeholder,
  the AI mines the transcript for candidates in the show's style; clicking one sets
  the title.
- **AI transcript check** (needs an LLM key): flags likely mistranscriptions, including
  wrong spellings of the configured `hostNames`. High-confidence fixes are applied to
  the generated transcripts automatically — the source transcripts are never modified —
  and medium-confidence ones get checkboxes plus an **Apply Ticked Fixes** button.
  **Re-run Transcript Check** re-reviews the written transcripts after hand edits.
- **AI clip suggestions**: up to 10 moments picked from the whole transcript, each with
  a hook title, reason, and a paste-ready caption (the show hashtags are always
  included). Heuristic suggestions are the fallback without a key; **Suggest More
  Clips** adds new moments the existing picks don't cover, and **Find Moment** takes a
  description of a moment you remember ("the chickens escaping the barn") and adds up
  to three candidate clips for it, alternative cuts included, even where they overlap
  an existing clip. Rendering is incremental:
  clips whose content hasn't changed since their last render are reused, changed ones
  replace their old file, and `captions.txt` is merged to match.
- **Clip cards** have audio preview, approve/deny, a waveform trim for the clip's
  start/end, an AI **Expand** that re-bounds the clip to its whole conversation, and an
  inline transcript editor whose edits land in both episode transcripts (deciding a
  clip either way saves them and folds the panels). Generation queues behind an active
  MP4 render and can be cancelled.
- **Shownotes links**: editable, reorderable rows that become index.md's `## Links`
  section — seeded from the auto-resolved Steam links plus the chapter before Outro
  (the main topic; delete the row when it isn't a game). Pasting a URL fetches the
  page title as an editable default.
- **Audio QC**: warning-only loudness / true peak / long-silence check on the MP3
  during discovery, cached until the file changes.
- **Upload MP3** stages the finished MP3 (chapter images embedded) privately on
  DigitalOcean Spaces at the feed's enclosure path, with a checksum guard so an
  unchanged file is never re-uploaded; **Make MP3 Public** flips it live at release
  time, refusing if the local file changed since the upload. Needs the Spaces
  credentials in the local config.
- **Upload to YouTube** sends the chapter MP4 with a description generated from the
  episode's current index.md (chapters in YouTube's timestamp format, links included —
  so run it after any final shownotes edits), titled from `youtube.titleTemplate` and
  the editable **Main topic** field (which also drives the derived podcast
  description), and scheduled to go public at the episode's publish time. After the
  upload it adds the video to the season's podcast playlist on the channel (named
  "Year 3, Winter" style, from the episode's season); a repeat click on an
  already-uploaded episode re-checks the playlist, so older uploads can be repaired
  the same way. The playlist must already exist in Studio - the tool reports it
  rather than creating a plain (non-podcast) one, and on a season's first episode a
  **Create Season Playlist** button appears beside Upload, deep-linking to Studio's
  Podcasts page (via `youtube.channelId` in the main config). First use opens a
  one-time Google authorization; see YouTube Setup below.
- **Social Posts** drafts Bluesky and Tumblr announcements from the episode
  description and clip hooks, then opens both platforms' compose pages prefilled -
  posting stays a manual click there. The Bluesky text also lands on the clipboard.
  The **Social tab** shows the drafts for editing: changes save as you type onto the
  episode and become exactly what gets posted (hand edits win over the AI draft
  everywhere, and survive material changes that would regenerate it); **Reset to AI
  Draft** discards them.
- **Schedule Clips on Buffer** (needs `buffer.apiKey` in the local config) appears
  once clip videos are rendered: one row per clip with its caption (editable, with a
  Bluesky character count). Posting days are positional — drag rows to reorder; the
  top ticked clip posts the Thursday after the episode's Wednesday, then one per day
  through Tuesday. Scheduling uploads each MP4 to Spaces publicly (Buffer fetches
  the file when the post goes out) and creates the dated posts, at 7pm UK, on every
  ticked Buffer channel. Buffer owns the schedule from there — nothing needs to be
  running locally when the posts publish. What was scheduled (including each video's
  Spaces URL, for later cleanup) is recorded in the episode state, and booked clips
  start unticked so a revisit can't double-post. The Clips tab summarizes partial or
  complete scheduling; once every rendered clip is scheduled, both detail sections
  stay collapsed but can still be reopened.
- Suggestions, links, unapplied fixes and run/job status all live in the episode's
  `postprocess-state.json` and are restored after a refresh or restart — including
  review-phase edits (title, topic, description, links), which save as you type, so
  closing before Approve loses nothing. **Clear & Restart Process** wipes that state
  for a fresh start.
- LLM results are cached by content and all AI checks are warning-only — failures never
  block a run. A full episode costs ~4 requests; free-tier quotas are per model, so a
  rate-limited request automatically moves down the `llm.fallbackModels` list.

### Archive a released episode

After the scheduled release time, open **Publish → Archive Episode**. Check
the source and destination before confirming. If publishing steps remain,
**Archive Anyway** moves the folder without completing those steps. Wait for
running jobs to finish first.

The app moves the entire synced folder to a season directory such as
`Archive/12 - Winter 3/` and selects another episode. Archive defaults to a
sibling of Episodes. Set `archiveRoot` in `postprocess.config.json` to override
it (relative paths start at `episodesRoot`). Use the same filesystem for both.
Website files, publishing history and remote services stay unchanged.

To restore an episode, move its folder back to Episodes and refresh the picker.

## Episode Number Inference

Without `--episode-number`, the next episode code is inferred from the episodes already
on the site:

- max 26 episodes per season
- the first episode published after 30 June or 31 December (in the configured timezone)
  starts a new season, even if the break skipped clean over July or January
- exception: a season standing at 25 episodes takes its 26th on the first Wednesday of
  July (some years only have 25 first-half Wednesdays); nothing spills across a year end
- otherwise increment the episode number

## Configuration

Podcast settings are supplied by the named profile selected by the desktop app.
`postprocess.config.example.json` is the THS profile template. The app stores the active
profile and its settings under Electron's per-user Application Support directory. The
THS checkout path is selected on first launch and can be repaired if the checkout moves.

The pre-recording and Notion integration work is tracked in
[pre-record and Notion effort spec](.scratch/pre-record-notion/spec.md).

| Key                  | Default                       | What it does                                                                                                                                                              |
| -------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `episodesRoot`       | `~/Google Drive/.../Episodes` | Where source assets are searched for (MP3, transcripts). `~` is expanded. Searched up to 4 directories deep.                                                              |
| `outputRoot`         | `content/episode`             | Where generated episode folders are written, relative to the repo root. Also where episode inference reads from.                                                          |
| `defaultAuthor`      | `Al McKinlay`                 | The `author` field in generated `index.md` frontmatter.                                                                                                                   |
| `releaseTimeLocal`   | `19:00:00`                    | Local time of day used for inferred publish dates.                                                                                                                        |
| `timezone`           | `Europe/London`               | IANA zone the release time is interpreted in. The UTC offset is computed per date, so DST is handled.                                                                     |
| `profanityWords`     | built-in list                 | Word list for the warning-only transcript check; setting it replaces the defaults. Wildcards like `shit*` work.                                                           |
| `hostNames`          | the five regulars             | Correct spellings of the recurring hosts. The AI transcript check flags any other spelling of them as a mistake.                                                          |
| `llm.provider`       | `gemini`                      | Which LLM backs the AI features. Only `gemini` is implemented so far.                                                                                                     |
| `llm.model`          | `gemini-3.6-flash`            | The model used for the AI features.                                                                                                                                       |
| `llm.fallbackModels` | `["gemini-3.6-flash"]`        | Tried in order when the main model is rate limited (quotas are per model); `[]` disables the failover.                                                                    |
| `llm.apiKey`         | unset                         | API key for the LLM provider. **Never put this in the main config** — see below.                                                                                          |
| `spaces.bucket`      | `ymk`                         | DigitalOcean Space the MP3 uploads to; `spaces.region` (default `nyc3`) picks the endpoint.                                                                               |
| `spaces.accessKeyId` | unset                         | Spaces credentials, with `spaces.secretAccessKey`. **Local config only** — see below.                                                                                     |
| `buffer.apiKey`      | unset                         | Buffer API key (create one at publish.buffer.com/settings/api) for scheduling clip posts. **Local config only.** `BUFFER_API_KEY` in the environment works as a fallback. |
| `notion.episodesDatabaseId` | unset                 | Notion Episodes database used by the pre-record picker.                                                                                                                   |
| `notion.apiKey`      | unset                         | Read-only Notion integration token. **Local config only.** `NOTION_TOKEN` or `CLAUDE_NOTION_KEY` in the environment works as a fallback.                                  |
| `todoist.apiKey`     | unset                         | Todoist API token for episode projects. **Local config only.** `TODOIST_API_TOKEN` in the environment works as a fallback.                                                   |
| `todoist.parentProjectId` | `6CrfwXmjv5WhFGrw` | Parent Todoist project for newly created episode projects. Set to `null` to create them at the top level.                                                           |

Secrets are kept in the profile's local-only companion settings file in Application
Support, with user-only file permissions. They are never written into the THS checkout
or this public repository. The settings file is deep-merged over the profile template:

```json
{
  "llm": { "apiKey": "your-gemini-key" },
  "notion": { "apiKey": "your-notion-integration-token" },
  "todoist": {
    "apiKey": "your-todoist-api-token",
    "parentProjectId": "6CrfwXmjv5WhFGrw"
  }
}
```

Existing environment variable fallbacks remain supported for compatibility. With no
LLM key set, the AI features simply don't run.

### YouTube Setup

One-time, in [Google Cloud Console](https://console.cloud.google.com/): create a
project, enable the **YouTube Data API v3**, configure the OAuth consent screen
(publish it to "In production", else Google expires the grant weekly), and create an
OAuth client of type **Desktop app**. Put both halves in the local config:

```json
{
  "youtube": { "clientId": "….apps.googleusercontent.com", "clientSecret": "…" }
}
```

The first **Upload to YouTube** click opens a Google sign-in; after authorizing, the
refresh token lands in the profile's per-user app data and later uploads are one-click.
`youtube.titleTemplate` (default `{mainTopic} Review`) also understands `{title}`
and `{code}`. The grant covers uploading and playlist management; a token saved before
playlist management was requested still uploads, and the playlist step opens a fresh
authorization tab instead.

Persistent per-chapter image overrides and manually selected images live in the profile's
per-user app data. Under Electron's Application Support directory, each podcast has its own
`podcasts/<profile-id>/` folder.

- `episode-state/<year>/<season>/<episode>/postprocess-state.json` holds review
  edits, job progress and publishing history. Back up this folder with the profile.
- `cache/` holds generated scratch data. The server lock sits at the profile root.
- The podcast checkout holds the generated episode pages, transcripts, chapter
  metadata, full MP4s and clips under `outputRoot`.

Without an app data directory, the standalone server keeps state beside the episode.

The Todoist task template is the editable data file `todoist-template.json`. Task names, sections, priorities,
subtask relationships, and relative due-date rules can be changed there without
changing application code. Omit a task's `priority` to use Todoist's default
no-priority level; explicit priorities must be integers from 1 to 4.

## Tests

```bash
npm test
```

Plain `node --test` files alongside the code they cover. They need `ffmpeg` on PATH and
work entirely in temp directories.

## Desktop App

An Electron wrapper lives in `app/`, isolated in its own package so the main repo (and
CI) never installs Chromium. One-time setup:

```bash
npm run package-app
```

That produces `app/dist/mac-arm64/THS Post-Process.app`. Copy it to Applications.
The app bundles the pipeline and UI. Rebuild and replace the app to pick up code
changes. Closing its window stops the server.
