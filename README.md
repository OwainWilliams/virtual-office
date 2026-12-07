# Virtual Office

A local app that runs a small team of Claude agents on your git repository and shows them
working in a pixel-art office. You talk only to the manager.

The agents are real Claude Code sessions that can read and change files and run commands in
your project folder. Read "Guard rails" below before you point it at anything you care about.

## What you need

- [Node.js](https://nodejs.org) 20 or newer
- [Claude Code](https://claude.com/claude-code), installed and signed in (run `claude` once and
  `/login`). The agents use that login, so they count against your own plan.
- [git](https://git-scm.com). [GitHub CLI](https://cli.github.com) (`gh`, signed in) is needed
  only for pull request work and the contractor's draft reviews.
- A git repository for the team to work on

## Install and run

```
git clone <this repository>
cd <the folder>
npm install
npm start
```

Open http://localhost:4700. The first time, the office asks for a project: a name, the full
path to a git repository, and optionally a Jira key. Run it from your own terminal, not from
inside a Claude session. If the manager reports a sign-in failure, run `claude`, type `/login`,
and resend your message.

To try the office without real agents or token use, set `OFFICE_DEMO=1` first (PowerShell:
`$env:OFFICE_DEMO = '1'; npm start`; macOS or Linux: `OFFICE_DEMO=1 npm start`).

## Desktop app (Windows)

Instead of `npm start` you can install it like any other program, with a desktop shortcut and
its own window.

- **Build the installer:** `npm install`, then `npm run dist`. It makes
  `dist/Virtual-Office-Setup-<version>.exe`. Run it; there is nothing to configure.
- **Run it:** use the Desktop or Start menu shortcut. Closing the window stops the office, and it
  asks first if a team is still working.
- **Your settings and chats** live in `%APPDATA%\virtual-office\` (open it from Office > Open
  settings and data folder). `config.local.json` goes there too. Upgrading and uninstalling leave
  that folder alone, so delete it by hand if you want a clean slate.
- **Upgrade:** the app checks GitHub releases on start and offers a restart when there is a newer
  version (Office > Check for updates does it on demand). To publish one, raise `version` in
  `package.json`, set a `GH_TOKEN` with repo access and run `npm run release`; it uploads the
  installer and the `latest.yml` file the updater reads.
- **Uninstall:** Windows Settings > Apps, or the Start menu entry.
- The installer is not code-signed (this is a hobby project), so Windows SmartScreen or
  Defender may warn about it, or even flag it as a false positive. That is expected for
  unsigned apps. Choose More info, then Run anyway, or build it yourself from source with
  `npm run dist` if you would rather not trust a download.
- Moving a Claude Code session in with `/office` talks to the running app. When you use the
  installed app, set `OFFICE_DATA` to `%APPDATA%\virtual-office\data` so the script finds its token.

## Make it yours

`config.json` holds the defaults. Put your own settings in `config.local.json` (same folder,
not committed to git); anything in it wins over `config.json`. For example:

```json
{
  "officeName": "Acme HQ",
  "ownerName": "Sam",
  "jiraSite": "https://acme.atlassian.net",
  "agents": { "senior": { "name": "Ada", "model": "sonnet" } },
  "routines": { "standupTime": "09:00" }
}
```

You only list what you change: an agent you mention keeps its other settings, and `routines`
merge the same way. Lists such as `models`, `needsOwnerApproval` and `alwaysBlocked` are replaced
whole, so copy the default list first if you want to add to it. `port` and `projects` work here
too. Restart the office after changing either file.

## The team

| Desk | Name | Model | Does |
|---|---|---|---|
| Manager | Claudette | opus | Takes your requests, delegates, and only asks you when a decision is yours |
| Senior Developer | Claudius | opus | Demanding work that needs reasoning |
| Junior Developer | Claudio | haiku | Easy, quick wins |
| QA | Claudia | sonnet | Tests the developers' work; cannot edit files |
| Project Manager | Claudine | sonnet | Jira; cannot edit files or run commands |
| Hot desk | Claudel | opus | Contractor who comes in only to review pull requests; read-only |

Names and models are in `config.json`; override them in `config.local.json`.

### Staying signed in

The agents use your Claude sign-in. With many running at once, the sign-in can occasionally
fail to refresh ("OAuth session expired"). The office retries once automatically. To stop it
recurring, run `claude setup-token` in a terminal and put the long-lived token it prints in
`config.local.json` (never committed):

```json
{ "oauthToken": "paste-the-token-here" }
```

Restart the office afterwards. Treat the token like a password.

The floor also has an office dog and a pet Claude spark that wander about, and idle staff
fetch a coffee from the kitchen now and then. Click either pet to give it a pat. These are
decoration only and are switched off when your system asks for reduced motion.

## Showing pictures

To show the manager what you mean, paste a screenshot into the chat box, drop picture files on
it, or press Attach (up to four PNG, JPEG, GIF or WebP files per message). Big ones are shrunk
first. The manager sees them, and is given the saved file path so they can hand it to staff,
who cannot see the chat. Pictures are kept in `data/images/` for each project.

## Talking to one agent directly

Click an agent's name tag to open their log. The box at the bottom sends them a message
without going through the manager. They answer in the log, and the manager gets a short note
that you spoke to them.

| Type | What happens |
|---|---|
| a normal message | Goes into that agent's existing conversation. They must be idle. |
| `/clear` | Forgets their conversation, so their next task starts fresh |
| `/model sonnet` | Changes their usual model until the office restarts |
| `/stop` | Stops them, the same as the Stop button |
| `/plugins` | Lists the plugins loaded just for them |
| `/help` | Lists these commands |
| any other `/command` | Passed to their own Claude Code session, so `/compact` or a skill's name work |

For the manager only `/clear`, `/model` and `/help` apply; talk to them in the main chat.

**Plugins and skills for one agent.** List plugin folders under that agent in
`config.local.json` and restart the office:

```json
{ "agents": { "qa": { "plugins": ["C:\\plugins\\accessibility-checker"] } } }
```

Those plugins (and their skills) load for that agent only. Skills in your own Claude Code
settings or in the project's `.claude` folder are shared by everyone.
## Daily routines

- **Stand-up** (header button): the project manager triages the board, the team gathers at
  the meeting table, and the manager posts the plan for the day and assigns the work.
- **End of day** (header button): the manager posts what was finished, what is in progress,
  what is waiting on you, and the day's token use.
- To run them on the clock, set `routines.standupTime` and `routines.endOfDayTime` in
  `config.json` (for example `"09:00"` and `"17:30"`). They are off by default because they
  spend tokens without being asked. Each runs once a day, within the hour after its time,
  for the project that is open.

## Notifications

"Turn on notifications" in the header asks the browser for permission. After that you get a
desktop notification when the manager asks a question, needs an approval or sends a note,
but only while the office tab is not the one you are looking at.

## The wall board and the backlog

Click the board behind the project manager to see the count per column.

- **Project with a Jira key:** the project manager updates the counts each time they read
  the board, so it is as fresh as their last look (a stand-up refreshes it).
- **Project without a Jira key:** the office keeps its own backlog (To do, Doing, Done).
  Tell the manager about work for later and the project manager adds and sizes it; the board
  panel lists the items.

## Who said what

Each person has a colour (the shirt colour you see on the floor) and a small face. In the chat, your messages and Claudette's carry that colour and face, and when someone reports back to Claudette a report card appears with their face, name, role, the task title and the first line of the report. Click it to read the rest. Agent names in Claudette's messages are coloured too.

## Seasonal extras

The office dresses up for a couple of times of year. If you would rather it did not, or want a bit of it all year,
set these in `config.local.json` (`"auto"` follows the date, the default):

```json
{ "seasons": { "christmas": "auto", "rabbit": "auto" } }
```

## A terminal behind your name

Click your own name tag to open a terminal in the project folder. Type any command and press Enter; the output
streams in, Up and Down recall earlier commands, and Stop ends a command that is still running.

- **It is off by default**, because it runs anything you type. Turn it on with `"allowTerminal": true` in
  `config.local.json` and restart the office.
- It runs one command at a time and cannot answer questions, so commands that wait for typing need Stop.
- The Claude Code commands that have a command-line form work too: `/login`, `/logout`, `/status`, `/mcp`,
  `/plugins`, `/doctor`, `/update` and `/version`. Other slash commands (such as `/compact`) belong in a Claude
  session: open an agent from its name tag and type them there.
- It uses the account of whoever started the office, so `/status` and `/login` act on that sign-in.
## Moving a Claude Code session into the office

Start a task in Claude Code as normal, then hand it to the office. The conversation is **copied**, so the
session in your terminal is left alone, and a guest called Claudiu (config `agents.guest`) sits down at the
extra desk on the right and carries on with it.

With the office running, run this from the project folder (or one of its worktrees):

```
node path\to\virtual-office\scripts\adopt.mjs
```

It moves in the newest session for that folder, which is the one you are in. Options: `--session <id>` for a
particular session, `--model sonnet`, `--message "..."` for what to tell them first (by default they say where
they got to and carry on), and `--no-message` to move them in and say nothing.

To do it from inside Claude Code as `/office`, copy `scripts/office-command.md` to
`~/.claude/commands/office.md` and put the path to this folder where it says `REPLACE_WITH_PATH_TO_VIRTUAL_OFFICE`.

Once Claudiu is in:

- Click their name tag to read their log and message them directly. Their replies also appear in the chat as
  report cards. Unlike the staff, they talk to you, not the manager.
- The usual guard rails apply: approval cards for pushes and pull requests, blocked commands, token counts.
- `/leave` sends them home and prints the `claude --resume <id>` command if you want to carry on in the terminal.
- Only one guest at a time, and only for a folder inside the project the office has open.
- The office accepts this only from your own machine, and only with a token it keeps in `data/adopt-token`.
## What the floor tells you

- Each name tag shows the tokens that agent used today; hover for the split by model and the
  all-time total. The header shows the day's total. Tokens are new input, output and cache
  writes (re-reading cached text is not counted), so they are a guide to how fast your plan
  limits are being used. They are not money.
- When the manager has put someone on a different model for a task, their tag says "on Fable"
  (or whichever) until the task ends.
- A laptop lid turns red while that task's latest test run is failing, and shows a green
  light once it passes.
- There are a few small surprises on the floor. Try clicking things.
- The windows follow your clock and the time of year: daylight, a golden dawn and dusk, and stars at night. Sunrise and sunset are worked out from `latitude` in your config (51.5 by default, which is London), so a winter evening is dark by about four.

## Projects

Every project has its own team, so several projects can run at once. Pick one from the
Project list in the header, or use "Add project" (name, full folder path, optional Jira key).
Each project keeps its own chat, logs and agent conversations. Switching only changes which
office you are looking at: the one you leave carries on working, and the list marks it
"(working)", or "(needs you)" when it has a question or approval waiting. Open the page in a second window to watch two offices side by side.

A `projects` list in `config.local.json` seeds the list on first run; after that it lives in
`data/projects.json`.

## Worktrees

When the manager gives a task a branch, the office creates a git worktree for it at
`<project>/.claude/worktrees/<branch>` and the agent works there, so the two developers
can work at the same time. The agent's name tag shows the branch.

- A new branch starts from the remote's default branch (after a fetch), or from `HEAD`
  when there is no remote.
- Two people never share a folder while one is changing code: QA is sent to a branch after
  the developer reports. Without a branch, only one developer can be in the main checkout.
- If the project does not already ignore `.claude/worktrees/`, the office adds it to
  `.git/info/exclude` (local only, nothing is committed).
- The manager removes a worktree when its work is merged or abandoned. Git refuses if it
  has uncommitted changes, and the branch is always kept.

## Jira triage

Ask the manager to "work through the board". The project manager reads the tickets and
reports a list sized as junior or senior; the manager assigns from it. The project manager
recommends and never assigns.

## Choosing models

Everyone has a usual model in `config.json` (or your `config.local.json`). The manager can put someone on a different one
for a single task with the `model` option of `assign_task`: up for work that needs more
reasoning, or has already gone wrong once, and down for routine work. The change lasts for
that task, shows on the floor and in the chat, and the person goes back to their usual model
afterwards. You can also just ask ("have Claudius use Fable for this").

- The manager can only pick from `models` in `config.json` (each has an `id`, a `label`, and a
  `use` line the manager reads when deciding). Edit that list to add or remove models. The
  default is Haiku, Sonnet, Opus and Fable.
- Bigger models use your plan limits faster, so the manager is told to use the most capable one
  sparingly and never as a default.
- If a chosen model is not available to your account, the agent carries on with their usual
  model and the chat says so.

## Pull request reviews

When a pull request is opened, the manager brings in the contractor. They walk in, sit at the
hot desk, review the pull request and leave again.

- They start cold every time: a new conversation with no memory of how the work was done.
- They can read files, read the pull request and run tests. They cannot edit, commit, push,
  or post a comment or review with `gh`.
- Their one way to write is a **draft review** on the pull request (a GitHub pending review).
  GitHub shows it only to the account `gh` is signed in as, which is yours, until you open
  the pull request, read it and submit it (or discard it). The chat shows a link when one is
  waiting. Nothing is published without you.
- GitHub keeps one pending review per person per pull request, so submit or discard a draft
  before the contractor reviews the same pull request again.
- The manager gets the verdict and sends real problems back to the developer.

## How it works

- Your chat message goes to the manager. The manager hands tasks to staff with
  `assign_task`; each report comes back to the manager, never to you.
- The manager reaches you two ways: a question card (with answer buttons) or a short
  note. The browser tab title shows a count when something is waiting on you.
- Click any agent's name tag to read their activity log.
- Each agent is a Claude Code session in the project folder (or a worktree of it), so the
  repository's `CLAUDE.md`, rules and MCP servers apply.

## Guard rails

- The agents work in your real project folder and can run commands there. Use a repository
  you are happy for them to change, and keep your work committed.
- `needsOwnerApproval` in `config.json`: commands matching these patterns (push, pull
  request create or merge, Slack sends) pause until you click Approve or Decline.
- `alwaysBlocked`: commands that are refused outright (force push, hard reset,
  recursive deletes, Azure deployment commands). These lists are a safety net, not a
  sandbox: review the approval cards before you click Approve.
- The app listens on `127.0.0.1` only and rejects sockets from other origins.
- "Stop everyone" aborts all running agents.
- To stop one agent, ask the manager ("stop Claudius"), or click their name tag and use the
  Stop button in their log. Their session ends at once and the task is abandoned where it
  stands: files already changed are left as they are, and no report is sent.

## Known limits

- Worktrees separate files only. Tasks that change the same shared things (CMS or database
  schema, generated files) still conflict; the manager is told to run those one after the
  other, but nothing enforces it.
- Each member of staff does one task at a time.
- The project manager uses whatever Jira tools your Claude Code login provides. If Claudine reports none, add the Atlassian server once:
  `claude mcp add --transport http --scope user atlassian https://mcp.atlassian.com/v2/mcp`
- An approval that is pending when the app closes expires; the agent must be asked again.
- Chat, logs and agent sessions are saved per project in `data/state-<project>.json`.
  Delete a file to start that project clean.

## Licence

MIT (see `LICENSE`). You can use, copy, modify, share and sell it, as long as the copyright
and licence notice stay with it.
