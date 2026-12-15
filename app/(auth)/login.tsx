// 시작 화면, 로그인 먼저 (12.08 새 안) · 주인: 탁유진 · F1a, F1g
// 큰 버튼은 「아이디로 로그인」 「카카오로 로그인」, 아래 글자 줄 「회원가입」.
// 카카오로 가입하는 경로는 없다(12.09 팀 확정). 연동 안 된 카카오로 로그인하면 알림창 a1 「아직 연결 안 됐어요」.
// 피그마 1208 F1a a1(「카카오로 처음 오셨네요」 · 「카카오로 가입하기」)은 12.08 저녁 안이라 화면 만들 때 a1 로 바꾼다.
// F1a 는 카카오 노랑 버튼 공통 부품(F1a, F10c 같이 씀)이 아직 없어 만들지 않았다. 그 전까지 F1g 로 가는 임시 버튼만 둔다.

import { useRouter } from 'expo-router';

import { ScreenPlaceholder } from '@/dev/ScreenPlaceholder';
import { Button } from '@/ui/Button';

export default function LoginScreen() {
  const router = useRouter();
  return (
    <ScreenPlaceholder title="F1a 시작 화면, 로그인 먼저" owner="탁유진">
      <Button label="아이디로 로그인" kind="text" onPress={() => router.push('/(auth)/login-id')} />
    </ScreenPlaceholder>
  );
}
