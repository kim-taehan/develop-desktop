import type { GitFile, GitState } from '../../shared/git/state'

// 소스 관리 패널 — **무엇이 바뀌었는지만** 보여준다.
//
// 담기·커밋·푸시 버튼은 두지 않는다. 옆에 CLI 가 떠 있으니 "커밋해줘" 한마디가
// 좁은 사이드바의 버튼 다섯 개보다 빠르다. 여기서는 훑고 눌러서 열기만 한다.

/** 목록이 아주 길면 잘라 보여준다. 조용히 자르지 않고 몇 개가 빠졌는지 알린다. */
const MAX_ROWS = 300

/** 막대 칸 수. 가장 많이 바뀐 파일이 이 길이를 가진다. */
const BAR_CELLS = 8

export interface GitPanelProps {
  state: GitState
  loading: boolean
  onRefresh: () => void
  /** 파일을 누르면 본문에 diff 탭으로 연다 */
  onOpen: (file: GitFile) => void
}

export function GitPanel({ state, loading, onRefresh, onOpen }: GitPanelProps): React.ReactElement {
  if (!state.isRepo) return <p className="git__empty">git 저장소가 아닙니다.</p>
  if (state.error !== undefined) {
    return <p className="git__empty git__empty--error">{state.error}</p>
  }

  const shown = state.files.slice(0, MAX_ROWS)
  // 막대는 서로 견주는 것이라 가장 많이 바뀐 파일을 기준으로 잡는다
  const biggest = Math.max(1, ...state.files.map((file) => file.added + file.removed))

  return (
    <div className="git">
      <div className="git__head">
        <span className="git__branch" title={state.branch ?? '분리된 HEAD'}>
          {state.branch ?? 'HEAD'}
        </span>
        {state.ahead > 0 && <span className="git__ahead">↑{state.ahead}</span>}
        {state.behind > 0 && <span className="git__behind">↓{state.behind}</span>}
        <button
          type="button"
          className="git__refresh"
          onClick={onRefresh}
          disabled={loading}
          title="다시 읽기 (CLI 가 커밋한 것은 자동으로 안 보인다)"
        >
          ↻
        </button>
      </div>

      {state.files.length === 0 ? (
        <p className="git__empty">변경된 파일이 없습니다.</p>
      ) : (
        <ul className="git__list">
          {shown.map((file) => (
            <li key={file.path}>
              <button
                type="button"
                className={`git__row git__row--${file.status}`}
                onClick={() => onOpen(file)}
                title={titleOf(file)}
              >
                <span className="git__mark" aria-hidden="true" />
                <span className="git__name">{baseName(file.path)}</span>
                <Bar file={file} biggest={biggest} />
                <span className="git__counts">
                  {file.added > 0 && <span className="git__added">+{file.added}</span>}
                  {file.removed > 0 && <span className="git__removed">−{file.removed}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}

      {state.files.length > shown.length && (
        <p className="git__note">{state.files.length - shown.length}개는 보여주지 않았습니다</p>
      )}
    </div>
  )
}

/**
 * 바뀐 양 막대. 추가·삭제 비율대로 칸을 나눠 칠한다.
 *
 * 칸으로 그리는 이유는 아주 작은 변경도 한 칸은 보이게 하려는 것이다 —
 * 비율만 쓰면 1줄짜리 변경이 폭 0 으로 사라진다.
 */
function Bar({ file, biggest }: { file: GitFile; biggest: number }): React.ReactElement {
  const total = file.added + file.removed
  const cells = total === 0 ? 0 : Math.max(1, Math.round((total / biggest) * BAR_CELLS))
  const added = total === 0 ? 0 : Math.round((file.added / total) * cells)

  return (
    <span className="git__bar" aria-hidden="true">
      {Array.from({ length: BAR_CELLS }, (_, index) => (
        <span
          key={index}
          className={`git__cell${index < cells ? (index < added ? ' git__cell--added' : ' git__cell--removed') : ''}`}
        />
      ))}
    </span>
  )
}

const STATUS_TEXT: Record<GitFile['status'], string> = {
  modified: '수정됨',
  added: '새로 담김',
  deleted: '삭제됨',
  renamed: '이름 바뀜',
  untracked: '새 파일',
  conflicted: '충돌',
}

function titleOf(file: GitFile): string {
  const from = file.oldPath !== undefined ? `\n← ${file.oldPath}` : ''
  return `${file.path}\n${STATUS_TEXT[file.status]}${from}`
}

function baseName(path: string): string {
  return path.split('/').pop() ?? path
}
