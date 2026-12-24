// 협상, 주인 진성민, F3a(빌리는 사람), F3b(빌려주는 사람), 끝나면 F3c, F3d, F3f
// 주소 /contract/3001/negotiate. 계약 번호만 주소에 있고(이름, 금액은 넣지 않음) 화면은 상세(API-CTR-02)로 고른다(NegotiateRoute).
// 알림함(F9a, F9b)에서 끝난 협상을 열면 ?from=inbox 가 붙어 협상 종료(내가 멈춘 약속이면 F4b, F4m)의 뒤로가 알림함으로 간다(그 밖의 값은 버림).
// 역제안 쓰는 중(F3a s4, F3b s2)은 주소가 아니라 화면 안 상태. 계약 번호가 바뀌면 화면 상태를 새로 시작한다(key).

import { useLocalSearchParams } from 'expo-router';

import { parseContractId } from '@/api/contract';
import { NegotiateRoute } from '@/features/negotiate/shared/NegotiateRoute';

export default function NegotiateScreen() {
  const { id, from } = useLocalSearchParams<{ id?: string; from?: string }>();
  const contractId = parseContractId(id);
  return <NegotiateRoute key={contractId ?? 'none'} contractId={contractId} from={from === 'inbox' ? from : undefined} />;
}
