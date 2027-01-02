import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { damage, rotate, simulate, type Unit } from "../src/lib/combat.ts"
import type { GameMap } from "../src/lib/maps.ts"

// A made-up corridor (test fixture, not game data): enemies walk right to left.
const enemy = { id: "e", name: "Test enemy", speed: 1, flying: false, hp: 300, atk: 100, def: 0, res: 0, interval: 1, weight: 0, lifeCost: 1, range: 0, applyWay: "MELEE" }
const corridor = (over: Partial<GameMap> = {}, count = 1): GameMap => ({
  id: "t", code: "T", name: "Test", rows: 2, cols: 6, grid: ["rrrrrr", "emmmms"], life: 3, cost: 10, limit: 8, maxCost: 99, costTime: 1,
  enemies: [enemy],
  routes: [{ flying: false, path: [[1, 5], [1, 4], [1, 3], [1, 2], [1, 1], [1, 0]], waits: [] }],
  spawns: Array.from({ length: count }, (_, i) => ({ t: 1 + i, e: 0, r: 0 })),
  ...over,
})
const guard = (over: Partial<Unit> = {}): Unit => ({
  id: "g", row: 1, col: 2, dir: "R", t: 0, position: "melee", attack: "physical", range: [[0, 0], [0, 1]],
  stats: { hp: 1000, atk: 100, def: 0, res: 0, cost: 10, block: 1, interval: 1, redeploy: 70 },
  ...over,
})

test("an undefended map leaks every enemy and fails at 0 life", () => {
  const r = simulate(corridor({}, 3), [])
  assert.equal(r.cleared, false)
  assert.equal(r.life, 0)
  assert.equal(r.leaked, 3)
})

test("losing some life still clears", () => {
  const r = simulate(corridor(), [])
  assert.equal(r.cleared, true)
  assert.equal(r.lifeLost, 1)
})

test("a blocker kills the enemy before it gets through", () => {
  const r = simulate(corridor(), [guard()])
  assert.equal(r.cleared, true)
  assert.equal(r.lifeLost, 0)
  assert.equal(r.kills, 1)
})

test("block count limits how many are held", () => {
  const tank = (block: number) => guard({ attack: "none", stats: { ...guard().stats, hp: 1e9, block } })
  assert.equal(simulate(corridor({}, 2), [tank(1)]).leaked, 1)
  assert.equal(simulate(corridor({}, 2), [tank(2)]).leaked, 0)
})

test("deployment waits for DP", () => {
  const r = simulate(corridor({ cost: 0, spawns: [{ t: 1, e: 0, r: 0 }, { t: 20, e: 0, r: 0 }] }), [guard()])
  assert.ok(Math.abs(r.deployedAt.g - 10) < 0.05)
  assert.equal(r.leaked, 1)
})

test("a medic keeps a blocker alive", () => {
  const map = corridor({}, 3)
  const weak = guard({ stats: { ...guard().stats, hp: 250 } })
  const medic = guard({ id: "m", row: 0, col: 2, dir: "D", position: "ranged", attack: "heal", range: [[0, 0], [0, 1]], stats: { ...guard().stats, atk: 500, cost: 0 } })
  assert.deepEqual(simulate(map, [weak]).downed, ["g"])
  assert.deepEqual(simulate(map, [weak, medic]).downed, [])
})

test("melee operators cannot hit flying enemies and cannot block them", () => {
  const r = simulate(corridor({ enemies: [{ ...enemy, flying: true }] }), [guard()])
  assert.equal(r.leaked, 1)
})

test("the same plan gives the same result", () => {
  const a = simulate(corridor({}, 3), [guard()], { record: true })
  const b = simulate(corridor({}, 3), [guard()], { record: true })
  assert.deepEqual(a, b)
})

test("damage and range rotation", () => {
  assert.equal(damage(100, "physical", 30, 0), 70)
  assert.equal(damage(100, "physical", 500, 0), 5)
  assert.equal(damage(100, "arts", 500, 20), 80)
  assert.deepEqual(rotate([0, 1], "D"), [1, 0])
  assert.deepEqual(rotate([0, 1], "L"), [0, -1])
  assert.deepEqual(rotate([0, 1], "U"), [-1, 0])
})

test("real map 0-1 with nothing deployed leaks every enemy", () => {
  const data = JSON.parse(readFileSync(new URL("../src/data/maps.json", import.meta.url), "utf8"))
  const map = data.maps[0] as GameMap
  const r = simulate(map, [])
  assert.equal(r.leaked, map.spawns.length)
  assert.equal(r.lifeLost, map.spawns.length)
})

test("retreating refunds half the cost and stops blocking", () => {
  const held = simulate(corridor({ costTime: 1000 }), [guard({ attack: "none" })])
  const left = simulate(corridor({ costTime: 1000 }), [guard({ attack: "none", retreat: 2 })])
  assert.equal(held.dpLeft, 0)
  assert.equal(left.dpLeft, 5)
  assert.equal(left.leaked, 1)
  assert.deepEqual(left.events.map((e) => e.type), ["deploy", "retreat", "leak"])
})

test("a retreat time that passes before there is DP cancels the deployment", () => {
  const r = simulate(corridor({ cost: 0 }), [guard({ retreat: 3 })])
  assert.equal(r.deployedAt.g, undefined)
})

test("totals record what each unit did", () => {
  const r = simulate(corridor(), [guard()])
  assert.deepEqual(r.totals.g, { kills: 1, damage: 300, healed: 0, blocked: 1 })
})

test("a wave waits until the previous one is cleared", () => {
  const map = corridor({ waves: [{ pre: 0, start: 0 }, { pre: 2, start: 3 }], spawns: [{ t: 1, e: 0, r: 0, w: 0 }, { t: 3, e: 0, r: 0, w: 1 }] })
  const r = simulate(map, [])
  // the first enemy walks 5 tiles and leaks at about 6s; the second appears 2s later
  assert.ok(Math.abs(r.spawnedAt[1] - 8) < 0.1, String(r.spawnedAt[1]))
  assert.equal(r.leaked, 2)
})

test("a unit that attacks all blocked enemies hits each of them", () => {
  const map = corridor({ spawns: [{ t: 1, e: 0, r: 0 }, { t: 1, e: 0, r: 0 }] })
  const stats = { ...guard().stats, block: 2 }
  const one = simulate(map, [guard({ stats })])
  const both = simulate(map, [guard({ stats, targets: "blocked" })])
  assert.equal(both.kills, 2)
  assert.ok(both.time < one.time)
})

test("a recording plays on after defeat without changing the outcome", () => {
  const map = corridor({ life: 1 }, 4)
  const quick = simulate(map, [])
  const full = simulate(map, [], { record: true })
  assert.equal(full.time, quick.time)
  assert.equal(full.leaked, 1)
  assert.equal(full.spawnedAt.length, 4)
  assert.ok(full.end > full.time)
  assert.equal(full.frames.at(-1)!.life, 0)
})

test("enemy arts damage is reduced by resistance, not defense", () => {
  const armored = guard({ stats: { ...guard().stats, hp: 250, def: 1000 } })
  const tough = { ...enemy, hp: 1000 }
  const caster = corridor({ enemies: [{ ...tough, arts: true }] })
  assert.deepEqual(simulate(caster, [armored]).downed, ["g"])
  assert.deepEqual(simulate(corridor({ enemies: [tough] }), [armored]).downed, [])
})
