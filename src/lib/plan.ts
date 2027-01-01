import type { Unit } from "./combat.ts"
import { statsAt, type Operator } from "./stats.ts"
import type { Character, Placement } from "./types.ts"

/** A placement as the simulator sees it: the character's stats at their elite and level. */
export function toUnit(p: Placement, ch: Character, op: Operator): Unit {
  const { stats, range } = statsAt(op, ch.elite, ch.level, ch)
  return { id: p.id, row: p.row, col: p.col, dir: p.dir, t: p.t, retreat: p.retreat, position: op.position, attack: op.attack, targets: op.targets, airFirst: op.airFirst, range, stats }
}
