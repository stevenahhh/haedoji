import CircleAlert from '@lucide/svelte/icons/circle-alert'
import Cloud from '@lucide/svelte/icons/cloud'
import CloudOff from '@lucide/svelte/icons/cloud-off'
import CloudSun from '@lucide/svelte/icons/cloud-sun'
import Hourglass from '@lucide/svelte/icons/hourglass'
import Mountain from '@lucide/svelte/icons/mountain'
import Sun from '@lucide/svelte/icons/sun'
import {
  decidingLayer,
  firstForecastDay,
  isEarlyForecast,
  missesSunrise,
  ridgeTrust,
  type SkyOutlook,
} from '../core/verdict'
import { isSplit } from '../compare'
import type { Cause, Estimate, Headline } from '../estimate.svelte'
import { time } from '../time.svelte'
import { clock, direction, distance, moment, shiftDay, shortDay } from '../format'

/** Orange belongs to the sun: a cloud, a mountain or a missing answer never gets it. */
type Tone = 'sun' | 'quiet' | 'failure'

interface Answer {
  text: string
  short: string
  icon: typeof Sun
  tone: Tone
}

/** Joins words that must not part at the end of a line. */
const joined = (text: string) => text.replaceAll(' ', '\u00a0')
const CAN_SEE = joined('볼 수')

const ANSWERS: Record<Exclude<Headline, 'failed' | 'beyond'>, Answer> = {
  pending: { text: '해돋이를 계산하고 있습니다', short: '계산 중', icon: Hourglass, tone: 'quiet' },
  clear: { text: `해돋이를 ${CAN_SEE} 있겠습니다`, short: `${CAN_SEE} 있음`, icon: Sun, tone: 'sun' },
  gaps: {
    text: `구름 사이로 ${CAN_SEE}도\u00a0있습니다`,
    short: '구름 사이로 가능',
    icon: CloudSun,
    tone: 'sun',
  },
  cloudy: { text: '구름이 많아 보기 어렵겠습니다', short: '보기 어려움', icon: Cloud, tone: 'quiet' },
  blocked: { text: '산에 막혀 보기 어렵습니다', short: '산에 막힘', icon: Mountain, tone: 'quiet' },
  late: {
    text: '떠오르는 순간은 산에 막힙니다',
    short: '늦게 보임',
    icon: Mountain,
    tone: 'quiet',
  },
  unknown: { text: '이날의 구름 예보가\u00a0없습니다', short: '예보 없음', icon: CloudOff, tone: 'quiet' },
}

export const CAUSES: Record<Cause, string> = {
  offline: '인터넷에 연결되어 있지\u00a0않습니다',
  busy: '요청이 많아 잠시 뒤에 다시 받을\u00a0수\u00a0있습니다',
  minute: '요청이 많아 1분 뒤에 다시 받을\u00a0수\u00a0있습니다',
  hour: '이번 시간의 무료 요청 한도를 다 써서 다음 시간에 다시 받을\u00a0수\u00a0있습니다',
  day: '오늘의 무료 요청 한도를 다 써서 내일 다시 받을\u00a0수\u00a0있습니다',
  canvas: '브라우저의 추적 방지 기능이 지형 자료를 막고\u00a0있습니다',
  graphics: '이\u00a0브라우저는 지도를 그리는 기능이 꺼져\u00a0있습니다',
  failed: '자료를 주는 서버가 응답하지\u00a0않습니다',
}

const CAUSE_HELP: Partial<Record<Cause, string>> = {
  canvas: '브라우저 설정에서 이 사이트의 추적 방지를 끄고 다시 시도해\u00a0주세요.',
}

export function describe({ failure, headline, day }: Estimate): Answer {
  if (headline === 'beyond') {
    return {
      text: `구름 예보는 ${joined(shortDay(firstForecastDay(day)))}부터 나옵니다`,
      short: '예보 전',
      icon: CloudOff,
      tone: 'quiet',
    }
  }
  if (headline !== 'failed') return ANSWERS[headline]
  const isSky = failure?.part === 'sky'
  return {
    text: isSky ? '구름 예보를 불러오지 못했습니다' : '지형 자료를 불러오지 못했습니다',
    short: isSky ? '예보 못 받음' : '계산 실패',
    icon: CircleAlert,
    tone: 'failure',
  }
}

const isEarly = ({ day, covered }: Estimate) => covered && isEarlyForecast(day, time.now)

/** Whether the answer comes from the clouds and not from the terrain or a missing forecast. */
const restsOnClouds = ({ headline }: Estimate) =>
  headline === 'clear' || headline === 'gaps' || headline === 'cloudy'

/** A late Sun has its time from the terrain and still needs a clear sky. */
const needsClouds = (estimate: Estimate) =>
  restsOnClouds(estimate) || (estimate.headline === 'late' && estimate.sky !== null)

export type Doubt = 'split' | 'early' | 'gaps' | 'position'

/** What makes the answer less certain, short enough for a row, without what is already said nearby. */
export function doubts(estimate: Estimate, known: Doubt[] = []): string[] {
  const { place } = estimate
  const rests = needsClouds(estimate)
  const isSplitSky = rests && isSplit(estimate)
  const hasGaps = estimate.headline === 'late' && estimate.sky === 'gaps'
  const all: [Doubt, boolean | undefined, string][] = [
    ['gaps', hasGaps && !isSplitSky, '구름 군데군데'],
    ['split', isSplitSky, '예보가 엇갈림'],
    ['early', rests && isEarly(estimate), '이른 예보'],
    ['position', place.approximate, '대략적인 위치'],
  ]
  return all.filter(([key, holds]) => holds && !known.includes(key)).map(([, , text]) => joined(text))
}

/** One sentence for a list, where the same doubt would otherwise stand in every row. */
export const earlyNote = (estimates: Estimate[]) =>
  estimates.some((estimate) => needsClouds(estimate) && isEarly(estimate))
    ? '이른 예보라 바뀔\u00a0수\u00a0있습니다.'
    : null

/** The sentence under the answer. Every state has one of at most two lines, so nothing below moves. */
export function leadFor(estimate: Estimate): string {
  const { day, headline, terrain } = estimate
  const isUnsure = restsOnClouds(estimate) || headline === 'pending'
  if (isUnsure && isEarly(estimate)) {
    const evening = joined(shortDay(shiftDay(day, -1)))
    const reason = isSplit(estimate) ? '예보 기관마다 예보가 달라' : '이른 예보라'
    return `${reason} 바뀔\u00a0수\u00a0있습니다. ${evening} 저녁에 다시 확인하세요.`
  }
  if (isUnsure && isSplit(estimate)) return '예보 기관마다 예보가 달라 확실하지\u00a0않습니다.'
  if (!terrain) return estimate.failure ? '이 지점의 해돋이를 계산하지\u00a0못했습니다.' : '산에 막히는지 계산하고\u00a0있습니다.'
  const time = sunriseTime(estimate)
  if (!time) return '해가 뜬 뒤 3시간 안에는 산 위로 보이지\u00a0않습니다.'
  const isLate = headline === 'late' || missesSunrise(estimate.delay ?? 0)
  const place = isLate ? `${direction(terrain.azimuth)} 산 위로` : `${direction(terrain.azimuth)}에서`
  const isClear = headline === 'clear' || (headline === 'late' && estimate.sky === 'clear')
  const condition = isClear && !isEarly(estimate) && !isSplit(estimate) ? '' : '구름이 없으면 '
  return `${condition}${joined(`약 ${time}`)}에 ${place} 해가 보입니다.`
}

/** Where the forecast stands: its time, what went wrong or what is on its way. */
export function forecastLineOf(estimate: Estimate): string | null {
  const { clouds, covered, failure, headline, outdated, terrain } = estimate
  if (failure) {
    const cause = `${CAUSES[failure.cause]}. ${CAUSE_HELP[failure.cause] ?? ''}`.trim()
    return headline === 'failed' ? cause : `구름 예보는 받지\u00a0못했습니다. ${cause}`
  }
  if (!covered || headline === 'blocked') return null
  if (!clouds) return terrain ? '구름 예보를 받고\u00a0있습니다' : '산에 막히는지 계산하고\u00a0있습니다'
  const reading = `${moment(clouds.readAt)}에 받은 예보`
  return outdated ? `${reading}. 새 예보는 받지\u00a0못했습니다. ${CAUSES[outdated]}.` : reading
}

/** The finding of the terrain, which is also the heading of its chart. */
export function terrainFinding({ terrain, delay }: Estimate): string | null {
  if (!terrain) return null
  const { ridge } = terrain.horizon
  const where = `${distance(ridge.distance)} 앞 산이`
  if (delay === null) return `${where} 3시간 넘게 해를 막습니다`
  if (delay > 0) return `${where} 해를 ${delay}분 늦춥니다`
  if (delay <= -2 && terrain.ground >= 20) {
    return `해발 ${Math.round(terrain.ground)}m라 해가 ${-delay}분 일찍\u00a0보입니다`
  }
  return ridge.height === 0 ? '바다까지 트여\u00a0있습니다' : '해를 막는 산이\u00a0없습니다'
}

export function terrainCaution({ terrain }: Estimate): string | null {
  if (!terrain) return null
  const trust = ridgeTrust(terrain.horizon)
  if (terrain.horizon.nearObstacle || trust === 'check') {
    return '바로 앞의 지형이나 건물이 막을\u00a0수\u00a0있으니 현장에서 확인하세요.'
  }
  return trust === 'rough' ? '가까운 지형이라 실제 시각과 몇\u00a0분\u00a0다를\u00a0수\u00a0있습니다.' : null
}

const LAYER = { low: '낮은 구름', mid: '중간 높이의 구름' }

export function skyReason({ clouds }: Estimate, outlook: SkyOutlook): string {
  if (outlook === 'clear') return '해가 뜰 무렵 구름이 적습니다'
  if (outlook === 'unknown') return '이 시각의 예보를 낸 기관이 부족합니다'
  const layer = LAYER[decidingLayer(clouds?.models ?? []) ?? 'low']
  return `해가 뜰 무렵 ${layer}이 ${outlook === 'gaps' ? '군데군데\u00a0있습니다' : '많습니다'}`
}

export const SEA: Record<SkyOutlook, string> = {
  clear: `수평선에서 떠오르는 순간도 ${joined('볼 수\u00a0있을 듯합니다')}`,
  gaps: '수평선 쪽 구름 때문에 조금 늦게 보일\u00a0수\u00a0있습니다',
  cloudy: '수평선 쪽에 구름이 많아 늦게 보일\u00a0수\u00a0있습니다',
  unknown: '수평선 쪽 예보가\u00a0없습니다',
}

/** The oldest forecast among several places, for the note under a list. */
export function oldestReading(estimates: Estimate[]): string | null {
  const times = estimates.flatMap(({ clouds }) => clouds?.readAt ?? [])
  return times.length ? `${moment(Math.min(...times))}에 받은 예보입니다.` : null
}

export const sunriseTime = ({ terrain }: Estimate) =>
  terrain?.clearTime == null ? null : clock(terrain.clearTime)

/** Time and outlook as one phrase, without a time where the sun stays hidden. */
export function inShort(estimate: Estimate): string {
  const time = sunriseTime(estimate)
  const { short } = describe(estimate)
  return time ? `${joined(`약 ${time}`)} ${joined(short)}` : joined(short)
}
