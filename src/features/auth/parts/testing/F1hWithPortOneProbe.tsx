// F1h 계정 찾기 화면과 휴대폰 앱 포트원 창 자리를 같이 그리는 시험용 부품(테스트 전용, 앱이 불러오지 않음). 주인 탁유진
// 앱에서는 창 자리가 app/(auth)/_layout.tsx 에 있고 화면은 그 안 Stack 에 있다. 시험은 둘을 나란히 그려 「본인인증 하기」부터 끝까지 본다.

import { F1hFindAccount } from '../../F1hFindAccount/F1hFindAccount';
import { PortOneIdentityWindow } from '../PortOneIdentityWindow';

export function F1hWithPortOneProbe() {
  return (
    <>
      <F1hFindAccount />
      <PortOneIdentityWindow />
    </>
  );
}
