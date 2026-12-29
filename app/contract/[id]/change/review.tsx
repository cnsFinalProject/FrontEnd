// 받은 변경 요청에 답하기: 7m 묶음 조정 요청 받기(탁유진, 18번), 7b 받은 제안, 7e 다시 온 제안, 7h 바꿔 주기 제안, 두 사람 서명 뒤 7d 변경 완료(진성민)
// 주소 /contract/1081/change/review, 알림함과 약속 상세에서는 ?requestId= 가 붙는다. 이름, 금액, 거절 이유는 주소에 넣지 않는다.
// 무엇을 그릴지는 ReceivedChangeRoute 가 요청으로 고른다(features/change/shared).
// 개발 모드 목업에서만 주소 값 devState 로 피그마 상태를 연다(docs/frontend.md 「개발 모드 상황」). 실제 빌드는 무시한다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { useReceivedDevState } from '@/features/change/shared/hooks/useReceivedDevState';
import { ReceivedChangeRoute } from '@/features/change/shared/ReceivedChangeRoute';

export default function ChangeReviewScreen() {
  const { id, requestId, devState } = useLocalSearchParams<{ id?: string; requestId?: string; devState?: string }>();
  const contractId = parseContractId(id);
  // 요청 번호도 약속 번호와 같은 모양(1 이상 정수)만 받는다
  const changeId = parseContractId(requestId);
  const mock = useReceivedDevState(contractId, devState);
  if (mock === null) return null;
  return <ReceivedChangeRoute key={`${contractId ?? 'none'}-${changeId ?? 'open'}-${mock}`} contractId={contractId} requestId={changeId} />;
}
