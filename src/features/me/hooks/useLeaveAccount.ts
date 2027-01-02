// F10b 계좌 등록, 바꾸기를 마친 뒤의 이동. 주인 진성민(주계좌 없음 a0 마무리)
// 주계좌 없음(a0)에서 열었으면(toOpener) 그 화면으로 바로 돌아간다. 연결 F2a, F2b, F2c 와 F4f 는 하단 탭 묶음 밖이라, 그 위에 탭 묶음이
// 하나 더 쌓여 F10b 가 열린다. 그 탭 묶음을 통째로 걷는다(router.back 은 내 정보 → 홈 → 그 화면 순서로 하나씩 간다).
// 등록 저장을 기다리는 사이 그 위에 다른 화면이 열렸으면 그 화면은 남기고 이 탭 묶음만 걷는다.
// 내 정보에서 열었거나, 주소로 바로 열려 아래에 화면이 없으면 내 정보(F10a)로.

import { router, useNavigation } from 'expo-router';

export function useLeaveAccount(toOpener: boolean): () => void {
  /** 뿌리 스택에서 본 이 탭 묶음. 여기서 보낸 이동에는 이 묶음의 key 가 source 로 저절로 실린다 */
  const tabs = useNavigation('/');
  return () => {
    const stack = tabs.getState();
    // target 까지 주어야 source(이 묶음)를 걷는다. goBack() 은 target 이 없어 맨 위 화면을 걷는다(expo-router StackRouter 의 POP)
    if (toOpener && stack && tabs.canGoBack()) tabs.dispatch({ type: 'GO_BACK', target: stack.key });
    // F10a 로 돌아간다. 주소로 바로 열어 스택에 F10a 가 없으면 F10a 로 바꾼다(dismissTo)
    else router.dismissTo('/(tabs)/me');
  };
}
