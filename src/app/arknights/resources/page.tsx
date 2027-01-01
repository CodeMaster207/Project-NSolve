"use client"

import { useState } from "react"
import { FarmingPanel } from "@/components/FarmingPanel"
import { Icon } from "@/components/Icon"
import { OperatorTile } from "@/components/OperatorTile"
import { PageTitle, btnDanger, card } from "@/components/ui"
import data from "@/data/materials.json"
import { craftBreakdown, emptyProgress, shortfall, totalCost, type Goal, type MaterialData, type Progress } from "@/lib/materials"
import { gameOperators, getOperator } from "@/lib/operators"
import { seedCharacters } from "@/lib/seed"
import { uid, useStore } from "@/lib/store"
import type { Character } from "@/lib/types"

const materials = data as unknown as MaterialData
const itemIcon = (icon: string) => `https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main/item/${icon}.png`
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i)
const num = (n: number) => n.toLocaleString("en-US")

function Pick({ label, value, options, onChange }: { label: string; value: number; options: number[]; onChange: (v: number) => void }) {
  return (
    <label className="flex flex-col text-xs font-bold text-ash-500">
      {label}
      <select aria-label={label} value={value} onChange={(e) => onChange(Number(e.target.value))} className="mt-0.5">
        {options.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </label>
  )
}

function ProgressRow({ title, gameId, value, onChange }: { title: string; gameId: string; value: Progress; onChange: (p: Progress) => void }) {
  const op = materials.operators[gameId]
  // saved data can name a rank this operator does not have
  const elite = Math.min(value.elite, op.maxLevel.length - 1)
  value = { ...value, elite, level: Math.min(value.level, op.maxLevel[elite]) }
  const set = (p: Partial<Progress>) => onChange({ ...value, ...p })
  const setAt = (key: "mastery" | "modules", i: number, v: number, length: number) =>
    set({ [key]: range(0, length - 1).map((k) => (k === i ? v : (value[key][k] ?? 0))) })
  return (
    <fieldset className="mt-2">
      <legend className="text-sm font-extrabold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        <Pick label="Elite" value={value.elite} options={range(0, op.maxLevel.length - 1)} onChange={(elite) => set({ elite, level: Math.min(value.level, op.maxLevel[elite]) })} />
        <Pick label="Level" value={value.level} options={range(1, op.maxLevel[value.elite])} onChange={(level) => set({ level })} />
        {op.skill.length > 0 && <Pick label="Skill level" value={value.skill} options={range(1, op.skill.length + 1)} onChange={(skill) => set({ skill })} />}
        {op.mastery.map((m, i) => <Pick key={m.name + i} label={`Mastery: ${m.name}`} value={value.mastery[i] ?? 0} options={range(0, m.levels.length)} onChange={(v) => setAt("mastery", i, v, op.mastery.length)} />)}
        {op.modules.map((m, i) => <Pick key={m.name + i} label={`Module: ${m.name}`} value={value.modules[i] ?? 0} options={range(0, m.stages.length)} onChange={(v) => setAt("modules", i, v, op.modules.length)} />)}
      </div>
    </fieldset>
  )
}

export default function Resources() {
  const [goals, setGoals, ready] = useStore<Goal[]>("goals", [])
  const [owned, setOwned] = useStore<Record<string, number>>("inventory", {})
  const [characters] = useStore<Character[]>("characters-v2", seedCharacters)
  const [q, setQ] = useState("")
  const [craft, setCraft] = useState(false)

  const s = q.trim().toLowerCase()
  const matches = s ? gameOperators.filter((o) => materials.operators[o.id] && o.name.toLowerCase().includes(s)).slice(0, 8) : []
  const valid = goals.filter((g) => materials.operators[g.gameId])
  const total = totalCost(materials, valid)
  const broken = craft ? craftBreakdown(materials, total.items, owned) : null
  const missing = broken ? broken.raw : shortfall(total.items, owned)
  // Show everything that is needed, so the owned amounts stay editable once covered.
  // When crafting, that includes every ingredient further down.
  const needed = new Set(Object.keys(total.items))
  if (craft) for (const id of needed) for (const [c] of materials.recipes[id]?.costs ?? []) needed.add(c)
  const listed = [...needed]
    .sort((a, b) => materials.items[b].tier - materials.items[a].tier || materials.items[a].sort - materials.items[b].sort)

  function addGoal(gameId: string) {
    // start from what the Character Info page already says about this operator
    const ch = characters.find((c) => c.gameId === gameId && c.owned)
    const caps = materials.operators[gameId].maxLevel
    const elite = Math.min(ch?.elite ?? 0, caps.length - 1)
    const from = { ...emptyProgress(), elite, level: Math.min(ch?.level ?? 1, caps[elite]) }
    setGoals((g) => [...g, { id: uid(), gameId, from, to: from }])
    setQ("")
  }
  const patch = (id: string, p: Partial<Goal>) => setGoals((all) => all.map((g) => (g.id === id ? { ...g, ...p } : g)))

  return (
    <>
      <PageTitle icon="cube" title="Arknights: Resources" sub="Materials needed to raise your operators" />
      <div className="grid gap-6 xl:grid-cols-[1fr_28rem]">
        <section className={`${card} p-5`}>
          <input aria-label="Add an operator" placeholder="Type an operator name to add a goal..." value={q} onChange={(e) => setQ(e.target.value)} className="w-full" />
          {matches.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-2">
              {matches.map((o) => (
                <li key={o.id}>
                  <button type="button" onClick={() => addGoal(o.id)} title={`Add ${o.name}`} className="rounded-lg p-1 hover:bg-ash-50">
                    <OperatorTile name={o.name} cls={o.cls} rarity={o.rarity} gameId={o.id} size={56} />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {ready && valid.length === 0 && <p className="mt-4 text-sm text-ash-500">No goals yet. Add an operator, then set where they are now and where you want them.</p>}
          <ul className="mt-4 space-y-4">
            {valid.map((g) => {
              const op = getOperator(g.gameId)
              return (
                <li key={g.id} className="rounded-xl border-2 border-ash-200 p-3">
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex items-center gap-3 font-extrabold">
                      <OperatorTile name={op?.name ?? "?"} cls={op?.cls} rarity={op?.rarity} gameId={g.gameId} size={44} showName={false} />
                      {op?.name ?? g.gameId}
                    </span>
                    <button type="button" onClick={() => setGoals((all) => all.filter((x) => x.id !== g.id))} className={btnDanger}><Icon name="trash" className="size-4" /> Remove</button>
                  </div>
                  <ProgressRow title="Now" gameId={g.gameId} value={g.from} onChange={(from) => patch(g.id, { from })} />
                  <ProgressRow title="Target" gameId={g.gameId} value={g.to} onChange={(to) => patch(g.id, { to })} />
                </li>
              )
            })}
          </ul>
        </section>

        <aside className={`${card} self-start p-5`}>
          <h2 className="font-extrabold">Total needed</h2>
          <dl className="my-2 grid grid-cols-[auto_1fr] gap-x-4 text-sm">
            <dt className="text-ash-500">LMD</dt><dd className="font-extrabold">{num(total.lmd + (broken?.lmd ?? 0))}{broken && broken.lmd > 0 ? ` (${num(broken.lmd)} for crafting)` : ""}</dd>
            <dt className="text-ash-500">EXP</dt><dd className="font-extrabold">{num(total.exp)}</dd>
          </dl>
          <label className="mb-3 flex items-center gap-2 text-sm font-bold">
            <input type="checkbox" checked={craft} onChange={(e) => setCraft(e.target.checked)} className="size-4 accent-ember-500" /> Break down by crafting recipes
          </label>
          {listed.length === 0 ? <p className="text-sm text-ash-500">No materials needed.</p> : (
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b-2 border-ash-200 text-ash-500"><th className="py-1">Item</th><th>Missing</th><th>Owned</th></tr></thead>
              <tbody>
                {listed.map((id) => {
                  const it = materials.items[id]
                  return (
                    <tr key={id} className="border-b border-ash-100">
                      <td className="flex items-center gap-2 py-1 font-bold">
                        <img src={itemIcon(it.icon)} alt="" width={32} height={32} loading="lazy" className="size-8 rounded-full bg-ash-700 object-contain" />
                        {it.name}
                      </td>
                      <td className="font-extrabold">{num(missing[id] ?? 0)}</td>
                      <td><input type="number" min={0} aria-label={`Owned ${it.name}`} value={owned[id] ?? ""} onChange={(e) => setOwned((o) => ({ ...o, [id]: Math.max(0, Math.floor(Number(e.target.value)) || 0) }))} className="w-20" /></td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          )}
          <p className="mt-3 text-xs text-ash-500">From ArknightsGameData (YoStar, English), fetched {data.fetched}. Potential tokens are not counted, and crafting byproducts are ignored.</p>
        </aside>
      </div>
      <FarmingPanel need={total.items} owned={owned} recipes={materials.recipes} stages={data.stages} itemName={(id) => materials.items[id]?.name ?? id} exp={total.exp} records={data.records} />
    </>
  )
}
