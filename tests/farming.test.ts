import assert from "node:assert/strict"
import { test } from "node:test"
import { planFarming, toStages, withExp } from "../src/lib/farming.ts"

// Made-up stages and recipes (test fixtures, not game data).
const stage = (id: string, ap: number, drops: Record<string, number>) => ({ id, code: id, ap, drops })

test("picks the stage with the best rate per sanity", () => {
  const p = planFarming({ a: 10 }, {}, [stage("x", 10, { a: 0.5 }), stage("y", 30, { a: 2 })], {})
  assert.deepEqual(p.runs.map((r) => [r.id, r.runs]), [["y", 5]])
  assert.equal(p.sanity, 150)
})

test("uses crafting when that is cheaper, and owned stock first", () => {
  const recipes = { gold: { count: 1, costs: [["ore", 4]] as [string, number][] } }
  const stages = [stage("direct", 100, { gold: 1 }), stage("mine", 10, { ore: 1 })]
  const p = planFarming({ gold: 3 }, { ore: 2 }, stages, recipes)
  assert.deepEqual(p.crafts, { gold: 3 })
  assert.deepEqual(p.runs.map((r) => [r.id, r.runs]), [["mine", 10]])
})

test("one stage that drops both covers both", () => {
  const p = planFarming({ a: 4, b: 4 }, {}, [stage("both", 12, { a: 1, b: 1 }), stage("a", 10, { a: 1 }), stage("b", 10, { b: 1 })], {})
  assert.equal(p.sanity, 48)
})

test("reports items that nothing produces", () => {
  const p = planFarming({ a: 1, z: 2 }, {}, [stage("x", 5, { a: 1 })], {})
  assert.deepEqual(p.unavailable, ["z"])
  assert.equal(p.sanity, 5)
})

test("ignores unknown stages and small samples", () => {
  const rows = [{ stageId: "s", itemId: "a", times: 500, quantity: 50 }, { stageId: "s", itemId: "b", times: 3, quantity: 3 }, { stageId: "gone", itemId: "a", times: 500, quantity: 5 }]
  assert.deepEqual(toStages(rows, { s: { code: "1-1", ap: 6 } }), [{ id: "s", code: "1-1", ap: 6, drops: { a: 0.1 } }])
})

test("uses owned stock of things that cannot be farmed", () => {
  const recipes = { gold: { count: 1, costs: [["rare", 4], ["ore", 1]] as [string, number][] } }
  const stages = [stage("mine", 10, { ore: 1 })]
  const enough = planFarming({ gold: 1 }, { rare: 4 }, stages, recipes)
  assert.deepEqual(enough.unavailable, [])
  assert.deepEqual(enough.crafts, { gold: 1 })
  assert.equal(enough.sanity, 10)
  const short = planFarming({ gold: 2 }, { rare: 4 }, stages, recipes)
  assert.equal(short.unavailable.length, 1)
  assert.equal(short.sanity, 10)
})

test("Battle Records count as EXP", () => {
  const p = planFarming({ EXP: 1000 }, { EXP: 200 }, withExp([stage("ls", 10, { card: 2 })], { card: 200 }), {})
  assert.deepEqual(p.runs.map((r) => r.runs), [2])
})

test("the runs cover everything the rounded-up crafts use", () => {
  const recipes = { mid: { count: 1, costs: [["ore", 3]] as [string, number][] }, top: { count: 1, costs: [["mid", 2], ["dust", 5]] as [string, number][] } }
  const stages = [stage("o", 10, { ore: 0.7 }), stage("d", 10, { dust: 1.3 }), stage("m", 500, { mid: 1 })]
  const p = planFarming({ top: 3, mid: 1 }, {}, stages, recipes)
  const got: Record<string, number> = {}
  for (const r of p.runs) for (const [i, rate] of Object.entries(stages.find((s) => s.id === r.id)!.drops)) got[i] = (got[i] ?? 0) + rate! * r.runs
  for (const [id, n] of Object.entries(p.crafts)) {
    got[id] = (got[id] ?? 0) + n
    for (const [c, k] of recipes[id as "mid" | "top"].costs) got[c] = (got[c] ?? 0) - k * n
  }
  assert.ok(got.top >= 3 && got.mid >= 1 && got.ore >= -1e-9 && got.dust >= -1e-9, JSON.stringify(got))
  assert.deepEqual(p.unavailable, [])
})
