import { Icon, type IconName } from "./Icon"

export const card = "rounded-2xl border-2 border-ash-200 bg-white shadow-[0_4px_0_0_var(--color-ash-200)]"

/** Red primary button: the one call to action on a view. */
export const btnPrimary =
  "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ember-900 bg-ember-500 px-4 py-2 font-bold text-white shadow-[0_3px_0_0_var(--color-ember-900)] transition active:translate-y-0.5 active:shadow-none hover:bg-ember-400"
export const btnGhost =
  "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ash-300 bg-white px-4 py-2 font-bold text-ash-700 transition hover:bg-ash-100"
export const btnDanger =
  "inline-flex items-center justify-center gap-2 rounded-xl border-2 border-ember-500 bg-ember-100 px-4 py-2 font-bold text-ember-600 transition hover:bg-ember-500 hover:text-white"

export function PageTitle({ icon, title, sub }: { icon: IconName; title: string; sub?: string }) {
  return (
    <header className="mb-6 flex items-center gap-3">
      <span className="grid size-11 place-items-center rounded-2xl bg-ash-900 text-white">
        <Icon name={icon} className="size-6" />
      </span>
      <div>
        <h1 className="text-2xl font-extrabold leading-tight">{title}</h1>
        {sub && <p className="text-sm text-ash-500">{sub}</p>}
      </div>
    </header>
  )
}

export function Badge({ tone, children }: { tone: "ok" | "red" | "gray"; children: React.ReactNode }) {
  const cls = {
    ok: "bg-ok-100 text-ok-500",
    red: "bg-ember-100 text-ember-600",
    gray: "bg-ash-100 text-ash-700",
  }[tone]
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-extrabold ${cls}`}>{children}</span>
}

/** Placeholder for features that need the AI/API integration, which is not built yet. */
export function AiButton({ children }: { children: React.ReactNode }) {
  return (
    <button type="button" disabled title="AI integration is not built yet" className={btnPrimary}>
      <Icon name="sparkle" className="size-4" /> {children}
    </button>
  )
}
