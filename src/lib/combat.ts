// The combat simulator: pure, deterministic, no UI. The solver and the edit page
// both ask it whether a plan clears a level.
//
// Modelled: DP and deployment limit, retreating (refunds half the DP cost), blocking, operator and enemy attacks,
// physical/arts damage, healing, life points, and the simpler traits (hitting
// every blocked enemy or all in range, healing several, preferring flyers).
// Not modelled yet: skills, talents, trust, redeploying, splash or chain
// attacks, attack wind-up. Treat results as estimates.

import type { GameMap } from "./maps.ts"
import { enemyAt, travelTime } from "./sim.ts"
import type { Operator, Stats } from "./stats.ts"
import type { Placement } from "./types.ts"

export type Dir = Placement["dir"]

export type Unit = {
  /** Placement id. */
  id: string
  row: number
  col: number
  dir: Dir
  /** Earliest time to deploy. The unit waits longer if there is not enough DP. */
  t: number
  /** Time to retreat, if the plan does. */
  retreat?: number
  position: Operator["position"]
  attack: Operator["attack"]
  range: [number, number][]
  stats: Stats
  targets?: Operator["targets"]
  airFirst?: boolean
}

export type Frame = {
  t: number
  dp: number
  life: number
  /** Enemies on the map: spawn index, tile position and remaining HP (0 to 1). */
  enemies: { i: number; row: number; col: number; hp: number }[]
  /** Deployed units that are still standing. */
  units: { id: string; hp: number }[]
}

/** Something worth marking on the timeline. */
export type SimEvent =
  | { t: number; type: "deploy" | "down" | "retreat"; unit: string }
  | { t: number; type: "leak"; spawn: number }

/** What one unit did over the whole run. */
export type UnitTotals = { kills: number; damage: number; healed: number; blocked: number }

export type SimResult = {
  cleared: boolean
  life: number
  lifeLost: number
  /** Seconds until the level was decided. */
  time: number
  /** Where the recording stops. Later than `time` if it plays on after a defeat. */
  end: number
  dpLeft: number
  kills: number
  leaked: number
  /** Placement ids of units that were defeated. */
  downed: string[]
  /** When each unit actually got onto the map, by placement id. */
  deployedAt: Record<string, number>
  /** When each enemy actually appeared, by spawn index. */
  spawnedAt: number[]
  events: SimEvent[]
  totals: Record<string, UnitTotals>
  frames: Frame[]
}

const TICK = 1 / 30
const FRAME_EVERY = 3 // ticks, so 10 frames a second
const EPS = 1e-9

/** Range offsets are for facing right; turn them to the unit's direction. */
export function rotate([r, c]: [number, number], dir: Dir): [number, number] {
  if (dir === "D") return [c, 0 - r]
  if (dir === "L") return [0 - r, 0 - c]
  if (dir === "U") return [0 - c, r]
  return [r, c]
}

export function damage(atk: number, type: "physical" | "arts", def: number, res: number) {
  const dealt = type === "arts" ? atk * (1 - res / 100) : atk - def
  return Math.max(dealt, atk * 0.05) // the game always lets 5% through
}

type LiveUnit = Unit & { hp: number; cooldown: number; tiles: Set<string>; order: number }
type LiveEnemy = { i: number; walked: number; total: number; row: number; col: number; hp: number; cooldown: number; blocker: LiveUnit | null }

export function simulate(map: GameMap, plan: Unit[], opts: { record?: boolean } = {}): SimResult {
  const pending = [...plan].sort((a, b) => a.t - b.t)
  const units: LiveUnit[] = []
  let enemies: LiveEnemy[] = []
  const frames: Frame[] = []
  const downed: string[] = []
  const deployedAt: Record<string, number> = {}
  const events: SimEvent[] = []
  const totals: Record<string, UnitTotals> = {}
  let dp = map.cost, dpTimer = 0, life = map.life, kills = 0, leaked = 0, nextSpawn = 0, order = 0, t = 0
  // The running wave, and how much later than its earliest time it started.
  let wave = 0, delay = 0, waveDue = true
  const spawnedAt: number[] = []
  // A stalemate (nobody can die) would never end, so give up eventually.
  const limit = Math.max(0, ...map.spawns.map((s, i) => s.t + travelTime(map, i))) + 600

  // The outcome at the moment of defeat, if the recording then plays on.
  let defeat: Pick<SimResult, "time" | "dpLeft" | "kills" | "leaked" | "downed" | "totals"> | undefined
  const outcome = () => ({
    time: t, dpLeft: dp, kills, leaked, downed: [...downed],
    totals: Object.fromEntries(Object.entries(totals).map(([id, v]) => [id, { ...v }])),
  })

  for (let tick = 0; ; tick++) {
    t = tick * TICK

    dpTimer += tick ? TICK : 0
    while (dpTimer >= map.costTime - EPS) {
      dpTimer -= map.costTime
      dp = Math.min(map.maxCost, dp + 1)
    }

    // retreats happen first, so the tile and the refund are usable straight away
    for (let k = units.length - 1; k >= 0; k--) {
      const u = units[k]
      if (u.retreat === undefined || u.retreat > t + EPS) continue
      dp = Math.min(map.maxCost, dp + Math.floor(u.stats.cost / 2))
      events.push({ t, type: "retreat", unit: u.id })
      for (const en of enemies) if (en.blocker === u) en.blocker = null
      units.splice(k, 1)
    }

    for (let k = 0; k < pending.length; k++) {
      const p = pending[k]
      // a unit whose retreat time has already passed is never deployed
      if (p.retreat !== undefined && p.retreat <= t + EPS) continue
      if (p.t > t + EPS || p.stats.cost > dp || units.length >= map.limit) continue
      if (units.some((u) => u.row === p.row && u.col === p.col)) continue
      dp -= p.stats.cost
      deployedAt[p.id] = t
      events.push({ t, type: "deploy", unit: p.id })
      totals[p.id] = { kills: 0, damage: 0, healed: 0, blocked: 0 }
      const tiles = new Set(p.range.map((o) => rotate(o, p.dir)).map(([r, c]) => `${p.row + r},${p.col + c}`))
      units.push({ ...p, hp: p.stats.hp, cooldown: 0, tiles, order: order++ })
      pending.splice(k--, 1)
    }

    // a new wave only starts once the previous one has been dealt with
    const upcoming = map.spawns[nextSpawn]
    if (upcoming && (upcoming.w ?? 0) > wave) {
      if (enemies.length === 0) {
        wave = upcoming.w!
        const { pre, start } = map.waves![wave]
        delay = Math.max(0, t + pre - start)
      }
      waveDue = (upcoming.w ?? 0) === wave
    } else waveDue = true

    while (waveDue && nextSpawn < map.spawns.length && (map.spawns[nextSpawn].w ?? 0) === wave && map.spawns[nextSpawn].t + delay <= t + EPS) {
      const i = nextSpawn++
      spawnedAt[i] = t
      const start = enemyAt(map, i, map.spawns[i].t)
      if (!start) continue
      enemies.push({ i, walked: 0, total: travelTime(map, i), row: start[0], col: start[1], hp: map.enemies[map.spawns[i].e].hp, cooldown: 0, blocker: null })
    }

    // move, block, leak
    enemies = enemies.filter((en) => {
      if (en.blocker) return true
      const info = map.enemies[map.spawns[en.i].e]
      if (!info.flying) {
        const blocker = units.find(
          (u) => "ma".includes(map.grid[u.row]?.[u.col] ?? "x") && Math.hypot(u.row - en.row, u.col - en.col) <= 0.5 &&
            enemies.filter((o) => o.blocker === u).length < u.stats.block,
        )
        if (blocker) {
          en.blocker = blocker
          totals[blocker.id].blocked++
          return true
        }
      }
      en.walked += TICK
      const pos = enemyAt(map, en.i, map.spawns[en.i].t + en.walked)
      if (!pos) {
        leaked++
        events.push({ t, type: "leak", spawn: en.i })
        life -= info.lifeCost
        return false
      }
      en.row = pos[0]
      en.col = pos[1]
      return true
    })

    // operators attack or heal
    for (const u of units) {
      u.cooldown = Math.max(0, u.cooldown - TICK)
      if (u.cooldown > EPS || u.attack === "none") continue
      const count = u.targets === "all" ? Infinity : u.targets === "blocked" ? Math.max(1, u.stats.block) : (u.targets ?? 1)
      if (u.attack === "heal") {
        const hurt = units
          .filter((o) => o.hp > 0 && o.hp < o.stats.hp && u.tiles.has(`${o.row},${o.col}`))
          .sort((a, b) => a.hp / a.stats.hp - b.hp / b.stats.hp)
          .slice(0, count)
        if (!hurt.length) continue
        for (const o of hurt) {
          const amount = Math.min(u.stats.atk, o.stats.hp - o.hp)
          o.hp += amount
          totals[u.id].healed += amount
        }
      } else {
        const inReach: { en: LiveEnemy; score: number }[] = []
        for (const en of enemies) {
          if (en.hp <= 0) continue
          const flying = map.enemies[map.spawns[en.i].e].flying
          if (flying && u.position === "melee") continue
          if (en.blocker !== u && !u.tiles.has(`${Math.round(en.row)},${Math.round(en.col)}`)) continue
          // own blocked enemies first, then (for some) flyers, then whoever is closest to the base
          const score = en.blocker === u ? -1e9 : en.total - en.walked - (u.airFirst && flying ? 1e6 : 0)
          inReach.push({ en, score })
        }
        if (!inReach.length) continue
        inReach.sort((a, b) => a.score - b.score)
        for (const { en } of inReach.slice(0, count)) {
          const info = map.enemies[map.spawns[en.i].e]
          const dealt = Math.min(en.hp, damage(u.stats.atk, u.attack, info.def, info.res))
          en.hp -= dealt
          totals[u.id].damage += dealt
          if (en.hp <= 0) totals[u.id].kills++
        }
      }
      u.cooldown = u.stats.interval
    }
    enemies = enemies.filter((en) => {
      if (en.hp > 0) return true
      kills++
      return false
    })

    // enemies attack
    for (const en of enemies) {
      const info = map.enemies[map.spawns[en.i].e]
      en.cooldown = Math.max(0, en.cooldown - TICK)
      if (en.cooldown > EPS || info.atk <= 0 || info.applyWay === "NONE") continue
      let target = en.blocker && en.blocker.hp > 0 ? en.blocker : undefined
      if (!target && info.range > 0) {
        // ranged enemies go for the most recently deployed operator they can reach
        target = units
          .filter((u) => u.hp > 0 && Math.hypot(u.row - en.row, u.col - en.col) <= info.range)
          .sort((a, b) => b.order - a.order)[0]
      }
      if (!target) continue
      target.hp -= damage(info.atk, info.arts ? "arts" : "physical", target.stats.def, target.stats.res)
      en.cooldown = info.interval
    }
    for (let k = units.length - 1; k >= 0; k--) {
      const u = units[k]
      if (u.hp > 0) continue
      downed.push(u.id)
      events.push({ t, type: "down", unit: u.id })
      for (const en of enemies) if (en.blocker === u) en.blocker = null
      units.splice(k, 1)
    }

    if (life <= 0) defeat ??= outcome()
    // the solver stops at defeat; a recording carries on so every enemy can be watched
    const done = (defeat !== undefined && !opts.record) || (nextSpawn >= map.spawns.length && enemies.length === 0) || t >= limit
    if (opts.record && (done || tick % FRAME_EVERY === 0)) {
      frames.push({
        t, dp, life: Math.max(0, life),
        enemies: enemies.map((en) => ({ i: en.i, row: en.row, col: en.col, hp: Math.max(0, en.hp / map.enemies[map.spawns[en.i].e].hp) })),
        units: units.map((u) => ({ id: u.id, hp: u.hp / u.stats.hp })),
      })
    }
    if (done) break
  }

  const cleared = life > 0 && nextSpawn >= map.spawns.length && enemies.length === 0
  return { cleared, life: Math.max(0, life), lifeLost: map.life - Math.max(0, life), ...(defeat ?? outcome()), end: t, deployedAt, spawnedAt, events, frames }
}

/** How the game would star this run (challenge mode is not considered). */
export const resultLabel = (r: SimResult) => (!r.cleared ? "Failed" : r.lifeLost === 0 ? "3 star - All clear" : "2 star")

/** The frame showing the state at time t. */
export function frameAt(frames: Frame[], t: number) {
  let lo = 0, hi = frames.length - 1
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1
    if (frames[mid].t <= t + EPS) lo = mid
    else hi = mid - 1
  }
  return frames[lo]
}
