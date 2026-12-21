// F10g 알림창 a2, a3, 피그마 1208 12.10 판 1681:776, 1681:785, 주인 탁유진
// a1 「PIN이 맞지 않아요」(1681:765)와 5번 틀렸을 때의 잠김 창은 F1i 와 같은 창을 쓴다(F1iConfirmPin.dialogs).

import { Sheet } from '@/ui/Sheet';

/**
 * a2 쓸 수 없는 번호(앱 검사, 서버 PIN_POLICY). 「다시 정하기」 → 창 닫고 s2.
 * same: 서버가 지금 PIN 과 같다고 함(PIN_SAME_AS_BEFORE). 시안에 글이 없어 아래 둘째 줄로 정한 가안(src/api/MISSING.md)
 */
export function A2PinNotAllowed({ visible, same, onRetry }: { visible: boolean; same: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="이 PIN은 쓸 수 없어요"
      body={same ? '지금 PIN과 다른 번호로 정해 주세요.' : '같은 숫자, 이어지는 숫자, 생년월일은 피해 주세요.'}
      primary={{ label: '다시 정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/** a3 한 번 더가 다름(또는 서버 PIN_CONFIRM_MISMATCH). 「다시 누르기」 → 창 닫고 s3 */
export function A3PinMismatch({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="PIN이 서로 달라요"
      body="처음 정한 6자리를 한 번 더 눌러 주세요."
      primary={{ label: '다시 누르기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}
