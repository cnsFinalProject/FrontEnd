// 연결을 마친 화면(F2a, F2b, F2c, F2d)에서 협상(/contract/[id]/negotiate)이나 약속 상세(/contract/[id])로, 주인 진성민
// 홈까지 돌아간 뒤 연다(약속 상세의 goDone 과 같은 방법). 연결 화면만 바꿔 열면 아래에 방식 고르기(/connect)가 남아,
// 협상이나 이어지는 서명에서 뒤로를 누르면 이미 연결된 약속을 두고 약속을 하나 더 만들 수 있다.
// 협상 화면은 그대로라 알림함, 약속 상세, 홈에서 연 협상의 뒤로는 온 곳이다.

import { router } from 'expo-router';

const toHome = () => router.dismissTo('/(tabs)/home');

/** goHome: 홈까지 돌아가는 방법. F2c 는 그 화면에서 로그인했으면 아래에 남은 로그인 화면까지 비운다(F2cOpenInvite) */
export function goNegotiate(contractId: number, goHome: () => void = toHome): void {
  goHome();
  router.push({ pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } });
}

/** 연결 화면을 보는 사이 이미 협상을 지난 약속(서명 중, 끝남 등). 약속 상세가 그 단계 화면으로 보낸다 */
export function goContract(contractId: number, goHome: () => void = toHome): void {
  goHome();
  router.push({ pathname: '/contract/[id]', params: { id: String(contractId) } });
}
