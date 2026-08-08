// 패키징 직전에 node_modules/node-pty 를 손본다.
//
// 두 가지가 크로스 arch 패키지를 **조용히** 깨뜨린다. 둘 다 개발 중에는 안 보이고
// 포장한 앱에서 터미널을 열 때만 드러난다.
//
//  1. build/Release — `npm run rebuild`(electron-rebuild)가 남긴 호스트 arch 바이너리.
//     node-pty 의 로더가 prebuilds 보다 이걸 먼저 본다 (lib/utils.js 의 dirs 순서).
//     arm64 기계에서 x64 를 싸면 arm64 pty.node 가 실린다.
//
//  2. prebuilds/*/spawn-helper 의 권한이 644 다 — npm 타르볼에 실행 비트가 없다.
//     src/unix/pty.cc 가 이걸 posix_spawn 으로 직접 띄우므로 실행 비트가 없으면
//     모든 터미널이 "posix_spawnp failed." 로 죽는다. 지금 로컬에서 멀쩡한 이유는
//     1번의 build/Release/spawn-helper(755)가 대신 쓰이고 있기 때문이다.
//     그래서 **1번을 고치는 순간 2번이 터진다** — 둘은 한 쌍이다.

import { chmodSync, existsSync, readdirSync, rmSync } from 'node:fs'
import { join } from 'node:path'

const PTY = 'node_modules/node-pty'

export default async function beforePack() {
  const stale = join(PTY, 'build')
  if (existsSync(stale)) {
    console.log(`  • ${stale} 삭제 — prebuild 를 가린다`)
    rmSync(stale, { recursive: true, force: true })
  }

  const prebuilds = join(PTY, 'prebuilds')
  for (const dir of readdirSync(prebuilds)) {
    const helper = join(prebuilds, dir, 'spawn-helper')
    if (existsSync(helper)) chmodSync(helper, 0o755)
  }
  console.log('  • spawn-helper 실행 비트 부여')
}
