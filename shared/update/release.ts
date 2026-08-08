// 릴리스 자산의 이름과 주소.
//
// **electron-builder.yml 의 artifactName 과 글자 하나까지 같아야 한다.** 어긋나면
// 내려받기 링크가 404 인데, 릴리스를 낸 **뒤에야** 알게 된다 — release.test.ts 가
// 두 곳을 대조해 그걸 막는다.

export const RELEASE_REPO = 'kim-taehan/develop-desktop'

/** 이 기계에 맞는 자산 이름. 만들지 않는 조합(리눅스·win arm64)이면 null. */
export function assetNameFor(platform: string, arch: string): string | null {
  if (platform === 'darwin') {
    return arch === 'arm64' ? 'DevelopDesktop-mac-arm64.zip' : 'DevelopDesktop-mac-x64.zip'
  }
  if (platform === 'win32' && arch === 'x64') return 'DevelopDesktop-Setup-x64.exe'
  return null
}

/**
 * 버전을 몰라도 되는 고정 주소.
 *
 * 자산 이름에 버전을 넣지 않은 이유가 이것이다 — 이 주소가 늘 최신을 가리키므로
 * 설치 스크립트도 앱도 "지금 최신이 몇인가" 를 따로 물을 필요가 없다.
 */
export function latestAssetUrl(name: string): string {
  return `https://github.com/${RELEASE_REPO}/releases/latest/download/${name}`
}

/** 자산을 못 고를 때 대신 여는 자리 */
export function releasesPageUrl(): string {
  return `https://github.com/${RELEASE_REPO}/releases/latest`
}

/** 미서명 앱이라 브라우저로 받은 zip 은 이 한 줄을 거쳐야 열린다 (macOS) */
export function quarantineHint(): string {
  return 'xattr -dr com.apple.quarantine "/Applications/Develop Desktop.app"'
}
