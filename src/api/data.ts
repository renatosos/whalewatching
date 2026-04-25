import type { Trade, TradeSide } from './types'

const DATA_BASE = 'https://data-api.polymarket.com'

export interface TradeQuery {
  eventId?: number | number[]
  market?: string | string[]
  user?: string
  side?: TradeSide
  minTokens?: number
  minCash?: number
  limit?: number
  offset?: number
}

export async function fetchTrades(query: TradeQuery): Promise<Trade[]> {
  const params = new URLSearchParams()

  if (query.eventId !== undefined) {
    const v = Array.isArray(query.eventId) ? query.eventId.join(',') : String(query.eventId)
    params.set('eventId', v)
  }
  if (query.market !== undefined) {
    const v = Array.isArray(query.market) ? query.market.join(',') : query.market
    params.set('market', v)
  }
  if (query.user) params.set('user', query.user)
  if (query.side) params.set('side', query.side)

  if (query.minTokens !== undefined) {
    params.set('filterType', 'TOKENS')
    params.set('filterAmount', String(query.minTokens))
  } else if (query.minCash !== undefined) {
    params.set('filterType', 'CASH')
    params.set('filterAmount', String(query.minCash))
  }

  params.set('limit', String(query.limit ?? 100))
  params.set('offset', String(query.offset ?? 0))

  const res = await fetch(`${DATA_BASE}/trades?${params}`)
  if (!res.ok) throw new Error(`Data /trades ${res.status}`)
  return res.json()
}
