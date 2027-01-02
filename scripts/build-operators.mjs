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
const [table, ranges, equip, battleEquip] = await Promise.all(
  [SOURCE, RANGES, SOURCE.replace("character_table", "uniequip_table"), SOURCE.replace("character_table", "battle_equip_table")].map(get),
)

// The game only says how an operator attacks in the trait text.
const attackType = (c) => {
  const d = (c.description ?? "").replace(/<[^>]*>/g, "") // drop the game's markup
  if (/does not attack/i.test(d)) return "none"
  // skills are not simulated, so "Arts damage while the skill is active" stays physical
  if (/Arts damage/i.test(d) && !/Arts damage while the skill is active/i.test(d)) return "arts"
  if (c.profession === "MEDIC") return "heal"
  return "physical"
}
// Extra targets and priorities, only where the trait text states them plainly.
const targeting = (c) => {
  const d = (c.description ?? "").replace(/<[^>]*>/g, "")
  const many = d.match(/Restores the HP of (\d) allies simultaneously/i)
  if (many) return { targets: Number(many[1]) }
  if (/attacks? all blocked enemies/i.test(d)) return { targets: "blocked" }
  if (/Attacks all enemies within range|Damage to all targets within range/i.test(d)) return { targets: "all" }
  if (/Attacks aerial enemies first/i.test(d)) return { airFirst: true }
  return {}
}
// Bonus at full (100%) trust, which is the game's favor key frame 50.
const trust = (c) => {
  const a = c.favorKeyFrames?.at(-1)?.data
  return { hp: a?.maxHp ?? 0, atk: a?.atk ?? 0, def: a?.def ?? 0, res: a?.magicResistance ?? 0 }
}
// Stat changes for potential 2 to 6. Talent upgrades have none and stay empty.
const POTENTIAL = { COST: "cost", RESPAWN_TIME: "redeploy", ATK: "atk", DEF: "def", MAX_HP: "hp", ATTACK_SPEED: "attackSpeed", MAGIC_RESISTANCE: "res" }
const potential = (c) =>
  (c.potentialRanks ?? []).map((p) =>
    Object.fromEntries((p.buff?.attributes.attributeModifiers ?? []).flatMap((m) =>
      m.formulaItem === "ADDITION" && POTENTIAL[m.attributeType] ? [[POTENTIAL[m.attributeType], m.value]] : [])),
  )
// Stat bonuses of each module stage. Module trait and talent changes are not included.
const MODULE = { max_hp: "hp", atk: "atk", def: "def", magic_resistance: "res", cost: "cost", respawn_time: "redeploy", attack_speed: "attackSpeed", block_cnt: "block" }
const modules = (id) =>
  Object.values(equip.equipDict)
    .filter((m) => m.charId === id && battleEquip[m.uniEquipId])
    .map((m) => ({
      name: m.uniEquipName,
      level: m.unlockLevel,
      stages: battleEquip[m.uniEquipId].phases.map((p) =>
        Object.fromEntries(p.attributeBlackboard.flatMap((a) => (MODULE[a.key] ? [[MODULE[a.key], a.value]] : [])))),
    }))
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
    attack: attackType(c), ...targeting(c), trust: trust(c), potential: potential(c), modules: modules(id), phases: phases(c),
  }))
  .sort((a, b) => a.name.localeCompare(b.name))

writeFileSync(new URL("../src/data/operators.json", import.meta.url), JSON.stringify({ source: "Kengxxiao/ArknightsGameData_YoStar (en_US)", fetched: new Date().toISOString().slice(0, 10), operators: ops }))
console.log(ops.length, "operators")
