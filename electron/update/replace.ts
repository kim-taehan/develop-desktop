// 자기 자신을 갈아 끼우는 계산. **부수 효과가 없다** — 그래서 시험할 수 있다.
//
// 돌고 있는 .app 은 자기 손으로 지울 수 없다. 그래서 셸 스크립트를 만들어 분리해 띄우고
// 앱은 종료한다 — 스크립트는 그 프로세스가 사라지기를 기다렸다가 자리를 바꾼다.
//
// **electron 을 부르지 않는다.** 부르는 순간 시험이 브라우저 흉내를 필요로 한다.

export interface ReplacePlan {
  /** 사라지기를 기다릴 앱 프로세스 */
  pid: number
  /** 받아서 풀어 둔 새 .app */
  staged: string
  /** 지금 도는 .app — 있던 자리에 그대로 되돌려 놓는다 */
  target: string
  /** 교체한 뒤 지울 자리 (받은 zip 과 푼 자리) */
  stage: string
  /** 교체한 뒤 새 앱을 띄울지. 「나중에」로 미룬 교체는 띄우지 않는다. */
  relaunch: boolean
}

/**
 * 실행 파일 경로에서 .app 번들 루트를 얻는다.
 *
 * 어디에 설치됐는지 묻지 않고 **지금 도는 자리**를 그대로 쓴다 — /Applications 일 수도,
 * install.sh 가 물러선 ~/Applications 일 수도 있다.
 *
 * 포장하지 않은 앱(`npm run dev`)은 .app 안에 있지 않으므로 null 이다.
 */
export function bundleRootOf(exePath: string): string | null {
  const marker = '.app/Contents/MacOS/'
  const at = exePath.indexOf(marker)
  if (at === -1) return null
  return exePath.slice(0, at + '.app'.length)
}

/**
 * 받은 바이트를 퍼센트로. 길이를 모르면 -1 이다 — 0 으로 두면 "받는 중인데 0%" 와
 * 구분되지 않아 화면이 멈춘 것처럼 보인다.
 */
export function percentOf(received: number, total: number): number {
  if (total <= 0) return -1
  return Math.min(100, Math.floor((received / total) * 100))
}

/** 셸에 넘길 때 통째로 감싼다. 앱 이름에 공백이 있고, 설치 자리는 사용자가 정한다. */
function quote(value: string): string {
  return `'${value.replaceAll("'", `'\\''`)}'`
}

/**
 * 교체 스크립트.
 *
 * **지우기 전에 옮겨 둔다.** `rm -rf` 뒤에 `mv` 가 실패하면 앱이 아예 없어진다 —
 * 업데이트를 눌렀더니 앱이 사라지는 것이 이 기능이 낼 수 있는 최악의 결과다.
 */
export function replaceScript(plan: ReplacePlan): string {
  const target = quote(plan.target)
  const backup = quote(`${plan.target}.old`)

  return `#!/bin/bash
# Develop Desktop 업데이트 교체 — 앱이 만들어 띄운다. 손으로 부를 일은 없다.
set -u

# 종료를 기다린다. 30초를 넘기면 건드리지 않고 물러선다 — 도는 앱을 갈아 끼우면
# 그 세션이 어떻게 되는지 알 수 없다. 받아 둔 것은 남으므로 다음 종료에 다시 시도한다.
for _ in $(seq 1 300); do
  kill -0 ${plan.pid} 2>/dev/null || break
  sleep 0.1
done
kill -0 ${plan.pid} 2>/dev/null && exit 1

rm -rf ${backup}
mv ${target} ${backup} || exit 1
if mv ${quote(plan.staged)} ${target}; then
  rm -rf ${backup}
else
  mv ${backup} ${target}
  exit 1
fi

rm -rf ${quote(plan.stage)}
${plan.relaunch ? `open ${target}\n` : ''}`
}
