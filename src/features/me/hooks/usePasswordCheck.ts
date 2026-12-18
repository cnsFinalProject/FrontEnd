// 지금 비밀번호 확인(API-USR-24), F10d 와 F10f 가 같이 쓴다. 주인 탁유진
// 두 화면 모두 비밀번호 칸 하나 → 확인 → 맞으면 용도에 묶인 확인 토큰(5분, 한 번)을 화면에만 두고 다음 요청에 보낸다.
// 틀리면(CURRENT_PASSWORD_MISMATCH) 화면이 알림창(F10d a1, F10f a2)을 띄우게 wrong 을 켠다. 그 밖의 실패는 토스트.
// 토큰은 주소, 저장소, 로그에 넣지 않는다. 화면을 떠나면 사라진다.

import { useState } from 'react';

import { useCheckPassword } from '@/api/auth';
import { isApiError } from '@/api/client';
import { passwordCheckAlive } from '@/domain/accountManage';
import { useSingleFlight } from '@/lib/useSingleFlight';
import type { PasswordCheckPurpose } from '@/types';
import { toast } from '@/ui/toast';

/** 확인한 결과: 다음 요청에 보낼 토큰과 확인한 때 */
export type PasswordChecked = { token: string; checkedAt: number };

export function usePasswordCheck(purpose: PasswordCheckPurpose) {
  const request = useCheckPassword();
  const once = useSingleFlight();
  const [checked, setChecked] = useState<PasswordChecked | null>(null);
  const [wrong, setWrong] = useState(false);

  /** 지금 비밀번호를 확인한다. 맞으면 onChecked(다음 단계로) */
  const check = (password: string, onChecked?: (result: PasswordChecked) => void) =>
    once((done) => {
      if (password.length === 0) return done();
      request.mutate(
        { password, purpose },
        {
          onSuccess: ({ verificationToken }) => {
            const result = { token: verificationToken, checkedAt: Date.now() };
            setChecked(result);
            onChecked?.(result);
          },
          onError: (error) => {
            if (isApiError(error) && error.code === 'CURRENT_PASSWORD_MISMATCH') setWrong(true);
            else toast(isApiError(error) ? error.message : '잠시 뒤 다시 해 주세요.');
          },
          onSettled: () => done(),
        },
      );
    });

  /**
   * 보내기 직전에 토큰을 꺼낸다. 5분이 다 되어 가면 버리고 null(화면이 다시 확인하게 한다).
   * 서버가 VERIFICATION_TOKEN_INVALID 로 거절할 때도 forget() 으로 버린다
   */
  const take = (): PasswordChecked | null => {
    if (checked && passwordCheckAlive(checked.checkedAt, Date.now())) return checked;
    setChecked(null);
    return null;
  };

  return {
    checked,
    checking: request.isPending,
    check,
    take,
    /** 비밀번호를 고쳐 쓰거나, 토큰을 썼거나, 서버가 거절하면 버린다 */
    forget: () => setChecked(null),
    /** 틀렸을 때 알림창 */
    wrong,
    closeWrong: () => setWrong(false),
  };
}
