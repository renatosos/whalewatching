export type WatchlistItem =
  | {
      kind: 'event'
      id: string
      title: string
      slug?: string
      icon?: string
      addedAt: number
    }
  | {
      kind: 'wallet'
      address: string
      label?: string
      addedAt: number
    }

export function itemKey(item: WatchlistItem): string {
  return item.kind === 'event'
    ? `event:${item.id}`
    : `wallet:${item.address.toLowerCase()}`
}

export interface WatchlistRepo {
  list(): WatchlistItem[]
  add(item: WatchlistItem): void
  remove(key: string): void
}

const STORAGE_KEY = 'polymarket-monitor:watchlist:v1'

class LocalStorageRepo implements WatchlistRepo {
  list(): WatchlistItem[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  }

  add(item: WatchlistItem): void {
    const key = itemKey(item)
    const items = this.list().filter((i) => itemKey(i) !== key)
    items.push(item)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }

  remove(key: string): void {
    const items = this.list().filter((i) => itemKey(i) !== key)
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
  }
}

export const watchlist: WatchlistRepo = new LocalStorageRepo()
