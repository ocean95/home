import { useEffect, useState } from 'react'
import { api } from './client'

export function useSpotList(region, category, page) {
  const key = `${region}|${category}|${page}`
  const [state, setState] = useState({ key: '', items: [], total: 0, hasMore: false, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    api(`/api/spots?${new URLSearchParams({ region, category, page })}`, { signal: controller.signal })
      .then((data) =>
        setState((prev) => ({ ...data, key, error: '', items: page > 1 ? [...prev.items, ...data.items] : data.items })),
      )
      .catch((e) => {
        if (controller.signal.aborted) return
        setState((prev) =>
          page > 1 ? { ...prev, key, error: e.message } : { key, items: [], total: 0, hasMore: false, error: e.message },
        )
      })
    return () => controller.abort()
  }, [key, region, category, page])

  return { ...state, loading: state.key !== key }
}

export function useSpot(id, enabled) {
  const [state, setState] = useState({ id: null, spot: null, error: '' })

  useEffect(() => {
    if (!enabled || id === null) return
    const controller = new AbortController()
    api(`/api/spot?id=${id}`, { signal: controller.signal })
      .then((spot) => setState({ id, spot, error: '' }))
      .catch((e) => {
        if (!controller.signal.aborted) setState({ id, spot: null, error: e.message })
      })
    return () => controller.abort()
  }, [id, enabled])

  return state.id === id ? state : { spot: null, error: '' }
}
