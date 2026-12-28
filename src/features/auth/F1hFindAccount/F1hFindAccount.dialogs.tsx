// F1h 알림창 a3 가입한 아이디가 없어요(1649:804), 주인 탁유진
// a1 인증번호 틀림(1649:781), a2 인증 시간 지남(1649:793)은 문자 인증용이라 포트원 창으로 바꾸며 뺐다(12.19 결정).

import { RESET_IDENTITY_MISMATCH_TEXT } from '@/domain/pinCheck';
import { Sheet } from '@/ui/Sheet';

/** 로그인한 채(F10d 에서) 열었을 때 로그인, 회원가입 대신 두는 버튼. 피그마에 없는 임시 문구(src/api/MISSING.md) */
export const BACK_TO_PASSWORD = '비밀번호 바꾸기로 돌아가기';

type A3Props = {
  visible: boolean;
  onSignup: () => void;
  onRecheck: () => void;
  /** 로그인한 채 열었을 때만. 이미 가입한 사람이라 「회원가입」 대신 온 화면으로 */
  onPassword?: () => void;
};

/** a3 ACCOUNT_NOT_FOUND. 「회원가입」 → F1b s1, 「다시 확인하기」 → s1. 로그인한 채면 다른 사람 휴대폰으로 인증한 것이라 가입시키지 않는다 */
export function A3NoAccount({ visible, onSignup, onRecheck, onPassword }: A3Props) {
  const recheck = { label: '다시 확인하기', onPress: onRecheck };
  if (onPassword) {
    return (
      <Sheet
        visible={visible}
        tag={null}
        title="가입한 아이디가 없어요"
        body={`이 본인 정보로 가입한 계정이 없어요.\n${RESET_IDENTITY_MISMATCH_TEXT}`}
        primary={recheck}
        secondary={{ label: BACK_TO_PASSWORD, onPress: onPassword }}
        onClose={onRecheck}
      />
    );
  }
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="가입한 아이디가 없어요"
      body={'이 본인 정보로 가입한 계정이 없어요.\n가입부터 해 주세요.'}
      primary={{ label: '회원가입', onPress: onSignup }}
      secondary={recheck}
      onClose={onRecheck}
    />
  );
}
