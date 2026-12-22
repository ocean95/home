import { useState } from 'react'
import PostForm from './PostForm'
import PostList from './PostList'
import PostView from './PostView'
import { useData } from './useData'

const Status = ({ error }) => <p role="status" className={error ? 'error' : undefined}>{error || '불러오는 중이에요.'}</p>

function ListPage() {
  const [page, setPage] = useState(1)
  const { data, error } = useData(`/api/posts?page=${page}`)
  return (
    <main className="board">
      <div className="result-bar">
        <p>{data ? `글 ${data.total}개` : '게시판'}</p>
        <div className="row">
          <a className="btn-primary" href="#/board/new">글쓰기</a>
        </div>
      </div>
      {!data ? <Status error={error} /> : data.items.length ? <PostList posts={data.items} /> : <p className="note">첫 글을 남겨 보세요.</p>}
      {(page > 1 || data?.hasMore) && (
        <div className="row">
          <button type="button" className="btn-outline" disabled={page === 1} onClick={() => setPage(page - 1)}>이전</button>
          <span>{page}쪽</span>
          <button type="button" className="btn-outline" disabled={!data?.hasMore} onClick={() => setPage(page + 1)}>다음</button>
        </div>
      )}
    </main>
  )
}

function NewPage({ spotId }) {
  const { data, error } = useData(spotId ? `/api/spot?id=${spotId}` : '/api/health')
  if (!data && !error) return <Status />
  return (
    <main className="board">
      {spotId && error && <p className="error">관광지를 불러오지 못해 태그 없이 써요. ({error})</p>}
      <PostForm spot={spotId && data ? { id: data.id, name: data.name } : null} />
    </main>
  )
}

function PostPage({ id, editing }) {
  const { data, error, reload } = useData(`/api/posts/${id}`)
  return (
    <main className="board">
      <div className="row">
        <a className="btn-outline" href="#/board">게시판으로</a>
      </div>
      {!data ? (
        <Status error={error} />
      ) : editing && data.mine ? (
        <PostForm post={data} />
      ) : (
        <PostView post={data} onChanged={reload} />
      )}
    </main>
  )
}

export default function Board({ hash }) {
  const created = hash.match(/^#\/board\/new(?:\?spot=(\d+))?$/)
  if (created) return <NewPage key={hash} spotId={created[1]} />
  const one = hash.match(/^#\/board\/(\d+)(\/edit)?$/)
  if (one) return <PostPage key={hash} id={one[1]} editing={Boolean(one[2])} />
  return <ListPage />
}
