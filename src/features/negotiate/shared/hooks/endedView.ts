// 협상 종료 화면 글 고르기 표(순수 함수), F3c(내가 끝냄), F3d(상대 쪽), F3f(이유별), 주인 진성민
// 사용자 12.17 결정 4: 한 틀(parts/EndedFrame) + 이 표(끝난 이유 × 누가)로 그린다. F3f 가 그린 이유는 모두 F3f 글, 나머지만 F3c, F3d 글이다:
//   F3c = r1 내가 거절, r3 내 차례에 24시간 / F3d = d1 이유를 숨김, d2 24시간이 지났는데 답을 기다리던 제안이 없었거나(제안 전, 거둔 뒤, 합의를 푼 뒤) 모름
//   F3f = s1 상대 차례에 24시간, s2 역제안 5번 넘김, 상대가 거절, 상대가 연결 끊음, 내가 연결 끊음, 내가 서명 전에 그만둠
// 고르는 값: endReason, endedByRole, 마지막 제안과 끝날 때 남은 turnRole(24시간 지남에서 누가 답하지 않았는지, silentRole, MISSING.md M4), myRole.
// 글은 피그마 1208 「F3c」(2029:707~720), 「F3d」(2029:725~738), 「F3f」(1258:46433, 2029:23~198) 12.16 말풍선 규격.
// 상대의 안전 멈춤(SAFETY_STOP)과 서명 전 그만둠(QUIT)은 둘 다 이유 없이 「협상이 끝났어요」(d1)로 똑같이 보인다.
// 둘 다 서명 단계에서 생겨서, 그만둠만 이유를 보이면 이유 없는 글이 안전 멈춤이라는 단서가 된다
// (기능명세 F-CTR-15, API 공통 데이터 정의 ContractCard 「SAFETY_STOP은 상대에게 다른 협상 종료와 구분되지 않게 보여 준다」).
// API v0.6.46 부터 서버도 상대에게는 SAFETY_STOP 대신 QUIT 을 준다. 그래서 피그마 F3f 변형 「하린님이 그만뒀어요」(2029:159)는 쓰지 않는다:
// QUIT 을 받은 사람은 상대가 그만둔 것인지 안전 확인에서 멈춘 것인지 알 수 없고, 명세는 「그냥 협상 종료로만」이다. d1 에는 이유 타일도 붙이지 않는다.
// 상대의 거절, 연결 끊음, 24시간 지남, 5번 넘김은 이유를 보인다. 피그마 F3d 메모 1258:3893 「이유는 보이지 않음」은 명세보다 앞선 글이라 이 네 경우에는 따르지 않는다(12.17 점검 확인 2).
// 내 안전 멈춤(SAFETY_STOP)은 이 화면이 아니라 서명 쪽 멈춤(F4b, F4m)이라 null.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { kstDateOf, longDate } from '../../../../domain/dates.ts';
import { formatDeadline, parseDeadline } from '../../../../domain/remaining.ts';
import type { EndReason, Offer, PartyRole } from '../../../../types/index.ts';

/** F3c, F3d: 말풍선 두 줄(작은 줄 = 끝난 때, 큰 문장) */
type PlainView = {
  /** 진입 파일: F3c(내가 끝냄), F3d(상대 쪽, 이유 숨김) */
  screen: 'F3c' | 'F3d';
  kind: 'r1' | 'r3' | 'd1' | 'd2';
  /** 말풍선 작은 줄 */
  lead: string;
  /** 말풍선 큰 문장 */
  title: string;
};

/** 판 맨 위 이유 타일. icon: clock = 시간 지남, cross = 거절, unlink = 연결 끊음, pause = 서명 전 그만둠 */
export type EndedReasonRow = {
  icon: 'clock' | 'cross' | 'unlink' | 'pause';
  title: string;
  sub?: string;
  /** 「11월 18일 18:40에 보낸 역제안」. 협상 기록에서 온 줄이라 기록을 지운 뒤에는 화면이 숨긴다 */
  sentSub?: string;
};

/** F3f: 첫 줄 = 누가, 큰 문장 = 무슨 일, 아래 작은 줄 = 끝난 때, 판 맨 위 = 이유 타일 */
export type ReasonView = {
  screen: 'F3f';
  kind: 'expired' | 'counterLimit' | 'peerRejected' | 'peerDenied' | 'iDenied' | 'iQuit';
  otter: 'peek' | 'scratchSweat' | 'comfort';
  /** 상대가 한 일이면 사람 줄(이름 원 + 이름 + 글), 아니면 글 한 줄 */
  lead: { kind: 'person'; name: string; text: string } | { kind: 'note'; text: string };
  title: string;
  /** 「11월 19일 18:40에 끝났어요」. 시각이 없으면 null(줄을 숨김) */
  foot: string | null;
  /** 이유 타일. 5번 넘김은 없음(사용자 12.16, 카드 뺌) */
  reason: EndedReasonRow | null;
  /** 진행바 칸(0부터). 협상 = 1, 서명 전 그만둠 = 2 */
  step: 1 | 2;
};

export type EndedView = PlainView | ReasonView;

export type EndedInput = {
  endReason: EndReason | null;
  endedByRole: PartyRole | null | undefined;
  turnRole: PartyRole | null | undefined;
  /** 마지막 제안. 「11월 18일 18:40에 보낸 역제안」과, 24시간이 지났을 때 누가 답하지 않았는지에 쓴다 */
  latestOffer: Pick<Offer, 'proposerRole' | 'round' | 'status' | 'createdAt'> | null | undefined;
  myRole: PartyRole;
  endedAt: string | null | undefined;
  /** 상대 이름 「이하린」 */
  peerName: string;
  /** 상대 부름말 「하린」 */
  peerCall: string;
};

/** 「11월 19일 18:40에 」. 시각이 없으면 빈 글(그 부분만 뺀다) */
function atText(at: string | null | undefined): string {
  const time = parseDeadline(at);
  return time === null ? '' : `${formatDeadline(time)}에 `;
}

type Latest = EndedInput['latestOffer'];

/**
 * 24시간이 지났을 때 받은 제안에 답하지 않은 사람 = 답을 기다리던 마지막 제안을 받은 쪽.
 * 차례(turnRole)만으로는 정하지 않는다: 첫 제안 전, 제안을 거둔 뒤, 합의를 푼 뒤(API-CTR-21)에는 차례인 사람에게 답할 제안이 없어서
 * 「답하지 않았어요」가 사실과 다르다. 그때와 두 값이 어긋날 때는 null(누구인지 적지 않음)
 */
function silentRole(turnRole: PartyRole | null | undefined, latest: Latest): PartyRole | null {
  if (latest?.status !== 'PROPOSED' && latest?.status !== 'EXPIRED') return null;
  const receiver = latest.proposerRole === 'LENDER' ? 'BORROWER' : 'LENDER';
  return turnRole && turnRole !== receiver ? null : receiver;
}

/** 「11월 18일 18:40에 보낸 역제안」. 상대가 답할 내 제안이 아니면(상대 제안, 거둔 제안, 없음) undefined */
function sentText(latest: Latest, myRole: PartyRole): string | undefined {
  if (!latest || latest.proposerRole !== myRole || latest.status === 'WITHDRAWN') return undefined;
  const at = atText(latest.createdAt);
  return at ? `${at}보낸 ${latest.round > 1 ? '역제안' : '제안'}` : undefined;
}

/** 끝난 이유 × 누가 → 화면과 글. 내 안전 멈춤이면 null(서명 쪽 멈춤 화면) */
export function endedView({ endReason, endedByRole, turnRole, latestOffer, myRole, endedAt, peerName, peerCall }: EndedInput): EndedView | null {
  const at = atText(endedAt);
  const byMe = endedByRole != null && endedByRole === myRole;
  const byPeer = endedByRole != null && !byMe;
  const ended = `${peerCall}님과의 협상이\n끝났어요`;
  const foot = at ? `${at}끝났어요` : null;
  const peer = (text: string) => ({ kind: 'person' as const, name: peerName, text });
  // 내가 끝낸 셋(거절, 그만둠, 끊음): 알림은 가지 않고 상대가 여는 화면만 바뀐다(F-CTR-14). 그래서 피그마 「…님에게도 알렸어요」 대신 상대 화면에 실제로 보이는 것을 적는다.
  // 거절은 상대도 그대로 보고, 그만둠은 이유 없이 끝난 것만(d1), 「모르는 사람이에요」는 끊은 것만 본다
  switch (endReason) {
    case 'SAFETY_STOP':
      if (byMe) return null;
      break;
    case 'REJECTED':
      if (byMe) return { screen: 'F3c', kind: 'r1', lead: `${at}내가 거절했고,\n${peerCall}님 화면에도 보여요`, title: `${peerCall}님과의 협상을\n끝냈어요` };
      if (byPeer) {
        const reason: EndedReasonRow = { icon: 'cross', title: `${peerCall}님이 거절했어요`, sentSub: sentText(latestOffer, myRole) };
        return { screen: 'F3f', kind: 'peerRejected', otter: 'comfort', lead: peer('님이 거절했어요'), title: '협상이\n끝났어요', foot, reason, step: 1 };
      }
      break;
    case 'QUIT':
      if (byMe) {
        const reason: EndedReasonRow = { icon: 'pause', title: '서명 전에 내가 그만뒀어요', sub: `${peerCall}님 화면에는 끝났다고만 보여요` };
        return { screen: 'F3f', kind: 'iQuit', otter: 'comfort', lead: { kind: 'note', text: '내가 그만뒀어요' }, title: '서명 전에\n그만뒀어요', foot, reason, step: 2 };
      }
      // 상대가 그만둠은 상대의 안전 멈춤과 같은 d1(아래)
      break;
    case 'PEER_DENIED':
      if (byMe) {
        const reason: EndedReasonRow = { icon: 'unlink', title: '모르는 사람이라고 끊었어요', sub: `${peerCall}님 화면에는 끊었다고만 보여요` };
        return { screen: 'F3f', kind: 'iDenied', otter: 'comfort', lead: { kind: 'note', text: '내가 연결을 끊었어요' }, title: '협상을\n끝냈어요', foot, reason, step: 1 };
      }
      if (byPeer) {
        const reason: EndedReasonRow = { icon: 'unlink', title: `${peerCall}님이 연결을 끊었어요`, sub: '협상 중에 끊으면 바로 끝나요' };
        return { screen: 'F3f', kind: 'peerDenied', otter: 'comfort', lead: peer('님이 연결을 끊었어요'), title: '협상이\n끝났어요', foot, reason, step: 1 };
      }
      break;
    case 'EXPIRED': {
      const silent = silentRole(turnRole, latestOffer);
      // 상대 제안에 내가 답하지 않은 것(MISSING.md M4)
      if (silent === myRole) return { screen: 'F3c', kind: 'r3', lead: `24시간 동안 내가 답하지 않아\n${at}끝났어요`, title: ended };
      // 답을 기다리던 제안이 없었으면(상대가 거둔 것 포함) 누가 답하지 않았는지도, 거뒀다는 것도 적지 않는다
      if (silent === null) return { screen: 'F3d', kind: 'd2', lead: `24시간 동안 답이 없어\n${at}끝났어요`, title: ended };
      const reason: EndedReasonRow = { icon: 'clock', title: '24시간 동안 답이 없었어요', sentSub: sentText(latestOffer, myRole) };
      return { screen: 'F3f', kind: 'expired', otter: 'peek', lead: peer('님이 답하지 않았어요'), title: '24시간이 지나\n협상이 끝났어요', foot, reason, step: 1 };
    }
    case 'COUNTER_LIMIT':
      return { screen: 'F3f', kind: 'counterLimit', otter: 'scratchSweat', lead: { kind: 'note', text: '역제안 5번을 다 썼어요' }, title: '약속이\n깨졌어요', foot, reason: null, step: 1 };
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

export type PurgeNote = { text: string; purged: boolean };

/** 종료 화면 판 아래 줄: 지우는 때 전이면 purgeLine, 지났으면 「협상 기록이 지워졌어요」(purged) */
export function purgeNote(offersPurgeAt: string | null | undefined, now: number): PurgeNote | null {
  const time = parseDeadline(offersPurgeAt);
  const text = purgeLine(offersPurgeAt);
  if (time === null || text === null) return null;
  return now >= time ? { text: '협상 기록이 지워졌어요', purged: true } : { text, purged: false };
}
