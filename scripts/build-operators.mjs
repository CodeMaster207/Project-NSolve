// One-off: writes src/data/operators.json (id, name, class, rarity, position,
// damage type and per-elite stats with attack range) from the game data.
// Run with: node scripts/build-operators.mjs
import { writeFileSync } from "node:fs"

const SOURCE = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/character_table.json"
const CLASSES = {
  PIONEER: "Vanguard", WARRIOR: "Guard", TANK: "Defender", SNIPER: "Sniper",
  CASTER: "Caster", MEDIC: "Medic", SUPPORT: "Supporter", SPECIAL: "Specialist",
}

const RANGES = SOURCE.replace("character_table", "range_table")
const get = async (url) => {
  const r = await fetch(url)
  if (!r.ok) throw new Error(`${url}: HTTP ${r.status}`)
  return r.json()
}
const [table, ranges] = await Promise.all([get(SOURCE), get(RANGES)])

// The game only says how an operator attacks in the trait text.
const attackType = (c) => {
  const d = (c.description ?? "").replace(/<[^>]*>/g, "") // drop the game's markup
  if (/does not attack/i.test(d)) return "none"
  if (/Arts damage/i.test(d)) return "arts"
  if (c.profession === "MEDIC") return "heal"
  return "physical"
}
const stats = ({ data: a }) => ({
  hp: a.maxHp, atk: a.atk, def: a.def, res: a.magicResistance, cost: a.cost,
  block: a.blockCnt, interval: a.baseAttackTime, redeploy: a.respawnTime,
})
// Range offsets as [row, col] for an operator facing right, rows counted downwards.
const offsets = (id) => (ranges[id]?.grids ?? []).map((g) => [0 - g.row, g.col])
const phases = (c) => c.phases.map((p) => ({
  maxLevel: p.maxLevel,
  range: offsets(p.rangeId),
  min: stats(p.attributesKeyFrames[0]),
  max: stats(p.attributesKeyFrames.at(-1)),
}))
const ops = Object.entries(table)
  .filter(([id, c]) => id.startsWith("char_") && !c.isNotObtainable && CLASSES[c.profession])
  .map(([id, c]) => ({ id, name: c.name, cls: CLASSES[c.profession], rarity: Number(String(c.rarity).replace("TIER_", "")),
    position: c.position === "RANGED" ? "ranged" : c.position === "ALL" ? "all" : "melee",
    attack: attackType(c), phases: phases(c),
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

writeFileSync(new URL("../src/data/operators.json", import.meta.url), JSON.stringify({ source: "Kengxxiao/ArknightsGameData_YoStar (en_US)", fetched: new Date().toISOString().slice(0, 10), operators: ops }))
console.log(ops.length, "operators")
