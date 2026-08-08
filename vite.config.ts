import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Electron 은 프로덕션에서 file:// 로 로드하므로 상대 경로 자산이 필요하다.

/**
 * index.html 의 CSP 에서 **개발 서버 몫만** 걷어낸다.
 *
 * dev 는 vite 개발 서버(HMR·react-refresh)를 로드하므로 localhost 연결과
 * inline script 를 허용해야 한다. 포장한 앱은 그 둘이 필요 없는데, 그대로 두면
 * 배포판이 localhost 로 붙을 수 있는 문을 열어 둔 채 나간다.
 *
 * 한 벌만 관리하려고 여기서 깎는다 — index.html 을 둘로 나누면 한쪽만 고치게 된다.
 */
function tightenCsp(): Plugin {
  return {
    name: 'tighten-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html
        .replace(/ ws:\/\/localhost:5274 http:\/\/localhost:5274/g, '')
        .replace(/script-src 'self' 'unsafe-inline'/g, "script-src 'self'")
    },
  }
}

export default defineConfig({
  base: './',
  plugins: [react(), tightenCsp()],
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    // 폴리필은 inline script 로 들어간다 — script-src 에서 'unsafe-inline' 을 빼려면
    // 이걸 꺼야 한다. Electron 33 의 Chromium 은 modulepreload 를 이미 안다.
    modulePreload: { polyfill: false },
  },
  server: {
    port: 5274,
    strictPort: true,
  },
})
