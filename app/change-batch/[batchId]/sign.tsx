// 묶음의 새 차용증 여러 장에 이어서 서명하기(빌린 사람), 주인 탁유진(27번)
// 주소 /change-batch/6501/sign. 7k 의 서명 버튼과 알림함의 「서명했어요」에서 온다. 이름과 금액은 주소에 넣지 않는다.
// 개발 모드 목업에서만 주소 값 devState 로 상황을 연다(docs/frontend.md 「묶음 서명」). 실제 빌드는 무시한다.

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { BatchSign } from '@/features/helper/borrower/BatchSign/BatchSign';
import { useBatchSignDevState } from '@/features/helper/borrower/BatchSign/hooks/useBatchSignDevState';

export default function BatchSignScreen() {
  const { batchId, devState } = useLocalSearchParams<{ batchId?: string; devState?: string }>();
  // 묶음 번호도 약속 번호와 같은 모양(1 이상 정수)만 받는다
  const id = parseContractId(batchId);
  const mock = useBatchSignDevState(devState);
  if (mock === null) return null;
  return <BatchSign key={`${id ?? 'none'}-${mock}`} batchId={id} />;
}
