# NSolve

A web app dedicated to video game research.

> **Status:** Early development. The front-end for the Arknights and Minecraft screens works and saves to your browser's local storage. A first combat simulator and a search-based solver are in. AI, the API, sign-in and a database are not built yet.

## Overview

NSolve is a hub for working out, recording and verifying game strategies. Each supported game gets its own section in the navigation bar, and AI assistance is built into the main workflows.

Planned games:

- **Arknights**: level placement solutions and character data
- **Minecraft**: farm tracking and simulation

## Planned features

### Arknights

#### Level Placement (Selection)
- Searchable list of levels with the number of solutions and a Solved/Unsolved status.
- Map preview with the enemy routes drawn on it, plus each level's deployment limit and life points.
- Add a new solution, or edit an existing one (result, challenge mode, date modified, time elapsed).

**Working maps** (real stage layouts from the game data): 23 levels from episodes 0, 1, 2 and 4.

Solutions can be renamed, duplicated, deleted, and exported to or imported from a file.

#### Level Placement (Edit)
- Map View with real tiles, enemy entrances, the base and enemy routes. Details View lists your deployments and the enemy wave schedule.
- Playback: play, pause, restart and 1x/2x/4x speed. Enemies appear and walk their routes on the real wave timing.
- Deploy squad members onto the map at the current playhead time, by clicking or by dragging. Drag a character from the list into the squad, or straight onto a map tile (they join the squad automatically). Melee classes go on ground tiles and ranged classes on high ground. Click a deployed character to turn them.
- Timeline with deployment markers and From/To sliders to trim the section you keep.
- Squad management: current squad, support unit, owned characters and all characters, with search.
- **Solve with AI** (not built yet).

- **Simulated result**: operators block, attack and heal, and the level is judged cleared or failed.
- **Search for a plan**: tries placements of your owned characters and keeps the best one, in a background worker. No AI involved.
- Retreat operators, see attack ranges, timeline marks for leaks and defeats, and a plain summary of what each operator did.

> The simulation is an estimate: no skills, talents, module effects or redeploying, and it has not been checked against the real game. Enemy speeds are the game's raw values and are approximate in tiles per second.

#### Character Info
- Searchable, class-filterable character list (for example Defender, Healer).
- Detail panel with stats, elite rank and level (1-50), plus the source website of the data.
- Level Edit uses this data by default.
- Add characters manually, or drop a screenshot to add them automatically with AI.

#### Resources
- Totals the LMD, EXP and materials to raise operators (elite, level, skills, masteries, modules), minus what you own, optionally broken down by crafting recipes.
- Farming plan: the stages that cover the missing materials and EXP for the least sanity. Drop rates come from [Penguin Statistics](https://penguin-stats.io) (CC BY-NC 4.0, non-commercial use only) and are fetched when you ask, not stored here.

### Minecraft Farm Simulator
- List of farms (iron, trident, gold, storage, AFK spot) with coordinates.
- Per-farm details: flow rate (for example 3 iron ingots per minute), seed, version (for example Bedrock 1.21), chunks occupied and verification status.
- Map View and Grid View, with an optional user-uploaded picture of each farm.
- **Simulate with AI** to verify a farm's status, or verify it manually.
- Drop a world folder to check the flow rate of every farm at once.

### Shared
- Navigation bar: game sections, Account Details, AI Integration and API Integration.
- Google sign-in and profile picture.

## Design drafts

The wireframes live in [`Drafts/Project NSolve.drawio`](Drafts/Project%20NSolve.drawio) and can be opened with [draw.io](https://www.drawio.com/). The file has six pages:

| Page | Contents |
|---|---|
| Blueprint | Overview of the Arknights screens and navigation |
| Navigation Bar | Game sections and account/integration links |
| Arknight Level (Selection) | Level list and solution preview |
| Arknight Level (Edit) | Timeline, squad and AI solve |
| Arknight Character Info | Character list, stats and AI screenshot import |
| Minecraft Farm Simulator | Farm list, details and verification |

## Tech stack

Next.js (App Router), React, TypeScript and Tailwind CSS v4, with the Nunito font. The look is a gray theme with red primary buttons. Theme tokens (`ash` for grays, `ember` for red) live in [`src/app/styles.css`](src/app/styles.css).

## Game images

Operator avatars, enemy icons and the map pictures are the game's own images, loaded at runtime from the community repo [yuanyan3060/ArknightsGameResource](https://github.com/yuanyan3060/ArknightsGameResource). Class icons come from [Aceship/Arknight-Images](https://github.com/Aceship/Arknight-Images) (see [`src/lib/assets.ts`](src/lib/assets.ts)). They are not copied into this project and belong to Hypergryph/Yostar. If an image fails to load, the app falls back to drawn shapes and initials.

The map pictures are angled 320x180 renders, so the tile grid is projected onto them with a fitted camera transform ([`src/lib/maps.ts`](src/lib/maps.ts)). It was fitted on three maps and checked by eye on all 23. Each new map should be checked by eye.

## Map data

Tile layouts, routes and waves come from the [ArknightsGameData](https://github.com/Kengxxiao/ArknightsGameData_YoStar) repository (English). [`scripts/build-maps.mjs`](scripts/build-maps.mjs) downloads the stage files and writes the compact [`src/data/maps.json`](src/data/maps.json) that the app reads. [`scripts/build-operators.mjs`](scripts/build-operators.mjs) does the same for the operators (`src/data/operators.json`: name, class, rarity, stats and attack ranges). To add a level, add its id (for example `main_02-01`) to `STAGES` in the script and run `node scripts/build-maps.mjs`.

Levels with teleporting enemies or special mechanics (for example `R8-3`) need extra handling before they can be added.

## Getting started

Requires Node.js and pnpm.

```bash
pnpm install
pnpm dev      # http://localhost:3000
pnpm build    # production build
pnpm test     # simulator and solver tests (Node 22.18 or newer)
```

## Roadmap

- [x] Choose a tech stack
- [x] Shared shell: collapsible sidebar navigation
- [x] Arknights Character Info
- [x] Arknights Level Placement (Selection and Edit)
- [x] Minecraft Farm Simulator
- [ ] Google sign-in and Account Details
- [ ] Database (data currently lives in browser local storage)
- [ ] AI integration (Solve with AI, screenshot import, farm simulation)
- [ ] API integration

## License

Not yet specified.
