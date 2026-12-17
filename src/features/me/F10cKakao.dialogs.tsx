// F10c 알림창 a1 카카오 로그인 뒤 확인(1649:511), a2 이미 다른 아이디에 연결된 카카오(1649:520), 주인 탁유진

import { Sheet } from '@/ui/Sheet';

/** a1 「연결하기」 → 카카오 연동(API-USR-15) 뒤 F10a + 토스트, 「취소」 → 창 닫고 s1 */
export function A1LinkKakao({ visible, busy, onClose, onLink }: { visible: boolean; busy: boolean; onClose: () => void; onLink: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="이 카카오 계정을 연결할까요?"
      body="이 카카오로 로그인할 수 있어요."
      primary={{ label: '연결하기', onPress: onLink, busy }}
      secondary={{ label: '취소', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a2 KAKAO_ALREADY_LINKED(409). 「닫기」 → 창 닫고 s1 */
export function A2KakaoTaken({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title={'이미 다른 아이디에\n연결된 카카오예요'}
      body="카카오 하나는 아이디 하나에만 연결돼요."
      primary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}
