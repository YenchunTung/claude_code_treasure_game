# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```
npm install     # install dependencies
npm run dev     # start API server (port 3001) + Vite dev server at http://localhost:3000 (auto-opens browser)
npm run server  # start only the Express/SQLite API server (tsx watch)
npm run build   # production build of the frontend, output to ./build
```

There is no test suite, linter, or type-check script configured in this project.

## Architecture

This is a small React + TypeScript + Vite app — a "pick one of three treasure chests" game — plus a minimal Express + SQLite API server for auth and score persistence.

### Backend (`server/`)

- `server/db.ts` — opens `server/data.sqlite` (better-sqlite3, WAL mode, gitignored) and creates tables if missing: `users` (bcrypt password hashes, case-insensitive unique usernames), `sessions` (UUID token → user), `scores` (per-user game results). To reset the dev database, stop the server and delete `server/data.sqlite*`; the schema is recreated on next start.
- `server/index.ts` — Express app on port 3001. Cookie-based sessions (`session` httpOnly cookie backed by the `sessions` table). Endpoints: `POST /api/signup`, `POST /api/signin`, `POST /api/signout`, `GET /api/me`, and auth-required `POST /api/scores` / `GET /api/scores`. The Vite dev server proxies `/api` to port 3001 (see `vite.config.ts`).

### Frontend

- `src/main.tsx` — entry point, mounts `App` into `#root`.
- `src/App.tsx` — game logic plus auth/screen state. `screen` is `'loading' | 'auth' | 'game'`: on mount it calls `GET /api/me` to restore a session; unauthenticated users see `AuthScreen`. Game state: `boxes` (3 chests, each with `id`/`isOpen`/`hasTreasure`), `score`, `gameEnded`. On mount, `initializeGame()` randomly assigns the treasure to one of the three boxes. `openBox(id)` reveals a chest, adjusts score (+100 treasure, -50 skeleton), and ends the game once the treasure is found or all boxes are opened. When a game ends and a user is signed in, the score is POSTed to `/api/scores`; guest mode makes no score API calls. The result string is derived from the final score (`>0` → `'Win'`, `0` → `'Tie'`, `<0` → `'Loss'`) and the server rejects anything other than those three exact strings. Chest art (`src/assets/*.png`) and sound effects (`src/audios/*.mp3`) are imported directly and swapped based on box state; animations are done with `motion/react` (Framer Motion).
- `src/components/AuthScreen.tsx` — sign-in/sign-up tabs plus a "Play as Guest" button.
- `src/components/ScorePanel.tsx` — best score / games played / recent results for signed-in users.
- `src/lib/api.ts` — typed fetch wrapper for the API endpoints.
- `src/components/ui/` — a large generated set of shadcn/ui-style primitives (button, dialog, accordion, etc., built on Radix UI). Only `button.tsx` is currently used by the app; the rest are boilerplate available for future UI needs.
- `src/components/figma/ImageWithFallback.tsx` — image component with fallback handling, from the Figma-to-code import this project originated from (see `Attributions.md`).
- `src/styles/globals.css` / `src/index.css` — Tailwind-based global styles.

## Build config notes (`vite.config.ts`)

- Path alias `@` → `./src`.
- Many dependencies are aliased from versioned import specifiers (e.g. `radix-ui/react-dialog@1.1.6`) to their unversioned package names — an artifact of the Figma Make/Builder.io export this project came from. When adding new Radix/shadcn-style dependencies, follow the existing unversioned import convention in code (versioned aliases only exist for compatibility with generated component code).
- Dev server runs on port 3000.

## Slash commands (`.claude/commands/`)

- `/deploy_github_page [repo-name]` — checks/installs GitHub CLI, guides GitHub login (device code), creates the repo if missing (or, if `origin` exists under another name, offers to rename it / create a new one), pushes the source, builds with `--base=/<repo>/` and publishes to the `gh-pages` branch / GitHub Pages. Static frontend only (guest mode works; the API server is not deployed). On Windows Git Bash, `npm`/`gh api` calls need `MSYS_NO_PATHCONV=1` or `--base=/x/` gets rewritten to a `C:/Program Files/Git/...` path.
- `/deploy_vercel` — builds and deploys the frontend to Vercel.
