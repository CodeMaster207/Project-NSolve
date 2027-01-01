// Pure helpers for the farm Map View.

/** X and Z from a coordinate string like "X=50, Y=100, Z=200". */
export function parseXZ(coords: string): [number, number] | null {
  const x = /X\s*=\s*(-?\d+)/i.exec(coords), z = /Z\s*=\s*(-?\d+)/i.exec(coords)
  return x && z ? [Number(x[1]), Number(z[1])] : null
}

/**
 * Places points as percentages of a box, fitted to whatever area they cover,
 * with the same scale on both axes (`aspect` is width / height of the box).
 */
export function fitPoints(points: [number, number][], aspect = 16 / 9, margin = 12) {
  const xs = points.map((p) => p[0]), zs = points.map((p) => p[1])
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2, midZ = (Math.min(...zs) + Math.max(...zs)) / 2
  const span = 100 - margin * 2
  // percent of the box's width per block; at least 16 blocks across, so near points do not fly apart
  const scale = Math.min(span / Math.max(16, Math.max(...xs) - Math.min(...xs)), span / aspect / Math.max(16, Math.max(...zs) - Math.min(...zs)))
  return points.map(([x, z], i) => {
    const top = 50 + (z - midZ) * scale * aspect
    // farms at the same X and Z (different heights) are fanned out, or only one could be clicked
    const above = points.slice(0, i).filter((p) => p[0] === x && p[1] === z).length
    return { left: 50 + (x - midX) * scale, top: top + above * (top > 50 ? -9 : 9) }
  })
}
