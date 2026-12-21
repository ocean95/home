import { useEffect, useMemo, useState } from 'react'
import { CATEGORIES, REGIONS, SPOTS } from './data/spots'
import Chips from './components/Chips'
import SpotCard from './components/SpotCard'
import SpotDetail from './components/SpotDetail'
import EmptyState from './components/EmptyState'

const MOBILE_QUERY = '(max-width: 639px)'
const MOBILE_FIRST_PAGE = 6

function readSpotId() {
  const m = window.location.hash.match(/^#\/spot\/(\d+)$/)
  return m ? Number(m[1]) : null
}

function useIsMobile() {
  const [mobile, setMobile] = useState(() => window.matchMedia(MOBILE_QUERY).matches)
  useEffect(() => {
    const mq = window.matchMedia(MOBILE_QUERY)
    const onChange = (e) => setMobile(e.matches)
    mq.addEventListener('change', onChange)
    return () => mq.removeEventListener('change', onChange)
  }, [])
  return mobile
}

export default function App() {
  const [region, setRegion] = useState('전체')
  const [cat, setCat] = useState('전체')
  const [showAll, setShowAll] = useState(false)
  const [spotId, setSpotId] = useState(readSpotId)
  const isMobile = useIsMobile()

  useEffect(() => {
    const onHash = () => {
      setSpotId(readSpotId())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const filtered = region !== '전체' || cat !== '전체'
  const results = useMemo(
    () => SPOTS.filter((s) => (region === '전체' || s.region === region) && (cat === '전체' || s.cat === cat)),
    [region, cat],
  )
  const limited = isMobile && !showAll && !filtered
  const visible = limited ? results.slice(0, MOBILE_FIRST_PAGE) : results

  const openSpot = (id) => { window.location.hash = `/spot/${id}` }
  const back = () => { window.location.hash = '' }
  const reset = () => { setRegion('전체'); setCat('전체'); setShowAll(false) }
  const spot = SPOTS.find((s) => s.id === spotId)

  return (
    <div className="page">
      <div className="wrap">
        <header className="hero">
          <div className="hero-inner">
            <h1>이번 주말, 어디로 갈까요</h1>
            <p>공공 관광정보를 지역과 카테고리로 좁혀서 당일치기 갈 곳을 골라 보세요.</p>
          </div>
        </header>

        {spot ? (
          <SpotDetail spot={spot} onBack={back} onOpen={openSpot} />
        ) : (
          <main className="list">
            <div className="filters">
              <Chips label="지역" options={REGIONS} value={region} onChange={setRegion} />
              <Chips label="카테고리" options={CATEGORIES} value={cat} onChange={setCat} />
            </div>
            <div className="result-bar">
              <p aria-live="polite">{results.length}곳의 여행지</p>
              {filtered && <button type="button" className="btn-outline" onClick={reset}>필터 초기화</button>}
            </div>
            {results.length === 0 ? (
              <EmptyState onReset={reset} />
            ) : (
              <div className="grid">
                {visible.map((s) => <SpotCard key={s.id} spot={s} onOpen={openSpot} />)}
              </div>
            )}
            {limited && results.length > visible.length && (
              <button type="button" className="btn-more" onClick={() => setShowAll(true)}>여행지 더 보기</button>
            )}
            <p className="note">샘플 데이터예요. 카드를 누르면 상세 화면이 열려요.</p>
          </main>
        )}
      </div>
    </div>
  )
}
