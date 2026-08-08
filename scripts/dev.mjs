// 개발용 실행기: electron 컴파일 → vite 개발 서버 → electron 실행.
//
// renderer 만 띄우면 preload 브리지(window.dev)가 없어 화면이 죽는다.
// electron 은 DEVDESK_DEV_SERVER_URL 이 있으면 빌드 산출물 대신 개발 서버를 로드한다.

import { spawn } from 'node:child_process'

const DEV_SERVER_URL = 'http://localhost:5274'
const READY_TIMEOUT_MS = 30_000
const POLL_INTERVAL_MS = 200

const children = []

function spawnChild(command, args, options = {}) {
  const child = spawn(command, args, { stdio: 'inherit', shell: false, ...options })
  children.push(child)
  return child
}

function killAll() {
  for (const child of children) {
    if (!child.killed) child.kill('SIGTERM')
  }
  children.length = 0
}

async function runOnce(command, args, label) {
  const child = spawnChild(command, args)
  const code = await new Promise((resolve) => child.once('exit', resolve))
  if (code !== 0) throw new Error(`${label} 실패 (exit ${code})`)
}

async function waitForServer(url, timeoutMs) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      // 아직 안 떴다 — 계속 기다린다
    }
    await new Promise((resolve) => setTimeout(resolve, POLL_INTERVAL_MS))
  }
  throw new Error(`개발 서버가 ${timeoutMs}ms 안에 뜨지 않았습니다: ${url}`)
}

async function main() {
  const stop = () => {
    killAll()
    process.exit(0)
  }
  process.on('SIGINT', stop)
  process.on('SIGTERM', stop)

  try {
    console.log('[dev] electron 컴파일 중…')
    await runOnce('npx', ['tsc', '-p', 'tsconfig.electron.json'], 'electron 컴파일')

    // 샌드박스 preload 의 require 는 내장 모듈만 찾으므로 shared 를 한 파일로 묶어야 한다.
    // tsc 가 낸 preload.js 를 덮어쓰므로 반드시 컴파일 뒤에 실행한다.
    console.log('[dev] preload 번들 중…')
    await runOnce('npm', ['run', 'build:preload'], 'preload 번들')

    console.log('[dev] vite 개발 서버 시작…')
    spawnChild('npx', ['vite'])
    await waitForServer(DEV_SERVER_URL, READY_TIMEOUT_MS)

    console.log(`[dev] electron 시작 (${DEV_SERVER_URL})`)
    const electron = spawnChild('npx', ['electron', '.'], {
      env: { ...process.env, DEVDESK_DEV_SERVER_URL: DEV_SERVER_URL },
    })
    electron.once('exit', stop)
  } catch (error) {
    console.error(`[dev] ${error.message}`)
    killAll()
    process.exit(1)
  }
}

void main()
