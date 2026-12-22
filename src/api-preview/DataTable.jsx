import { useState } from 'react'
import { CATEGORIES, REGIONS } from '../data/spots'
import { useSpotList } from '../data/useTour'
import Chips from '../components/Chips'

const COLUMNS = ['id', 'name', 'region', 'place', 'cat', 'desc', 'image', 'imageType']

// 백엔드(/api/spots)가 돌려준 값을 가공 없이 보여 줍니다. 샘플 데이터로 대신하지 않습니다.
export default function DataTable() {
  const [region, setRegion] = useState('전체')
  const [category, setCategory] = useState('전체')
  const [page, setPage] = useState(1)
  const list = useSpotList(region, category, page)
  const url = `/api/spots?region=${region}&category=${category}&page=${page}`

  return (
    <main className="page">
      <div className="wrap">
        <h1>백엔드 데이터 표</h1>
        <div className="filters">
          <Chips label="지역" options={REGIONS} value={region} onChange={(v) => { setRegion(v); setPage(1) }} />
          <Chips label="카테고리" options={CATEGORIES} value={category} onChange={(v) => { setCategory(v); setPage(1) }} />
        </div>
        <section className="panel">
          <p>
            <code>GET {url}</code>
          </p>
          <p role="status">
            {list.loading
              ? '불러오는 중…'
              : list.error
                ? `호출 실패: ${list.error}`
                : `전체 ${list.total.toLocaleString('ko-KR')}건 중 ${list.items.length}건`}
          </p>
          {list.items.length > 0 && (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>{COLUMNS.map((c) => <th key={c} scope="col">{c}</th>)}</tr>
                </thead>
                <tbody>
                  {list.items.map((item) => (
                    <tr key={item.id}>
                      {COLUMNS.map((c) => (
                        <td key={c}>
                          {c === 'image' && item.image ? (
                            <a href={item.image} target="_blank" rel="noreferrer">보기</a>
                          ) : (
                            item[c]
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {list.hasMore && !list.error && (
            <button type="button" className="btn-outline" disabled={list.loading} onClick={() => setPage(page + 1)}>
              더 보기
            </button>
          )}
        </section>
      </div>
    </main>
  )
}
