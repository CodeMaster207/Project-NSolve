// The material calculator: plain arithmetic on the game's tables, no AI.
// Pure, so tests can load it without a bundler.

export type Cost = [itemId: string, count: number]

export type OperatorCosts = {
  maxLevel: number[]
  elite: { lmd: number; items: Cost[] }[]
  skill: Cost[][]
  mastery: { name: string; levels: Cost[][] }[]
  modules: { name: string; stages: Cost[][] }[]
}

export type MaterialData = {
  exp: number[][]
  levelLmd: number[][]
  items: Record<string, { name: string; icon: string; tier: number; sort: number }>
  recipes: Record<string, { count: number; gold: number; costs: Cost[] }>
  operators: Record<string, OperatorCosts>
}

/** How far an operator has been raised. Mastery and module stages are 0 to 3. */
export type Progress = { elite: number; level: number; skill: number; mastery: number[]; modules: number[] }
export type Goal = { id: string; gameId: string; from: Progress; to: Progress }
export type Totals = { lmd: number; exp: number; items: Record<string, number> }

export const LMD = "4001"
export const emptyProgress = (): Progress => ({ elite: 0, level: 1, skill: 1, mastery: [], modules: [] })

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, Math.floor(v) || 0))

function add(t: Totals, costs: Cost[]) {
  for (const [id, n] of costs) {
    if (id === LMD) t.lmd += n
    else t.items[id] = (t.items[id] ?? 0) + n
  }
}

/** Everything needed to take one operator from `from` to `to`. Going backwards costs nothing. */
export function goalCost(data: MaterialData, goal: Goal, into: Totals = { lmd: 0, exp: 0, items: {} }) {
  const op = data.operators[goal.gameId]
  if (!op) return into
  const { from, to } = goal
  const top = op.maxLevel.length - 1
  const startElite = clamp(from.elite, 0, top)
  // a target below the current rank needs no levelling at all
  const endElite = clamp(to.elite, 0, top)
  for (let e = startElite; e <= endElite; e++) {
    const first = e === startElite ? clamp(from.level, 1, op.maxLevel[e]) : 1
    // promoting needs the previous rank at its maximum level
    const last = e === endElite ? clamp(to.level, 1, op.maxLevel[e]) : op.maxLevel[e]
    for (let lv = first; lv < last; lv++) {
      into.exp += data.exp[e][lv - 1]
      into.lmd += data.levelLmd[e][lv - 1]
    }
    if (e < endElite) {
      into.lmd += op.elite[e].lmd
      add(into, op.elite[e].items)
    }
  }
  const skillTop = op.skill.length + 1
  for (let s = clamp(from.skill, 1, skillTop); s < clamp(to.skill, 1, skillTop); s++) add(into, op.skill[s - 1])
  op.mastery.forEach((m, i) => {
    for (let s = clamp(from.mastery[i] ?? 0, 0, 3); s < clamp(to.mastery[i] ?? 0, 0, m.levels.length); s++) add(into, m.levels[s])
  })
  op.modules.forEach((m, i) => {
    for (let s = clamp(from.modules[i] ?? 0, 0, 3); s < clamp(to.modules[i] ?? 0, 0, m.stages.length); s++) add(into, m.stages[s])
  })
  return into
}

export const totalCost = (data: MaterialData, goals: Goal[]) =>
  goals.reduce((t, g) => goalCost(data, g, t), { lmd: 0, exp: 0, items: {} } as Totals)

/** Items still missing after using what is owned. */
export function shortfall(need: Record<string, number>, owned: Record<string, number>) {
  return Object.fromEntries(Object.entries(need).flatMap(([id, n]) => {
    const left = n - (owned[id] ?? 0)
    return left > 0 ? [[id, left]] : []
  }))
}

/**
 * Breaks the list down through the workshop recipes: owned items are used at
 * every tier, and whatever is still missing is crafted, down to materials that
 * have no recipe. Returns those, plus the LMD spent crafting.
 */
export function craftBreakdown(data: MaterialData, need: Record<string, number>, owned: Record<string, number>) {
  // An item's depth is one more than its deepest ingredient, so handling the
  // deepest first means all demand for an item is known before it is expanded.
  const memo = new Map<string, number>()
  const depth = (id: string): number => {
    if (!memo.has(id)) memo.set(id, data.recipes[id] ? 1 + Math.max(...data.recipes[id].costs.map(([c]) => depth(c))) : 0)
    return memo.get(id)!
  }
  const demand = new Map(Object.entries(need))
  const raw: Record<string, number> = {}
  let lmd = 0
  while (demand.size) {
    const id = [...demand.keys()].reduce((a, b) => (depth(b) > depth(a) ? b : a))
    const missing = demand.get(id)! - (owned[id] ?? 0)
    demand.delete(id)
    if (missing <= 0) continue
    const recipe = data.recipes[id]
    if (!recipe) {
      raw[id] = missing
      continue
    }
    const crafts = Math.ceil(missing / recipe.count)
    lmd += crafts * recipe.gold
    for (const [c, n] of recipe.costs) demand.set(c, (demand.get(c) ?? 0) + n * crafts)
  }
  return { raw, lmd }
}
