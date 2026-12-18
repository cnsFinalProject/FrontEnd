// F10d 알림창: a1 지금 비밀번호가 맞지 않을 때(1649:947), 완료(1974:52), 주인 탁유진

import { Sheet } from '@/ui/Sheet';

/**
 * a1 「다시 입력하기」 → 창 닫고 s1(지금 비밀번호 칸을 비움), 「비밀번호 다시 설정」 → F1h s1 계정 찾기
 * (피그마의 F1k s2 는 없어져 F1h s1 로 간다, 12.17 결정)
 */
export function A1WrongCurrent({ visible, onRetry, onReset }: { visible: boolean; onRetry: () => void; onReset: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="지금 비밀번호가 맞지 않아요"
      body="다시 입력하거나 새로 설정해 주세요."
      primary={{ label: '다시 입력하기', onPress: onRetry }}
      secondary={{ label: '비밀번호 다시 설정', onPress: onReset }}
      onClose={onRetry}
    />
  );
}

/** 완료 「로그인하기」 → F1a. 서버가 모든 기기 세션을 끝냈으므로 닫아도 로그인으로 간다 */
export function DoneChanged({ visible, onLogin }: { visible: boolean; onLogin: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="done"
      title="비밀번호를 바꿨어요"
      body={'모든 기기에서 로그아웃됐어요.\n새 비밀번호로 다시 로그인해 주세요.'}
      primary={{ label: '로그인하기', onPress: onLogin }}
      onClose={onLogin}
    />
  );
}
