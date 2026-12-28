// F2e 연결 안 됨: 주소 값(끝난 이유, 끝낸 사람) → 구역, 글, 버튼 (순수 함수), 주인 진성민
// 피그마 1208 프론트 F2e 1258:14970 (12.16 A2, 결과_F2e_1216.md). API 를 부르지 않는다(WBS 4.3.9).
// 들어오는 화면(F2a, F2d)이 읽은 endReason, endedByRole 을 주소 값 reason, by 로, QR 을 찍은 뒤 3분 지남이면 scanned=1 을 넘기고, 상대 이름은 주소에 넣지 않는다(이름은 URL 에 넣지 않음).
// 이름은 화면이 캐시의 상세에서 꺼내 넘기고, 없으면(새로고침, 다른 기기) 이름 없는 라벨 줄로 그린다(사용자 12.17 결정 4).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { callName } from '../../../../../domain/people.ts';

/** F2e 가 받는 끝난 이유. INVITE_WITHDRAWN 은 받지 않는다(거둔 쪽은 홈, 받은 쪽은 F2c a4) */
export type NotConnectedReason = 'CONNECT_REJECTED' | 'CONNECT_CANCELLED' | 'CONNECT_EXPIRED' | 'INVITE_DECLINED' | 'INVITE_EXPIRED';
/** 끝낸 사람. 주소 값 by */
export type EndedBy = 'ME' | 'PEER';

const REASONS: readonly NotConnectedReason[] = ['CONNECT_REJECTED', 'CONNECT_CANCELLED', 'CONNECT_EXPIRED', 'INVITE_DECLINED', 'INVITE_EXPIRED'];

/** 피그마 구역(변형 포함). s1 내가 끝냄, s2 상대가 끝냄, s3 시간 지남 */
export type NotConnectedVariant =
  /** 내가 「아니에요」 */
  | 's1'
  /** 내가 「연결 끊기」 */
  | 's1Cancel'
  /** 상대가 「아니에요」 */
  | 's2'
  /** 상대가 「연결 끊기」 */
  | 's2Cancel'
  /** 상대가 초대 거절(보낸 사람이 봄) */
  | 's2InviteDeclined'
  /** QR 3분 지남, 찍기 전(F2a 가 QR 을 기다리던 중) */
  | 's3'
  /** QR 3분 지남, 찍은 뒤(F2d 쪽 만료 전부, F2a 에서 찍힌 뒤 만료). 라벨 줄만 다름(사용자 12.17 결정) */
  | 's3Scanned'
  /** 초대 3분 지남 */
  | 's3Invite';

export type NotConnectedAction = 'reconnect' | 'reinvite' | 'home';

/** 판 안 행 타일. noContract 「약속은 만들어지지 않았어요」, notified 「하린님 화면에도 보여요」, recordedMine 「끊은 사실이…」, recordedPeer 「끊긴 사실이…」 */
export type NotConnectedRow = { key: 'noContract' | 'notified' | 'recordedMine' | 'recordedPeer'; title: string; sub: string };

export type NotConnectedView = {
  variant: NotConnectedVariant;
  /** 말풍선 첫 줄: 이름이 있으면 사람 줄, 없으면 라벨 줄 */
  lead: { kind: 'person'; name: string; text: string } | { kind: 'note'; text: string };
  /** 말풍선 큰 문장 */
  title: string;
  rows: NotConnectedRow[];
  /** 판 아래 안내 한 줄. 없으면 null */
  note: string | null;
  primary: NotConnectedAction;
  secondary: NotConnectedAction;
};

/**
 * 주소 값을 읽는다. 모르는 이유는 null, 끝낸 사람을 모르면 ME(상대가 끝냈다고 잘못 알리지 않게).
 * scanned 는 '1' 일 때만 true(QR 을 찍은 뒤 3분 지남). 없으면 찍기 전으로 본다
 */
export function parseNotConnected(
  reason: string | undefined,
  by: string | undefined,
  scanned?: string,
): { reason: NotConnectedReason | null; by: EndedBy; scanned: boolean } {
  const known = REASONS.find((item) => item === reason) ?? null;
  return { reason: known, by: by === 'PEER' ? 'PEER' : 'ME', scanned: scanned === '1' };
}

/** 이유와 끝낸 사람(, QR 을 찍은 뒤인지) → 구역. 이유가 없거나 모르면 s1 변형(내가 연결 끊기, 가장 중립인 글) */
export function notConnectedVariant(reason: NotConnectedReason | null, by: EndedBy, scanned = false): NotConnectedVariant {
  switch (reason) {
    case 'CONNECT_REJECTED':
      return by === 'PEER' ? 's2' : 's1';
    case 'CONNECT_CANCELLED':
      return by === 'PEER' ? 's2Cancel' : 's1Cancel';
    case 'CONNECT_EXPIRED':
      return scanned ? 's3Scanned' : 's3';
    case 'INVITE_DECLINED':
      return 's2InviteDeclined';
    case 'INVITE_EXPIRED':
      return 's3Invite';
    default:
      return 's1Cancel';
  }
}

/**
 * 이름 있는 라벨 줄 뒤 글(피그마) / 이름 없을 때 라벨 줄(사용자 12.17 결정 4, 새로 넣은 글). s3 은 사람 없는 라벨.
 * 「QR은 3분 안에 찍어야 해요」는 찍기 전 만료에만, 찍은 뒤 만료는 「연결을 마치기 전에 3분이 지났어요」(사용자 12.17 결정)
 */
const LEAD: Record<NotConnectedVariant, { withName: string | null; noName: string }> = {
  s1: { withName: '님이 아니었어요', noName: '상대가 아니었어요' },
  s1Cancel: { withName: '님 확인 전이었어요', noName: '상대 확인 전이었어요' },
  s2: { withName: '님이 아니라고 했어요', noName: '상대가 아니라고 했어요' },
  s2Cancel: { withName: '님이 연결을 끊었어요', noName: '상대가 연결을 끊었어요' },
  s2InviteDeclined: { withName: '님이 거절했어요', noName: '상대가 거절했어요' },
  s3: { withName: null, noName: 'QR은 3분 안에 찍어야 해요' },
  s3Scanned: { withName: null, noName: '연결을 마치기 전에 3분이 지났어요' },
  s3Invite: { withName: '님이 받지 않았어요', noName: '상대가 받지 않았어요' },
};

const TITLE: Record<NotConnectedVariant, string> = {
  s1: '연결을 끊었어요',
  s1Cancel: '연결을 끊었어요',
  s2: '연결이 끊겼어요',
  s2Cancel: '연결이 끊겼어요',
  s2InviteDeclined: '연결이 안 됐어요',
  s3: '3분이 지났어요',
  s3Scanned: '3분이 지났어요',
  s3Invite: '3분이 지났어요',
};

const NOTE: Record<NotConnectedVariant, string | null> = {
  s1: '아는 사람이면 처음부터 다시 연결해요',
  s1Cancel: '아는 사람이면 처음부터 다시 연결해요',
  s2: '아는 사람인지 다시 확인해 주세요',
  s2Cancel: '아는 사람인지 다시 확인해 주세요',
  s2InviteDeclined: '아는 사람이면 다시 초대할 수 있어요',
  s3: null,
  s3Scanned: null,
  s3Invite: '초대는 3분 안에 받아야 해요',
};

const ACTIONS: Record<NotConnectedVariant, [NotConnectedAction, NotConnectedAction]> = {
  s1: ['reconnect', 'home'],
  s1Cancel: ['reconnect', 'home'],
  // 상대가 끝냈으면 주 버튼은 홈(피그마 A2)
  s2: ['home', 'reconnect'],
  s2Cancel: ['home', 'reconnect'],
  s2InviteDeclined: ['reinvite', 'home'],
  s3: ['reconnect', 'home'],
  s3Scanned: ['reconnect', 'home'],
  s3Invite: ['reinvite', 'home'],
};

function rowsOf(variant: NotConnectedVariant, peerCall: string | null): NotConnectedRow[] {
  const noContract: NotConnectedRow = { key: 'noContract', title: '약속은 만들어지지 않았어요', sub: '두 사람 모두 연결 전으로 돌아가요' };
  const lock = { sub: '아무도 고치거나 지울 수 없어요' };
  if (variant === 's1' || variant === 's1Cancel') {
    // 알림은 가지 않고 상대가 열어 둔 화면만 바뀐다(F-CTR-06, F-NTF-04-1). 그래서 피그마 「…님께도 알렸어요 / …님 화면도 연결 전으로 돌아가요」 대신
    return [
      noContract,
      { key: 'notified', title: `${peerCall ? `${peerCall}님` : '상대'} 화면에도 보여요`, sub: '열어 둔 화면이 연결 전으로 돌아가요' },
      { key: 'recordedMine', title: '끊은 사실이 기록으로 남아요', ...lock },
    ];
  }
  if (variant === 's2' || variant === 's2Cancel') return [noContract, { key: 'recordedPeer', title: '끊긴 사실이 기록으로 남아요', ...lock }];
  return [noContract];
}

/**
 * F2e 가 그릴 것. peerName 은 실명 전체(캐시의 상세 peer.name), 없으면 null. scanned 는 주소 값 scanned(QR 을 찍은 뒤 3분 지남).
 * 라벨 줄은 이름이 있으면 사람 줄(「하 이하린 님이 아니었어요」), 없으면 이름 없는 라벨 줄
 */
export function notConnectedView(
  reason: NotConnectedReason | null,
  by: EndedBy,
  peerName: string | null,
  scanned = false,
): NotConnectedView {
  const variant = notConnectedVariant(reason, by, scanned);
  const name = peerName?.trim() || null;
  const lead = LEAD[variant];
  const [primary, secondary] = ACTIONS[variant];
  return {
    variant,
    lead: name && lead.withName ? { kind: 'person', name, text: lead.withName } : { kind: 'note', text: lead.noName },
    title: TITLE[variant],
    rows: rowsOf(variant, name ? callName(name) : null),
    note: NOTE[variant],
    primary,
    secondary,
  };
}

/**
 * 끝난 연결을 보던 화면(F2a, F2d)이 F2e 로 보낼지. 내가 끝냈으면 늘 보낸다.
 * 상대가 끝냄(by PEER)은 보는 도중이면 그 자리 알림창(F2a a2 / F2d a3), 화면을 열었을 때 이미 끝나 있었으면(다시 열기) F2e.
 * 시간 지남(by null)은 그 자리 만료 알림창을 띄울 때만(expiredDialog: F2a 가 찍기 전 s2 를 보던 중, a1) 보는 도중 알림창이고,
 * 그 밖(F2a 찍힌 뒤 s3, s4, 만료 알림창이 없는 F2d)은 보는 도중이어도 F2e s3
 */
export function goesToNotConnected(by: EndedBy | null, watching: boolean, expiredDialog: boolean): boolean {
  if (by === 'ME' || !watching) return true;
  return by === null && !expiredDialog;
}

/**
 * 들어오는 화면이 F2e 로 보낼 주소 값. 상대 이름은 넣지 않는다.
 * scanned = QR 을 찍은 뒤였는지(F2d 는 늘 true, F2a 는 expiredAfterScan). 3분 지남일 때만 scanned=1 을 싣는다(캐시 없는 새로고침에서도 같은 글)
 */
export function notConnectedParams(contractId: number, reason: NotConnectedReason, by: EndedBy | null, scanned = false) {
  return {
    contractId: String(contractId),
    reason,
    ...(by ? { by } : {}),
    ...(reason === 'CONNECT_EXPIRED' && scanned ? { scanned: '1' } : {}),
  };
}
