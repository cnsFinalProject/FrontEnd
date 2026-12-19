// F1h 알림창 a3 가입한 아이디가 없어요(1649:804), 주인 탁유진
// a1 인증번호 틀림(1649:781), a2 인증 시간 지남(1649:793)은 문자 인증용이라 포트원 창으로 바꾸며 뺐다(12.19 결정).

import { Sheet } from '@/ui/Sheet';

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
