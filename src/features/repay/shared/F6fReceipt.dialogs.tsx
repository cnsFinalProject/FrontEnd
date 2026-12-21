// F6f 영수증 알림창, 주인 탁유진. a1, a2(불러오지 못함, 볼 수 없음)는 DetailFallback.
// a3 영수증 PDF를 저장하지 못했어요(12.20 F6f). 아직 영수증이 없어요는 피그마에 없는 화면이라 12-21 사용자 결정 가안 글이다(src/api/MISSING.md).

import { Sheet } from '@/ui/Sheet';

/** a3 「다시 저장하기」 → 다시 열기, 「닫기」 → 영수증 그대로 */
export function A3PdfFailed(props: { visible: boolean; busy: boolean; onRetry: () => void; onClose: () => void }) {
  const { visible, busy, onRetry, onClose } = props;
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="영수증 PDF를 저장하지 못했어요"
      body={'영수증 내용은 그대로 볼 수 있어요.\n잠시 뒤 다시 저장해 주세요.'}
      primary={{ label: '다시 저장하기', onPress: onRetry, busy }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/**
 * 약속을 맺은 사람인데 그 회차 영수증이 없을 때(아직 안 갚은 회차, 문서 목록을 다시 읽어도 없음). 빈 틀 위에 뜨고 덮개를 눌러도 닫지 않는다(a2 와 같음).
 * 「약속 보기」 → 그 약속 상세. 볼 수 없음(403, 404)은 이 창이 아니라 a2 다
 */
export function NoReceiptYet(props: { visible: boolean; onDetail: () => void }) {
  const { visible, onDetail } = props;
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="아직 영수증이 없어요"
      body="다 갚은 회차만 영수증을 볼 수 있어요."
      primary={{ label: '약속 보기', onPress: onDetail }}
      onClose={() => undefined}
    />
  );
}
