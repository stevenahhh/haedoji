/** How long the free allowance of a source is used up, as far as it says so. */
export type Limit = 'busy' | 'minute' | 'hour' | 'day'

export class RequestError extends Error {
  readonly limit: Limit | null

  constructor(status: number, reason: string) {
    super(`HTTP ${status} ${reason}`)
    this.limit = status === 429 ? limitIn(reason) : null
  }
}

function limitIn(reason: string): Limit {
  if (/minutely/i.test(reason)) return 'minute'
  if (/hourly/i.test(reason)) return 'hour'
  return /daily|monthly/i.test(reason) ? 'day' : 'busy'
}

export async function getJson<T>(url: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(url, { signal })
  if (!response.ok) throw new RequestError(response.status, await response.text())
  return response.json()
}
