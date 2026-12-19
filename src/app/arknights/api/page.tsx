"use client"

import { useState } from "react"
import { Icon } from "@/components/Icon"
import { Badge, PageTitle, btnGhost, card } from "@/components/ui"
import { arknightsSources, defaultSourceId } from "@/lib/api-sources"
import { useStore } from "@/lib/store"

type Check = { label: string; ok: boolean; status: number; ms: number; bytes: number | null }

export default function ArknightsApi() {
  const [activeId, setActiveId, ready] = useStore<string>("arknights-api", defaultSourceId)
  const [checks, setChecks] = useState<Record<string, { at: string; results: Check[] } | "loading" | "error">>({})

  async function test(id: string) {
    setChecks((c) => ({ ...c, [id]: "loading" }))
    try {
      const r = await fetch(`/api/arknights/check?id=${id}`)
      if (!r.ok) throw new Error()
      const j = await r.json()
      setChecks((c) => ({ ...c, [id]: { at: j.checkedAt, results: j.results } }))
    } catch {
      setChecks((c) => ({ ...c, [id]: "error" }))
    }
  }

  const active = arknightsSources.find((s) => s.id === activeId) ?? arknightsSources[0]

  return (
    <>
      <PageTitle icon="link" title="Arknights: API" sub="Where the game data is fetched from" />

      {ready && (
        <section className={`${card} mb-6 p-5`}>
          <p className="text-sm text-ash-500">Active data source</p>
          <h2 className="text-xl font-extrabold">{active.name}</h2>
          <p className="text-sm text-ash-700">{active.provider} · {active.language}</p>
          <p className="mt-3 rounded-xl bg-ash-50 p-3 text-sm text-ash-700">
            The app does not fetch from this source yet. Character Info is still filled in by hand. This page records which source it will use once fetching is added.
          </p>
        </section>
      )}

      <div className="space-y-4">
        {arknightsSources.map((s) => {
          const isActive = s.id === active.id
          const chk = checks[s.id]
          return (
            <section key={s.id} className={`${card} p-5 ${isActive ? "border-ember-500" : ""}`}>
              <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                <div>
                  <h3 className="font-extrabold">{s.name}</h3>
                  <p className="text-sm text-ash-500">{s.provider} · {s.language}</p>
                  <a href={s.homepage} target="_blank" rel="noreferrer" className="text-sm font-bold text-ember-600 underline">Open source page</a>
                </div>
                <div className="flex items-center gap-2">
                  {isActive ? (
                    <Badge tone="red">In use</Badge>
                  ) : (
                    <button type="button" onClick={() => setActiveId(s.id)} className={btnGhost}>Use this source</button>
                  )}
                  <button type="button" onClick={() => test(s.id)} disabled={chk === "loading"} className={btnGhost}>
                    <Icon name="check" className="size-4" /> {chk === "loading" ? "Testing..." : "Test connection"}
                  </button>
                </div>
              </div>

              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b-2 border-ash-200 text-ash-500">
                    <th className="py-2">Data</th><th>Used for</th><th>URL</th>
                  </tr>
                </thead>
                <tbody>
                  {s.endpoints.map((e) => (
                    <tr key={e.url} className="border-b border-ash-100 align-top">
                      <td className="py-2 font-bold">{e.label}</td>
                      <td className="pr-3">{e.feeds}</td>
                      <td className="break-all font-mono text-xs text-ash-500">{e.url}</td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {chk === "error" && <p className="mt-3 text-sm font-bold text-ember-600">The test could not run. Try again.</p>}
              {chk && chk !== "loading" && chk !== "error" && (
                <ul className="mt-3 space-y-1 text-sm">
                  {chk.results.map((r) => (
                    <li key={r.label} className="flex flex-wrap items-center gap-2">
                      <Badge tone={r.ok ? "ok" : "red"}>{r.ok ? "Reachable" : "Failed"}</Badge>
                      <span className="font-bold">{r.label}</span>
                      <span className="text-ash-500">
                        {r.status ? `HTTP ${r.status}` : "no response"} · {r.ms} ms{r.bytes ? ` · ${(r.bytes / 1e6).toFixed(1)} MB` : ""} · checked {new Date(chk.at).toLocaleTimeString()}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )
        })}
      </div>
    </>
  )
}
