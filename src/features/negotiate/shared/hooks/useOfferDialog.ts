// 확인 알림창(합의, 거절, 거두기, 연결 끊기, 다 씀)을 연 때의 제안에 묶는다, F3a, F3b 가 같이 쓴다. 주인 진성민
// 열어 둔 사이 제안이나 version, 구역이 바뀌거나 협상이 끝나면 저절로 닫힌다(dialogStillValid). 닫힌 창은 다음 제안에서 다시 열리지 않는다.

import { useState } from 'react';

import { dialogStillValid, type DialogTarget } from './negotiateFlowRules';

/** hidden = 실패, 못 읽음 알림창이 떠 있는 동안 물러남(창 두 개를 겹쳐 띄우지 않음) */
export function useOfferDialog<Kind extends string>(current: DialogTarget | null, hidden: boolean) {
  const [opened, setOpened] = useState<{ kind: Kind; target: DialogTarget } | null>(null);
  const valid = opened !== null && !hidden && dialogStillValid(opened.target, current) ? opened : null;
  return {
    kind: valid?.kind ?? null,
    /** 연 때 본 제안. 닫혀 있으면 null */
    target: valid?.target ?? null,
    open: (kind: Kind) => setOpened(current ? { kind, target: current } : null),
    close: () => setOpened(null),
  };
}
