import { useState } from 'react'
import type { FileEntry } from '../../shared/ipc/types'
import { hasChangesUnder, STATUS_LETTER, type GitBadgeMap } from '../state/gitBadge'
import { ROOT, useFileTree, type FileTreeApi } from '../state/useFileTree'
import { TreeMenu } from './TreeMenu'

// 사이드바 파일 트리.
//
// 펼친 디렉터리만 읽는다.
//
// 파일을 누르면 **연다**. 경로를 CLI 에게 넘기는 것은 옆의 ＠ 버튼이다 —
// 한 번의 누름에 두 뜻을 담으면 어느 쪽이 일어날지 예측할 수 없다.
//
// 만들기·이름 변경·휴지통은 **우클릭 메뉴**에 있다. 행에 버튼을 늘어놓으면
// 좁은 사이드바에서 파일 이름이 먼저 잘린다.
//
// 만든 뒤 목록을 우리가 고치지 않는다 — 폴더 감시자가 알려주면 트리가 다시 읽는다.
// 두 곳에서 고치면 화면과 디스크가 어긋난다.

export interface FileTreeProps {
  projectId: string
  /** 편집 탭으로 연다 */
  onOpenFile: (path: string) => void
  /** 경로를 CLI 입력줄에 넣는다 */
  onPickFile: (path: string) => void
  /**
   * 경로 → git 상태. 소스 관리 패널과 **같은 글자**를 쓴다 — 패널을 열지 않고도
   * 어디를 고쳤는지 트리에서 바로 보인다.
   */
  badges: GitBadgeMap
}

/** 지금 이름을 받고 있는 자리 */
interface Editing {
  /** 어느 디렉터리 안인가 (루트는 '') */
  parent: string
  kind: 'file' | 'directory'
}

interface Menu {
  x: number
  y: number
  entry: FileEntry | null
}

export function FileTree({
  projectId,
  onOpenFile,
  onPickFile,
  badges,
}: FileTreeProps): React.ReactElement {
  const tree = useFileTree(projectId)
  const [menu, setMenu] = useState<Menu | null>(null)
  const [editing, setEditing] = useState<Editing | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [failure, setFailure] = useState<string | null>(null)

  const entries = tree.children[ROOT]

  const create = (parent: string, name: string, kind: Editing['kind']): void => {
    setEditing(null)
    const path = parent === '' ? name : `${parent}/${name}`
    void window.dev.createEntry(projectId, path, kind === 'directory').then((result) => {
      if (!result.ok) setFailure(FAILURE[result.reason])
      else if (parent !== '' && !tree.expanded.has(parent)) tree.toggle(parent)
    })
  }

  const rename = (from: string, name: string): void => {
    setRenaming(null)
    const parent = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : ''
    const to = parent === '' ? name : `${parent}/${name}`
    if (to === from) return
    void window.dev.renameEntry(projectId, from, to).then((result) => {
      if (!result.ok) setFailure(FAILURE[result.reason])
    })
  }

  const menuItems = (entry: FileEntry | null): { label: string; onSelect: () => void; danger?: boolean }[] => {
    // 폴더 위에서 눌렀으면 그 안에, 파일이나 빈 자리면 그 옆(같은 부모)에 만든다
    const parent =
      entry === null
        ? ROOT
        : entry.isDirectory
          ? entry.path
          : entry.path.includes('/')
            ? entry.path.slice(0, entry.path.lastIndexOf('/'))
            : ROOT

    const items = [
      { label: '새 파일…', onSelect: () => setEditing({ parent, kind: 'file' as const }) },
      { label: '새 폴더…', onSelect: () => setEditing({ parent, kind: 'directory' as const }) },
    ]
    if (entry === null) return items

    return [
      ...items,
      { label: '이름 변경…', onSelect: () => setRenaming(entry.path) },
      {
        label: '휴지통으로',
        danger: true,
        onSelect: () => {
          void window.dev.trashEntry(projectId, entry.path).then((result) => {
            // 취소도 실패로 오지만 알릴 것은 없다 — 사용자가 방금 고른 것이다
            if (!result.ok && result.reason !== 'failed') setFailure(FAILURE[result.reason])
          })
        },
      },
    ]
  }

  if (entries === undefined) return <div className="tree__empty">읽는 중…</div>

  return (
    <div
      className="tree"
      role="tree"
      aria-label="파일 트리"
      onContextMenu={(event) => {
        // 빈 자리에서 누르면 루트에 만든다
        if (event.target !== event.currentTarget) return
        event.preventDefault()
        setMenu({ x: event.clientX, y: event.clientY, entry: null })
      }}
    >
      {failure !== null && (
        <button type="button" className="tree__failure" onClick={() => setFailure(null)}>
          {failure}
        </button>
      )}

      {entries.length === 0 && editing === null && (
        <div className="tree__empty">파일이 없습니다</div>
      )}

      <Level
        entries={entries}
        depth={0}
        tree={tree}
        badges={badges}
        onOpenFile={onOpenFile}
        onPickFile={onPickFile}
        onMenu={(event, entry) => {
          event.preventDefault()
          setMenu({ x: event.clientX, y: event.clientY, entry })
        }}
        editing={editing}
        renaming={renaming}
        onCreate={create}
        onRename={rename}
        onCancel={() => {
          setEditing(null)
          setRenaming(null)
        }}
      />

      {/* 루트에 만드는 중이면 맨 아래에 입력칸을 둔다 */}
      {editing?.parent === ROOT && (
        <NameInput
          depth={0}
          onCommit={(name) => create(ROOT, name, editing.kind)}
          onCancel={() => setEditing(null)}
        />
      )}

      {menu !== null && (
        <TreeMenu
          x={menu.x}
          y={menu.y}
          items={menuItems(menu.entry)}
          onClose={() => setMenu(null)}
        />
      )}
    </div>
  )
}

const FAILURE: Record<'not_allowed' | 'exists' | 'failed', string> = {
  not_allowed: '이 자리에는 만들 수 없습니다',
  exists: '같은 이름이 이미 있습니다',
  failed: '하지 못했습니다',
}

interface LevelProps {
  entries: FileEntry[]
  depth: number
  tree: FileTreeApi
  badges: GitBadgeMap
  onOpenFile: (path: string) => void
  onPickFile: (path: string) => void
  onMenu: (event: React.MouseEvent, entry: FileEntry) => void
  editing: Editing | null
  renaming: string | null
  onCreate: (parent: string, name: string, kind: Editing['kind']) => void
  onRename: (from: string, name: string) => void
  onCancel: () => void
}

function Level({ entries, ...rest }: LevelProps): React.ReactElement {
  return (
    <>
      {entries.map((entry) => (
        <Node key={entry.path} entry={entry} {...rest} />
      ))}
    </>
  )
}

interface NodeProps extends Omit<LevelProps, 'entries'> {
  entry: FileEntry
}

function Node({ entry, depth, tree, badges, onOpenFile, onPickFile, ...rest }: NodeProps): React.ReactElement {
  const open = tree.expanded.has(entry.path)
  const loading = tree.loading.has(entry.path)
  const children = tree.children[entry.path]
  const status = badges.get(entry.path)

  if (rest.renaming === entry.path) {
    return (
      <NameInput
        depth={depth}
        initial={entry.name}
        onCommit={(name) => rest.onRename(entry.path, name)}
        onCancel={rest.onCancel}
      />
    )
  }

  return (
    <>
      <div className="tree__line" onContextMenu={(event) => rest.onMenu(event, entry)}>
        <button
          type="button"
          role="treeitem"
          aria-expanded={entry.isDirectory ? open : undefined}
          className={`tree__row${entry.isDirectory ? ' tree__row--dir' : ''}`}
          style={{ paddingLeft: `${6 + depth * 12}px` }}
          title={entry.path}
          onClick={() => (entry.isDirectory ? tree.toggle(entry.path) : onOpenFile(entry.path))}
        >
          {/* 글자(▸)로 그리면 작은 크기에서 점처럼 뭉개진다 — CSS 로 그린다 */}
          <span
            className={`tree__caret${entry.isDirectory ? ' tree__caret--dir' : ''}${
              open ? ' tree__caret--open' : ''
            }`}
            aria-hidden="true"
          />
          <span className="tree__name">{entry.name}</span>

          {/* 파일은 상태 글자, 폴더는 점 하나 — 접혀 있어도 안에 뭔가 바뀐 걸 알아야 한다.
              폴더에 개수를 적지 않는 이유: 트리는 펼친 곳만 읽어 정확한 수를 모른다. */}
          {status !== undefined ? (
            <span className={`tree__badge tree__badge--${status}`} title={`git: ${status}`}>
              {STATUS_LETTER[status]}
            </span>
          ) : (
            entry.isDirectory &&
            hasChangesUnder(badges, entry.path) && (
              <span className="tree__badge tree__badge--under" title="이 안에 바뀐 파일이 있습니다">
                ●
              </span>
            )
          )}
        </button>

        {!entry.isDirectory && (
          <button
            type="button"
            className="tree__mention"
            title="CLI 에게 경로 넣기"
            onClick={() => onPickFile(entry.path)}
          >
            ＠
          </button>
        )}
      </div>

      {/* 아직 안 읽혔으면 자리만 비운다 — 빈 폴더로 잘못 보이지 않게 */}
      {open && loading && children === undefined && (
        <div className="tree__loading" style={{ paddingLeft: `${18 + depth * 12}px` }}>
          …
        </div>
      )}

      {/* 이 폴더 안에 만드는 중이면 맨 위에 입력칸을 둔다 */}
      {rest.editing?.parent === entry.path && (
        <NameInput
          depth={depth + 1}
          onCommit={(name) => rest.onCreate(entry.path, name, rest.editing?.kind ?? 'file')}
          onCancel={rest.onCancel}
        />
      )}

      {open && children !== undefined && (
        <Level
          entries={children}
          depth={depth + 1}
          tree={tree}
          badges={badges}
          onOpenFile={onOpenFile}
          onPickFile={onPickFile}
          {...rest}
        />
      )}
    </>
  )
}

/** 이름을 받는 한 줄. 비우고 확정하면 아무것도 하지 않는다. */
function NameInput({
  depth,
  initial,
  onCommit,
  onCancel,
}: {
  depth: number
  initial?: string
  onCommit: (name: string) => void
  onCancel: () => void
}): React.ReactElement {
  const [value, setValue] = useState(initial ?? '')

  return (
    <input
      className="tree__input"
      style={{ marginLeft: `${6 + depth * 12}px` }}
      value={value}
      autoFocus
      placeholder="이름"
      onChange={(event) => setValue(event.target.value)}
      onBlur={onCancel}
      onKeyDown={(event) => {
        if (event.key === 'Escape') onCancel()
        if (event.key === 'Enter') {
          const name = value.trim()
          if (name === '') onCancel()
          else onCommit(name)
        }
      }}
      aria-label="이름"
    />
  )
}
