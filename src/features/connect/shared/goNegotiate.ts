// 연결을 마친 화면(F2a, F2b, F2c, F2d)에서 협상(/contract/[id]/negotiate)으로, 주인 진성민
// 홈까지 돌아간 뒤 연다(약속 상세의 goDone 과 같은 방법). 연결 화면만 바꿔 열면 아래에 방식 고르기(/connect)가 남아,
// 협상이나 이어지는 서명에서 뒤로를 누르면 이미 연결된 약속을 두고 약속을 하나 더 만들 수 있다.
// 협상 화면은 그대로라 알림함, 약속 상세, 홈에서 연 협상의 뒤로는 온 곳이다.

import { router } from 'expo-router';

export function goNegotiate(contractId: number): void {
  router.dismissTo('/(tabs)/home');
  router.push({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } });
}
