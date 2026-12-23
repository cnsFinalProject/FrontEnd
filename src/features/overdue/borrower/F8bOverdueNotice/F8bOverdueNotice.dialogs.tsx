// F8b 알림창, 피그마 12.20 F8b a1 2342:465, a2 2342:520, 주인 탁유진(12번). a3 불러오지 못함은 DetailFallback(약속 상세와 같은 알림창).
// a1 「이 날짜로 알릴까요?」(머리 글 「확인」): 「알리기」(보내는 동안 처리 중, 닫히지 않음) / 「고치기」(닫고 s3).
// a2 「알리지 못했어요」(머리 글 없음, 아쉬움 수달): 「다시 알리기」(같은 내용으로 다시) / 「닫기」(s3, 적은 값 그대로).
// 피그마에 없는 거절(서버 ROLE_NOT_ALLOWED 등)은 공통 알림창 하나 「지금은 알릴 수 없어요」 + 서버 안내 글(갚기 F6a 공통 알림창과 같은 방법).

import { confirmBody, sendFailBody } from '@/domain/overdue';
import { Sheet } from '@/ui/Sheet';

/** 떠 있는 알림창 */
export type NotifyAlert = { kind: 'confirm' } | { kind: 'failed' } | { kind: 'blocked'; message: string } | null;

type Props = {
  alert: NotifyAlert;
  payDate: string | null;
  peerName: string | null;
  sending: boolean;
  onSend: () => void;
  onClose: () => void;
};

export function NotifySheets({ alert, payDate, peerName, sending, onSend, onClose }: Props) {
  return (
    <>
      <Sheet
        visible={alert?.kind === 'confirm' && payDate !== null}
        title="이 날짜로 알릴까요?"
        body={payDate ? confirmBody(payDate, peerName) : ''}
        primary={{ label: '알리기', onPress: onSend, busy: sending }}
        secondary={{ label: '고치기', onPress: onClose }}
        onClose={onClose}
      />
      <Sheet
        visible={alert?.kind === 'failed'}
        tag={null}
        otter="peekSweat"
        title="알리지 못했어요"
        body={sendFailBody(peerName)}
        primary={{ label: '다시 알리기', onPress: onSend, busy: sending }}
        secondary={{ label: '닫기', onPress: onClose }}
        onClose={onClose}
      />
      <Sheet
        visible={alert?.kind === 'blocked'}
        tone="warn"
        title="지금은 알릴 수 없어요"
        body={alert?.kind === 'blocked' ? alert.message : ''}
        primary={{ label: '확인', onPress: onClose }}
        onClose={onClose}
      />
    </>
  );
}
