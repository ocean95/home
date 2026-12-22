import { useEffect, useState } from 'react'

async function getJson(url, signal) {
  const res = await fetch(url, { signal })
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) throw new Error(data?.message ?? '관광정보 서버에 연결하지 못했어요')
  return data
}

export function useSpotList(region, category, page) {
  const key = `${region}|${category}|${page}`
  const [state, setState] = useState({ key: '', items: [], total: 0, hasMore: false, error: '' })

  useEffect(() => {
    const controller = new AbortController()
    getJson(`/api/spots?${new URLSearchParams({ region, category, page })}`, controller.signal)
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
    getJson(`/api/spot?id=${id}`, controller.signal)
      .then((spot) => setState({ id, spot, error: '' }))
      .catch((e) => {
        if (!controller.signal.aborted) setState({ id, spot: null, error: e.message })
      })
    return () => controller.abort()
  }, [id, enabled])

  return state.id === id ? state : { spot: null, error: '' }
}
