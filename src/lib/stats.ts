// Pure helpers for operator data. No JSON imports here, so tests can load it directly.

export type Stats = {
  hp: number
  atk: number
  def: number
  /** Arts resistance, in percent. */
  res: number
  /** Deployment cost (DP). */
  cost: number
  block: number
  /** Seconds between attacks. */
  interval: number
  redeploy: number
}

export type Phase = {
  maxLevel: number
  /** [row, col] offsets for an operator facing right, rows counted downwards. */
  range: [number, number][]
  min: Stats
  max: Stats
}

export type Operator = {
  id: string
  name: string
  cls: string
  rarity: number
  position: "melee" | "ranged" | "all"
  attack: "physical" | "arts" | "heal" | "none"
  /** Enemies (or allies, for healers) hit at once. One if absent. */
  targets?: number | "blocked" | "all"
  airFirst?: boolean
  /** Bonus at full trust. */
  trust?: Pick<Stats, "hp" | "atk" | "def" | "res">
  /** Stat changes granted by potential 2, 3, ... in order. */
  potential?: Partial<Record<"hp" | "atk" | "def" | "res" | "cost" | "redeploy" | "attackSpeed", number>>[]
  phases: Phase[]
}

/**
 * Stats at an elite rank and level, interpolated between the game's level 1 and
 * max-level values. Out-of-range input is clamped to what the operator has.
 * Trust (0 to 100%) and potential (1 to 6) add their bonuses. Modules, talents
 * and skills are not included.
 */
export function statsAt(op: Operator, elite: number, level: number, extra: { trust?: number; potential?: number } = {}) {
  const e = Math.max(0, Math.min(elite, op.phases.length - 1))
  const phase = op.phases[e]
  const lv = Math.max(1, Math.min(level, phase.maxLevel))
  const f = phase.maxLevel > 1 ? (lv - 1) / (phase.maxLevel - 1) : 0
  const mix = (k: keyof Stats) => phase.min[k] + (phase.max[k] - phase.min[k]) * f
  const stats: Stats = {
    hp: Math.round(mix("hp")), atk: Math.round(mix("atk")), def: Math.round(mix("def")),
    res: Math.round(mix("res")), cost: Math.round(mix("cost")), block: Math.round(mix("block")),
    interval: mix("interval"), redeploy: Math.round(mix("redeploy")),
  }
  const share = Math.max(0, Math.min(extra.trust ?? 0, 100)) / 100
  for (const k of ["hp", "atk", "def", "res"] as const) stats[k] += Math.round((op.trust?.[k] ?? 0) * share)
  for (const bonus of (op.potential ?? []).slice(0, Math.max(0, (extra.potential ?? 1) - 1))) {
    for (const k of ["hp", "atk", "def", "res", "cost", "redeploy"] as const) stats[k] += bonus[k] ?? 0
    // attack speed is a percentage on top of 100
    if (bonus.attackSpeed) stats.interval *= 100 / (100 + bonus.attackSpeed)
  }
  return { elite: e, level: lv, maxLevel: phase.maxLevel, range: phase.range, stats }
}
