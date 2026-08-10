import { spawn } from 'node:child_process'
import { t, tf } from '../../shared/i18n/messages'

// git 실행기.
//
// **셸을 거치지 않고 인자 배열로 넘긴다** — 파일명에 공백·따옴표·`$` 가 있으면
// 셸이 먼저 건드린다. stdout 과 stderr 도 따로 받는다: git 이 경고 한 줄을 stderr 로
// 내는데 합쳐 두면 porcelain 파싱이 그 줄에서 깨진다.
//
// 실패해도 던지지 않는다. git 이 없어도 앱은 계속 돌아야 한다.

/** 잘못된 호출 하나로 메모리를 먹지 않게 */
const MAX_OUTPUT = 1_000_000
const TIMEOUT_MS = 20_000

export interface GitResult {
  /** 종료 코드. 실행 자체가 안 됐으면 null */
  code: number | null
  stdout: string
  stderr: string
  /** 실행 자체가 안 됐을 때의 사유 (git 없음·타임아웃) */
  failed?: string
}

export function runGit(args: string[], cwd: string): Promise<GitResult> {
  return new Promise((resolve) => {
    const child = spawn('git', args, { cwd })

    let stdout = ''
    let stderr = ''
    let done = false

    const finish = (code: number | null, failed?: string): void => {
      if (done) return
      done = true
      clearTimeout(timer)
      resolve({ code, stdout, stderr, ...(failed !== undefined ? { failed } : {}) })
    }

    child.stdout.on('data', (chunk: Buffer) => {
      if (stdout.length < MAX_OUTPUT) stdout += chunk.toString()
    })
    child.stderr.on('data', (chunk: Buffer) => {
      if (stderr.length < MAX_OUTPUT) stderr += chunk.toString()
    })

    child.on('error', (error) => finish(null, error.message))
    child.on('close', (code) => finish(code))

    const timer = setTimeout(() => {
      child.kill('SIGKILL')
      finish(null, tf('Gave up after {0}s', TIMEOUT_MS / 1000))
    }, TIMEOUT_MS)
  })
}

/** git 이 없을 때의 사유를 사람 말로 */
export function describeFailure(reason: string): string {
  return reason.includes('ENOENT') ? t('git was not found') : reason
}
