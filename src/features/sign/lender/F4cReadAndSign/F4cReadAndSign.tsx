// F4c 원문 읽고 서명 s1, s2, s5, 피그마 「1208 프론트」 F4c 1258:4226(앞쪽 1860:2122 A3, 뒤쪽 A2), 빌려주는 사람(박도윤), 주인 진성민
// 화면은 빌리는 사람(F4h s2~s4)과 같은 shared/ReadAndSign 이고, 여기는 빌려주는 사람의 약속 취소 글만 둔다. 서명 뒤 s3, s4 는 F4cSigned.tsx.

import { ReadAndSign } from '../../shared/ReadAndSign/ReadAndSign';
import type { SignScreenProps } from '../../shared/signScreen';
import { lenderCancelCopy } from '../F4aSafetyCheck';

export function F4cReadAndSign(props: SignScreenProps) {
  return <ReadAndSign {...props} cancelCopy={lenderCancelCopy} />;
}
