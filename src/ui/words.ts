import CircleAlert from '@lucide/svelte/icons/circle-alert'
import Cloud from '@lucide/svelte/icons/cloud'
import CloudOff from '@lucide/svelte/icons/cloud-off'
import CloudSun from '@lucide/svelte/icons/cloud-sun'
import Mountain from '@lucide/svelte/icons/mountain'
import Sun from '@lucide/svelte/icons/sun'
import Sunrise from '@lucide/svelte/icons/sunrise'
import type { Cause, Estimate, Headline } from '../app.svelte'
import { isEarlyForecast, ridgeTrust, type SkyOutlook } from '../core/verdict'
import { clock, distance } from '../format'

export const HEADLINES: Record<
  Exclude<Headline, 'failed'>,
  { text: string; short: string; icon: typeof Sun }
> = {
  pending: { text: '해돋이를 계산하고 있습니다', short: '계산 중', icon: Sunrise },
  clear: { text: '해돋이를 볼 수 있겠습니다', short: '볼 수 있음', icon: Sun },
  gaps: { text: '구름 사이로 볼 수 있겠습니다', short: '구름 사이로', icon: CloudSun },
  cloudy: { text: '구름이 많아 보기 어렵겠습니다', short: '보기 어려움', icon: Cloud },
  blocked: { text: '산에 막혀 보기 어렵습니다', short: '산에 막힘', icon: Mountain },
  late: { text: '산에 막혀 떠오르는 순간은 보기 어렵습니다', short: '산에 막힘', icon: Mountain },
  unknown: { text: '이날의 구름 예보가 없습니다', short: '예보 없음', icon: CloudOff },
  beyond: { text: '구름 예보는 7일 전부터 나옵니다', short: '예보 전', icon: Sunrise },
}

const CAUSES: Record<Exclude<Cause, 'failed'>, string> = {
  offline: '인터넷에 연결되어 있지 않습니다',
  busy: '예보 요청이 많습니다. 1분 뒤에 다시 시도해 주세요',
  canvas: '브라우저의 추적 방지 기능 때문에 지형을 읽지 못합니다',
}

export function describe(estimate: Estimate) {
  const { failure, headline } = estimate
  if (headline !== 'failed') {
    const answer = HEADLINES[headline]
    const fromForecast = headline === 'clear' || headline === 'gaps' || headline === 'cloudy'
    return fromForecast && isEarlyForecast(estimate.day, Date.now())
      ? { ...answer, text: `지금 예보로는 ${answer.text}` }
      : answer
  }
  const part = failure?.part === 'sky' ? '구름 예보' : '지형 자료'
  const cause = failure?.cause ?? 'failed'
  return {
    text: cause === 'failed' ? `${part}를 불러오지 못했습니다` : CAUSES[cause],
    short: failure?.part === 'sky' ? '구름 예보 실패' : '계산 실패',
    icon: CircleAlert,
  }
}

export function terrainReason({ terrain, delay }: Estimate) {
  if (!terrain) return null
  const { ridge, nearObstacle } = terrain.horizon
  const where = `${distance(ridge.distance)} 앞의 해발 ${Math.round(ridge.height)}m 지형`
  const trust = ridgeTrust(terrain.horizon)
  const caution =
    nearObstacle || trust === 'check'
      ? '바로 앞의 지형이나 건물이 막을 수 있으니 현장에서 확인하세요.'
      : trust === 'rough'
        ? '가까운 지형이라 실제 시각과 몇 분 다를 수 있습니다.'
        : null

  if (delay === null) return { text: `${where}이 3시간 넘게 해를 막습니다`, caution }
  if (delay > 0) return { text: `${where}에 막혀 ${delay}분 늦게 보입니다`, caution }
  if (delay < 0) {
    const height = Math.round(terrain.ground)
    return { text: `해발 ${height}m에서 내려다보아 ${-delay}분 일찍 보입니다`, caution }
  }
  return {
    text: ridge.height === 0 ? '바다까지 트여 있습니다' : '지형이 해돋이를 막지 않습니다',
    caution,
  }
}

export const SKY: Record<SkyOutlook, string> = {
  clear: '해가 뜰 무렵 구름이 적습니다',
  gaps: '해가 뜰 무렵 구름이 군데군데 있습니다',
  cloudy: '해가 뜰 무렵 구름이 많습니다',
  unknown: '이 시각의 예보를 낸 기관이 부족합니다',
}

export const SEA: Record<SkyOutlook, string> = {
  clear: '수평선에서 떠오르는 순간도 볼 수 있을 듯합니다',
  gaps: '수평선 쪽 구름 때문에 조금 늦게 보일 수 있습니다',
  cloudy: '수평선 쪽에 구름이 많아 늦게 보일 수 있습니다',
  unknown: '수평선 쪽 예보가 없습니다',
}

export const sunriseTime = ({ terrain }: Estimate) =>
  terrain?.clearTime == null ? null : clock(terrain.clearTime)
