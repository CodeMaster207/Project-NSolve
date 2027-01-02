import assert from "node:assert/strict"
import { test } from "node:test"
import { resolveWaits } from "../scripts/fragment-waits.mjs"

const path = [[0, 0], [0, 1], [0, 2], [0, 3]]

test("waits for what is left of the fragment time on arrival", () => {
  // starts at 12, walks one tile at 0.5 tiles a second, arrives at 14 and leaves at 40
  assert.deepEqual(resolveWaits({ path, waits: [[1, 30, true]] }, 0.5, 12, 10), [[1, 26]])
})

test("an enemy arriving late does not wait, and earlier waits count", () => {
  assert.deepEqual(resolveWaits({ path, waits: [[1, 5], [2, 4, true]] }, 1, 0, 0), [[1, 5], [2, 0]])
  assert.deepEqual(resolveWaits({ path, waits: [[1, 5], [2, 20, true]] }, 1, 0, 0), [[1, 5], [2, 13]])
})
