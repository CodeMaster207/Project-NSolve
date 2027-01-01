import assert from "node:assert/strict"
import { test } from "node:test"
import { fitPoints, parseXZ } from "../src/lib/farms.ts"

test("reads X and Z, including negative values", () => {
  assert.deepEqual(parseXZ("X=50, Y=100, Z= -200"), [50, -200])
  assert.equal(parseXZ("somewhere"), null)
})

test("every point stays inside the box, however far apart", () => {
  for (const p of fitPoints([[-30000, 5], [30000, -9000], [0, 12000]])) {
    assert.ok(p.left >= 11.9 && p.left <= 88.1 && p.top >= 11.9 && p.top <= 88.1, JSON.stringify(p))
  }
  assert.deepEqual(fitPoints([[7, 7]]), [{ left: 50, top: 50 }])
})

test("points sharing X and Z do not hide each other", () => {
  const p = fitPoints([[50, 200], [50, 200], [20, 200], [50, 200]])
  assert.equal(new Set(p.map((q) => `${q.left},${q.top}`)).size, 4)
})
