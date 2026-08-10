import { useMemo, useState } from 'react'
import type { CliKind } from '../../shared/cli'
import { sortProjects, type ProjectRecord } from '../../shared/projects/record'
import { fuzzyMatch } from '../state/fuzzy'
import { CliBadge } from './CliBadge'
import { CliSelect } from './CliSelect'
import { t } from '../../shared/i18n/messages'

// 런처 — 첫 실행 화면이자 "+" 로 프로젝트를 더할 때 거치는 화면.
//
// **자동으로 폴더 선택 대화상자를 띄우지 않는다.** 켜자마자 뜨는 모달은 취소가
// 애매하고, 무엇보다 이미 아는 프로젝트를 다시 열려는 경우에 폴더를 처음부터
// 찾아가게 만든다.
//
// CLI 는 여는 자리에서 고른다. 고르지 않으면 기본값 그대로다 —
// 기본값 자체를 여기서 바꿀 수 있어, 늘 같은 것을 쓰는 사람은 한 번만 정하면 된다.
//
// **2단 골격.** 왼쪽은 "여기가 무슨 화면인가"(이름·CLI·주 버튼), 오른쪽은 목록 전부.
// 가운데로 한 줄 쌓았을 때는 최근 목록이 460px 안에 갇혀 있었는데, 목록은 계속
// 쌓이는데도 화면 좌우가 통째로 비어 있었다.

export interface LauncherProps {
  projects: ProjectRecord[]
  defaultCli: CliKind
  /** 못 연 사유 (상한·사라진 폴더). 고른 자리에서 알려야 다시 고를 수 있다. */
  failure: string | null
  onPick: (cli: CliKind) => void
  onOpen: (path: string, cli: CliKind) => void
  onDefaultCli: (cli: CliKind) => void
  /** 이미 연 프로젝트가 있을 때만 준다 — 돌아갈 곳이 있다는 뜻이다 */
  onCancel?: () => void
}

/** 이 개수부터 거르는 줄을 낸다. 두세 개뿐인데 검색칸이 있으면 허세다. */
const FILTER_FROM = 5

export function Launcher({
  projects,
  defaultCli,
  failure,
  onPick,
  onOpen,
  onDefaultCli,
  onCancel,
}: LauncherProps): React.ReactElement {
  // 이번에 열 때만 쓰는 선택. 기본값은 아래 체크로 따로 바꾼다 —
  // 한 번 다르게 열었다고 기본값까지 바뀌면 다음에 예상과 다른 것이 뜬다.
  const [cli, setCli] = useState<CliKind>(defaultCli)
  const [query, setQuery] = useState('')

  const recent = useMemo(() => sortProjects(projects), [projects])
  const shown = useMemo(() => matching(recent, query), [recent, query])

  // 즐겨찾기와 최근은 정렬 순서만 다를 뿐 같은 줄로 보였다. 묶음을 눈에 보이게 나눈다.
  const favorites = shown.filter((project) => project.favorite)
  const rest = shown.filter((project) => !project.favorite)

  return (
    <div className={`launcher${onCancel ? ' launcher--overlay' : ''}`}>
      <section className="launcher__intro">
        <p className="launcher__mark">
          <span className="launcher__glyph" aria-hidden="true">
            DD
          </span>
          Develop Desktop
        </p>
        <h1 className="launcher__title">{t('Which folder do you want to work in?')}</h1>

        <div className="launcher__cli">
          <CliSelect value={cli} onChange={setCli} label="CLI" />
          <label className="launcher__default">
            <input
              type="checkbox"
              checked={cli === defaultCli}
              onChange={() => onDefaultCli(cli)}
              // 이미 기본값인 것을 다시 눌러 끌 수는 없다 — 기본값이 없는 상태가 없다
              disabled={cli === defaultCli}
            />
            {t('Set as default')}
          </label>
        </div>

        <button type="button" className="launcher__open" onClick={() => onPick(cli)}>
          {t('Open folder')}
        </button>

        {failure !== null && <p className="launcher__failure">{failure}</p>}

        {onCancel && (
          <button type="button" className="launcher__back" onClick={onCancel}>
            {t('Back to what I was doing')}
          </button>
        )}
      </section>

      <section className="launcher__pick">
        {recent.length === 0 ? (
          <p className="launcher__none">{t('No projects yet. Folders you open collect here.')}</p>
        ) : (
          <>
            {recent.length >= FILTER_FROM && (
              <input
                type="search"
                className="launcher__filter"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={t('Filter by name or path')}
                aria-label={t('Filter recent projects')}
              />
            )}

            {shown.length === 0 && <p className="launcher__none">{t('Nothing matches that filter.')}</p>}

            <ProjectGroup label={t('Favorites')} items={favorites} onOpen={onOpen} />
            <ProjectGroup label={t('Recent')} items={rest} onOpen={onOpen} />
          </>
        )}
      </section>
    </div>
  )
}

function ProjectGroup({
  label,
  items,
  onOpen,
}: {
  label: string
  items: ProjectRecord[]
  onOpen: (path: string, cli: CliKind) => void
}): React.ReactElement | null {
  if (items.length === 0) return null

  return (
    <>
      <h2 className="launcher__group">{label}</h2>
      <ul className="launcher__list">
        {items.map((project) => (
          <li key={project.id}>
            {/* 최근 항목은 그 프로젝트가 쓰던 CLI 로 연다 — 위에서 고른 것은
                새로 여는 폴더의 몫이다. 무엇으로 열릴지는 이름 옆에 적는다. */}
            <button
              type="button"
              onClick={() => onOpen(project.path, project.cli)}
              title={project.path}
            >
              <CliBadge cli={project.cli} />
              <span className="launcher__name">{project.name}</span>
              <span className="launcher__path">{whereLabel(project)}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}

/**
 * 이름·경로 어느 쪽으로 쳐도 걸린다.
 *
 * **순서는 건드리지 않는다.** 점수순으로 다시 세우면 즐겨찾기·최근 묶음이 흔들려
 * 같은 프로젝트가 칠 때마다 다른 자리에 선다.
 */
function matching(projects: ProjectRecord[], query: string): ProjectRecord[] {
  const trimmed = query.trim()
  if (trimmed === '') return projects
  return projects.filter(
    (project) =>
      fuzzyMatch(trimmed, project.name) !== null || fuzzyMatch(trimmed, project.path) !== null,
  )
}

/**
 * 경로는 "어느 폴더인가"에만 답하면 된다.
 *
 * 폴더명이 곧 표시 이름이면 마지막 칸을 떼어 같은 말을 두 번 읽히지 않게 한다.
 * 이름을 바꾼 프로젝트는 뗄 수 없다 — 떼면 어느 폴더인지 알 길이 사라진다.
 * (전체 경로는 title 로 늘 붙어 있다.)
 */
function whereLabel(project: ProjectRecord): string {
  const path = project.path.replace(/\/+$/, '')
  const cut = path.lastIndexOf('/')
  if (cut <= 0) return path
  return path.slice(cut + 1) === project.name ? path.slice(0, cut) : path
}
