import { useState } from 'react'
import { write } from '../api/client'

export default function PostForm({ post, spot }) {
  const [title, setTitle] = useState(post?.title ?? '')
  const [body, setBody] = useState(post?.body ?? '')
  const [tagged, setTagged] = useState(post?.spot ?? spot ?? null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function submit(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      const saved = await write(post ? `/api/posts/${post.id}` : '/api/posts', {
        method: post ? 'PATCH' : 'POST',
        body: { title, body, spot_id: tagged?.id ?? null },
      })
      window.location.hash = `/board/${saved.id}`
    } catch (e) {
      setError(e.message)
      setBusy(false)
    }
  }

  return (
    <form className="box form" onSubmit={submit}>
      <h2>{post ? '글 고치기' : '새 글'}</h2>
      {tagged && (
        <div className="row">
          <span>관광지: <b>{tagged.name}</b></span>
          <button type="button" className="btn-outline" onClick={() => setTagged(null)}>태그 빼기</button>
        </div>
      )}
      <label>
        제목
        <input value={title} onChange={(e) => setTitle(e.target.value)} required minLength={2} maxLength={60} />
      </label>
      <label>
        본문
        <textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={2000} rows={8} />
      </label>
      <p className="note">익명으로 올라가요. 브라우저 저장소를 지우거나 다른 기기를 쓰면 고치거나 지울 수 없어요.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <div className="row">
        <button className="btn-primary" disabled={busy}>{busy ? '저장 중…' : '저장'}</button>
        <button type="button" className="btn-outline" onClick={() => window.history.back()}>취소</button>
      </div>
    </form>
  )
}
