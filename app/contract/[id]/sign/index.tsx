// 서명, 주인 진성민, 빌려주는 사람 F4a(안전 확인), F4b(안전 확인 멈춤), F4c(원문 읽고 서명, 대면 계약의 상대 기다림과 체결), 빌리는 사람 F4h(안전 확인부터 상대 서명 기다림까지).
// 비대면 계약의 빌려주는 사람 서명 뒤 F4e 는 아직 자리 표시, F4m 은 만들기 전까지 F4b 화면이 대신한다
// 주소 /contract/4001/sign(빌려주는 사람), /contract/4011/sign(빌리는 사람). 계약 번호만 주소에 있고(이름, 금액, 답은 넣지 않음) 화면은 상세(API-CTR-02)로 고른다(SignRoute).
// F4n 차용증 보기(갚는 중 새 차용증이면 7n)는 sign/document 주소로 따로 만든다. 계약 번호가 바뀌면 화면 상태를 새로 시작한다(key).
// F4h s6 상대 서명 기다림(빌린 사람, 피그마 1208): 「홈에서 기다리기」 → /(tabs)/home, 「약속 취소」 → 알림창 a2,
//   상대가 서명하면 「도윤님이 서명했어요」 띠 + 버튼 「바로 보기」 뒤 자동 → /contract/[id]/fund (F4i s1)

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { SignRoute } from '@/features/sign/shared/SignRoute';

export default function SignScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const contractId = parseContractId(id);
  return <SignRoute key={contractId ?? 'none'} contractId={contractId} />;
}
