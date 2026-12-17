// F1h 이어서 알림창 a1 지금 비밀번호와 같아요(1649:1005), a2 아이디 확인이 필요해요(1649:1016), 주인 탁유진

import { Sheet } from '@/ui/Sheet';

/** a1 PASSWORD_SAME_AS_BEFORE. 「다시 설정하기」 → s1 새 비밀번호 칸 비움 */
export function A1SamePassword({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="지금 비밀번호와 같아요"
      body="다른 비밀번호를 설정해 주세요."
      primary={{ label: '다시 설정하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}

/**
 * a2 본인인증 없이 들어왔거나(새로고침, 주소로 바로) 재설정 토큰이 끝남(VERIFICATION_TOKEN_INVALID).
 * 「아이디가 기억 안 나요」 → F1h s1. 피그마의 「아이디 입력하기」(옛 F1k s1)는 빼기로 했다(12.17 사용자 결정)
 */
export function A2NeedIdentity({ visible, onFindAccount }: { visible: boolean; onFindAccount: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="아이디 확인이 필요해요"
      body={'비밀번호를 바꾸려면 먼저\n아이디와 본인인증을 확인해야 해요.'}
      primary={{ label: '아이디가 기억 안 나요', onPress: onFindAccount }}
      onClose={onFindAccount}
    />
  );
}
