import Link from "next/link"
import { Icon, type IconName } from "@/components/Icon"
import { PageTitle, card } from "@/components/ui"

const tiles: { href: string; title: string; text: string; icon: IconName }[] = [
  { href: "/arknights/levels", title: "Level Placement", text: "Search levels, keep your solutions and trim the playback.", icon: "map" },
  { href: "/arknights/characters", title: "Character Info", text: "Your operators, their stats and where the data came from.", icon: "users" },
  { href: "/arknights/resources", title: "Resources", text: "Work out the materials needed to raise your operators.", icon: "cube" },
  { href: "/minecraft/farms", title: "Farm Simulator", text: "Track farms, flow rates and whether each one is verified.", icon: "cube" },
]

export default function Home() {
  return (
    <>
      <PageTitle icon="home" title="NSolve" sub="A web app dedicated to video game research" />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.href} href={t.href} className={`${card} block p-5 transition hover:-translate-y-0.5 hover:border-ember-400`}>
            <span className="mb-3 grid size-10 place-items-center rounded-xl bg-ash-900 text-white">
              <Icon name={t.icon} />
            </span>
            <h2 className="text-lg font-extrabold">{t.title}</h2>
            <p className="text-sm text-ash-500">{t.text}</p>
          </Link>
        ))}
      </div>
    </>
  )
}
