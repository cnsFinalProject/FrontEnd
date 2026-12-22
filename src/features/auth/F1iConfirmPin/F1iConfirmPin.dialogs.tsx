// F1i 알림창 a1, a2, 피그마 1208 12.10 판 1649:1325, 1649:1344, 주인 탁유진
// F10g s1(지금 PIN)도 같은 창을 쓴다(F10g a1 1681:765 은 F1i a1 과 글이 같고, 5번 틀리면 F1i a2 로 간다는 시안 메모).
// 갚기 모양(repay, 12.20 F6a a1 2308:779, a2 2308:880)은 머리 글 「예외」 없이 걱정 수달이 카드 위로 고개를 내민다. 버튼은 같다.
//   a1 은 제목 아래에 틀린 횟수 막대 5칸, 빨간 「틀린 횟수 2/5」, 줄을 바꾼 설명을 그린다(parts/WrongTries, 2308:872~878).

import { PIN_LOCKED_TEXT, triesCountText, wrongPinText } from '@/domain/pinCheck';
import { Sheet } from '@/ui/Sheet';

import { WrongTries } from './parts/WrongTries';

/** a1 PIN 이 틀림. 「다시 누르기」 → 점 비우고 다시, 「PIN을 잊었어요」 → F1j s1 */
export function A1WrongPin({
  visible,
  used,
  onRetry,
  onForgot,
  repay = false,
}: {
  visible: boolean;
  used: number;
  onRetry: () => void;
  onForgot: () => void;
  repay?: boolean;
}) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      tag={repay ? null : undefined}
      otter={repay ? 'peekSweat' : undefined}
      title="PIN이 맞지 않아요"
      body={repay ? <WrongTries used={used} /> : `${triesCountText(used)}\n${wrongPinText(used)}`}
      primary={{ label: '다시 누르기', onPress: onRetry }}
      secondary={{ label: 'PIN을 잊었어요', onPress: onForgot }}
      onClose={onRetry}
    />
  );
}

/** a2 5번 틀려 잠김. 「새 PIN 설정」 → F1j s1, 「홈으로」 → 홈 */
export function A2PinLocked({
  visible,
  onReset,
  onHome,
  onClose,
  repay = false,
}: {
  visible: boolean;
  onReset: () => void;
  onHome: () => void;
  onClose: () => void;
  repay?: boolean;
}) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      tag={repay ? null : undefined}
      otter={repay ? 'peekSweat' : undefined}
      title="PIN 입력이 잠겼어요"
      body={`${PIN_LOCKED_TEXT}\n본인인증 뒤 새 PIN을 설정해 주세요.`}
      primary={{ label: '새 PIN 설정', onPress: onReset }}
      secondary={{ label: '홈으로', onPress: onHome }}
      onClose={onClose}
    />
  );
}
