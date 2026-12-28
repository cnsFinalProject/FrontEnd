// F6a, F6g, F6b 갚기 알림창, 주인 탁유진. 글은 domain(repayAlertText)이 정한다.
// F6b(한 번에 갚는 약속)는 a6 마지막 줄이 「약속은 끝나지 않고 그대로예요.」이고, a10 「이미 다 갚은 약속이에요」(2316:1317, 같은 걱정 수달,
// 주 「끝난 약속 보기」 + 글자 버튼 「홈으로」)가 더 있다.
// 피그마 12.20 F6a a3 잔액 부족, a4 은행 점검, a5 앞의 갚기 처리 중, a6 돈이 돌아옴(버튼 둘), a8 같은 계좌, a9 은행 연결 안 됨(지금은 띄우는 곳 없음, #112). F6g 는 같은 글, 금액만 다름.
// 피그마에 없는 막힘(하루 이체 한도, 계좌 정지나 해지, PIN 확인 시간 지남, 금액이 다름, 상환일 전, 모르는 오류)은 공통 알림창 하나(사용자 12-21 결정).
// 머리 글(「확인」, 「예외」)은 없고, 카드 위로 걱정 수달이 고개를 내민다(피그마 a3~a9 「수달 상반신 아쉬움」 2308:1060 등, Sheet otter).
// a1, a2(PIN)는 F1i 알림창이다(갚기 모양도 수달). a7 은 알림창이 아니라 화면이다.

import { useState } from 'react';

import { repayAlertText } from '@/domain/repay';
import type { RepayAlert } from '@/domain/repayFlow';
import { Sheet } from '@/ui/Sheet';

type Props = {
  /** 떠 있는 알림창. null 이면 닫힘 */
  shown: { alert: RepayAlert; message: string | null } | null;
  /** 이번 회차 금액(원), 받는 사람 실명, 회차 이름(「2-2」) */
  amount: number;
  peerName: string | null;
  label: string;
  /** 한 번에 갚는 약속(F6b) */
  oneShot?: boolean;
  /** 주 버튼, a6 「나중에 갚기」와 a10 「홈으로」, 덮개와 뒤로 키 */
  onClose: (choice: 'primary' | 'secondary' | 'close') => void;
};

export function RepayAlertSheet({ shown, amount, peerName, label, oneShot = false, onClose }: Props) {
  // 닫히며 흐려지는 동안에도 마지막 알림창 글을 그대로 둔다(닫자마자 공통 알림창 글로 바뀌어 보이지 않게)
  const [last, setLast] = useState(shown);
  if (shown !== null && shown !== last) setLast(shown);
  const view = shown ?? last;
  const text = repayAlertText(view?.alert ?? 'common', { amount, peerName, label, message: view?.message, oneShot });
  return (
    <Sheet
      visible={shown !== null}
      tag={null}
      otter="peekSweat"
      title={text.title}
      body={text.body}
      primary={{ label: text.primary, onPress: () => onClose('primary') }}
      secondary={text.secondary ? { label: text.secondary, onPress: () => onClose('secondary') } : undefined}
      onClose={() => onClose('close')}
    />
  );
}
