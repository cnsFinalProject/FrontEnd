// 역제안을 보냈는데 그사이 5번을 다 쓴 알림창(COUNTER_LIMIT_EXCEEDED), F3a, F3b 가 같이 쓴다. 협상은 그대로라 받은 제안으로 돌아가 합의하거나 거절한다(F-CTR-12). 주인 진성민
// 피그마 F3f N2 「약속이 깨졌어요」 그림은 옛 규칙(6번째면 계약 파기)이라 제목만 쓰고, 본문과 버튼은 가안이다.

import { Sheet } from '@/ui/Sheet';

import { RELOAD_FAILED_BODY } from './UnreadNotice';

type Props = { visible: boolean; busy: boolean; failed: boolean; onReload: () => void; onHome: () => void };

export function CounterLimitNotice({ visible, busy, failed, onReload, onHome }: Props) {
  return (
    <Sheet
      visible={visible}
      tag="협상 횟수"
      title="역제안을 더 보낼 수 없어요"
      body={failed ? RELOAD_FAILED_BODY : '두 분이 역제안 5번을 다 썼어요.\n받은 제안에 합의하거나 거절해 주세요.'}
      primary={{ label: failed ? '다시 불러오기' : '받은 제안 보기', onPress: onReload, busy }}
      secondary={failed ? { label: '홈으로', onPress: onHome } : undefined}
      onClose={onReload}
    />
  );
}
