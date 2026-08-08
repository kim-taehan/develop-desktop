// build/icon-win.svg → build/icon.ico
//
// ImageMagick 없이 만든다 — 아이콘 하나 때문에 개발자마다 brew 설치를 시킬 이유가 없다.
// render-svg.mjs 로 1024 를 뽑고 sips 로 줄인 뒤, ICO 컨테이너만 여기서 조립한다.
// Vista 이후의 ICO 는 각 항목에 PNG 를 그대로 담을 수 있어 BMP 인코더가 필요 없다.
//
// **qlmanage 로 렌더하지 않는다** — 투명을 불투명 흰색으로 채워 버린다 (render-svg.mjs 참고).
// 윈도우 아이콘은 둘레 여백이 없지만 모서리는 둥글어서, 네 귀퉁이가 흰 삼각형으로 남는다.
//
// **윈도우 아이콘은 macOS 판과 다른 원본을 쓴다** (build/icon-win.svg). macOS 는 규격상
// 둘레를 비워야 하는데 윈도우는 그 여백이 없어야 작업표시줄에서 이웃보다 작아 보이지 않는다.
//
//   node scripts/make-ico.mjs

import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

/** 윈도우가 실제로 꺼내 쓰는 크기들 */
const SIZES = [16, 24, 32, 48, 64, 128, 256]

const source = 'build/icon-win.svg'
const target = 'build/icon.ico'

const work = mkdtempSync(join(tmpdir(), 'make-ico-'))
try {
  const master = join(work, 'master.png')
  execFileSync('npx', ['electron', 'scripts/render-svg.mjs', source, master, '1024'], {
    stdio: 'inherit',
  })

  const images = SIZES.map((size) => {
    const path = join(work, `${size}.png`)
    execFileSync('sips', ['-z', String(size), String(size), master, '--out', path], {
      stdio: 'ignore',
    })
    return { size, data: readFileSync(path) }
  })

  // ICONDIR(6) + ICONDIRENTRY(16) × n + 이미지들
  const header = Buffer.alloc(6)
  header.writeUInt16LE(0, 0) // 예약
  header.writeUInt16LE(1, 2) // 1 = 아이콘
  header.writeUInt16LE(images.length, 4)

  let offset = 6 + images.length * 16
  const entries = images.map(({ size, data }) => {
    const entry = Buffer.alloc(16)
    // 256 은 0 으로 적는다 — 이 칸이 1바이트라 256 이 안 들어간다
    entry.writeUInt8(size === 256 ? 0 : size, 0)
    entry.writeUInt8(size === 256 ? 0 : size, 1)
    entry.writeUInt8(0, 2) // 팔레트 색 수 (트루컬러라 0)
    entry.writeUInt8(0, 3) // 예약
    entry.writeUInt16LE(1, 4) // 색 평면 수
    entry.writeUInt16LE(32, 6) // 비트 깊이
    entry.writeUInt32LE(data.length, 8)
    entry.writeUInt32LE(offset, 12)
    offset += data.length
    return entry
  })

  writeFileSync(target, Buffer.concat([header, ...entries, ...images.map((i) => i.data)]))
  console.log(`${target} — ${images.length}개 크기 (${SIZES.join(', ')})`)
} finally {
  rmSync(work, { recursive: true, force: true })
}
