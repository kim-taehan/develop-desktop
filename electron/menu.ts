import { app, Menu, type MenuItemConstructorOptions } from 'electron'

// 앱 메뉴.
//
// 설정은 macOS 가 정한 자리(앱 이름 메뉴 안, ⌘,)에 둔다 — 화면에 버튼을 두면
// 사람마다 찾는 자리가 다르지만 이 자리는 모든 앱이 같다.
//
// **기본 메뉴를 대체하는 것이므로 표준 항목을 직접 챙긴다.** 없으면 ⌘C·⌘V 가
// 그냥 안 듣는다 — 메뉴 항목이 그 단축키의 근거이기 때문이다.

export interface AppMenuHandlers {
  onSettings: () => void
  onBroadcast: () => void
}

export function buildAppMenu({ onSettings, onBroadcast }: AppMenuHandlers): void {
  const isMac = process.platform === 'darwin'

  const template: MenuItemConstructorOptions[] = [
    ...(isMac
      ? [
          {
            label: app.getName(),
            submenu: [
              { role: 'about' as const },
              { type: 'separator' as const },
              {
                label: '환경설정…',
                accelerator: 'Command+,',
                click: onSettings,
              },
              { type: 'separator' as const },
              { role: 'services' as const },
              { type: 'separator' as const },
              { role: 'hide' as const },
              { role: 'hideOthers' as const },
              { role: 'unhide' as const },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ],
          },
        ]
      : []),
    {
      label: '파일',
      submenu: [
        {
          label: '여러 프로젝트에 보내기…',
          accelerator: 'CommandOrControl+Shift+Return',
          click: onBroadcast,
        },
        { type: 'separator' as const },
        ...(isMac
          ? [{ role: 'close' as const }]
          : [
              { label: '환경설정…', accelerator: 'Control+,', click: onSettings },
              { type: 'separator' as const },
              { role: 'quit' as const },
            ]),
      ],
    },
    // 편집·보기·창은 표준 묶음을 그대로 쓴다. 우리가 항목을 고르면
    // 플랫폼마다 다른 관례를 다시 만들게 된다.
    { role: 'editMenu' },
    { role: 'viewMenu' },
    { role: 'windowMenu' },
  ]

  Menu.setApplicationMenu(Menu.buildFromTemplate(template))
}
