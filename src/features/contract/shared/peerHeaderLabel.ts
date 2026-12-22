// 약속 카드(parts/PeerHeader) 읽기 도구 글, 주인 탁유진(4.5.2, PR #65 코드래빗)
// 카드는 하나로 묶어 읽는다: 총 금액, 이름(연체면 「연체 1일」), 「13만원 남음」, 막대 아래 회차 금액, 작은 알약, 알약 옆 글.
// 회차 막대(InstallmentBar)는 그림이라 읽기 도구에서 숨기므로, 막대 아래 회차 금액(barNotes, 「2-1회 7만원」, 「1회 10만원」)은
// 이 글에 막대 순서대로 넣는다. barNotes 를 넘기는 곳은 빌린 사람 약속 상세 F5c(hooks/useDetailData), 들어옴 F5b, F6e(나눈 회차가
// 있을 때만), 갚기 F6a, F6g s4 「남은 돈」 판이다. 빌려준 사람 약속 상세 F5a 는 barNotes 없이 예전 글 그대로다.
// 회차가 7칸 이상이면 막대 아래 글을 화면에서 빼므로(domain/barNotes, PR #65 진성민) 이 글에도 넣지 않는다(다음 받을 날 타일이 읽힘).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import { shownBarNotes } from '../../../domain/barNotes.ts';
import type { DetailCardView } from '../../../domain/contractDetail.ts';

export function peerHeaderLabel(card: DetailCardView, peerName: string | null, barNotes?: Readonly<Record<string, string>> | null): string {
  const small = card.smallPill;
  const smallText = small.kind === 'today' ? small.text : [small.pill.front, small.pill.back].filter(Boolean).join(' ');
  const who = card.overduePill ? `${card.overduePill.front} ${card.overduePill.back ?? ''}`.trim() : (peerName ?? '');
  const shown = shownBarNotes(card.bars.length, barNotes);
  const notes = shown ? card.bars.map((bar) => shown[bar.key]) : [];
  return [card.total, who, `${card.remaining} 남음`, ...notes, smallText, card.paidNote].filter(Boolean).join(', ');
}
