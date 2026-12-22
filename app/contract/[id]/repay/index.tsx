// 갚기, 주인 탁유진, F6a, F6g(회차 하나 앱으로 갚기), F6b(한 번에 갚기, 살아 있는 회차가 하나인 약속이면 같은 화면이 그 글로 그림). 빌려준 사람이 보는 F6e 는 contract/[id]/received
// 주소 /contract/1046/repay. 약속 번호만 주소에 있고(이름, 금액, 회차, 승인 토큰, 요청번호는 넣지 않음) 갚을 회차는 회차 목록(API-TR-03)의 payable 로 고른다.
// 개발 모드 목업에서만 주소 값 devState 로 다음 갚기 요청이 어떻게 끝날지 고른다(예: ?devState=a3, docs/frontend.md 목록). 실제 빌드는 무시한다.
// 약속 번호가 바뀌면 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { F6aRepay } from '@/features/repay/borrower/F6aRepay/F6aRepay';

export default function RepayScreen() {
  const { id, devState } = useLocalSearchParams<{ id?: string; devState?: string }>();
  const contractId = parseContractId(id);
  return <F6aRepay key={contractId ?? 'none'} contractId={contractId} devState={devState} />;
}
