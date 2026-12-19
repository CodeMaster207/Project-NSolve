export type ApiSource = {
  id: string
  name: string
  provider: string
  language: string
  /** Where the data is documented or browsable. */
  homepage: string
  endpoints: { label: string; feeds: string; url: string }[]
}

/**
 * Arknights data sources the app can fetch from. The check route only ever
 * requests URLs listed here, so keep every URL in this file.
 * Both were reachable (HTTP 200, CORS open) when they were added.
 */
export const arknightsSources: ApiSource[] = [
  {
    id: "yostar-en",
    name: "ArknightsGameData (YoStar, English)",
    provider: "GitHub: Kengxxiao/ArknightsGameData_YoStar",
    language: "English (en_US)",
    homepage: "https://github.com/Kengxxiao/ArknightsGameData_YoStar",
    endpoints: [
      {
        label: "Character table",
        feeds: "Character Info page: names, classes, stats",
        url: "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData_YoStar/main/en_US/gamedata/excel/character_table.json",
      },
    ],
  },
  {
    id: "kengxxiao-cn",
    name: "ArknightsGameData (Chinese)",
    provider: "GitHub: Kengxxiao/ArknightsGameData",
    language: "Chinese (zh_CN)",
    homepage: "https://github.com/Kengxxiao/ArknightsGameData",
    endpoints: [
      {
        label: "Character table",
        feeds: "Character Info page: names, classes, stats",
        url: "https://raw.githubusercontent.com/Kengxxiao/ArknightsGameData/master/zh_CN/gamedata/excel/character_table.json",
      },
    ],
  },
]

export const defaultSourceId = arknightsSources[0].id
