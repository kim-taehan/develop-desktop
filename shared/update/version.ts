// 버전 비교.
//
// 문자열로 견주면 "0.10.0" < "0.9.0" 이 되어 새 버전을 놓친다. 숫자로 끊어 본다.
//
// prerelease(1.2.0-beta.1)는 정식판보다 **낮다**. 안정판을 쓰던 사람에게 베타를
// 권하면 되돌릴 방법이 없다 — 옛 버전은 releases/latest 에서 안 내려온다.

interface Parsed {
  numbers: number[]
  /** '-' 뒤. 없으면 빈 문자열. */
  prerelease: string
}

function parse(raw: string): Parsed {
  const trimmed = raw.trim().replace(/^v/i, '')
  const dash = trimmed.indexOf('-')
  const core = dash === -1 ? trimmed : trimmed.slice(0, dash)
  const prerelease = dash === -1 ? '' : trimmed.slice(dash + 1)

  const numbers = core.split('.').map((part) => {
    const value = Number.parseInt(part, 10)
    // 읽을 수 없는 자리는 0 으로 본다 — 서버가 이상한 태그를 달아도 앱이 흔들릴 이유가 없다
    return Number.isFinite(value) ? value : 0
  })
  return { numbers, prerelease }
}

/** a 가 크면 1, 작으면 -1, 같으면 0 */
export function compareVersions(a: string, b: string): number {
  const left = parse(a)
  const right = parse(b)

  const length = Math.max(left.numbers.length, right.numbers.length)
  for (let index = 0; index < length; index += 1) {
    // "1.2" 와 "1.2.0" 은 같다 — 없는 자리는 0 이다
    const l = left.numbers[index] ?? 0
    const r = right.numbers[index] ?? 0
    if (l !== r) return l > r ? 1 : -1
  }

  if (left.prerelease === right.prerelease) return 0
  if (left.prerelease === '') return 1
  if (right.prerelease === '') return -1
  return left.prerelease > right.prerelease ? 1 : -1
}

export function isNewer(candidate: string, current: string): boolean {
  return compareVersions(candidate, current) > 0
}
