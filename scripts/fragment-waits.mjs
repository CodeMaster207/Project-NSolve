const length = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1])

/**
 * Turns "wait until this long after the fragment started" into a plain number of
 * seconds for one enemy, from when it would reach that point if nothing stopped it.
 *
 * @param {{ path: number[][], waits: [number, number, boolean?][] }} route
 *   `waits` are [path index, seconds, isUntilFragmentTime] in walking order.
 * @param {number} speed tiles per second
 * @param {number} spawn when the enemy appears, in seconds
 * @param {number} fragmentStart when its fragment started, on the same clock
 * @returns {[number, number][]} [path index, seconds to wait]
 */
export function resolveWaits(route, speed, spawn, fragmentStart) {
  let clock = spawn, at = 0
  return route.waits.map(([index, time, until]) => {
    for (; at < index; at++) clock += length(route.path[at], route.path[at + 1]) / speed
    const wait = until ? +Math.max(0, fragmentStart + time - clock).toFixed(2) : time
    clock += wait
    return [index, wait]
  })
}
