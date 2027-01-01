import assert from "node:assert/strict"
import { test } from "node:test"
import { explain } from "../src/lib/explain.ts"
import type { SimResult, Unit } from "../src/lib/combat.ts"

const unit = (id: string) => ({ id, row: 0, col: 1 }) as Unit
const result = { totals: { a: { kills: 2, damage: 500.4, healed: 0, blocked: 2 } }, downed: ["a"], events: [], time: 10 } as unknown as SimResult

test("describes what units did, and ones that never arrived", () => {
  assert.deepEqual(explain(result, [unit("a"), unit("b")], (u) => u.id.toUpperCase()), [
    "A (row 1, col 2) blocked 2 enemies, dealt 500 damage and finished off 2. Was defeated.",
    "B (row 1, col 2) never got onto the map.",
  ])
})
