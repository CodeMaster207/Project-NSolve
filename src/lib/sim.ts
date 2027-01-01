import type { GameMap } from "./maps.ts"

/** Seconds an enemy takes to walk its route, including any waiting at checkpoints. */
export function travelTime(m: GameMap, spawnIdx: number) {
  const s = m.spawns[spawnIdx]
  const route = m.routes[s.r]
  if (!route) return 0
  const speed = m.enemies[s.e].speed || 1
  let steps = 0
  for (let i = 0; i + 1 < route.path.length; i++) {
    steps += Math.hypot(route.path[i + 1][0] - route.path[i][0], route.path[i + 1][1] - route.path[i][1])
  }
  return steps / speed + route.waits.reduce((a, [, w]) => a + w, 0)
}

/** Length of the preview: the last enemy has reached the base. */
export function mapDuration(m: GameMap) {
  let end = 0
  m.spawns.forEach((s, i) => (end = Math.max(end, s.t + travelTime(m, i))))
  return Math.ceil(end) + 1
}

/**
 * Where an enemy is at time t, in tile units [row, col] (tile centers are whole
 * numbers). Null before it spawns and after it reaches the base. Movement only:
 * operators do not block or fight yet.
 */
export function enemyAt(m: GameMap, spawnIdx: number, t: number): [number, number] | null {
  const s = m.spawns[spawnIdx]
  const route = m.routes[s.r]
  if (!route || t < s.t) return null
  const speed = m.enemies[s.e].speed || 1
  let left = t - s.t
  const { path } = route
  for (let i = 0; i + 1 < path.length; i++) {
    const wait = route.waits.reduce((a, [idx, w]) => (idx === i ? a + w : a), 0)
    if (left < wait) return path[i]
    left -= wait
    const len = Math.hypot(path[i + 1][0] - path[i][0], path[i + 1][1] - path[i][1])
    const need = len / speed
    if (left < need) {
      const f = left / need
      return [path[i][0] + (path[i + 1][0] - path[i][0]) * f, path[i][1] + (path[i + 1][1] - path[i][1]) * f]
    }
    left -= need
  }
  return null
}
