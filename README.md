<div align="center">
  <img src="build/icon.png" width="96" alt="Develop Desktop" />

  # Develop Desktop

  **A desktop client for running Claude Code across many projects at once**

  Open a project as a tab and it gets its own live CLI session,<br />
  with that project's file tree and git changes right beside it.

  **English** · [한국어](README.ko.md)
</div>

---

## Install

### macOS (Apple Silicon / Intel)

```bash
curl -fsSL https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.sh | bash
```

Installs to `/Applications/Develop Desktop.app`. The script detects your architecture
(arm64/x64) and, since the app is unsigned, strips the Gatekeeper quarantine flag.

### Windows (x64)

In PowerShell:

```powershell
irm https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.ps1 | iex
```

> Prefer downloading it yourself? See the [releases page](https://github.com/kim-taehan/develop-desktop/releases/latest).
> A macOS zip fetched through a browser needs `xattr -dr com.apple.quarantine "/Applications/Develop Desktop.app"`
> once before it will open, and on Windows you have to click **More info → Run anyway** in SmartScreen.

Each project you open needs its CLI (`claude`, etc.) already installed.

## Screenshots

| Main | Launcher |
|------|----------|
| ![main](docs/screenshots/main.png) | ![launcher](docs/screenshots/launcher.png) |

## Features

- **Project tabs** — an independent pty session per project, which survives being
  reordered. Pick Claude Code · opencode · codex when you open it; a colored badge on
  the tab tells you which one is running
- **Busy indicator** — a tab you aren't watching blinks a dot while it works, and sends
  a desktop notification when it's done
- **File tree** — lazy: only expanded folders are read. Right-click to create, rename,
  or move to trash. Every row carries its git status letter (`M A D R ? !`), and a
  collapsed folder gets a dot when something inside it changed
- **Source control** — changed files with an added/removed line bar. Click one to open
  it as a diff tab
- **Chat history** — pick one of Claude Code's past conversations and resume it
- **Editor** — CodeMirror with autosave. If the file changed underneath you, it warns
  instead of overwriting
- **Tab handling** — right-click menu (close this / others / left / right), and arrows
  at both ends once tabs overflow
- **Search** — `⌘P` for fuzzy quick-open, `⌘⇧F` for content search
- **Broadcast to projects** — `⌘⇧Enter` sends the same instruction to several at once
- **Mouse gestures** — right-drag in the main pane: `L` closes the tab, `←`/`→` cycle tabs
- **8 UI themes** — Dark · Paper White · Warm Ivory · Dracula · Graphite · Nord ·
  Slate · Solarized. **The terminal background follows too**
- **Drag and drop** — drop or paste a file anywhere in the window and its path lands in
  the prompt
- **Open externally** — PDFs and images go to the OS default app; archives are just
  revealed in the file manager

### Shortcuts

| Key | What it does |
|---|---|
| `⌘1`…`⌘9` · `⌘←→` | Switch project |
| `⌃Tab` / `⌃⇧Tab` | Switch tab in the main pane |
| `⌘P` / `⌘⇧F` | Quick-open file / search contents |
| `⌘F` | Find inside the terminal |
| `⌘B` | Collapse the sidebar |
| `⌘⇧Enter` | Broadcast to several projects |
| `⌘,` | Settings |

### Updates

The installed app checks GitHub releases at startup and every 4 hours. When a new
version exists it **tells you, and downloads the installer for your machine when you
click**. Settings has a "Check now" button, and you can turn the check off. (The app is
unsigned, so it never installs silently — something that swaps itself out leaves nobody
knowing what's actually running.)

To ship a release: bump `version` in `package.json`, add a CHANGELOG section, and
**merge to main**. CI then builds mac and win and publishes the release
(`.github/workflows/release.yml` — only when that version hasn't been published yet).

## Stack

TypeScript · Electron 33 · React 19 · Vite 6 · Vitest ·
xterm.js · node-pty · CodeMirror 6 · electron-builder

## Running it (development)

```bash
npm install
npm run dev         # vite + electron
```

Other scripts:

```bash
npm run typecheck   # type check (renderer + main)
npm test            # vitest
npm run build       # typecheck → renderer → main
npm run dist:mac    # release/DevelopDesktop-mac-{arm64,x64}.zip
npm run dist:win    # (on Windows) release/DevelopDesktop-Setup-x64.exe
```

> `npm run rebuild` (electron-rebuild) is **normally unnecessary.** node-pty 1.1.0 is
> N-API, so it isn't tied to Electron's ABI and already ships prebuilds for all four
> architectures. Worse, leaving its output around makes the loader pick that over the
> prebuild and **silently breaks packages for the other architecture** — which is why
> `scripts/before-pack.mjs` deletes it.

## Project layout

```
electron/       Electron main process
  pty/            per-project terminal · busy detection
  files/          tree · read/write · search · trash · open externally
  git/            status · diff
  history/        reading Claude Code's conversation list
  projects/       registry of open projects, and persisting it
  update/         new-version check (Releases API)
  ipc/            renderer ↔ main channel registration
src/            renderer (React)
  components/     screens
  state/          hooks and pure logic
  styles/         theme palettes — colors are decided only here
shared/         types shared by main and renderer (IPC · git · projects · updates)
build/          app icon (separate svg sources for the macOS and Windows versions)
```

Design decisions are written at the top of each file, where they apply — the parts of
"why it's like this" that the code alone doesn't show.
