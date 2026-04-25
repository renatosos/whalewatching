import type { EventDetail, SearchResponse } from './types'

const GAMMA_BASE = import.meta.env.VITE_GAMMA_PROXY_URL ?? '/gamma'
const APP_TOKEN = import.meta.env.VITE_APP_TOKEN

function authHeaders(): HeadersInit {
  return APP_TOKEN ? { 'X-App-Token': APP_TOKEN } : {}
}

export async function searchEvents(q: string, limitPerType = 10): Promise<SearchResponse> {
  const params = new URLSearchParams({
    q,
    limit_per_type: String(limitPerType),
    sort: 'volume',
    ascending: 'false',
  })
  const res = await fetch(`${GAMMA_BASE}/public-search?${params}`, {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(`Gamma /public-search ${res.status}`)
  return res.json()
}

export async function fetchEvent(eventId: string): Promise<EventDetail> {
  const res = await fetch(`${GAMMA_BASE}/events/${encodeURIComponent(eventId)}`, {
    headers: authHeaders(),
  })
  if (!res.ok) throw new Error(`Gamma /events/${eventId} ${res.status}`)
  return res.json()
}
