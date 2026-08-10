import { useEffect, useRef, useState } from 'react'
import { FitAddon } from '@xterm/addon-fit'
import { SearchAddon } from '@xterm/addon-search'
import { Terminal as Xterm } from '@xterm/xterm'
import '@xterm/xterm/css/xterm.css'
import { shortcutOf } from '../state/shortcuts'
import type { PtyKind } from '../../shared/ipc/types'
import { tf } from '../../shared/i18n/messages'
import type { Theme } from '../state/useTheme'
import { TerminalFind } from './TerminalFind'

interface Props {
  /** 어느 프로젝트의 터미널인지. 프로젝트마다 pty 가 따로 있다. */
  projectId: string
  /** 고른 CLI 인지 로그를 보는 셸인지. 프로젝트 하나가 둘을 쥔다. */
  kind: PtyKind
  /** 보고 있는 탭인지 — 탭을 바꾸면 바로 타이핑할 수 있어야 한다. */
  active: boolean
  /** 이어서 열 claude 세션 id. 바뀌면 부르는 쪽이 이 컴포넌트를 다시 세운다. */
  resumeId?: string | undefined
  /** 고른 테마. 값 자체는 안 쓰고 "바뀌었다" 는 신호로만 쓴다 — 색은 CSS 에서 읽는다. */
  theme: Theme
}

/**
 * 이보다 좁게 잡히면 잰 것이 아니라 못 잰 것이다.
 *
 * 창을 아무리 줄여도 터미널이 20칸 밑으로 내려가지 않는다 — 사이드바를 접어도,
 * 탭을 여섯 개 열어도. 그보다 작은 값은 화면이 아직 자리를 못 잡은 순간의 것이다.
 */
const MIN_COLS = 20

/** ⌘C. ⌃C 는 중단이지 복사가 아니다 — 맥의 ⌘ 만 본다. */
function isCopy(event: KeyboardEvent): boolean {
  return (
    event.type === 'keydown' &&
    event.metaKey &&
    !event.ctrlKey &&
    !event.altKey &&
    event.key.toLowerCase() === 'c'
  )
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

export function Terminal({ projectId, kind, active, resumeId, theme }: Props): React.ReactElement {
  const hostRef = useRef<HTMLDivElement>(null)
  const xtermRef = useRef<Xterm | null>(null)
  const searchRef = useRef<SearchAddon | null>(null)
  const [finding, setFinding] = useState(false)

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
    //
    // ⌘C 만은 여기서 끝낸다. 브라우저는 ⌘C 를 copy 이벤트로 바꿔 주고 xterm 이 그때
    // 고른 글자를 클립보드에 넣지만, Electron 에는 그 길이 없다 — 앱 메뉴의 복사가
    // 대신 도는데 그쪽은 **DOM 선택**만 본다. 터미널의 선택은 xterm 이 자기가 그리는
    // 것이라 DOM 에는 없고, 그래서 선택이 보이는데도 ⌘C 가 빈손으로 돌았다.
    // 고른 것이 없으면 지나보낸다 — ⌃C(중단)는 건드리지 않는다.
    xterm.attachCustomKeyEventHandler((event) => {
      if (isCopy(event) && xterm.hasSelection()) {
        window.dev.copyText(xterm.getSelection())
        return false
      }
      return shortcutOf(event) === null
    })

    const fit = new FitAddon()
    xterm.loadAddon(fit)
    // 찾기는 xterm 의 스크롤백에 물어본다 — CLI 가 그린 화면의 내용을 우리는 모른다
    const search = new SearchAddon()
    xterm.loadAddon(search)
    xterm.open(host)

    /**
     * 잰 크기를 터미널과 pty 에 함께 맞춘다. **못 잴 형편이면 아무것도 안 한다.**
     *
     * 안 보는 탭은 display:none 이라 잴 것이 없고, 탭을 옮기는 순간에는 잠깐 0에
     * 가까운 폭이 잡힌다. 그 값을 그대로 맞추면 폭이 2칸까지 줄어드는데(FitAddon 의
     * 하한이 2다) 그 폭이 pty 로 나가면 CLI 는 글자마다 줄을 바꿔 출력한다.
     *
     * 돌아와서 폭을 되돌려도 **이미 흘러간 출력은 그 모양으로 남는다** — 스크롤백을
     * 되돌릴 방법이 없다. 그래서 잘못 잰 값은 내보내기 전에 여기서 버린다.
     */
    const applyFit = (): void => {
      const size = fit.proposeDimensions()
      if (size === undefined || Number.isNaN(size.cols) || size.cols < MIN_COLS) return
      xterm.resize(size.cols, size.rows)
      window.dev.resize(projectId, kind, size.cols, size.rows)
    }

    applyFit()

    // 터미널이 여럿이므로 내 것만 골라 쓴다 — 프로젝트가 같아도 CLI 와 셸은 다른 pty 다
    const offData = window.dev.onData((id, from, chunk) => {
      if (id === projectId && from === kind) xterm.write(chunk)
    })

    /**
     * CLI 가 죽어도 이 컴포넌트는 살아 있다 — 탭도 스크롤백도 그대로인데 안만 비었다.
     * 그 자리에서 다시 띄울 길이 없으면 프로젝트를 닫았다 여는 수밖에 없다.
     */
    let dead = false

    // 못 띄우면(실행 파일 없음 등) 빈 화면 대신 사유를 적는다.
    // 못 뜬 것도 죽은 것과 같이 친다 — Enter 로 다시 해 볼 수 있어야 한다.
    const start = (resume?: string): void => {
      dead = false
      void window.dev
        .startTerminal(projectId, kind, xterm.cols, xterm.rows, resume)
        .then((failure) => {
          if (failure === null) return
          xterm.writeln(`\x1b[31m${failure}\x1b[0m`)
          dead = true
        })
    }

    const offExit = window.dev.onExit((id, from, code) => {
      if (id !== projectId || from !== kind) return
      dead = true
      // 무엇이 죽었는지 그대로 적는다 — 셸이 죽었는데 claude 가 죽었다고 하면
      // 멀쩡한 claude 를 되살리려 들게 된다.
      const note =
        kind === 'shell'
          ? tf('[shell exited — exit {0}] · Press Enter to start a new session', code)
          : tf('[claude exited — exit {0}] · Press Enter to start a new session', code)
      xterm.writeln(`\r\n\x1b[90m${note}\x1b[0m`)
    })

    xterm.onData((data) => {
      if (!dead) {
        window.dev.sendInput(projectId, kind, data)
        return
      }
      // 죽은 뒤의 입력은 갈 곳이 없다. Enter 만 받아 새로 띄운다.
      //
      // **이어 열지 않는다(resumeId 를 안 준다)** — 여기까지 온 흔한 이유가 확인
      // 프롬프트를 거절해 시작조차 못 한 것이라, 이어 열 세션이 아예 없다. 없는 것을
      // 되살리려 들면 같은 자리에서 또 죽는다. (셸에는 이어 열 것 자체가 없다.)
      if (data !== '\r') return
      xterm.writeln('')
      start()
    })

    start(resumeId)

    const observer = new ResizeObserver(applyFit)
    observer.observe(host)
    xtermRef.current = xterm
    searchRef.current = search

    return () => {
      observer.disconnect()
      offData()
      offExit()
      xterm.dispose()
      xtermRef.current = null
      searchRef.current = null
    }
  }, [projectId, kind, resumeId])

  // 테마를 바꿔도 터미널은 다시 세우지 않는다 — 세우면 claude 세션이 끊긴다.
  // 색만 갈아 끼운다. data-theme 이 이미 바뀐 뒤라 CSS 에서 새 값이 읽힌다.
  useEffect(() => {
    const xterm = xtermRef.current
    if (xterm !== null) xterm.options.theme = terminalColors()
  }, [theme])

  useEffect(() => {
    // 찾는 중에는 입력칸이 포커스를 쥔다 — 뺏으면 한 글자도 못 친다
    if (active && !finding) xtermRef.current?.focus()
  }, [active, finding])

  // ⌘F. 보고 있는 터미널에서만 듣는다 — 안 보는 탭에도 찾기 칸이 열리면
  // 어느 터미널을 뒤지는지 알 수 없다.
  useEffect(() => {
    if (!active) return
    const onKeyDown = (event: KeyboardEvent): void => {
      if (shortcutOf(event)?.kind !== 'terminal-find') return
      event.preventDefault()
      setFinding(true)
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [active])

  // 탭을 옮기면 찾기도 접는다. 강조를 남겨 두면 돌아왔을 때 왜 켜져 있는지 알 수 없다.
  useEffect(() => {
    if (!active && finding) {
      searchRef.current?.clearDecorations()
      setFinding(false)
    }
  }, [active, finding])

  return (
    <div className="terminal-host">
      <div className="terminal" ref={hostRef} />
      {finding && (
        <TerminalFind
          onFind={(query, back) =>
            back
              ? (searchRef.current?.findPrevious(query) ?? false)
              : (searchRef.current?.findNext(query) ?? false)
          }
          onClose={() => {
            searchRef.current?.clearDecorations()
            setFinding(false)
          }}
        />
      )}
    </div>
  )
}
