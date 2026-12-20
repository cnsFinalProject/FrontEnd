// F1j 알림창 a2, a3, 피그마 1208 12.10 판 1681:692, 1681:703, 주인 탁유진
// a1 「인증번호가 맞지 않아요」(1681:680)는 만들지 않는다. 본인인증을 포트원 창으로 바꿔 앱 안 인증번호 칸이 없다(12.19 결정).

import { Sheet } from '@/ui/Sheet';

/** a2 쉬운 번호나 바로 전 PIN(앱 검사, 서버 PIN_POLICY, PIN_SAME_AS_BEFORE). 「다시 설정하기」 → s2 점 비움 */
export function A2PinNotAllowed({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="이 PIN은 쓸 수 없어요"
      body={'같은 숫자 반복, 이어지는 숫자, 생년월일,\n직전 PIN은 피해 주세요.'}
      primary={{ label: '다시 설정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/** a3 두 번 누른 PIN 이 다름(또는 서버 PIN_CONFIRM_MISMATCH). 「다시 누르기」 → s3 점 비움 */
export function A3PinMismatch({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="PIN이 서로 달라요"
      body="처음 누른 6자리를 한 번 더 눌러 주세요."
      primary={{ label: '다시 누르기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}
