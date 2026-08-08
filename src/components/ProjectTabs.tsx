import { useEffect, useRef, useState } from 'react'
import type { ProjectRecord } from '../../shared/projects/record'
import { CliBadge } from './CliBadge'

// 최상위 프로젝트 탭. 프로젝트 전환만 맡는다 — 내용은 사이드바와 터미널이 보여준다.
//
// 이름 변경도 여기서 한다 (더블클릭) — 이름이 보이는 자리가 고치는 자리다.
//
// 별은 여기 두지 않는다. 한 군데에만 있어야 어디서 켜고 끄는지 헷갈리지 않는다
// (사이드바 머리에 있다).

export interface ProjectTabsProps {
  open: ProjectRecord[]
  activeId: string | null
  /** 지금 일하고 있는 프로젝트들 */
  busy: ReadonlySet<string>
  onActivate: (projectId: string) => void
  onClose: (projectId: string) => void
  onRename: (projectId: string, name: string) => void
  onAdd: () => void
}

export function ProjectTabs({
  open,
  activeId,
  busy,
  onActivate,
  onClose,
  onRename,
  onAdd,
}: ProjectTabsProps): React.ReactElement {
  return (
    <div className="tabs" role="tablist" aria-label="프로젝트 탭">
      {open.map((project, index) => (
        <span
          key={project.id}
          className={`tab${project.id === activeId ? ' tab--active' : ''}`}
          // 단축키만 두면 있다는 것 자체를 모른다 — 자리 번호를 여기 적어 둔다
          title={index < 9 ? `${project.path}\n⌘${index + 1} · ⌘←→ 로 이동` : project.path}
        >
          <CliBadge cli={project.cli} />
          {/* 안 보는 탭이 일하는 중인지 알아야 여러 개를 동시에 돌리는 뜻이 산다.
              쉴 때도 자리는 남긴다 — 점이 사라질 때마다 글자가 밀리면 읽기 나쁘다 */}
          {busy.has(project.id) ? (
            <span className="tab__busy" title="작업 중" aria-label="작업 중" />
          ) : (
            <span className="tab__busy tab__busy--idle" aria-hidden="true" />
          )}
          <TabLabel
            project={project}
            active={project.id === activeId}
            onActivate={() => onActivate(project.id)}
            onRename={(name) => onRename(project.id, name)}
          />
          <button
            type="button"
            className="tab__close"
            title="탭 닫기 (claude 도 함께 종료)"
            onClick={() => onClose(project.id)}
          >
            ×
          </button>
        </span>
      ))}
      <button type="button" className="tab__add" title="프로젝트 열기…" onClick={onAdd}>
        +
      </button>
    </div>
  )
}

interface TabLabelProps {
  project: ProjectRecord
  active: boolean
  onActivate: () => void
  onRename: (name: string) => void
}

function TabLabel({ project, active, onActivate, onRename }: TabLabelProps): React.ReactElement {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(project.name)
  const inputRef = useRef<HTMLInputElement>(null)

  // 탭을 바꾸거나 이름이 바뀌면 편집을 접는다 — 남기면 남의 이름을 고치게 된다
  useEffect(() => {
    setDraft(project.name)
    setEditing(false)
  }, [project.id, project.name])

  useEffect(() => {
    if (editing) inputRef.current?.select()
  }, [editing])

  const commit = (): void => {
    setEditing(false)
    const trimmed = draft.trim()
    // 빈 이름은 무시하고 되돌린다 (레지스트리도 같은 판단을 한다)
    if (trimmed === '' || trimmed === project.name) {
      setDraft(project.name)
      return
    }
    onRename(trimmed)
  }

  if (editing) {
    return (
      <input
        ref={inputRef}
        className="tab__edit"
        value={draft}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') commit()
          if (event.key === 'Escape') {
            setDraft(project.name)
            setEditing(false)
          }
        }}
        aria-label="프로젝트 이름"
      />
    )
  }

  return (
    <button
      type="button"
      role="tab"
      aria-selected={active}
      className="tab__label"
      onClick={onActivate}
      onDoubleClick={() => setEditing(true)}
    >
      {project.name}
    </button>
  )
}
