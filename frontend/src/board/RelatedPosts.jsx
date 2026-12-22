import PostList from './PostList'
import { useData } from './useData'

export default function RelatedPosts({ spot }) {
  const { data, error } = useData(`/api/posts?spot_id=${spot.id}`)
  return (
    <section className="board">
      <h3>이 관광지의 이야기</h3>
      {error && <p className="error">{error}</p>}
      {data && (data.items.length ? <PostList posts={data.items} /> : <p className="note">아직 글이 없어요.</p>)}
      <div className="row">
        <a className="btn-primary" href={`#/board/new?spot=${spot.id}`}>글 남기기</a>
      </div>
    </section>
  )
}
