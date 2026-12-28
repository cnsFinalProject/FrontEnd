// F4i 알림창 a1, a2, a5, a6, a9, 피그마 「1208 프론트」 F4i 1258:5285, 주인 진성민(4.4.7). 캐릭터 없음. a3, a4 는 fund/shared/CancelAnswer.dialogs.tsx
// a9 는 까닭(endReason)에 따라 글이 다르다. 두 사람이 합의한 취소와 까닭을 모르는 취소의 글은 피그마에 없다(합의는 F4f 와 같은 글).

import type { EndReason } from '@/types';
import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; onClose: () => void };
type PeerProps = Props & { peerCall: string };

/** a1 → API-CTR-24 */
export function AskCancel({ visible, peerCall, busy, onSend, onClose }: PeerProps & { busy: boolean; onSend: () => void }) {
  return (
    <Sheet
      visible={visible}
      title="취소를 요청할까요?"
      body={`${peerCall}이 동의하면 약속이 취소돼요.\n답하기 전에는 거둘 수 있어요.`}
      primary={{ label: '취소 요청하기', onPress: onSend, busy }}
      secondary={{ label: '그만두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a2 → API-CTR-27 */
export function WithdrawCancel({ visible, peerCall, busy, onWithdraw, onClose }: PeerProps & { busy: boolean; onWithdraw: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag="되돌리기"
      title="취소 요청을 거둘까요?"
      body={`${peerCall}께 보낸 요청이 취소되고 약속은 그대로예요.`}
      primary={{ label: '요청 거두기', onPress: onWithdraw, busy }}
      secondary={{ label: '계속 기다리기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a5 */
export function CancelRejected({ visible, peerCall, onClose }: PeerProps) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title={`${peerCall}이 취소를 거절했어요`}
      body={`약속은 그대로예요.\n${peerCall}이 보낼 때까지 기다려요.`}
      primary={{ label: '확인', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a6. 도착한 화면(F4j) 위에 뜬다. 닫으면 F4j 가 남는다. rejected(상대가 거절하고 보냄)의 글은 피그마에 없는 가안 */
export function CancelTooLate({ visible, rejected, peerCall, money, onSchedule, onClose }: PeerProps & { rejected: boolean; money: string; onSchedule: () => void }) {
  const what = rejected ? `${peerCall}이 취소를 거절하고\n${money}을 보냈어요.` : `${peerCall}이 보낸 ${money}이 먼저 왔어요.`;
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="취소는 안 됐어요"
      body={`${what}\n이제 갚는 약속이 시작돼요.`}
      primary={{ label: '갚기 일정 보기', onPress: onSchedule }}
      onClose={onClose}
    />
  );
}

function endedBody(reason: EndReason | null): string {
  if (reason === 'UNSENT_24H') return '24시간 안에 돈을 보내지 않아\n자동으로 취소됐어요.\n차용증과 기록은 남아요.';
  if (reason === 'CANCEL_AGREED') return '두 사람이 취소하기로 했어요.\n돈은 오가지 않았어요.';
  return '차용증과 기록은 남아요.';
}

/** a9 보는 도중 취소됨. 닫아도 홈으로 간다 */
export function ContractCancelled({ visible, reason, onHome }: { visible: boolean; reason: EndReason | null; onHome: () => void }) {
  return <Sheet visible={visible} tag={null} title="약속이 취소됐어요" body={endedBody(reason)} primary={{ label: '홈으로', onPress: onHome }} onClose={onHome} />;
}
