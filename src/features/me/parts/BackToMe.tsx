// 내 정보(F10a)로 돌아가는 글자 버튼, 주인 탁유진
// 내 정보 아래 자리 표시 화면(F10d, F10f, F10g, F10h, F9d)은 하단 탭이 숨고(ui/tabBarVisibility.ts) 위 헤더도 없어
// 브라우저 뒤로나 기기 몸짓 없이는 돌아갈 길이 없다. 그 화면을 만들기 전까지 자리 표시 안에 이 버튼을 둔다.

import { router } from 'expo-router';

import { Button } from '@/ui/Button';

export function BackToMe() {
  return <Button kind="text" label="내 정보로 돌아가기" onPress={() => router.dismissTo('/(tabs)/me')} />;
}
