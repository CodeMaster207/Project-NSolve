"use client"

import { useState } from "react"
import { avatarUrl, classIconUrl, enemyUrl, mapImageUrl, rarityColor } from "@/lib/assets"
import { IMG_H, IMG_W, project, tilePoints, tileWidth, type GameMap } from "@/lib/maps"
import { enemyAt } from "@/lib/sim"

export type BoardPlacement = {
  id: string
  label: string
  name: string
  cls?: string
  gameId?: string
  rarity?: number
  row: number
  col: number
  dir: "U" | "R" | "D" | "L"
  selected?: boolean
}

// Flat colors, only used if the game's map picture cannot be loaded.
const fill: Record<string, string> = { x: "#26282d", p: "#d4d6da", m: "#e9eaec", r: "#6a6e76", a: "#b6b9bf", s: "#d92d26", e: "#1b1c20" }
const dirVec = { U: [-1, 0], R: [0, 1], D: [1, 0], L: [0, -1] } as const

export function MapLegend() {
  const items: [string, string, string][] = [
    ["#ffffff", "Ground tile (melee)", "outline"],
    ["#f9d646", "High-ground tile (ranged)", "outline"],
    ["#d92d26", "Enemy route", "line"],
  ]
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs font-bold text-ash-700">
      {items.map(([color, label, kind]) => (
        <li key={label} className="flex items-center gap-1.5">
          <span className="inline-block size-3.5 rounded-sm bg-ash-900" style={kind === "outline" ? { boxShadow: `inset 0 0 0 2px ${color}` } : { background: `repeating-linear-gradient(90deg, ${color} 0 4px, transparent 4px 7px)`, height: 3 }} />
          {label}
        </li>
      ))}
    </ul>
  )
}

/** One image drawn over a fallback shape: if the image fails, the shape still shows. */
function Pic({ href, x, y, size, round = false }: { href: string; x: number; y: number; size: number; round?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) return null
  return <image href={href} x={x} y={y} width={size} height={size} onError={() => setFailed(true)} style={round ? { clipPath: "circle(50%)" } : undefined} />
}

/**
 * Draws a map on the game's own picture. Tiles are projected onto the picture,
 * so clicks, enemies and operators land on the tile you see. `t` is the playhead
 * in seconds. `legal` (optional) tints the hovered tile while placing.
 */
export function MapBoard({
  map, t = 0, showEnemies = true, showRoutes = false, placements = [], onTileClick, onHoverTile, onDropTile, legal,
}: {
  map: GameMap
  t?: number
  showEnemies?: boolean
  showRoutes?: boolean
  placements?: BoardPlacement[]
  onTileClick?: (row: number, col: number) => void
  onHoverTile?: (tile: [number, number] | null) => void
  /** Called when something is dragged onto a tile (the character id is in the drag data). */
  onDropTile?: (row: number, col: number, e: React.DragEvent) => void
  legal?: (row: number, col: number) => boolean | null
}) {
  const [imgFailed, setImgFailed] = useState(false)
  const pt = (r: number, c: number) => project(map, r, c)

  type Item = { y: number; node: React.ReactNode }
  const items: Item[] = []

  for (const p of placements) {
    const [x, y] = pt(p.row, p.col)
    const w = tileWidth(map, p.row, p.col)
    const size = w * 0.82
    const [nr, nc] = [p.row + dirVec[p.dir][0], p.col + dirVec[p.dir][1]]
    const [nx, ny] = pt(nr, nc)
    const ax = x + (nx - x) * 0.62, ay = y + (ny - y) * 0.62
    const stripe = rarityColor[p.rarity ?? 0] ?? "#6a6e76"
    const top = y - size * 0.62
    items.push({
      y,
      node: (
        <g key={p.id} pointerEvents="none">
          <title>{p.name}</title>
          <circle cx={ax} cy={ay} r={w * 0.09} fill="#ef4a42" stroke="#fff" strokeWidth={1} />
          <rect x={x - size / 2} y={top} width={size} height={size} rx={size * 0.1} fill="#3d4047" stroke={p.selected ? "#ef4a42" : "#fff"} strokeWidth={p.selected ? 2 : 1.2} />
          <text x={x} y={top + size * 0.62} textAnchor="middle" fontSize={size * 0.38} fontWeight={800} fill="#fff">{p.label}</text>
          {p.gameId && <Pic href={avatarUrl(p.gameId)} x={x - size / 2} y={top} size={size} />}
          {p.cls && (
            <>
              <rect x={x - size / 2} y={top} width={size * 0.34} height={size * 0.34} rx={size * 0.06} fill="#1b1c20" />
              <Pic href={classIconUrl(p.cls)} x={x - size / 2 + size * 0.03} y={top + size * 0.03} size={size * 0.28} />
            </>
          )}
          <rect x={x - size / 2} y={top + size - Math.max(2, size * 0.09)} width={size} height={Math.max(2, size * 0.09)} fill={stripe} />
        </g>
      ),
    })
  }

  if (showEnemies) {
    map.spawns.forEach((s, i) => {
      const pos = enemyAt(map, i, t)
      if (!pos) return
      const e = map.enemies[s.e]
      const [x, y] = pt(pos[0], pos[1])
      const size = tileWidth(map, pos[0], pos[1]) * 0.6
      items.push({
        y,
        node: (
          <g key={`e${i}`} pointerEvents="none">
            <title>{e.name}</title>
            <circle cx={x} cy={y - size * 0.4} r={size / 2} fill="#ef4a42" stroke="#fff" strokeWidth={1.2} />
            <Pic href={enemyUrl(e.id)} x={x - size / 2} y={y - size * 0.9} size={size} round />
            <circle cx={x} cy={y - size * 0.4} r={size / 2} fill="none" stroke="#d92d26" strokeWidth={1.4} />
          </g>
        ),
      })
    })
  }
  items.sort((a, b) => a.y - b.y)

  return (
    <svg viewBox={`0 0 ${IMG_W} ${IMG_H}`} className="h-auto w-full rounded-xl border-2 border-ash-300 bg-ash-900" role="img" aria-label={`Map ${map.code} ${map.name}`} onMouseLeave={() => onHoverTile?.(null)}>
      <rect width={IMG_W} height={IMG_H} fill="#1b1c20" />
      {!imgFailed && <image href={mapImageUrl(map.id)} width={IMG_W} height={IMG_H} preserveAspectRatio="none" onError={() => setImgFailed(true)} />}

      {map.grid.map((row, r) =>
        [...row].map((k, c) => {
          const ok = legal?.(r, c)
          const deploy = "mra".includes(k)
          return (
            <polygon
              key={`${r}-${c}`}
              points={tilePoints(map, r, c)}
              fill={imgFailed ? fill[k] : "transparent"}
              stroke={deploy ? (k === "r" ? "#f9d646" : "#ffffff") : imgFailed ? "#00000033" : "none"}
              strokeOpacity={deploy ? 0.55 : 1}
              strokeWidth={deploy ? 0.8 : 0.5}
              className={onTileClick ? "cursor-pointer hover:fill-white/20" : undefined}
              onClick={() => onTileClick?.(r, c)}
              onMouseEnter={() => onHoverTile?.([r, c])}
              onDragEnter={() => onHoverTile?.([r, c])}
              onDragOver={onDropTile ? (e) => e.preventDefault() : undefined}
              onDrop={onDropTile ? (e) => { e.preventDefault(); onDropTile(r, c, e) } : undefined}
              style={ok === undefined || ok === null ? undefined : { fill: ok ? "#2f8f4e66" : "#d92d2666" }}
            />
          )
        }),
      )}

      {showRoutes &&
        map.routes.map((rt, i) =>
          rt ? (
            <polyline key={i} points={rt.path.map(([r, c]) => pt(r, c).map((v) => v.toFixed(1)).join(",")).join(" ")} fill="none" stroke="#ef4a42" strokeWidth={1.4} strokeDasharray={rt.flying ? "1 3" : "3 2.5"} strokeLinecap="round" opacity={0.7} pointerEvents="none" />
          ) : null,
        )}

      {items.map((it) => it.node)}
    </svg>
  )
}
