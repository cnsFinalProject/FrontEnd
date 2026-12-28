// 7f 조건 바꿔 주기 요청(피그마 1208 프론트 12.16): 나눠 받기나 날짜 미뤄 주기를 골라(s1) 확인하고 보낸다(s2). 빌려준 사람 화면, 주인 진성민(4.6.6)
// 고치기, 확인, 보내기의 규칙은 7a 와 같아(F-CTR-26 두 사람 같은 규칙) 그 화면을 그대로 쓰고, 글만 약속의 내 역할로 고른다.
// 보내면 토스트로 알리고 약속 상세로 간다. 보낸 뒤의 답 기다림, 거두기, 거절 결과, 서명은 7p(R7pLenderChange)가 맡는다. 거절된 뒤 고쳐서 다시 보낼 때도 이 화면이다(from).

import { useCallback, type ComponentProps } from 'react';

import { formatDeadline, parseDeadline } from '@/domain/remaining';
import type { ChangeRequest } from '@/types';
import { toast } from '@/ui/toast';

import { R7aSendRequest } from '../borrower/R7aSendRequest/R7aSendRequest';

type Props = Omit<ComponentProps<typeof R7aSendRequest>, 'onSent'> & { /** 「하린님」 */ call: string };

export function R7fOffer({ call, onLeave, ...rest }: Props) {
  // 응답을 잃었다가 저장된 것을 본 때는 이 함수가 바뀔 때마다 다시 불린다. 같은 함수로 둬야 토스트가 한 번이다
  const sent = useCallback((change: ChangeRequest) => {
    const until = parseDeadline(change.expiresAt);
    toast(`${call}께 보냈어요`, { sub: until === null ? '답을 기다려요' : `${formatDeadline(until)}까지 답을 기다려요` });
    onLeave();
  }, [call, onLeave]);
  return <R7aSendRequest {...rest} onSent={sent} onLeave={onLeave} />;
}
