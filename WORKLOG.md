# Work log

## 2027-01-01 (branch `claude/daily-2027-01-01`, PR #1)

### Done
- Imported operator stats, attack ranges, position and enemy stats from ArknightsGameData (English); Character Info shows them with source and fetch date.
- Added a combat simulator (`src/lib/combat.ts`) and showed its result on the level edit page.
- Added a search-based solver (`src/lib/solver.ts`) with a "Search for a plan" button. No AI or API is used.
- Added 18 tests (`pnpm test`) and updated README.md and PLANNED_FEATURES.md.
- Added notes for other agents to AGENTS.md.

### Checked
- `pnpm test` and `pnpm build` passed. Saved-plan simulation and search on 0-2 were tried in Chromium.
- Not checked: accuracy against the real game.

### Missed
- AGENTS.md asks for the Next.js docs to be read before writing code. The lookup used a wrong path and no doc was read. The new code is plain React and TypeScript and the build passes.

### Sensitive data check
Looked at all files and commits on every branch.
- No API keys, tokens, passwords, private keys or `.env` files found (pattern search; `src/data` and the lock file were excluded).
- The wireframe (`Drafts/`) holds design text only; its file header names the draw.io version and operating system. `public/logo.png` has no text metadata.
- Before contributing, check that your git author email is the one you want to be public. GitHub offers a `noreply` address.

### Second session, same day (owner asked to keep going until 14:30)
- Levels: 3 to 20. Fixed overlapping waves and fragments, dropped stacked waits, and a stale map picture.
- Simulator: retreat, event log, per-operator totals, simple targeting traits, trust and potential.
- Solver: web worker, longer search option, plain summary.
- Stats: module bonuses. Farming plan: EXP.
- Editor: range overlay, timeline marks, keyboard deploying, phone layout, solution rename/duplicate/delete/export/import.
- New Resources page: material calculator and farming plan.
- Farms: picture upload, map fitted to coordinates.
- A code review found three bugs (retreat time, vanishing inventory rows, owned stock ignored in the farming plan). All fixed.
- Read the Next.js route handler guide before adding the new route.
- Not checked: accuracy against the real game; the new Resources numbers against the in-game upgrade screen; servers other than US.

### Review and fixes (same day)
A full code review, including code from before this branch, and fixes for what it found:
- Editor: playback no longer freezes at defeat; tiles of defeated characters can be reused; cancelling a retreat cannot stack two characters; deploying never lands after the playhead.
- Resources: a target rank below the current one costs nothing; unusable Elite ranks are handled; farming runs now cover the rounded-up crafts.
- Imports: same placement rules as the editor, only the characters used, and only known class and result values.
- Smaller: "0:60" times, farm markers hiding each other, failed pictures sticking, silent solver errors.

### For the owner, after the break
1. Record a few real runs of 0-1, 0-2 and 1-7 (operators, levels, tiles, timings, life lost) to check the simulator.
2. Confirm the enemy speed unit.
3. Choose an LLM provider and API key for "Solve with AI".
4. Compare one operator's totals on the Resources page with the game's upgrade screens.

## 2027-01-02
- Simulator: enemies the game's handbook marks as Arts attackers now deal Arts damage (RES instead of DEF).
- Levels: 20 to 23 (0-3, 0-7, 0-11). Their "wait until fragment time" checkpoints are turned into timed waits by the build script. Grids checked against the map pictures; all three open in the editor and the plan search runs.
- Not checked against the real game. Left for later: redeploying (needs editor, import and solver changes, and a decision on cost rules).
