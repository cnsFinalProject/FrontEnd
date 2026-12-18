// F1c 알림창 a2, 피그마 1208 F1c 1648:555, 주인 탁유진
// 피그마의 알림창 수달은 그리지 않는다(Sheet 캐릭터 없음, 12.10 결정). 12-16 결정으로 a3 「계좌를 등록하지 못했어요」는 없다.

import { Sheet } from '@/ui/Sheet';

/** a2 은행 답이 늦어요(후보 UPSTREAM_UNAVAILABLE, 연결 끊김). 「다시 하기」 → s1 다시 읽기 */
/** 덮개나 뒤로 키로 닫으면 창만 닫는다(바로 다시 보내지 않음, PR #37 리뷰). 다시 보내기는 「다시 하기」만 */
export function A2BankSlow({ visible, onRetry, onClose }: { visible: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="은행 답이 늦어요"
      body={'은행이 아직 답을 주지 않았어요.\n잠시 뒤 다시 해 주세요.'}
      primary={{ label: '다시 하기', onPress: onRetry }}
      onClose={onClose}
    />
  );
}
