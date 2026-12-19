import { arknightsSources } from "@/lib/api-sources"

/**
 * Pings every endpoint of one source with a HEAD request. It takes a source id,
 * never a URL, so it can only reach the addresses listed in api-sources.ts.
 */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get("id")
  const source = arknightsSources.find((s) => s.id === id)
  if (!source) return Response.json({ error: "Unknown source" }, { status: 404 })

  const results = await Promise.all(
    source.endpoints.map(async (e) => {
      const t0 = Date.now()
      try {
        const r = await fetch(e.url, { method: "HEAD", signal: AbortSignal.timeout(10000), cache: "no-store" })
        const bytes = Number(r.headers.get("content-length")) || null
        return { label: e.label, ok: r.ok, status: r.status, ms: Date.now() - t0, bytes }
      } catch {
        return { label: e.label, ok: false, status: 0, ms: Date.now() - t0, bytes: null }
      }
    }),
  )
  return Response.json({ id: source.id, checkedAt: new Date().toISOString(), results })
}
