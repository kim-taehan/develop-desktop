// 끌어다 놓거나 붙여넣은 파일을 CLI 프롬프트에 꽂을 글자로 바꾼다.
//
// 보내는 것은 경로뿐이다 — claude 는 프롬프트에 적힌 이미지 경로를 스스로 읽는다.
// 엔터는 넣지 않는다: 경로 뒤에 하고 싶은 말을 이어 쓸 수 있어야 한다.

/** 공백이 있으면 어디까지가 한 경로인지 알 수 없다 — 그때만 감싼다 */
export function quotePath(path: string): string {
  return path.includes(' ') ? `"${path}"` : path
}

/** 여러 개를 한 번에 떨어뜨릴 수 있다. 뒤의 빈 칸은 이어 쓸 자리다. */
export function promptTextOf(paths: readonly string[]): string {
  return paths.length === 0 ? '' : `${paths.map(quotePath).join(' ')} `
}

/** `image/png` → `png`. 모르는 형식이면 png 로 둔다 — 스크린샷이 대부분이다. */
export function imageExtOf(mimeType: string): string {
  const subtype = mimeType.split('/')[1] ?? ''
  return /^[a-z0-9]+$/i.test(subtype) ? subtype : 'png'
}
