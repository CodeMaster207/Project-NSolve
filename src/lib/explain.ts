// Turns a simulation into plain sentences. Everything comes from the simulator's
// own numbers; nothing is guessed.

import type { SimResult, Unit } from "./combat.ts"

const n = (v: number, word: string) => `${Math.round(v)} ${word}${Math.round(v) === 1 ? "" : "s"}`

/** One sentence for each unit, saying where it stood and what it did. */
export function explain(result: SimResult, units: Unit[], name: (unit: Unit) => string) {
  return units.map((u) => {
    const who = `${name(u)} (row ${u.row + 1}, col ${u.col + 1})`
    const tot = result.totals[u.id]
    if (!tot) return `${who} never got onto the map.`
    const did: string[] = []
    if (tot.blocked) did.push(`blocked ${n(tot.blocked, "enemy").replace("enemys", "enemies")}`)
    if (tot.damage) did.push(`dealt ${Math.round(tot.damage)} damage and finished off ${tot.kills}`)
    if (tot.healed) did.push(`healed ${Math.round(tot.healed)} HP`)
    const end = result.downed.includes(u.id)
      ? " Was defeated."
      : result.events.some((e) => e.type === "retreat" && e.unit === u.id && e.t <= result.time) ? " Was retreated." : ""
    return `${who} ${did.length ? did.join(", ") : "never had anything to do"}.${end}`
  })
}
