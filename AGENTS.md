<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Working in this repo: read before changing anything

**This repository is public.** Anything committed, including history, PR text and comments, can be read by anyone.

### Privacy and secrets
- Never commit API keys, tokens, passwords, database URLs or `.env` files (`.gitignore` excludes `.env*`). API keys are used on the server only, never in browser code or `NEXT_PUBLIC_` variables.
- Never write the owner's email, real name, school or other personal details into files, commit messages or PRs.
- Do not commit user data: game screenshots (they can show account IDs), Minecraft world folders (they can contain player names and UUIDs), or browser local-storage exports.
- `src/app/api/arknights/check/route.ts` only requests URLs listed in `src/lib/api-sources.ts`. Keep it that way: never let a caller pass a URL.

### Git
- Never push to `main`, force-push, rewrite history or merge a PR. Daily work goes on one `claude/daily-*` branch; while its PR is open, continue on it.
- Check `git status` before `git add -A`, so that scratch files are not committed.

### The simulator is unverified
- `src/lib/combat.ts` has **not been compared with the real game**. The owner plans to test after the semester break. Until then, do not describe results as correct, and do not tune numbers to make a level pass.
- Assumed, not confirmed: enemy `moveSpeed 1.0` is 1 tile per second; range table rows count upwards; enemy Arts attackers (from the enemy handbook) deal only Arts damage.
- Assumed too: retreating refunds half the DP cost (rounded down); fragments and waves run one after another. "Wait until fragment time" counts from the end of the fragment's own delay, and is fixed at build time, so a blocked enemy still waits the full length.
- Not modelled: skills, talents, module effects, redeploying, splash or chain attacks, most subclass traits.
- The solver trusts the simulator, so a simulator bug becomes a wrong "solution". Add a test with every rule you add (`pnpm test`).

### Data and code
- Never invent game data. `src/data/*.json` is generated: change the script in `scripts/` and re-run it, do not edit by hand.
- Game images are hotlinked and belong to Hypergryph/Yostar. Do not copy them into the repo.
- Penguin Statistics drop rates are CC BY-NC 4.0: non-commercial, with credit, fetched at runtime. Do not commit a copy.
- New maps: only add stages whose mechanics are handled, and check that the entrance and exit tiles sit on the red and blue boxes in the map picture.
- Saved browser data has versioned keys. If you change a saved shape, bump the key or write a migration.
- Files under `src/lib` that tests load must use relative imports ending in `.ts`, and no `@/` or JSON imports (Node runs them directly).
- Run `pnpm install`, `pnpm test` and `pnpm build` before pushing.
