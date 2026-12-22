import { useEffect, useState } from 'react'
import { CATEGORIES, REGIONS, SPOTS } from './data/spots'
import { useSpot, useSpotList } from './api/useTour'
import Board from './board/Board'
import RelatedPosts from './board/RelatedPosts'
import Chips from './components/Chips'
import SpotCard from './components/SpotCard'
import SpotDetail from './components/SpotDetail'
import EmptyState from './components/EmptyState'

function readSpotId(hash) {
  const m = hash.match(/^#\/spot\/(\d+)$/)
  return m ? Number(m[1]) : null
}

export default function App() {
  const [region, setRegion] = useState('전체')
  const [cat, setCat] = useState('전체')
  const [page, setPage] = useState(1)
  const [hash, setHash] = useState(window.location.hash)
  const spotId = readSpotId(hash)
  const onBoard = hash.startsWith('#/board')
  const list = useSpotList(region, cat, page)

  useEffect(() => {
    const onHash = () => {
      setHash(window.location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const filtered = region !== '전체' || cat !== '전체'
  // API를 쓸 수 없으면(키 미설정, 오류) 샘플 데이터로 보여 줍니다.
  const sample = !list.loading && list.error !== '' && list.items.length === 0
  const results = sample
    ? SPOTS.filter((s) => (region === '전체' || s.region === region) && (cat === '전체' || s.cat === cat))
    : list.items
  const total = sample ? results.length : list.total
  const firstLoad = list.loading && page === 1
  const openSpot = (id) => { window.location.hash = `/spot/${id}` }
  const back = () => { window.location.hash = '' }
  const reset = () => { setRegion('전체'); setCat('전체'); setPage(1) }
  const changeRegion = (value) => { setRegion(value); setPage(1) }
  const changeCat = (value) => { setCat(value); setPage(1) }
  // 1000 미만은 샘플 데이터의 번호입니다.
  const isSample = spotId !== null && spotId < 1000
  const remote = useSpot(spotId, !isSample)
  const spot = isSample ? SPOTS.find((s) => s.id === spotId) : remote.spot
  const others = spot ? (isSample ? SPOTS : list.items).filter((s) => s.region === spot.region && s.id !== spot.id).slice(0, 3) : []

  return (
    <div className="page">
      <div className="wrap">
        <header className="hero">
          <div className="hero-inner">
            <h1>이번 주말, 어디로 갈까요</h1>
            <p>공공 관광정보를 지역과 카테고리로 좁혀서 당일치기 갈 곳을 골라 보세요.</p>
          </div>
        </header>

        <nav className="tabs" aria-label="메뉴">
          <a href="#/" aria-current={onBoard ? undefined : 'page'}>여행지</a>
          <a href="#/board" aria-current={onBoard ? 'page' : undefined}>게시판</a>
        </nav>

        {onBoard ? (
          <Board hash={hash} />
        ) : spot ? (
          <>
            <SpotDetail spot={spot} others={others} sample={isSample} onBack={back} onOpen={openSpot} />
            {!isSample && <RelatedPosts key={spot.id} spot={spot} />}
          </>
        ) : spotId !== null && !isSample ? (
          <main className="list">
            <div>
              <button type="button" className="btn-outline" onClick={back}>목록으로 돌아가기</button>
            </div>
            <p role="status">{remote.error || '여행지 정보를 불러오는 중이에요.'}</p>
          </main>
        ) : (
          <main className="list">
            <div className="filters">
              <Chips label="지역" options={REGIONS} value={region} onChange={changeRegion} />
              <Chips label="카테고리" options={CATEGORIES} value={cat} onChange={changeCat} />
            </div>
            <div className="result-bar">
              <p aria-live="polite">{firstLoad ? '여행지를 불러오는 중…' : `${total.toLocaleString('ko-KR')}곳의 여행지`}</p>
              {filtered && <button type="button" className="btn-outline" onClick={reset}>필터 초기화</button>}
            </div>
            {sample && <p className="note">실시간 정보를 불러오지 못해 샘플 데이터를 보여 드려요. ({list.error})</p>}
            {firstLoad ? null : results.length === 0 ? (
              <EmptyState onReset={reset} />
            ) : (
              <div className="grid">
                {results.map((s) => <SpotCard key={s.id} spot={s} onOpen={openSpot} />)}
              </div>
            )}
            {!sample && !firstLoad && list.error && <p className="note">더 불러오지 못했어요. ({list.error})</p>}
            {!sample && !firstLoad && list.hasMore && (
              <button type="button" className="btn-more" disabled={list.loading} onClick={() => setPage(list.error ? 1 : page + 1)}>
                {list.loading ? '불러오는 중…' : list.error ? '처음부터 다시 불러오기' : '여행지 더 보기'}
              </button>
            )}
            {!sample && !firstLoad && <p className="note">자료 · 사진: 한국관광공사 (공공데이터포털)</p>}
          </main>
        )}
      </div>
    </div>
  )
}
