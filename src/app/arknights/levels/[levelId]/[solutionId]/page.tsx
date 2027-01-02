"use client"

import Link from "next/link"
import { useParams } from "next/navigation"
import { useEffect, useMemo, useRef, useState } from "react"
import { Icon } from "@/components/Icon"
import { OperatorTile } from "@/components/OperatorTile"
import { SolverPanel } from "@/components/SolverPanel"
import { MapBoard, MapLegend, type BoardPlacement } from "@/components/MapBoard"
import { AiButton, PageTitle, btnGhost, card } from "@/components/ui"
import { frameAt, resultLabel, rotate, simulate } from "@/lib/combat"
import { explain } from "@/lib/explain"
import { canDeploy, deployHint, getMap } from "@/lib/maps"
import { getOperator } from "@/lib/operators"
import { toUnit } from "@/lib/plan"
import { statsAt } from "@/lib/stats"
import { seedCharacters } from "@/lib/seed"
import { mapDuration } from "@/lib/sim"
import { fmtTime, uid, useStore } from "@/lib/store"
import { RESULTS, type Character, type Placement, type Solution, type SolutionStore } from "@/lib/types"

const DIRS = ["R", "D", "L", "U"] as const
const SQUAD_SIZE = 12
const pill = (on: boolean) => `rounded-lg border-2 px-3 py-1 text-sm font-bold ${on ? "border-ash-900 bg-ash-900 text-white" : "border-ash-300 bg-white text-ash-700"}`

export default function LevelEdit() {
  const { levelId, solutionId } = useParams<{ levelId: string; solutionId: string }>()
  const [store, setStore, ready] = useStore<SolutionStore>("solutions", {})
  const [characters] = useStore<Character[]>("characters-v2", seedCharacters)
  const [view, setView] = useState<"map" | "details">("map")
  const [pool, setPool] = useState<"owned" | "all">("owned")
  const [q, setQ] = useState("")
  const [t, setT] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [speed, setSpeed] = useState(1)
  const [routes, setRoutes] = useState(true)
  const [picked, setPicked] = useState<string | null>(null)
  const [hover, setHover] = useState<[number, number] | null>(null)
  const [msg, setMsg] = useState("")
  const [dragId, setDragId] = useState<string | null>(null)
  const [squadOver, setSquadOver] = useState(false)

  const map = getMap(levelId)
  const sol = store[levelId]?.find((s) => s.id === solutionId)
  const placements = sol?.placements
  // Re-run the whole battle whenever the plan or a character changes.
  const sim = useMemo(() => {
    if (!map || !placements) return null
    const units = placements.flatMap((p) => {
      const ch = characters.find((c) => c.id === p.charId)
      const op = getOperator(ch?.gameId)
      return ch && op ? [toUnit(p, ch, op)] : []
    })
    return { result: simulate(map, units, { record: true }), ids: new Set(units.map((u) => u.id)), units }
  }, [map, placements, characters])
  // Blocked enemies take longer to arrive than unopposed ones.
  const duration = useMemo(() => (map ? Math.ceil(Math.max(mapDuration(map), sim?.result.end ?? 0)) : 0), [map, sim])
  const byId = (id: string) => characters.find((c) => c.id === id)

  // playback loop
  const tRef = useRef(t)
  tRef.current = t
  useEffect(() => {
    if (!playing) return
    let raf = 0, last = performance.now()
    const tick = (now: number) => {
      const next = tRef.current + ((now - last) / 1000) * speed
      last = now
      if (next >= duration) { setT(duration); setPlaying(false); return }
      setT(next)
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [playing, speed, duration])

  if (!ready) return null
  if (!map || !sol) {
    return (
      <>
        <PageTitle icon="map" title="Solution not found" />
        <Link href="/arknights/levels" className={btnGhost}><Icon name="back" className="size-4" /> Back to levels</Link>
      </>
    )
  }

  const patch = (p: Partial<Solution>) =>
    setStore((all) => ({
      ...all,
      [levelId]: (all[levelId] ?? []).map((s) => (s.id === sol.id ? { ...s, ...p, modified: new Date().toISOString().slice(0, 10) } : s)),
    }))

  const toggleSquad = (id: string) => {
    if (sol.squad.includes(id)) {
      patch({ squad: sol.squad.filter((x) => x !== id), placements: sol.placements.filter((p) => p.charId !== id) })
      if (picked === id) setPicked(null)
    } else if (sol.squad.length >= SQUAD_SIZE) setMsg(`A squad holds ${SQUAD_SIZE} characters.`)
    else patch({ squad: [...sol.squad, id] })
  }

  const retreated = (p: Placement, at: number) => p.retreat !== undefined && p.retreat <= at
  const defeated = (p: Placement, at: number) => !!outcome?.events.some((e) => e.type === "down" && e.unit === p.id && e.t <= at)
  /** Off the map at that time, so its tile is free again. */
  const gone = (p: Placement, at: number) => retreated(p, at) || defeated(p, at)
  const placed = (r: number, c: number) => sol.placements.find((p) => p.row === r && p.col === c && p.t <= t && !gone(p, t))
  const pickedChar = picked ? byId(picked) : null

  /** Deploys a character at the playhead time; adds them to the squad if they are not in it yet. */
  function deploy(charId: string, r: number, c: number) {
    const ch = byId(charId)
    if (!ch) return
    const tile = map!.grid[r][c]
    if (!"mra".includes(tile)) return setMsg("You can't deploy on that tile.")
    const position = getOperator(ch.gameId)?.position
    if (!canDeploy(tile, ch.cls, position)) return setMsg(`${ch.name} can only deploy on ${deployHint(ch.cls, position)}.`)
    if (sol!.placements.some((p) => p.row === r && p.col === c && p.charId !== charId && !gone(p, Math.floor(t)))) return setMsg("Another character is already deployed there.")
    const inSquad = sol!.squad.includes(charId)
    if (!inSquad && sol!.squad.length >= SQUAD_SIZE) return setMsg(`A squad holds ${SQUAD_SIZE} characters.`)
    const np: Placement = { id: uid(), charId, row: r, col: c, dir: "R", t: Math.floor(t) }
    patch({ squad: inSquad ? sol!.squad : [...sol!.squad, charId], placements: [...sol!.placements.filter((p) => p.charId !== charId), np] })
    setMsg(`${ch.name} deployed at ${fmtTime(np.t)}.`)
  }

  function tileClick(r: number, c: number) {
    const here = placed(r, c)
    if (here) {
      const next = DIRS[(DIRS.indexOf(here.dir) + 1) % 4]
      patch({ placements: sol!.placements.map((p) => (p.id === here.id ? { ...p, dir: next } : p)) })
      setMsg("Turned the character. Click again to keep turning.")
      return
    }
    if (!pickedChar) return setMsg("Pick a character from your squad first, or drag one onto the map.")
    deploy(pickedChar.id, r, c)
  }

  const DRAG = "nsolve-char:"
  const dragProps = (id: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => { e.dataTransfer.setData("text/plain", DRAG + id); e.dataTransfer.effectAllowed = "copyMove"; setDragId(id) },
    onDragEnd: () => { setDragId(null); setHover(null) },
  })
  const dropId = (e: React.DragEvent) => {
    const raw = e.dataTransfer.getData("text/plain")
    return raw.startsWith(DRAG) ? raw.slice(DRAG.length) : null
  }

  const frame = sim ? frameAt(sim.result.frames, t) : undefined
  const outcome = sim?.result
  /** What the simulation says about a placement at the playhead. */
  const unitState = (p: Placement) => {
    if (!sim?.ids.has(p.id)) return {}
    const hp = frame?.units.find((u) => u.id === p.id)?.hp
    return hp === undefined ? { faded: true } : { hp }
  }

  const board: BoardPlacement[] = sol.placements
    // a defeated character stays, faded, until someone else takes the tile
    .filter((p) => p.t <= t && !retreated(p, t) && !(defeated(p, t) && placed(p.row, p.col)))
    .map((p) => ({ ...unitState(p), id: p.id, label: (byId(p.charId)?.name ?? "?").replace(/^Example /, "").slice(0, 2), name: byId(p.charId)?.name ?? "Unknown", cls: byId(p.charId)?.cls, gameId: byId(p.charId)?.gameId, rarity: byId(p.charId)?.rarity, row: p.row, col: p.col, dir: p.dir, selected: p.charId === picked }))

  const tintChar = dragId ? byId(dragId) : pickedChar
  const legal = tintChar && hover
    ? (r: number, c: number) => (r === hover[0] && c === hover[1] ? !placed(r, c) && canDeploy(map.grid[r][c], tintChar.cls, getOperator(tintChar.gameId)?.position) : null)
    : undefined

  // Attack range: of the picked character where placed, or under the pointer before placing.
  const pickedPlaced = sol.placements.find((p) => p.charId === picked)
  const rangeAt = pickedPlaced ?? (tintChar && hover ? { row: hover[0], col: hover[1], dir: "R" as const } : null)
  const rangeChar = pickedPlaced ? pickedChar : tintChar
  const rangeOp = getOperator(rangeChar?.gameId)
  const range = rangeAt && rangeChar && rangeOp
    ? statsAt(rangeOp, rangeChar.elite, rangeChar.level).range.map((o) => rotate(o, rangeAt.dir)).map(([r, c]) => [rangeAt.row + r, rangeAt.col + c] as [number, number])
    : undefined

  // A unit waiting for DP arrives later than planned, and one that never arrives cannot retreat.
  const onMapAt = (p: Placement) => (sim?.ids.has(p.id) ? (sim.result.deployedAt[p.id] ?? Infinity) : p.t)
  const setRetreat = (id: string, retreat: number | undefined) => {
    const me = sol.placements.find((p) => p.id === id)!
    if (retreat === undefined && sol.placements.some((p) => p.id !== id && p.row === me.row && p.col === me.col && p.t > me.t)) {
      return setMsg("Someone else uses that tile later. Remove them before cancelling the retreat.")
    }
    patch({ placements: sol.placements.map((p) => (p.id === id ? { ...p, retreat } : p)) })
  }
  const unitName = (id: string) => byId(sol.placements.find((p) => p.id === id)?.charId ?? "")?.name ?? "Unknown"

  const candidates = characters.filter((c) => (pool === "all" || c.owned) && c.name.toLowerCase().includes(q.toLowerCase()))
  const pct = (s: number) => `${(s / duration) * 100}%`
  const ordered = [...sol.placements].sort((a, b) => a.t - b.t)

  return (
    <>
      <PageTitle icon="edit" title={`Arknights: Level Placement (Edit) - ${map.code} ${map.name}`} sub={sol.name} />
      <div className="mb-4 flex flex-wrap gap-2">
        <Link href="/arknights/levels" className={btnGhost}><Icon name="back" className="size-4" /> Back</Link>
        <AiButton>Solve with AI</AiButton>
      </div>

      <SolverPanel
        key={levelId}
        map={map}
        characters={characters}
        onUse={(plan) => {
          patch({ squad: plan.map((u) => u.charId), placements: plan.map((u) => ({ id: uid(), charId: u.charId, row: u.row, col: u.col, dir: u.dir, t: u.t })) })
          setT(0)
          setPlaying(false)
          setMsg("Plan applied. Press Play to watch it.")
        }}
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_24rem]">
        <section className={`${card} p-5`}>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1">
              <button type="button" onClick={() => setView("map")} className={pill(view === "map")}>Map View</button>
              <button type="button" onClick={() => setView("details")} className={pill(view === "details")}>Details View</button>
            </div>
            <label className="flex items-center gap-2 text-sm font-bold">
              <input type="checkbox" checked={routes} onChange={(e) => setRoutes(e.target.checked)} className="size-4 accent-ember-500" /> Enemy routes
            </label>
          </div>

          {view === "map" ? (
            <MapBoard map={map} t={t} enemies={frame?.enemies} range={range} showRoutes={routes} placements={board} onTileClick={tileClick} onHoverTile={setHover} onDropTile={(r, c, e) => { const id = dropId(e); setDragId(null); if (id) deploy(id, r, c) }} legal={legal} />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              <div>
                <h3 className="mb-1 font-extrabold">Deployments</h3>
                {ordered.length === 0 ? <p className="text-sm text-ash-500">Nothing deployed yet.</p> : (
                  <ul className="space-y-1 text-sm">
                    {ordered.map((p) => (
                      <li key={p.id} className="flex items-center justify-between rounded-lg bg-ash-50 px-3 py-1.5">
                        <span><b>{fmtTime(p.t)}</b> {byId(p.charId)?.name ?? "Unknown"} at row {p.row + 1}, col {p.col + 1} facing {p.dir}{p.retreat === undefined ? "" : `, retreats ${fmtTime(p.retreat)}`}</span>
                        <button type="button" onClick={() => patch({ placements: sol.placements.filter((x) => x.id !== p.id) })} className="font-bold text-ember-600">Remove</button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div>
                <h3 className="mb-1 font-extrabold">Enemy waves ({map.spawns.length})</h3>
                <ul className="max-h-72 space-y-1 overflow-y-auto text-sm">
                  {map.spawns.map((s, i) => (
                    <li key={i} className={`rounded-lg px-3 py-1 ${(outcome?.spawnedAt[i] ?? s.t) <= t ? "bg-ember-100" : "bg-ash-50"}`}><b>{fmtTime(outcome?.spawnedAt[i] ?? s.t)}</b> {map.enemies[s.e].name}{map.enemies[s.e].flying ? " (flying)" : ""}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
          <div className="mt-2"><MapLegend /></div>
          {outcome && frame && (
            <div className="mt-2 rounded-xl border-2 border-ash-200 p-3 text-sm">
              <p className="font-extrabold">Simulated result: {resultLabel(outcome)}</p>
              <p className="text-ash-700">Life lost {outcome.lifeLost}, defeated {outcome.kills} of {map.spawns.length} enemies, decided at {fmtTime(outcome.time)}.
                {outcome.downed.length > 0 && ` Operators defeated: ${outcome.downed.length}.`}</p>
              <p className="text-ash-700">At the playhead: DP {frame.dp}, life {frame.life}.</p>
              {sol.placements.length > sim!.ids.size && <p className="font-bold text-ember-600">Characters without game stats (added by hand, or since deleted) are left out of the simulation.</p>}
              {sim!.units.length > 0 && (
                <details className="mt-1">
                  <summary className="cursor-pointer font-bold">What each character did</summary>
                  <ul className="mt-1 list-disc pl-5">
                    {explain(outcome, sim!.units, (u) => unitName(u.id)).map((line, i) => <li key={i}>{line}</li>)}
                  </ul>
                </details>
              )}
              <p className="mt-1 text-xs text-ash-500">An estimate: skills, talents, module effects, redeploying and splash or chain attacks are not modelled, and it has not been checked against the real game.</p>
            </div>
          )}
          <p className="mt-2 min-h-5 text-sm font-bold text-ash-700" role="status">{msg || (pickedChar ? `Placing ${pickedChar.name}: click a tile.` : "Pick a character, then click a tile to deploy at the playhead time.")}</p>

          <div className="mt-3 rounded-xl bg-ash-50 p-4">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <button type="button" onClick={() => { if (t >= duration) setT(0); setPlaying((p) => !p) }} className={pill(playing)}>{playing ? "Pause" : "Play"}</button>
              <button type="button" onClick={() => { setPlaying(false); setT(0) }} className={pill(false)}>Restart</button>
              {[1, 2, 4].map((s) => <button key={s} type="button" onClick={() => setSpeed(s)} className={pill(speed === s)}>{s}x</button>)}
              <span className="ml-auto text-sm font-extrabold">{fmtTime(t)} / {fmtTime(duration)}</span>
            </div>
            <div className="relative">
              <input type="range" min={0} max={duration} step={0.1} value={t} aria-label="Playhead" onChange={(e) => { setPlaying(false); setT(Number(e.target.value)) }} className="relative z-10 w-full" />
              <div className="pointer-events-none absolute inset-x-0 top-1/2 h-3 -translate-y-1/2 overflow-hidden rounded-full bg-ash-200" aria-hidden>
                <div className="absolute h-full bg-ember-100" style={{ left: pct(sol.keepFrom), width: pct(sol.keepTo - sol.keepFrom) }} />
              </div>
              {outcome?.events.map((e, i) =>
                e.type === "deploy" ? null : (
                  <span key={i} title={`${fmtTime(e.t)} ${e.type === "leak" ? `${map.enemies[map.spawns[e.spawn].e].name} got through` : `${unitName(e.unit)} ${e.type === "down" ? "was defeated" : "retreated"}`}`} className={`absolute -top-2 h-2 w-1 -translate-x-1/2 rounded-sm ${e.type === "leak" ? "bg-ash-900" : e.type === "down" ? "bg-ember-900" : "bg-ash-500"}`} style={{ left: pct(e.t) }} />
                ),
              )}
              {sol.placements.map((p) => (
                <span key={p.id} title={`${fmtTime(p.t)} ${byId(p.charId)?.name ?? ""} deployed`} className="absolute -bottom-3 size-2 -translate-x-1/2 rotate-45 bg-ember-500" style={{ left: pct(p.t) }} />
              ))}
            </div>
            <p className="mt-4 text-xs text-ash-500">Red diamonds mark deployments; marks above the bar show enemies getting through (black), characters defeated (dark red) and retreats (gray). The shaded stretch is the part you keep. Enemies follow the real wave schedule and routes. A faded character is waiting for DP or has been defeated.</p>
            <div className="mt-2 space-y-1">
              <label className="flex items-center gap-3 text-sm font-bold"><span className="w-12">From</span>
                <input type="range" min={0} max={duration} value={sol.keepFrom} onChange={(e) => patch({ keepFrom: Math.min(Number(e.target.value), sol.keepTo) })} className="flex-1" /><span className="w-12 text-right">{fmtTime(sol.keepFrom)}</span></label>
              <label className="flex items-center gap-3 text-sm font-bold"><span className="w-12">To</span>
                <input type="range" min={0} max={duration} value={sol.keepTo} onChange={(e) => patch({ keepTo: Math.max(Number(e.target.value), sol.keepFrom) })} className="flex-1" /><span className="w-12 text-right">{fmtTime(sol.keepTo)}</span></label>
            </div>
          </div>
        </section>

        <aside className={`${card} p-5`}>
          <h2 className="mb-1 font-extrabold">Current squad ({sol.squad.length}/{SQUAD_SIZE})</h2>
          <p className="mb-2 text-xs text-ash-500">Click a squad member, then a tile, or drag them onto the map to deploy.</p>
          <ul
            className={`mb-4 min-h-14 space-y-1 rounded-xl border-2 border-dashed p-1 ${squadOver ? "border-ember-500 bg-ember-100" : "border-transparent"}`}
            onDragOver={(e) => { e.preventDefault(); setSquadOver(true) }}
            onDragLeave={() => setSquadOver(false)}
            onDrop={(e) => { e.preventDefault(); setSquadOver(false); const id = dropId(e); setDragId(null); if (id && !sol.squad.includes(id)) toggleSquad(id) }}
          >
            {sol.squad.length === 0 && <li className="p-2 text-sm text-ash-500">No characters picked yet. Drag characters here, or click them below.</li>}
            {sol.squad.map((id) => {
              const c = byId(id)
              const p = sol.placements.find((x) => x.charId === id)
              return (
                <li key={id} {...dragProps(id)} className={`flex cursor-grab items-center justify-between rounded-lg border-2 px-3 py-1.5 text-sm font-bold ${picked === id ? "border-ember-500 bg-ember-100" : "border-transparent bg-ash-50"}`}>
                  <button type="button" onClick={() => { setPicked(picked === id ? null : id); setMsg("") }} className="flex flex-1 items-center gap-3 text-left">
                    <OperatorTile name={c?.name ?? "?"} cls={c?.cls} gameId={c?.gameId} rarity={c?.rarity} size={44} showName={false} selected={picked === id} />
                    <span>{c ? c.name : "Unknown character"}<br /><span className="text-xs font-normal text-ash-500">{c?.cls} · {p ? `placed ${fmtTime(p.t)}` : "not placed"}</span></span>
                  </button>
                  {p && (p.retreat !== undefined
                    ? <button type="button" onClick={() => setRetreat(p.id, undefined)} title="Cancel the retreat" className="mr-3 text-ash-500">Retreats {fmtTime(p.retreat)} ×</button>
                    : t > onMapAt(p) && !defeated(p, t) && <button type="button" onClick={() => setRetreat(p.id, Math.max(Math.round(t), Math.floor(onMapAt(p)) + 1))} className="mr-3 text-ash-700">Retreat at {fmtTime(t)}</button>)}
                  <button type="button" onClick={() => toggleSquad(id)} aria-label="Remove from squad" className="text-ember-600">Remove</button>
                </li>
              )
            })}
          </ul>

          <label className="mb-3 block text-sm font-bold">Support unit
            <select value={sol.support ?? ""} onChange={(e) => patch({ support: e.target.value || null })} className="mt-1 w-full">
              <option value="">None</option>
              {characters.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </label>
          <label className="mb-3 block text-sm font-bold">Result (from your own run)
            <select value={sol.result} onChange={(e) => patch({ result: e.target.value })} className="mt-1 w-full">{RESULTS.map((r) => <option key={r}>{r}</option>)}</select>
          </label>
          <label className="mb-4 block text-sm font-bold">Challenge mode
            <input value={sol.challenge} onChange={(e) => patch({ challenge: e.target.value })} className="mt-1 w-full" />
          </label>

          <div className="mb-2 flex gap-1">
            <button type="button" onClick={() => setPool("owned")} className={pill(pool === "owned")}>All characters owned</button>
            <button type="button" onClick={() => setPool("all")} className={pill(pool === "all")}>All characters</button>
          </div>
          <input aria-label="Search characters" placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} className="mb-2 w-full" />
          <ul className="max-h-56 space-y-1 overflow-y-auto">
            {candidates.map((c) => (
              <li key={c.id} {...dragProps(c.id)} className="cursor-grab">
                <button type="button" onClick={() => toggleSquad(c.id)} className={`flex w-full items-center justify-between rounded-lg border-2 px-3 py-1.5 text-left text-sm font-bold ${sol.squad.includes(c.id) ? "border-ember-500 bg-ember-100" : "border-ash-200 bg-white hover:bg-ash-50"}`}>
                  <span className="flex items-center gap-3"><OperatorTile name={c.name} cls={c.cls} gameId={c.gameId} rarity={c.rarity} size={36} showName={false} /><span>{c.name} <span className="font-normal text-ash-500">{c.cls}</span></span></span>
                  {sol.squad.includes(c.id) && <Icon name="check" className="size-4 text-ember-600" />}
                </button>
              </li>
            ))}
            {candidates.length === 0 && <li className="text-sm text-ash-500">No characters. Add some on the Character Info page.</li>}
          </ul>
          <p className="mt-3 text-xs text-ash-500">Drag a character into the squad, or straight onto a map tile. Character data comes from the Character Info page. Changes save automatically.</p>
        </aside>
      </div>
    </>
  )
}
