"use client"

import { useEffect, useRef, useState } from "react"
import { btnGhost, btnPrimary } from "@/components/ui"
import { resultLabel } from "@/lib/combat"
import { explain } from "@/lib/explain"
import type { GameMap } from "@/lib/maps"
import { getOperator } from "@/lib/operators"
import type { Candidate, PlannedUnit, Progress } from "@/lib/solver"
import type { SolveRequest } from "@/lib/solver.worker"
import { statsAt } from "@/lib/stats"
import { fmtTime } from "@/lib/store"
import type { Character } from "@/lib/types"

const facing = { U: "up", R: "right", D: "down", L: "left" }

/** Runs the search over the owned characters and offers the best plan it finds. */
export function SolverPanel({ map, characters, onUse }: { map: GameMap; characters: Character[]; onUse: (plan: PlannedUnit[]) => void }) {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [running, setRunning] = useState(false)
  const [thorough, setThorough] = useState(false)
  const [failed, setFailed] = useState(false)
  const worker = useRef<Worker>(undefined)

  const roster: Candidate[] = characters.flatMap((c) => {
    const op = getOperator(c.gameId)
    if (!c.owned || !op) return []
    const { stats, range } = statsAt(op, c.elite, c.level, c)
    return [{ charId: c.id, position: op.position, attack: op.attack, targets: op.targets, airFirst: op.airFirst, stats, range }]
  })

  const stop = () => {
    worker.current?.terminate()
    setRunning(false)
  }
  useEffect(() => () => worker.current?.terminate(), [])

  function start() {
    worker.current?.terminate()
    setProgress(null)
    setFailed(false)
    setRunning(true)
    const w = new Worker(new URL("../lib/solver.worker.ts", import.meta.url), { type: "module" })
    worker.current = w
    w.onmessage = (e: MessageEvent<Progress>) => {
      setProgress(e.data)
      if (e.data.done) stop()
    }
    w.onerror = () => {
      stop()
      setFailed(true)
    }
    w.postMessage({ map, roster, iterations: thorough ? 10000 : 1500 } satisfies SolveRequest)
  }

  const name = (id: string) => characters.find((c) => c.id === id)?.name ?? "Unknown"

  return (
    <div className="mb-4 rounded-xl border-2 border-ash-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        {running
          ? <button type="button" onClick={stop} className={btnGhost}>Stop searching</button>
          : <button type="button" onClick={start} disabled={roster.length === 0} className={btnPrimary}>Search for a plan</button>}
        <label className="flex items-center gap-2 font-bold">
          <input type="checkbox" checked={thorough} disabled={running} onChange={(e) => setThorough(e.target.checked)} className="size-4 accent-ember-500" /> Search longer
        </label>
        <p className="text-ash-500">
          {roster.length === 0
            ? "Add owned characters from the game data on the Character Info page first."
            : `Tries placements of your ${roster.length} owned characters in the simulator. Runs in your browser, no AI.`}
        </p>
      </div>
      {failed && <p className="mt-2 font-bold text-ember-600" role="alert">The search stopped because of an error. Reload the page and try again.</p>}
      {progress && (
        <div className="mt-3" role="status">
          <p className="font-extrabold">
            {running ? "Searching" : progress.done ? "Finished" : "Stopped"}: {progress.tried} plans tried. Best so far: {resultLabel(progress.result)}
            {" "}(life lost {progress.result.lifeLost}, {progress.result.kills} of {map.spawns.length} enemies defeated)
          </p>
          <ul className="my-2 space-y-0.5">
            {[...progress.plan]
              .sort((a, b) => (progress.result.deployedAt[a.id] ?? Infinity) - (progress.result.deployedAt[b.id] ?? Infinity))
              .map((u) => {
                const at = progress.result.deployedAt[u.id]
                return <li key={u.id}><b>{at === undefined ? "Never deployed" : fmtTime(at)}</b> {name(u.charId)} at row {u.row + 1}, col {u.col + 1}, facing {facing[u.dir]}</li>
              })}
          </ul>
          {!running && progress.plan.length > 0 && (
            <ul className="mb-2 list-disc pl-5 text-ash-700">
              {explain(progress.result, progress.plan, (u) => name((u as PlannedUnit).charId)).map((line, i) => <li key={i}>{line}</li>)}
            </ul>
          )}
          {!running && progress.plan.length > 0 && (
            <button type="button" onClick={() => { onUse(progress.plan); setProgress(null) }} className={btnGhost}>Replace this solution&apos;s plan with it</button>
          )}
        </div>
      )}
    </div>
  )
}
