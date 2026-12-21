import { CATEGORY_STYLE } from '../data/spots'

// 사진이 없을 때 보여 주는 대체 이미지
export default function Cover({ spot, size = 'card' }) {
  const s = CATEGORY_STYLE[spot.cat]
  return (
    <div className={`cover cover-${size}`} style={{ background: s.bg, color: s.fg }}>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={s.icon} />
      </svg>
      <span>사진 준비 중</span>
    </div>
  )
}
