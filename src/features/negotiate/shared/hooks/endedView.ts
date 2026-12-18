// 협상 종료 화면 글 고르기 표(순수 함수), F3c(내가 끝냄) r1~r3, F3d(상대 쪽) d1~d3, 주인 진성민
// 사용자 12.17 결정 4: 한 틀(parts/EndedFrame) + 이 표(끝난 이유 × 누가)로 그린다. F3f(4.3.12)는 나중에 이 표에 줄만 더한다.
// 고르는 값: endReason, endedByRole, 끝날 때 남은 turnRole(24시간 지남에서 누가 답하지 않았는지, MISSING.md M4), myRole.
// 글은 피그마 1208 「F3c」(2029:707~720), 「F3d」(2029:725~738) 12.16 말풍선 규격: 작은 줄(lead) = 옛 제목 아래 문장, 큰 문장(title) = 옛 제목.
// 상대의 안전 멈춤(SAFETY_STOP)과 서명 전 그만둠(QUIT)은 둘 다 이유 없이 「협상이 끝났어요」(d1)로 똑같이 보인다.
// 둘 다 서명 단계에서 생겨서, 그만둠만 이유를 보이면 이유 없는 글이 안전 멈춤이라는 단서가 된다
// (기능명세 F-CTR-15, API 공통 데이터 정의 ContractCard 「SAFETY_STOP은 상대에게 다른 협상 종료와 구분되지 않게 보여 준다」).
// 상대의 거절, 연결 끊음(12.16 F3f 2029:329 「님이 거절했어요」, 2029:359 「연결을 끊었어요」), 24시간 지남, 5번 넘김은 이유를 보인다.
// 피그마 F3d 메모 1258:3893 「이유는 보이지 않음」은 명세보다 앞선 글이라 이 네 경우에는 따르지 않는다(12.17 점검 확인 2).
// 내가 「모르는 사람이에요」로 끊었으면(PEER_DENIED) F3c 틀에 F3f 변형 글 「모르는 사람이라고 끊었어요」 한 줄(결정 5). 「하린님에게도 알렸어요」까지 넣으면 말풍선이 세 줄로 꺾여 뺐다.
// 내 안전 멈춤(SAFETY_STOP)은 이 화면이 아니라 서명 쪽 멈춤(F4b, F4m)이라 null.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { kstDateOf, longDate } from '../../../../domain/dates.ts';
import { formatDeadline, parseDeadline } from '../../../../domain/remaining.ts';
import type { EndReason, PartyRole } from '../../../../types/index.ts';

/** 피그마 상태 이름. denied = 내가 「모르는 사람이에요」로 끊음(F3f 변형 글) */
export type EndedKind = 'r1' | 'r2' | 'r3' | 'denied' | 'd1' | 'd2' | 'd3' | 'peerRejected' | 'peerDenied';

export type EndedView = {
  /** 진입 파일: F3c(내가 끝냄), F3d(상대 쪽, 시간 지남, 5번 넘김) */
  screen: 'F3c' | 'F3d';
  kind: EndedKind;
  /** 말풍선 작은 줄 */
  lead: string;
  /** 말풍선 큰 문장 */
  title: string;
};

export type EndedInput = {
  endReason: EndReason | null;
  endedByRole: PartyRole | null | undefined;
  turnRole: PartyRole | null | undefined;
  myRole: PartyRole;
  endedAt: string | null | undefined;
  /** 상대 부름말 「도윤」 */
  peerCall: string;
};

/** 「11월 19일 18:40에 」. 시각이 없으면 빈 글(그 부분만 뺀다) */
function atText(endedAt: string | null | undefined): string {
  const time = parseDeadline(endedAt);
  return time === null ? '' : `${formatDeadline(time)}에 `;
}

/** 끝난 이유 × 누가 → 화면과 글. 내 안전 멈춤이면 null(서명 쪽 멈춤 화면) */
export function endedView({ endReason, endedByRole, turnRole, myRole, endedAt, peerCall }: EndedInput): EndedView | null {
  const at = atText(endedAt);
  const byMe = endedByRole != null && endedByRole === myRole;
  const iEnded = `${peerCall}님과의 협상을\n끝냈어요`;
  const ended = `${peerCall}님과의 협상이\n끝났어요`;
  /** 상대가 끝냄: 「11월 19일 18:40에\n도윤님이 거절했어요」(F3f 변형 글) */
  const peerDid = (kind: EndedKind, what: string): EndedView => ({ screen: 'F3d', kind, lead: at ? `${at.trimEnd()}\n${peerCall}님이 ${what}` : `${peerCall}님이 ${what}`, title: ended });
  switch (endReason) {
    case 'SAFETY_STOP':
      if (byMe) return null;
      break;
    case 'REJECTED':
      if (byMe) return { screen: 'F3c', kind: 'r1', lead: `${at}내가 거절했고,\n${peerCall}님에게도 알렸어요`, title: iEnded };
      if (endedByRole != null) return peerDid('peerRejected', '거절했어요');
      break;
    case 'QUIT':
      if (byMe) return { screen: 'F3c', kind: 'r2', lead: `${at}서명 전 약속을\n취소했고, ${peerCall}님에게도 알렸어요`, title: iEnded };
      // 상대가 그만둠은 상대의 안전 멈춤과 같은 d1(아래)
      break;
    case 'PEER_DENIED':
      if (byMe) return { screen: 'F3c', kind: 'denied', lead: at ? `${at.trimEnd()}\n모르는 사람이라고 끊었어요` : '모르는 사람이라고 끊었어요', title: iEnded };
      if (endedByRole != null) return peerDid('peerDenied', '연결을 끊었어요');
      break;
    case 'EXPIRED':
      // 끝날 때 차례가 나였으면 내가 답하지 않은 것(MISSING.md M4)
      if (turnRole === myRole) return { screen: 'F3c', kind: 'r3', lead: `24시간 동안 내가 답하지 않아\n${at}끝났어요`, title: ended };
      return { screen: 'F3d', kind: 'd2', lead: `24시간 동안 답이 없어\n${at}끝났어요`, title: ended };
    case 'COUNTER_LIMIT':
      return { screen: 'F3d', kind: 'd3', lead: `협상 횟수 5번을 다 써서\n${at}끝났어요`, title: ended };
    default:
      break;
  }
  // 상대의 안전 멈춤, 상대의 서명 전 그만둠, 모르는 이유(누가 끝냈는지 없음 포함): 이유 없이
  return { screen: 'F3d', kind: 'd1', lead: at ? `${at}협상이 끝났어요` : '협상이 끝났어요', title: ended };
}

/** 「협상 기록은 12월 19일에 지워져요」. 지우는 날(offersPurgeAt)이 없으면 null(줄을 숨김) */
export function purgeLine(offersPurgeAt: string | null | undefined): string | null {
  const time = parseDeadline(offersPurgeAt);
  if (time === null) return null;
  return `협상 기록은 ${longDate(kstDateOf(time))}에 지워져요`;
}
