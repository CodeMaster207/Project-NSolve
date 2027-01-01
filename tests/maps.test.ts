import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { test } from "node:test"
import { simulate } from "../src/lib/combat.ts"
import type { GameMap } from "../src/lib/maps.ts"

const maps = JSON.parse(readFileSync(new URL("../src/data/maps.json", import.meta.url), "utf8")).maps as GameMap[]

for (const map of maps) {
  test(`${map.code}: routes and waves are consistent, and every enemy arrives`, () => {
    for (const [i, s] of map.spawns.entries()) {
      const route = map.routes[s.r]
      assert.ok(route && map.enemies[s.e], `spawn ${i}`)
      for (const [r, c] of route.path) assert.ok(map.grid[r]?.[c] !== undefined)
      // ground routes move one tile at a time
      if (!route.flying) route.path.slice(1).forEach(([r, c], k) => assert.equal(Math.abs(r - route.path[k][0]) + Math.abs(c - route.path[k][1]), 1, `route ${s.r}`))
    }
    const result = simulate({ ...map, life: 1e9 }, [])
    assert.equal(result.leaked, map.spawns.length)
  })
}
