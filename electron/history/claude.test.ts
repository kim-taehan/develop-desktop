import { mkdir, mkdtemp, rm, utimes, writeFile } from 'node:fs/promises'
import { homedir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { historyDir, readHistory } from './claude'

// 실제 claude 저장 위치(~/.claude/projects)를 건드리지 않으려고, 이 테스트는
// **테스트용 경로**로 만든 폴더에만 쓴다. 지울 때도 그 폴더만 지운다.

const line = (record: unknown): string => `${JSON.stringify(record)}\n`

describe('readHistory', () => {
  /** 실제로는 없는 프로젝트 경로 — 여기서 나온 폴더 이름만 쓴다 */
  const root = join(homedir(), 'devdesk-history-test', 'sample')
  let dir: string

  beforeEach(async () => {
    dir = historyDir(root)
    await mkdir(dir, { recursive: true })
  })

  afterEach(async () => {
    await rm(dir, { recursive: true, force: true })
  })

  it('claude 를 쓴 적 없는 폴더는 빈 목록', async () => {
    expect(await readHistory(join(homedir(), 'devdesk-history-test', '없는곳'))).toEqual([])
  })

  it('첫 사용자 메시지를 제목으로 쓴다', async () => {
    await writeFile(
      join(dir, 'aaa-111.jsonl'),
      line({ type: 'mode', mode: 'normal' }) +
        line({ type: 'user', cwd: root, message: { role: 'user', content: '탭 이름을 바꿔 줘' } }),
    )

    const entries = await readHistory(root)
    expect(entries).toHaveLength(1)
    expect(entries[0]?.sessionId).toBe('aaa-111')
    expect(entries[0]?.title).toBe('탭 이름을 바꿔 줘')
  })

  it('배열로 온 메시지도 글자만 모은다', async () => {
    await writeFile(
      join(dir, 'bbb.jsonl'),
      line({
        type: 'user',
        cwd: root,
        message: { role: 'user', content: [{ type: 'text', text: '이건 배열' }] },
      }),
    )

    expect((await readHistory(root))[0]?.title).toBe('이건 배열')
  })

  it('명령 껍데기는 제목에서 걷어낸다', async () => {
    await writeFile(
      join(dir, 'ccc.jsonl'),
      line({
        type: 'user',
        cwd: root,
        message: {
          role: 'user',
          content: '<command-name>/compact</command-name> 진짜 하고 싶은 말',
        },
      }),
    )

    expect((await readHistory(root))[0]?.title).toBe('진짜 하고 싶은 말')
  })

  it('다른 폴더의 대화는 걸러낸다 — 폴더 이름 규칙은 되돌릴 수 없다', async () => {
    // `a/b` 와 `a-b` 가 같은 폴더 이름이 된다. cwd 로 확인하지 않으면 남의 대화가 섞인다.
    await writeFile(
      join(dir, 'ddd.jsonl'),
      line({ type: 'user', cwd: '/전혀/다른/경로', message: { role: 'user', content: '남의 대화' } }),
    )

    expect(await readHistory(root)).toEqual([])
  })

  it('최근에 고친 것이 위로 온다', async () => {
    const old = join(dir, 'old.jsonl')
    const fresh = join(dir, 'fresh.jsonl')
    await writeFile(old, line({ type: 'user', cwd: root, message: { role: 'user', content: '옛것' } }))
    await writeFile(
      fresh,
      line({ type: 'user', cwd: root, message: { role: 'user', content: '새것' } }),
    )
    const earlier = new Date('2020-01-01T00:00:00Z')
    await utimes(old, earlier, earlier)

    expect((await readHistory(root)).map((entry) => entry.title)).toEqual(['새것', '옛것'])
  })

  it('망가진 줄이 있어도 나머지를 읽는다', async () => {
    await writeFile(
      join(dir, 'eee.jsonl'),
      '{ 이건 JSON 이 아니다\n' +
        line({ type: 'user', cwd: root, message: { role: 'user', content: '살아남은 줄' } }),
    )

    expect((await readHistory(root))[0]?.title).toBe('살아남은 줄')
  })
})
