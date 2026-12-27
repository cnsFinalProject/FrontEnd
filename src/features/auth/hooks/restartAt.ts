// 쌓인 화면을 걷고 한 화면으로 가기(로그인, 로그아웃, 세션 끝처럼 뒤로 가면 안 되는 이동), 주인 탁유진 (4.1.3)

import { type Href, router } from 'expo-router';

import { levelsAboveInvite, stackedLevels, type RootState } from './stackedLevels';

/** 지금 이동 상태. 뿌리에 하나 있는 SessionEndWatcher 가 바뀔 때마다 적는다(훅 밖에서는 읽을 길이 없다) */
let root: RootState | undefined;

export function noteRootState(state: RootState | undefined): void {
  root = state;
}

/** levels 겹을 걷고, 남은 맨 위 화면을 href 로 바꿔 끼운다 */
function replaceAfter(levels: number, href: Href): void {
  for (let level = levels; level > 0; level -= 1) router.dismissAll();
  router.replace(href);
}

/** 세션이 끝났을 때, 로그아웃: 쌓인 화면을 모두 걷는다. 뒤로 눌러도 앞 화면이 나오지 않는다 */
export function restartAt(href: Href): void {
  replaceAfter(stackedLevels(root), href);
}

/** 로그인, 가입, 비밀번호 재설정을 마쳤을 때: 아래에 로그인 없이 여는 화면(isPublicScreen, 받은 초대 F2c 등)만 있으면 남기고 걷는다 */
export function leaveAuthTo(href: Href): void {
  replaceAfter(levelsAboveInvite(root), href);
}
