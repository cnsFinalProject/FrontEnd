// F1m 약관 원문 주소, 주인 탁유진
// 주소 값 code = 약관 종류(API-USR-03). F1b s2 약관 줄 「›」, F1c 은행 연결 동의 줄이 여기로 온다. 화면은 src/features/auth/F1mTerms.tsx.

import { useLocalSearchParams } from 'expo-router';

import { F1mTerms } from '@/features/auth/F1mTerms';

export default function TermsRoute() {
  const { code } = useLocalSearchParams<{ code?: string | string[] }>();
  const one = Array.isArray(code) ? code[0] : code;
  // code 가 바뀌면 처음 구역부터 새로 읽는다
  return <F1mTerms key={one ?? ''} code={one} />;
}
