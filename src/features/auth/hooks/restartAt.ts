// 쌓인 화면을 걷고 한 화면으로 가기(로그인, 로그아웃, 세션 끝처럼 뒤로 가면 안 되는 이동), 주인 탁유진 (4.1.3)

import { type Href, router } from 'expo-router';

import { takeReturn } from './returnPath';
import { levelsAboveInvite, stackedLevels, type RootState } from './stackedLevels';

/** 지금 이동 상태. 뿌리에 하나 있는 SessionEndWatcher 가 바뀔 때마다 적는다(훅 밖에서는 읽을 길이 없다) */
let root: RootState | undefined;

export function noteRootState(state: RootState | undefined): void {
  root = state;
}

/** levels 겹을 걷고, 남은 맨 위 화면을 href 로 바꿔 끼운다 */
function replaceAfter(levels: number, href: Href, options?: { withAnchor: true }): void {
  for (let level = levels; level > 0; level -= 1) router.dismissAll();
  router.replace(href, options);
}

/** 세션이 끝났을 때, 로그아웃: 쌓인 화면을 모두 걷는다. 뒤로 눌러도 앞 화면이 나오지 않는다 */
export function restartAt(href: Href): void {
  replaceAfter(stackedLevels(root), href);
}

/** 로그인, 가입, 비밀번호 재설정을 마쳤을 때: 받은 초대 F2c 위에서 연 것이면 초대는 남기고, 아니면 모두 걷는다(levelsAboveInvite) */
export function leaveAuthTo(href: Href): void {
  replaceAfter(levelsAboveInvite(root), href);
}

/**
 * 로그인(F1g, 카카오 F1a)을 마쳤을 때: 문이 막았던 화면이 있으면 그 화면으로, 없으면 next 로(returnPath.ts). 뒤로는 로그인이 아니라 홈이다.
 * - 하단 탭 묶음의 화면: 그 탭으로 바꿔 끼운다. 탭의 뒤로는 늘 첫 탭인 홈이고, 내 정보 아래 화면은 withAnchor 로 내 정보를 깔아 준다(features/me/meAnchor.test.ts)
 * - 그 밖: 홈을 깔고 그 위에 연다
 * 가입 대기 계정이면 남은 가입(F1c)이 먼저이고 기억은 버린다
 */
export function leaveLoginTo(next: '/(auth)/account' | '/(tabs)/home'): void {
  const back = takeReturn();
  if (!back || next !== '/(tabs)/home') return leaveAuthTo(next);
  const href = back as Href;
  if (back.pathname.startsWith('/(tabs)/')) return replaceAfter(levelsAboveInvite(root), href, { withAnchor: true });
  leaveAuthTo(next);
  router.push(href);
}
