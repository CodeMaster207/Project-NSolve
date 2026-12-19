import type { Character, Farm } from "./types"

const GAME = "ArknightsGameData (YoStar, English)"
const op = (id: string, gameId: string, name: string, cls: string, rarity: number): Character => ({
  id, gameId, rarity, name, cls, elite: 0, level: 1, stats: "", source: GAME, owned: true,
})

export const seedCharacters: Character[] = [
  op("c1", "char_264_f12yin", "Mountain", "Guard", 6),
  op("c2", "char_140_whitew", "Lappland", "Guard", 5),
  op("c3", "char_4194_rmixer", "Sankta Miksaparato", "Defender", 6),
  op("c4", "char_108_silent", "Silence", "Medic", 5),
]

export const seedFarms: Farm[] = [
  { id: "f1", name: "Iron farm", flow: "3 iron ingots / min", seed: "Senthrone", version: "Bedrock 1.21", coords: "X=50, Y=100, Z=200", chunks: 4, status: "Verified", verification: "manual" },
  { id: "f2", name: "Trident farm", flow: "-", seed: "Senthrone", version: "Bedrock 1.21", coords: "X=20, Y=100, Z=200", chunks: 0, status: "Unverified", verification: null },
  { id: "f3", name: "Gold farm", flow: "-", seed: "Senthrone", version: "Bedrock 1.21", coords: "X=20, Y=50, Z=200", chunks: 0, status: "Unverified", verification: null },
  { id: "f4", name: "Storage", flow: "-", seed: "Senthrone", version: "Bedrock 1.21", coords: "X=50, Y=35, Z=200", chunks: 0, status: "Unverified", verification: null },
  { id: "f5", name: "AFK spot", flow: "-", seed: "Senthrone", version: "Bedrock 1.21", coords: "X=10, Y=30, Z=200", chunks: 0, status: "Unverified", verification: null },
]
