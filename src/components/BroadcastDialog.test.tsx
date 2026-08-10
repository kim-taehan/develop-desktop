// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ProjectRecord } from '../../shared/projects/record'
import { BroadcastDialog } from './BroadcastDialog'

afterEach(cleanup)

const project = (id: string, name: string): ProjectRecord => ({
  id,
  path: `/tmp/${name}`,
  name,
  favorite: false,
  cli: 'claude',
  lastOpenedAt: 0,
})

const OPEN = [project('a', 'backend'), project('b', 'frontend'), project('c', 'cli')]

function setup(busy: string[] = []) {
  const onSend = vi.fn()
  const onClose = vi.fn()
  render(
    <BroadcastDialog
      open={OPEN}
      busy={new Set(busy)}
      onSend={onSend}
      onClose={onClose}
    />,
  )
  return { onSend, onClose }
}

const send = (): HTMLElement => screen.getByRole('button', { name: /^Send to / })

describe('BroadcastDialog', () => {
  it('작업 중인 곳은 기본으로 꺼져 있고 그 사실을 적는다', () => {
    setup(['b'])

    const boxes = screen.getAllByRole('checkbox')
    expect(boxes.map((box) => (box as HTMLInputElement).checked)).toEqual([true, false, true])
    expect(screen.getByText('Working')).toBeTruthy()
    expect(send().textContent).toBe('Send to 2')
  })

  it('버튼 개수가 선택을 따라간다 — 누르기 전에 무엇을 하는지 보여야 한다', () => {
    setup()
    expect(send().textContent).toBe('Send to 3')

    fireEvent.click(screen.getAllByRole('checkbox')[0] as HTMLElement)
    expect(send().textContent).toBe('Send to 2')
  })

  it('고른 곳마다 한 번씩, 글자 뒤에 전송 키를 붙여 보낸다', () => {
    const { onSend, onClose } = setup(['c'])

    fireEvent.change(screen.getByLabelText('Instruction to send'), {
      target: { value: '  CHANGELOG 갱신해줘  ' },
    })
    fireEvent.click(send())

    // 작업 중인 c 는 빠지고, 앞뒤 공백은 떼고 보낸다
    expect(onSend).toHaveBeenCalledTimes(1)
    expect(onSend).toHaveBeenCalledWith(['a', 'b'], 'CHANGELOG 갱신해줘')
    expect(onClose).toHaveBeenCalled()
  })

  it('빈 글자로는 보내지 못한다', () => {
    const { onSend } = setup()

    expect((send() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByLabelText('Instruction to send'), { target: { value: '   ' } })
    fireEvent.click(send())
    expect(onSend).not.toHaveBeenCalled()
  })

  it('고른 곳이 없으면 보내지 못한다', () => {
    const { onSend } = setup()

    fireEvent.change(screen.getByLabelText('Instruction to send'), { target: { value: '해줘' } })
    for (const box of screen.getAllByRole('checkbox')) fireEvent.click(box)

    expect(send().textContent).toBe('Send to 0')
    expect((send() as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(send())
    expect(onSend).not.toHaveBeenCalled()
  })

  it('입력칸에서 Enter 로도 보낸다', () => {
    const { onSend } = setup()

    const input = screen.getByLabelText('Instruction to send')
    fireEvent.change(input, { target: { value: '해줘' } })
    fireEvent.keyDown(input, { key: 'Enter' })

    expect(onSend).toHaveBeenCalledWith(['a', 'b', 'c'], '해줘')
  })

  it('Esc 로 닫는다', () => {
    const { onClose } = setup()
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalled()
  })
})
