import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'
import { ErrorBoundary, ErrorPage, installBlankScreenGuard } from './components/ErrorPage'
import './styles/app.css'

const root = document.getElementById('root')
if (!root) throw new Error('#root 를 찾을 수 없습니다')

const reactRoot = createRoot(root)
// React 밖에서 죽은 경우 — 루트가 비어 있을 때만 덮는다 (installBlankScreenGuard 주석 참고)
installBlankScreenGuard(root, (error) => reactRoot.render(<ErrorPage error={error} />))
reactRoot.render(
  <StrictMode>
    {/* 패널 하나가 던지면 열린 프로젝트 전부의 화면이 같이 날아간다 — 여기서 막는다 */}
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
