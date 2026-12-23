// 끝난 약속 PDF 알림창, 주인 탁유진(13번). 모양은 src/ui/Sheet, 걱정 수달(peekSweat)이 카드 위로 고개를 내민다. 머리 글 없음(피그마).
// F9c a1 2362:775 「PDF를 저장하지 못했어요」(확인서는 「확인서 내용은…」, 증명서는 「증명서 내용은…」),
// F9e b5 2370:942 「PDF를 받지 못했어요」(차용증 보기를 못 열었을 때도 같은 창).

import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; onRetry: () => void; onClose: () => void; busy?: boolean };

/** F9c a1. kind 로 본문 첫 줄만 다르다 */
export function PdfSaveFailed({ visible, onRetry, onClose, busy, kind }: Props & { kind: 'payoff' | 'certificate' }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      otter="peekSweat"
      title="PDF를 저장하지 못했어요"
      body={`${kind === 'payoff' ? '확인서' : '증명서'} 내용은 그대로 볼 수 있어요.\n잠시 뒤 다시 저장해 주세요.`}
      primary={{ label: '다시 저장하기', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** F9e b5 */
export function PdfReceiveFailed({ visible, onRetry, onClose, busy }: Props) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      otter="peekSweat"
      title="PDF를 받지 못했어요"
      body={'문서는 그대로 볼 수 있어요.\n잠시 뒤 다시 받아 주세요.'}
      primary={{ label: '다시 받기', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
