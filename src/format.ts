import { RAD, type Point } from './core/geo'
import { koreanMidnight, tableSunrise } from './core/sun'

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
export const dayWithYear = (day: string) => `${day.slice(0, 4)}년 ${dayLabel(day)}`
export const shortDay = (day: string) => `${Number(day.slice(5, 7))}월 ${Number(day.slice(8))}일`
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

/** Baengnyeongdo, where the Sun rises last. */
const WEST: Point = { lat: 37.97, lon: 124.63 }

/** Today while the sunrise is still ahead somewhere in the country, otherwise tomorrow. */
export function nextSunriseDay(now: number): string {
  const today = koreanDay(now)
  return now < tableSunrise(WEST, today) ? today : shiftDay(today, 1)
}

/** Day and time without a line break inside. */
export const moment = (ms: number) => `${shortDay(koreanDay(ms))} ${clock(ms)}`.replaceAll(' ', '\u00a0')

/** The next January 1 that can still be chosen. */
export const newYearAfter = (first: string) =>
  first.endsWith('-01-01') ? first : `${Number(first.slice(0, 4)) + 1}-01-01`

export const coordinates = ({ lat, lon }: Point, digits = 4) =>
  `${lat.toFixed(digits)}, ${lon.toFixed(digits)}`

/** Compass bearing from one point to another, good enough for distances within Korea. */
export const bearing = (from: Point, to: Point) =>
  (Math.atan2((to.lon - from.lon) * Math.cos(from.lat * RAD), to.lat - from.lat) / RAD + 360) % 360
