// 갚은 돈 들어옴(F5b, 나눈 회차면 F6e) 화면에 그릴 값과 글, 빌려준 사람만 본다. 주인 탁유진
// 근거: 피그마 1208 F5b 2235:1251(12.19 새 판), F6e 2321:40(12.20 새 판, F5b 틀 그대로 + 막대 아래 글 + 나눈 까닭 한 줄).
// 받은 돈, 받은 날, 남은 돈, 다음 회차, 영수증 번호는 서버 값(API-TR-03, API-DOC-02, API-DOC-03) 그대로다. 이 파일은 고르고 글로 바꾸기만 한다.
// 늦게 받았어도 「원래 받을 날」과 「받은 날」 두 날짜만 다르게 보이고, 연체 표시나 빨강, 「늦었어요」는 넣지 않는다(F5b b2, F6e b1).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractStatus, DocumentItem, Installment, InstallmentList, Peer } from '../types/index.ts';
import { roleText } from '../ui/roleText.ts';
import {
  detailBars,
  detailCard,
  installmentName,
  isOneShot,
  ONE_SHOT_NAME,
  receiptOf,
  visibleInstallments,
  type DetailCardView,
  type NextDueView,
  type ReceiptRow,
} from './contractDetail.ts';
import { dotDateOf } from './dates.ts';
import { moneyTight, withComma } from './money.ts';
import { compareInstallmentLabel } from './schedule.ts';

/**
 * 들어옴 화면을 그리는 약속 단계: 상환 중, 그리고 마지막 회차를 받아 끝난 약속(완납).
 * 그 밖(협상, 서명, 송금, 취소)은 약속 상세 주소로 보낸다(그 주소가 다시 맞는 단계 화면으로 보낸다)
 */
export function moneyInShown(status: ContractStatus): boolean {
  return status === 'REPAYING' || status === 'COMPLETED';
}

type PaidSource = Pick<Installment, 'label' | 'status' | 'paidAt'>;

/**
 * 이번에 받은 회차: 다 받은(PAID) 회차 중 받은 시각(paidAt)이 가장 늦은 것. 시각이 같으면 회차 순서가 뒤인 것.
 * 받은 시각이 없는 회차는 언제 받았는지 몰라 고르지 않는다. 고를 회차가 없으면 null(화면은 약속 상세로 보낸다).
 * 받는 쪽이 들어온 회차를 따로 받는 값은 명세에 없다(src/api/MISSING.md 「받는 쪽이 들어온 회차를 아는 법」)
 */
export function latestPaid<T extends PaidSource>(items: readonly T[]): T | null {
  let best: { item: T; time: number } | null = null;
  for (const item of items) {
    if (item.status !== 'PAID' || !item.paidAt) continue;
    const time = Date.parse(item.paidAt);
    if (Number.isNaN(time)) continue;
    if (!best || time > best.time || (time === best.time && compareInstallmentLabel(item.label, best.item.label) > 0)) {
      best = { item, time };
    }
  }
  return best?.item ?? null;
}

/** 「이번에 받은 돈」 카드와 머리 말풍선 */
export type MoneyInView = {
  /** 회차 이름(「2-1」). 영수증 주소의 no */
  label: string;
  /** 말풍선 큰 문장 「2-1회차 7만원이⏎들어왔어요」 */
  title: string;
  /** 큰 금액 「7만원」(말풍선에서는 이 글만 올리브) */
  amount: string;
  /** 「70,000원」 */
  amountFull: string;
  /** 회차, 원래 받을 날, 받은 날, 보낸 사람 */
  rows: ReceiptRow[];
};

/** 보낸 사람 「이하린 (harin_lee)」. 아이디가 없으면 이름만 */
export function senderText(peer: Pick<Peer, 'name' | 'loginId'>): string {
  return peer.loginId ? `${peer.name} (${peer.loginId})` : peer.name;
}

/**
 * 「이번에 받은 돈」 값. 날짜는 「2027.02.28」 모양(받은 날은 받은 시각의 한국 날짜).
 * 보낸 사람은 빌린 사람(약속 상대, API-CTR-02 peer). 상대 정보가 없으면 그 줄을 뺀다
 */
export function moneyInView(item: Pick<Installment, 'label' | 'amount' | 'dueDate' | 'paidAt'>, sender: Pick<Peer, 'name' | 'loginId'> | null): MoneyInView {
  const name = installmentName(item.label);
  const amount = moneyTight(item.amount);
  const rows: ReceiptRow[] = [
    { label: '회차', value: name },
    { label: roleText.lender.receiptDue, value: dotDateOf(item.dueDate) },
    { label: '받은 날', value: item.paidAt ? dotDateOf(item.paidAt) : '' },
  ];
  if (sender) rows.push({ label: '보낸 사람', value: senderText(sender) });
  return {
    label: item.label,
    title: `${name} ${amount}이\n들어왔어요`,
    amount,
    amountFull: `${withComma(item.amount)}원`,
    rows,
  };
}

/**
 * 「남은 돈」 약속 카드. 약속 상세(F5a) 카드와 같고, 작은 알약만 「상환 중」 한 칸(D-N 없음, F5b 2235:1331).
 * 마지막 회차를 받아 약속이 끝났으면(COMPLETED) 「완납」 한 칸
 */
export function moneyInCard(list: InstallmentList, status: ContractStatus, today: string): DetailCardView {
  const done = status === 'COMPLETED';
  return {
    ...detailCard(list, 'lender', today),
    smallPill: { kind: 'status', pill: { tone: done ? 'done' : 'repaying', front: done ? '완납' : '상환 중', back: null } },
  };
}

/** 나눈 회차가 있는 약속인지(보이는 회차 이름에 「-」가 있음). 대체된 옛 회차는 보지 않는다 */
export function hasSplit(items: readonly Pick<Installment, 'label' | 'status'>[]): boolean {
  return visibleInstallments(items).some((item) => item.label.includes('-'));
}

/**
 * 막대 아래 글 「1회 10만원」, 「2-1회 7만원」(F6e 2321:334~337). 나눈 회차가 있는 약속만, 아니면 null.
 * 칸 key 는 막대(detailBars)와 같고, 막대에 날짜가 없는 칸(회차가 많을 때)은 글도 비운다
 */
export function splitBarNotes(items: readonly Pick<Installment, 'installmentId' | 'label' | 'dueDate' | 'status' | 'amount'>[]): Record<string, string> | null {
  return hasSplit(items) ? installmentBarNotes(items) : null;
}

/**
 * 막대 아래 글을 나누지 않은 약속에도(12.20 F6a s4 2308:472~475, F6g s4 2339:325~328 「1회 10만원」, 「2회 10만원」).
 * 한 번에 갚는 약속은 한 칸 「한 번에 5만원」(F6b s1 2316:85, s4 2316:316. 나눈 회차가 있는 약속만 받는 들어옴 splitBarNotes 에는 오지 않음).
 * 칸 key 는 막대(detailBars)와 같고, 막대에 날짜가 없는 칸은 글도 비운다
 */
export function installmentBarNotes(items: readonly Pick<Installment, 'installmentId' | 'label' | 'dueDate' | 'status' | 'amount'>[]): Record<string, string> {
  const bars = detailBars(items);
  const notes: Record<string, string> = {};
  const name = isOneShot(items) ? () => ONE_SHOT_NAME : (label: string) => `${label}회`;
  for (const item of visibleInstallments(items)) {
    const key = String(item.installmentId);
    if (bars.find((bar) => bar.key === key)?.date) notes[key] = `${name(item.label)} ${moneyTight(item.amount)}`;
  }
  return notes;
}

/** 나눈 회차의 원래 회차 이름. 「2-2」 → 「2」. 나눈 회차가 아니면 null */
function parentLabel(label: string): string | null {
  const at = label.lastIndexOf('-');
  return at > 0 ? label.slice(0, at) : null;
}

/**
 * 다음 받을 날 타일 아래 한 줄(F6e 2321:338). 다음 회차가 나눈 회차일 때만.
 * 피그마 「2회차는 하린님 요청을 수락해서⏎2-1회차, 2-2회차로 나눴어요」의 누가 요청했는지는 앱이 읽는 값(API-CTR-02, API-TR-03, API-DOC-02)에 없어
 * 짐작하지 않고 「2회차를 2-1회차, 2-2회차로 나눴어요」로 쓴다(src/api/MISSING.md 「변경 요청자」)
 */
export function splitNote(items: readonly Pick<Installment, 'label' | 'status'>[], next: Pick<NextDueView, 'label'> | null): string | null {
  const parent = next ? parentLabel(next.label) : null;
  if (!parent) return null;
  const parts = visibleInstallments(items).filter((item) => parentLabel(item.label) === parent);
  if (parts.length === 0) return null;
  return `${installmentName(parent)}를 ${parts.map((item) => installmentName(item.label)).join(', ')}로 나눴어요`;
}

/**
 * 이번에 받은 회차의 영수증. 회차의 receiptDocumentId 로 읽은 문서(API-DOC-03)가 먼저이고,
 * 아직 못 읽었거나 번호가 없으면 문서 목록(API-DOC-02)에서 회차 이름으로 찾는다. 없으면 null(영수증 줄을 그리지 않는다)
 */
export function moneyInReceipt(
  item: Pick<Installment, 'label' | 'receiptDocumentId'>,
  detail: DocumentItem | undefined,
  list: readonly DocumentItem[] | undefined,
): DocumentItem | null {
  if (item.receiptDocumentId != null && detail?.documentId === item.receiptDocumentId) return detail;
  return receiptOf(list, item.label)?.item ?? null;
}

/**
 * 영수증을 기다리는 중인지: 이번에 받은 회차가 있는데 문서 목록에 그 회차 영수증이 아직 없고,
 * 영수증 번호(receiptDocumentId)도 없거나, 번호는 있는데 그 문서(API-DOC-03)를 읽다 실패했을 때(detailFailed).
 * 영수증은 입금 확인 뒤 서버가 만들어 늦게 생길 수 있다(src/api/MISSING.md 「영수증이 늦게 생길 때」)
 */
export function receiptPending(
  installments: readonly Installment[] | undefined,
  documents: readonly DocumentItem[] | undefined,
  detailFailed = false,
): boolean {
  const item = installments ? latestPaid(installments) : null;
  if (!item) return false;
  if (receiptOf(documents, item.label) !== null) return false;
  if (item.receiptDocumentId != null) return detailFailed;
  return true;
}

/** 영수증을 기다리며 다시 읽는 횟수 한도. 3초마다라 약 30초(useMoneyInData RECEIPT_POLL_MS) */
export const RECEIPT_POLL_LIMIT = 10;

/** 영수증 문서(API-DOC-03) 읽기: ok = 읽는 중, 읽음, 부르지 않음. failed = 다시 해 볼 실패. cannotSee = 403, 404 */
export type ReceiptDetailRead = 'ok' | 'failed' | 'cannotSee';

export type ReceiptPollInput = {
  installments: readonly Installment[] | undefined;
  documents: readonly DocumentItem[] | undefined;
  /**
   * 회차(API-TR-03)나 문서 목록(API-DOC-02)의 마지막 읽기가 실패했다(403, 404 포함).
   * 읽기가 실패해도 예전 data 는 남아 있으므로 data 보다 이것을 먼저 본다
   */
  listFailed: boolean;
  detail: ReceiptDetailRead;
  /** 이 화면을 연 뒤 회차를 읽은 횟수 */
  tries: number;
};

/**
 * 영수증을 기다리며 한 번 더 읽을지. 아래면 멈추고, 멈춘 뒤에는 영수증 줄 없이 그대로 둔다(새 문구 없음).
 * 1) 회차나 문서 목록 읽기가 실패했을 때(예전 data 가 있어도), 2) 영수증 문서가 볼 수 없음(403, 404)일 때,
 * 3) 읽은 횟수가 한도(RECEIPT_POLL_LIMIT)에 닿았을 때. 그 밖에는 영수증을 기다리는 중(receiptPending)일 때만 읽는다
 */
export function receiptPollOn(input: ReceiptPollInput): boolean {
  if (input.listFailed || input.detail === 'cannotSee') return false;
  if (input.tries >= RECEIPT_POLL_LIMIT) return false;
  return receiptPending(input.installments, input.documents, input.detail === 'failed');
}

/**
 * 마지막 회차를 받은(갚은) 뒤 약속이 완납(COMPLETED)으로 바뀌기를 기다리며 다시 읽는 간격.
 * 들어옴(useMoneyInData, 빌려준 사람)과 갚기 s4(useRepayFlow, 빌린 사람)가 같이 쓴다
 */
export const COMPLETE_POLL_MS = 3_000;

/** 완납을 기다리며 다시 읽는 횟수 한도. 3초마다(COMPLETE_POLL_MS)라 약 30초 */
export const COMPLETE_POLL_LIMIT = 10;

export type CompletePollInput = {
  /** 지금 약속 상태(API-CTR-02) */
  status: ContractStatus | undefined;
  /** 이 화면을 연 뒤 새로 받은 회차(API-TR-03). 아직 없으면 undefined */
  installments: readonly Pick<Installment, 'label' | 'status'>[] | undefined;
  /** 약속의 마지막 읽기가 실패했다(403, 404 포함). 예전 data 가 남아 있어도 이것을 먼저 본다 */
  contractFailed: boolean;
  /** 이 화면을 연 뒤 약속을 읽은 횟수 */
  tries: number;
};

/**
 * 완납 반영을 기다리며 약속(API-CTR-02)을 한 번 더 읽을지(PR #65 진성민).
 * 서버는 마지막 회차가 다 받음(PAID)이 된 뒤 따로(EVT-09) 약속을 COMPLETED 로 바꾸므로, 그 사이에 열면 「0원 남음」인데 알약이 「상환 중」이다.
 * 완납인지는 앱이 정하지 않고 약속 상태 그대로 쓴다. 보이는 회차(대체된 회차 빼고)가 모두 PAID 인데 약속이 아직 상환 중(REPAYING)일 때만 읽고,
 * 완납이 되거나, 약속 읽기가 실패했거나(볼 수 없음 포함), 한도(COMPLETE_POLL_LIMIT)에 닿으면 멈추고 그대로 둔다
 */
export function completePollOn(input: CompletePollInput): boolean {
  if (input.status !== 'REPAYING' || input.contractFailed || input.tries >= COMPLETE_POLL_LIMIT) return false;
  const visible = input.installments ? visibleInstallments(input.installments) : [];
  return visible.length > 0 && visible.every((item) => item.status === 'PAID');
}
