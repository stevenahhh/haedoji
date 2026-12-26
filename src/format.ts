import { koreanMidnight } from './core/sun'

const MINUTE = 60_000
const timeFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const dayFormat = new Intl.DateTimeFormat('ko-KR', {
  timeZone: 'Asia/Seoul',
  month: 'long',
  day: 'numeric',
  weekday: 'short',
})
const WINDS =
  '북 북북동 북동 동북동 동 동남동 남동 남남동 남 남남서 남서 서남서 서 서북서 북서 북북서'.split(' ')

/** Rounded to the nearest minute, as KASI does. */
export const clock = (ms: number) => timeFormat.format(Math.round(ms / MINUTE) * MINUTE)
export const dayLabel = (day: string) => dayFormat.format(koreanMidnight(day))
/** Whole minutes between two moments as the clock shows them. */
export const minutesBetween = (from: number, to: number) =>
  Math.round(to / MINUTE) - Math.round(from / MINUTE)
export const direction = (azimuth: number) => `${WINDS[Math.round(azimuth / 22.5) % 16]}쪽`

export function distance(metres: number): string {
  if (metres < 1_000) return `${Math.round(metres / 10) * 10}m`
  const km = metres / 1_000
  return `${km < 10 ? km.toFixed(1) : Math.round(km)}km`
}

export const koreanDay = (ms: number) =>
  new Date(ms + 9 * 60 * MINUTE).toISOString().slice(0, 10)

export const shiftDay = (day: string, days: number) =>
  koreanDay(koreanMidnight(day) + days * 24 * 60 * MINUTE)

/** Today while the sunrise is still ahead, otherwise tomorrow. */
export const nextSunriseDay = (now: number) => koreanDay(now + 16 * 60 * MINUTE)
