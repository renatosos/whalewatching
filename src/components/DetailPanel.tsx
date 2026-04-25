import { useEffect, useMemo, useState } from 'react'
import { fetchTrades } from '../api/data'
import type { TradeQuery } from '../api/data'
import { fetchEvent } from '../api/gamma'
import type { Market, Trade, TradeSide } from '../api/types'
import type { WatchlistItem } from '../repo/watchlist'
import { formatRelativeTime, formatUSD, shortAddr } from '../utils/format'

interface Props {
  item: WatchlistItem
  onClose: () => void
}

type SideFilter = 'ALL' | TradeSide
type AmountType = 'TOKENS' | 'CASH'

interface Filters {
  windowMinutes: number
  outcome: string
  side: SideFilter
  minAmount: number
  amountType: AmountType
}

const WINDOW_PRESETS: Array<{ label: string; minutes: number }> = [
  { label: '5 min', minutes: 5 },
  { label: '15 min', minutes: 15 },
  { label: '1 h', minutes: 60 },
  { label: '6 h', minutes: 360 },
  { label: '24 h', minutes: 1440 },
  { label: '7 d', minutes: 10080 },
  { label: 'tudo', minutes: 0 },
]

const POLL_INTERVAL_MS = 30_000
const FETCH_LIMIT = 500

const DEFAULT_FILTERS: Filters = {
  windowMinutes: 60,
  outcome: 'ALL',
  side: 'ALL',
  minAmount: 0,
  amountType: 'TOKENS',
}

function marketLabel(m: Market): string {
  return m.groupItemTitle?.trim() || m.question || m.conditionId.slice(0, 10)
}

function marketVolumeNum(m: Market): number {
  if (typeof m.volume === 'number') return m.volume
  if (typeof m.volume === 'string') return Number(m.volume) || 0
  return 0
}

function buildQuery(
  item: WatchlistItem,
  f: Filters,
  marketFilter: string,
): TradeQuery {
  const q: TradeQuery = { limit: FETCH_LIMIT }
  if (item.kind === 'event') {
    if (marketFilter !== 'ALL') q.market = marketFilter
    else q.eventId = Number(item.id)
  } else {
    q.user = item.address
  }
  if (f.side !== 'ALL') q.side = f.side
  if (f.minAmount > 0) {
    if (f.amountType === 'TOKENS') q.minTokens = f.minAmount
    else q.minCash = f.minAmount
  }
  return q
}

function applyClientFilters(trades: Trade[], f: Filters): Trade[] {
  let out = trades
  if (f.windowMinutes > 0) {
    const cutoff = Math.floor(Date.now() / 1000) - f.windowMinutes * 60
    out = out.filter((t) => t.timestamp >= cutoff)
  }
  if (f.outcome !== 'ALL') {
    out = out.filter((t) => t.outcome === f.outcome)
  }
  return out
}

export function DetailPanel({ item, onClose }: Props) {
  const [filters, setFilters] = useState<Filters>(DEFAULT_FILTERS)
  const [marketFilter, setMarketFilter] = useState<string>('ALL')
  const [markets, setMarkets] = useState<Market[]>([])
  const [marketsLoading, setMarketsLoading] = useState(false)
  const [marketsError, setMarketsError] = useState<string | null>(null)

  const [rawTrades, setRawTrades] = useState<Trade[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [lastFetchAt, setLastFetchAt] = useState<number | null>(null)

  // Reset on item change
  useEffect(() => {
    setFilters(DEFAULT_FILTERS)
    setMarketFilter('ALL')
    setMarkets([])
    setMarketsError(null)
    setRawTrades([])
    setError(null)
    setLastFetchAt(null)
  }, [item])

  // Load event markets (events only)
  useEffect(() => {
    if (item.kind !== 'event') return
    let cancelled = false
    setMarketsLoading(true)
    fetchEvent(item.id)
      .then((ev) => {
        if (cancelled) return
        const list = ev.markets ?? []
        list.sort((a, b) => marketVolumeNum(b) - marketVolumeNum(a))
        setMarkets(list)
        setMarketsError(null)
      })
      .catch((err) => {
        if (cancelled) return
        setMarketsError(err instanceof Error ? err.message : String(err))
      })
      .finally(() => {
        if (!cancelled) setMarketsLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [item])

  // Fetch trades + polling. Re-runs when server-side filters change.
  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      try {
        const trades = await fetchTrades(buildQuery(item, filters, marketFilter))
        if (cancelled) return
        setRawTrades(trades)
        setLastFetchAt(Date.now())
        setError(null)
      } catch (err) {
        if (cancelled) return
        setError(err instanceof Error ? err.message : String(err))
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()
    const id = setInterval(load, POLL_INTERVAL_MS)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [item, marketFilter, filters.side, filters.minAmount, filters.amountType])

  const visibleTrades = useMemo(
    () => applyClientFilters(rawTrades, filters),
    [rawTrades, filters],
  )

  const outcomeOptions = useMemo(() => {
    const set = new Set<string>()
    for (const t of rawTrades) set.add(t.outcome)
    return Array.from(set).sort()
  }, [rawTrades])

  const marketByCondId = useMemo(() => {
    const m = new Map<string, Market>()
    for (const mk of markets) m.set(mk.conditionId, mk)
    return m
  }, [markets])

  const title =
    item.kind === 'event' ? item.title : item.label || shortAddr(item.address)

  return (
    <section className="panel">
      <header className="panel-header">
        <div>
          <span className="badge">{item.kind === 'event' ? 'evento' : 'wallet'}</span>
          <h2 className="panel-title">{title}</h2>
          {item.kind === 'wallet' && (
            <div className="mono panel-sub">{item.address}</div>
          )}
          {item.kind === 'event' && markets.length > 0 && (
            <div className="panel-sub">{markets.length} mercados neste evento</div>
          )}
        </div>
        <button className="close-btn" onClick={onClose}>
          fechar
        </button>
      </header>

      <div className="filters">
        {item.kind === 'event' && (
          <label className="filter filter-wide">
            <span>Mercado {marketsLoading && '(carregando...)'}</span>
            <select
              value={marketFilter}
              onChange={(e) => setMarketFilter(e.target.value)}
              disabled={markets.length === 0}
            >
              <option value="ALL">todos os mercados</option>
              {markets.map((m) => (
                <option key={m.conditionId} value={m.conditionId}>
                  {marketLabel(m)} (vol ${Math.round(marketVolumeNum(m)).toLocaleString()})
                </option>
              ))}
            </select>
          </label>
        )}

        <label className="filter">
          <span>Janela</span>
          <select
            value={filters.windowMinutes}
            onChange={(e) =>
              setFilters((f) => ({ ...f, windowMinutes: Number(e.target.value) }))
            }
          >
            {WINDOW_PRESETS.map((p) => (
              <option key={p.minutes} value={p.minutes}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <label className="filter">
          <span>Lado</span>
          <select
            value={filters.side}
            onChange={(e) =>
              setFilters((f) => ({ ...f, side: e.target.value as SideFilter }))
            }
          >
            <option value="ALL">todos</option>
            <option value="BUY">buy</option>
            <option value="SELL">sell</option>
          </select>
        </label>

        <label className="filter">
          <span>Outcome</span>
          <select
            value={filters.outcome}
            onChange={(e) =>
              setFilters((f) => ({ ...f, outcome: e.target.value }))
            }
          >
            <option value="ALL">todos</option>
            {outcomeOptions.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </label>

        <label className="filter">
          <span>Mínimo</span>
          <div className="amount-row">
            <input
              type="number"
              min={0}
              step="any"
              value={filters.minAmount}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  minAmount: Math.max(0, Number(e.target.value) || 0),
                }))
              }
            />
            <select
              value={filters.amountType}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  amountType: e.target.value as AmountType,
                }))
              }
            >
              <option value="TOKENS">contratos</option>
              <option value="CASH">USDC</option>
            </select>
          </div>
        </label>
      </div>

      <div className="feed-status">
        <span>
          {visibleTrades.length} trade(s)
          {rawTrades.length !== visibleTrades.length &&
            ` (de ${rawTrades.length} retornados)`}
        </span>
        {loading && <span>atualizando...</span>}
        {!loading && lastFetchAt && (
          <span>última atualização: {formatRelativeTime(lastFetchAt / 1000)}</span>
        )}
      </div>

      {marketsError && (
        <p className="error">Mercados: {marketsError}</p>
      )}
      {error && <p className="error">{error}</p>}

      {visibleTrades.length === 0 && !loading && !error && (
        <p className="hint">Sem trades no filtro atual.</p>
      )}

      <ul className="trades">
        {visibleTrades.map((t) => {
          const value = t.size * t.price
          const actor = t.name || t.pseudonym || shortAddr(t.proxyWallet)
          const mk = marketByCondId.get(t.conditionId)
          const mkLabel = mk
            ? marketLabel(mk)
            : t.title // fallback to trade.title (which is market title from Data API)
          return (
            <li key={t.transactionHash} className="trade">
              <div className="trade-row">
                <span className={`side side-${t.side.toLowerCase()}`}>{t.side}</span>
                <span className="outcome">{t.outcome}</span>
                <span className="market-label">{mkLabel}</span>
                <span className="size">
                  {t.size.toFixed(2)} × ${t.price.toFixed(3)}
                </span>
                <span className="value">${formatUSD(value)}</span>
                <span className="time">{formatRelativeTime(t.timestamp)}</span>
              </div>
              <div className="trade-sub">
                <span className="mono">{actor}</span>
                {' · '}
                <a
                  href={`https://polygonscan.com/tx/${t.transactionHash}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  tx
                </a>
              </div>
            </li>
          )
        })}
      </ul>
    </section>
  )
}
