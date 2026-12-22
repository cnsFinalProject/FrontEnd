// F8d 알림창, 피그마 12.20 F8d a1 2349:404, a2 2349:609, 주인 탁유진(12번). a3 불러오지 못함은 DetailFallback(약속 상세와 같은 알림창).
// a1 「거절할까요?」(머리 글 「확인」): 「거절하기」(보내는 동안 처리 중) / 「돌아가기」.
// a2 「답을 보내지 못했어요」(머리 글 없음, 아쉬움 수달): 「다시 보내기」(고른 답 그대로) / 「닫기」(s1, 답은 보내지 않은 채).
// 피그마에 없는 거절은 공통 알림창 하나 「지금은 답할 수 없어요」 + 서버 안내 글.

import { answerFailBody, declineBody } from '@/domain/overdue';
import type { OverdueNote } from '@/types';
import { Sheet } from '@/ui/Sheet';

/** 떠 있는 알림창. 거절 확인(a1)은 창을 열 때 본 알림 번호를 기억한다 */
export type AnswerAlert = { kind: 'decline'; noteId: number } | { kind: 'failed' } | { kind: 'blocked'; message: string } | null;

type Props = {
  alert: AnswerAlert;
  /** a1 을 열 때 본 알림(본문 글). 창이 닫힌 뒤에도 그대로 둔다 */
  note: OverdueNote | null;
  peerName: string | null;
  sending: boolean;
  onDecline: () => void;
  onRetry: () => void;
  onClose: () => void;
};

export function AnswerSheets({ alert, note, peerName, sending, onDecline, onRetry, onClose }: Props) {
  return (
    <>
      <Sheet
        visible={alert?.kind === 'decline' && note !== null}
        title="거절할까요?"
        body={note ? declineBody(note, peerName) : ''}
        primary={{ label: '거절하기', onPress: onDecline, busy: sending }}
        secondary={{ label: '돌아가기', onPress: onClose }}
        onClose={onClose}
      />
      <Sheet
        visible={alert?.kind === 'failed'}
        tag={null}
        otter="peekSweat"
        title="답을 보내지 못했어요"
        body={answerFailBody(peerName)}
        primary={{ label: '다시 보내기', onPress: onRetry, busy: sending }}
        secondary={{ label: '닫기', onPress: onClose }}
        onClose={onClose}
      />
      <Sheet
        visible={alert?.kind === 'blocked'}
        tone="warn"
        title="지금은 답할 수 없어요"
        body={alert?.kind === 'blocked' ? alert.message : ''}
        primary={{ label: '확인', onPress: onClose }}
        onClose={onClose}
      />
    </>
  );
}
