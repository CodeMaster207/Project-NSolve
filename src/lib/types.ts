export type Placement = {
  id: string
  charId: string
  row: number
  col: number
  dir: "U" | "R" | "D" | "L"
  /** Playhead time (seconds) when the character was deployed. */
  t: number
  /** Time the character is retreated, if the plan retreats them. */
  retreat?: number
}

export const RESULTS = ["Not run", "Failed", "1 star", "2 star", "3 star - All clear"]

export type Solution = {
  id: string
  name: string
  modified: string // ISO date
  /** The user's own result from trying the solution in the game. */
  result: string
  challenge: string
  /** Trim range in seconds, chosen on the edit page timeline. */
  keepFrom: number
  keepTo: number
  squad: string[] // character ids
  support: string | null
  placements: Placement[]
}

/** User solutions, keyed by map id (see lib/maps.ts). */
export type SolutionStore = Record<string, Solution[]>

export type Character = {
  id: string
  /** Game id (for example char_002_amiya), set when picked from the game data. */
  gameId?: string
  rarity?: number
  name: string
  cls: string
  elite: 0 | 1 | 2
  level: number
  /** Trust in percent (0 to 100) and potential (1 to 6). Absent means 0 and 1. */
  trust?: number
  potential?: number
  /** Equipped module: its position in the operator's list and stage 1 to 3. */
  module?: { index: number; stage: number }
  stats: string
  source: string
  owned: boolean
}

export type Farm = {
  id: string
  name: string
  flow: string
  seed: string
  version: string
  coords: string
  chunks: number
  status: "Verified" | "Unverified"
  verification: "AI" | "manual" | null
  /** A small copy of the user's picture, as a data URL. */
  picture?: string
}
