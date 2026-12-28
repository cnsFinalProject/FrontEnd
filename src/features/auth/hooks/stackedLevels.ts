// 화면이 쌓인 스택이 몇 겹인지 세기(restartAt.ts 가 씀), 주인 탁유진. 이 파일은 node --test 로도 읽는다.

import { INVITE_SCREEN, isPublicScreen } from './entry.ts';

/** expo-router 이동 상태에서 쓰는 값만 */
type StackState = { type?: string; index?: number; routes: readonly { state?: StackState }[] };
/** useRootNavigationState 가 주는 값. 뿌리 스택(app/_layout.tsx)은 __root 한 겹 안에 있다 */
export type RootState = Omit<StackState, 'routes'> & { routes: readonly { name: string; state?: RootState }[] };

/**
 * 뿌리에서 지금 보는 화면까지 내려가며, 아래에 다른 화면이 깔린 스택의 수.
 * router.dismissAll() 은 가장 안쪽의 쌓인 스택 하나만 걷는다. 약속 상세에서 연 내 정보 안의 알림 설정처럼 두 겹이면 두 번 불러야
 * 약속 상세까지 걷힌다(한 번만 부르면 로그인 화면에서 뒤로 눌러 앞 사람의 약속이 나온다)
 */
export function stackedLevels(root: StackState | undefined): number {
  let levels = 0;
  for (let state = root; state; state = state.routes[state.index ?? 0]?.state) {
    if ((state.type ?? 'stack') === 'stack' && (state.index ?? 0) > 0) levels += 1;
  }
  return levels;
}

/**
 * 로그인 묶음을 떠날 때 걷을 겹 수. 아래에 받은 초대 F2c 가 있고 나머지도 모두 로그인 없이 연 화면이면 남기고 묶음 안만 센다.
 * 그 밖은 모두 센다. 회원 화면이 하나라도 있으면(F10d 에서 연 비밀번호 재설정) 앞사람 것일 수 있고,
 * 로그인 묶음만 있으면 로그인한 뒤 홈에서 뒤로 눌러 F1a 가 다시 나온다.
 * 남는 한계: F1a 를 보다가 초대를 열었으면 초대 아래의 F1a 도 초대와 함께 남는다
 */
export function levelsAboveInvite(root: RootState | undefined): number {
  const stack = root?.routes[0]?.state;
  const at = stack?.index ?? 0;
  const below = stack?.routes.slice(0, at).map((route) => route.name) ?? [];
  const keepInvite = below.includes(INVITE_SCREEN) && below.every(isPublicScreen);
  return stackedLevels(keepInvite ? stack?.routes[at]?.state : root);
}
