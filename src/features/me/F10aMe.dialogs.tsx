// F10a 알림창 a1 로그아웃 확인, 주인 탁유진
// 피그마 F10a 에는 확인 창이 없고 「로그아웃 → F1a s1」만 있다. 잘못 눌러도 나가지 않게 창을 먼저 띄운다(12.17 사용자 결정).

import { Sheet } from '@/ui/Sheet';

type Props = { visible: boolean; busy: boolean; onClose: () => void; onLogout: () => void };

/** a1 로그아웃할까요? 「로그아웃」 → 토큰을 지우고 시작 화면(F1a), 「취소」 → 창 닫기 */
export function A1Logout({ visible, busy, onClose, onLogout }: Props) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="로그아웃할까요?"
      body="다시 들어오려면 아이디나 카카오로 로그인해요."
      primary={{ label: '로그아웃', onPress: onLogout, busy }}
      secondary={{ label: '취소', onPress: onClose }}
      onClose={onClose}
    />
  );
}
