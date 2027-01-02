"use client"

import { useState } from "react"
import { avatarUrl, rarityColor } from "@/lib/assets"
import { ClassIcon } from "./ClassIcon"

/**
 * An operator card in the game's style: square avatar with a rarity stripe along
 * the bottom, class and name underneath. Falls back to initials if the picture
 * cannot be loaded or the character has no game id.
 */
export function OperatorTile({
  name, cls, rarity, gameId, size = 64, selected, dim, showName = true,
}: {
  name: string
  cls?: string
  rarity?: number
  gameId?: string
  size?: number
  selected?: boolean
  dim?: boolean
  showName?: boolean
}) {
  const [failedId, setFailedId] = useState<string>()
  const failed = failedId === gameId
  const stripe = rarityColor[rarity ?? 0] ?? "#6a6e76"
  return (
    <div className={`inline-flex flex-col items-center ${dim ? "opacity-50" : ""}`} style={{ width: size }}>
      <div
        className={`relative overflow-hidden rounded-md bg-ash-700 ${selected ? "ring-2 ring-ember-500 ring-offset-2" : ""}`}
        style={{ width: size, height: size }}
      >
        {gameId && !failed ? (
          <img src={avatarUrl(gameId)} alt="" width={size} height={size} loading="lazy" onError={() => setFailedId(gameId)} className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center font-extrabold text-white" style={{ fontSize: size * 0.34 }}>
            {name.replace(/^Example /, "").slice(0, 2)}
          </span>
        )}
        {cls && <ClassIcon cls={cls} size={Math.max(14, Math.round(size * 0.3))} className="absolute left-0 top-0 rounded-none rounded-br-md" />}
        <span className="absolute inset-x-0 bottom-0" style={{ height: Math.max(3, size * 0.07), background: stripe }} />
      </div>
      {showName && (
        <>
          <span className="mt-1 w-full truncate text-center text-xs font-extrabold leading-tight" title={name}>{name}</span>
          {cls && <span className="text-[10px] font-bold uppercase tracking-wide text-ash-500">{cls}</span>}
        </>
      )}
    </div>
  )
}
