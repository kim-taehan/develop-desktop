// .app 을 만든 뒤 검사하고 ad-hoc 서명한다 (macOS 만).
//
// **인증서가 없어도 서명은 필요하다.** Apple Silicon 은 서명이 아예 없거나 깨진
// arm64 바이너리를 실행조차 하지 않는다. electron-builder 가 Electron 프레임워크에
// 우리 파일을 얹는 순간 원래 서명이 깨지므로 `codesign --sign -` 로 다시 붙인다.
// (Gatekeeper 는 여전히 막는다 — 그건 install.sh 의 xattr 몫이다.)
//
// 검사도 여기서 한다. 잘못된 arch 의 pty.node 가 실렸는지는 **그 기계에서 터미널을
// 열어 보기 전에는** 모르는데, CI 에는 x64 맥이 없다. 그래서 파일 자체를 본다.

import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync } from 'node:fs'
import { join } from 'node:path'

export default async function afterPack(context) {
  if (context.electronPlatformName !== 'darwin') return

  const app = join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`)
  const pty = join(app, 'Contents/Resources/app.asar.unpacked/node_modules/node-pty')

  // electron-builder 의 Arch: ia32=0, x64=1, armv7l=2, arm64=3
  const arch = context.arch === 3 ? 'arm64' : 'x64'
  const prebuild = join(pty, 'prebuilds', `darwin-${arch}`)

  if (existsSync(join(pty, 'build'))) {
    throw new Error('node-pty/build 가 패키지에 실렸습니다 — prebuild 를 가립니다')
  }

  const helper = join(prebuild, 'spawn-helper')
  if (!existsSync(helper)) throw new Error(`spawn-helper 가 없습니다: ${helper}`)
  chmodSync(helper, 0o755)

  // 실린 네이티브 모듈이 정말 그 arch 인지
  const described = execFileSync('file', [join(prebuild, 'pty.node')], { encoding: 'utf8' })
  const expected = arch === 'arm64' ? 'arm64' : 'x86_64'
  if (!described.includes(expected)) {
    throw new Error(`pty.node arch 불일치 (${expected} 를 기대): ${described.trim()}`)
  }

  execFileSync('codesign', ['--force', '--deep', '--sign', '-', app], { stdio: 'inherit' })
  console.log(`  • ${arch}: pty.node 확인 · spawn-helper 755 · ad-hoc 서명 완료`)
}
