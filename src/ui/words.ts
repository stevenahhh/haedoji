import CircleAlert from '@lucide/svelte/icons/circle-alert'
import Cloud from '@lucide/svelte/icons/cloud'
import CloudOff from '@lucide/svelte/icons/cloud-off'
import CloudSun from '@lucide/svelte/icons/cloud-sun'
import Hourglass from '@lucide/svelte/icons/hourglass'
import Mountain from '@lucide/svelte/icons/mountain'
import Sun from '@lucide/svelte/icons/sun'
import {
  firstForecastDay,
  isEarlyForecast,
  missesSunrise,
  modelsDisagree,
} from '../core/verdict'
import type { Cause, Estimate, Headline } from '../estimate.svelte'
import { time } from '../time.svelte'
import { clock, direction, moment, shiftDay, shortDay } from '../format'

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

const isSplit = ({ clouds }: Estimate) => clouds !== null && modelsDisagree(clouds.models)

/** Whether the answer comes from the clouds and not from the terrain or a missing forecast. */
const restsOnClouds = ({ headline }: Estimate) =>
  headline === 'clear' || headline === 'gaps' || headline === 'cloudy'

/** A late Sun has its time from the terrain and still needs a clear sky. */
const needsClouds = (estimate: Estimate) =>
  restsOnClouds(estimate) || (estimate.headline === 'late' && estimate.sky !== null)

/** What makes the answer less certain, short enough for the callout. */
export function doubts(estimate: Estimate): string[] {
  const rests = needsClouds(estimate)
  const isSplitSky = rests && isSplit(estimate)
  const hasGaps = estimate.headline === 'late' && estimate.sky === 'gaps'
  const all: [boolean | undefined, string][] = [
    [hasGaps && !isSplitSky, '구름 군데군데'],
    [isSplitSky, '예보가 엇갈림'],
    [rests && isEarly(estimate), '이른 예보'],
    [estimate.place.approximate, '대략적인 위치'],
  ]
  return all.filter(([holds]) => holds).map(([, text]) => joined(text))
}

/** The sentence under the answer. Every state has one. */
export function leadFor(estimate: Estimate): string {
  const { day, headline, terrain } = estimate
  const isUnsure = restsOnClouds(estimate)
  if (isUnsure && isEarly(estimate)) {
    const evening = joined(shortDay(shiftDay(day, -1)))
    const reason = isSplit(estimate) ? '예보 기관마다 예보가 달라' : '이른 예보라'
    return `${reason} 바뀔\u00a0수\u00a0있습니다. ${evening} 저녁에 다시 확인하세요.`
  }
  if (isUnsure && isSplit(estimate)) return '예보 기관마다 예보가 달라 확실하지\u00a0않습니다.'
  if (!terrain) return estimate.failure ? '이 지점의 해돋이를 계산하지\u00a0못했습니다.' : '산의 높이와 구름 예보로 해가 언제 보이는지\u00a0계산합니다.'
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

export const sunriseTime = ({ terrain }: Estimate) =>
  terrain?.clearTime == null ? null : clock(terrain.clearTime)
