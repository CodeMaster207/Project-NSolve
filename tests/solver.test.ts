import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { simulate } from "../src/lib/combat.ts"
import type { GameMap } from "../src/lib/maps.ts"
import { solve, spotsFor, type Candidate, type Progress } from "../src/lib/solver.ts"
import { statsAt, type Operator } from "../src/lib/stats.ts"

const read = (f: string) => JSON.parse(readFileSync(new URL(`../src/data/${f}.json`, import.meta.url), "utf8"))
const maps = read("maps").maps as GameMap[]
const operators = read("operators").operators as Operator[]
const candidate = (name: string): Candidate => {
  const op = operators.find((o) => o.name === name)!
  const { stats, range } = statsAt(op, 1, 40)
  return { charId: op.id, position: op.position, attack: op.attack, stats, range }
}
const roster = ["Fang", "Melantha", "Kroos", "Hibiscus"].map(candidate)
const last = (map: GameMap, iterations: number) => {
  let p: Progress | undefined
  for (p of solve(map, roster, { iterations })) {}
  return p!
}

test("spots respect the tile type", () => {
  const map = maps[0]
  for (const s of spotsFor(map, candidate("Kroos"))) assert.equal(map.grid[s.row][s.col], "r")
  for (const s of spotsFor(map, candidate("Fang"))) assert.equal(map.grid[s.row][s.col], "m")
})

test("finds a full clear of 0-1, and the plan replays to the same result", () => {
  const p = last(maps[0], 100)
  assert.equal(p.done, true)
  assert.equal(p.result.cleared, true)
  assert.equal(p.result.lifeLost, 0)
  assert.equal(new Set(p.plan.map((u) => `${u.row},${u.col}`)).size, p.plan.length)
  assert.deepEqual(simulate(maps[0], p.plan), p.result)
})

test("is deterministic", () => {
  assert.deepEqual(last(maps[1], 100), last(maps[1], 100))
})

test("an empty roster returns an empty plan", () => {
  const steps = [...solve(maps[0], [])]
  assert.equal(steps.at(-1)!.plan.length, 0)
})
