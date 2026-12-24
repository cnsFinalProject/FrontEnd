// 화면이 쌓인 스택이 몇 겹인지 세기(SessionEndWatcher 가 씀), 주인 탁유진. 이 파일은 node --test 로도 읽는다.

/** expo-router 이동 상태에서 쓰는 값만 */
type StackState = { type?: string; index?: number; routes: readonly { state?: StackState }[] };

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
