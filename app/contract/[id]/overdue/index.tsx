// 연체, 주인: 탁유진, F8b 연체 안내(빌린 사람), F8d 사정 알림 받기(빌려준 사람). 들어오는 길은 약속 상세의 연체 타일(F5c 「어떻게 할까요? ›」, F5a 「보기 ›」)
// 개발 모드 목업에서는 ?devState= 로 상황을 고른다(docs/frontend.md 「연체 화면(F8b, F8d) 기준」).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { OverdueScreen } from '@/features/overdue/OverdueScreen';

export default function OverdueRoute() {
  const { id, devState } = useLocalSearchParams<{ id?: string; devState?: string }>();
  const contractId = parseContractId(id);
  return <OverdueScreen key={contractId ?? 'none'} contractId={contractId} devState={__DEV__ ? devState : undefined} />;
}
