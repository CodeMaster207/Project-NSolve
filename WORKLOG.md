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
- **The owner's commits carry a personal email address in their author metadata, which is public.** To avoid this in future commits, turn on "Keep my email addresses private" in GitHub's email settings and set `git config user.email` to the `noreply` address shown there. Removing it from old commits needs a history rewrite and force-push, which is the owner's decision; copies may already exist.

### For the owner, after the break
1. Record a few real runs of 0-1, 0-2 and 1-7 (operators, levels, tiles, timings, life lost) to check the simulator.
2. Confirm the enemy speed unit.
3. Choose an LLM provider and API key for "Solve with AI".
