import data from "@/data/operators.json"
import type { Operator } from "./stats"

export const gameOperators = data.operators as unknown as Operator[]
export const operatorSource = { name: "ArknightsGameData (YoStar, English)", fetched: data.fetched }
const byId = new Map(gameOperators.map((o) => [o.id, o]))
export const getOperator = (gameId?: string) => (gameId ? byId.get(gameId) : undefined)
