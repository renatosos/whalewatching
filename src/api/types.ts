export interface EventSummary {
  id: string
  ticker: string
  slug: string
  title: string
  description?: string
  startDate?: string
  endDate?: string
  active: boolean
  closed: boolean
  archived?: boolean
  volume?: number
  volume24hr?: number
  volume1wk?: number
  liquidity?: number
  openInterest?: number
  image?: string
  icon?: string
}

export interface SearchResponse {
  events: EventSummary[]
  tags?: Array<{ id: string; label: string; slug: string; event_count: number }>
  profiles?: Array<{ id: string; name: string; pseudonym: string }>
  pagination?: { hasMore: boolean; totalResults: number }
}

/** A single market under an event. One event can have many markets (e.g. one per candidate). */
export interface Market {
  conditionId: string
  question: string
  /** Short label in multi-market events, e.g. "Tarcisio de Freitas". May be missing on single-market events. */
  groupItemTitle?: string
  /** JSON-encoded array on the wire, e.g. '["Yes","No"]'. Parse before use. */
  outcomes?: string
  outcomePrices?: string
  volume?: string | number
  active?: boolean
  closed?: boolean
  archived?: boolean
}

export interface EventDetail extends EventSummary {
  markets?: Market[]
}

export type TradeSide = 'BUY' | 'SELL'

export interface Trade {
  proxyWallet: string
  side: TradeSide
  asset: string
  conditionId: string
  size: number
  price: number
  /** Unix seconds (verified against live data 2026-04). */
  timestamp: number
  title: string
  slug: string
  icon?: string
  eventSlug?: string
  outcome: string
  outcomeIndex: number
  name?: string
  pseudonym?: string
  transactionHash: string
}
