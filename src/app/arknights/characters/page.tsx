"use client"

import { useMemo, useState } from "react"
import { Icon } from "@/components/Icon"
import { OperatorTile } from "@/components/OperatorTile"
import { PageTitle, btnDanger, btnGhost, btnPrimary, card } from "@/components/ui"
import { gameOperators, getOperator, operatorSource } from "@/lib/operators"
import { seedCharacters } from "@/lib/seed"
import { statsAt, type Operator } from "@/lib/stats"
import { uid, useStore } from "@/lib/store"
import type { Character } from "@/lib/types"

const classes = ["Vanguard", "Guard", "Defender", "Sniper", "Caster", "Medic", "Supporter", "Specialist"]
const SOURCE = operatorSource.name

export default function Characters() {
  const [chars, setChars, ready] = useStore<Character[]>("characters-v2", seedCharacters)
  const [q, setQ] = useState("")
  const [cls, setCls] = useState("All")
  const [sel, setSel] = useState<string | null>(null)
  const [adding, setAdding] = useState(false)
  const [pickQ, setPickQ] = useState("")
  const [manual, setManual] = useState({ name: "", cls: "Defender" })

  const shown = chars.filter((c) => (cls === "All" || c.cls === cls) && c.name.toLowerCase().includes(q.toLowerCase()))
  const cur = chars.find((c) => c.id === sel) ?? null
  const op = getOperator(cur?.gameId)
  const game = cur && op ? statsAt(op, cur.elite, cur.level, cur) : null
  const maxLevel = game?.maxLevel ?? 90
  const patch = (p: Partial<Character>) => cur && setChars((all) => all.map((c) => (c.id === cur.id ? { ...c, ...p } : c)))

  const matches = useMemo(() => {
    const s = pickQ.trim().toLowerCase()
    return s ? gameOperators.filter((o) => o.name.toLowerCase().includes(s)).slice(0, 12) : []
  }, [pickQ])

  function addFromGame(o: Operator) {
    const existing = chars.find((c) => c.gameId === o.id)
    if (existing) { setSel(existing.id); setAdding(false); return }
    const c: Character = { id: uid(), gameId: o.id, rarity: o.rarity, name: o.name, cls: o.cls, elite: 0, level: 1, stats: "", source: SOURCE, owned: true }
    setChars((p) => [...p, c])
    setSel(c.id)
    setPickQ("")
    setAdding(false)
  }

  function addManual() {
    if (!manual.name.trim()) return
    const c: Character = { id: uid(), name: manual.name.trim(), cls: manual.cls, elite: 0, level: 1, stats: "", source: "", owned: true }
    setChars((p) => [...p, c])
    setSel(c.id)
    setManual({ name: "", cls: "Defender" })
    setAdding(false)
  }

  return (
    <>
      <PageTitle icon="users" title="Arknights: Character Info" sub="Stats here are the default for the Level Placement page" />
      <div className="grid gap-6 lg:grid-cols-[1fr_22rem]">
        <section className={`${card} min-w-0 p-5`}>
          <div className="mb-4 flex flex-wrap gap-2">
            <input aria-label="Search characters" placeholder="Search..." value={q} onChange={(e) => setQ(e.target.value)} className="min-w-40 flex-1" />
            <select aria-label="Filter by class" value={cls} onChange={(e) => setCls(e.target.value)}>
              <option>All</option>
              {classes.map((c) => <option key={c}>{c}</option>)}
            </select>
            <button type="button" onClick={() => setAdding((a) => !a)} className={btnPrimary}><Icon name="plus" className="size-4" /> Add new character</button>
          </div>

          {adding && (
            <div className="mb-4 rounded-xl border-2 border-ash-200 bg-ash-50 p-4">
              <label className="block text-sm font-bold">Pick from the game data ({gameOperators.length} operators)
                <input placeholder="Type an operator name..." value={pickQ} onChange={(e) => setPickQ(e.target.value)} className="mt-1 w-full" autoFocus />
              </label>
              {matches.length > 0 && (
                <ul className="mt-3 grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-3">
                  {matches.map((o) => (
                    <li key={o.id}>
                      <button type="button" onClick={() => addFromGame(o)} className="w-full rounded-lg p-1 hover:bg-white" title={`Add ${o.name}`}>
                        <OperatorTile name={o.name} cls={o.cls} rarity={o.rarity} gameId={o.id} size={64} />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {pickQ.trim() && matches.length === 0 && <p className="mt-2 text-sm text-ash-500">No operator by that name.</p>}
              <details className="mt-3">
                <summary className="cursor-pointer text-sm font-bold text-ash-700">Or add one by hand</summary>
                <div className="mt-2 flex flex-wrap gap-2">
                  <input aria-label="Name" placeholder="Name" value={manual.name} onChange={(e) => setManual({ ...manual, name: e.target.value })} />
                  <select aria-label="Class" value={manual.cls} onChange={(e) => setManual({ ...manual, cls: e.target.value })}>{classes.map((c) => <option key={c}>{c}</option>)}</select>
                  <button type="button" onClick={addManual} className={btnGhost}>Add</button>
                </div>
              </details>
              <p className="mt-3 text-xs text-ash-500">Dropping a screenshot to add characters with AI comes with the AI integration.</p>
            </div>
          )}

          {ready && (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(5.25rem,1fr))] gap-3">
              {shown.map((c) => (
                <li key={c.id}>
                  <button type="button" onClick={() => setSel(c.id)} className={`w-full rounded-lg p-1.5 ${c.id === sel ? "bg-ember-100" : "hover:bg-ash-50"}`}>
                    <OperatorTile name={c.name} cls={c.cls} rarity={c.rarity} gameId={c.gameId} size={72} selected={c.id === sel} dim={!c.owned} />
                  </button>
                </li>
              ))}
              {shown.length === 0 && <li className="col-span-full text-sm text-ash-500">No characters match.</li>}
            </ul>
          )}
          <div className="mt-4 grid h-20 place-items-center rounded-xl border-2 border-dashed border-ash-300 text-sm text-ash-500">Drop screenshot to auto-add with AI (coming soon)</div>
        </section>

        <aside className={`${card} min-w-0 p-5`}>
          {!cur ? (
            <p className="text-sm text-ash-500">Select a character to see their stats.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <OperatorTile name={cur.name} cls={cur.cls} gameId={cur.gameId} rarity={cur.rarity} size={72} showName={false} />
                <div>
                  <h2 className="text-lg font-extrabold leading-tight">{cur.name}</h2>
                  <p className="text-sm text-ash-500">{cur.cls}{cur.rarity ? ` · ${cur.rarity}-star` : ""}</p>
                </div>
              </div>
              <label className="block text-sm font-bold">Rank (Elite)
                <select value={game?.elite ?? cur.elite} onChange={(e) => patch({ elite: Number(e.target.value) as 0 | 1 | 2 })} className="mt-1 w-full">
                  {[0, 1, 2].slice(0, op?.phases.length ?? 3).map((e) => <option key={e} value={e}>Elite {e}</option>)}
                </select>
              </label>
              <label className="block text-sm font-bold">Level: {game?.level ?? cur.level} / {maxLevel}
                <input type="range" min={1} max={maxLevel} value={game?.level ?? cur.level} onChange={(e) => patch({ level: Number(e.target.value) })} className="mt-1 w-full" />
              </label>
              {op && (
                <div className="grid grid-cols-2 gap-3">
                  <label className="block text-sm font-bold">Trust: {cur.trust ?? 0}%
                    <input type="range" min={0} max={100} value={cur.trust ?? 0} onChange={(e) => patch({ trust: Number(e.target.value) })} className="mt-1 w-full" />
                  </label>
                  <label className="block text-sm font-bold">Potential
                    <select value={cur.potential ?? 1} onChange={(e) => patch({ potential: Number(e.target.value) })} className="mt-1 w-full">
                      {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n}</option>)}
                    </select>
                  </label>
                </div>
              )}
              {op && game && (op.modules?.length ?? 0) > 0 && (
                <label className="block text-sm font-bold">Module
                  <select value={cur.module ? `${cur.module.index}:${cur.module.stage}` : ""} onChange={(e) => { const [index, stage] = e.target.value.split(":").map(Number); patch({ module: e.target.value ? { index, stage } : undefined }) }} className="mt-1 w-full">
                    <option value="">None</option>
                    {op.modules!.flatMap((m, index) => m.stages.map((_, k) => (
                      <option key={`${index}:${k}`} value={`${index}:${k + 1}`} disabled={game.elite < 2 || game.level < m.level}>{m.name} stage {k + 1} (Elite 2 level {m.level})</option>
                    )))}
                  </select>
                </label>
              )}
              {game && op && (
                <div className="rounded-xl bg-ash-50 p-3 text-sm">
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
                    {([
                      ["HP", game.stats.hp], ["ATK", game.stats.atk], ["DEF", game.stats.def], ["RES", game.stats.res],
                      ["DP cost", game.stats.cost], ["Block", game.stats.block], ["Attack every", `${game.stats.interval.toFixed(2)}s`], ["Position", op.position],
                    ] as const).map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-2"><dt className="text-ash-500">{k}</dt><dd className="font-extrabold">{v}</dd></div>
                    ))}
                  </dl>
                  <p className="mt-2 text-xs text-ash-500">From {operatorSource.name}, fetched {operatorSource.fetched}. Talents, skills and module effects are not included.</p>
                </div>
              )}
              <label className="block text-sm font-bold">{op ? "Notes" : "Stats"}
                <textarea value={cur.stats} onChange={(e) => patch({ stats: e.target.value })} rows={3} className="mt-1 w-full" />
              </label>
              <label className="block text-sm font-bold">Source (which website)
                <input value={cur.source} onChange={(e) => patch({ source: e.target.value })} className="mt-1 w-full" />
              </label>
              <label className="flex items-center gap-2 text-sm font-bold">
                <input type="checkbox" checked={cur.owned} onChange={(e) => patch({ owned: e.target.checked })} className="size-4 accent-ember-500" /> Owned
              </label>
              <button type="button" onClick={() => { setChars((all) => all.filter((c) => c.id !== cur.id)); setSel(null) }} className={btnDanger}><Icon name="trash" className="size-4" /> Delete</button>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
