// F10f 알림창: a1 정말 탈퇴할까요?(1681:159), a2 비밀번호가 맞지 않을 때(1681:168), 주인 탁유진

import { Sheet } from '@/ui/Sheet';

/** a1 「탈퇴하기」(위험) → s2 본인 확인, 「그대로 쓰기」 → F10a. 덮개를 누르면 창만 닫는다 */
export function A1ReallyWithdraw(props: { visible: boolean; onWithdraw: () => void; onKeep: () => void; onClose: () => void }) {
  const { visible, onWithdraw, onKeep, onClose } = props;
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="정말 탈퇴할까요?"
      body="아이디, 카카오, 주계좌는 바로 지워져요."
      primary={{ label: '탈퇴하기', onPress: onWithdraw, danger: true }}
      secondary={{ label: '그대로 쓰기', onPress: onKeep }}
      onClose={onClose}
    />
  );
}

/** a2 「다시 입력하기」 → 창 닫고 s2(비밀번호 칸을 비움) */
export function A2WrongPassword({ visible, onRetry }: { visible: boolean; onRetry: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="비밀번호가 맞지 않아요"
      body="다시 입력해 주세요."
      primary={{ label: '다시 입력하기', onPress: onRetry }}
      onClose={onRetry}
    />
  );
}
