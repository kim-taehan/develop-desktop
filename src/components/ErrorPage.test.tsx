// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ErrorBoundary, ErrorPage, installBlankScreenGuard } from './ErrorPage'

// 패널 하나가 던져도 열린 프로젝트 전부의 화면이 날아가지 않는지 확인한다.

beforeEach(() => {
  // React 는 경계가 잡은 에러도 console.error 로 흘린다 — 테스트 출력만 조용히 한다
  vi.spyOn(console, 'error').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

/** 렌더 중 반드시 던지는 자식 */
function Bomb(): never {
  throw new Error('렌더 폭발')
}

describe('ErrorBoundary', () => {
  it('자식이 렌더 중 던지면 흰 화면 대신 에러 페이지가 선다', () => {
    render(
      <ErrorBoundary>
        <Bomb />
      </ErrorBoundary>,
    )

    expect(screen.getByRole('alert')).toBeTruthy()
    expect(screen.getByText('Could not draw the screen')).toBeTruthy()
    expect(screen.getByText('렌더 폭발')).toBeTruthy()
  })

  it('에러가 없으면 자식을 그대로 그린다', () => {
    render(
      <ErrorBoundary>
        <span>정상 화면</span>
      </ErrorBoundary>,
    )

    expect(screen.getByText('정상 화면')).toBeTruthy()
    expect(screen.queryByRole('alert')).toBeNull()
  })
})

describe('ErrorPage', () => {
  it('스택은 접어 둔다 — 먼저 보여야 할 것은 사유와 할 일이다', () => {
    const { container } = render(<ErrorPage error={new Error('원인')} />)

    expect(screen.getByText('Details')).toBeTruthy()
    // 여러 줄 스택은 getByText 의 공백 정규화에 안 걸린다 — textContent 로 본다
    expect(container.querySelector('.crash__stack')?.textContent).toContain('원인')
  })

  it('Error 가 아닌 값이 와도 메시지로 보여준다', () => {
    render(<ErrorPage error="문자열 오류" />)

    expect(screen.getByText('문자열 오류')).toBeTruthy()
    expect(document.querySelector('.crash__stack')).toBeNull()
  })

  it('다시 불러오기가 재로드를 부른다', () => {
    // jsdom 은 location.reload 재정의를 막는다 — 기본값이 reload 인 onReload 를 주입해 본다
    const onReload = vi.fn()
    render(<ErrorPage error={new Error('원인')} onReload={onReload} />)

    fireEvent.click(screen.getByRole('button', { name: 'Reload' }))
    expect(onReload).toHaveBeenCalledTimes(1)
  })
})

describe('installBlankScreenGuard', () => {
  it('루트가 비어 있으면(부트 실패) 에러 페이지를 그린다', () => {
    const container = document.createElement('div')
    const paint = vi.fn()
    installBlankScreenGuard(container, paint)

    const error = new Error('부트 실패')
    window.dispatchEvent(new ErrorEvent('error', { error }))

    expect(paint).toHaveBeenCalledWith(error)
  })

  it('화면이 이미 떠 있으면 덮지 않는다 — 비동기 에러 하나로 멀쩡한 터미널을 가릴 순 없다', () => {
    const container = document.createElement('div')
    container.appendChild(document.createElement('main'))
    const paint = vi.fn()
    installBlankScreenGuard(container, paint)

    window.dispatchEvent(new ErrorEvent('error', { error: new Error('비동기 에러') }))

    expect(paint).not.toHaveBeenCalled()
  })

  it('미처리 rejection 도 같은 문으로 들어온다', () => {
    const container = document.createElement('div')
    const paint = vi.fn()
    installBlankScreenGuard(container, paint)

    const event = new Event('unhandledrejection') as Event & { reason: unknown }
    event.reason = '거절된 약속'
    window.dispatchEvent(event)

    expect(paint).toHaveBeenCalledWith('거절된 약속')
  })
})
