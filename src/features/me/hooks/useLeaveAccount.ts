// F10b 계좌 등록, 바꾸기를 마친 뒤의 이동. 주인 진성민(주계좌 없음 a0 마무리)
// 주계좌 없음(a0)에서 열었으면(toOpener) 그 화면으로 바로 돌아간다. 연결 F2a, F2b, F2c 와 F4f 는 하단 탭 묶음 밖이라, 그 위에 탭 묶음이
// 하나 더 쌓여 F10b 가 열린다. 그 탭 묶음을 통째로 걷는다(router.back 은 내 정보 → 홈 → 그 화면 순서로 하나씩 간다).
// 내 정보에서 열었거나, 주소로 바로 열려 아래에 화면이 없으면 내 정보(F10a)로.

import { router, useNavigation } from 'expo-router';

export function useLeaveAccount(toOpener: boolean): () => void {
  /** 뿌리 스택에서 이 탭 묶음의 자리. goBack 이면 이 묶음이 걷힌다 */
  const tabs = useNavigation('/');
  return () => {
    if (toOpener && tabs.canGoBack()) tabs.goBack();
    // F10a 로 돌아간다. 주소로 바로 열어 스택에 F10a 가 없으면 F10a 로 바꾼다(dismissTo)
    else router.dismissTo('/(tabs)/me');
  };
}
