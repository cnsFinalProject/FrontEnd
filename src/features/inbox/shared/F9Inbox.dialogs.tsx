// 알림함 알림창, 주인 탁유진(16번)
// b4 「이 약속은 끝났어요」(F9b 2357:409), 보내지 못한 송금의 이유(피그마 없음, 글은 갚기 F6a 와 서버), a1 「알림을 불러오지 못했어요」(F9a 2353:562).

import { useState } from 'react';

import { Sheet } from '@/ui/Sheet';

import type { NoticeDialog } from './hooks/useOpenNotice';

type Props = {
  /** null 이면 닫힘 */
  shown: NoticeDialog | null;
  onOpen: () => void;
  onClose: () => void;
};

export function NoticeSheet({ shown, onOpen, onClose }: Props) {
  // 닫히며 흐려지는 동안에도 글을 그대로 둔다
  const [last, setLast] = useState(shown);
  if (shown !== null && shown !== last) setLast(shown);
  const ended = last?.kind !== 'failed';
  return (
    <Sheet
      visible={shown !== null}
      tag={null}
      title={last?.kind === 'failed' ? last.title : '이 약속은 끝났어요'}
      body={last?.body ?? ''}
      primary={{ label: ended ? '끝난 약속 보기' : '약속 보기', onPress: onOpen }}
      secondary={{ label: '닫기', onPress: onClose }}
      onClose={onClose}
    />
  );
}

/** a1. 덮개를 눌러도 닫지 않는다(빈 틀만 남지 않게) */
export function LoadFailedSheet({ visible, retrying, onRetry, onHome }: { visible: boolean; retrying: boolean; onRetry: () => void; onHome: () => void }) {
  return (
    <Sheet
      visible={visible}
      tone="warn"
      title="알림을 불러오지 못했어요"
      body="연결을 확인하고 다시 불러와 주세요."
      primary={{ label: '다시 불러오기', onPress: onRetry, busy: retrying }}
      secondary={{ label: '홈으로', onPress: onHome }}
      onClose={() => undefined}
    />
  );
}
