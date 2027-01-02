// One-off: turns real Arknights stage files into the compact src/data/maps.json the app reads.
// Run with: node scripts/build-maps.mjs
// Source: Kengxxiao/ArknightsGameData_YoStar (English). Re-run to refresh the data.
import { writeFileSync } from "node:fs"
import { resolveWaits } from "./fragment-waits.mjs"

const BASE = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata"
// Only levels whose mechanics the app handles. Left out for now: fences, operators or
// cards placed by the stage, and teleports.
const STAGES = [
  "main_00-01", "main_00-02", "main_00-03", "main_00-04", "main_00-05", "main_00-06", "main_00-07", "main_00-08",
  "main_00-09", "main_00-10", "main_00-11",
  "main_01-01", "main_01-04", "main_01-05", "main_01-07", "main_01-09", "main_01-10",
  "main_02-01", "main_02-02", "main_02-04", "main_02-06", "main_04-02", "main_04-08",
]
const UNTIL = "WAIT_CURRENT_FRAGMENT_TIME"
const CHECKPOINTS = ["MOVE", "WAIT_FOR_SECONDS", UNTIL]

const get = async (p) => {
  const r = await fetch(`${BASE}/${p}`)
  if (!r.ok) throw new Error(`${p}: HTTP ${r.status}`)
  return r.json()
}

const [stageTable, handbook, enemyDb] = await Promise.all([
  get("excel/stage_table.json"),
  get("excel/enemy_handbook_table.json"),
  get("levels/enemydata/enemy_database.json"),
])
const dbById = Object.fromEntries(enemyDb.enemies.map((e) => [e.Key, e.Value]))
// Higher enemy levels only define what differs from level 0, and a stage can override both.
const enemyInfo = (ref) => {
  const levels = dbById[ref.id] ?? []
  const layers = [ref.overwrittenData, levels.find((l) => l.level === (ref.level ?? 0))?.enemyData, levels[0]?.enemyData]
  const pick = (get, fallback) => {
    for (const layer of layers) {
      const v = layer && get(layer)
      if (v?.m_defined) return v.m_value
    }
    return fallback
  }
  const attr = (key, fallback) => pick((l) => l.attributes?.[key], fallback)
  return {
    name: handbook.enemyData?.[ref.id]?.name ?? ref.id,
    speed: attr("moveSpeed", 1),
    flying: pick((l) => l.motion, "WALK") === "FLY",
    hp: attr("maxHp", 1),
    atk: attr("atk", 0),
    def: attr("def", 0),
    res: attr("magicResistance", 0),
    interval: attr("baseAttackTime", 1),
    weight: attr("massLevel", 0),
    lifeCost: pick((l) => l.lifePointReduce, 1),
    range: pick((l) => l.rangeRadius, 0),
    arts: handbook.enemyData?.[ref.id]?.damageType?.includes("MAGIC") ?? false,
    applyWay: pick((l) => l.applyWay, "MELEE"),
  }
}

const maps = []
for (const id of STAGES) {
  const lvl = await get(`levels/obt/main/level_${id}.json`)
  const st = Object.values(stageTable.stages).find((s) => s.levelId?.toLowerCase().endsWith(`level_${id}`.toLowerCase()) || s.stageId === id)
  const { map, tiles } = lvl.mapData
  const H = map.length, W = map[0].length
  // array row 0 is the top of the screen; route positions count rows from the bottom.
  const toArr = (p) => [H - 1 - p.row, p.col]
  const passable = (t) => t.passableMask !== "FLY_ONLY" && t.tileKey !== "tile_hole" && t.tileKey !== "tile_forbidden" && t.tileKey !== "tile_wall"
  const kind = (t) => {
    if (t.tileKey === "tile_start") return "s"
    if (t.tileKey === "tile_end") return "e"
    if (t.buildableType === "MELEE") return "m"
    if (t.buildableType === "RANGED") return "r"
    if (t.buildableType === "ALL") return "a"
    return passable(t) ? "p" : "x"
  }
  const grid = map.map((row) => row.map((i) => kind(tiles[i])).join(""))
  const walk = (c) => "smepa".includes(grid[c[0]][c[1]])

  const bfs = (a, b) => {
    const key = (c) => c[0] * W + c[1]
    const prev = new Map([[key(a), null]])
    const q = [a]
    while (q.length) {
      const c = q.shift()
      if (c[0] === b[0] && c[1] === b[1]) break
      for (const [dr, dc] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const n = [c[0] + dr, c[1] + dc]
        if (n[0] < 0 || n[1] < 0 || n[0] >= H || n[1] >= W || prev.has(key(n)) || !walk(n)) continue
        prev.set(key(n), c)
        q.push(n)
      }
    }
    if (!prev.has(key(b))) return [a, b]
    const out = []
    for (let c = b; c; c = prev.get(key(c))) out.unshift(c)
    return out
  }

  const routes = lvl.routes.map((r) => {
    const start = toArr(r.startPosition), end = toArr(r.endPosition)
    const stops = [start]
    const waits = []
    for (const cp of r.checkpoints ?? []) {
      if (cp.type === "MOVE") stops.push(toArr(cp.position))
      else if (cp.type === "WAIT_FOR_SECONDS" && cp.time > 0) waits.push([stops.length - 1, cp.time])
      else if (cp.type === UNTIL) waits.push([stops.length - 1, cp.time, true])
    }
    stops.push(end)
    const flying = r.motionMode === "FLY"
    // remember where each stop lands in the path, since a route can cross a tile twice
    const path = [stops[0]], stopIdx = [0]
    for (let i = 0; i + 1 < stops.length; i++) {
      path.push(...(flying ? [stops[i + 1]] : bfs(stops[i], stops[i + 1]).slice(1)))
      stopIdx.push(path.length - 1)
    }
    return { flying, path, waits: waits.map(([si, t, until]) => [stopIdx[si], t, until]), used: r.motionMode !== "E_NUM" }
  })

  const enemies = lvl.enemyDbRefs.map((ref) => ({ id: ref.id, ...enemyInfo(ref) }))
  const enemyIdx = Object.fromEntries(enemies.map((e, i) => [e.id, i]))
  // Fragments run one after another: the next one's delay starts after the last spawn.
  // A wave also waits for the previous wave's enemies to be gone, so its time here is
  // the earliest possible one and the simulator works out the real one.
  const spawns = [], waves = []
  let clock = 0
  for (const w of lvl.waves) {
    const pre = w.preDelay + (waves.length ? lvl.waves[waves.length - 1].postDelay : 0)
    let time = clock + pre
    const wave = waves.length
    waves.push({ pre: +pre.toFixed(2), start: +time.toFixed(2) })
    for (const f of w.fragments) {
      time += f.preDelay
      let end = time
      for (const a of f.actions) {
        if (a.actionType !== "SPAWN" || !routes[a.routeIndex]?.used) continue
        for (let i = 0; i < a.count; i++) {
          const at = time + a.preDelay + i * a.interval
          end = Math.max(end, at)
          spawns.push({ t: +at.toFixed(2), e: enemyIdx[a.key], r: a.routeIndex, w: wave, f: time })
        }
      }
      time = end
    }
    clock = time
  }
  for (const i of new Set(spawns.map((s) => s.r))) {
    for (const cp of lvl.routes[i].checkpoints ?? []) {
      if (!CHECKPOINTS.includes(cp.type)) throw new Error(`${id}: route ${i} needs ${cp.type}, which is not supported`)
    }
  }
  // "Wait until fragment time" depends on when the enemy gets there, so it is turned into
  // a plain wait here, with a copy of the route for each different length. An enemy that
  // is blocked on the way still waits the full time, which is a simplification.
  const variants = new Map()
  for (const s of spawns) {
    const route = routes[s.r], fragmentStart = s.f
    delete s.f
    if (!route.waits.some((w) => w[2])) continue
    const waits = resolveWaits(route, enemies[s.e].speed || 1, s.t, fragmentStart)
    const key = `${s.r} ${JSON.stringify(waits)}`
    if (!variants.has(key)) variants.set(key, routes.push({ ...route, waits }) - 1)
    s.r = variants.get(key)
  }
  spawns.sort((x, y) => x.t - y.t)
  const usedRoutes = new Set(spawns.map((s) => s.r))
  maps.push({
    id,
    code: st?.code ?? id.replace("main_", ""),
    name: st?.name ?? id,
    rows: H, cols: W, grid,
    life: lvl.options.maxLifePoint, cost: lvl.options.initialCost, maxCost: lvl.options.maxCost, costTime: lvl.options.costIncreaseTime, limit: lvl.options.characterLimit,
    enemies,
    routes: routes.map((r, i) => (usedRoutes.has(i) ? { flying: r.flying, path: r.path, waits: r.waits.map(([idx, t]) => [idx, t]) } : null)),
    waves,
    spawns,
  })
  console.log(id, maps.at(-1).code, maps.at(-1).name, `${W}x${H}`, "spawns", spawns.length, "routes used", usedRoutes.size, "flying", routes.filter((r, i) => usedRoutes.has(i) && r.flying).length, "waits", routes.filter((r, i) => usedRoutes.has(i) && r.waits.length).length)
}

writeFileSync(new URL("../src/data/maps.json", import.meta.url), JSON.stringify({ source: "Kengxxiao/ArknightsGameData_YoStar (en_US)", maps }))
console.log("wrote src/data/maps.json")
