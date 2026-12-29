// 7m 의 새 차용증 서명: s4b 「인증하고 서명하기」 → s4c 본인 확인 → 포트원 인증 → 서명 저장(API-CTR-22). 주인 탁유진(18번)
// 규칙은 묶음 서명과 같이 쓰는 helper/shared/hooks/usePaperSign 에 있다. 여기는 한 장만 보내고, 서명한 뒤와 막혔을 때 띄울 7m 알림창만 고른다.

import { useQueryClient } from '@tanstack/react-query';
import { useEffect, useRef } from 'react';

import type { ReceivedDialog } from '@/domain/bundleReceived';
import { acceptanceOf, isSameAcceptance, type Acceptance } from '@/domain/changeSigned';

import { renewChangePaper } from '../../../shared/hooks/useChangePaper';
import { usePaperSign, type ReadPaper } from '../../../shared/hooks/usePaperSign';
import { freshView } from './freshView';
import type { ReceivedData } from './useReceivedData';

/** 막혔을 때의 알림창. 7a, 7b 의 글(change/shared/parts/signDialogs.ts)도 쓴다 */
export type { PaperSignDialog as ChangeSignDialog } from '../../../shared/hooks/usePaperSign';

export function useChangeSign(data: ReceivedData, open: (dialog: ReceivedDialog | null) => void) {
  const { contractId, paperVersion, view, closed, unread, sending } = data;
  const client = useQueryClient();
  const sign = usePaperSign({
    contractId,
    needed: [{ contractId, version: paperVersion }],
    active: view === 'sign',
    closed,
    unread,
    sending,
    fresh: () => freshView(client, contractId, data.change.changeId, paperVersion),
    onSaved: () => open('signed'),
    onBlocked: (kind) => open(kind === 'balance' ? 'balanceSign' : 'repayingSign'),
  });

  // 원문을 읽는 사이 수락이 취소됐다가 다시 수락됨(다른 기기): 판 번호가 같아도 새 장이라 처음부터 읽는다. 본인 확인부터는 usePaperSign 이 본다.
  // 그릴 때마다 돌지만 수락이 바뀐 때 한 번만 일한다
  const accepted = acceptanceOf(data.change);
  const seen = useRef<Acceptance | null>(null);
  useEffect(() => {
    const before = seen.current;
    seen.current = view === 'sign' ? accepted : null;
    if (!before || view !== 'sign' || sign.step !== 'read' || isSameAcceptance(before, accepted)) return;
    if (paperVersion !== null) renewChangePaper(client, contractId, paperVersion);
    sign.originalChanged(true);
  });
  // 보낸 것이 끝나도 sending 은 한 번 늦게 내려간다. 그동안 「다시 시도」를 누르면 무시되므로 바쁜 것으로 둔다(7m, 7a, 7b 모두)
  return { ...sign, busy: sign.busy || sending, toVerify: (paper: Omit<ReadPaper, 'contractId' | keyof Acceptance>) => sign.toVerify([{ contractId, ...accepted, ...paper }]) };
}
