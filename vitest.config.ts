import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    // 기본은 node 다. 화면을 쓰는 시험만 파일 맨 위에서 `@vitest-environment jsdom` 으로
    // 바꾼다 — 전부 jsdom 으로 돌리면 메인 프로세스 코드가 브라우저 흉내 위에서 검증된다.
    environment: 'node',
    // 시험은 **대상 옆에** 산다. 코드가 옮겨 갈 때 시험도 같이 가야 한다.
    include: ['{src,electron,shared}/**/*.test.{ts,tsx}'],
    coverage: {
      provider: 'v8',
      // 실제 소스만 본다. 시험·타입 선언·엔트리/부트스트랩은 제외한다
      // (부트스트랩은 단위 시험 대상이 아니라 커버리지를 왜곡한다).
      include: ['src/**', 'electron/**', 'shared/**'],
      exclude: [
        '**/*.test.{ts,tsx}',
        '**/*.d.ts',
        'src/main.tsx',
        'electron/main.ts',
        // preload 를 나중에 쪼개도 이름으로 같이 모으려고 glob 이다 — 하나만 적어 두면
        // 쪼갠 쪽이 0% 로 남아 "안 짠 코드" 처럼 보인다.
        'electron/preload*.ts',
        // 빌드 설정과 산출물. 위 include 밖이지만, 루트에 파일이 늘어도 새지 않게 못을 박는다.
        '*.config.ts',
        'dist*/**',
      ],
      reporter: ['text-summary', 'text', 'html'],
    },
  },
})
