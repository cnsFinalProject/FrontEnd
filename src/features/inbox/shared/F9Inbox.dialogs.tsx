// 알림함 알림창, 주인 탁유진(16번)
// b4 「이 약속은 끝났어요」(F9b 2357:409), 보내지 못한 송금의 이유(피그마 없음, 글은 갚기 F6a 와 서버), a1 「알림을 불러오지 못했어요」(F9a 2353:562),
// 내 계정 알림 둘(12-28 결정, 피그마 없음): PIN 이 아직 잠겨 있으면 F1j, 다른 휴대폰 로그인이면 F10d 로 가는 버튼.
// 은행이 돌려보낸 갚기(F6a a6, F6b a6)만 「다시 갚기」, 「나중에 갚기」이고, 나머지의 보조 버튼은 「닫기」다. 덮개와 뒤로 키는 늘 닫기만 한다(알림함 그대로).

import { useState } from 'react';

import { Sheet } from '@/ui/Sheet';

import type { NoticeDialog } from './hooks/useOpenNotice';

const ACCOUNT_TEXT = {
  pin: { title: 'PIN이 잠겨 있어요', body: 'PIN을 5번 틀려서 송금과 갚기만 잠겼어요.\n새 PIN을 정하면 다시 쓸 수 있어요.', open: 'PIN 다시 정하기' },
  session: { title: '다른 휴대폰에서 로그인했어요', body: '내가 한 로그인이 아니면\n비밀번호를 바꿔 주세요.', open: '비밀번호 바꾸기' },
} as const;

/** 제목, 글, 주 버튼(onOpen) */
function textOf(dialog: NoticeDialog): { title: string; body: string; open: string } {
  if (dialog.kind === 'account') return ACCOUNT_TEXT[dialog.account];
  if (dialog.kind === 'ended') return { title: '이 약속은 끝났어요', body: dialog.body, open: '끝난 약속 보기' };
  return { title: dialog.title, body: dialog.body, open: '약속 보기' };
}

type Props = {
  /** null 이면 닫힘 */
  shown: NoticeDialog | null;
  /** 끝난 약속, 약속 상세, 새 PIN 설정, 비밀번호 바꾸기 */
  onOpen: () => void;
  /** 갚기 화면 */
  onRepay: () => void;
  onClose: () => void;
};

export function NoticeSheet({ shown, onOpen, onRepay, onClose }: Props) {
  // 닫히며 흐려지는 동안에도 글을 그대로 둔다
  const [last, setLast] = useState(shown);
  if (shown !== null && shown !== last) setLast(shown);
  const { title, body, open } = last ? textOf(last) : { title: '', body: '', open: '' };
  const again = last?.kind === 'failed' ? last.again : null;
  return (
    <Sheet
      visible={shown !== null}
      tag={null}
      title={title}
      body={body}
      primary={again ? { label: again.primary, onPress: onRepay } : { label: open, onPress: onOpen }}
      secondary={again ? { label: again.secondary, onPress: onOpen } : { label: '닫기', onPress: onClose }}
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
