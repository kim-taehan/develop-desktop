import { useState } from 'react'
import type { FileEntry } from '../../shared/ipc/types'
import type { GitBadgeMap } from '../state/gitBadge'
import { ROOT, useFileTree } from '../state/useFileTree'
import { Level, type Editing } from './FileTreeNode'
import { NameInput } from './FileTreeNameInput'
import { TreeMenu } from './TreeMenu'
import { t } from '../../shared/i18n/messages'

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
      if (!result.ok) setFailure(t(FAILURE[result.reason]))
      else if (parent !== '' && !tree.expanded.has(parent)) tree.toggle(parent)
    })
  }

  const rename = (from: string, name: string): void => {
    setRenaming(null)
    const parent = from.includes('/') ? from.slice(0, from.lastIndexOf('/')) : ''
    const to = parent === '' ? name : `${parent}/${name}`
    if (to === from) return
    void window.dev.renameEntry(projectId, from, to).then((result) => {
      if (!result.ok) setFailure(t(FAILURE[result.reason]))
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
      { label: t('New file…'), onSelect: () => setEditing({ parent, kind: 'file' as const }) },
      { label: t('New folder…'), onSelect: () => setEditing({ parent, kind: 'directory' as const }) },
    ]
    if (entry === null) return items

    return [
      ...items,
      { label: t('Rename…'), onSelect: () => setRenaming(entry.path) },
      {
        label: t('Move to Trash'),
        danger: true,
        onSelect: () => {
          void window.dev.trashEntry(projectId, entry.path).then((result) => {
            // 취소도 실패로 오지만 알릴 것은 없다 — 사용자가 방금 고른 것이다
            if (!result.ok && result.reason !== 'failed') setFailure(t(FAILURE[result.reason]))
          })
        },
      },
    ]
  }

  if (entries === undefined) return <div className="tree__empty">{t('Loading…')}</div>

  return (
    <div
      className="tree"
      role="tree"
      aria-label={t('File tree')}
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
        <div className="tree__empty">{t('No files')}</div>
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
  not_allowed: 'Cannot create it here',
  exists: 'Something with that name already exists',
  failed: 'That did not work',
}
