// 약속 상세(F5a 받을 약속, F5c 갚을 약속)와 영수증(F6f)에 그릴 값과 글, 주인 탁유진
// 근거: 피그마 1208 F5a 2204:24(12.18), F5c 2243:1558(12.19), F6f 2327:41(12.20), 디자인 규칙 3.6(회차 막대).
// 회차 상태, 남은 돈, 연체 일수, 갚기 가능(payable), 남은 변경 횟수는 서버 값이다. 이 파일은 고르고 글로 바꾸기만 한다.
// 날짜 비교는 「오늘」 글과 「며칠부터 갚을 수 있어요」 안내 글에만 쓰고, 버튼을 켜고 끄는 데는 쓰지 않는다(AGENTS.md 4).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import { elapsedMs, type ClockStamp } from '../lib/elapsedClock.ts';
import type { ChangeRequest, ContractStatus, DocumentDetail, DocumentItem, Installment, InstallmentList, ReceiptContent, Role, TransferStatus } from '../types/index.ts';
import { roleText } from '../ui/roleText.ts';
import { dotDateOf, dotDateTimeOf, kstDateOf, shortDate, shortDateTimeOf, shortDateWithDay } from './dates.ts';
import { barViewsOf, dDayText, type BarState, type BarView, type StatusPillView } from './homeCards.ts';
import { moneyTight, withComma } from './money.ts';
import { callName } from './people.ts';
import { compareInstallmentLabel } from './schedule.ts';

type LedgerSource = Pick<Installment, 'installmentId' | 'label' | 'dueDate' | 'amount' | 'status' | 'overdueDays' | 'paidAt' | 'payable' | 'receiptDocumentId'>;

/** 회차 이름 「2-1회차」 */
export function installmentName(label: string): string {
  return `${label}회차`;
}

/**
 * 한 번에 갚는 약속(F6b): 살아 있는(대체되지 않은) 회차가 하나뿐인 약속. 1회차를 1-1, 1-2 로 나눈 약속은 아니다(F6a 글, 11번 결정).
 * 회차 수는 서버 값(API-TR-03)이다. 빌린 사람 화면만 이 갈래의 글을 쓴다(피그마 12.20 F6b 2316:31, 받는 사람 화면은 피그마에 없음)
 */
export function isOneShot(items: readonly Pick<Installment, 'label' | 'status'>[]): boolean {
  return visibleInstallments(items).length === 1;
}

/** 한 번에 갚는 약속의 회차 이름. 다음에 갚을 날 타일 오른쪽 「한 번에」(2316:90), 회차 원장과 보낼 돈 「한 번에 갚기」(2316:131, 2316:184) */
export const ONE_SHOT_NAME = '한 번에';
export const ONE_SHOT_TURN = '한 번에 갚기';
/** 약속 카드 알약 옆 글(2316:69) */
export const ONE_SHOT_NOTE = '한 번에 갚는 약속이에요';

/** 부름말 「하린님」. 상대 이름이 없으면(서버가 아직 비워 줌) 「상대방」 */
export function peerCall(name: string | null | undefined): string {
  const call = name ? callName(name) : '';
  return call ? `${call}님` : '상대방';
}

/**
 * 약속 상세(F5c s3)에 보일 기억한 답: 이 약속 상대(빌려준 사람)의 답만. API-AI-09 는 빌려준 사람별로 기억한 답을 모두 주고(F-AI-03),
 * 답에 약속 번호나 사람 번호가 없어 이름(lenderName)으로 가른다(이름이 같은 두 사람은 함께 보임, src/api/MISSING.md).
 * 이름이 null 이면 누구 약속인지와 상관없는 나 자신에 대한 답(다음 돈이 들어오는 날)이라 어느 약속에서나 보인다.
 * 상대 이름을 아직 모르면(서버가 비워 줌) 가르지 않는다
 */
export function peerMemories<T extends { lenderName: string | null }>(memories: readonly T[], peerName: string | null | undefined): T[] {
  return peerName ? memories.filter((memory) => memory.lenderName === null || memory.lenderName === peerName) : [...memories];
}

/** 대체된 회차(SUPERSEDED)를 빼고 회차 순서(1, 2-1, 2-2, 3)로 */
export function visibleInstallments<T extends Pick<Installment, 'label' | 'status'>>(items: readonly T[]): T[] {
  return items.filter((item) => item.status !== 'SUPERSEDED').sort((a, b) => compareInstallmentLabel(a.label, b.label));
}

/**
 * 회차마다 막대 상태. 다 낸 회차 초록, 기한 지난 회차는 비움 + 날짜 빨강, 이번 차례 노란 테두리, 나머지 예정.
 * 연체 회차가 있으면 이번 차례를 따로 두지 않는다(피그마 F5a b1, F5c b2 는 연체 다음 회차도 「아직」).
 */
export function ledgerStates(items: readonly Pick<Installment, 'installmentId' | 'label' | 'status'>[]): Map<number, BarState> {
  const sorted = visibleInstallments(items);
  const hasOverdue = sorted.some((item) => item.status === 'OVERDUE');
  const currentId = hasOverdue ? undefined : sorted.find((item) => item.status === 'SCHEDULED')?.installmentId;
  return new Map(
    sorted.map((item): [number, BarState] => [
      item.installmentId,
      item.status === 'PAID' ? 'paid' : item.status === 'OVERDUE' ? 'overdue' : item.installmentId === currentId ? 'current' : 'future',
    ]),
  );
}

/** 약속 카드 회차 막대. 날짜 규칙은 홈 카드와 같다(homeCards barViewsOf) */
export function detailBars(items: readonly Pick<Installment, 'installmentId' | 'label' | 'dueDate' | 'status'>[]): BarView[] {
  const sorted = visibleInstallments(items);
  const states = ledgerStates(sorted);
  return barViewsOf(sorted, (item) => states.get(item.installmentId) ?? 'future');
}

/**
 * 연체 날짜를 타일 안(「다음 받을/갚을 날」 칸, 회차 원장)에서도 빨갛게 칠하는지. 약속 카드 막대 날짜는 둘 다 빨강.
 * 피그마 F5a b1(2204:474)은 세 곳 다 빨강. 빌린 사람도 12.20 F6g b2(2339:1236)대로 세 곳 다 빨강이고 「지남」은 #5B6150
 * (12.19 F5c b2 2243:1996 은 막대 날짜만 빨강이었다. 12-21 결정을 F6g b2 피그마로 바꿈, 사용자 「피그마대로」)
 */
export const LATE_DATE_RED_IN_TILES: Record<Role, boolean> = { lender: true, borrower: true };

/** 결과를 기다리는 갚기의 회차 번호. 끝난 것(완료, 실패)은 없음으로 본다 */
export function confirmingInstallmentId(pending: TransferStatus | null | undefined): number | null {
  if (!pending || pending.kind !== 'REPAY') return null;
  if (pending.status !== 'REQUESTED' && pending.status !== 'CONFIRMING') return null;
  return pending.installmentId ?? null;
}

/** 회차 원장 오른쪽 배지: 「영수증 ›」(누름), 「이번 차례」, 「예정」, 「확인 중」. 연체 회차와 영수증 없는 낸 회차는 배지 없음 */
export type LedgerBadge = 'receipt' | 'current' | 'planned' | 'confirming';

export const LEDGER_BADGE_TEXT: Record<LedgerBadge, string> = {
  receipt: '영수증 ›',
  current: '이번 차례',
  planned: '예정',
  confirming: '확인 중',
};

export type LedgerRow = {
  installmentId: number;
  /** 회차 label 그대로('2-1'). 영수증 주소 값 */
  label: string;
  /** 「2-1회차」 */
  name: string;
  /** 「7만원」 */
  amount: string;
  state: BarState;
  /** 둘째 줄 앞 날짜 「2/28(일)」. late 면 이 글만 빨강 */
  date: string;
  /** 둘째 줄 뒤 글 「 다 받음」, 「에 다 갚음」, 「 지남」 */
  tail: string;
  /** 날짜를 빨강으로(연체 회차, LATE_DATE_RED_IN_TILES) */
  late: boolean;
  badge: LedgerBadge | null;
  receiptDocumentId: number | null;
  /** 읽기 도구가 줄 하나로 읽는 글 */
  accessibilityLabel: string;
};

/**
 * 회차 원장 줄(피그마 F5a 2204:85, F5c 2243:1618). 글은 역할마다 피그마 그대로:
 * 빌려준 사람 「1/31 다 받음」, 「3/31」, 빌린 사람 「1/31(일)에 다 갚음」, 「3/31(수)」. 이번 차례는 둘 다 요일을 붙인다.
 * 다 낸 날은 낸 시각(paidAt)의 한국 날짜, 없으면 상환일.
 * 빌린 사람의 이번 차례가 오늘이면 「3/5(금) 오늘」(12.20 F6a s1 2308:235, F6b s1 2316:132. today 를 넘길 때만).
 * 빌린 사람의 한 번에 갚는 약속은 줄 이름이 「한 번에 갚기」(F6b 2316:131).
 */
export function ledgerRows(list: Pick<InstallmentList, 'installments' | 'pendingRepayment'>, role: Role, today?: string): LedgerRow[] {
  const items = visibleInstallments<LedgerSource>(list.installments);
  const states = ledgerStates(items);
  const confirming = confirmingInstallmentId(list.pendingRepayment);
  const borrower = role === 'borrower';
  const oneShot = borrower && isOneShot(items);
  return items.map((item) => {
    const state = states.get(item.installmentId) ?? 'future';
    const paidDay = item.paidAt ? kstDateOf(Date.parse(item.paidAt)) : item.dueDate;
    const day = state === 'paid' ? paidDay : item.dueDate;
    const date = borrower || state === 'current' ? shortDateWithDay(day) : shortDate(day);
    const dueToday = borrower && state === 'current' && today !== undefined && item.dueDate === today;
    const tail = state === 'paid' ? roleText[role].ledgerPaid : state === 'overdue' ? ' 지남' : dueToday ? ' 오늘' : '';
    const receiptDocumentId = item.receiptDocumentId ?? null;
    const badge: LedgerBadge | null =
      item.installmentId === confirming
        ? 'confirming'
        : state === 'paid'
          ? receiptDocumentId !== null
            ? 'receipt'
            : null
          : state === 'current'
            ? 'current'
            : state === 'future'
              ? 'planned'
              : null;
    const name = oneShot ? ONE_SHOT_TURN : installmentName(item.label);
    const amount = moneyTight(item.amount);
    const badgeText = badge && badge !== 'receipt' ? `, ${LEDGER_BADGE_TEXT[badge]}` : '';
    return {
      installmentId: item.installmentId,
      label: item.label,
      name,
      amount,
      state,
      date,
      tail,
      late: state === 'overdue' && LATE_DATE_RED_IN_TILES[role],
      badge,
      receiptDocumentId,
      accessibilityLabel: `${name} ${amount}, ${date}${tail}${badgeText}`,
    };
  });
}

/** 다음에 낼 회차 타일(「다음 받을 날」, 「다음에 갚을 날」). 연체 회차가 먼저, 없으면 이번 차례 */
export type NextDueView = {
  installmentId: number;
  label: string;
  name: string;
  amount: string;
  amountWon: number;
  dueDate: string;
  /** 「2/28(일)」 */
  date: string;
  /** 「 지남」(연체), 「 오늘」, 없음 */
  tail: string;
  /** 연체 회차. 날짜를 빨강으로 칠할지는 LATE_DATE_RED_IN_TILES */
  late: boolean;
  payable: boolean;
  /** 한 번에 갚는 약속(살아 있는 회차가 하나, isOneShot) */
  oneShot: boolean;
};

/**
 * 다음에 낼 회차. role 이 빌린 사람이고 한 번에 갚는 약속이면 이름은 「한 번에」(F6b 2316:90). 넘기지 않으면 늘 「1회차」 모양
 */
export function nextDue(items: readonly LedgerSource[], today: string, role?: Role): NextDueView | null {
  const sorted = visibleInstallments(items);
  const target = sorted.find((item) => item.status === 'OVERDUE') ?? sorted.find((item) => item.status === 'SCHEDULED');
  if (!target) return null;
  const late = target.status === 'OVERDUE';
  const oneShot = sorted.length === 1;
  return {
    installmentId: target.installmentId,
    label: target.label,
    name: oneShot && role === 'borrower' ? ONE_SHOT_NAME : installmentName(target.label),
    amount: moneyTight(target.amount),
    amountWon: target.amount,
    dueDate: target.dueDate,
    date: shortDateWithDay(target.dueDate),
    tail: late ? ' 지남' : target.dueDate === today ? ' 오늘' : '',
    late,
    payable: target.payable,
    oneShot,
  };
}

/** 빌린 사람 갚기 버튼 「2-2회차 3만원 갚기」. 한 번에 갚는 약속은 「5만원 갚기」(F6b 2316:162) */
export function repayButtonText(next: Pick<NextDueView, 'name' | 'amount' | 'oneShot'>): string {
  return next.oneShot ? `${next.amount} 갚기` : `${next.name} ${next.amount} 갚기`;
}

/** 연체 일수(서버 값). 연체 회차가 여럿이면 가장 오래된 것 */
export function overdueDaysOf(items: readonly Pick<Installment, 'status' | 'overdueDays'>[]): number {
  return items.filter((item) => item.status === 'OVERDUE').reduce((max, item) => Math.max(max, item.overdueDays), 0);
}

/** 카드 아래 작은 알약. 오늘 갚는 날 빌린 사람은 노란 한 칸 「오늘 갚아요」(F5c b1) */
export type SmallPill = { kind: 'status'; pill: StatusPillView } | { kind: 'today'; text: string };

/** 약속 카드(피그마 F5a 2204:50, F5c 2243:1583) */
export type DetailCardView = {
  /** 「총 받을 돈 30만원」 */
  total: string;
  /** 큰 금액 「13만원」 */
  remaining: string;
  /** 알약 옆 글. 빌려준 사람 「17만원 받았어요」, 빌린 사람 「4번 중 2번 냈어요」(paidCountText) */
  paidNote: string;
  /** 연체면 이름 알약 자리에 「연체 | 1일」 큰 알약 */
  overduePill: StatusPillView | null;
  smallPill: SmallPill;
  bars: BarView[];
};

/**
 * 빌린 사람 약속 카드 알약 옆 「4번 중 2번 냈어요」(12.20 F6a s1 2308:73, F6g b2 2339:1252 「3번 중 1번 냈어요」).
 * 대체된 회차는 세지 않고, 다 낸 회차(PAID, 서버 값)만 센다(확인 중인 회차는 아직 안 냄)
 */
export function paidCountText(items: readonly Pick<Installment, 'label' | 'status'>[]): string {
  const visible = visibleInstallments(items);
  const paid = visible.filter((item) => item.status === 'PAID').length;
  return `${visible.length}번 중 ${paid}번 냈어요`;
}

export function detailCard(list: InstallmentList, role: Role, today: string): DetailCardView {
  const words = roleText[role];
  const days = overdueDaysOf(list.installments);
  const next = nextDue(list.installments, today);
  const dDay = next ? dDayText(next.dueDate, today) : '';
  const smallPill: SmallPill =
    days > 0
      ? { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: null } }
      : role === 'borrower' && next?.tail === ' 오늘'
        ? { kind: 'today', text: '오늘 갚아요' }
        : { kind: 'status', pill: { tone: 'repaying', front: '상환 중', back: dDay || null } };
  return {
    total: `${words.total} ${moneyTight(list.principal)}`,
    remaining: moneyTight(list.remaining),
    // 빌린 사람의 한 번에 갚는 약속은 「한 번에 갚는 약속이에요」(F6b s1 2316:69, b1, b2)
    paidNote:
      role === 'borrower'
        ? isOneShot(list.installments)
          ? ONE_SHOT_NOTE
          : paidCountText(list.installments)
        : `${moneyTight(list.paid)} ${words.paidSoFar}`,
    overduePill: days > 0 ? { tone: 'overdue', front: '연체', back: `${days}일` } : null,
    smallPill,
    bars: detailBars(list.installments),
  };
}

/**
 * 빌린 사람의 갚는 날 당일(연체 없음, 결과를 기다리는 갚기 없음). 머리 말풍선이 「오늘은 2-2회차⏎3만원 갚는 날이에요」이고
 * 수달이 서류와 돈다발을 건넨다(12.20 F6a s1 2308:135, F6g s1 2339:167)
 */
export function isPayDayToday(list: InstallmentList, role: Role, today: string): boolean {
  const next = nextDue(list.installments, today);
  return role === 'borrower' && next !== null && !next.late && next.tail === ' 오늘' && !list.pendingRepayment;
}

/**
 * 머리 말풍선 큰 문장. 평소 「받을 돈이⏎13만원 남았어요」, 연체면 회차와 금액을 말한다
 * (빌려준 사람 「2-2회차 3만원이⏎하루 늦어지고 있어요」, 빌린 사람 「2회차 10만원이⏎2일 늦었어요」)
 */
export function detailHeadline(list: InstallmentList, role: Role, today: string): string {
  const next = nextDue(list.installments, today);
  // 빌린 사람의 한 번에 갚는 약속은 회차 이름 없이 금액만(F6b s1 2316:53). 연체 글은 피그마에 없어 같은 틀에서 회차 이름만 뺐다
  const oneShot = role === 'borrower' && next?.oneShot === true;
  if (next?.late) {
    const days = list.installments.find((item) => item.installmentId === next.installmentId)?.overdueDays ?? 0;
    const late = role === 'lender' ? `${days <= 1 ? '하루' : `${days}일`} 늦어지고 있어요` : `${days}일 늦었어요`;
    return oneShot ? `${next.amount}이\n${late}` : `${next.name} ${next.amount}이\n${late}`;
  }
  // 빌린 사람의 갚는 날 당일(12.20 F6a s1 「오늘은 2-2회차⏎3만원 갚는 날이에요」, F6g s1, F6b s1 「오늘은 5만원⏎한 번에 갚는 날이에요」).
  // 결과를 기다리는 갚기가 있으면 평소 글
  if (next && isPayDayToday(list, role, today)) {
    return oneShot ? `오늘은 ${next.amount}\n한 번에 갚는 날이에요` : `오늘은 ${next.name}\n${next.amount} 갚는 날이에요`;
  }
  return `${roleText[role].money}이\n${moneyTight(list.remaining)} 남았어요`;
}

/** 판 위 노란 상태 타일(피그마 F5a b2 2204:541, b3 2204:585, F5c b3, b4). 연체 타일은 domain/overdue overdueTile 이 만든다 */
export type StateTileView = {
  /** 왼쪽 위 흰 라벨 「변경 요청 중」, 「확인 중」, 「연체」 */
  tag: string;
  /** Bold 17 */
  title: string;
  /** 둘째 줄 Medium 14 「하린님 답을 기다리고 있어요」. 없으면 null */
  body: string | null;
  /** 마지막 줄 Medium 13 연한 글 「2/20 14:00까지 답이 없으면 원래 약속 그대로예요」. 없으면 null */
  note: string | null;
  /** 오른쪽 위 배지. 누르면 그 화면으로(overdue 는 연체 화면 F8b, F8d) */
  /** requestId = 받은 요청의 번호(change.changeId). label = 배지의 읽기 글(없으면 text) */
  link: { text: string; to: 'sentChange' | 'overdue'; label?: string } | { text: string; to: 'receivedChange'; requestId: number; label?: string } | null;
};

/** 갚기 확인 중 타일. 빌려준 사람 「하린님이 보낸 3만원을⏎은행이 확인하고 있어요」, 빌린 사람 「2회차 10만원 갚기를⏎확인하고 있어요」 */
export function confirmingTile(list: InstallmentList, role: Role, peerName: string | null | undefined): StateTileView | null {
  const id = confirmingInstallmentId(list.pendingRepayment);
  if (id === null || !list.pendingRepayment) return null;
  const item = list.installments.find((each) => each.installmentId === id);
  const amount = moneyTight(list.pendingRepayment.amount);
  if (role === 'lender') {
    return { tag: '확인 중', title: `${peerCall(peerName)}이 보낸 ${amount}을\n은행이 확인하고 있어요`, body: null, note: '확인되면 바로 알려 드릴게요', link: null };
  }
  // 한 번에 갚는 약속은 회차 이름 없이 「5만원 갚기를⏎확인하고 있어요」(피그마에 없는 모양, F6a 글에서 회차 이름만 뺌)
  const name = item && !isOneShot(list.installments) ? `${installmentName(item.label)} ` : '';
  return { tag: '확인 중', title: `${name}${amount} 갚기를\n확인하고 있어요`, body: null, note: '결과는 알림으로 알려 드릴게요', link: null };
}

/** 변경 요청 한 줄 「2-2회차 3/5 → 3/12」. 날짜 미루기는 바뀐 첫 회차, 회차 나누기는 나눈 회차 */
export function changeSummary(change: Pick<ChangeRequest, 'type' | 'before' | 'after'>): string {
  if (change.type === 'POSTPONE') {
    for (const after of change.after) {
      const before = change.before.find((item) => item.label === after.label);
      if (before && before.dueDate !== after.dueDate) {
        return `${installmentName(after.label)} ${shortDate(before.dueDate)} → ${shortDate(after.dueDate)}`;
      }
    }
    return '상환일 미루기';
  }
  const split = change.before.find((item) => !change.after.some((after) => after.label === item.label));
  return split ? `${installmentName(split.label)}를 나눠요` : '회차 나누기';
}

/**
 * 변경 요청 타일. 내가 보낸 요청이면 「하린님 답을 기다리고 있어요」 + 답 기한(피그마 F5a b2),
 * 상대가 보낸 요청이면 답할 곳으로(피그마에 없는 모양, 같은 틀에 글만 바꿈), 수락돼 새 차용증 서명을 기다리면 그 안내.
 * signed = 내가 새 차용증에 이미 서명함(changeSigned signedByMe). 받은 요청에 먼저 서명하고 기다리는 빌려준 사람에게만 7m 과 같은 말을 쓴다
 */
export function changeTile(change: ChangeRequest | null | undefined, myRole: Role, peerName: string | null | undefined, signed = false): StateTileView | null {
  if (!change || (change.status !== 'PENDING' && change.status !== 'ACCEPTED')) return null;
  const peer = peerCall(peerName);
  const mine = change.requesterRole === (myRole === 'lender' ? 'LENDER' : 'BORROWER');
  const title = changeSummary(change);
  const deadline = shortDateTimeOf(change.expiresAt);
  const link = mine ? ({ text: '보낸 요청 보기 ›', to: 'sentChange' } as const) : ({ text: '받은 요청 보기 ›', to: 'receivedChange', requestId: change.changeId } as const);
  if (change.status === 'ACCEPTED') {
    // 「수락했어요, 이제 서명만 남았어요」는 7번 흐름 피그마 원문. 그 아래 줄은 원문에 없어 두지 않는다
    const waiting = signed && !mine;
    return { tag: '변경 요청 중', title, body: waiting ? '수락하고 서명했어요' : '수락했어요, 이제 서명만 남았어요', note: null, link };
  }
  const due = deadline ? `${deadline}까지 답이 없으면 원래 약속 그대로예요` : '답하기 전까지는 원래 약속 그대로예요';
  // 받은 요청 글은 피그마에 없는 임시 문구(src/api/MISSING.md)
  return mine
    ? { tag: '변경 요청 중', title, body: `${peer} 답을 기다리고 있어요`, note: due, link }
    : { tag: '변경 요청 중', title, body: `${peer}이 일정을 바꾸자고 했어요`, note: due, link };
}

/** 일정 바꾸기 버튼을 못 누르는 이유. null 이면 누를 수 있다 */
export function changeBlockReason(input: {
  role: Role;
  peerName: string | null | undefined;
  confirming: boolean;
  change: ChangeRequest | null | undefined;
  limits: { changesUsed: number; changesMax: number } | null | undefined;
}): string | null {
  const { role, peerName, confirming, change, limits } = input;
  if (confirming) return '확인이 끝나면 일정을 바꿀 수 있어요';
  if (change && (change.status === 'PENDING' || change.status === 'ACCEPTED')) {
    const mine = change.requesterRole === (role === 'lender' ? 'LENDER' : 'BORROWER');
    if (change.status === 'ACCEPTED') return '새 차용증 서명이 끝나면 다시 바꿀 수 있어요';
    if (!mine) return '받은 요청에 먼저 답해 주세요';
    return role === 'lender' ? `${peerCall(peerName)}이 답하면 다시 보낼 수 있어요` : `${peerCall(peerName)}이 답하면 다시 요청할 수 있어요`;
  }
  // 횟수를 다 쓴 이유는 피그마에 없는 임시 문구(src/api/MISSING.md)
  if (limits && limits.changesUsed >= limits.changesMax) return `일정은 약속마다 ${limits.changesMax}번까지 바꿀 수 있어요`;
  return null;
}

/** 갚기 버튼을 못 누르는 이유. 켜고 끄는 것은 서버 payable 로만 정하고, 이 글은 상환일 전 안내만 만든다(피그마 F5c 「2/28(일)부터 갚을 수 있어요」) */
export function repayBlockReason(next: NextDueView | null, today: string): string | null {
  if (!next || next.payable) return null;
  return next.dueDate > today ? `${next.date}부터 갚을 수 있어요` : null;
}

/**
 * 빌린 사람 아래 고정 영역의 이유 글. 갚기 확인 중이면 한 줄(피그마 F5c b3 2243:2707),
 * 아니면 갚기 이유(오른쪽 버튼 위)와 일정 바꾸기 이유(그 아래 가운데)를 따로(F5c b4 2243:2746, 2243:2737)
 */
export type BorrowerFooterReasons =
  | { kind: 'one'; text: string }
  /** note: 버튼 위 가운데 안내 한 줄(이유가 아니라 버튼은 켜져 있음). 없으면 null */
  | { kind: 'each'; repay: string | null; change: string | null; note: string | null };

export function borrowerFooterReasons(input: { confirming: boolean; repay: string | null; change: string | null; note?: string | null }): BorrowerFooterReasons {
  if (input.confirming) return { kind: 'one', text: '확인이 끝나면 다시 갚거나 일정을 바꿀 수 있어요' };
  return { kind: 'each', repay: input.repay, change: input.change, note: input.note ?? null };
}

/**
 * 한 번에 갚는 약속이 연체 중이고 지금 갚을 수 있으면(서버 payable) 버튼 위 안내 한 줄(12.20 F6b b2 2316:1311).
 * 나눈 약속(F6a), 나누지 않은 약속(F6g b2)은 피그마대로 안내 없이 버튼만 켠다
 */
export function repayLateNote(next: Pick<NextDueView, 'late' | 'payable' | 'oneShot'> | null): string | null {
  return next?.late && next.payable && next.oneShot ? '지금 갚으면 연체가 풀려요. 연체 수수료는 없어요.' : null;
}

/** 「변경 요청 남은 횟수」 칩 「2번 (약속마다 3번까지)」. 서버의 쓴 횟수와 최대 횟수를 그대로 보인다 */
export function changeQuotaText(limits: { changesUsed: number; changesMax: number } | null | undefined): string | null {
  if (!limits) return null;
  return `${Math.max(0, limits.changesMax - limits.changesUsed)}번 (약속마다 ${limits.changesMax}번까지)`;
}

/**
 * 지금 효력이 있는 차용증(대체되지 않은 마지막 서명본). 변경을 수락해 만든 새 차용증은 두 사람이 서명할 때까지(signedAt 이 올 때까지. 칸이 빠져 와도 서명 전으로 봄)
 * 효력이 없어 고르지 않는다(F-CTR-28)
 */
export function currentContractDocument(items: readonly DocumentItem[]): DocumentItem | null {
  const signed = items.filter((item) => item.kind === 'SIGNED' && !item.superseded && item.signedAt != null);
  return signed.reduce<DocumentItem | null>((last, item) => (last === null || (item.version ?? 0) > (last.version ?? 0) ? item : last), null);
}

/**
 * 차용증 설명 한 줄. 처음 차용증은 「두 사람이 서명했어요」, 변경 새 차용증은 「회차를 나눈 새 차용증」, 「날짜를 미룬 새 차용증」.
 * 피그마 「2회차를 나눈 새 차용증」의 회차 번호는 문서 목록(API-DOC-02)에 없어 뺐다(src/api/MISSING.md)
 */
export function contractDocumentNote(item: Pick<DocumentItem, 'changeType'> | null): string | null {
  if (!item) return null;
  if (item.changeType === 'SPLIT') return '회차를 나눈 새 차용증';
  if (item.changeType === 'POSTPONE') return '날짜를 미룬 새 차용증';
  return '두 사람이 서명했어요';
}

/**
 * 약속 상세 주소(/contract/[id])에 온 약속이 상환 중이 아니면 보낼 곳. 홈 카드는 연결 단계가 아니면 모두 이 주소로 보낸다(homeCards.cardDestination).
 * 협상 주소는 연결 단계와 끝난 협상도 스스로 맞는 화면으로 넘긴다(NegotiateRoute). 상환 중이면 null(F5a, F5c 를 그린다)
 */
export type DetailElsewhere = 'negotiate' | 'sign' | 'fund' | 'done';

export function detailElsewhere(status: ContractStatus): DetailElsewhere | null {
  switch (status) {
    case 'REPAYING':
      return null;
    case 'SIGNING':
      return 'sign';
    case 'CONCLUDED':
    case 'DISBURSING':
      return 'fund';
    case 'COMPLETED':
    case 'CANCELLED':
      return 'done';
    default:
      return 'negotiate';
  }
}

/** 영수증 화면 표 한 줄 */
export type ReceiptRow = { label: string; value: string; sub?: string };

/** 영수증 화면(피그마 F5a 2204:140, F6f 2327:157). 계좌, 이자 줄은 없고 거래번호 하나와 이름 + 아이디까지만(은행 거래번호 둘은 PDF 에만) */
export type ReceiptView = {
  /** 「1회차 영수증」 */
  title: string;
  /** 「1회차 10만원 다 받았어요」 */
  headline: string;
  docNo: string;
  amount: string;
  /** 「100,000원」 */
  amountFull: string;
  rows: ReceiptRow[];
  afterLabel: string;
  after: string;
  /** 「2번 남음」. 남은 회차가 없으면 빈 글(완납은 F9c 가 알린다). 한 번에 갚는 약속의 갚은 사람 영수증은 「완납」(F6b 2333:191) */
  afterCount: string;
};

/**
 * oneShot: 한 번에 갚는 약속(isOneShot, 회차 목록 서버 값)이면 { ended: 약속이 완납(COMPLETED, 서버 값)인지 }.
 * 갚은 사람이 보면 피그마 12.20 F6b s5(2333:148)대로 큰 글 「5만원 다 갚았어요」, 회차 「한 번에 갚기」, 갚은 뒤 남은 돈 「0원 완납」
 * (남은 돈은 영수증 내용, 서버 값 remainingAfter 0, remainingInstallments 0).
 * 판 제목 「완납 영수증」은 약속이 완납이 된 뒤에만이고, 그 전(완납이 늦게 오는 동안)은 「한 번에 갚기 영수증」이다.
 * 화면 버튼 「끝난 약속 보기」와 같은 때 바뀌게(F6fReceipt). 빌려준 사람 영수증은 그대로(피그마에 없음)
 */
export function receiptView(
  content: ReceiptContent,
  docNo: string,
  role: Role,
  contractNote: string | null,
  oneShot: false | { ended: boolean } = false,
): ReceiptView {
  const words = roleText[role];
  const once = oneShot !== false && role === 'borrower';
  const paidOff = once && content.remainingInstallments === 0 && content.remainingAfter === 0;
  const ended = paidOff && (oneShot ? oneShot.ended : false);
  const name = once ? ONE_SHOT_TURN : installmentName(content.installmentLabel);
  const amount = moneyTight(content.amount);
  const person = (party: ReceiptContent['lender']) => `${party.name} (${party.loginId})`;
  const contractRow: ReceiptRow = { label: '차용증', value: content.contractNo };
  if (contractNote) contractRow.sub = contractNote;
  return {
    title: ended ? '완납 영수증' : once ? `${ONE_SHOT_TURN} 영수증` : `${installmentName(content.installmentLabel)} 영수증`,
    headline: once ? `${amount} ${words.done}` : `${name} ${amount} ${words.done}`,
    docNo,
    amount,
    amountFull: `${withComma(content.amount)}원`,
    rows: [
      { label: '회차', value: name },
      { label: words.receiptDue, value: dotDateOf(content.dueDate) },
      { label: words.receiptPaidAt, value: dotDateTimeOf(content.paidAt) },
      { label: '보낸 사람', value: person(content.borrower) },
      { label: '받은 사람', value: person(content.lender) },
      { label: '거래번호', value: content.transferNo },
      contractRow,
    ],
    afterLabel: words.receiptAfter,
    after: moneyTight(content.remainingAfter),
    afterCount: content.remainingInstallments > 0 ? `${content.remainingInstallments}번 남음` : paidOff ? '완납' : '',
  };
}

/**
 * 영수증의 차용증 설명 「회차를 나눈 새 차용증」. 문서 목록(API-DOC-02)에서 같은 번호의 차용증을 찾아 변경 새 차용증일 때만 붙인다
 * (피그마 F6f 1회차 영수증은 설명 없음, 2-1회차는 있음)
 */
export function receiptContractNote(contractNo: string, documents: readonly DocumentItem[] | undefined): string | null {
  const signed = documents?.find((item) => item.kind === 'SIGNED' && item.docNo === contractNo);
  return signed?.changeType ? contractDocumentNote(signed) : null;
}

/** 영수증 주소의 회차(「2-1」)로 문서 목록에서 그 영수증과 순서(「1 / 2」)를 찾는다. 없으면 null */
export function receiptOf(
  items: readonly DocumentItem[] | undefined,
  label: string,
): { item: DocumentItem; index: number; total: number } | null {
  const receipts = (items ?? []).filter((item) => item.kind === 'RECEIPT');
  const index = receipts.findIndex((item) => item.installmentLabel === label);
  if (index < 0) return null;
  return { item: receipts[index], index: index + 1, total: receipts.length };
}

/**
 * 다 낸(PAID) 회차의 빈 영수증 번호를 문서 목록(API-DOC-02)에서 회차 이름으로 찾아 채운다(고르기는 receiptOf 그대로).
 * 서버가 준 번호는 그대로 두고, 안 냈거나 대체된 회차는 채우지 않는다. PDF 를 만드는 중이거나 실패한 영수증도 채운다(내용은 볼 수 있고 PDF 버튼만 다름)
 */
export function withReceiptIds<T extends Pick<Installment, 'label' | 'status' | 'receiptDocumentId'>>(items: readonly T[], documents: readonly DocumentItem[]): T[] {
  return items.map((item) =>
    item.status === 'PAID' && item.receiptDocumentId == null ? { ...item, receiptDocumentId: receiptOf(documents, item.label)?.item.documentId ?? null } : item,
  );
}

/**
 * 갚은 사람 영수증(F6f) 머리 말풍선(피그마 2327:58 「하린님이 갚은 영수증이에요 / 도윤님께⏎17만원 갚았어요」).
 * 금액은 지금까지 낸 돈(회차 목록 paid, 서버 값). 빌려준 사람 영수증(F5a s2~s4)은 피그마대로 말풍선이 없다(12-21 사용자 결정)
 */
export function receiptBubble(content: Pick<ReceiptContent, 'lender' | 'borrower'>, paid: number | null): { lead: string; title: string } {
  const lead = `${peerCall(content.borrower.name)}이 갚은 영수증이에요`;
  if (paid === null) return { lead, title: '영수증' };
  return { lead, title: `${peerCall(content.lender.name)}께\n${moneyTight(paid)} 갚았어요` };
}

/** PDF 주소가 이 안에 끝나면 지난 것으로 보고 새로 받는다(여는 사이에 끝나지 않게) */
export const PDF_URL_MARGIN_MS = 10_000;

/** PDF 주소(API-DOC-03 url)가 쓰이는 시간. 명세 「presigned 5분」 */
export const PDF_URL_TTL_MS = 5 * 60_000;

type PdfSource = Pick<DocumentDetail, 'document' | 'url' | 'urlExpiresAt'>;

/** 다 만든(READY) 문서의 PDF 주소. 만드는 중, 실패, 주소 없음이면 null. 갓 다시 읽은 주소는 시간을 따지지 않고 이것으로 연다 */
export function readyPdfUrl(detail: PdfSource | undefined): string | null {
  if (!detail?.url || detail.document.status !== 'READY') return null;
  return detail.url;
}

/**
 * 가진 PDF 주소를 지금 열어도 되는지. 안 되면 null 이라 다시 읽는다.
 * 서버 시각(urlExpiresAt)을 폰 시계와 바로 비교하지 않는다(폰 시계가 틀리면 끝난 주소를 연다, PR #61 리뷰).
 * 주소는 받은 때(received)부터 지난 시간(src/lib/elapsedClock, 기기 시계와 앱 시계 중 긴 쪽)으로 잰다.
 * 쓸 수 있는 시간은 명세 5분과 「urlExpiresAt − 받은 때 폰 시각」 가운데 짧은 쪽이다. 폰 시계가 틀려 짧게 나오면 다시 읽을 뿐이고,
 * 길게 나와도 5분을 넘지 않는다
 */
export function livePdfUrl(detail: PdfSource | undefined, received: ClockStamp, now: ClockStamp): string | null {
  const url = readyPdfUrl(detail);
  if (!url) return null;
  const end = detail?.urlExpiresAt ? Date.parse(detail.urlExpiresAt) : Number.NaN;
  const life = Number.isNaN(end) ? PDF_URL_TTL_MS : Math.min(PDF_URL_TTL_MS, end - received.wall);
  return elapsedMs(received, now) + PDF_URL_MARGIN_MS < life ? url : null;
}
