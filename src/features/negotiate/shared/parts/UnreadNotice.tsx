// 요청 뒤(또는 캐시로 들어온 뒤) 상세를 다시 읽지 못했을 때의 알림창, F3a, F3b 가 같이 쓴다. 피그마에 없음(글은 NegotiateRoute 첫 읽기 실패와 같음), 주인 진성민
// 화면에 남은 조건이 옛것일 수 있어, 다시 읽을 때까지 제안, 합의, 거절 대신 「다시 불러오기」와 「홈으로」(세션 만료처럼 계속 실패할 때 나갈 길)만 둔다. 쓰던 조건은 그대로 남는다.

import { Sheet } from '@/ui/Sheet';

/** 「다시 불러오기」가 실패했을 때 알림창 본문(a6, a9 도 같이 씀) */
export const RELOAD_FAILED_BODY = '최신 내용을 불러오지 못했어요.\n잠시 후 다시 눌러 주세요.';

export function UnreadNotice({ visible, busy, onReload, onHome }: { visible: boolean; busy: boolean; onReload: () => void; onHome: () => void }) {
  return (
    <Sheet
      visible={visible}
      tag={null}
      title="불러오지 못했어요"
      body={RELOAD_FAILED_BODY}
      primary={{ label: '다시 불러오기', onPress: onReload, busy }}
      secondary={{ label: '홈으로', onPress: onHome }}
      onClose={onReload}
    />
  );
}
