export default function EmptyState({ onReset }) {
  return (
    <div className="empty">
      <svg viewBox="0 0 48 48" width="48" height="48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="M21 33a12 12 0 1 0 0-24 12 12 0 0 0 0 24ZM30 30l12 12" />
      </svg>
      <h2>결과가 없어요</h2>
      <p>고른 지역과 카테고리에 맞는 여행지가 아직 없어요. 조건을 바꾸거나 처음부터 다시 골라 보세요.</p>
      <button type="button" className="btn-primary" onClick={onReset}>필터 초기화</button>
    </div>
  )
}
