// The cheapest way, in sanity, to get a list of materials: a linear programme
// over stage drop rates and crafting recipes. No AI: every number is either
// given or computed. Pure, so tests can load it.

export type Recipe = { count: number; costs: [string, number][] }
export type Stage = { id: string; code: string; ap: number; drops: Record<string, number> }

export type FarmingPlan = {
  sanity: number
  runs: { id: string; code: string; runs: number; ap: number }[]
  crafts: Record<string, number>
  /** Needed items that no listed stage or recipe can produce. */
  unavailable: string[]
}

const EPS = 1e-9

/**
 * Maximises b·u subject to A u <= c, u >= 0, where every c >= 0, so u = 0 is a
 * valid start and no first phase is needed. Returns the prices of the
 * constraints, which are the solution of the minimisation we actually want.
 * Bland's rule stops it cycling.
 */
export function simplexPrices(A: number[][], c: number[], b: number[]) {
  const m = A.length, n = b.length
  const T = A.map((row, i) => [...row, ...Array.from({ length: m }, (_, k) => (k === i ? 1 : 0)), c[i]])
  const z = [...b.map((v) => 0 - v), ...new Array(m + 1).fill(0)]
  const basis = A.map((_, i) => n + i) // which variable each row currently holds
  for (let iter = 0; iter < 20000; iter++) {
    const col = z.findIndex((v, j) => j < n + m && v < -EPS)
    if (col < 0) return z.slice(n, n + m).map((v) => Math.max(0, v))
    let row = -1, best = Infinity
    for (let i = 0; i < m; i++) {
      if (T[i][col] <= EPS) continue
      const ratio = T[i][n + m] / T[i][col]
      if (ratio < best - EPS || (ratio < best + EPS && basis[i] < basis[row])) { best = ratio; row = i }
    }
    if (row < 0) throw new Error("No way to get some of these items.")
    basis[row] = col
    const p = T[row][col]
    T[row] = T[row].map((v) => v / p)
    for (const r of [...T, z]) {
      if (r === T[row] || Math.abs(r[col]) < EPS) continue
      const f = r[col]
      for (let j = 0; j < r.length; j++) r[j] -= f * T[row][j]
    }
  }
  throw new Error("The calculation did not finish.")
}

export function planFarming(
  need: Record<string, number>, owned: Record<string, number>, stages: Stage[], recipes: Record<string, Recipe>,
): FarmingPlan {
  // what can be produced at all
  const can = new Set(stages.flatMap((s) => Object.keys(s.drops).filter((i) => s.drops[i] > 0)))
  for (let grew = true; grew; ) {
    grew = false
    for (const [id, r] of Object.entries(recipes)) {
      if (!can.has(id) && r.costs.every(([c]) => can.has(c))) { can.add(id); grew = true }
    }
  }
  const crafted = Object.entries(recipes)
  const items = [...new Set([...Object.keys(need), ...crafted.flatMap(([id, r]) => [id, ...r.costs.map(([c]) => c)])])]
  const b = items.map((i) => (need[i] ?? 0) - (owned[i] ?? 0))
  if (b.every((v) => v <= 0)) return { sanity: 0, runs: [], crafts: {}, unavailable: [] }
  // Things nothing produces get a very expensive stand-in, so the sum can always be
  // solved: owned stock is used first, and whatever is "bought" is really missing.
  const stuck = items.filter((i) => !can.has(i))

  // one row per way of getting things: running a stage, or crafting once
  const A = [
    ...stages.map((s) => items.map((i) => s.drops[i] ?? 0)),
    ...crafted.map(([id, r]) => items.map((i) => (i === id ? r.count : 0) - r.costs.reduce((a, [c, n]) => a + (c === i ? n : 0), 0))),
    ...stuck.map((id) => items.map((i) => (i === id ? 1 : 0))),
  ]
  // crafting costs a tiny amount, so nothing is crafted without a reason
  const c = [...stages.map((s) => s.ap), ...crafted.map(() => 1e-4), ...stuck.map(() => 1e6)]
  const x = simplexPrices(A, c, b)

  const times = crafted.map((_, k) => Math.ceil(x[stages.length + k] - 1e-6))
  // Whole crafts use a little more than the fractions did, so work out the runs
  // again for what these crafts really need.
  const short = () => items.map((_, n) => b[n] - crafted.reduce((a, _r, k) => a + times[k] * A[stages.length + k][n], 0))
  const dropped = new Set(stages.flatMap((s) => Object.keys(s.drops)))
  // something that only crafting gives may now need another craft, and so on down
  for (let pass = 0; pass <= crafted.length; pass++) {
    const left = short()
    const k = crafted.findIndex(([id, r]) => !dropped.has(id) && left[items.indexOf(id)] > 1e-6 && r.costs.every(([c]) => can.has(c)))
    if (k < 0) break
    times[k] += Math.ceil(left[items.indexOf(crafted[k][0])] / crafted[k][1].count - 1e-6)
  }
  const missing = items.filter((i) => !dropped.has(i))
  const y = simplexPrices(
    [...stages.map((_, k) => A[k]), ...missing.map((id) => items.map((i) => (i === id ? 1 : 0)))],
    [...stages.map((s) => s.ap), ...missing.map(() => 1e6)],
    short(),
  )

  const runs = stages
    .map((s, k) => ({ id: s.id, code: s.code, runs: Math.ceil(y[k] - 1e-6), ap: s.ap }))
    .filter((r) => r.runs > 0)
    .sort((p, q) => q.runs * q.ap - p.runs * p.ap)
  const crafts = Object.fromEntries(crafted.flatMap(([id], k) => (times[k] > 0 ? [[id, times[k]]] : [])))
  const unavailable = missing.filter((_, k) => y[stages.length + k] > 1e-6)
  return { sanity: runs.reduce((a, r) => a + r.runs * r.ap, 0), runs, crafts, unavailable }
}

/** Turns the drop matrix from Penguin Statistics into drop rates per stage. */
export function toStages(
  matrix: { stageId: string; itemId: string; times: number; quantity: number }[],
  stageInfo: Record<string, { code: string; ap: number }>,
  minSamples = 100,
): Stage[] {
  const out = new Map<string, Stage>()
  for (const row of matrix) {
    const info = Object.hasOwn(stageInfo, row.stageId) ? stageInfo[row.stageId] : undefined
    // small samples give wild rates, which the optimiser would happily exploit
    if (!info || !(row.times >= minSamples) || !(row.quantity > 0)) continue
    if (!out.has(row.stageId)) out.set(row.stageId, { id: row.stageId, code: info.code, ap: info.ap, drops: {} })
    out.get(row.stageId)!.drops[row.itemId] = row.quantity / row.times
  }
  return [...out.values()]
}

export const EXP = "EXP"

/** Counts Battle Record drops as EXP, using how much each record gives. */
export function withExp(stages: Stage[], records: Record<string, number>): Stage[] {
  return stages.map((s) => {
    const exp = Object.entries(records).reduce((a, [id, gain]) => a + (s.drops[id] ?? 0) * gain, 0)
    return exp ? { ...s, drops: { ...s.drops, [EXP]: exp } } : s
  })
}
