// F1d 알림창 a1~a4, 피그마 1208 F1d 1681:723, 734, 753, 745, 주인 탁유진
// 머리 글: a1, a2 「예외」, a3 「확인」, a4 는 없음(피그마대로). 알림창 수달은 그리지 않는다(Sheet 캐릭터 없음, 12.10 결정).
// a3 카카오 연동 권유 글은 피그마 12.10 판(docs/frontend.md 카카오 절의 「문구 TODO」를 채움).

import { Sheet } from '@/ui/Sheet';

/** a1 쉬운 번호(앱 검사 또는 서버 PIN_POLICY). 「다시 설정하기」 → s1 처음부터 */
export function A1PinNotAllowed({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="이 PIN은 쓸 수 없어요"
      body={'같은 숫자 반복, 이어지는 숫자,\n생년월일은 피해 주세요.'}
      primary={{ label: '다시 설정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/** a2 두 번 누른 PIN 이 다름(또는 서버 PIN_CONFIRM_MISMATCH). 「다시 누르기」 → s2 다시 */
export function A2PinMismatch({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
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

/** a3 카카오톡 연동 권유(선택). 「연동하기」 → F10c, 「나중에」 → 홈 F1e */
export function A3KakaoLink({ visible, onLink, onLater }: { visible: boolean; onLink: () => void; onLater: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="confirm"
      title="카카오톡 연동하시겠어요?"
      body={'연동하면 다음부터 카카오로 바로 로그인할 수 있어요.\n나중에 내 정보에서도 연결할 수 있어요.'}
      primary={{ label: '연동하기', onPress: onLink }}
      secondary={{ label: '나중에', onPress: onLater }}
      onClose={onLater}
    />
  );
}

/**
 * a4 가입을 마치지 못함(503, 연결 끊김 등). 「다시 시도」 → 같은 주계좌와 PIN 으로 다시 보냄(누르는 동안 잠금),
 * 「계좌부터 다시 고르기」 → F1c s1. 보내는 중에는 닫지 않는다
 */
export function A4FinishFailed({ visible, busy, onRetry, onPickAgain }: { visible: boolean; busy: boolean; onRetry: () => void; onPickAgain: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="가입을 마치지 못했어요"
      body={'잠시 뒤 다시 해 주세요.\n정한 주계좌와 PIN으로 다시 보내요.'}
      primary={{ label: '다시 시도', onPress: onRetry, busy }}
      secondary={{ label: '계좌부터 다시 고르기', onPress: onPickAgain }}
      onClose={() => undefined}
    />
  );
}
