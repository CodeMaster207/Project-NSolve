"use client"

import { useState } from "react"
import { btnGhost, card } from "@/components/ui"
import { EXP, planFarming, toStages, withExp, type FarmingPlan, type Recipe } from "@/lib/farming"

type Props = {
  need: Record<string, number>
  owned: Record<string, number>
  recipes: Record<string, Recipe>
  stages: Record<string, { code: string; ap: number }>
  itemName: (id: string) => string
  exp: number
  records: Record<string, number>
}

/** Where to spend sanity to cover the missing materials. */
export function FarmingPanel({ need, owned, recipes, stages, itemName, exp, records }: Props) {
  const [ownedExp, setOwnedExp] = useState(0)
  const [perDay, setPerDay] = useState(240)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  // remember what the plan was made for, so an old one is not shown after a change
  const [made, setMade] = useState<{ key: string; plan: FarmingPlan } | null>(null)
  const key = JSON.stringify([need, owned, exp, ownedExp])
  const plan = made?.key === key ? made.plan : null

  async function run() {
    setBusy(true)
    setError("")
    try {
      const r = await fetch("/api/arknights/drops")
      const body = await r.json()
      if (!r.ok) throw new Error(body.error)
      const wanted = { ...need, [EXP]: exp }
      setMade({ key, plan: planFarming(wanted, { ...owned, [EXP]: ownedExp }, withExp(toStages(body.matrix, stages), records), recipes) })
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not make a plan.")
    }
    setBusy(false)
  }

  return (
    <section className={`${card} mt-6 p-5`}>
      <h2 className="font-extrabold">Farming plan</h2>
      <p className="mb-3 text-sm text-ash-500">Finds the stages that cover the missing materials for the least sanity, crafting and EXP included. LMD is not part of it.</p>
      <div className="flex flex-wrap items-end gap-3">
        <button type="button" onClick={run} disabled={busy || (Object.keys(need).length === 0 && exp === 0)} className={btnGhost}>{busy ? "Working..." : "Plan my farming"}</button>
        <label className="text-xs font-bold text-ash-500">Sanity per day
          <input type="number" min={1} value={perDay} onChange={(e) => setPerDay(Math.max(1, Number(e.target.value) || 1))} className="ml-2 w-24" />
        </label>
        {exp > 0 && (
          <label className="text-xs font-bold text-ash-500">EXP you already have in Battle Records
            <input type="number" min={0} value={ownedExp || ""} onChange={(e) => setOwnedExp(Math.max(0, Number(e.target.value) || 0))} className="ml-2 w-28" />
          </label>
        )}
      </div>
      {error && <p className="mt-2 text-sm font-bold text-ember-600" role="alert">{error}</p>}
      {plan && (
        <div className="mt-3 text-sm" role="status">
          <p className="font-extrabold">About {plan.sanity.toLocaleString("en-US")} sanity, or {Math.ceil(plan.sanity / perDay)} days.</p>
          <ul className="my-2 space-y-0.5">
            {plan.runs.map((r) => <li key={r.id}><b>{r.code}</b>: {r.runs} runs ({(r.runs * r.ap).toLocaleString("en-US")} sanity)</li>)}
          </ul>
          {Object.keys(plan.crafts).length > 0 && (
            <details><summary className="cursor-pointer font-bold">Then craft</summary>
              <ul className="mt-1 list-disc pl-5">{Object.entries(plan.crafts).map(([id, n]) => <li key={id}>{itemName(id)} × {n}</li>)}</ul>
            </details>
          )}
          {plan.unavailable.length > 0 && <p className="mt-2 font-bold text-ash-700">Not from these stages (shops, events or other sources): {plan.unavailable.map(itemName).join(", ")}.</p>}
        </div>
      )}
      <p className="mt-3 text-xs text-ash-500">
        Drop rates: <a href="https://penguin-stats.io" className="underline">Penguin Statistics</a>, CC BY-NC 4.0, US server. Rates are averages, so real runs will vary. Event stages are left out, and daily stages are only open on some days.
      </p>
    </section>
  )
}
