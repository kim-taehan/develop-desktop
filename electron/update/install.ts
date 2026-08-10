import { spawn } from 'node:child_process'
import { chmodSync, mkdirSync, writeFileSync } from 'node:fs'
import { access, constants } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { app } from 'electron'
import type { UpdateFound, UpdateInstallState } from '../../shared/ipc/types'
import { stageUpdate } from './download'
import { bundleRootOf, replaceScript, type ReplacePlan } from './replace'
import { t, tf } from '../../shared/i18n/messages'

// 받아서 갈아 끼우기.
//
// **누르지 않으면 아무 일도 일어나지 않는다.** 자동으로 받지도, 자동으로 설치하지도
// 않는다 — 서명이 없는 앱을 우리가 조용히 바꿔치기하면 무엇이 도는지 아무도 모르게 된다.
// 사용자가 「내려받아 설치」를 누른 뒤의 길만 여기가 맡는다.
//
// 교체 시점은 사용자가 고른다. 이 앱은 터미널 세션을 물고 있어서 종료가 곧 세션 유실이다.

export class UpdateInstaller {
  #phase: UpdateInstallState['phase'] = 'idle'
  #percent = -1
  #error: string | null = null
  /** 받고 있거나 받아 둔 버전 */
  #version: string | null = null
  /** 받아서 검증까지 끝난 교체 계획. ready 인 동안만 있다. */
  #plan: ReplacePlan | null = null
  /** 헬퍼를 이미 띄웠는지 — 「지금 재시작」이 부른 종료가 before-quit 에서 또 띄우지 않게 */
  #launched = false

  constructor(private readonly onChange: () => void) {}

  state(): UpdateInstallState {
    return {
      installable: installable(),
      phase: this.#phase,
      version: this.#version,
      percent: this.#percent,
      error: this.#error,
    }
  }

  /** 받아서 설치 준비까지. 끝나면 ready 가 되고, 교체는 restart() 나 종료가 한다. */
  async start(found: UpdateFound): Promise<void> {
    // 받는 중이거나 이미 받아 둔 것이 있으면 다시 받지 않는다
    if (this.#phase === 'downloading' || this.#phase === 'ready') return

    this.#error = null
    this.#percent = -1
    this.#version = found.version
    this.#set('downloading')

    try {
      if (found.assetUrl === null) throw new Error(t('No installer matches this machine'))
      const target = await this.#target()
      const stage = join(app.getPath('userData'), 'update', found.version)
      const staged = await stageUpdate({
        url: found.assetUrl,
        version: found.version,
        stage,
        onPercent: (percent) => {
          this.#percent = percent
          this.onChange()
        },
      })
      this.#plan = { pid: process.pid, staged, target, stage, relaunch: false }
      this.#set('ready')
    } catch (error) {
      this.#error = error instanceof Error ? error.message : String(error)
      this.#plan = null
      this.#set('failed')
    }
  }

  /** 「지금 재시작」 — 헬퍼를 띄우고 물러난다. 교체는 이 프로세스가 사라진 뒤에 일어난다. */
  restart(): void {
    if (this.#plan === null) return
    this.#launch({ ...this.#plan, relaunch: true })
    app.quit()
  }

  /**
   * 「나중에」를 고른 뒤의 종료. 받아 둔 것이 있으면 조용히 갈아 끼우고 **띄우지는 않는다** —
   * 사용자가 끄기로 한 것이지 다시 켜기로 한 것이 아니다.
   */
  onQuit(): void {
    if (this.#plan === null) return
    this.#launch(this.#plan)
  }

  /** 지금 도는 .app 자리. 여기에 쓸 수 없으면 시작하지 않는다 — 다 받은 뒤에 막히면 헛수고다. */
  async #target(): Promise<string> {
    if (!installable()) throw new Error(t('This app cannot install itself'))

    const root = bundleRootOf(app.getPath('exe'))
    if (root === null) throw new Error(t('Could not find where the app lives'))

    try {
      // 교체는 .app 을 통째로 옮기는 일이라 권한이 필요한 곳은 그 **상위** 폴더다
      await access(dirname(root), constants.W_OK)
    } catch {
      // sudo 를 묻지 않는다 — install.sh 가 /Applications 에 못 쓰면 물러서는 것과 같은 태도다
      throw new Error(tf('Cannot write to {0}', dirname(root)))
    }
    return root
  }

  /**
   * 교체 스크립트를 남기고 분리해 띄운다.
   *
   * 동기로 쓴다 — before-quit 은 기다려 주지 않는다. 스크립트는 stage 밖에 둔다:
   * 스크립트가 마지막에 stage 를 지우기 때문이다.
   */
  #launch(plan: ReplacePlan): void {
    if (this.#launched) return
    this.#launched = true

    const script = join(app.getPath('userData'), 'update', 'replace.sh')
    mkdirSync(dirname(script), { recursive: true })
    writeFileSync(script, replaceScript(plan), 'utf8')
    chmodSync(script, 0o755)

    // detached — 우리가 죽은 뒤에도 살아 있어야 한다. 그게 이 스크립트의 존재 이유다.
    spawn('/bin/bash', [script], { detached: true, stdio: 'ignore' }).unref()
  }

  #set(phase: UpdateInstallState['phase']): void {
    this.#phase = phase
    this.onChange()
  }
}

/** macOS 포장판만. Windows 는 NSIS 설치 프로그램이 스스로 종료·교체하므로 이 길이 필요 없다. */
function installable(): boolean {
  return process.platform === 'darwin' && app.isPackaged
}
