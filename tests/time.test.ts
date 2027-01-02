import assert from "node:assert/strict"
import { test } from "node:test"
import { fmtTime } from "../src/lib/time.ts"

test("rounds before splitting into minutes", () => {
  assert.equal(fmtTime(59.6), "1:00")
  assert.equal(fmtTime(0), "0:00")
  assert.equal(fmtTime(125.2), "2:05")
})
