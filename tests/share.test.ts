import assert from "node:assert/strict"
import { test } from "node:test"
import { exportSolution, importSolution } from "../src/lib/share.ts"
import type { Character, Solution } from "../src/lib/types.ts"

const ch = (id: string, gameId: string, name: string): Character => ({ id, gameId, name, cls: "Guard", elite: 1, level: 30, stats: "", source: "", owned: true })
const solution: Solution = {
  id: "s", name: "Mine", modified: "2027-01-01", result: "Not run", challenge: "-", keepFrom: 0, keepTo: 40,
  squad: ["a", "b"], support: null, placements: [{ id: "p", charId: "a", row: 2, col: 3, dir: "L", t: 5, retreat: 20 }],
}
const grids = { "main_00-01": ["mmmm", "mmmm", "mmmm"], m: ["x"] }
const ids = () => { let n = 0; return () => `n${++n}` }

test("round trip matches characters by game id and adds the missing ones", () => {
  const text = exportSolution("main_00-01", solution, [ch("a", "char_a", "A"), ch("b", "char_b", "B"), ch("z", "char_z", "Unused")])
  const r = importSolution(text, [ch("local", "char_a", "A")], ids(), grids)
  assert.equal(r.mapId, "main_00-01")
  assert.equal(r.solution.placements[0].charId, "local")
  assert.equal(r.solution.placements[0].retreat, 20)
  assert.deepEqual(r.added.map((c) => c.name), ["B"])
  assert.equal(r.added[0].owned, false)
  assert.equal(r.solution.squad.length, 2)
})

test("rejects text that is not a solution file", () => {
  assert.throws(() => importSolution("nope", [], ids(), grids), /JSON/)
  assert.throws(() => importSolution('{"app":"other"}', [], ids(), grids), /NSolve/)
})

test("drops broken placements", () => {
  const text = JSON.stringify({ app: "nsolve", version: 1, mapId: "m", characters: [], solution: { placements: [{ charId: "x", dir: "R" }, null] } })
  assert.equal(importSolution(text, [], ids(), grids).solution.placements.length, 0)
})

test("drops placements outside the map and repeated characters, and rejects unknown levels", () => {
  const at = (row: number) => ({ charId: "a", row, col: 0, dir: "R", t: 0 })
  const file = (mapId: string) => JSON.stringify({ app: "nsolve", version: 1, mapId, characters: [{ id: "a", name: "A" }], solution: { placements: [at(99), at(-5), at(1), at(2)], squad: ["a", "a"] } })
  const r = importSolution(file("main_00-01"), [], ids(), grids)
  assert.deepEqual(r.solution.placements.map((p) => p.row), [1])
  assert.equal(r.solution.squad.length, 1)
  assert.equal(r.solution.placements[0].charId, r.solution.squad[0])
  assert.throws(() => importSolution(file("__proto__"), [], ids(), grids), /level/)
})

test("applies the editor's rules to a hand-edited file", () => {
  const characters = [{ id: "a", name: "A", cls: "../x" }, { id: "b", name: "B", cls: "Guard" }, { id: "unused", name: "U" }]
  const at = (charId: string, col: number) => ({ charId, row: 0, col, dir: "R", t: 0 })
  const file = JSON.stringify({ app: "nsolve", version: 1, mapId: "main_00-01", characters, solution: { result: "x", placements: [at("a", 0), at("b", 0), at("b", 1)], squad: [] } })
  const r = importSolution(file, [], ids(), { "main_00-01": ["mr"] }, (tile) => tile === "m")
  assert.deepEqual(r.added.map((c) => [c.name, c.cls]), [["A", "Guard"], ["B", "Guard"]])
  assert.equal(r.solution.placements.length, 1)
  assert.deepEqual(r.solution.squad, [r.solution.placements[0].charId])
  assert.equal(r.solution.result, "Not run")
})
