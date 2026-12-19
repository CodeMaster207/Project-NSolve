"use client"

import Link from "next/link"
import { useState } from "react"
import { Icon } from "@/components/Icon"
import { MapBoard, MapLegend } from "@/components/MapBoard"
import { Badge, PageTitle, btnGhost, btnPrimary, card } from "@/components/ui"
import { gameMaps } from "@/lib/maps"
import { mapDuration } from "@/lib/sim"
import { fmtTime, uid, useStore } from "@/lib/store"
import type { Solution, SolutionStore } from "@/lib/types"

export const isSolved = (list: Solution[]) => list.some((s) => s.result !== "Not run" && s.result !== "Failed")

export default function LevelSelection() {
  const [store, setStore, ready] = useStore<SolutionStore>("solutions", {})
  const [q, setQ] = useState("")
  const [levelId, setLevelId] = useState<string>(gameMaps[0].id)
  const [solId, setSolId] = useState<string | null>(null)

  const shown = gameMaps.filter((m) => `${m.code} ${m.name}`.toLowerCase().includes(q.toLowerCase()))
  const map = gameMaps.find((m) => m.id === levelId) ?? gameMaps[0]
  const sols = store[map.id] ?? []
  const solution = sols.find((s) => s.id === solId) ?? null

  function addSolution() {
    const s: Solution = {
      id: uid(),
      name: `Solution ${sols.length + 1}`,
      modified: new Date().toISOString().slice(0, 10),
      result: "Not run",
      challenge: "-",
      keepFrom: 0,
      keepTo: mapDuration(map),
      squad: [],
      support: null,
      placements: [],
    }
    setStore((p) => ({ ...p, [map.id]: [...(p[map.id] ?? []), s] }))
    setSolId(s.id)
  }

  return (
    <>
      <PageTitle icon="map" title="Arknights: Level Placement" sub="Select a level, then add or edit a solution" />
      <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
        <section className={`${card} p-5`}>
          <input aria-label="Search levels" placeholder="Search level name..." value={q} onChange={(e) => setQ(e.target.value)} className="mb-4 w-full" />
          {ready && (
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b-2 border-ash-200 text-ash-500">
                  <th className="py-2">Level Name</th>
                  <th>Num. of Solutions</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {shown.map((m) => {
                  const list = store[m.id] ?? []
                  return (
                    <tr key={m.id} onClick={() => { setLevelId(m.id); setSolId(null) }} className={`cursor-pointer border-b border-ash-100 hover:bg-ash-50 ${m.id === map.id ? "bg-ash-100" : ""}`}>
                      <td className="py-2.5 font-bold">{m.code} <span className="font-normal text-ash-500">{m.name}</span></td>
                      <td>{list.length}</td>
                      <td><Badge tone={isSolved(list) ? "ok" : "gray"}>{isSolved(list) ? "Solved" : "Unsolved"}</Badge></td>
                    </tr>
                  )
                })}
                {shown.length === 0 && <tr><td colSpan={3} className="py-6 text-center text-ash-500">No levels match.</td></tr>}
              </tbody>
            </table>
          )}
          <p className="mt-4 text-xs text-ash-500">Maps are real stage layouts from the game data. More levels can be added later.</p>
        </section>

        <aside className={`${card} p-5`}>
          <h2 className="mb-1 font-extrabold">{map.code} {map.name}</h2>
          <p className="mb-3 text-sm text-ash-500">{solution ? `Solution preview: ${solution.name}` : "Map preview"} · {map.limit} deployments · {map.life} life points</p>
          <MapBoard map={map} showEnemies={false} showRoutes />
          <div className="mt-2"><MapLegend /></div>
          <p className="mt-1 text-xs text-ash-500">Dashed red lines are enemy routes.</p>

          <div className="my-4 flex flex-wrap gap-2">
            {sols.map((s) => (
              <button key={s.id} type="button" onClick={() => setSolId(s.id)} className={`rounded-lg border-2 px-3 py-1 text-sm font-bold ${s.id === solId ? "border-ash-900 bg-ash-900 text-white" : "border-ash-300 bg-white text-ash-700"}`}>{s.name}</button>
            ))}
            <button type="button" onClick={addSolution} className={btnGhost}><Icon name="plus" className="size-4" /> Add a new solution</button>
          </div>
          {solution && (
            <>
              <dl className="mb-4 grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                <dt className="text-ash-500">Date modified</dt><dd className="font-bold">{solution.modified}</dd>
                <dt className="text-ash-500">Result</dt><dd className="font-bold">{solution.result}</dd>
                <dt className="text-ash-500">Challenge Mode</dt><dd className="font-bold">{solution.challenge}</dd>
                <dt className="text-ash-500">Time Elapsed</dt><dd className="font-bold">{fmtTime(solution.keepTo - solution.keepFrom)}</dd>
                <dt className="text-ash-500">Deployed</dt><dd className="font-bold">{solution.placements.length} of {map.limit}</dd>
              </dl>
              <Link href={`/arknights/levels/${map.id}/${solution.id}`} className={`${btnPrimary} w-full`}><Icon name="edit" className="size-4" /> Edit solution</Link>
            </>
          )}
        </aside>
      </div>
    </>
  )
}
