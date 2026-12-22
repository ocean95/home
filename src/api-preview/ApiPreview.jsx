import { useState } from 'react'
import spec from './spec.json'

const BASE = 'https://apis.data.go.kr/B551011/KorService2'
const DOC = 'https://www.data.go.kr/data/15101578/openapi.do'

const GROUPS = [
  ['코드 조회', ['ldongCode2', 'lclsSystmCode2', 'areaCode2', 'categoryCode2']],
  ['목록 · 검색', ['areaBasedList2', 'locationBasedList2', 'searchKeyword2', 'searchFestival2', 'searchStay2']],
  ['상세', ['detailCommon2', 'detailIntro2', 'detailInfo2', 'detailImage2', 'detailPetTour2']],
  ['무장애 · 동기화', ['barrierFreeList2', 'barrierFreeDetail2', 'barrierFreeImage2', 'areaBasedSyncList2']],
]

const DEFAULTS = { MobileOS: 'WEB', MobileApp: 'home', _type: 'json', numOfRows: '10', pageNo: '1' }
const EXAMPLES = {
  searchKeyword2: { keyword: '수목원' },
  searchFestival2: { eventStartDate: '20261226' },
  searchStay2: { lDongRegnCd: '11' },
  locationBasedList2: { mapX: '126.9769', mapY: '37.5796', radius: '2000' },
  detailCommon2: { contentId: '126508' },
  detailIntro2: { contentId: '126508', contentTypeId: '12' },
  detailInfo2: { contentId: '126508', contentTypeId: '12' },
  detailImage2: { contentId: '126508' },
  barrierFreeDetail2: { contentId: '126508' },
  barrierFreeImage2: { contentId: '126508' },
}

const ERRORS = [
  ['00', '정상'],
  ['02', '데이터베이스 에러'],
  ['03', '데이터 없음'],
  ['05', '서비스 연결 실패 (시간 초과)'],
  ['10', '잘못된 요청 파라미터'],
  ['11', '필수 파라미터 누락'],
  ['21', '일시적으로 사용할 수 없는 서비스키'],
  ['30', '등록되지 않은 서비스키'],
  ['33', '서명되지 않은 호출'],
]

// 구조를 보여 주기 위한 가짜 값이며 실제 응답이 아닙니다.
const SAMPLE = {
  response: {
    header: { resultCode: '0000', resultMsg: 'OK' },
    body: {
      items: {
        item: [
          {
            contentid: '000000',
            contenttypeid: '12',
            title: '예시 관광지',
            addr1: '서울특별시 예시구 예시로 1',
            mapx: '126.0000',
            mapy: '37.0000',
            firstimage: '',
            tel: '',
          },
        ],
      },
      numOfRows: 1,
      pageNo: 1,
      totalCount: 1,
    },
  },
}

const isDeprecated = (x) => x.desc?.startsWith('미사용항목')
const byPath = Object.fromEntries(spec.map((e) => [e.path, e]))

function buildUrl(path, params, key) {
  const query = new URLSearchParams()
  for (const [name, value] of Object.entries(params)) if (value.trim()) query.set(name, value.trim())
  // 인코딩 키(%2F 등)를 붙여 넣어도 두 번 인코딩되지 않게 되돌립니다.
  let raw = key.trim()
  if (raw.includes('%')) {
    try {
      raw = decodeURIComponent(raw)
    } catch {
      // 잘못된 % 표기는 입력값 그대로 보냅니다.
    }
  }
  const keyPart = raw ? encodeURIComponent(raw) : '인증키'
  return `${BASE}/${path}?serviceKey=${keyPart}&${query}`
}

function Explorer({ endpoint, apiKey }) {
  const initial = () => ({ ...DEFAULTS, ...EXAMPLES[endpoint.path] })
  const [values, setValues] = useState(initial)
  const [result, setResult] = useState(null)
  const [loading, setLoading] = useState(false)

  const params = endpoint.params.filter((p) => p.name !== 'serviceKey' && !isDeprecated(p))
  params.sort((a, b) => b.required - a.required)
  const current = Object.fromEntries(params.map((p) => [p.name, values[p.name] ?? '']))
  const missing = params.filter((p) => p.required && !current[p.name].trim()).map((p) => p.name)
  const shownUrl = buildUrl(endpoint.path, current, '')
  const fields = endpoint.fields.filter((f) => !isDeprecated(f))

  const code = `const query = new URLSearchParams(${JSON.stringify(
    Object.fromEntries(Object.entries(current).filter(([, v]) => v.trim())),
    null,
    2,
  )})
query.set('serviceKey', SERVICE_KEY) // Decoding 키

const res = await fetch(\`${BASE}/${endpoint.path}?\${query}\`)
const data = await res.json()
const items = data.response?.body?.items?.item ?? [] // 0건이면 items가 빈 문자열`

  async function call() {
    setLoading(true)
    setResult(null)
    try {
      const res = await fetch(buildUrl(endpoint.path, current, apiKey))
      const text = await res.text()
      let body = text
      try {
        body = JSON.stringify(JSON.parse(text), null, 2)
      } catch {
        // XML 오류 응답은 원문 그대로 보여 줍니다.
      }
      setResult({ status: `HTTP ${res.status}`, body })
    } catch (error) {
      setResult({ status: '호출 실패', body: `네트워크 오류: ${error.message}` })
    }
    setLoading(false)
  }

  return (
    <div className="explorer">
      <header>
        <h3>{endpoint.name}</h3>
        <code>GET /{endpoint.path}</code>
      </header>

      <form
        onSubmit={(e) => {
          e.preventDefault()
          call()
        }}
      >
        <h4>요청 파라미터</h4>
        <div className="params">
          {params.map((p) => (
            <label key={p.name}>
              <span>
                <code>{p.name}</code>
                {p.required && <b> 필수</b>}
              </span>
              <input value={current[p.name]} onChange={(e) => setValues({ ...values, [p.name]: e.target.value })} />
              <small>{p.desc}</small>
            </label>
          ))}
        </div>
        <h4>요청 URL</h4>
        <pre className="wrap-pre">{shownUrl}</pre>
        <div className="actions">
          <button className="btn-primary" disabled={loading || !apiKey.trim() || missing.length > 0}>
            {loading ? '호출 중…' : '실제 호출'}
          </button>
          <button type="button" className="btn-outline" onClick={() => setValues(initial())}>
            예시 값으로 되돌리기
          </button>
          {!apiKey.trim() && <span>위에 인증키를 넣으면 호출할 수 있어요.</span>}
          {missing.length > 0 && <span>필수 값이 비어 있어요: {missing.join(', ')}</span>}
        </div>
      </form>

      <div aria-live="polite">
        {result && (
          <>
            <h4>실제 응답 · {result.status}</h4>
            <pre>{result.body}</pre>
          </>
        )}
      </div>

      <h4>JavaScript 코드</h4>
      <pre>{code}</pre>

      <h4>응답 항목 {fields.length}개 (response.body.items.item)</h4>
      <div className="table-scroll">
        <table>
          <tbody>
            {fields.map((f) => (
              <tr key={f.name}>
                <th scope="row">
                  <code>{f.name}</code>
                </th>
                <td>{f.desc}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function ApiPreview() {
  const [apiKey, setApiKey] = useState('')
  const [path, setPath] = useState('areaBasedList2')

  return (
    <main className="page">
      <div className="wrap">
        <header className="hero">
          <div className="hero-inner">
            <h1>관광정보 API 미리보기</h1>
            <p>한국관광공사 국문 관광정보 서비스(GW)의 구조와 쓰는 법</p>
          </div>
        </header>

        <section className="panel">
          <h2>한눈에 보기</h2>
          <dl className="facts">
            <dt>기본 주소</dt>
            <dd>
              <code>{BASE}</code>
            </dd>
            <dt>방식</dt>
            <dd>REST GET, 기본 XML이며 _type=json을 붙이면 JSON</dd>
            <dt>트래픽</dt>
            <dd>개발계정 1,000 (운영계정은 활용사례 등록 후 증가 신청)</dd>
            <dt>비용 · 승인</dt>
            <dd>무료, 개발단계 자동승인</dd>
            <dt>이미지</dt>
            <dd>cpyrhtDivCd가 Type1이면 출처표시, Type3이면 출처표시와 변경금지</dd>
            <dt>원문</dt>
            <dd>
              <a href={DOC} target="_blank" rel="noreferrer">
                공공데이터포털 문서
              </a>
            </dd>
          </dl>
        </section>

        <section className="panel">
          <h2>쓰는 순서</h2>
          <ol>
            <li>공공데이터포털에서 활용신청을 하고, 마이페이지에서 일반 인증키(Decoding)를 복사합니다.</li>
            <li>
              <code>ldongCode2</code>(지역), <code>lclsSystmCode2</code>(분류)로 필터에 쓸 코드를 얻습니다.
            </li>
            <li>
              <code>areaBasedList2</code>에 코드를 넣어 목록을 받습니다.
            </li>
            <li>
              목록의 <code>contentid</code>로 <code>detailCommon2</code>(개요), <code>detailIntro2</code>(이용시간 등),{' '}
              <code>detailImage2</code>(사진)를 호출합니다.
            </li>
          </ol>
        </section>

        <section className="panel two">
          <div>
            <h2>응답 구조 (예시 값)</h2>
            <pre>{JSON.stringify(SAMPLE, null, 2)}</pre>
          </div>
          <div>
            <h2>결과 코드</h2>
            <table>
              <tbody>
                {ERRORS.map(([c, text]) => (
                  <tr key={c}>
                    <th scope="row">{c}</th>
                    <td>{text}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p>
              인증키 오류는 <code>response</code>가 아니라 <code>OpenAPI_ServiceResponse</code> 형태로 옵니다.
            </p>
          </div>
        </section>

        <section className="panel">
          <h2>직접 호출해 보기</h2>
          <label className="key">
            <b>인증키</b>
            <input
              type="password"
              autoComplete="off"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="마이페이지의 일반 인증키"
            />
            <small>저장하지 않으며 apis.data.go.kr 호출에만 씁니다. 새로고침하면 지워집니다.</small>
          </label>
          {GROUPS.map(([label, paths]) => (
            <div className="chip-row" key={label}>
              <span className="chip-label">{label}</span>
              <div className="chips">
                {paths.map((p) => (
                  <button key={p} className="chip" aria-pressed={p === path} onClick={() => setPath(p)}>
                    {byPath[p].name}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <Explorer key={path} endpoint={byPath[path]} apiKey={apiKey} />
        </section>

        <section className="panel">
          <h2>서비스에 연결할 때 주의</h2>
          <p>
            React 코드나 <code>VITE_</code> 환경변수에 넣은 키는 방문자에게 그대로 보입니다. 공개 배포에서는 Cloudflare
            Pages Functions 같은 서버 쪽에 키를 두고 중계하는 방식을 권합니다.
          </p>
        </section>
      </div>
    </main>
  )
}
