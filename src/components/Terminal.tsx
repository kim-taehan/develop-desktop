import { useEffect, useRef } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { Terminal as Xterm } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { shortcutOf } from '../state/shortcuts'
import type { Theme } from '../state/useTheme'

interface Props {
  /** 어느 프로젝트의 터미널인지. 프로젝트마다 pty 가 따로 있다. */
  projectId: string
  /** 보고 있는 탭인지 — 탭을 바꾸면 바로 타이핑할 수 있어야 한다. */
  active: boolean
  /** 이어서 열 claude 세션 id. 바뀌면 부르는 쪽이 이 컴포넌트를 다시 세운다. */
  resumeId?: string | undefined
  /** 고른 테마. 값 자체는 안 쓰고 "바뀌었다" 는 신호로만 쓴다 — 색은 CSS 에서 읽는다. */
  theme: Theme
}

/**
 * 지금 테마의 터미널 색. **CSS 변수에서 읽는다** — 팔레트를 두 벌 두면
 * 테마를 하나 고칠 때마다 여기도 같이 고쳐야 하고, 잊으면 터미널만 옛 색으로 남는다.
 */
function terminalColors(): { background: string; foreground: string } {
  const style = getComputedStyle(document.documentElement)
  const pick = (name: string, fallback: string): string => {
    const value = style.getPropertyValue(name).trim()
    return value === '' ? fallback : value
  }
  return { background: pick('--bg', '#16181d'), foreground: pick('--text', '#e6e8ec') }
}

export function Terminal({ projectId, active, resumeId, theme }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<Xterm | null>(null)

  useEffect(() => {
    const host = hostRef.current
    if (!host) return

    const xterm = new Xterm({
      convertEol: false,
      cursorBlink: true,
      fontSize: 13,
      fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
      theme: terminalColors(),
    })
    // 창 단축키는 claude 에게 보내지 않는다. false 를 주면 xterm 이 그 키를 처리하지
    // 않고 이벤트는 그대로 document 까지 올라가 ProjectPane 이 받는다.
    xterm.attachCustomKeyEventHandler((event) => shortcutOf(event) === null)

    const fit = new FitAddon()
    xterm.loadAddon(fit)
    xterm.open(host)
    fit.fit()

    // 터미널이 여럿이므로 내 것만 골라 쓴다
    const offData = window.dev.onData((id, chunk) => {
      if (id === projectId) xterm.write(chunk)
    })
    const offExit = window.dev.onExit((id, code) => {
      if (id === projectId) xterm.writeln(`\r\n\x1b[90m[claude 종료 — exit ${code}]\x1b[0m`)
    })
    xterm.onData((data) => window.dev.sendInput(projectId, data))

    // 못 띄우면(실행 파일 없음 등) 빈 화면 대신 사유를 적는다
    void window.dev.startTerminal(projectId, xterm.cols, xterm.rows, resumeId).then((failure) => {
      if (failure !== null) xterm.writeln(`\x1b[31m${failure}\x1b[0m`)
    })

    const observer = new ResizeObserver(() => {
      fit.fit()
      window.dev.resize(projectId, xterm.cols, xterm.rows)
    })
    observer.observe(host)
    xtermRef.current = xterm

    return () => {
      observer.disconnect()
      offData()
      offExit()
      xterm.dispose()
      xtermRef.current = null
    }
  }, [projectId, resumeId])

  // 테마를 바꿔도 터미널은 다시 세우지 않는다 — 세우면 claude 세션이 끊긴다.
  // 색만 갈아 끼운다. data-theme 이 이미 바뀐 뒤라 CSS 에서 새 값이 읽힌다.
  useEffect(() => {
    const xterm = xtermRef.current
    if (xterm !== null) xterm.options.theme = terminalColors()
  }, [theme])

  useEffect(() => {
    if (active) xtermRef.current?.focus()
  }, [active])

  return <div className="terminal" ref={hostRef} />
}
