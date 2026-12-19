// F3b 알림창 a1~a10, 피그마 1208 프론트 F3b 1258:3497 (a1 1258:29308 … a8 1258:30096, a9 1650:440, a10 1650:596), 빌려주는 사람, 주인 진성민
// 머리 글은 피그마대로: a1 「협상 횟수」, a2~a5 「확인」, a6 「되돌리기」, a7 없음, a8 「협상 종료」, a9 「내용 바뀜」, a10 「합의 안 됨」. 캐릭터 없음.
// 피그마와 다르게 한 곳: a4 끝 문장 「협상 2/5를 써요」 → 「지금 역제안이 N번 남았어요」(12.17 결정 1, 서버 값 그대로).
// 역제안을 보냈는데 5번 넘김은 F3b 에 그림이 없어 F3f N2 글(「역제안을 더 보낼 수 없어요」)을 쓴다.

import { moneyText } from '@/domain/money';
import type { OfferTerms } from '@/types';
import { Sheet } from '@/ui/Sheet';

import { sendCounterBody, sumMismatchBody } from '../../shared/hooks/negotiateText';
import { RELOAD_FAILED_BODY } from '../../shared/parts/UnreadNotice';

type DialogProps = { visible: boolean; onClose: () => void };

/** a1 역제안을 5번 다 썼어요(남은 수 0). 합의하거나 거절만 */
export function A1CounterUsedUp({ visible, onClose, onAgree, onReject }: DialogProps & { onAgree: () => void; onReject: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag="협상 횟수"
      title="역제안을 5번 다 썼어요"
      body={'이제 이 조건에 합의하거나\n거절만 할 수 있어요.'}
      primary={{ label: '이 조건으로 합의', onPress: onAgree }}
      secondary={{ label: '거절하기', onPress: onReject }}
      onClose={onClose}
    />
  );
}

/** a2 이 조건으로 합의할까요 → API-CTR-18 */
export function A2Agree({ visible, onClose, onAgree, busy }: DialogProps & { onAgree: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      title="이 조건으로 합의할까요?"
      body="합의하면 이 조건으로 차용증 원문이 만들어지고, 두 분 모두 서명으로 넘어가요."
      primary={{ label: '합의', onPress: onAgree, busy }}
      secondary={{ label: '다시 볼게요', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/**
 * a3 거절하면 협상이 끝나요. 「조건을 고쳐 보낼래요」 = 역제안 쓰기, 「거절하고 끝내기」 → API-CTR-19 REJECTED(처리 중 표시는 이 버튼에).
 * 남은 역제안이 0 이면(canRewrite false) 「조건을 고쳐 보낼래요」를 빼고 「거절하고 끝내기」를 주 버튼으로(a1 ↔ a3 을 돌지 않게)
 */
export function A3Reject({
  visible,
  onClose,
  onRewrite,
  onReject,
  canRewrite,
  busy,
}: DialogProps & { onRewrite: () => void; onReject: () => void; canRewrite: boolean; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      title="거절하면 협상이 끝나요"
      body="차용증은 만들어지지 않아요."
      primary={canRewrite ? { label: '조건을 고쳐 보낼래요', onPress: onRewrite } : { label: '거절하고 끝내기', onPress: onReject, busy }}
      secondary={canRewrite ? { label: '거절하고 끝내기', onPress: onReject, busy } : { label: '다시 볼게요', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a4 이 역제안을 보낼까요 → API-CTR-15 */
export function A4CounterConfirm({
  visible,
  onClose,
  onSend,
  terms,
  counterRemaining,
  today,
  busy,
}: DialogProps & { onSend: () => void; terms: OfferTerms | null; counterRemaining: number | null | undefined; today: string; busy: boolean }) {
  return (
    <Sheet
      visible={visible && terms !== null}
      title="이 역제안을 보낼까요?"
      body={terms ? sendCounterBody(terms, counterRemaining, today) : ''}
      primary={{ label: '보내기', onPress: onSend, busy }}
      secondary={{ label: '다시 볼게요', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a5 「모르는 사람이에요」 연결을 끊을까요 → API-CTR-19 PEER_DENIED */
export function A5Disconnect({ visible, onClose, onDisconnect, busy }: DialogProps & { onDisconnect: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      title="연결을 끊을까요?"
      body="끊으면 협상이 끝나요."
      primary={{ label: '연결 끊기', onPress: onDisconnect, busy }}
      secondary={{ label: '취소', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a6 보낸 역제안을 거둘까요 → API-CTR-16 */
export function A6Withdraw({ visible, onClose, onWithdraw, peerCall, busy }: DialogProps & { onWithdraw: () => void; peerCall: string; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tag="되돌리기"
      title="보낸 역제안을 거둘까요?"
      body={`${peerCall}님이 아직 답하지 않았어요. 거두면 다시 쓸 수 있어요.`}
      primary={{ label: '거두기', onPress: onWithdraw, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a7 합계가 안 맞음. 「초기화」는 똑같이 다시 나누기 */
export function A7SumMismatch({ visible, onClose, onReset, sum, amount }: DialogProps & { onReset: () => void; sum: number; amount: number }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title={`합계가 ${moneyText(amount)}이 되게\n맞춰 주세요`}
      body={sumMismatchBody(sum, amount, '빌려줄 돈')}
      primary={{ label: '금액 고치기', onPress: onClose }}
      secondary={{ label: '초기화', onPress: onReset }}
      onClose={onClose}
    />
  );
}

/** a8 협상이 끝났어요(보는 도중 끝남) */
export function A8Ended({ visible, onShow, onHome }: { visible: boolean; onShow: () => void; onHome: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag="협상 종료"
      title="협상이 끝났어요"
      body="약속은 맺지 않았고 오간 돈도 없어요."
      primary={{ label: '끝난 이유 보기', onPress: onShow }}
      secondary={{ label: '홈으로', onPress: onHome }}
      onClose={onShow}
    />
  );
}

/** a9 내용이 바뀌었어요(409) → 다시 불러오기(읽는 동안 처리 중, 못 읽으면 본문을 바꾸고 다시 누르게) */
export function A9Changed({
  visible,
  onReload,
  onHome,
  peerCall,
  busy,
  failed,
}: {
  visible: boolean;
  onReload: () => void;
  onHome: () => void;
  peerCall: string;
  busy: boolean;
  failed: boolean;
}) {
  return (
    <Sheet
      visible={visible}
      tag="내용 바뀜"
      title="내용이 바뀌었어요"
      body={failed ? RELOAD_FAILED_BODY : `그사이 ${peerCall}님이 먼저 움직였어요.\n최신 내용을 다시 불러올게요.`}
      primary={{ label: '다시 불러오기', onPress: onReload, busy }}
      // 세션 만료처럼 다시 읽기가 계속 실패하면 나갈 길을 둔다. 처음 모습은 피그마 그대로 버튼 하나
      secondary={failed ? { label: '홈으로', onPress: onHome } : undefined}
      onClose={onReload}
    />
  );
}

/** a10 지금 합의를 마치지 못했어요(503) → 다시 합의 / 닫기 */
export function A10AgreeFailed({ visible, onClose, onRetry, busy }: DialogProps & { onRetry: () => void; busy: boolean }) {
  return (
    <Sheet
      visible={visible}
      tag="합의 안 됨"
      title="지금 합의를 마치지 못했어요"
      body={'협상은 그대로예요.\n잠시 후 다시 눌러 주세요.'}
      primary={{ label: '다시 합의', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** 역제안을 보냈는데 5번 넘김(COUNTER_LIMIT_EXCEEDED, F3f N2 글) → 끝난 이유 보기 */
export function CounterLimitEnded({ visible, onShow }: { visible: boolean; onShow: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag="협상 횟수"
      title="역제안을 더 보낼 수 없어요"
      body={'그사이 두 분이 역제안 5번을 다 써서\n약속이 깨졌어요.'}
      primary={{ label: '끝난 이유 보기', onPress: onShow }}
      onClose={onShow}
    />
  );
}
