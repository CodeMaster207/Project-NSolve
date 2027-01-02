export function resolveWaits(
  route: { path: number[][]; waits: (number | boolean)[][] },
  speed: number,
  spawn: number,
  fragmentStart: number,
): [number, number][]
