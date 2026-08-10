import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { EMPTY_UI_PREFS, loadUiPrefs, uiPrefsPath, UiPrefsStore } from './prefs'

let dir = ''
let file = ''

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'ui-prefs-'))
  file = uiPrefsPath(dir)
})
afterEach(() => rm(dir, { recursive: true, force: true }))

describe('loadUiPrefs', () => {
  it('첫 실행이면 빈 값이다 — 파일이 없는 것은 오류가 아니다', async () => {
    expect(await loadUiPrefs(file)).toEqual(EMPTY_UI_PREFS)
  })

  // 손상된 파일 때문에 앱이 안 뜨는 일은 없어야 한다
  it('깨진 파일이면 빈 값으로 물러난다', async () => {
    await writeFile(file, '{ 이건 JSON 이 아니다', 'utf8')
    expect(await loadUiPrefs(file)).toEqual(EMPTY_UI_PREFS)
  })

  it('문자열이 아닌 칸은 빈 값이 된다', async () => {
    await writeFile(file, JSON.stringify({ theme: 42, lang: 'en' }), 'utf8')
    expect(await loadUiPrefs(file)).toEqual({ ...EMPTY_UI_PREFS, lang: 'en' })
  })
})

describe('UiPrefsStore', () => {
  it('바꾼 칸이 파일에 남는다', async () => {
    const store = new UiPrefsStore(file, EMPTY_UI_PREFS)
    store.set('lang', 'zh')
    await store.flush()

    expect(await loadUiPrefs(file)).toEqual({ ...EMPTY_UI_PREFS, lang: 'zh' })
  })

  // 테마와 언어는 각자의 훅이 따로 부른다 — 한쪽이 다른 쪽을 지우면 안 된다
  it('한 칸을 바꿔도 다른 칸은 그대로다', async () => {
    const store = new UiPrefsStore(file, { ...EMPTY_UI_PREFS, theme: 'dracula' })
    store.set('lang', 'en')
    await store.flush()

    expect(await loadUiPrefs(file)).toEqual({ ...EMPTY_UI_PREFS, theme: 'dracula', lang: 'en' })
  })

  it('연달아 바꿔도 마지막 값이 남는다 — 쓰기가 겹쳐 파일이 깨지지 않는다', async () => {
    const store = new UiPrefsStore(file, EMPTY_UI_PREFS)
    store.set('theme', 'nord')
    store.set('theme', 'slate')
    store.set('lang', 'zh')
    await store.flush()

    expect(await loadUiPrefs(file)).toEqual({ ...EMPTY_UI_PREFS, theme: 'slate', lang: 'zh' })
  })

  it('임시 파일을 남기지 않는다', async () => {
    const store = new UiPrefsStore(file, EMPTY_UI_PREFS)
    store.set('theme', 'ivory')
    await store.flush()

    await expect(readFile(`${file}.tmp`, 'utf8')).rejects.toThrow()
  })
})
