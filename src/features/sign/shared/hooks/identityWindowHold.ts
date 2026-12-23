// 서명 화면이 연 본인인증 창을 그 화면이 사라질 때 닫기, 주인 진성민
// 창 자리(TestIdentityWindow, PortOneIdentityWindow)는 app/_layout.tsx 뿌리에 있어 주소가 바뀔 때만 창을 닫는다.
// 같은 주소에서 서명 화면이 다른 화면으로 바뀌면(인증 중 다시 읽은 상세가 NOT_PARTY, CONTRACT_NOT_FOUND 라 「약속을 찾을 수 없어요」 등)
// 창이 남고, 마쳐도 결과를 받을 화면이 없다(PR #79 코드래빗). 그래서 창을 연 바로 뒤 그 창 번호를 잡아 두고, 화면이 사라질 때 그 창만 취소로 닫는다.
// 그사이 다른 화면이 새 창을 열었으면(번호가 바뀜) 건드리지 않는다.
// 웹 PC 의 포트원 창(@portone/browser-sdk 가 띄움)은 이 저장소 밖이라 닫지 못한다. 마쳐도 결과는 버려지고 서명은 보내지 않는다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { finishPortOneWindow, getPortOneWindow } from '../../../../lib/portoneWindow.ts';
import { closeTestIdentityWindow, getTestIdentityOpenId } from '../../../../lib/testIdentity.ts';

/**
 * startIdentityVerification() 을 부른 바로 뒤(창은 부르는 그 자리에서 열린다) 부른다.
 * 돌려받은 함수를 부르면, 그때까지 같은 창이 열려 있을 때만 취소로 닫는다
 */
export function holdIdentityWindow(): () => void {
  const testId = getTestIdentityOpenId();
  const portOneKey = getPortOneWindow()?.key;
  return () => {
    if (testId !== 0 && getTestIdentityOpenId() === testId) closeTestIdentityWindow(false);
    if (portOneKey !== undefined) finishPortOneWindow({ kind: 'cancel' }, portOneKey, { kind: 'cancel', by: 'path' });
  };
}
