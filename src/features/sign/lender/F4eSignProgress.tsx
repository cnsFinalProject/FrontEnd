// F4e 서명 진행(비대면 계약), 피그마 「1208 프론트」 F4e 1258:4534(긴 화면 1258:31631), 빌려주는 사람(박도윤), 주인 진성민
// F4c 에서 서명을 저장한 뒤 들어온다. 판과 흐름은 대면 계약(F4c s3, s4, F4cSigned)과 같고 앱바 제목과 a1 글만 다르다.
// SignRoute 가 상세로 고른다: 내 서명만 있으면(WAIT_PEER_SIGN) s1 상대 서명 기다림, 이 화면을 보는 동안 상대가 서명하면(CONCLUDED) s2 차용증을 만들었어요.
// s1 「홈에서 기다리기」 → 홈, 「약속 취소」 → a1(1258:31741) → API-CTR-19 QUIT. s2 「30만 원 보내러 가기」 → /contract/[id]/fund(F4f, 4.4.5).
// 취소를 누르는 사이 상대가 서명했으면 취소되지 않고 s2 가 뜨므로, 왜 취소되지 않았는지 토스트로 알린다.

import { toast } from '@/ui/toast';

import { cancelAfterSignCopy } from '../shared/parts/SignDialogs';
import type { SignScreenProps } from '../shared/signScreen';
import { F4cSigned } from './F4cReadAndSign/F4cSigned';

const tooLate = () => toast('약속을 취소하지 못했어요', { sub: '취소하기 전에 상대가 서명했어요' });

export function F4eSignProgress(props: SignScreenProps & { phase: 'wait' | 'done' }) {
  return <F4cSigned {...props} title="서명 진행" cancelCopy={cancelAfterSignCopy} onQuitTooLate={tooLate} />;
}
