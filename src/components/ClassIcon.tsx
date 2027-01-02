"use client"

import { useState } from "react"
import { classIconUrl } from "@/lib/assets"

/** Small class icon on a dark badge. Falls back to the class's first letter. */
export function ClassIcon({ cls, size = 18, className = "" }: { cls: string; size?: number; className?: string }) {
  const [failedCls, setFailedCls] = useState<string>()
  const failed = failedCls === cls
  return (
    <span title={cls} className={`inline-grid shrink-0 place-items-center rounded bg-ash-900 ${className}`} style={{ width: size, height: size }}>
      {failed ? (
        <span className="font-extrabold text-white" style={{ fontSize: size * 0.55 }}>{cls[0]}</span>
      ) : (
        <img src={classIconUrl(cls)} alt={cls} width={size} height={size} loading="lazy" onError={() => setFailedCls(cls)} style={{ padding: size * 0.12 }} />
      )}
    </span>
  )
}
