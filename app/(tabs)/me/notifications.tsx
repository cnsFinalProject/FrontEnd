// 알림 설정 F10h 주소, 주인 탁유진. 화면은 src/features/me/F10hNotifications.tsx
// 주소 값 contractId = 들어온 약속 상세(F5c)의 약속 번호. 뒤로 가면 그 상세로 간다. 없으면 내 정보(F10a)로.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F10hNotifications } from '@/features/me/F10hNotifications';

export default function NotificationsRoute() {
  const { contractId } = useLocalSearchParams<{ contractId?: string | string[] }>();
  return <F10hNotifications contractId={parseContractId(contractId)} />;
}
