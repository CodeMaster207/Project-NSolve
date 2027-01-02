import data from "@/data/maps.json"

/**
 * Grid characters: s enemy entrance, e base, m ground (melee) deploy tile,
 * r high-ground (ranged) deploy tile, a deployable on both, p walkable but not
 * deployable, x blocked. Rows read top to bottom as shown on screen.
 */
export type Enemy = {
  id: string
  name: string
  speed: number
  flying: boolean
  hp: number
  atk: number
  def: number
  res: number
  interval: number
  weight: number
  lifeCost: number
  /** Attack radius in tiles for ranged enemies, 0 otherwise. */
  range: number
  applyWay: string
  /** Deals Arts damage, so operators use RES instead of DEF. */
  arts?: boolean
}

export type GameMap = {
  id: string
  code: string
  name: string
  rows: number
  cols: number
  grid: string[]
  life: number
  cost: number
  limit: number
  maxCost: number
  /** Seconds per DP regained. */
  costTime: number
  enemies: Enemy[]
  /** Only routes that some enemy uses are filled in; the rest are null. */
  routes: ({ flying: boolean; path: [number, number][]; waits: [number, number][] } | null)[]
  /** `pre` is the delay after the previous wave is cleared; `start` the earliest time. */
  waves?: { pre: number; start: number }[]
  /** In order of wave, then time. `t` is the earliest time the enemy can appear. */
  spawns: { t: number; e: number; r: number; w?: number }[]
}

export const mapSource: string = data.source
export const gameMaps = data.maps as unknown as GameMap[]
export const getMap = (id: string) => gameMaps.find((m) => m.id === id)

const MELEE = ["Vanguard", "Guard", "Defender", "Specialist"]

/**
 * Melee operators stand on ground tiles, ranged ones on high ground. `position`
 * comes from the game data; the class is only a guess for hand-added characters.
 */
export function canDeploy(tile: string, cls: string, position?: "melee" | "ranged" | "all") {
  if (tile !== "m" && tile !== "r" && tile !== "a") return false
  if (tile === "a" || position === "all") return true
  const melee = position ? position === "melee" : MELEE.includes(cls)
  return melee ? tile === "m" : tile === "r"
}
export const deployHint = (cls: string, position?: "melee" | "ranged" | "all") =>
  (position ? position !== "ranged" : MELEE.includes(cls)) ? "ground tiles" : "high-ground tiles"

/** Size of the map picture the game ships (width x height, pixels). */
export const IMG_W = 320
export const IMG_H = 180

/**
 * Projection from tile coordinates to pixels of the game's map picture.
 * All maps share one camera, so one homography fits them (fitted by hand from
 * landmarks on the three maps, accurate to about a tenth of a tile).
 */
const H = [29.07573, -8.7461, 161.28649, 0.89851, 18.72611, 77.96583, 0.00863, -0.05556]

/** Pixel position of a point given in tile units (whole numbers are tile centers). */
export function project(m: Pick<GameMap, "rows" | "cols">, row: number, col: number): [number, number] {
  const x = col - (m.cols - 1) / 2
  const y = row - (m.rows - 1) / 2
  const w = H[6] * x + H[7] * y + 1
  return [(H[0] * x + H[1] * y + H[2]) / w, (H[3] * x + H[4] * y + H[5]) / w]
}

/** Four corners of a tile in picture pixels, as an SVG points string. */
export function tilePoints(m: Pick<GameMap, "rows" | "cols">, row: number, col: number) {
  return [[-0.5, -0.5], [0.5, -0.5], [0.5, 0.5], [-0.5, 0.5]]
    .map(([dr, dc]) => project(m, row + dr, col + dc).map((v) => v.toFixed(1)).join(","))
    .join(" ")
}

/** How wide a tile looks (in picture pixels) around a point; used to size icons. */
export function tileWidth(m: Pick<GameMap, "rows" | "cols">, row: number, col: number) {
  const a = project(m, row, col - 0.5), b = project(m, row, col + 0.5)
  return Math.hypot(b[0] - a[0], b[1] - a[1])
}
