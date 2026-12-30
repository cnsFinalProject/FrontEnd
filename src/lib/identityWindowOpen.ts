// 본인인증 창(포트원 창이나 테스트 인증 창)이 지금 열려 있는지, 주인 탁유진
// 안드로이드는 이 창이 따로 뜬 창(Modal)이 아니라 앱 화면 위를 덮는 View 다(IdentityWindowFrame). 그래서 뒤로 키를 아래 화면과 같은 줄에서 듣는다.
// 뒤로 키는 나중에 들은 쪽이 먼저 받는데, 창이 떠 있는 동안 다시 그려지며 다시 듣는 화면(F1b, F1j, 원문 읽고 서명)은 창보다 먼저 받을 수 있다.
// 그런 화면은 뒤로 키를 받으면 이 값을 먼저 보고, 열려 있으면 false 를 돌려주어 창에 넘긴다(창이 취소로 닫힘).
// iOS 와 웹에는 안드로이드 뒤로 키가 없어 아무것도 달라지지 않는다.

import { getPortOneWindow, subscribePortOneWindow } from './portoneWindow';
import { getTestIdentityOpenId, subscribeTestIdentity } from './testIdentity';

export function isIdentityWindowOpen(): boolean {
  return getPortOneWindow() !== null || getTestIdentityOpenId() !== 0;
}

/** 두 창 가운데 하나라도 열리거나 닫히면 알린다(useSyncExternalStore) */
export function subscribeIdentityWindow(listener: () => void): () => void {
  const stops = [subscribePortOneWindow(listener), subscribeTestIdentity(listener)];
  return () => stops.forEach((stop) => stop());
}
