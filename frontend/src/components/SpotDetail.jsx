import { Fragment } from 'react'
import Cover from './Cover'

export default function SpotDetail({ spot, others, sample, onBack, onOpen }) {
  return (
    <section className="detail">
      <div>
        <button type="button" className="btn-outline" onClick={onBack}>목록으로 돌아가기</button>
      </div>
      <article className="detail-card">
        <Cover spot={spot} size="detail" />
        <div className="detail-main">
          <div className="sign sign-lg"><h2>{spot.name}</h2></div>
          <div className="detail-body">
            <p className="detail-desc pre-line">{spot.desc}</p>
            <dl>
              <dt>지역</dt><dd>{spot.region} {spot.place}</dd>
              <dt>카테고리</dt><dd>{spot.cat}</dd>
              {sample && <><dt>어울리는 일정</dt><dd>주말 당일치기</dd></>}
              {spot.address && <><dt>주소</dt><dd>{spot.address}</dd></>}
              {spot.tel && <><dt>전화</dt><dd>{spot.tel}</dd></>}
              {spot.info?.map(([label, value]) => (
                <Fragment key={label}><dt>{label}</dt><dd className="pre-line">{value}</dd></Fragment>
              ))}
              {spot.homepage && <><dt>홈페이지</dt><dd><a href={spot.homepage} target="_blank" rel="noreferrer">{spot.homepage}</a></dd></>}
            </dl>
          </div>
        </div>
      </article>
      {spot.plan && <section className="panel">
        <h3>당일치기 코스 제안</h3>
        <ol className="steps">
          {spot.plan.map((p, i) => {
            const [when, what] = p.split('|')
            return (
              <li key={p}>
                <b>{i + 1}. {when}</b>
                <span>{what}</span>
              </li>
            )
          })}
        </ol>
      </section>}
      {others.length > 0 && (
        <section className="others">
          <h3>같은 지역의 다른 여행지</h3>
          <div className="others-grid">
            {others.map((s) => (
              <button key={s.id} type="button" className="other" onClick={() => onOpen(s.id)}>
                <span className="other-name">{s.name}</span>
                <span className="meta">{s.place} · {s.cat}</span>
              </button>
            ))}
          </div>
        </section>
      )}
      <p className="note">{sample ? '샘플 데이터예요.' : '자료 · 사진: 한국관광공사.'} 방문 전에 운영 시간과 휴무일을 공식 안내에서 확인하세요.</p>
    </section>
  )
}
