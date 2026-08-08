#!/bin/bash
# Develop Desktop 설치 (macOS)
#
#   curl -fsSL https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.sh | bash
#
# **main 브랜치에서 그대로 서빙된다** — 이 스크립트를 고치면 릴리스 없이 바로 반영된다.
# 그래서 main 은 늘 나갈 수 있는 상태여야 한다.
#
# 버전을 조회하지 않는다. releases/latest/download/<고정 이름> 이 늘 최신을 가리키도록
# 자산 이름에 버전을 넣지 않았다 (electron-builder.yml 의 artifactName).

set -euo pipefail

REPO="kim-taehan/develop-desktop"
NAME="Develop Desktop.app"

case "$(uname -s)" in
  Darwin) ;;
  *) echo "이 스크립트는 macOS 용입니다. Windows 는 install.ps1 을 쓰세요."; exit 1 ;;
esac

case "$(uname -m)" in
  arm64)  ASSET="DevelopDesktop-mac-arm64.zip" ;;
  x86_64) ASSET="DevelopDesktop-mac-x64.zip" ;;
  *) echo "지원하지 않는 아키텍처: $(uname -m)"; exit 1 ;;
esac

# 실행 중이면 덮어쓰지 않는다 — 돌고 있는 앱을 갈아 끼우면 그 세션이 어떻게 되는지
# 알 수 없고, 대개는 다음 실행에서 이상하게 죽는다.
if pgrep -f "/$NAME/Contents/MacOS/" >/dev/null 2>&1; then
  echo "Develop Desktop 이 실행 중입니다. 종료한 뒤 다시 실행해 주세요."
  exit 1
fi

# /Applications 는 보통 admin 그룹이 쓸 수 있다. 아니면 개인 폴더로 물러선다 —
# sudo 를 요구하면 파이프로 받은 스크립트가 비밀번호를 묻는 꼴이 된다.
DEST="/Applications"
if [ ! -w "$DEST" ]; then
  DEST="$HOME/Applications"
  mkdir -p "$DEST"
  echo "ℹ️  /Applications 에 쓸 수 없어 $DEST 에 설치합니다"
fi

TMP="$(mktemp -d)"
trap 'rm -rf "$TMP"' EXIT

echo "⬇️  내려받는 중… ($ASSET)"
curl -fL --progress-bar "https://github.com/${REPO}/releases/latest/download/${ASSET}" \
  -o "$TMP/app.zip"

echo "📦  푸는 중…"
unzip -q "$TMP/app.zip" -d "$TMP"

echo "🚚  $DEST 로 옮기는 중…"
rm -rf "${DEST:?}/$NAME"
mv "$TMP/$NAME" "$DEST/$NAME"

# 서명하지 않은 앱이라 Gatekeeper 가 막는다 ("손상되었기 때문에 열 수 없습니다").
# **절대경로로 부른다** — pyenv 등이 PATH 에 얹은 xattr 샤임은 -r 을 모른다.
/usr/bin/xattr -dr com.apple.quarantine "$DEST/$NAME" 2>/dev/null || true

echo "✅  설치했습니다 — $DEST/$NAME"
echo "    Launchpad 나 Spotlight 에서 'Develop Desktop' 을 여세요."
