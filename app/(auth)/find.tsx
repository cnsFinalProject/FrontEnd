// F1h 계정 찾기 주소, 주인 탁유진
// F1a, F1g 의 「아이디 찾기」, 「비밀번호 재설정」, F1b a4, F10d(로그인한 채, from=change)에서 온다(F1k 없음, 12.17 결정).
// again 은 F1h 이어서 a2 에서 돌아올 때 붙는다. 바뀌면 찾은 결과를 비우고 s1 본인인증부터 새로 그린다.

import { useLocalSearchParams } from 'expo-router';

import { F1hFindAccount } from '@/features/auth/F1hFindAccount/F1hFindAccount';

export default function FindAccountRoute() {
  const { again } = useLocalSearchParams<{ again?: string }>();
  return <F1hFindAccount key={again ?? 'first'} />;
}
