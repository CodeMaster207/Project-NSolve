// One-off: writes src/data/operators.json (id, name, class, rarity) from the game data.
// Run with: node scripts/build-operators.mjs
import { writeFileSync } from "node:fs"

const SOURCE = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/character_table.json"
const CLASSES = {
  PIONEER: "Vanguard", WARRIOR: "Guard", TANK: "Defender", SNIPER: "Sniper",
  CASTER: "Caster", MEDIC: "Medic", SUPPORT: "Supporter", SPECIAL: "Specialist",
}

const table = await (await fetch(SOURCE)).json()
const ops = Object.entries(table)
  .filter(([id, c]) => id.startsWith("char_") && !c.isNotObtainable && CLASSES[c.profession])
  .map(([id, c]) => ({ id, name: c.name, cls: CLASSES[c.profession], rarity: Number(String(c.rarity).replace("TIER_", "")) }))
  .sort((a, b) => a.name.localeCompare(b.name))

writeFileSync(new URL("../src/data/operators.json", import.meta.url), JSON.stringify(ops))
console.log(ops.length, "operators", JSON.stringify(ops.slice(0, 3)))
