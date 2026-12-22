import { useCallback, useEffect, useState } from 'react'
import { api } from '../api/client'

export function useData(path) {
  const [state, setState] = useState({ path: '', data: null, error: '' })
  const [version, setVersion] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    api(path, { signal: controller.signal })
      .then((data) => setState({ path, data, error: '' }))
      .catch((e) => {
        if (!controller.signal.aborted) setState({ path, data: null, error: e.message })
      })
    return () => controller.abort()
  }, [path, version])

  const reload = useCallback(() => setVersion((v) => v + 1), [])
  return { ...(state.path === path ? state : { data: null, error: '' }), reload }
}

export const when = (iso) => new Date(iso).toLocaleString('ko-KR', { dateStyle: 'medium', timeStyle: 'short' })
