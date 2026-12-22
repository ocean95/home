const BASE = import.meta.env.VITE_API_BASE_URL ?? ''
const TOKEN_KEY = 'visitor-token'

export async function api(path, { method = 'GET', body, signal } = {}) {
  const token = localStorage.getItem(TOKEN_KEY)
  const res = await fetch(BASE + path, {
    method,
    signal,
    headers: {
      ...(body && { 'Content-Type': 'application/json' }),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  })
  if (res.status === 204) return null
  const data = await res.json().catch(() => null)
  if (!res.ok || !data) {
    throw Object.assign(new Error(data?.message ?? '서버에 연결하지 못했어요'), { status: res.status })
  }
  return data
}

async function issueToken() {
  const { token } = await api('/api/visitors', { method: 'POST' })
  localStorage.setItem(TOKEN_KEY, token)
}

// 글을 쓸 때 처음 한 번 익명 토큰을 받습니다. 서버가 모르는 토큰이면 다시 받습니다.
export async function write(path, options) {
  if (!localStorage.getItem(TOKEN_KEY)) await issueToken()
  try {
    return await api(path, options)
  } catch (error) {
    if (error.status !== 401) throw error
    await issueToken()
    return api(path, options)
  }
}
