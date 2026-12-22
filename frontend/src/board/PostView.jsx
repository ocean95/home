import { useState } from 'react'
import { write } from '../api/client'
import { when } from './useData'

function Comment({ comment, onChanged, onError }) {
  const [draft, setDraft] = useState(null)

  async function send(method, body) {
    try {
      await write(`/api/comments/${comment.id}`, { method, body })
      setDraft(null)
      onChanged()
    } catch (e) {
      onError(e.message)
    }
  }

  return (
    <li className="box">
      <span className="meta">{comment.nickname} · {when(comment.createdAt)}</span>
      {draft === null ? (
        <p className="pre-wrap">{comment.body}</p>
      ) : (
        <form className="form" onSubmit={(e) => { e.preventDefault(); send('PATCH', { body: draft }) }}>
          <textarea aria-label="댓글 고치기" value={draft} onChange={(e) => setDraft(e.target.value)} required maxLength={500} rows={3} />
          <div className="row">
            <button className="btn-primary">저장</button>
            <button type="button" className="btn-outline" onClick={() => setDraft(null)}>취소</button>
          </div>
        </form>
      )}
      {comment.mine && draft === null && (
        <div className="row">
          <button type="button" className="btn-outline" onClick={() => setDraft(comment.body)}>수정</button>
          <button type="button" className="btn-outline" onClick={() => window.confirm('댓글을 지울까요?') && send('DELETE')}>삭제</button>
        </div>
      )}
    </li>
  )
}

export default function PostView({ post, onChanged }) {
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')

  async function addComment(event) {
    event.preventDefault()
    setBusy(true)
    setError('')
    try {
      await write(`/api/posts/${post.id}/comments`, { method: 'POST', body: { body } })
      setBody('')
      onChanged()
    } catch (e) {
      setError(e.message)
    }
    setBusy(false)
  }

  async function remove() {
    if (!window.confirm('글을 지울까요?')) return
    try {
      await write(`/api/posts/${post.id}`, { method: 'DELETE' })
      window.location.hash = '/board'
    } catch (e) {
      setError(e.message)
    }
  }

  return (
    <>
      <article className="box">
        <h2>{post.title}</h2>
        <span className="meta">
          {post.nickname} · {when(post.createdAt)}
          {post.updatedAt && ' · 수정됨'}
        </span>
        {post.spot && (post.spot.visible ? <a href={`#/spot/${post.spot.id}`}>{post.spot.name}</a> : <span>{post.spot.name}</span>)}
        <p className="pre-wrap">{post.body}</p>
        {post.mine && (
          <div className="row">
            <a className="btn-outline" href={`#/board/${post.id}/edit`}>수정</a>
            <button type="button" className="btn-outline" onClick={remove}>삭제</button>
          </div>
        )}
      </article>
      <h3>댓글 {post.comments.length}</h3>
      <ul className="board-list">
        {post.comments.map((c) => <Comment key={c.id} comment={c} onChanged={onChanged} onError={setError} />)}
      </ul>
      <form className="box form" onSubmit={addComment}>
        <label>
          댓글 쓰기
          <textarea value={body} onChange={(e) => setBody(e.target.value)} required maxLength={500} rows={3} />
        </label>
        {error && <p className="error" role="alert">{error}</p>}
        <div className="row">
          <button className="btn-primary" disabled={busy}>등록</button>
        </div>
      </form>
    </>
  )
}
