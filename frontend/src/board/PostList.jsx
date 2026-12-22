import { when } from './useData'

export default function PostList({ posts }) {
  return (
    <ul className="board-list">
      {posts.map((post) => (
        <li key={post.id}>
          <a className="box" href={`#/board/${post.id}`}>
            <h3>{post.title}</h3>
            <span className="meta">
              {post.nickname} · {when(post.createdAt)} · 댓글 {post.commentCount}
              {post.spot && ` · ${post.spot.name}`}
              {post.mine && ' · 내 글'}
            </span>
          </a>
        </li>
      ))}
    </ul>
  )
}
