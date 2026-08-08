// @vitest-environment jsdom
import { useEffect, useRef } from 'react'
import { cleanup, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { GestureKind } from './mouseGesture'
import { useMouseGesture } from './useMouseGesture'

afterEach(cleanup)

/**
 * 래퍼 안에 **네이티브** mousedown 리스너를 단 자식을 둔다 —
 * xterm 이 하는 것과 같은 방식이다 (xterm 은 pointer 가 아니라 mouse 를 듣는다).
 */
function Harness({
  onGesture,
  childListener,
}: {
  onGesture: (kind: GestureKind) => void
  childListener: (event: MouseEvent) => void
}): React.ReactElement {
  const gesture = useMouseGesture(onGesture)
  const child = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const node = child.current
    if (node === null) return
    node.addEventListener('mousedown', childListener)
    return () => node.removeEventListener('mousedown', childListener)
  }, [childListener])

  return (
    <div {...gesture.handlers} data-testid="wrapper">
      <div ref={child} data-testid="child" />
    </div>
  )
}

function mouseDown(target: Element, button: number): void {
  target.dispatchEvent(new MouseEvent('mousedown', { button, bubbles: true, cancelable: true }))
}

describe('useMouseGesture', () => {
  it('우클릭 mousedown 은 자식(xterm)에게 내려가지 않는다', () => {
    const childListener = vi.fn()
    const { getByTestId } = render(<Harness onGesture={vi.fn()} childListener={childListener} />)

    mouseDown(getByTestId('child'), 2)
    expect(childListener).not.toHaveBeenCalled()
  })

  it('좌클릭은 그대로 내려간다 — 터미널 텍스트 선택을 막으면 안 된다', () => {
    const childListener = vi.fn()
    const { getByTestId } = render(<Harness onGesture={vi.fn()} childListener={childListener} />)

    mouseDown(getByTestId('child'), 0)
    expect(childListener).toHaveBeenCalledTimes(1)
  })
})
