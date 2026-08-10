import { app, Menu, type MenuItemConstructorOptions } from 'electron'
import { t, tf } from '../shared/i18n/messages'

// 앱 메뉴.
//
// 설정은 macOS 가 정한 자리(앱 이름 메뉴 안, ⌘,)에 둔다 — 화면에 버튼을 두면
// 사람마다 찾는 자리가 다르지만 이 자리는 모든 앱이 같다.
//
// **기본 메뉴를 대체하는 것이므로 표준 항목을 직접 챙긴다.** 없으면 ⌘C·⌘V 가
// 그냥 안 듣는다 — 메뉴 항목이 그 단축키의 근거이기 때문이다.
//
// 맨 왼쪽 메뉴의 이름은 우리가 정하지 못한다 — macOS 가 **실행 중인 번들의
// CFBundleName** 을 쓴다. 포장한 앱은 "Develop Desktop" 이지만 `npm run dev` 는
// Electron.app 으로 도는 터라 "Electron" 으로 보인다. 개발 중에만 그렇다.

export interface AppMenuHandlers {
  onSettings: () => void
  onBroadcast: () => void
  /** 「업데이트 확인…」 — 지금 한 번 보고 결과가 보이도록 설정을 연다 */
  onCheckUpdate: () => void
}

export function buildAppMenu({
  onSettings,
  onBroadcast,
  onCheckUpdate,
}: AppMenuHandlers): void {
  const isMac = process.platform === 'darwin'

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.getName(),
            // role 은 그대로 두고 **이름만** 우리가 고른 언어로 덮는다. role 의 기본
            // 이름은 프레임워크가 가진 번역, 즉 **시스템 로케일**을 따른다 — 설정에서
            // 中文 을 골라도 시스템이 영어면 「设置…」 옆에 "Hide Others" 가 선다.
            // role 을 버리고 직접 구현하면 표준 동작(단축키·서비스 목록)을 잃는다.
            submenu: [
              // 여기 뜨는 이름·버전은 main 의 setAboutPanelOptions 가 정한다
              { role: 'about' as const, label: tf('About {0}', app.getName()) },
              {
                label: t('Check for Updates…'),
                click: onCheckUpdate,
              },
              { type: 'separator' as const },
              // Ventura 부터 시스템이 「환경설정」을 「설정」으로 바꿨다 — 다른 앱과 같은 말을 쓴다
              {
                label: t('Settings…'),
                accelerator: 'Command+,',
                click: onSettings,
              },
              { type: 'separator' as const },
              { role: 'services' as const, label: t('Services') },
              { type: 'separator' as const },
              { role: 'hide' as const, label: tf('Hide {0}', app.getName()) },
              { role: 'hideOthers' as const, label: t('Hide Others') },
              { role: 'unhide' as const, label: t('Show All') },
              { type: 'separator' as const },
              { role: 'quit' as const, label: tf('Quit {0}', app.getName()) },
            ],
          },
        ]
      : []),
    {
      label: t('File'),
      submenu: [
        {
          label: t('Send to Several Projects…'),
          accelerator: 'CommandOrControl+Shift+Return',
          click: onBroadcast,
        },
        { type: 'separator' as const },
        ...(isMac
          ? [{ role: 'close' as const }]
          : [
              // 윈도우·리눅스에는 앱 이름 메뉴가 없다 — 갈 곳이 「파일」뿐이다
              { label: t('Check for Updates…'), click: onCheckUpdate },
              { label: t('Settings…'), accelerator: 'Control+,', click: onSettings },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ]),
      ],
    },
    // 편집·보기·창은 표준 묶음을 그대로 쓴다. 우리가 항목을 고르면
    // 플랫폼마다 다른 관례를 다시 만들게 된다.
    //
    // **이름만 덮는다.** 안의 항목(실행 취소·붙여넣기…)은 role 이 쥐고 있어
    // 시스템 로케일을 따른다 — 한국어 macOS 면 한국어로, 영어면 영어로 나온다.
    // 메뉴바에 「파일」 옆에 "Edit" 가 서는 것만은 막는다.
    { role: 'editMenu', label: t('Edit') },
    { role: 'viewMenu', label: t('View') },
    { role: 'windowMenu', label: t('Window') },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
