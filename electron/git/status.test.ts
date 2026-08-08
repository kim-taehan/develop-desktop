import { mkdtemp, rename, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { runGit } from './run'
import { parseStatus, readGitState } from './status'

// 파싱은 실제 git 출력으로 확인한다 — 흉내낸 문자열로는 형식이 바뀐 것을 못 잡는다.

describe('readGitState — 실제 저장소', () => {
  let root: string

  const git = async (...args: string[]): Promise<void> => {
    const result = await runGit(args, root)
    if (result.code !== 0) throw new Error(`git ${args.join(' ')}: ${result.stderr}`)
  }

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'devdesk-git-'))
    await git('init', '-q')
    await git('config', 'user.email', 'test@example.com')
    await git('config', 'user.name', 'test')
    await writeFile(join(root, 'keep.txt'), 'a\nb\nc\n')
    await writeFile(join(root, 'gone.txt'), 'x\n')
    await git('add', '-A')
    await git('commit', '-qm', 'init')
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('저장소가 아니면 isRepo 가 false 다', async () => {
    const plain = await mkdtemp(join(tmpdir(), 'devdesk-plain-'))
    const state = await readGitState(plain)
    expect(state.isRepo).toBe(false)
    expect(state.error).toBeUndefined()
    await rm(plain, { recursive: true, force: true })
  })

  it('깨끗한 저장소는 브랜치만 있고 목록이 비어 있다', async () => {
    const state = await readGitState(root)
    expect(state.isRepo).toBe(true)
    expect(state.branch).not.toBeNull()
    expect(state.files).toEqual([])
  })

  it('수정·삭제·새 파일을 줄 수와 함께 읽는다', async () => {
    await writeFile(join(root, 'keep.txt'), 'a\nB\nc\nd\n')
    await rm(join(root, 'gone.txt'))
    await writeFile(join(root, 'fresh.txt'), 'new\nlines\n')

    const byPath = new Map((await readGitState(root)).files.map((file) => [file.path, file]))

    expect(byPath.get('keep.txt')).toMatchObject({ status: 'modified', added: 2, removed: 1 })
    expect(byPath.get('gone.txt')).toMatchObject({ status: 'deleted', removed: 1 })
    // 추적 안 되는 파일은 diff 에 안 나온다 — 파일을 세어 채운다
    expect(byPath.get('fresh.txt')).toMatchObject({ status: 'untracked', added: 2 })
  })

  it('이름이 바뀌어도 뒤 항목이 어긋나지 않는다 — numstat 이 셋으로 온다', async () => {
    await rename(join(root, 'keep.txt'), join(root, 'moved.txt'))
    await git('add', '-A')
    await writeFile(join(root, 'zzz.txt'), 'later\n')

    const state = await readGitState(root)
    const moved = state.files.find((file) => file.path === 'moved.txt')
    expect(moved?.status).toBe('renamed')
    expect(moved?.oldPath).toBe('keep.txt')
    // 이름 바뀜 다음 항목이 살아 있어야 한다
    expect(state.files.some((file) => file.path === 'zzz.txt')).toBe(true)
  })

  it('공백·한글이 든 이름도 그대로 읽는다 — -z 를 쓰는 이유다', async () => {
    await writeFile(join(root, '새 파일 이름.txt'), 'x\n')

    const paths = (await readGitState(root)).files.map((file) => file.path)
    expect(paths).toContain('새 파일 이름.txt')
  })

  it('앞선 커밋 수를 센다', async () => {
    await writeFile(join(root, 'keep.txt'), 'changed\n')
    await git('commit', '-qam', 'second')

    // 업스트림이 없으면 0 이다 — fetch 를 하지 않으므로 추측하지 않는다
    expect((await readGitState(root)).ahead).toBe(0)
  })
})

describe('parseStatus', () => {
  it('업스트림과 ahead/behind 를 판다', () => {
    const state = parseStatus('## main...origin/main [ahead 2, behind 3]\0')
    expect(state.branch).toBe('main')
    expect(state.ahead).toBe(2)
    expect(state.behind).toBe(3)
  })

  it('분리된 HEAD 는 브랜치가 없다', () => {
    expect(parseStatus('## HEAD (no branch)\0').branch).toBeNull()
  })

  it('커밋이 없는 저장소도 브랜치 이름을 준다', () => {
    expect(parseStatus('## No commits yet on main\0').branch).toBe('main')
  })

  it('충돌은 수정보다 앞선다 — 담기 전에 풀어야 하는 상태다', () => {
    expect(parseStatus('UU both.txt\0').files[0]?.status).toBe('conflicted')
  })
})
