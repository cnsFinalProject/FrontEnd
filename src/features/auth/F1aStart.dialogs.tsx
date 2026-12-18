// F1a 알림창 a1 아직 연결 안 됐어요(1648:70), a2 다시 로그인해 주세요(1648:79), 주인 탁유진
// 피그마는 머리 글(확인, 예외) 없이 제목부터 시작한다.

import { Sheet } from '@/ui/Sheet';

/** a1 KAKAO_NOT_LINKED. 「아이디로 로그인」 → F1g, 「회원가입」 → F1b s1. 카카오로 가입하는 길은 없다(12.09 팀 확정) */
export function A1KakaoNotLinked({
  visible,
  onLoginId,
  onSignup,
  onClose,
}: {
  visible: boolean;
  onLoginId: () => void;
  onSignup: () => void;
  onClose: () => void;
}) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="아직 연결 안 됐어요"
      body={'가입한 뒤 내 정보에서 카카오를 연결하면\n로그인할 수 있어요.'}
      primary={{ label: '아이디로 로그인', onPress: onLoginId }}
      secondary={{ label: '회원가입', onPress: onSignup }}
      onClose={onClose}
    />
  );
}

/** a2 다른 기기 로그인으로 로그아웃됨. 「다시 로그인」 → 창을 닫고 s1 */
export function A2LoggedOutElsewhere({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="다시 로그인해 주세요"
      body="다른 기기에서 로그인해서 로그아웃되었어요."
      primary={{ label: '다시 로그인', onPress: onClose }}
      onClose={onClose}
    />
  );
}
