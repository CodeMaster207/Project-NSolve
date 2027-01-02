// Export and import of a single solution as text. Pure, so it can be tested.
// Characters are matched by game id, because local ids differ between browsers.

import { RESULTS, type Character, type Placement, type Solution } from "./types.ts"

const CLASSES = ["Vanguard", "Guard", "Defender", "Sniper", "Caster", "Medic", "Supporter", "Specialist"]

type SharedCharacter = Pick<Character, "id" | "gameId" | "name" | "cls" | "elite" | "level" | "rarity" | "trust" | "potential" | "module">

export function exportSolution(mapId: string, solution: Solution, characters: Character[]) {
  const used = new Set([...solution.squad, ...solution.placements.map((p) => p.charId), solution.support])
  const shared: SharedCharacter[] = characters
    .filter((c) => used.has(c.id))
    .map(({ id, gameId, name, cls, elite, level, rarity, trust, potential, module }) => ({ id, gameId, name, cls, elite, level, rarity, trust, potential, module }))
  return JSON.stringify({ app: "nsolve", version: 1, mapId, solution, characters: shared }, null, 2)
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)
const str = (v: unknown, max = 80) => (typeof v === "string" ? v.slice(0, max) : "")
const num = (v: unknown, fallback = 0) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : fallback)

/**
 * Reads an exported solution. Only known fields are copied, since the text can
 * come from anyone. Returns the solution, its map, and any characters to add.
 * Characters the user already has keep their own elite and level.
 */
export function importSolution(text: string, mine: Character[], newId: () => string, grids: Record<string, string[]>,
  canPlace: (tile: string, character: { cls: string; gameId?: string }) => boolean = () => true,
) {
  let data: unknown
  try {
    data = JSON.parse(text)
  } catch {
    throw new Error("That file is not valid JSON.")
  }
  if (!isObj(data) || data.app !== "nsolve" || data.version !== 1 || !isObj(data.solution) || !Array.isArray(data.characters)) {
    throw new Error("That is not an NSolve solution file.")
  }
  const s = data.solution
  const mapId = str(data.mapId)
  const grid = Object.hasOwn(grids, mapId) ? grids[mapId] : undefined
  if (!grid) throw new Error("That solution is for a level this app does not have.")
  const ids = new Map<string, string>()
  const added: Character[] = []
  // only characters the solution uses are read: a squad of 12 and a support unit
  const list = (v: unknown) => (Array.isArray(v) ? v : [])
  const used = new Set([...list(s.squad), ...list(s.placements).map((p) => (isObj(p) ? p.charId : "")), s.support].map((id) => str(id)).filter(Boolean).slice(0, 100))
  const byId = new Map<string, Character>()
  for (const c of data.characters) {
    if (!isObj(c) || !used.has(str(c.id)) || ids.has(str(c.id)) || !str(c.name) || ids.size >= 13) continue
    // it ends up in image addresses, so only accept the shape game ids have
    const gameId = /^char_[a-z0-9_]+$/i.test(str(c.gameId)) ? str(c.gameId) : undefined
    const have = mine.find((m) => (gameId ? m.gameId === gameId : !m.gameId && m.name === c.name))
    if (have) {
      ids.set(str(c.id), have.id)
      byId.set(have.id, have)
    }
    else {
      const id = newId()
      ids.set(str(c.id), id)
      added.push({
        id, gameId, name: str(c.name), cls: CLASSES.includes(str(c.cls)) ? str(c.cls) : "Guard", rarity: num(c.rarity) || undefined,
        elite: Math.min(2, Math.floor(num(c.elite))) as 0 | 1 | 2, level: Math.max(1, Math.floor(num(c.level, 1))),
        trust: Math.min(100, Math.floor(num(c.trust))), potential: Math.max(1, Math.min(6, Math.floor(num(c.potential, 1)))),
        module: isObj(c.module) ? { index: Math.floor(num(c.module.index)), stage: Math.floor(num(c.module.stage, 1)) } : undefined,
        stats: "", source: "Imported solution", owned: false,
      })
      byId.set(id, added[added.length - 1])
    }
  }
  const squad = [...new Set(list(s.squad).flatMap((id) => ids.get(str(id)) ?? []))].slice(0, 12)
  const taken = new Set<string>()
  const placed = new Set<string>()
  const placements: Placement[] = (Array.isArray(s.placements) ? s.placements.slice(0, 50) : []).flatMap((p: unknown) => {
    if (!isObj(p)) return []
    const charId = ids.get(str(p.charId))
    const dir = p.dir
    if (!charId || (dir !== "U" && dir !== "R" && dir !== "D" && dir !== "L")) return []
    const row = Math.floor(num(p.row, -1)), col = Math.floor(num(p.col, -1))
    // only deployable tiles, and one placement per character
    const tile = grid[row]?.[col] ?? "x"
    const spot = `${row},${col},${num(p.t)}`
    if (!"mra".includes(tile) || !canPlace(tile, byId.get(charId)!) || placed.has(charId) || taken.has(spot)) return []
    // a deployed character has to be in the squad
    if (!squad.includes(charId)) {
      if (squad.length >= 12) return []
      squad.push(charId)
    }
    placed.add(charId)
    taken.add(spot)
    const retreat = typeof p.retreat === "number" ? num(p.retreat) : undefined
    return [{ id: newId(), charId, row, col, dir, t: num(p.t), ...(retreat === undefined ? {} : { retreat }) }]
  })
  const solution: Solution = {
    id: newId(),
    name: str(s.name) || "Imported solution",
    modified: str(s.modified, 10),
    result: RESULTS.includes(str(s.result)) ? str(s.result) : "Not run",
    challenge: str(s.challenge) || "-",
    keepFrom: num(s.keepFrom),
    keepTo: num(s.keepTo),
    squad,
    support: ids.get(str(s.support)) ?? null,
    placements,
  }
  return { mapId, solution, added }
}
