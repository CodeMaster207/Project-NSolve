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
  /** Remaining HP from 0 to 1, drawn as a bar. */
  hp?: number
  /** Drawn see-through: waiting for DP, or defeated. */
  faded?: boolean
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
  const [failedHref, setFailedHref] = useState<string>()
  if (failedHref === href) return null
  return <image href={href} x={x} y={y} width={size} height={size} onError={() => setFailedHref(href)} style={round ? { clipPath: "circle(50%)" } : undefined} />
}

function HpBar({ x, y, width, hp, color }: { x: number; y: number; width: number; hp: number; color: string }) {
  return (
    <>
      <rect x={x} y={y} width={width} height={2} fill="#1b1c20" />
      <rect x={x} y={y} width={width * Math.max(0, Math.min(1, hp))} height={2} fill={color} />
    </>
  )
}

/**
 * Draws a map on the game's own picture. Tiles are projected onto the picture,
 * so clicks, enemies and operators land on the tile you see. `t` is the playhead
 * in seconds. `legal` (optional) tints the hovered tile while placing.
 */
export function MapBoard({
  map, t = 0, enemies, range, showEnemies = true, showRoutes = false, placements = [], onTileClick, onHoverTile, onDropTile, legal,
}: {
  map: GameMap
  t?: number
  /** Enemies from a simulation. Without it they just walk their routes at time `t`. */
  enemies?: { i: number; row: number; col: number; hp: number }[]
  showEnemies?: boolean
  /** Tiles to outline as an attack range. */
  range?: [number, number][]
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
        <g key={p.id} pointerEvents="none" opacity={p.faded ? 0.4 : 1}>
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
          {p.hp !== undefined && <HpBar x={x - size / 2} y={top + size + 1} width={size} hp={p.hp} color="#4ade80" />}
        </g>
      ),
    })
  }

  if (showEnemies) {
    const shown = enemies ?? map.spawns.flatMap((_, i) => {
      const pos = enemyAt(map, i, t)
      return pos ? [{ i, row: pos[0], col: pos[1], hp: 1 }] : []
    })
    for (const { i, row, col, hp } of shown) {
      const e = map.enemies[map.spawns[i].e]
      const [x, y] = pt(row, col)
      const size = tileWidth(map, row, col) * 0.6
      items.push({
        y,
        node: (
          <g key={`e${i}`} pointerEvents="none">
            <title>{e.name}</title>
            <circle cx={x} cy={y - size * 0.4} r={size / 2} fill="#ef4a42" stroke="#fff" strokeWidth={1.2} />
            <Pic href={enemyUrl(e.id)} x={x - size / 2} y={y - size * 0.9} size={size} round />
            <circle cx={x} cy={y - size * 0.4} r={size / 2} fill="none" stroke="#d92d26" strokeWidth={1.4} />
            {hp < 1 && <HpBar x={x - size / 2} y={y + size * 0.14} width={size} hp={hp} color="#ef4a42" />}
          </g>
        ),
      })
    }
  }
  items.sort((a, b) => a.y - b.y)

  return (
    <svg viewBox={`0 0 ${IMG_W} ${IMG_H}`} className="h-auto w-full rounded-xl border-2 border-ash-300 bg-ash-900" role={onTileClick ? "group" : "img"} aria-label={`Map ${map.code} ${map.name}`} onMouseLeave={() => onHoverTile?.(null)}>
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
              className={onTileClick ? "cursor-pointer hover:fill-white/20 focus-visible:fill-white/40 focus:outline-none" : undefined}
              onClick={() => onTileClick?.(r, c)}
              {...(onTileClick && deploy && {
                tabIndex: 0,
                role: "button",
                "aria-label": `Row ${r + 1}, column ${c + 1}, ${k === "r" ? "high ground" : "ground"}`,
                onFocus: () => onHoverTile?.([r, c]),
                onKeyDown: (e: React.KeyboardEvent) => {
                  if (e.key !== "Enter" && e.key !== " ") return
                  e.preventDefault()
                  onTileClick(r, c)
                },
              })}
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

      {range
        ?.filter(([r, c]) => r >= 0 && c >= 0 && r < map.rows && c < map.cols)
        .map(([r, c]) => <polygon key={`range-${r}-${c}`} points={tilePoints(map, r, c)} fill="#f59e0b4d" stroke="#f59e0b" strokeWidth={1} pointerEvents="none" />)}

      {items.map((it) => it.node)}
    </svg>
  )
}
