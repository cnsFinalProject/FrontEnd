// F1c 알림창 a2 은행 답이 늦어요(피그마 1208 F1c 1648:555), a3 계좌를 등록하지 못했어요(2194:614), 주인 탁유진
// 피그마의 알림창 수달은 그리지 않는다(Sheet 캐릭터 없음, 12.10 결정).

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

/** a3 계좌 등록(API-TR-11 SIGNUP) 실패, 은행 화면 결과 FAILED. 「다시 하기」 → 후보를 다시 읽고, 없으면 계좌 등록 다시. 닫으면 창만 닫고 계좌 자리에 「계좌 등록」이 남는다. 글은 F10b a2 와 같다 */
export function A3RegisterFailed({ visible, onRetry, onClose }: { visible: boolean; onRetry: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="계좌를 등록하지 못했어요"
      body="다시 시도해 주세요"
      primary={{ label: '다시 하기', onPress: onRetry }}
      onClose={onClose}
    />
  );
}
