# Develop Desktop 설치 (Windows x64)
#
#   irm https://raw.githubusercontent.com/kim-taehan/develop-desktop/main/install.ps1 | iex
#
# 설치기는 NSIS oneClick 이라 관리자 권한을 묻지 않는다 (사용자 폴더에 깐다).
# 서명하지 않았으므로 브라우저로 직접 받으면 SmartScreen 이 한 번 막는다 —
# 이 스크립트는 그 화면을 거치지 않는다.

$ErrorActionPreference = 'Stop'

$asset = 'DevelopDesktop-Setup-x64.exe'
$url = "https://github.com/kim-taehan/develop-desktop/releases/latest/download/$asset"
$out = Join-Path $env:TEMP $asset

if ([Environment]::Is64BitOperatingSystem -eq $false) {
  throw '64비트 Windows 만 지원합니다.'
}

Write-Host "⬇️  내려받는 중… ($asset)"
Invoke-WebRequest -Uri $url -OutFile $out

Write-Host '📦  설치 중…'
# /S = NSIS 무인 설치
Start-Process -FilePath $out -ArgumentList '/S' -Wait

Remove-Item $out -ErrorAction SilentlyContinue

Write-Host '✅  설치했습니다 — 시작 메뉴에서 Develop Desktop 을 여세요.'
