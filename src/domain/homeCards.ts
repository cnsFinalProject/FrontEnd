// 홈(F1f) 카드 계산, 주인 탁유진
// 계약 카드(API-CTR-01)와 금액 요약(API-TR-01)을 contractId 로 합쳐 카드 한 장에 그릴 값을 만든다.
// 화면은 이 값을 그리기만 한다(상태, 남은 돈, 연체 일수는 서버 값. 앱은 고르고 글로 바꿀 뿐).
// 근거: 피그마 F1f 1649:209, 상태 알약 예시 1649:399, 디자인 규칙 3.6 홈 약속 카드, 3.7 프로필 알약 / 상태 알약.
// 12.16 사용자 결정: D-N 은 다음 갚는 날까지, 갚을 쪽 연체 알약은 진한 살구, 돈 타일을 누르면 아래 목록을 그쪽만.
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractCard, ContractStatus, MeSummary, Role, SummaryContract } from '../types/index.ts';
import { daysBetween, longDate, shortDate } from './dates.ts';
import { moneyText } from './money.ts';

/** 상태 알약 색 묶음. 색표는 디자인 규칙 2.2 「상태 알약 색표」(theme 의 statusPill 토큰) */
export type PillTone = 'repaying' | 'overdue' | 'waiting' | 'done';

/** 상태 알약. back 이 있으면 두 칸(「연체 | 12일」), 없으면 한 칸(「서명 대기」) */
export type StatusPillView = { tone: PillTone; front: string; back: string | null };

/** 회차 막대 한 칸: 다 갚음(초록), 기한 지남(비움 + 날짜 빨강), 이번 차례(노란 테두리), 예정(비움) */
export type BarState = 'paid' | 'overdue' | 'current' | 'future';

export type BarView = { key: string; state: BarState; /** 「2/7」. 칸이 좁으면 null */ date: string | null };

/** 카드 오른쪽 큰 금액 */
export type CardAmount =
  /** 상환 중: 「9만 원」 + 「남음」 */
  | { kind: 'remaining'; won: number }
  /** 상환 전(서명 대기 등): 「20만 원」 + 「빌려줄 돈」 / 「빌릴 돈」 */
  | { kind: 'planned'; won: number }
  /** 완납: 「완납」 + 「15만 원 다 받았어요」 */
  | { kind: 'done'; won: number | null }
  /** 금액이 아직 없음(연결 단계, 첫 제안 전) */
  | { kind: 'none' };

export type HomeCardView = {
  contractId: number;
  role: Role;
  /** 상대가 아직 없으면(QR 을 띄우고 아무도 안 찍음) null. 이때는 이름 알약 없이 상태 알약만 */
  peerName: string | null;
  pill: StatusPillView;
  amount: CardAmount;
  /** 상환 전이면 'unsigned'(점선 막대 하나) */
  bars: BarView[] | 'unsigned';
  /** 누르면 갈 곳(cardDestination) */
  open: CardDestination;
  /** 읽기 도구가 카드 하나로 읽는 글 */
  label: string;
};

/**
 * 카드를 누르면 갈 곳. 연결 단계: connectQr = 띄운 QR(F2a), connectScan = 찍은 QR(F2d), connectInvite = 보낸 초대(F2b),
 * connectOpen = 받은 초대(F2c, 아직 자리 표시. 4.3.3 PR 에서 채움). contract = 약속 상세(F5a, F5c)
 */
export type CardDestination = 'connectQr' | 'connectScan' | 'connectInvite' | 'connectOpen' | 'contract';

const CONNECTING: readonly ContractStatus[] = ['WAITING_PEER', 'PEER_JOINED', 'PEER_CONFIRMED'];

/**
 * 연결 단계 카드는 그 연결 화면으로 돌아간다(「홈에서 기다리기」로 나온 연결에 홈에서 다시 들어옴, PR #21, 12.18 결정).
 * 카드(API-CTR-01)에는 연결 방식(QR, 초대)이 없어 다른 값으로 고른다:
 * - 연결 대기에 내가 확인할 차례(CONFIRM_PEER) = 받은 초대. 상대 이름이 있거나 내가 빌리는 사람 = 보낸 초대(QR 은 찍히기 전에 상대가 없고, 빌려주는 사람만 띄운다)
 * - 상대 확인 중 = QR. 빌려주는 사람이 띄운 쪽, 빌리는 사람이 찍은 쪽
 * 잘못 골라도 연결 화면들이 상세(API-CTR-02)의 method 를 보고 서로 넘겨 준다
 */
export function cardDestination(card: Pick<ContractCard, 'myRole' | 'status' | 'myAction' | 'peerName'>): CardDestination {
  if (!CONNECTING.includes(card.status)) return 'contract';
  const lender = card.myRole === 'LENDER';
  if (card.status !== 'WAITING_PEER') return lender ? 'connectQr' : 'connectScan';
  if (card.myAction === 'CONFIRM_PEER') return 'connectOpen';
  return lender && card.peerName === null ? 'connectQr' : 'connectInvite';
}

/** 갈 곳의 주소. 홈(F1f)과 회원 탈퇴(F10f)의 약속 줄이 같이 쓴다 */
export function cardHref({ open, contractId }: Pick<HomeCardView, 'open' | 'contractId'>) {
  const id = String(contractId);
  switch (open) {
    case 'connectQr':
      return { pathname: '/connect/qr', params: { contractId: id } } as const;
    case 'connectScan':
      return { pathname: '/connect/scan', params: { contractId: id } } as const;
    case 'connectInvite':
      return { pathname: '/connect/invite', params: { contractId: id } } as const;
    case 'connectOpen':
      return { pathname: '/connect/open/[contractId]', params: { contractId: id } } as const;
    case 'contract':
      return { pathname: '/contract/[id]', params: { id } } as const;
  }
}

/** 칸이 이보다 많으면 날짜는 이번 차례와 기한 지난 칸에만 쓴다(카드 안 폭 307 에 「12/24」 28 이 들어가는 칸 수) */
export const BAR_DATE_LIMIT = 6;

const STATUS_TEXT: Partial<Record<ContractStatus, string>> = {
  WAITING_PEER: '연결 대기',
  PEER_JOINED: '상대 확인 중',
  PEER_CONFIRMED: '상대 확인 중',
  NEGOTIATING: '협상 중',
  SIGNING: '서명 대기',
  CONCLUDED: '송금 대기',
  DISBURSING: '보내는 중',
};

/** 홈에 그리지 않는 상태. 명세상 ACTIVE 목록에 없다(목업 연결 기록은 3분 뒤 ENDED 로 남아 여기서 거른다) */
const HIDDEN: readonly ContractStatus[] = ['CANCELLED', 'ENDED'];

const toRoleOf = (card: ContractCard): Role => (card.myRole === 'LENDER' ? 'lender' : 'borrower');

/** D-N 글. 다음 갚는 날까지(12.16 결정). 오늘이면 「오늘」. 날짜가 지났는데 서버가 아직 연체로 안 바꿨으면 「오늘」로 둔다 */
export function dDayText(nextDueDate: string, today: string): string {
  const days = daysBetween(today, nextDueDate);
  if (Number.isNaN(days)) return '';
  return days > 0 ? `D-${days}` : '오늘';
}

/** 상환 중에 변경 요청(회차 나누기, 날짜 미루기)이 열려 있음. 명세 F-CTR-02 상태 이름 「변경 요청 중」 */
export function changeRequested(card: Pick<ContractCard, 'status' | 'changePending'>): boolean {
  return card.status === 'REPAYING' && card.changePending;
}

/**
 * 상태 알약. 상환 중에 변경 요청이 열려 있으면 「변경 요청 중」(F-CTR-02).
 * 알약 폭 118 에 「변경 요청 중」과 뒤칸이 같이 안 들어가서: 연체면 「연체 | 12일」을 두고 카드 읽기 글에 「변경 요청 중」을 붙이고,
 * 연체가 아니면 한 칸 「변경 요청 중」(D-N 은 빼고, 다음 갚는 날은 읽기 글에 있다). 피그마에 없는 모양이라 새로 지음(docs/frontend.md 「홈 기준」)
 */
export function pillOf(card: ContractCard, row: SummaryContract | undefined, today: string): StatusPillView {
  if (card.status === 'COMPLETED') return { tone: 'done', front: '완납', back: null };
  if (card.status === 'REPAYING') {
    if (row?.overdue) return { tone: 'overdue', front: '연체', back: `${row.overdueDays}일` };
    if (changeRequested(card)) return { tone: 'repaying', front: '변경 요청 중', back: null };
    const back = row?.nextDueDate ? dDayText(row.nextDueDate, today) : '';
    return { tone: 'repaying', front: '상환 중', back: back || null };
  }
  return { tone: 'waiting', front: STATUS_TEXT[card.status] ?? '진행 중', back: null };
}

/**
 * 회차 막대 칸(홈 카드, 약속 상세가 같이 쓴다). 칸이 많으면 이번 차례와 기한 지난 칸에만 날짜.
 * 칸 순서와 상태는 부르는 쪽이 정한다(홈은 상환일 순, 상세는 회차 이름 순이고 연체가 있으면 이번 차례를 두지 않음)
 */
export function barViewsOf<T extends { installmentId: number; dueDate: string }>(sorted: readonly T[], stateOf: (item: T) => BarState): BarView[] {
  const many = sorted.length > BAR_DATE_LIMIT;
  return sorted.map((item) => {
    const state = stateOf(item);
    const showDate = !many || state === 'current' || state === 'overdue';
    return { key: String(item.installmentId), state, date: showDate ? shortDate(item.dueDate) : null };
  });
}

export function barsOf(row: SummaryContract): BarView[] {
  const sorted = [...row.installments].sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const currentId = sorted.find((item) => item.status === 'SCHEDULED')?.installmentId;
  return barViewsOf(sorted, (item) =>
    item.status === 'PAID' ? 'paid' : item.status === 'OVERDUE' ? 'overdue' : item.installmentId === currentId ? 'current' : 'future',
  );
}

function amountOf(card: ContractCard, row: SummaryContract | undefined): CardAmount {
  if (card.status === 'COMPLETED') return { kind: 'done', won: card.paidTotal ?? card.amount };
  if (card.status === 'REPAYING' && row) return { kind: 'remaining', won: row.remaining };
  // 상환 전이거나, 상환 중인데 요약에 아직 없으면 카드의 금액(합의 전이면 마지막 제안 금액)
  return card.amount !== null ? { kind: 'planned', won: card.amount } : { kind: 'none' };
}

/** 금액 옆 작은 글(「남음」, 「빌려줄 돈」, 「다 받았어요」). 완납 글은 금액을 앞에 붙인다 */
export function amountNote(amount: CardAmount, role: Role): string {
  switch (amount.kind) {
    case 'remaining':
      return '남음';
    case 'planned':
      return role === 'lender' ? '빌려줄 돈' : '빌릴 돈';
    case 'done': {
      const tail = role === 'lender' ? '다 받았어요' : '다 갚았어요';
      return amount.won !== null ? `${moneyText(amount.won)} ${tail}` : tail;
    }
    case 'none':
      return '금액 정하는 중';
  }
}

function labelOf(view: Omit<HomeCardView, 'label' | 'open'>, row: SummaryContract | undefined, changing: boolean): string {
  const who = view.peerName ? `${view.peerName}님` : '상대 기다리는 중';
  const kind = view.role === 'lender' ? '받을 약속' : '갚을 약속';
  const pillText = view.pill.back ? `${view.pill.front} ${view.pill.back}` : view.pill.front;
  // 연체 알약에 가려진 「변경 요청 중」은 읽기 글에 붙인다(연체와 같이 표시, F-CTR-02)
  const pill = changing && view.pill.front !== '변경 요청 중' ? `${pillText}, 변경 요청 중` : pillText;
  const money =
    view.amount.kind === 'remaining' || view.amount.kind === 'planned'
      ? `${moneyText(view.amount.won)} ${amountNote(view.amount, view.role)}`
      : view.amount.kind === 'done'
        ? amountNote(view.amount, view.role)
        : '금액 정하는 중';
  const next = view.amount.kind === 'remaining' && row?.nextDueDate && row.nextAmount !== null ? `다음 ${longDate(row.nextDueDate)} ${moneyText(row.nextAmount)}` : '';
  return [who, kind, pill, money, next].filter(Boolean).join(', ');
}

/** 카드 목록 + 요약 → 홈 카드. 서버 목록 순서를 그대로 둔다 */
export function buildHomeCards(cards: readonly ContractCard[], summary: MeSummary, today: string): HomeCardView[] {
  const rows = new Map(summary.contracts.map((row) => [row.contractId, row]));
  return cards
    .filter((card) => !HIDDEN.includes(card.status))
    .map((card) => {
      const row = rows.get(card.contractId);
      const role = toRoleOf(card);
      const repayingLike = card.status === 'REPAYING' || card.status === 'COMPLETED';
      const view = {
        contractId: card.contractId,
        role,
        peerName: card.peerName,
        pill: pillOf(card, row, today),
        amount: amountOf(card, row),
        bars: repayingLike ? (row ? barsOf(row) : []) : ('unsigned' as const),
      };
      return { ...view, open: cardDestination(card), label: labelOf(view, row, changeRequested(card)) };
    });
}

/** 「내 약속」 판의 받을 약속 / 갚을 약속 고르기. 둘 다 켤 수 있고, 하나는 늘 켜져 있다 */
export type KindFilter = Record<Role, boolean>;

export const ALL_KINDS: KindFilter = { lender: true, borrower: true };

/** 고르기 칸을 눌렀을 때. 마지막 하나는 끌 수 없다(목록이 비지 않게) */
export function toggleKind(filter: KindFilter, role: Role): KindFilter {
  const next = { ...filter, [role]: !filter[role] };
  return next.lender || next.borrower ? next : filter;
}

/** 돈 타일을 눌렀을 때: 그쪽만 켠다(12.16 결정) */
export function onlyKind(role: Role): KindFilter {
  return { lender: role === 'lender', borrower: role === 'borrower' };
}

/** 홈 위쪽 숫자들 */
export type HomeCounts = {
  /** 말풍선 「약속 N건, 같이 챙겨요」 = 홈에 보이는 카드 수 */
  cards: number;
  /** 「받을 약속 3」, 「갚을 약속 1」 = 역할별 카드 수 */
  byRole: Record<Role, number>;
  /** 돈 타일 「약속 2건」 = 남은 돈이 있는 약속 수(요약 기준) */
  owing: Record<Role, number>;
};

export function homeCounts(views: readonly HomeCardView[], summary: MeSummary): HomeCounts {
  const owing = (role: 'LENDER' | 'BORROWER') => summary.contracts.filter((row) => row.myRole === role && row.remaining > 0).length;
  return {
    cards: views.length,
    byRole: { lender: views.filter((view) => view.role === 'lender').length, borrower: views.filter((view) => view.role === 'borrower').length },
    owing: { lender: owing('LENDER'), borrower: owing('BORROWER') },
  };
}
