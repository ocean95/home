// 관광정보 API 중계. 인증키는 서버(개발 서버 · Cloudflare Pages Functions)에만 둡니다.
const BASE = 'https://apis.data.go.kr/B551011/KorService2'
const PAGE_SIZE = 12

// 화면의 지역 묶음 → 법정동 시도코드
const REGION_CODES = {
  '수도권': ['11', '28', '41'],
  '강원': ['51'],
  '충청': ['30', '36110', '43', '44'],
  // 12는 전남광주통합특별시
  '전라': ['12', '52'],
  '경상': ['26', '27', '31', '47', '48'],
  '제주': ['50'],
}

// 분류 하나에 호출이 여러 번 필요하면 배열에 나열합니다.
const CATEGORY_QUERIES = {
  '전체': [{ contentTypeId: '12' }],
  '자연': [{ contentTypeId: '12', lclsSystm1: 'NA' }],
  '바다': [{ contentTypeId: '12', keyword: '해수욕장' }],
  '역사·문화': [
    { contentTypeId: '12', lclsSystm1: 'HS' },
    { contentTypeId: '12', lclsSystm1: 'VE' },
  ],
  '체험': [{ contentTypeId: '12', lclsSystm1: 'EX' }],
  '먹거리': [{ contentTypeId: '39' }],
}

// 상세 화면에 보여 줄 소개정보 항목. 관광타입마다 필드 이름이 다릅니다.
const INTRO_FIELDS = {
  '12': [['이용 시간', 'usetime'], ['쉬는 날', 'restdate'], ['주차', 'parking']],
  '14': [['이용 시간', 'usetimeculture'], ['쉬는 날', 'restdateculture'], ['이용 요금', 'usefee'], ['주차', 'parkingculture']],
  '28': [['이용 시간', 'usetimeleports'], ['쉬는 날', 'restdateleports'], ['주차', 'parkingleports']],
  '39': [['대표 메뉴', 'firstmenu'], ['영업 시간', 'opentimefood'], ['쉬는 날', 'restdatefood'], ['주차', 'parkingfood']],
}

class ApiError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function call(path, params, key) {
  const query = new URLSearchParams({ MobileOS: 'WEB', MobileApp: 'home', _type: 'json', ...params })
  // 인코딩 키를 넣어도 두 번 인코딩되지 않게 되돌립니다.
  query.set('serviceKey', key.includes('%') ? decodeURIComponent(key) : key)

  const res = await fetch(`${BASE}/${path}?${query}`, { signal: AbortSignal.timeout(10000) })
  const text = await res.text()
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new ApiError(502, `관광정보 API가 JSON이 아닌 응답을 보냈어요 (HTTP ${res.status})`)
  }
  const header = data.response?.header
  if (header?.resultCode !== '0000') {
    const reason =
      data.OpenAPI_ServiceResponse?.cmmMsgHeader?.returnAuthMsg ?? header?.resultMsg ?? data.resultMsg ?? `HTTP ${res.status}`
    throw new ApiError(502, `관광정보 API 오류: ${reason}`)
  }
  const body = data.response.body
  return { items: body.items?.item ?? [], total: Number(body.totalCount) || 0 }
}

const https = (url) => (url ? url.replace(/^http:\/\//, 'https://') : '')

const plain = (html = '') =>
  String(html)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .trim()

function categoryOf(item) {
  if (item.contenttypeid === '39') return '먹거리'
  if (/해수욕장|해변/.test(item.title)) return '바다'
  return { NA: '자연', HS: '역사·문화', VE: '역사·문화', EX: '체험' }[item.lclsSystm1] ?? '관광지'
}

function toSpot(item) {
  const code = String(item.lDongRegnCd ?? '')
  const region = Object.keys(REGION_CODES).find((name) => REGION_CODES[name].includes(code)) ?? ''
  return {
    id: Number(item.contentid),
    name: item.title,
    region,
    place: item.addr1?.split(' ')[1] ?? '',
    cat: categoryOf(item),
    desc: item.addr1 ?? '',
    image: https(item.firstimage || item.firstimage2),
    imageType: item.cpyrhtDivCd ?? '',
  }
}

async function list(search, key) {
  const region = search.get('region') || '전체'
  const category = search.get('category') || '전체'
  const page = Math.max(1, Math.min(100, Number.parseInt(search.get('page'), 10) || 1))
  if (!Object.hasOwn(CATEGORY_QUERIES, category) || (region !== '전체' && !Object.hasOwn(REGION_CODES, region))) {
    throw new ApiError(400, '알 수 없는 지역 또는 카테고리예요')
  }

  const codes = region === '전체' ? [null] : REGION_CODES[region]
  const requests = codes.flatMap((code) => CATEGORY_QUERIES[category].map((query) => ({ code, query })))
  const size = Math.ceil(PAGE_SIZE / requests.length)
  const results = await Promise.all(
    requests.map(({ code, query }) =>
      // arrange=Q: 대표 이미지가 있는 것만, 최근 수정순
      call(
        query.keyword ? 'searchKeyword2' : 'areaBasedList2',
        { ...query, arrange: 'Q', numOfRows: size, pageNo: page, ...(code && { lDongRegnCd: code }) },
        key,
      ),
    ),
  )
  const total = results.reduce((sum, r) => sum + r.total, 0)
  return {
    items: results.flatMap((r) => r.items).map(toSpot),
    total,
    hasMore: results.some((r) => page * size < r.total),
  }
}

async function detail(search, key) {
  const contentId = search.get('id') ?? ''
  if (!/^\d{1,10}$/.test(contentId)) throw new ApiError(400, '잘못된 여행지 번호예요')

  const [item] = (await call('detailCommon2', { contentId }, key)).items
  if (!item) throw new ApiError(404, '여행지를 찾을 수 없어요')

  let info = []
  const fields = INTRO_FIELDS[item.contenttypeid]
  if (fields) {
    // 소개정보는 실패해도 기본 정보는 보여 줍니다.
    const intro = await call('detailIntro2', { contentId, contentTypeId: item.contenttypeid }, key).catch(() => null)
    info = fields.map(([label, name]) => [label, plain(intro?.items[0]?.[name])]).filter(([, value]) => value)
  }
  return {
    ...toSpot(item),
    desc: plain(item.overview),
    address: [item.addr1, item.addr2].filter(Boolean).join(' '),
    tel: plain(item.tel),
    homepage: String(item.homepage ?? '').match(/https?:\/\/[^\s"'<>]+/)?.[0] ?? '',
    info,
  }
}

const ROUTES = { '/api/spots': list, '/api/spot': detail }

export async function handleTour(url, key) {
  const route = ROUTES[url.pathname]
  if (!route) return { status: 404, body: { message: '없는 주소예요' } }
  if (!key) return { status: 503, body: { message: 'TOUR_API_KEY가 설정되지 않았어요' } }
  try {
    return { status: 200, body: await route(url.searchParams, key.trim()) }
  } catch (error) {
    // 요청 주소에는 인증키가 들어 있으므로 오류 내용은 정해 둔 문구만 돌려줍니다.
    if (error instanceof ApiError) return { status: error.status, body: { message: error.message } }
    return { status: 502, body: { message: '관광정보 API에 연결하지 못했어요' } }
  }
}
