import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { handleTour } from './server/tour.js'

// 개발 서버와 preview에서도 Cloudflare와 같은 /api 주소를 제공합니다.
function tourApi(key) {
  // 반환값이 있으면 Vite가 후처리 함수로 호출하므로 중괄호로 감쌉니다.
  const use = (server) => {
    server.middlewares.use(async (req, res, next) => {
      if (!req.url.startsWith('/api/')) return next()
      const { status, body } = await handleTour(new URL(req.url, 'http://localhost'), key)
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' })
      res.end(JSON.stringify(body))
    })
  }
  return { name: 'tour-api', configureServer: use, configurePreviewServer: use }
}

// https://vite.dev/config/
export default defineConfig(({ mode }) => {
  // VITE_ 접두사가 없는 값은 브라우저 코드에 포함되지 않습니다.
  const env = loadEnv(mode, process.cwd(), '')
  return { plugins: [react(), tourApi(env.TOUR_API_KEY)] }
})
