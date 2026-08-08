// SVG → PNG. **투명 배경을 지킨다.**
//
// qlmanage 로 뽑으면 안 된다 — 알파 채널은 만들어 주지만 값을 전부 불투명 흰색으로
// 채운다. macOS 아이콘은 규격상 둘레를 비워야 하는데, 그 여백이 흰 테두리가 되어
// Dock 에 흰 판 위의 아이콘으로 뜬다 (v0.1.0·v0.2.0 이 실제로 그렇게 나갔다).
//
// Electron 을 쓰는 이유: 이 저장소에 이미 있는 유일한 SVG 렌더러다. ImageMagick 이나
// rsvg 를 요구하면 아이콘 하나 때문에 개발자마다 brew 설치를 시키게 된다.
//
// **offscreen 은 쓰지 않는다** — transparent 와 같이 주면 첫 프레임을 영영 안 그리고
// capturePage 가 돌아오지 않는다 (실측). 안 보이는 창(show:false)으로 충분하다.
//
//   npx electron scripts/render-svg.mjs <입력.svg> <출력.png> <크기>

import { readFileSync, writeFileSync } from 'node:fs'
import { app, BrowserWindow } from 'electron'

const [source, target, sizeArg] = process.argv.slice(2)
const size = Number(sizeArg)

if (!source || !target || !Number.isFinite(size)) {
  console.error('사용법: npx electron scripts/render-svg.mjs <입력.svg> <출력.png> <크기>')
  process.exit(1)
}

/** 어딘가에서 멈춰도 CI 를 붙잡지 않는다 */
const guard = setTimeout(() => {
  console.error('렌더가 30초를 넘겼다')
  process.exit(1)
}, 30_000)

function fail(reason) {
  console.error(reason)
  clearTimeout(guard)
  process.exit(1)
}

app.disableHardwareAcceleration()

app.whenReady().then(async () => {
  const window = new BrowserWindow({
    width: size,
    height: size,
    show: false,
    frame: false,
    // 이 둘이 투명을 지킨다. backgroundColor 를 비우지 않으면 흰색이 깔린다.
    transparent: true,
    backgroundColor: '#00000000',
  })

  const page = `<!doctype html><meta charset="utf-8">
<style>
  html,body{margin:0;padding:0;background:transparent}
  svg{display:block;width:${size}px;height:${size}px}
</style>
${readFileSync(source, 'utf8')}`

  try {
    await window.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page)}`)
    // 로드 직후 캡처하면 첫 프레임이 비어 나오는 일이 있다 — 한 박자 넘긴다
    await new Promise((resolve) => setTimeout(resolve, 400))

    const image = await window.webContents.capturePage()
    if (image.isEmpty()) fail('캡처가 비었다')

    // 정말 투명한지 확인하고 나간다. 여기서 안 잡으면 릴리스에 흰 판이 실린다.
    // getBitmap 은 BGRA 라 네 번째 바이트가 알파다.
    const corner = image.getBitmap()[3]
    if (corner !== 0) fail(`모서리가 불투명하다 (alpha=${corner}) — 투명 렌더가 안 됐다`)

    writeFileSync(target, image.toPNG())
    console.log(`${target} — ${size}x${size}, 모서리 투명`)
  } catch (error) {
    fail(String(error))
  }

  clearTimeout(guard)
  app.exit(0)
})
