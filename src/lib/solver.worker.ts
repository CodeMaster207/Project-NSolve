// Runs the search off the page's main thread. Cancel by terminating the worker.
import type { GameMap } from "./maps.ts"
import { solve, type Candidate } from "./solver.ts"

export type SolveRequest = { map: GameMap; roster: Candidate[]; iterations: number }

self.onmessage = (e: MessageEvent<SolveRequest>) => {
  const { map, roster, iterations } = e.data
  for (const progress of solve(map, roster, { iterations })) self.postMessage(progress)
}
