import { execFile } from 'node:child_process'
import { once } from 'node:events'
import { createWriteStream } from 'node:fs'
import { mkdir, readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { net } from 'electron'
import { percentOf } from './replace'
import { t, tf } from '../../shared/i18n/messages'

// 새 판을 받아서 풀고, 정말 쓸 만한지 본다.
//
// **브라우저를 거치지 않는 이유가 여기 전부다.** 브라우저가 받은 파일에는
// com.apple.quarantine 이 붙고, 서명이 없는 이 앱은 그 순간 Gatekeeper 에 막힌다.
// 앱이 직접 받으면 그 표식이 애초에 붙지 않는다.
//
// 던진다 — 부른 쪽(install.ts)이 사유를 화면에 올린다.

const run = promisify(execFile)

export interface StageOptions {
  /** 이 기계에 맞는 자산의 고정 주소 */
  url: string
  /** 기대하는 버전. 받은 것이 정말 그것인지 대조한다. */
  version: string
  /** 받아서 푸는 자리. 통째로 비우고 다시 만든다. */
  stage: string
  /** 진행률(-1 이면 길이를 모른다) */
  onPercent: (percent: number) => void
}

/** 받아서 풀고 검증한 뒤, 새 .app 의 경로를 돌려준다 */
export async function stageUpdate(options: StageOptions): Promise<string> {
  // 지난번에 받다 만 것이 남아 있을 수 있다 — 섞이면 무엇을 설치하는지 알 수 없다.
  //
  // **node 의 rm 이 아니라 /bin/rm 이다.** electron 은 fs 를 가로채 app.asar 를 폴더처럼
  // 보여주는데, 지난번에 푼 .app 이 남아 있으면 그 안의 app.asar 를 지우다 ENOTDIR 로
  // 죽는다 — 「다시 시도」가 첫 실패 뒤에 늘 실패하는 길이다.
  await run('/bin/rm', ['-rf', options.stage])
  await mkdir(options.stage, { recursive: true })

  const zip = join(options.stage, 'update.zip')
  await fetchTo(options.url, zip, options.onPercent)

  const unpacked = join(options.stage, 'unpacked')
  // **unzip 이 아니라 ditto 다.** unzip 은 Electron 프레임워크의 심볼릭 링크를 실체
  // 파일로 펴 버린다 — 풀리기는 하는데 그 앱은 뜨지 않는다.
  await run('/usr/bin/ditto', ['-x', '-k', zip, unpacked])

  const app = await findApp(unpacked)
  await verify(app, options.version)
  return app
}

async function fetchTo(
  url: string,
  path: string,
  onPercent: (percent: number) => void,
): Promise<void> {
  // global fetch 가 아니라 net.fetch 다 — 회사 프록시와 사내 CA 를 Chromium 의
  // 네트워크 스택은 이미 알고 있지만 Node 의 fetch 는 모른다 (check.ts 와 같은 이유).
  const response = await net.fetch(url)
  if (!response.ok) throw new Error(tf('Download failed ({0})', response.status))
  if (response.body === null) throw new Error(t('The download was empty'))

  const total = Number(response.headers.get('content-length') ?? 0)
  const file = createWriteStream(path)
  const reader = response.body.getReader()
  let received = 0
  let shown = -2

  try {
    for (;;) {
      const chunk = await reader.read()
      if (chunk.done) break
      received += chunk.value.byteLength
      // 버퍼가 찼으면 비워질 때까지 기다린다 — 200 MB 를 메모리에 쌓지 않는다
      if (!file.write(chunk.value)) await once(file, 'drain')
      // 청크마다 알리면 초당 수백 번이다. 퍼센트가 바뀔 때만 올린다.
      const percent = percentOf(received, total)
      if (percent !== shown) {
        shown = percent
        onPercent(percent)
      }
    }
  } finally {
    file.end()
  }
  await once(file, 'close')
}

/** 푼 자리에서 .app 을 찾는다. 자산 이름이 바뀌어도 따라간다. */
async function findApp(dir: string): Promise<string> {
  const entries = await readdir(dir)
  const app = entries.find((entry) => entry.endsWith('.app'))
  if (app === undefined) throw new Error(t('No app inside the downloaded file'))
  return join(dir, app)
}

/**
 * 설치해도 되는 것인지 본다.
 *
 * 받다 만 zip 은 ditto 가 이미 걸러 낸다. 여기서 보는 것은 **정말 그 버전인지** 와
 * after-pack 이 붙인 ad-hoc 서명이 성한지다 — Apple Silicon 은 서명이 깨진 arm64
 * 바이너리를 실행조차 하지 않으므로, 그걸 설치하면 앱이 영영 안 뜬다.
 */
async function verify(app: string, expected: string): Promise<void> {
  const plist = join(app, 'Contents/Info.plist')
  const found = await run('/usr/libexec/PlistBuddy', [
    '-c',
    'Print :CFBundleShortVersionString',
    plist,
  ]).then((result) => result.stdout.trim())
  if (found !== expected) throw new Error(tf('Got {0} but expected {1}', found, expected))

  try {
    await run('/usr/bin/codesign', ['--verify', app])
  } catch {
    throw new Error(t('The signature is not intact'))
  }

  // net.fetch 로 받은 파일에는 붙지 않는다. 그래도 한 번 지운다 — 붙었을 때의 증상이
  // "설치는 됐는데 안 열림" 이라, 되돌리는 값이 이 한 줄보다 훨씬 비싸다.
  await run('/usr/bin/xattr', ['-dr', 'com.apple.quarantine', app]).catch(() => undefined)
}
