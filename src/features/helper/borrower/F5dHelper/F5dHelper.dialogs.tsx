// F5d 알림창 a1~a12(12.22 2444:423 ~ 2444:1588, 글은 피그마 그대로), 주인 탁유진. 새로 지은 글: a11-send, 묶음에서 이름을 넣은 a6, a12. 모두 아쉬움 수달, 머리 글 없음.
// 한 번에 하나만 뜨므로 Sheet 하나에 글과 버튼만 바꿔 넣는다(닫히는 동안에는 앞 글을 그대로 보인다).
// 어떤 오류가 어느 알림창인지는 domain helperOutcome, 버튼이 하는 일은 F5dHelper 가 정한다.

import { useState } from 'react';

import type { HelperDialog } from '@/domain/helper';
import { Sheet, type SheetAction } from '@/ui/Sheet';

/** 버튼이 하는 일 */
export type DialogActs = {
  /** 닫기만(a4 그대로 두기, a8 확인 등) */
  close: () => void;
  remake: () => void;
  manual: () => void;
  stop: () => void;
  watch: () => void;
  cancel: () => void;
  result: () => void;
  /** a6, a12 확인: 요청안을 버리고 약속 고르기로 */
  giveUp: () => void;
  showRequest: () => void;
  revise: () => void;
  retry: () => void;
};

type Copy = { title: string; body: string; primary: SheetAction; secondary?: SheetAction };

function copyOf(dialog: HelperDialog, call: string, named: boolean, acts: DialogActs): Copy {
  const close = { label: '닫기', onPress: acts.close };
  switch (dialog) {
    case 'a1':
      return {
        title: '요청안을 만들지 못했어요',
        body: '도우미가 이번엔 안을 짜지 못했어요.\n약속은 그대로예요.',
        primary: { label: '다시 만들기', onPress: acts.remake },
        secondary: { label: '직접 채울게요', onPress: acts.manual },
      };
    case 'a2':
      return {
        title: '만들기를 그만둘까요?',
        body: '지금까지 살펴본 건 남지 않아요.\n약속은 그대로예요.',
        primary: { label: '그만두기', onPress: acts.stop },
        secondary: { label: '계속 만들기', onPress: acts.close },
      };
    case 'a3':
      return { title: '이미 요청안을 만들고 있어요', body: '다른 기기에서 만들기 시작했어요.\n다 되면 알려 드릴게요.', primary: { label: '만드는 중 보기', onPress: acts.watch } };
    case 'a4':
      return {
        title: '요청을 취소할까요?',
        body: '취소해도 남은 변경 횟수는 그대로예요.\n이번 변경에서 요청은 1번 쓴 것으로 세요.',
        primary: { label: '요청 취소하기', onPress: acts.cancel },
        secondary: { label: '그대로 두기', onPress: acts.close },
      };
    case 'a5':
      return { title: `${call}이 먼저 답했어요`, body: '그래서 요청을 취소하지 못했어요.', primary: { label: '결과 보기', onPress: acts.result } };
    case 'a6':
      return { title: named ? `${call} 약속은\n일정을 3번 다 바꿨어요` : '일정을 3번 다 바꿨어요', body: '일정은 약속마다 3번까지 바꿀 수 있어요.\n원래 일정대로 갚아 주세요.', primary: { label: '확인', onPress: acts.giveUp } };
    case 'a7':
      return {
        title: '이미 답을 기다리는 요청이 있어요',
        body: named ? `${call} 약속에 답을 기다리는 요청이\n끝나면 새 요청을 보낼 수 있어요.` : '답을 기다리는 요청이 끝나면\n새 요청을 보낼 수 있어요.',
        primary: { label: '요청 보기', onPress: acts.showRequest },
        secondary: close,
      };
    case 'a8':
      return { title: '갚은 돈을 확인하고 있어요', body: '확인이 끝나면 요청을 보낼 수 있어요.', primary: { label: '확인', onPress: acts.close } };
    case 'a9':
      return { title: '그사이 남은 돈이 바뀌었어요', body: '바뀐 금액으로 요청안을\n다시 만들어 주세요.', primary: { label: '다시 만들기', onPress: acts.remake }, secondary: close };
    case 'a10':
      return {
        title: '거절된 것과 같은 안이에요',
        body: `${call}이 거절한 안과 같아요.\n조금 다르게 짜 볼까요?`,
        primary: { label: '도우미에게 다시 부탁하기', onPress: acts.revise },
        secondary: close,
      };
    case 'a11':
      return { title: '연결이 잠시 끊겼어요', body: '약속은 그대로예요.\n잠시 뒤 다시 해 주세요.', primary: { label: '다시 해 보기', onPress: acts.retry }, secondary: close };
    case 'a11-send':
      // 이미 갔을 수 있어 「약속은 그대로예요」라고 하지 않는다
      return { title: '연결이 잠시 끊겼어요', body: '요청이 갔는지 확인하고 있어요.\n갔으면 답 기다림 화면으로 바뀌어요.', primary: { label: '다시 해 보기', onPress: acts.retry }, secondary: close };
    case 'a12':
      return { title: named ? `${call} 약속은\n요청을 3번 다 보냈어요` : '이번 변경은 요청을 3번 다 보냈어요', body: '이번 변경은 더 보낼 수 없어요.\n원래 약속은 그대로예요.', primary: { label: '확인', onPress: acts.giveUp } };
  }
}

/** 덮개나 뒤로 버튼으로 닫을 때도 버튼과 같은 뜻인 것: 결과를 봐야 하는 a3, a5 */
const CLOSE_AS: Partial<Record<HelperDialog, 'watch' | 'result'>> = { a3: 'watch', a5: 'result' };

type Props = {
  dialog: HelperDialog | null;
  /** 상대 부름말 「도윤님」 */
  call: string;
  /** 여러 장을 보내다 한 약속이 걸렸으면 그 이름을 넣는다(a6, a7, a12) */
  named: boolean;
  busy: boolean;
  acts: DialogActs;
};

export function HelperDialogs({ dialog, call, named, busy, acts }: Props) {
  const [last, setLast] = useState<{ dialog: HelperDialog; call: string; named: boolean }>({ dialog: 'a11', call, named });
  if (dialog && (last.dialog !== dialog || last.call !== call || last.named !== named)) setLast({ dialog, call, named });
  const shown = dialog ? { dialog, call, named } : last;
  const copy = copyOf(shown.dialog, shown.call, shown.named, acts);
  const closeAs = CLOSE_AS[shown.dialog];
  return (
    <Sheet
      visible={dialog !== null}
      tag={null}
      otter="peekSweat"
      title={copy.title}
      body={copy.body}
      primary={{ ...copy.primary, busy }}
      secondary={copy.secondary}
      onClose={closeAs ? acts[closeAs] : acts.close}
    />
  );
}
