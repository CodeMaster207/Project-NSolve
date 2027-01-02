"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { Icon, type IconName } from "./Icon"

type Item = { href: string; label: string; icon: IconName }

const groups: { title?: string; items: Item[] }[] = [
  { items: [{ href: "/", label: "Homepage", icon: "home" }] },
  {
    title: "Arknights",
    items: [
      { href: "/arknights/levels", label: "Level Placement", icon: "map" },
      { href: "/arknights/characters", label: "Character Info", icon: "users" },
      { href: "/arknights/resources", label: "Resources", icon: "cube" },
      { href: "/arknights/api", label: "API", icon: "link" },
    ],
  },
  {
    title: "Minecraft",
    items: [{ href: "/minecraft/farms", label: "Farm Simulator", icon: "cube" }],
  },
]

export function Sidebar() {
  const path = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  useEffect(() => {
    const saved = localStorage.getItem("sidebar-collapsed")
    // on a phone, start collapsed unless the user has chosen otherwise
    if (saved === "1" || (saved === null && window.matchMedia("(max-width: 767px)").matches)) setCollapsed(true)
  }, [])
  const toggle = () =>
    setCollapsed((c) => {
      localStorage.setItem("sidebar-collapsed", c ? "0" : "1")
      return !c
    })

  return (
    <aside
      className={`autohide-scroll sticky top-0 flex h-screen shrink-0 flex-col overflow-y-auto border-r-2 border-ash-300 bg-ash-100 p-4 transition-[width] duration-200 ${collapsed ? "w-20" : "w-64"}`}
    >
      <div className={`mb-8 flex items-center pt-2 ${collapsed ? "flex-col gap-3" : "justify-between gap-2 px-2"}`}>
        <div className="flex items-center gap-2 border-b-4 border-ember-500 pb-1.5">
          <img src="/logo.png" alt="NSolve logo" width={32} height={32} className="block size-8 rounded-lg" style={{ imageRendering: "pixelated" }} />
          {!collapsed && <span className="text-xl font-extrabold">NSolve</span>}
        </div>
        <button
          type="button"
          onClick={toggle}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
          className="grid size-8 place-items-center rounded-lg text-ash-700 hover:bg-ash-200"
        >
          <Icon name={collapsed ? "right" : "left"} />
        </button>
      </div>

      <nav className="flex flex-col gap-1 pb-10">
        {groups.map((g, i) => (
          <div key={i} className="flex flex-col gap-1">
            {g.title && !collapsed && (
              <p className="mt-4 mb-1 px-3 text-xs font-extrabold uppercase tracking-wide text-ash-400">{g.title}</p>
            )}
            {g.title && collapsed && <hr className="my-3 border-ash-300" />}
            {g.items.map((n) => {
              const active = n.href === "/" ? path === "/" : path.startsWith(n.href)
              return (
                <Link
                  key={n.href}
                  href={n.href}
                  title={collapsed ? n.label : undefined}
                  aria-label={n.label}
                  className={`flex items-center rounded-xl py-2.5 font-bold transition ${collapsed ? "justify-center px-0" : "gap-3 px-3"} ${active ? "bg-white text-ash-900 shadow-[0_3px_0_0_var(--color-ash-900)]" : "text-ash-700 hover:bg-ash-200"}`}
                >
                  <Icon name={n.icon} className="size-5 shrink-0" />
                  {!collapsed && n.label}
                </Link>
              )
            })}
          </div>
        ))}
      </nav>

      <div className={`mt-auto shrink-0 rounded-xl bg-white text-sm ${collapsed ? "p-2" : "p-3"}`}>
        {!collapsed ? (
          <p className="text-xs font-semibold text-ash-500">
            Data is saved in this browser only. Account sign-in and the API come later.
          </p>
        ) : (
          <Icon name="check" className="mx-auto size-4 text-ash-400" />
        )}
      </div>
    </aside>
  )
}
