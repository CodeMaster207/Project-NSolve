"use client"

import { useState } from "react"
import { Icon } from "@/components/Icon"
import { AiButton, Badge, PageTitle, btnDanger, btnGhost, btnPrimary, card } from "@/components/ui"
import { fitPoints, parseXZ } from "@/lib/farms"
import { seedFarms } from "@/lib/seed"
import { uid, useStore } from "@/lib/store"
import type { Farm } from "@/lib/types"

export default function Farms() {
  const [farms, setFarms, ready] = useStore<Farm[]>("farms", seedFarms)
  const [view, setView] = useState<"map" | "grid">("grid")
  const [sel, setSel] = useState<string | null>("f1")
  const [name, setName] = useState("")

  const cur = farms.find((f) => f.id === sel) ?? null
  const patch = (p: Partial<Farm>) => cur && setFarms((all) => all.map((f) => (f.id === cur.id ? { ...f, ...p } : f)))

  function add() {
    const n = name.trim()
    if (!n) return
    const f: Farm = { id: uid(), name: n, flow: "-", seed: cur?.seed ?? "", version: cur?.version ?? "", coords: "", chunks: 0, status: "Unverified", verification: null }
    setFarms((p) => [...p, f])
    setSel(f.id)
    setName("")
  }

  const located = farms.flatMap((f) => {
    const xz = parseXZ(f.coords)
    return xz ? [{ f, xz }] : []
  })
  const points = fitPoints(located.map((l) => l.xz))

  /** Shrinks the picture before saving, because browser storage is small. */
  async function addPicture(file: File) {
    try {
      const image = await createImageBitmap(file)
      const scale = Math.min(1, 480 / Math.max(image.width, image.height))
      const canvas = document.createElement("canvas")
      canvas.width = Math.round(image.width * scale)
      canvas.height = Math.round(image.height * scale)
      canvas.getContext("2d")!.drawImage(image, 0, 0, canvas.width, canvas.height)
      patch({ picture: canvas.toDataURL("image/jpeg", 0.8) })
    } catch {
      alert("That file could not be read as a picture.")
    }
  }

  return (
    <>
      <PageTitle icon="cube" title="Minecraft: Farm Simulator" sub="Track each farm and whether its flow rate is verified" />
      <div className="grid gap-6 lg:grid-cols-[1fr_24rem]">
        <section className={`${card} p-5`}>
          <div className="mb-4 flex flex-wrap items-center gap-2">
            <div className="flex gap-1">
              {(["map", "grid"] as const).map((v) => (
                <button key={v} type="button" onClick={() => setView(v)} className={`rounded-lg border-2 px-3 py-1 text-sm font-bold ${view === v ? "border-ash-900 bg-ash-900 text-white" : "border-ash-300 bg-white text-ash-700"}`}>
                  {v === "map" ? "Map View" : "Grid View"}
                </button>
              ))}
            </div>
            <input aria-label="New farm name" placeholder="New farm name" value={name} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} className="ml-auto w-44" />
            <button type="button" onClick={add} className={btnPrimary}><Icon name="plus" className="size-4" /> Add farm</button>
          </div>

          {ready && view === "grid" && (
            <ul className="grid gap-3 sm:grid-cols-2">
              {farms.map((f) => (
                <li key={f.id}>
                  <button type="button" onClick={() => setSel(f.id)} className={`w-full rounded-xl border-2 p-4 text-left ${f.id === sel ? "border-ember-500 bg-ember-100" : "border-ash-200 bg-white hover:bg-ash-50"}`}>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-extrabold">{f.name}</span>
                      <Badge tone={f.status === "Verified" ? "ok" : "gray"}>{f.status}</Badge>
                    </div>
                    <p className="text-sm text-ash-500">{f.coords || "No coordinates"}</p>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {ready && view === "map" && (
            <div className="relative aspect-video rounded-xl border-2 border-dashed border-ash-300 bg-ash-50">
              <p className="absolute left-3 top-2 text-xs text-ash-500">Top-down view (X across, Z down)</p>
              {located.map(({ f }, i) => (
                <button key={f.id} type="button" onClick={() => setSel(f.id)} title={`${f.name}: ${f.coords}`} style={{ left: `${points[i].left}%`, top: `${points[i].top}%` }} className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-2 px-2 py-0.5 text-xs font-bold ${f.id === sel ? "border-ember-900 bg-ember-500 text-white" : "border-ash-900 bg-white"}`}>
                  {f.name}
                </button>
              ))}
              {located.length < farms.length && <p className="absolute bottom-2 left-3 text-xs text-ash-500">{farms.length - located.length} without X and Z coordinates are not shown.</p>}
            </div>
          )}

          <div className="mt-4 grid h-20 place-items-center rounded-xl border-2 border-dashed border-ash-300 text-sm text-ash-500">
            Drop world folder to check the flow rate for all farms at once (coming soon)
          </div>
        </section>

        <aside className={`${card} p-5`}>
          {!cur ? (
            <p className="text-sm text-ash-500">Select a farm.</p>
          ) : (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-extrabold">{cur.name}</h2>
                <Badge tone={cur.status === "Verified" ? "ok" : "gray"}>{cur.status}</Badge>
              </div>
              <label className="grid aspect-video cursor-pointer place-items-center overflow-hidden rounded-xl border-2 border-dashed border-ash-300 bg-ash-50 text-center text-sm text-ash-500 focus-within:border-ember-500">
                {cur.picture ? <img src={cur.picture} alt={`Picture of ${cur.name}`} className="size-full object-contain" /> : "Add a picture of the farm"}
                <input type="file" accept="image/*" className="sr-only" onChange={(e) => { const file = e.target.files?.[0]; if (file) addPicture(file); e.target.value = "" }} />
              </label>
              {cur.picture && <button type="button" onClick={() => patch({ picture: undefined })} className="text-xs font-bold text-ember-600">Remove picture</button>}
              {([
                ["Flow rate", "flow"], ["Seed", "seed"], ["Version", "version"], ["Coordinates", "coords"],
              ] as const).map(([label, key]) => (
                <label key={key} className="block text-sm font-bold">{label}
                  <input value={cur[key]} onChange={(e) => patch({ [key]: e.target.value })} className="mt-1 w-full" />
                </label>
              ))}
              <label className="block text-sm font-bold">Chunks occupied
                <input type="number" min={0} value={cur.chunks} onChange={(e) => patch({ chunks: Math.max(0, Number(e.target.value) || 0) })} className="mt-1 w-full" />
              </label>
              <div className="flex flex-wrap gap-2">
                <AiButton>Simulate with AI to verify</AiButton>
                <button type="button" onClick={() => patch(cur.status === "Verified" ? { status: "Unverified", verification: null } : { status: "Verified", verification: "manual" })} className={btnGhost}>
                  <Icon name="check" className="size-4" /> {cur.status === "Verified" ? "Mark unverified" : "Manual verification"}
                </button>
              </div>
              {cur.verification && <p className="text-xs text-ash-500">Verified by {cur.verification === "manual" ? "hand" : "AI"}.</p>}
              <button type="button" onClick={() => { if (!confirm(`Delete "${cur.name}"? This cannot be undone.`)) return; setFarms((all) => all.filter((f) => f.id !== cur.id)); setSel(null) }} className={btnDanger}><Icon name="trash" className="size-4" /> Delete farm</button>
            </div>
          )}
        </aside>
      </div>
    </>
  )
}
