import { Component, type ReactNode } from 'react'
import { t } from '../../shared/i18n/messages'

// 흰 화면의 마지막 방어선.
//
// App 은 열려 있는 프로젝트의 ProjectPane 을 **전부 동시에** 그린다 (`open.map`).
// 경계가 없으면 한 패널의 FileTree·DiffView·CodeEditor 가 한 번 던진 순간 React 가
// 트리 전체를 unmount 한다 — 보고 있지도 않던 나머지 프로젝트의 터미널까지 같이 사라진다.
//
// pty 는 메인 프로세스에 살아 있으므로 화면만 잃은 것이다. location.reload() 로
// 세션을 그대로 둔 채 화면만 다시 붙일 수 있다 — 그래서 재로드 하나면 충분하다.
//
// renderer→main 로그 IPC 는 없다. 사유는 콘솔에만 남긴다.

export interface ErrorBoundaryProps {
  children: ReactNode
}

interface ErrorBoundaryState {
  error: Error | null
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  override state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  override componentDidCatch(error: Error): void {
    console.error('[renderer] render failed:', error)
  }

  override render(): ReactNode {
    return this.state.error === null ? this.props.children : <ErrorPage error={this.state.error} />
  }
}

export interface ErrorPageProps {
  error: unknown
  /** 기본은 재로드. jsdom 이 location.reload 재정의를 막아 테스트에서만 주입한다. */
  onReload?: () => void
}

/** 화면 전체를 덮는 에러 페이지. 할 수 있는 일이 하나뿐이니 버튼도 하나다. */
export function ErrorPage({
  error,
  onReload = () => window.location.reload(),
}: ErrorPageProps): React.ReactElement {
  const message = error instanceof Error ? error.message : String(error)
  const stack = error instanceof Error ? error.stack : undefined

  return (
    <div className="crash" role="alert">
      <h1 className="crash__title">{t('Could not draw the screen')}</h1>
      <p className="crash__message">{message === '' ? t('Unknown error') : message}</p>
      {/* 작업 중이던 터미널은 살아 있다는 사실을 먼저 말한다 — 이걸 모르면 앱을 껐다 켠다 */}
      <p className="crash__hint">
        {t('Your work in progress is untouched. Reloading brings you back to where you were.')}
      </p>
      {stack !== undefined && (
        <details className="crash__details">
          <summary className="crash__summary">{t('Details')}</summary>
          <pre className="crash__stack">{stack}</pre>
        </details>
      )}
      <button type="button" className="crash__reload" onClick={onReload}>
        {t('Reload')}
      </button>
    </div>
  )
}

/**
 * React 밖에서 죽은 경우(부트 중 throw·미처리 rejection)를 잡는다.
 *
 * **루트가 아직 비어 있을 때만** 그린다. 화면이 멀쩡히 떠 있는데 어딘가의 비동기
 * rejection 하나가 전체를 에러 페이지로 덮으면, 멀쩡하던 프로젝트 터미널까지 못 쓰게 된다
 * — 진짜 흰 화면이 아닌 이상 콘솔로 충분하다.
 */
export function installBlankScreenGuard(
  container: HTMLElement,
  render: (error: unknown) => void,
): void {
  const showIfBlank = (error: unknown): void => {
    console.error('[renderer] unhandled error:', error)
    if (container.childElementCount === 0) render(error)
  }
  window.addEventListener('error', (event) => showIfBlank(event.error ?? event.message))
  window.addEventListener('unhandledrejection', (event) => showIfBlank(event.reason))
}
