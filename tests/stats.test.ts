import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { statsAt, type Operator } from "../src/lib/stats.ts"

const data = JSON.parse(readFileSync(new URL("../src/data/operators.json", import.meta.url), "utf8"))
const op = (name: string) => (data.operators as Operator[]).find((o) => o.name === name)!

test("level 1 and max level match the game's key frames", () => {
  const fang = op("Fang")
  assert.deepEqual(statsAt(fang, 0, 1).stats, fang.phases[0].min)
  assert.deepEqual(statsAt(fang, 1, 999).stats, fang.phases[1].max)
})

test("elite and level are clamped to what the operator has", () => {
  const fang = op("Fang")
  const s = statsAt(fang, 2, 0)
  assert.equal(s.elite, 1)
  assert.equal(s.level, 1)
})

test("stats grow with level", () => {
  const m = op("Melantha")
  assert.ok(statsAt(m, 0, 20).stats.atk > statsAt(m, 0, 1).stats.atk)
  assert.ok(statsAt(m, 0, 20).stats.atk < statsAt(m, 0, 40).stats.atk)
})

test("damage type follows the trait text", () => {
  assert.equal(op("Hibiscus").attack, "heal")
  assert.equal(op("Lava").attack, "arts")
  assert.equal(op("Beeswax").attack, "none")
  assert.equal(op("Shalem").attack, "physical") // Arts only while a skill runs
  assert.equal(op("Fang").attack, "physical")
})

test("targeting comes from the trait text", () => {
  assert.equal(op("Perfumer").targets, 3)
  assert.equal(op("Popukar").targets, "blocked")
  assert.equal(op("Fang").targets, undefined)
})

test("trust and potential add the game's bonuses", () => {
  const m = op("Melantha")
  const base = statsAt(m, 0, 1).stats
  assert.equal(statsAt(m, 0, 1, { trust: 100 }).stats.atk, base.atk + m.trust!.atk)
  assert.equal(statsAt(m, 0, 1, { trust: 500 }).stats.atk, base.atk + m.trust!.atk)
  const costDrop = m.potential!.reduce((a, p) => a + (p.cost ?? 0), 0)
  assert.equal(statsAt(m, 0, 1, { potential: 6 }).stats.cost, base.cost + costDrop)
  assert.deepEqual(statsAt(m, 0, 1, { potential: 1 }).stats, base)
})

test("a module adds its stats only once unlocked", () => {
  const m = op("Mountain")
  const on = { module: { index: 0, stage: 1 } }
  const level = m.modules![0].level
  assert.equal(statsAt(m, 2, level, on).stats.atk, statsAt(m, 2, level).stats.atk + m.modules![0].stages[0].atk!)
  assert.deepEqual(statsAt(m, 1, 50, on).stats, statsAt(m, 1, 50).stats)
  assert.deepEqual(statsAt(m, 2, level - 1, on).stats, statsAt(m, 2, level - 1).stats)
})
