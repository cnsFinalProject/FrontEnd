// F2c 알림창 a1~a4 와 a0, 피그마 1208 프론트 F2c 1258:2689(a4 2199:24), 초대를 받은 사람, 주인 진성민
// 머리 글 a1 「시간 지남」, a2, a4 「열 수 없음」, a3 「거절」. 캐릭터 없음. 창은 하나이고 글과 버튼만 바꾼다(a3 을 연 채 끝나면 같은 창이 a1, a4 로).
// 끝난 초대(a1, a2, a4)는 버튼도 덮개도 홈으로.

import type { ComponentProps } from 'react';

import { callName } from '@/domain/people';
import { Sheet } from '@/ui/Sheet';

import { noMainAccountSheet } from '../../shared/A0NoMainAccount';
import { useLastShown } from '../../shared/useLastShown';
import type { ClosedInvite } from './hooks/openStage';

export type OpenDialogKind = ClosedInvite | 'decline' | 'a0';

type Props = {
  /** null 이면 닫힘 */
  kind: OpenDialogKind | null;
  /** 보낸 사람 실명. 초대를 읽기 전에 끝났으면 null(이름을 넣지 않은 글) */
  senderName: string | null;
  declining: boolean;
  onClose: () => void;
  onDecline: () => void;
  onRegister: () => void;
  onHome: () => void;
};

export function OpenDialog(props: Props) {
  const shown = useLastShown(props.kind);
  return shown ? <Sheet visible={props.kind !== null} {...content(shown, props)} /> : null;
}

function content(kind: OpenDialogKind, { senderName, declining, onClose, onDecline, onRegister, onHome }: Props): Omit<ComponentProps<typeof Sheet>, 'visible'> {
  const sender = senderName ? `${callName(senderName)}님` : '보낸 사람';
  const home = { primary: { label: '홈으로', onPress: onHome }, onClose: onHome };
  switch (kind) {
    case 'a0':
      return noMainAccountSheet({ onClose, onRegister });
    case 'expired':
      return {
        tone: 'warn',
        tag: '시간 지남',
        title: '초대 시간이 지났어요',
        body: `${sender}${senderName ? '께' : '에게'} 다시 보내 달라고 해 주세요.`,
        ...home,
      };
    // 다른 계정에는 보낸 사람도 내용도 알리지 않는다(F-CTR-08)
    case 'notMine':
      return { tone: 'warn', tag: '열 수 없음', title: '내게 온 초대가 아니에요', body: '초대받은 아이디로 로그인해야 열 수 있어요.', ...home };
    case 'withdrawn':
      return { tone: 'warn', tag: '열 수 없음', title: `${sender}이 초대를 거뒀어요`, body: '약속은 시작되지 않았어요.', ...home };
    case 'decline':
      return {
        tone: 'confirm',
        tag: '거절',
        title: '이 초대를 거절할까요?',
        // 알림은 가지 않고 보낸 사람의 초대 화면만 바뀐다(F-CTR-07, F-NTF-04-1). 그래서 피그마 「…님께 거절했다고 알려요」 대신
        body: `${sender} 화면에도 거절했다고 보여요.\n이 초대는 다시 열 수 없어요.`,
        primary: { label: '거절하기', onPress: onDecline, busy: declining },
        secondary: { label: '다시 볼게요', onPress: onClose },
        onClose,
      };
  }
}
