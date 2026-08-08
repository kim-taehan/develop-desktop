import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { assetNameFor, latestAssetUrl, releasesPageUrl } from './release'

// 자산 이름이 어긋나면 내려받기가 404 인데 **릴리스를 낸 뒤에야** 드러난다.
// 그래서 설정 파일을 글자로 읽어 대조한다 — YAML 파서를 들이지 않는다.
const config = readFileSync('electron-builder.yml', 'utf8')

/** electron-builder.yml 이 실제로 만들 파일 이름들 */
function configuredNames(): string[] {
  const names: string[] = []
  for (const match of config.matchAll(/artifactName:\s*(\S+)/g)) {
    const raw = match[1]
    if (raw === undefined) continue
    if (raw.includes('${arch}')) {
      // mac 은 arm64·x64 둘, win 은 x64 하나를 만든다 (target 의 arch 목록)
      const arches = raw.includes('mac') ? ['arm64', 'x64'] : ['x64']
      names.push(...arches.map((arch) => raw.replace('${arch}', arch)))
    } else {
      names.push(raw)
    }
  }
  return names
}

describe('assetNameFor', () => {
  it('만드는 것과 이름이 정확히 같다', () => {
    const built = configuredNames()
    expect(built.length).toBeGreaterThan(0)

    expect(built).toContain(assetNameFor('darwin', 'arm64'))
    expect(built).toContain(assetNameFor('darwin', 'x64'))
    expect(built).toContain(assetNameFor('win32', 'x64'))
  })

  it('세 조합을 모두 다르게 가른다', () => {
    const names = [
      assetNameFor('darwin', 'arm64'),
      assetNameFor('darwin', 'x64'),
      assetNameFor('win32', 'x64'),
    ]
    expect(new Set(names).size).toBe(3)
  })

  // 만들지 않는 조합에 없는 파일을 권하면 404 를 보게 된다 — 아예 안 권한다
  it('안 만드는 조합은 null', () => {
    expect(assetNameFor('linux', 'x64')).toBeNull()
    expect(assetNameFor('win32', 'arm64')).toBeNull()
  })
})

describe('주소', () => {
  it('버전이 안 들어간 고정 주소를 만든다', () => {
    const url = latestAssetUrl('DevelopDesktop-mac-arm64.zip')
    expect(url).toBe(
      'https://github.com/kim-taehan/develop-desktop/releases/latest/download/DevelopDesktop-mac-arm64.zip',
    )
    expect(url).not.toMatch(/\d+\.\d+\.\d+/)
  })

  it('릴리스 페이지는 latest 를 가리킨다', () => {
    expect(releasesPageUrl()).toMatch(/\/releases\/latest$/)
  })
})
