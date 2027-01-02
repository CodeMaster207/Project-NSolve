/** Seconds as m:ss. Rounds first, so 59.6 reads 1:00 and not 0:60. */
export function fmtTime(s: number) {
  const whole = Math.round(s)
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`
}
