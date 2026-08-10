import { useState } from 'react'
import Markdown from 'react-markdown'
import rehypeHighlight from 'rehype-highlight'
import remarkGfm from 'remark-gfm'
import type { OpenFile } from '../state/useOpenFiles'
import { CodeEditor } from './CodeEditor'
import { t, tf } from '../../shared/i18n/messages'

// 파일 내용.
//
// **연 순간부터 바로 고칠 수 있다** — 편집 모드도, 저장 버튼도 없다.
// 타이핑이 멈추면 알아서 저장한다 (useOpenFiles). 연 뒤 파일이 그 사이 바뀌었으면
// (claude 도 같은 파일을 고친다) 덮지 않고 알린다 — 판단은 mtime 이 한다.
//
// 마크다운만 {t('Preview')}와 {t('Source')}을 오갈 수 있다. {t('Preview')}는 읽기 전용이고,
// {t('Source')}으로 넘기면 다른 파일과 똑같이 고칠 수 있다.

export interface FileViewerProps {
  file: OpenFile
  onEdit: (path: string, draft: string) => void
  /** 편집기에서 포커스가 빠질 때. 기다리지 않고 바로 저장한다. */
  onFlush: (path: string) => void
}

export function FileViewer({ file, onEdit, onFlush }: FileViewerProps): React.ReactElement {
  // 마크다운은 {t('Source')}과 {t('Preview')} 중에 고를 수 있다. 기본은 {t('Preview')} —
  // 문서를 열었으면 읽으려는 것이지 문법을 보려는 게 아니다.
  const [preview, setPreview] = useState(true)
  const markdown = isMarkdown(file.path)

  if (file.error !== undefined) return <div className="viewer__note">{file.error}</div>

  // 편집 중인 내용이 있으면 그걸 보여준다 (아직 디스크에 안 닿았어도)
  const shown = file.draft ?? file.text

  return (
    <div className="viewer">
      <div className="viewer__bar">
        <span className="viewer__lines">{tf('{0} lines', shown.split('\n').length.toLocaleString())}</span>

        {markdown && (
          <span className="viewer__modes">
            <button
              type="button"
              aria-pressed={preview}
              className={`viewer__mode${preview ? ' viewer__mode--on' : ''}`}
              onClick={() => setPreview(true)}
            >
              {t('Preview')}
            </button>
            <button
              type="button"
              aria-pressed={!preview}
              className={`viewer__mode${preview ? '' : ' viewer__mode--on'}`}
              onClick={() => setPreview(false)}
            >
              {t('Source')}
            </button>
          </span>
        )}

        {file.conflict === true && (
          <span className="viewer__conflict">
            {t('The file changed in the meantime, so autosave stopped — close the tab and reopen it to check')}
          </span>
        )}
      </div>

      {markdown && preview ? (
        <div className="viewer__md">
          <Markdown
            rehypePlugins={[[rehypeHighlight, { detect: true }]]}
            remarkPlugins={[remarkGfm]}
          >
            {shown}
          </Markdown>
        </div>
      ) : (
        /* key 로 파일마다 편집기를 새로 세운다 — 탭을 옮겼는데 되돌리기 기록이 남아 있으면
           다른 파일의 편집이 이 파일에 되살아난다. */
        <CodeEditor
          key={file.path}
          path={file.path}
          value={shown}
          onChange={(next) => onEdit(file.path, next)}
          onBlur={() => onFlush(file.path)}
          revealLine={file.revealLine}
        />
      )}
    </div>
  )
}

function isMarkdown(path: string): boolean {
  const extension = path.split('.').pop()?.toLowerCase()
  return extension === 'md' || extension === 'markdown'
}
