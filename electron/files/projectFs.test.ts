import { mkdir, mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEntry, readDirEntries, readTextFile, renameEntry, writeTextFile } from './projectFs'

describe('projectFs', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'devdesk-fs-'))
    await mkdir(join(root, 'src'))
    await mkdir(join(root, 'node_modules'))
    await writeFile(join(root, 'src', 'hello.ts'), 'const a = 1\n')
    await writeFile(join(root, 'README.md'), '# hi\n')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('디렉터리는 상대경로로, 폴더 먼저 이름순으로 준다', async () => {
    const entries = await readDirEntries(root, '')
    expect(entries.map((entry) => entry.path)).toEqual(['src', 'README.md'])
    expect(entries[0]?.isDirectory).toBe(true)
  })

  it('감출 디렉터리는 목록에 없다', async () => {
    const entries = await readDirEntries(root, '')
    expect(entries.some((entry) => entry.name === 'node_modules')).toBe(false)
  })

  it('파일을 읽으면 내용과 mtime 을 준다', async () => {
    const result = await readTextFile(root, 'src/hello.ts')
    expect(result.ok && result.text).toBe('const a = 1\n')
    expect(result.ok && result.mtimeMs > 0).toBe(true)
  })

  it('루트 밖은 읽지 못한다', async () => {
    const result = await readTextFile(root, '../../etc/hosts')
    expect(result).toEqual({ ok: false, reason: 'not_allowed' })
  })

  it('루트 밖은 쓰지 못한다', async () => {
    const outside = join(root, '..', 'devdesk-escape.txt')
    const result = await writeTextFile(root, '../devdesk-escape.txt', 'nope', 0)
    expect(result).toEqual({ ok: false, reason: 'not_allowed' })
    await expect(stat(outside)).rejects.toThrow()
  })

  it('바이너리는 거부한다', async () => {
    await writeFile(join(root, 'blob.bin'), Buffer.from([0x00, 0x01, 0x02]))
    const result = await readTextFile(root, 'blob.bin')
    expect(result).toEqual({ ok: false, reason: 'binary' })
  })

  it('읽은 뒤 남이 고쳤으면 덮지 않는다', async () => {
    const opened = await readTextFile(root, 'README.md')
    expect(opened.ok).toBe(true)

    // claude 가 그 사이 고친 상황
    await writeFile(join(root, 'README.md'), '# claude 가 고침\n')

    const stale = await writeTextFile(root, 'README.md', '# 내가 고침\n', opened.ok ? opened.mtimeMs : 0)
    expect(stale).toEqual({ ok: false, reason: 'stale' })
    // 남의 작업이 남아 있다
    expect(await readFile(join(root, 'README.md'), 'utf8')).toBe('# claude 가 고침\n')
  })

  it('mtime 이 맞으면 쓰고 새 mtime 을 준다', async () => {
    const opened = await readTextFile(root, 'README.md')
    const written = await writeTextFile(root, 'README.md', '# 고쳤다\n', opened.ok ? opened.mtimeMs : 0)

    expect(written.ok).toBe(true)
    expect(await readFile(join(root, 'README.md'), 'utf8')).toBe('# 고쳤다\n')
    // 이어서 또 쓸 수 있어야 한다 — 새 mtime 을 돌려주지 않으면 다음 저장이 stale 이 된다
    const again = await writeTextFile(root, 'README.md', '# 또 고쳤다\n', written.ok ? written.mtimeMs : 0)
    expect(again.ok).toBe(true)
  })
})

describe('만들기·이름 변경', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'devdesk-mk-'))
    await writeFile(join(root, 'there.txt'), 'x\n')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('빈 파일을 만든다', async () => {
    expect(await createEntry(root, 'new.ts', false)).toEqual({ ok: true })
    expect(await readFile(join(root, 'new.ts'), 'utf8')).toBe('')
  })

  it('중간 폴더가 없으면 만들어 준다 — a/b/c.ts 를 한 번에', async () => {
    expect(await createEntry(root, 'a/b/c.ts', false)).toEqual({ ok: true })
    expect((await stat(join(root, 'a/b/c.ts'))).isFile()).toBe(true)
  })

  it('폴더도 만든다', async () => {
    expect(await createEntry(root, 'docs', true)).toEqual({ ok: true })
    expect((await stat(join(root, 'docs'))).isDirectory()).toBe(true)
  })

  it('이미 있으면 덮지 않는다 — 남의 내용이 사라지면 안 된다', async () => {
    expect(await createEntry(root, 'there.txt', false)).toEqual({ ok: false, reason: 'exists' })
    expect(await readFile(join(root, 'there.txt'), 'utf8')).toBe('x\n')
  })

  it('루트 밖에는 만들지 못한다', async () => {
    expect(await createEntry(root, '../escape.txt', false)).toEqual({
      ok: false,
      reason: 'not_allowed',
    })
  })

  it('이름을 바꾼다', async () => {
    expect(await renameEntry(root, 'there.txt', 'renamed.txt')).toEqual({ ok: true })
    expect(await readFile(join(root, 'renamed.txt'), 'utf8')).toBe('x\n')
  })

  it('있는 이름으로는 바꾸지 못한다', async () => {
    await writeFile(join(root, 'other.txt'), 'keep\n')
    expect(await renameEntry(root, 'there.txt', 'other.txt')).toEqual({
      ok: false,
      reason: 'exists',
    })
    expect(await readFile(join(root, 'other.txt'), 'utf8')).toBe('keep\n')
  })

  it('루트 밖으로는 옮기지 못한다', async () => {
    expect(await renameEntry(root, 'there.txt', '../escaped.txt')).toEqual({
      ok: false,
      reason: 'not_allowed',
    })
    expect((await stat(join(root, 'there.txt'))).isFile()).toBe(true)
  })
})
