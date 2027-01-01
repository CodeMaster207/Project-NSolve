# NSolve: planned features

Notes for picking the project back up (for example during the sem break). Not linked from the README on purpose.

Last updated: 2027-01-01. The design is considered settled; the work left is features.

## Main goal

**Simulate Arknights levels and use AI to solve the placement problem for the user.** Given a level and the operators the user owns, find a squad and a deployment plan (who, where, when, facing which way) that clears the level, ideally with 3 stars.

Everything else (accounts, Minecraft, sharing) is secondary to this. The UI, the real maps and the operator data are already in place; what is missing is the part that makes it a solver.

## Secondary goal

**Work out the total materials needed to level up a character, and use AI to decide a resource allocation strategy.** The user picks the operators and targets they want (for example "Mountain to Elite 2 level 60, skill 3 mastery 3"); the app totals the materials and then plans how to get them with limited sanity and time.

It connects to the main goal: the solver may say a plan needs an operator at a certain level, and this feature says what that costs.

### Part A: material calculator (plain maths, no AI)
- For each operator: EXP and LMD to reach a target level, elite promotion materials, skill rank-ups, masteries, modules and potential, all from the game data (`character_table.json`, `skill_table.json`, the module table, `gamedata_const.json` for the level curves, `item_table.json` for item names and icons).
- Sum a whole shopping list across many operators and targets.
- Subtract what the user already owns (manual inventory, later a screenshot import).
- Break high-tier materials into lower tiers using the crafting formulas (workshop data), so the list can be shown either as "raw" or "as crafted".
- Show the result as an itemised list with item icons, plus total LMD and EXP.

### Part B: allocation strategy (where AI helps)
- Inputs: the shortfall from Part A, sanity per day and regeneration, how many days the user has, which events are active, and priorities (which operators first).
- Stage drop rates and sanity costs: stage costs are in `stage_table.json`; drop rates are not in the game data and likely come from a community source such as Penguin Stats (check that it has a public API and what its terms are before relying on it).
- The optimum for "fewest sanity to cover the shortfall, including crafting" is a linear programming problem. Solve that with a proper solver rather than asking an LLM to do the arithmetic.
- The AI part: help the user choose and prioritise (which operators are worth raising first, using the solver's needs), turn the numbers into a day-by-day plan, explain the trade-offs in plain words, and adapt when the user's inventory or goals change.
- Rule: the LLM never invents drop rates or totals; numbers always come from the calculator and the LP, and the LLM only explains and prioritises.

### Open questions
- Where to get drop rates and keep them fresh; whether the app should ship a cached snapshot.
- How to model events and limited-time shops.
- Whether to support inventory import from a screenshot (shares work with the operator screenshot import).
- Where this lives in the UI: probably a new "Resources" page under Arknights in the sidebar, which is a new design to draw (the current wireframes do not cover it).

## Where things stand

Working now (front-end only, data saved in browser local storage):

- Arknights Level Placement (selection and edit) on 20 real maps from episodes 0, 1, 2 and 4
- Playback of enemy waves, deploying operators by click or drag and drop, timeline trim
- Arknights Character Info with a picker over all 374 operators, game avatars, class icons
- Arknights API page (lists the data sources and tests the connection; nothing is fetched yet)
- Minecraft Farm Simulator screen (manual data only, no simulation)

Added 2027-01-01: real operator and enemy stats, a first combat simulator (`src/lib/combat.ts`), and a search-based solver (`src/lib/solver.ts`) with a "Search for a plan" button. Tests: `pnpm test`.

The biggest gap now is **accuracy**: the simulator has not been compared with the real game, and it ignores skills and talents.

## How the solver should fit together

The simulator is the judge; the AI only proposes plans. A plan is a squad plus a list of deployments `{operator, tile, facing, time}`, which is exactly what a solution already stores (`Solution.placements`).

1. **Simulator (the environment).** Deterministic, runs far faster than real time, and returns a result: cleared or not, life points lost, time taken, DP left. Keep it as pure code in `src/lib` with no UI, so it can run in a web worker or on a server in thousands of runs.
2. **Search over plans.** Try plans, simulate each, keep the best. Reasonable starting points: random restarts plus hill climbing, beam search over deployment order, or an evolutionary search over tile and timing choices. Start with the search approach because it needs no API cost and gives a measurable baseline.
3. **LLM as a planner (optional, second stage).** Give an LLM the map, routes, wave schedule and the user's operators, ask for a few candidate plans, then let the simulator score them and the search refine the best. This is where "Solve with AI" in the UI plugs in. The LLM never decides a result; the simulator does.
4. **Score.** Clear first, then fewer life points lost, then fewer operators and lower DP use. This ties into the "3 star - All clear" result field and the Challenge mode idea from the wireframe.
5. **Trust and checking.** Compare the simulator against the real game on a handful of known solutions (0-1, 0-2 and 1-7 are easy, then harder levels). If the simulator is inaccurate the solver will exploit its mistakes, so accuracy checks come before heavy search.

Open questions to decide when we start:
- How accurate must the simulator be? Exact frame-level matching is a huge job; an approximation that ranks plans correctly may be enough.
- Where does the search run: browser worker (free, private) or a server (faster, needs hosting)?
- Which LLM and how the API key is handled (server route only, never in the browser).
- Do we need skills and talents to solve the levels the user cares about? Many harder levels do.

## Planned, in a suggested order

### 1. Real operator and enemy data (feeds the simulator)
**Mostly done.** Done: stats with trust and potential, position, attack ranges (drawn on the map), enemy stats, source and fetch date on the character page, precomputed by the build scripts. Left: choosing the source from the API page (the scripts always use the English repository) .

- Wire Character Info to the active source on the API page: import stats (HP, ATK, DEF, attack interval, range, block count, DP cost) from `character_table.json` instead of typing them in.
- Set `position` (melee or ranged) from the game data instead of guessing from the class. Specialists in particular can differ.
- Attack ranges: parse the range tables (`range_table.json`) so a range can be drawn and used.
- Enemy stats from `enemy_database.json` (HP, DEF, attack, speed, flying).
- Show the data source and fetch date on each character.
- Decide how to cache the big files (the character table is about 11 MB); precompute a small file with a script like the existing ones.

### 2. Combat simulation (the core)
Right now enemies only walk their routes.

**Partly done.** Done: blocking, attacks, physical/arts damage, healing, life points, DP and deployment limit, retreat, simple targeting traits, waves that wait for each other, an event log shown on the timeline, headless and deterministic, result shown on the edit page (kept separate from the user's own "Result" field).
Left: skills and talents, redeploy, splash and chain attacks, other subclass traits (for example melee operators that can hit flying enemies, bards' area healing), enemy arts damage and abilities, push/weight.
- Blocking: melee operators stop enemies (block count) on their tile.
- Attacking: operators and enemies deal physical and arts damage with the game's formulas; healing for medics.
- Life points: enemies reaching the base cost life; the run fails at 0.
- Deployment cost (DP) and DP regeneration; deployment limit; retreat and redeploy with cooldowns.
- Result output: cleared / failed, life lost, duration. Use it to fill the Result field automatically.
- Skills and talents: start with a few common, simple ones.
- Headless: runs without the UI, faster than real time, deterministic.
- From the wireframe: on the timeline, hover to show where a character was placed, which enemies got through and which characters went down.

### 3. AI solver (the main goal)
**Partly done.** Done: greedy plus local search in `src/lib/solver.ts`, "Search for a plan" button with progress, stop, apply, a longer search option and a plain summary, running in a web worker. Left: comparison with known human solutions, retreat/skill timing in the search, the optional LLM stage ("Solve with AI" is still disabled).

- Search over squads and deployments scored by the simulator (see "How the solver should fit together").
- Wire the disabled **Solve with AI** button: pick a level and owned operators, get back a ready solution with a preview, then let the user edit it.
- Show progress and the best plan found so far; allow cancel.
- Optional LLM planner stage on top of the search.
- Explain the plan in plain words ("Mountain blocks at the first corner, Silence heals from the high-ground tile").
- Compare the solver against known human solutions as a check.

### 4. More maps
**Partly done.** 20 levels. Not added because the app lacks the mechanic: 0-3, 0-7, 0-11, 1-6 (wait-for-fragment-time checkpoints), 1-2, 1-3, 1-8, 1-11 (fences or pieces placed by the stage), 1-12 (teleports). From episodes 2 to 4 (first ten stages each) only 2-1, 2-2, 2-4, 2-6, 4-2 and 4-8 use nothing unsupported. Episodes 5 onwards have not been looked at.
- Add levels by listing ids in `scripts/build-maps.mjs`, then re-run it.
- Levels like R8-3 (the original example) need teleporting enemies (`tile_telin` / `tile_telout`) and waiting checkpoints handled in the route builder.
- Support multiple waves and enemy branching routes.
- Each new map needs its grid alignment checked by eye against the game picture (the projection is fitted by hand in `src/lib/maps.ts`; see the notes below).
- Maybe a level browser by chapter instead of a flat list.

### 5. Other AI features
- **Drop a screenshot to add characters**: read an operator box screenshot and fill in elite and level (so the solver knows what the user really owns).
- **Simulate with AI** for Minecraft farms (later).

### 6. Material calculator and resource planner (secondary goal)
**Part A done, Part B partly.** `/arknights/resources` (no wireframe exists, so redesign it if you like). Part B has the linear programme (`src/lib/farming.ts`) with Penguin Statistics drop rates. Left: LMD farming, events and shops, which days daily stages open, priorities, and the AI explanation layer.
- Part A first (needs only the operator work in step 1): per-operator cost, shopping list, owned inventory, crafting breakdown.
- Then Part B: sanity-based allocation with an LP solver, then the AI prioritisation and explanation layer.
- New Resources page in the sidebar; draw a wireframe for it in the drawio file before building.
- Share the item data pipeline with a script like the existing ones (`scripts/build-items.mjs`) so the app reads a small precomputed file.

### 7. Accounts and storage
- Google sign-in and the Account Details page (the wireframe shows a profile picture and Google icon).
- A real database so data follows the user (the sidebar note says data is browser-only).
- Migrate the local-storage data on first sign-in.
- The "API Integration" and "AI Integration" links from the wireframe's navigation bar.

### 8. Minecraft Farm Simulator
Deliberately left for later. Done so far: farm pictures, and a Map View fitted to the real X and Z coordinates.
- Real flow-rate simulation for each farm type (iron, trident, gold).
- Upload a farm picture; drop a world folder and check all farms at once.
- Map View that uses real coordinates and chunk data (currently a rough scatter).
- Verification by AI vs manual verification, with history.

### 9. Smaller items
Done: tap and keyboard deploying, phone layout, solution rename/duplicate/delete/export, simulation tests. Left: dragging on touch screens, license.
- Mobile and touch support (drag and drop does not work on touch screens; the layout is desktop-first).
- Keyboard-friendly deploying (tab to a tile, press a key).
- Solutions: rename, duplicate, delete.
- Export and share a solution (link or image).
- Pick a license (README currently says "not yet specified").
- Tests for the simulation, which matter a lot once the solver depends on it.

## Things to remember

- **Game images are hotlinked, not bundled.** Avatars, enemy icons and map pictures load from `yuanyan3060/ArknightsGameResource`; class icons from `Aceship/Arknight-Images`. They belong to Hypergryph/Yostar. Fine for learning; ask permission or replace them before any public or commercial release. See `src/lib/assets.ts`.
- **Map picture alignment** uses a camera transform fitted by hand (`H` in `src/lib/maps.ts`), accurate to about a tenth of a tile on the three current maps. The map pictures are only 320x180, so they look soft.
- **Map and operator data** are generated files: `src/data/maps.json` (from `scripts/build-maps.mjs`) and `src/data/operators.json` (from `scripts/build-operators.mjs`). Re-run the scripts to refresh them.
- **Local storage keys** are versioned (`nsolve:solutions`, `nsolve:characters-v2`, `nsolve:farms`). Changing a saved data shape means bumping the key or writing a migration, or old browsers will show stale data.
- **PaySense is the style reference.** The look (Nunito font, chunky offset shadows, collapsible sidebar) was copied from `Project PaySense`, with the banana theme swapped for gray (`ash`) and red (`ember`) in `src/app/styles.css`.
- **Commands:** `pnpm install`, `pnpm dev` (http://localhost:3000), `pnpm build`.

## Questions for the owner
- The preview used to overlap waves. Each group of enemies now starts after the previous one has finished spawning, and each wave after the previous is cleared. Does that match what you see in the game?
- Penguin Statistics data is non-commercial only (CC BY-NC 4.0). Is that acceptable for this project?
- Can you record a few real runs of 0-1, 0-2 and 1-7 (operators, levels, tiles, timings, life lost)? Without them the simulator cannot be checked.
- Is `moveSpeed 1.0 = 1 tile per second` right? The preview has assumed it from the start; if the real game is slower, results will be too pessimistic. Check against a recording.
- For "Solve with AI": which LLM provider, and who provides and pays for the API key?
