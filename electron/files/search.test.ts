import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { listFiles, searchText } from './search'

describe('search', () => {
  let root: string
  let outside: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'devdesk-search-'))
    outside = await mkdtemp(join(tmpdir(), 'devdesk-outside-'))
    await mkdir(join(root, 'src'))
    await mkdir(join(root, 'node_modules', 'pkg'), { recursive: true })
    await writeFile(join(root, 'src', 'a.ts'), 'const needle = 1\nconst other = 2\n')
    await writeFile(join(root, 'src', 'b.ts'), 'no match here\n')
    await writeFile(join(root, 'node_modules', 'pkg', 'index.js'), 'needle in node_modules\n')
    await writeFile(join(outside, 'secret.txt'), 'needle outside\n')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
    await rm(outside, { recursive: true, force: true })
  })

  it('파일 목록은 상대경로이고 감출 디렉터리는 빠진다', async () => {
    const result = await listFiles(root)
    expect(result.files.sort()).toEqual(['src/a.ts', 'src/b.ts'])
    expect(result.truncated).toBe(false)
  })

  it('내용을 찾아 파일·줄번호·미리보기를 준다', async () => {
    const result = await searchText(root, 'needle')
    expect(result.matches).toEqual([{ file: 'src/a.ts', line: 1, preview: 'const needle = 1' }])
  })

  it('대소문자를 가리지 않는다', async () => {
    const result = await searchText(root, 'NEEDLE')
    expect(result.matches).toHaveLength(1)
  })

  it('빈 검색어는 훑지 않는다', async () => {
    expect(await searchText(root, '')).toEqual({ matches: [], truncated: false })
  })

  it('심링크는 따라가지 않는다 — 루트 밖으로 나가거나 순환에 빠진다', async () => {
    await symlink(outside, join(root, 'link'))

    expect((await listFiles(root)).files).not.toContain('link/secret.txt')
    const result = await searchText(root, 'needle')
    expect(result.matches.map((match) => match.file)).toEqual(['src/a.ts'])
  })
})
