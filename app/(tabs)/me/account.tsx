// 계좌 관리, 주인 탁유진, F10b (F10a 「계좌 변경」에서 들어온다)
// 주소 값 back=1: 주계좌 없음 a0(F2a, F2b, F2c, F4f)에서 열었다는 표시. 등록을 마치면 내 정보가 아니라 열었던 화면으로 돌아간다.

import { useLocalSearchParams } from 'expo-router';

import { F10bAccount } from '@/features/me/F10bAccount';

export default function AccountScreen() {
  const { back } = useLocalSearchParams<{ back?: string }>();
  return <F10bAccount toOpener={back === '1'} />;
}
