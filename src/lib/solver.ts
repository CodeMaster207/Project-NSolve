// Searches for a plan that clears a level, using the simulator as the only judge.
// Greedy first (add the best single deployment until nothing helps), then random
// changes that are kept when they score at least as well. Seeded, so the same
// input always gives the same answer. Pure code: no UI, no AI, no API.

import { rotate, simulate, type Dir, type SimResult, type Unit } from "./combat.ts"
import type { GameMap } from "./maps.ts"

/** An operator the solver may use, with its stats already resolved. */
export type Candidate = Pick<Unit, "position" | "attack" | "range" | "stats" | "targets" | "airFirst"> & { charId: string }
export type PlannedUnit = Unit & { charId: string }
export type Progress = { tried: number; plan: PlannedUnit[]; result: SimResult; done: boolean }

const DIRS: Dir[] = ["R", "D", "L", "U"]

type Spot = { row: number; col: number; dir: Dir }

/** Tiles and facings where this operator can reach at least one ground route tile. */
export function spotsFor(map: GameMap, c: Candidate): Spot[] {
  const route = new Set(map.routes.flatMap((r) => (r ? r.path.map(([row, col]) => `${row},${col}`) : [])))
  const spots: Spot[] = []
  map.grid.forEach((line, row) =>
    [...line].forEach((tile, col) => {
      const ok = tile === "a" || (tile === "m" && c.position !== "ranged") || (tile === "r" && c.position !== "melee")
      if (!ok) return
      const seen = new Set<string>()
      for (const dir of DIRS) {
        const reach = c.range.map((o) => rotate(o, dir)).map(([r, k]) => `${row + r},${col + k}`)
        const useful = reach.filter((x) => route.has(x)).sort().join(" ")
        // facings that cover the same route tiles are the same choice
        if ((!useful && !route.has(`${row},${col}`)) || seen.has(useful)) continue
        seen.add(useful)
        spots.push({ row, col, dir })
      }
    }),
  )
  return spots
}

export function score(r: SimResult, plan: Unit[]) {
  const dp = plan.reduce((a, u) => a + u.stats.cost, 0)
  // Clear first, then life kept, then kills, then fewer operators and less DP.
  return (r.cleared ? 1e7 : 0) + r.life * 1e4 + r.kills * 100 - r.downed.length * 20 - plan.length * 10 - dp * 0.1
}

/** Small seeded random generator (mulberry32). */
function rng(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let x = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

/** Yields the best plan so far every few simulations; stop reading to cancel. */
export function* solve(
  map: GameMap, roster: Candidate[], opts: { iterations?: number; seed?: number; report?: number } = {},
): Generator<Progress, void> {
  const { iterations = 1500, seed = 1, report = 25 } = opts
  const random = rng(seed)
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)]
  const spots = new Map(roster.map((c) => [c.charId, spotsFor(map, c)]))
  const usable = roster.filter((c) => spots.get(c.charId)!.length > 0)
  const make = (c: Candidate, s: Spot, t = 0): PlannedUnit => ({ ...c, ...s, t, id: c.charId })

  let tried = 0
  let plan: PlannedUnit[] = []
  let result = simulate(map, plan)
  let best = score(result, plan)
  const progress = (done: boolean): Progress => ({ tried, plan, result, done })

  /** Simulates a changed plan and keeps it if it is better (or as good, when allowed). */
  function* attempt(next: PlannedUnit[], keepEqual: boolean) {
    const r = simulate(map, next)
    const s = score(r, next)
    if (s > best || (keepEqual && s === best)) [plan, result, best] = [next, r, s]
    if (++tried % report === 0) yield progress(false)
  }

  // Greedy: grow the squad one best deployment at a time.
  while (plan.length < map.limit) {
    const base = plan
    const before = best
    for (const c of usable) {
      if (base.some((u) => u.charId === c.charId)) continue
      for (const s of spots.get(c.charId)!) {
        if (base.some((u) => u.row === s.row && u.col === s.col)) continue
        yield* attempt([...base, make(c, s)], false)
      }
    }
    if (best === before) break
  }

  // Local search: change one thing (sometimes two) and see if the score holds.
  for (let n = 0; n < iterations && usable.length; n++) {
    let next = plan
    for (let changes = random() < 0.3 ? 2 : 1; changes > 0; changes--) {
      const i = Math.floor(random() * next.length)
      const roll = random()
      if (next.length && roll < 0.15) next = next.filter((_, k) => k !== i)
      else if (next.length && roll < 0.25) next = next.map((u, k) => (k === i ? { ...u, t: Math.floor(random() * 40) } : u))
      else {
        // add an operator, or move one that is already in the plan
        const c = pick(usable)
        const s = pick(spots.get(c.charId)!)
        const rest = next.filter((u) => u.charId !== c.charId && !(u.row === s.row && u.col === s.col))
        if (rest.length >= map.limit) continue
        next = [...rest, make(c, s)]
      }
    }
    if (next !== plan) yield* attempt(next, true)
  }
  yield progress(true)
}
