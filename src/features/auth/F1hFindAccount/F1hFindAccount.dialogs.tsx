// F1h 알림창 a1 인증번호가 맞지 않아요(1649:781), a2 인증 시간이 지났어요(1649:793), a3 가입한 아이디가 없어요(1649:804), 주인 탁유진

import { Sheet } from '@/ui/Sheet';

/** a1 「다시 입력하기」 → 6칸 비우고 s1, 「인증번호 다시 받기」 → 새 번호 */
export function A1CodeWrong({ visible, onRetype, onResend }: { visible: boolean; onRetype: () => void; onResend: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="인증번호가 맞지 않아요"
      body={'문자로 받은 6자리를\n다시 확인해 주세요.'}
      primary={{ label: '다시 입력하기', onPress: onRetype }}
      secondary={{ label: '인증번호 다시 받기', onPress: onResend }}
      onClose={onRetype}
    />
  );
}

/** a2 「인증번호 다시 받기」 → 타이머 3:00부터 */
export function A2CodeExpired({ visible, onResend, onClose }: { visible: boolean; onResend: () => void; onClose: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="인증 시간이 지났어요"
      body={'3분 안에 입력해야 해요.\n인증번호를 다시 받아 주세요.'}
      primary={{ label: '인증번호 다시 받기', onPress: onResend }}
      onClose={onClose}
    />
  );
}

/** a3 ACCOUNT_NOT_FOUND. 「회원가입」 → F1b s1, 「다시 확인하기」 → s1 */
export function A3NoAccount({ visible, onSignup, onRecheck }: { visible: boolean; onSignup: () => void; onRecheck: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="가입한 아이디가 없어요"
      body={'이 본인 정보로 가입한 계정이 없어요.\n가입부터 해 주세요.'}
      primary={{ label: '회원가입', onPress: onSignup }}
      secondary={{ label: '다시 확인하기', onPress: onRecheck }}
      onClose={onRecheck}
    />
  );
}
