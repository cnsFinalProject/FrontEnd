// F4f 알림창, 피그마 「1208 프론트」 F4f 1258:4657 a2~a13, 주인 진성민(4.4.5). 캐릭터 없음. a1(PIN 틀림)과 잠김은 F1iConfirmPin 이 그린다(탁유진)
// a3 은 점검 끝 알림 신청(API-TR-07)이 1차에서 빠져(12-22) 「점검이 끝나면 바로 알려 드려요」와 신청 버튼 대신 확인만 둔다.
// a2, a3, a5, a12, a13 은 앞 요청이 늦게 닿을 수 있어 보내기를 잠근 동안 「빠져나간 돈은 없어요」 대신 「약속은 아직 보내기 전이에요」라고 한다(피그마와 다른 글).
// 피그마에 없는 것: 공통 실패(계좌 정지나 해지, 확인 시간 지남, 접수 안 됨, 까닭 모름), 약속이 취소됨(글은 F4i a9 와 같은 뜻).

import type { EndReason } from '@/types';
import { Sheet } from '@/ui/Sheet';

import type { FundAlertShown } from './hooks/useFundFlow';

type FailCopy = { title: string; body: string; primary: string; secondary?: string };

/** 실패 알림창 글. again 은 닫고 바로 다시 보낼 수 있는지, held 는 앞 요청이 늦게 닿을 수 있어 잠근 동안인지. money 「30만 원」, peerCall 「하린님」, myCall 「도윤님」 */
export function failCopy({ alert, message, early }: FundAlertShown, money: string, peerCall: string, myCall: string, again: boolean, held: boolean): FailCopy {
  const noMoneyOut = held || early ? '약속은 아직 보내기 전이에요.' : '빠져나간 돈은 없어요.';
  const notSent = `${money}을 못 보냈어요`;
  switch (alert) {
    case 'a2':
      return { title: '주계좌에 돈이 부족해요', body: `주계좌 잔액이 ${money}보다 적어요.\n${noMoneyOut}`, primary: '채우고 다시 보내기', secondary: '닫기' };
    case 'a3':
      return { title: '모의은행 점검 중이에요', body: `지금은 보낼 수 없어요. ${noMoneyOut}\n점검이 끝난 뒤 다시 보내 주세요.`, primary: '확인' };
    case 'a5':
      return { title: notSent, body: `오늘 보낼 수 있는 한도를 넘었어요.\n${noMoneyOut}`, primary: '확인' };
    case 'a6':
      return { title: notSent, body: `${peerCall} 주계좌에 들어가지 않아\n${myCall} 주계좌로 돌려드렸어요.`, primary: '다시 보내기' };
    case 'a12':
      return { title: '은행 연결이 잠시 안 돼요', body: again && !early ? '빠져나간 돈은 없어요.\n잠시 후 다시 시도해 주세요' : '약속은 아직 보내기 전이에요.\n몇 분 뒤에 다시 시도해 주세요', primary: '확인' };
    case 'a13':
      return { title: '보내는 계좌와 받는 계좌가 같아요', body: noMoneyOut, primary: '확인' };
    case 'notReceived':
      return { title: notSent, body: `약속은 아직 보내기 전이에요.${again ? '\n다시 보내 주세요.' : ''}`, primary: '확인' };
    case 'returned':
      return { title: notSent, body: `보내기가 끝나지 않아 보내기 전으로 돌아왔어요.${again ? '\n다시 보낼 수 있어요.' : ''}`, primary: '확인' };
    default:
      return { title: notSent, body: message ?? '잠시 뒤에 다시 보내 주세요.', primary: '확인' };
  }
}

/** a2, a3, a5, a6, a12, a13, 공통. 어느 버튼이든 닫고 s1 로. 다시 보낼 때는 s1 에서 새 PIN 부터. again 이 아니면(취소됨, 취소 요청이 열림, 앞 요청이 늦게 닿을 수 있음) 「확인」만 */
export function SendFailed({ copy, again, onClose }: { copy: FailCopy | null; again: boolean; onClose: () => void }) {
  if (!copy) return null;
  return (
    <Sheet
      visible
      tag={null}
      title={copy.title}
      body={copy.body}
      primary={{ label: again ? copy.primary : '확인', onPress: onClose }}
      secondary={copy.secondary && again ? { label: copy.secondary, onPress: onClose } : undefined}
      onClose={onClose}
    />
  );
}

/** a11 확인하고 있어요. 닫으면 확인 중 화면이 남는다. 서버가 받았는지 모르면(accepted false) 은행 답이라고 하지 않는다(피그마에 없는 글) */
export function StillChecking({ visible, accepted, onHome, onClose }: { visible: boolean; accepted: boolean; onHome: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="확인하고 있어요"
      body={accepted ? '은행 답이 늦어요.\n결과가 나오면 알려 드려요' : '보낸 요청의 답을 받지 못했어요.\n약속이 바뀌었는지 보고 있어요'}
      primary={{ label: '홈으로', onPress: onHome }}
      onClose={onClose}
    />
  );
}

type AskProps = { visible: boolean; peerCall: string; busy: boolean; onClose: () => void };

/** a10 취소를 요청할까요 → API-CTR-24 */
export function AskCancel({ visible, peerCall, busy, onSend, onClose }: AskProps & { onSend: () => void }) {
  return (
    <Sheet
      visible={visible}
      title={`${peerCall}께 취소를 요청할까요?`}
      body={`${peerCall}이 동의하면 약속이 취소되고 돈은 오가지 않아요.\n${peerCall}이 답하기 전에는 요청을 거둘 수 있어요.`}
      primary={{ label: '취소 요청 보내기', onPress: onSend, busy }}
      secondary={{ label: '그대로 두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a7 상대가 취소하자고 해요. 거절 → API-CTR-26, 동의 → a8 */
export function CancelReceived({ visible, peerCall, busy, onReject, onAgree, onClose }: AskProps & { onReject: () => void; onAgree: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title={`${peerCall}이 취소하자고 해요`}
      body="동의하면 약속이 취소되고 돈은 오가지 않아요."
      primary={{ label: '거절하고 그대로 두기', onPress: onReject, busy }}
      secondary={{ label: '취소에 동의하기', onPress: onAgree }}
      onClose={onClose}
    />
  );
}

/** a8 취소에 동의할까요 → API-CTR-25 */
export function AgreeCancel({ visible, busy, onAgree, onClose }: Omit<AskProps, 'peerCall'> & { onAgree: () => void }) {
  return (
    <Sheet
      visible={visible}
      title="취소에 동의할까요?"
      body="동의하면 이 약속은 취소되고 되돌릴 수 없어요."
      primary={{ label: '취소에 동의하기', onPress: onAgree, busy }}
      secondary={{ label: '그만두기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** 보는 도중 약속이 취소됨(24시간 지남, 둘이 취소에 합의) */
export function ContractCancelled({ visible, reason, onHome, onDone }: { visible: boolean; reason: EndReason | null; onHome: () => void; onDone: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="약속이 취소됐어요"
      body={reason === 'UNSENT_24H' ? '24시간 안에 돈을 보내지 않아\n자동으로 취소됐어요.' : '두 사람이 취소하기로 했어요.\n돈은 오가지 않았어요.'}
      primary={{ label: '홈으로', onPress: onHome }}
      secondary={{ label: '끝난 약속 보기', onPress: onDone }}
      onClose={onHome}
    />
  );
}
