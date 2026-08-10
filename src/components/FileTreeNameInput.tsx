import { useState } from 'react'
import { t } from '../../shared/i18n/messages'

// 이름을 받는 한 줄짜리 입력칸.
//
// 만들기와 이름 변경, 루트와 폴더 안 — 네 자리에서 같은 것을 쓴다. 그중 둘은 트리의
// 껍데기(FileTree)가, 둘은 행(FileTreeNode)이 그리므로 어느 한쪽에 두면 다른 쪽이
// 그 파일을 거꾸로 불러야 하는 고리가 생긴다. 양쪽이 함께 보는 자리로 뗀다.

/** 이름을 받는 한 줄. 비우고 확정하면 아무것도 하지 않는다. */
export function NameInput({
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
      placeholder={t('Name')}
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
      aria-label={t('Name')}
    />
  )
}
