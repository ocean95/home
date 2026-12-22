import { handleTour } from '../../server/tour.js'

// Cloudflare Pages Functions. 환경변수(Secret) TOUR_API_KEY가 필요합니다.
export async function onRequestGet({ request, env }) {
  const { status, body } = await handleTour(new URL(request.url), env.TOUR_API_KEY)
  // 개발계정 트래픽(1,000)을 아끼려고 성공 응답은 브라우저가 한 시간 다시 씁니다.
  return Response.json(body, {
    status,
    headers: { 'Cache-Control': status === 200 ? 'public, max-age=3600' : 'no-store' },
  })
}
