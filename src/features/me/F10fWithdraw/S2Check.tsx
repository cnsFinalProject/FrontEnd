// F10f s2 본인 확인(2 / 4): 지금 비밀번호 → 「탈퇴하기」(API-USR-24, WITHDRAW). 맞으면 s3, 틀리면 a2. 주인 탁유진
// F10d 와 같은 확인(me/hooks/usePasswordCheck)과 같은 칸(me/parts/PasswordInput)을 쓴다.

import { Button } from '@/ui/Button';
import { StepCard } from '@/ui/StepCard';

import { PasswordInput } from '../parts/PasswordInput';

type Props = { password: string; onChange: (value: string) => void; checking: boolean; onCheck: () => void };

export function S2Check({ password, onChange, checking, onCheck }: Props) {
  return (
    <StepCard header={{ index: 2, total: 4, title: '본인 확인' }} title="비밀번호를 입력해 주세요">
      <PasswordInput kind="current" value={password} onChangeText={onChange} disabled={checking} returnKeyType="go" onSubmit={onCheck} />
      <Button label="탈퇴하기" onPress={onCheck} disabled={password.length === 0} busy={checking} />
    </StepCard>
  );
}
