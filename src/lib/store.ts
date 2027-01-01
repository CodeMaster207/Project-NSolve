"use client"

import { useCallback, useEffect, useState } from "react"

/**
 * A tiny localStorage-backed state hook. Until a backend exists, every list in
 * the app lives here. `ready` is false until the stored value has been read, so
 * pages can avoid flashing the seed data.
 */
export function useStore<T>(key: string, seed: T) {
  const [value, setValue] = useState<T>(seed)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try {
      const raw = localStorage.getItem("nsolve:" + key)
      if (raw) setValue(JSON.parse(raw) as T)
    } catch {
      /* corrupt data: fall back to the seed */
    }
    setReady(true)
  }, [key])

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === "function" ? (next as (p: T) => T)(prev) : next
        try {
          localStorage.setItem("nsolve:" + key, JSON.stringify(v))
        } catch {
          // storage is full or blocked: keep working, but say it will not be saved
          setTimeout(() => alert("Your browser could not save this change. Storage may be full."), 0)
        }
        return v
      })
    },
    [key],
  )

  return [value, update, ready] as const
}

export const uid = () => Math.random().toString(36).slice(2, 9)
export const fmtTime = (s: number) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, "0")}`
