import { app, net } from 'electron'
import {
  RELEASE_REPO,
  assetNameFor,
  latestAssetUrl,
  releasesPageUrl,
} from '../../shared/update/release'
import { isNewer } from '../../shared/update/version'
import type { UpdateFound } from '../../shared/ipc/types'
import { t, tf } from '../../shared/i18n/messages'

// GitHub Releases 를 한 번 조회한다.
//
// **global fetch 가 아니라 electron 의 net.fetch 를 쓴다.** 회사 프록시와 사내 CA 를
// Chromium 의 네트워크 스택은 이미 알고 있지만 Node 의 fetch 는 모른다 — 사내 망에서
// 인증서 오류로 조용히 실패하는 것이 이 차이다.
//
// 던지지 않고 사유를 돌려준다. 업데이트 확인이 안 됐다고 앱이 흔들릴 이유가 없다.

const TIMEOUT_MS = 10_000

export type CheckResult = { ok: true; found: UpdateFound | null } | { ok: false; reason: string }

export async function checkForUpdate(current: string): Promise<CheckResult> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS)

  try {
    const response = await net.fetch(
      `https://api.github.com/repos/${RELEASE_REPO}/releases/latest`,
      {
        signal: controller.signal,
        headers: {
          Accept: 'application/vnd.github+json',
          'User-Agent': `develop-desktop/${current}`,
        },
      },
    )
    // 릴리스가 하나도 없으면 404 다. 실패가 아니라 **더 새 것이 없다**는 뜻이므로
    // 그렇게 읽는다 — 첫 릴리스 전까지 모든 사용자가 붉은 사유를 보게 된다.
    if (response.status === 404) return { ok: true, found: null }
    if (!response.ok) return { ok: false, reason: tf('GitHub responded {0}', response.status) }

    const body = (await response.json()) as { tag_name?: unknown; html_url?: unknown }
    const tag = typeof body.tag_name === 'string' ? body.tag_name : null
    if (tag === null) return { ok: false, reason: t('Could not read the release info') }

    const version = tag.replace(/^v/i, '')
    if (!isNewer(version, current)) return { ok: true, found: null }

    const name = assetNameFor(process.platform, effectiveArch())
    return {
      ok: true,
      found: {
        version,
        assetUrl: name === null ? null : latestAssetUrl(name),
        notesUrl: typeof body.html_url === 'string' ? body.html_url : releasesPageUrl(),
      },
    }
  } catch (error) {
    if (controller.signal.aborted) return { ok: false, reason: t('Timed out') }
    return { ok: false, reason: error instanceof Error ? error.message : String(error) }
  } finally {
    clearTimeout(timer)
  }
}

/**
 * Rosetta 로 도는 x64 빌드는 `process.arch` 가 'x64' 다.
 *
 * 그대로 믿으면 Apple Silicon 기계에 **영원히 x64 판을 권하게 된다** — 한 번
 * x64 를 깔면 스스로는 절대 arm64 로 못 넘어온다.
 */
function effectiveArch(): string {
  if (process.platform === 'darwin' && app.runningUnderARM64Translation) return 'arm64'
  return process.arch
}
