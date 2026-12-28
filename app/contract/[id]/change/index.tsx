// 갚는 중 변경, 보내는 쪽 주소. 7a 변경 요청 보내기(4.6.1), 주인 진성민
// 무엇을 그릴지는 SendChangeRoute 가 역할과 서버 상태로 고른다(features/change/borrower). 받은 요청에 답하기는 change/review.
// 주소 값: type=SPLIT|POSTPONE(연체 화면이 고른 방법, 없으면 회차 나누기). 이름, 금액, 이유는 주소에 넣지 않는다.
// 개발 모드 목업에서만 주소 값 devState 로 피그마 상태를 연다(docs/frontend.md 「개발 모드 상황」, 약속 1091). 실제 빌드는 무시한다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { SendChangeRoute } from '@/features/change/borrower/SendChangeRoute';
import { useReceivedDevState } from '@/features/change/shared/hooks/useReceivedDevState';

export default function ChangeScreen() {
  const { id, type, devState } = useLocalSearchParams<{ id?: string; type?: string; devState?: string }>();
  const contractId = parseContractId(id);
  const mock = useReceivedDevState(contractId, devState);
  if (mock === null) return null;
  return <SendChangeRoute key={`${contractId ?? 'none'}-${mock}`} contractId={contractId} type={type === 'POSTPONE' ? 'POSTPONE' : 'SPLIT'} />;
}
