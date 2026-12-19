// F2b 알림창 a1, a1b, a2~a5 와 「보냈는지 모름」, 피그마 1208 프론트 F2b 1258:25392, 보내는 사람, 주인 진성민
// a1, a1b, a4, a5 는 머리 글 없음, a2 「확인」, a3 「되돌리기」. 캐릭터 없음. 주 버튼은 피그마대로 모두 올리브.
// 덮개나 뒤로로 닫는 것은 늘 요청이 없는 쪽(닫기, 홈으로)이다.
// 흐름마다 창은 하나(FindDialog, WaitDialog)이고 글과 버튼만 바꾼다. a2 → 「보냈는지 모름」, a3 → a4 처럼 이어질 때 두 창이 겹치지 않고,
// 닫히는 동안에는 마지막 글을 그대로 둔다(제목에서 아이디가 먼저 빠지지 않게).

import { type ComponentProps, useState } from 'react';

import { Sheet } from '@/ui/Sheet';

import { noMainAccountSheet } from '../../shared/A0NoMainAccount';

type SheetContent = Omit<ComponentProps<typeof Sheet>, 'visible'>;

/** 닫힌 뒤(null)에는 마지막으로 보이던 값 */
function useLastShown<T>(value: T | null): T | null {
  const [last, setLast] = useState(value);
  if (value !== null && value !== last) setLast(value);
  return value ?? last;
}

/** s1 의 창. a0 주계좌 없음, a1 없는 아이디, a1b 내 아이디, a2 보내기 확인, unknown 보냈는지 모름 */
export type FindDialogKind = 'a0' | 'a1' | 'a1b' | 'a2' | 'unknown';

type FindDialogProps = {
  /** null 이면 닫힘 */
  kind: FindDialogKind | null;
  /** a1, a2 글에 넣을 아이디. 닫힌 뒤에도 비우지 않는다 */
  loginId: string;
  sending: boolean;
  onClose: () => void;
  onSend: () => void;
  onHome: () => void;
  onRegister: () => void;
};

export function FindDialog(props: FindDialogProps) {
  const shown = useLastShown(props.kind);
  return shown ? <Sheet visible={props.kind !== null} {...findContent(shown, props)} /> : null;
}

function findContent(kind: FindDialogKind, { loginId, sending, onClose, onSend, onHome, onRegister }: FindDialogProps): SheetContent {
  switch (kind) {
    case 'a0':
      return noMainAccountSheet({ onClose, onRegister });
    // INVITEE_NOT_FOUND. 「다시 찾기」는 창을 닫고 적은 아이디로 돌아가기만 한다
    case 'a1':
      return {
        tone: 'warn',
        tag: null,
        title: '아이디를 못 찾았어요',
        body: `${loginId} 아이디는 없어요. 철자를 다시 확인해 주세요.`,
        primary: { label: '다시 찾기', onPress: onClose },
        onClose,
      };
    // SELF_INVITE
    case 'a1b':
      return {
        tone: 'warn',
        tag: null,
        title: '내 아이디는 초대할 수 없어요',
        body: '상대 아이디를 넣어 주세요.',
        primary: { label: '다시 찾기', onPress: onClose },
        onClose,
      };
    // 보내기 → 계약 생성(API-CTR-04, 초대)
    case 'a2':
      return {
        tone: 'confirm',
        title: `${loginId} 님께 보낼까요?`,
        body: '이 사람에게 내 이름과 역할이 보여요.',
        primary: { label: '보내기', onPress: onSend, busy: sending },
        secondary: { label: '다시 볼게요', onPress: onClose },
        onClose,
      };
    // 시간 초과, 연결 끊김, 5xx. 피그마에 없는 창(12.18 새로 넣음). 저절로 다시 보내지 않는다
    case 'unknown':
      return {
        tone: 'warn',
        tag: null,
        title: '초대를 보냈는지\n확인하지 못했어요',
        body: '홈에서 보낸 초대가 있는지 봐 주세요.',
        primary: { label: '홈에서 확인하기', onPress: onHome },
        secondary: { label: '닫기', onPress: onClose },
        onClose,
      };
  }
}

/** s2 의 창. withdraw a3 거두기 확인, expired a4 보는 도중 3분 지남, declined a5 보는 도중 상대가 거절 */
export type WaitDialogKind = 'withdraw' | 'expired' | 'declined';

type WaitDialogProps = {
  /** null 이면 닫힘 */
  kind: WaitDialogKind | null;
  peerCall: string;
  withdrawing: boolean;
  /** a3 만 닫는다. a4, a5 는 닫으면 홈 */
  onKeep: () => void;
  onWithdraw: () => void;
  onReinvite: () => void;
  onHome: () => void;
};

export function WaitDialog(props: WaitDialogProps) {
  const shown = useLastShown(props.kind);
  return shown ? <Sheet visible={props.kind !== null} {...waitContent(shown, props)} /> : null;
}

function waitContent(kind: WaitDialogKind, { peerCall, withdrawing, onKeep, onWithdraw, onReinvite, onHome }: WaitDialogProps): SheetContent {
  if (kind === 'withdraw') {
    // 거두기 → API-CTR-10. 상대가 수락하기 전까지 거둘 수 있다(열어 본 것은 상관없음)
    return {
      tone: 'confirm',
      tag: '되돌리기',
      title: '보낸 초대를 거둘까요?',
      body: `${peerCall}님은 이 초대를 더는 열 수 없어요.`,
      primary: { label: '거두기', onPress: onWithdraw, busy: withdrawing },
      secondary: { label: '그대로 두기', onPress: onKeep },
      onClose: onKeep,
    };
  }
  const expired = kind === 'expired';
  return {
    tone: 'warn',
    tag: null,
    title: expired ? '초대 시간이 지났어요' : `${peerCall}님이 초대를 받지 않았어요`,
    body: expired ? `${peerCall}님이 3분 안에 받지 않았어요. 다시 초대할 수 있어요.` : '아이디를 확인하고 다시 초대해 주세요.',
    primary: { label: '다시 초대하기', onPress: onReinvite },
    secondary: { label: '홈으로', onPress: onHome },
    onClose: onHome,
  };
}
