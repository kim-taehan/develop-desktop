// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { FileViewer } from './FileViewer'

// vitest globals 를 안 쓰므로 RTL 자동 정리가 걸리지 않는다 — 직접 치운다.
// 안 치우면 앞 테스트가 그린 화면이 남아 같은 요소가 둘로 잡힌다.
afterEach(cleanup)

const noop = (): void => {}

describe('FileViewer', () => {
  it('마크다운은 미리보기로 먼저 보여준다 — 열었으면 읽으려는 것이다', () => {
    render(
      <FileViewer
        file={{ path: 'README.md', text: '# 제목\n\n- 하나\n' }}
        onEdit={noop}
        onFlush={noop}
      />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('제목')
    expect(screen.getByRole('listitem').textContent).toBe('하나')
  })

  it('표와 코드블록도 그린다 (gfm·하이라이팅)', () => {
    render(
      <FileViewer
        file={{ path: 'doc.md', text: '| a | b |\n| - | - |\n| 1 | 2 |\n\n```ts\nconst a = 1\n```\n' }}
        onEdit={noop}
        onFlush={noop}
      />,
    )

    expect(screen.getByRole('table')).toBeTruthy()
    expect(document.querySelector('code.hljs')).toBeTruthy()
  })

  it('원문으로 넘기면 미리보기가 사라진다', () => {
    render(
      <FileViewer file={{ path: 'README.md', text: '# 제목\n' }} onEdit={noop} onFlush={noop} />,
    )

    fireEvent.click(screen.getByRole('button', { name: 'Source' }))
    expect(screen.queryByRole('heading', { level: 1 })).toBeNull()
  })

  it('마크다운이 아니면 미리보기 선택이 없다', () => {
    render(
      <FileViewer file={{ path: 'src/a.ts', text: 'const a = 1\n' }} onEdit={noop} onFlush={noop} />,
    )

    expect(screen.queryByRole('button', { name: 'Preview' })).toBeNull()
  })

  it('못 읽은 파일은 사유만 보여준다', () => {
    render(
      <FileViewer
        file={{ path: 'blob.bin', text: '', error: 'Not a text file' }}
        onEdit={noop}
        onFlush={noop}
      />,
    )

    expect(screen.getByText('Not a text file')).toBeTruthy()
  })

  it('충돌 표시가 서면 왜 저장이 멈췄는지 말한다', () => {
    render(
      <FileViewer
        file={{ path: 'README.md', text: 'a', draft: 'b', conflict: true }}
        onEdit={noop}
        onFlush={noop}
      />,
    )

    expect(screen.getByText(/autosave stopped/)).toBeTruthy()
  })

  it('미리보기도 편집 버퍼를 보여준다 — 디스크보다 화면이 최신이다', () => {
    render(
      <FileViewer
        file={{ path: 'README.md', text: '# 옛것\n', draft: '# 방금 친 것\n' }}
        onEdit={noop}
        onFlush={noop}
      />,
    )

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('방금 친 것')
  })
})
