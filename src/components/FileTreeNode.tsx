import type { FileEntry } from '../../shared/ipc/types'
import { hasChangesUnder, STATUS_LETTER, type GitBadgeMap } from '../state/gitBadge'
import type { FileTreeApi } from '../state/useFileTree'
import { NameInput } from './FileTreeNameInput'
import { t } from '../../shared/i18n/messages'

// 트리를 **그리는** 재귀 한 쌍: 한 층(Level)과 그 안의 한 줄(Node).
//
// 둘은 서로를 부르며 트리 전체를 그린다 — 여기서 닫히는 고리라 한 파일에 함께 둔다.
// 반대로 FileTree 에는 상태(어디에 메뉴가 떴는가·무엇을 고치는 중인가)만 남는다:
// 이 파일은 상태를 하나도 쥐지 않고 받은 것을 그리기만 하므로, 트리의 겉모습을 고칠
// 때 상태 흐름을 다시 읽지 않아도 된다.

/** 지금 이름을 받고 있는 자리 */
export interface Editing {
  /** 어느 디렉터리 안인가 (루트는 '') */
  parent: string
  kind: 'file' | 'directory'
}

export interface LevelProps {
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

export function Level({ entries, ...rest }: LevelProps): React.ReactElement {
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
              <span className="tree__badge tree__badge--under" title={t('Contains changed files')}>
                ●
              </span>
            )
          )}
        </button>

        {!entry.isDirectory && (
          <button
            type="button"
            className="tree__mention"
            title={t('Insert path into the CLI')}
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
