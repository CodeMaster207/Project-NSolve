// Export and import of a single solution as text. Pure, so it can be tested.
// Characters are matched by game id, because local ids differ between browsers.

import type { Character, Placement, Solution } from "./types.ts"

type SharedCharacter = Pick<Character, "id" | "gameId" | "name" | "cls" | "elite" | "level" | "rarity">

export function exportSolution(mapId: string, solution: Solution, characters: Character[]) {
  const used = new Set([...solution.squad, ...solution.placements.map((p) => p.charId), solution.support])
  const shared: SharedCharacter[] = characters
    .filter((c) => used.has(c.id))
    .map(({ id, gameId, name, cls, elite, level, rarity }) => ({ id, gameId, name, cls, elite, level, rarity }))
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
export function importSolution(text: string, mine: Character[], newId: () => string) {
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
  const ids = new Map<string, string>()
  const added: Character[] = []
  for (const c of data.characters) {
    if (!isObj(c) || !str(c.id) || !str(c.name)) continue
    const gameId = str(c.gameId) || undefined
    const have = mine.find((m) => (gameId ? m.gameId === gameId : !m.gameId && m.name === c.name))
    if (have) ids.set(str(c.id), have.id)
    else {
      const id = newId()
      ids.set(str(c.id), id)
      added.push({
        id, gameId, name: str(c.name), cls: str(c.cls), rarity: num(c.rarity) || undefined,
        elite: Math.min(2, Math.floor(num(c.elite))) as 0 | 1 | 2, level: Math.max(1, Math.floor(num(c.level, 1))),
        stats: "", source: "Imported solution", owned: false,
      })
    }
  }
  const placements: Placement[] = (Array.isArray(s.placements) ? s.placements : []).flatMap((p: unknown) => {
    if (!isObj(p)) return []
    const charId = ids.get(str(p.charId))
    const dir = p.dir
    if (!charId || (dir !== "U" && dir !== "R" && dir !== "D" && dir !== "L")) return []
    const retreat = typeof p.retreat === "number" ? num(p.retreat) : undefined
    return [{ id: newId(), charId, row: Math.floor(num(p.row)), col: Math.floor(num(p.col)), dir, t: num(p.t), ...(retreat === undefined ? {} : { retreat }) }]
  })
  const solution: Solution = {
    id: newId(),
    name: str(s.name) || "Imported solution",
    modified: str(s.modified, 10),
    result: str(s.result) || "Not run",
    challenge: str(s.challenge) || "-",
    keepFrom: num(s.keepFrom),
    keepTo: num(s.keepTo),
    squad: (Array.isArray(s.squad) ? s.squad : []).flatMap((id: unknown) => ids.get(str(id)) ?? []),
    support: ids.get(str(s.support)) ?? null,
    placements,
  }
  return { mapId: str(data.mapId), solution, added }
}
