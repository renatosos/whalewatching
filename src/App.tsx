import { useMemo, useState } from 'react'
import type { FormEvent } from 'react'
import { searchEvents } from './api/gamma'
import type { EventSummary } from './api/types'
import { itemKey, watchlist } from './repo/watchlist'
import type { WatchlistItem } from './repo/watchlist'
import { DetailPanel } from './components/DetailPanel'
import './App.css'

const WALLET_RE = /^0x[0-9a-fA-F]{40}$/

export default function App() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<EventSummary[]>([])
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [items, setItems] = useState<WatchlistItem[]>(() => watchlist.list())
  const [walletInput, setWalletInput] = useState('')
  const [walletLabel, setWalletLabel] = useState('')
  const [walletError, setWalletError] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const watchedKeys = useMemo(() => new Set(items.map(itemKey)), [items])
  const selectedItem = useMemo(
    () => items.find((i) => itemKey(i) === selectedKey) ?? null,
    [items, selectedKey],
  )

  function refresh() {
    setItems(watchlist.list())
  }

  async function onSearch(e: FormEvent) {
    e.preventDefault()
    const q = query.trim()
    if (!q) return
    setLoading(true)
    setError(null)
    try {
      const data = await searchEvents(q)
      setResults(data.events ?? [])
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err))
    } finally {
      setLoading(false)
    }
  }

  function addEvent(ev: EventSummary) {
    watchlist.add({
      kind: 'event',
      id: ev.id,
      title: ev.title,
      slug: ev.slug,
      icon: ev.icon,
      addedAt: Date.now(),
    })
    refresh()
  }

  function onAddWallet(e: FormEvent) {
    e.preventDefault()
    const addr = walletInput.trim()
    if (!WALLET_RE.test(addr)) {
      setWalletError('Endereço inválido. Use 0x + 40 caracteres hex.')
      return
    }
    watchlist.add({
      kind: 'wallet',
      address: addr.toLowerCase(),
      label: walletLabel.trim() || undefined,
      addedAt: Date.now(),
    })
    setWalletInput('')
    setWalletLabel('')
    setWalletError(null)
    refresh()
  }

  function onRemove(key: string) {
    watchlist.remove(key)
    if (selectedKey === key) setSelectedKey(null)
    refresh()
  }

  return (
    <main className="app">
      <h1>Polymarket Monitor</h1>

      <section>
        <h2>Buscar evento</h2>
        <form onSubmit={onSearch} className="search">
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar evento no Polymarket..."
            aria-label="Buscar evento"
          />
          <button type="submit" disabled={loading}>
            {loading ? 'Buscando...' : 'Buscar'}
          </button>
        </form>

        {error && <p className="error">{error}</p>}

        {results.length > 0 && (
          <ul className="results">
            {results.map((ev) => {
              const key = `event:${ev.id}`
              const watched = watchedKeys.has(key)
              return (
                <li key={ev.id} className="event">
                  <div className="event-title">
                    {ev.icon && <img src={ev.icon} alt="" className="event-icon" />}
                    <span>{ev.title}</span>
                  </div>
                  <div className="event-meta">
                    {ev.volume24hr !== undefined && (
                      <span>24h: ${Math.round(ev.volume24hr).toLocaleString()}</span>
                    )}
                    {ev.volume !== undefined && (
                      <span>Total: ${Math.round(ev.volume).toLocaleString()}</span>
                    )}
                    <span className={ev.closed ? 'status-closed' : 'status-active'}>
                      {ev.closed ? 'encerrado' : 'ativo'}
                    </span>
                    <button
                      className="add-btn"
                      disabled={watched}
                      onClick={() => addEvent(ev)}
                    >
                      {watched ? 'na lista' : '+ adicionar'}
                    </button>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <section>
        <h2>Adicionar carteira</h2>
        <form onSubmit={onAddWallet} className="wallet-form">
          <input
            type="text"
            className="address"
            value={walletInput}
            onChange={(e) => setWalletInput(e.target.value)}
            placeholder="0x..."
            aria-label="Endereço da carteira"
          />
          <input
            type="text"
            value={walletLabel}
            onChange={(e) => setWalletLabel(e.target.value)}
            placeholder="apelido (opcional)"
            aria-label="Apelido da carteira"
          />
          <button type="submit">Adicionar</button>
        </form>
        {walletError && <p className="error">{walletError}</p>}
      </section>

      <section>
        <h2>Monitorando ({items.length})</h2>
        {items.length === 0 ? (
          <p className="hint">Lista vazia. Adicione eventos da busca ou uma carteira acima.</p>
        ) : (
          <ul className="results">
            {[...items]
              .sort((a, b) => b.addedAt - a.addedAt)
              .map((item) => {
                const key = itemKey(item)
                const selected = key === selectedKey
                return (
                  <li
                    key={key}
                    className={`event event-clickable${selected ? ' event-selected' : ''}`}
                    role="button"
                    tabIndex={0}
                    onClick={() => setSelectedKey(selected ? null : key)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        setSelectedKey(selected ? null : key)
                      }
                    }}
                  >
                    {item.kind === 'event' ? (
                      <div className="event-title">
                        {item.icon && <img src={item.icon} alt="" className="event-icon" />}
                        <span>{item.title}</span>
                        <span className="badge">evento</span>
                      </div>
                    ) : (
                      <>
                        <div className="event-title">
                          <span>{item.label || 'Carteira'}</span>
                          <span className="badge">wallet</span>
                        </div>
                        <div className="event-meta mono">{item.address}</div>
                      </>
                    )}
                    <div className="event-meta">
                      <button
                        className="remove-btn"
                        onClick={(e) => {
                          e.stopPropagation()
                          onRemove(key)
                        }}
                      >
                        remover
                      </button>
                    </div>
                  </li>
                )
              })}
          </ul>
        )}
      </section>

      {selectedItem && (
        <DetailPanel
          key={itemKey(selectedItem)}
          item={selectedItem}
          onClose={() => setSelectedKey(null)}
        />
      )}
    </main>
  )
}
