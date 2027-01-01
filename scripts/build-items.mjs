// One-off: writes src/data/materials.json, what it costs to raise each operator.
// Run with: node scripts/build-items.mjs
// Source: Kengxxiao/ArknightsGameData_YoStar (English). Potential is not included.
import { writeFileSync } from "node:fs"

const BASE = "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel"
const get = async (name) => {
  const r = await fetch(`${BASE}/${name}.json`)
  if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`)
  return r.json()
}
const [chars, consts, itemTable, building, equip, skillTable, stageTable] = await Promise.all(
  ["character_table", "gamedata_const", "item_table", "building_data", "uniequip_table", "skill_table", "stage_table"].map(get),
)

const LMD = "4001"
const used = new Set()
const cost = (list) =>
  (list ?? []).map((c) => {
    if (c.id !== LMD) used.add(c.id)
    return [c.id, c.count]
  })

// Only upgrade recipes. The others convert chips both ways or make furniture.
const recipes = {}
for (const f of Object.values(building.workshopFormulas)) {
  if (f.formulaType === "F_EVOLVE" || f.formulaType === "F_SKILL") recipes[f.itemId] = { count: f.count, gold: f.goldCost, costs: f.costs.map((c) => [c.id, c.count]) }
}

const operators = {}
for (const [id, c] of Object.entries(chars)) {
  if (!id.startsWith("char_") || c.isNotObtainable || c.profession === "TOKEN" || c.profession === "TRAP") continue
  const rarity = Number(String(c.rarity).replace("TIER_", ""))
  operators[id] = {
    maxLevel: c.phases.map((p) => p.maxLevel),
    // cost of each promotion: to Elite 1, then to Elite 2
    elite: c.phases.slice(1).map((p, i) => ({ lmd: Math.max(0, consts.evolveGoldCost[rarity - 1][i]), items: cost(p.evolveCost) })),
    // skill level 1 to 7
    skill: c.allSkillLvlup.map((s) => cost(s.lvlUpCost)),
    mastery: c.skills
      .filter((s) => s.levelUpCostCond?.length)
      .map((s) => ({ name: skillTable[s.skillId]?.levels[0].name ?? s.skillId, levels: s.levelUpCostCond.map((m) => cost(m.levelUpCost)) })),
    modules: Object.values(equip.equipDict)
      .filter((m) => m.charId === id && m.itemCost)
      .map((m) => ({ name: m.uniEquipName, stages: Object.keys(m.itemCost).sort().map((k) => cost(m.itemCost[k])) })),
  }
}

// include everything needed to craft what operators use
for (const id of used) for (const [c] of recipes[id]?.costs ?? []) used.add(c)
const items = {}
for (const id of used) {
  const it = itemTable.items[id]
  items[id] = { name: it?.name ?? id, icon: it?.iconId ?? id, tier: Number(String(it?.rarity ?? "TIER_1").replace("TIER_", "")), sort: it?.sortId ?? 0 }
}

// permanent stages that cost sanity (events are left out)
const stages = Object.fromEntries(
  Object.values(stageTable.stages)
    .filter((s) => ["MAIN", "SUB", "DAILY"].includes(s.stageType) && s.apCost > 0)
    .map((s) => [s.stageId, { code: s.code, ap: s.apCost }]),
)

const out = {
  source: "Kengxxiao/ArknightsGameData_YoStar (en_US)",
  fetched: new Date().toISOString().slice(0, 10),
  exp: consts.characterExpMap,
  levelLmd: consts.characterUpgradeCostMap,
  items,
  stages,
  // EXP given by each Battle Record
  records: Object.fromEntries(Object.values(itemTable.expItems).map((e) => [e.id, e.gainExp])),
  recipes: Object.fromEntries(Object.entries(recipes).filter(([id]) => used.has(id))),
  operators,
}
writeFileSync(new URL("../src/data/materials.json", import.meta.url), JSON.stringify(out))
console.log(Object.keys(operators).length, "operators", Object.keys(items).length, "items", Object.keys(out.recipes).length, "recipes")
