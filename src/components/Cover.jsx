import { useState } from 'react'
import { CATEGORY_STYLE } from '../data/spots'

// 사진이 없거나 불러오지 못하면 카테고리별 대체 이미지를 보여 줍니다.
export default function Cover({ spot, size = 'card' }) {
  const [failed, setFailed] = useState('')
  const s = CATEGORY_STYLE[spot.cat]
  if (spot.image && failed !== spot.image) {
    // 공공누리 3유형은 변경 금지라 잘라 내지 않고 전체를 보여 줍니다.
    const fit = spot.imageType === 'Type3' ? 'contain' : 'cover'
    return (
      <div className={`cover cover-${size} cover-photo`}>
        <img src={spot.image} alt="" loading="lazy" style={{ objectFit: fit }} onError={() => setFailed(spot.image)} />
      </div>
    )
  }
  return (
    <div className={`cover cover-${size}`} style={{ background: s.bg, color: s.fg }}>
      <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d={s.icon} />
      </svg>
      <span>사진 준비 중</span>
    </div>
  )
}
