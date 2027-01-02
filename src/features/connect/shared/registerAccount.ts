// 주계좌 없음(a0) 「주계좌 등록하기」의 갈 곳, F2a, F2b, F2c 가 같이 쓴다(F4f 와 같은 기준). 주인 진성민
// 내 정보가 가입을 마쳤고 주계좌가 없으면 F10b(계좌 등록 CHANGE), 그 밖은 F1c. F1c 는 가입 대기만 쓸 수 있다(API-USR-08).
// 내 정보를 못 읽었거나 주계좌가 있다고 남아 있는데 a0 이 떴으면 서버가 가입 단계가 남았다고 한 것(ONBOARDING_INCOMPLETE)이라 F1c 다.
// 하던 연결은 아래에 쌓인 채라 뒤로 오면 이어진다. 초대 번호나 아이디를 주소나 저장소에 남기지 않는다.

import { router } from 'expo-router';

import type { Me } from '@/types';

export function goRegisterAccount(me: Pick<Me, 'status' | 'primaryAccount'> | undefined): void {
  if (me?.status === 'ACTIVE' && !me.primaryAccount) router.push('/(tabs)/me/account', { withAnchor: true });
  else router.push('/(auth)/account');
}
