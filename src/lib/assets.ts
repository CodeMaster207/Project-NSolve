/**
 * Game images are loaded straight from the community asset repo at runtime and
 * are not copied into this project. They belong to Hypergryph/Yostar.
 * Every use has a drawn fallback in case an image fails to load.
 */
const BASE = "https://raw.githubusercontent.com/yuanyan3060/ArknightsGameResource/main"

export const avatarUrl = (charId: string) => `${BASE}/avatar/${charId}.png`
export const enemyUrl = (enemyId: string) => `${BASE}/enemy/${enemyId}.png`
/** Class icons (white on transparent) from the Aceship image repo. */
export const classIconUrl = (cls: string) => `https://raw.githubusercontent.com/Aceship/Arknight-Images/main/classes/class_${cls.toLowerCase()}.png`
export const mapImageUrl = (mapId: string) => `${BASE}/map/${mapId}.png`

/** Rarity stripe colors, close to the in-game operator cards. */
export const rarityColor: Record<number, string> = {
  1: "#b6b9bf",
  2: "#9bd36b",
  3: "#4fb3e8",
  4: "#b79cf2",
  5: "#f9d646",
  6: "#f7a41f",
}
