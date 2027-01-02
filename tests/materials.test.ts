import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { craftBreakdown, emptyProgress, goalCost, shortfall, type Goal, type MaterialData } from "../src/lib/materials.ts"

const data = JSON.parse(readFileSync(new URL("../src/data/materials.json", import.meta.url), "utf8")) as MaterialData
const mountain = "char_264_f12yin"
const goal = (to: Partial<Goal["to"]>, from: Partial<Goal["from"]> = {}): Goal => ({
  id: "g", gameId: mountain, from: { ...emptyProgress(), ...from }, to: { ...emptyProgress(), ...from, ...to },
})

test("one level costs the first entry of each curve", () => {
  const t = goalCost(data, goal({ level: 2 }))
  assert.equal(t.exp, data.exp[0][0])
  assert.equal(t.lmd, data.levelLmd[0][0])
  assert.deepEqual(t.items, {})
})

test("promotion includes levelling to the cap, the LMD fee and materials", () => {
  const op = data.operators[mountain]
  const toCap = goalCost(data, goal({ level: op.maxLevel[0] }))
  const promoted = goalCost(data, goal({ elite: 1 }))
  assert.equal(promoted.exp, toCap.exp)
  assert.equal(promoted.lmd, toCap.lmd + op.elite[0].lmd)
  assert.equal(Object.keys(promoted.items).length, op.elite[0].items.length)
})

test("skills and masteries add up, and going backwards costs nothing", () => {
  assert.ok(Object.keys(goalCost(data, goal({ skill: 7 })).items).length > 0)
  assert.ok(Object.keys(goalCost(data, goal({ mastery: [3] }, { skill: 7 })).items).length > 0)
  assert.deepEqual(goalCost(data, goal({ level: 1 }, { elite: 2, level: 50 })), { lmd: 0, exp: 0, items: {} })
})

test("owned items are subtracted", () => {
  assert.deepEqual(shortfall({ a: 5, b: 2 }, { a: 3, b: 9 }), { a: 2 })
})

test("crafting uses owned items at every tier (made-up recipes)", () => {
  const fake = { recipes: { top: { count: 1, gold: 100, costs: [["mid", 2]] }, mid: { count: 1, gold: 10, costs: [["base", 3]] } } } as unknown as MaterialData
  assert.deepEqual(craftBreakdown(fake, { top: 2, mid: 1 }, {}), { raw: { base: 15 }, lmd: 250 })
  assert.deepEqual(craftBreakdown(fake, { top: 2, mid: 1 }, { mid: 4, base: 1 }), { raw: { base: 2 }, lmd: 210 })
})

test("every real recipe ends in materials without one", () => {
  const all = Object.fromEntries(Object.keys(data.recipes).map((id) => [id, 1]))
  const { raw } = craftBreakdown(data, all, {})
  for (const id of Object.keys(raw)) assert.ok(!data.recipes[id] && data.items[id], id)
})

test("a target rank below the current one costs no EXP or LMD", () => {
  const t = goalCost(data, { id: "g", gameId: mountain, from: { ...emptyProgress(), elite: 2 }, to: { ...emptyProgress(), elite: 1, level: 50 } })
  assert.deepEqual(t, { lmd: 0, exp: 0, items: {} })
})
