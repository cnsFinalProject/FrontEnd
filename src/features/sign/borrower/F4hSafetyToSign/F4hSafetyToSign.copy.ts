// F4h 알림창 글, 피그마 「1208 프론트」 F4h a1, a2(s1)(1258:4892 둘레), 빌리는 사람, 주인 진성민
// a2(s6)는 F4e a1 과, a3(본인 확인)과 a4(다시 협상)는 F4c 와 글이 같아 shared/parts/SignDialogs.tsx 에 있다.

import type { CancelCopy } from '../../shared/parts/SignDialogs';

export const stopBody = (peerCall: string) => `경찰 112, 금융감독원 1332를 알려 드려요.\n${peerCall}님에게는 이유를 알리지 않아요.`;

/** a2 서명 전 */
export const cancelCopy = (): CancelCopy => ({
  title: '약속을 취소할까요?',
  body: '취소하면 협상이 끝나요.\n차용증은 만들어지지 않아요.',
  confirm: '약속 취소하기',
  keep: '돌아가기',
});
