// Fetches current drop statistics from Penguin Statistics (https://penguin-stats.io),
// licensed CC BY-NC 4.0: non-commercial use, with credit. They are fetched and
// cached for a day, not stored in this repository.

const SERVERS = ["US", "JP", "KR", "CN"]

export async function GET(req: Request) {
  const server = new URL(req.url).searchParams.get("server") ?? "US"
  if (!SERVERS.includes(server)) return Response.json({ error: "Unknown server" }, { status: 400 })
  try {
    const r = await fetch(`https://penguin-stats.io/PenguinStats/api/v2/result/matrix?server=${server}&show_closed_zones=false`, {
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(20000),
    })
    if (!r.ok) throw new Error(String(r.status))
    const { matrix } = await r.json()
    return Response.json({ matrix })
  } catch {
    return Response.json({ error: "Penguin Statistics could not be reached." }, { status: 502 })
  }
}
