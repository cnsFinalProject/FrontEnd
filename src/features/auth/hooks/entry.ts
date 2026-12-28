// 첫 화면 고르기와 로그인 없이 열 수 있는 화면 목록, 주인 탁유진 (4.1.3)
// React Native 를 불러오지 않는 순수 함수라 옆의 entry.test.ts 로 검사한다.

import type { LoginKind } from '../../../lib/session.ts';

/** 앱을 켰을 때 갈 곳: 로그인 전 F1a, 가입 대기 F1c(남은 가입 단계), 가입을 마쳤으면 홈 */
export const FIRST_SCREEN = {
  none: '/(auth)/login',
  pending: '/(auth)/account',
  member: '/(tabs)/home',
} as const satisfies Record<LoginKind, string>;

/** 받은 초대 F2c 의 화면 이름. 로그인을 마쳐도 아래에 남긴다(stackedLevels.ts) */
export const INVITE_SCREEN = 'connect/open/[contractId]';

/** 로그인 없이 여는 화면: 첫 화면, 없는 주소, 로그인과 가입, 받은 초대 F2c(제 안에서 로그인시킴) */
const PUBLIC_SCREENS: ReadonlySet<string> = new Set(['index', '+not-found', '(auth)', INVITE_SCREEN]);

/**
 * 뿌리 스택의 화면 이름(route.name)으로 본다. 여기 없는 이름은 모두 막히므로, 새 회원 화면은 파일만 만들면 저절로 막힌다.
 * dev/ 는 개발용 화면(부품 갤러리)
 */
export function isPublicScreen(name: string): boolean {
  return PUBLIC_SCREENS.has(name) || name.startsWith('dev/');
}
