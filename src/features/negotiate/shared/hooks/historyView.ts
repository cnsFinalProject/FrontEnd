// F3e 협상 기록 글과 줄 만들기(순수 함수), 피그마 1208 프론트 F3e 1258:15154(12.16 2차 A2), 주인 진성민
// 계약 상세(API-CTR-02)와 협상 기록(API-CTR-17)으로 머리 말풍선, 대화 줄(날짜, 제안, 합의, 끝), 마지막 조건 카드를 정한다.
// 상대가 거둔 제안은 빼고 그린다(F-CTR-12 「거두면 상대는 그 제안을 볼 수 없다」). 내가 거둔 제안은 남긴다(F-CTR-13).
// 끝난 이유와 누가 끝냈는지는 적지 않는다. 상대의 안전 멈춤이 다른 종료와 달라 보이지 않게(F-CTR-15).
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { kstDateOf, longDate } from '../../../../domain/dates.ts';
import { moneyText } from '../../../../domain/money.ts';
import { formatDeadline, formatTimeOfDay, parseDeadline } from '../../../../domain/remaining.ts';
import type { ContractDetail, Offer, OfferHistory, OfferTerms } from '../../../../types/index.ts';
import { purgeLine } from './endedView.ts';
import { dayText, offeredOn, termsLine } from './negotiateText.ts';
import { evenPart } from './offerForm.ts';
import { isEvenSplit, previousOffer } from './termsDiff.ts';

/** 기록을 여는 자리. ended = 끝난 협상(F3c, F3d, F3f 에서), agreed = 맺은 약속(F4n 에서), 나머지는 다른 주소로 보낸다 */
export type HistoryPlace = 'ended' | 'agreed' | 'negotiate' | 'sign' | 'contract';

export function historyPlace(detail: Pick<ContractDetail, 'status' | 'endReason'>): HistoryPlace {
  switch (detail.status) {
    case 'ENDED':
      return 'ended';
    case 'CONCLUDED':
    case 'DISBURSING':
    case 'REPAYING':
    case 'COMPLETED':
      return 'agreed';
    case 'CANCELLED':
      // 서명한 뒤 취소만 기록이 있다. 연결 단계에서 끊긴 약속은 오간 제안이 없다
      return detail.endReason === 'CANCEL_AGREED' || detail.endReason === 'UNSENT_24H' ? 'agreed' : 'contract';
    case 'SIGNING':
      return 'sign';
    default:
      return 'negotiate';
  }
}

/** 기록을 지우는 날(offersPurgeAt)이 지났는지. 끝난 협상에만 값이 있고, 없으면 지나지 않은 것으로 본다 */
export function isPurged(offersPurgeAt: string | null | undefined, now: number): boolean {
  const time = parseDeadline(offersPurgeAt);
  return time !== null && now >= time;
}

/** a1 본문 「끝난 협상은 30일이 지나면 약속과 기록을 함께 지워요. / 12월 19일에 지웠어요.」 */
export function purgedBody(offersPurgeAt: string): string {
  return `끝난 협상은 30일이 지나면 약속과 기록을 함께 지워요.\n${dateOf(offersPurgeAt)}에 지웠어요.`;
}

/** 값 칸 하나. before = 줄 그을 이전 값(바뀐 값만), marked = 「바뀜」을 붙일 줄 번호 */
export type TermsRow = { label: string; lines: string[]; before: string | null; marked: number[] };

export type OfferBubble = {
  kind: 'offer';
  key: string;
  mine: boolean;
  /** 「1차 제안」, 「2차 역제안」, 「거둔 역제안」 */
  title: string;
  who: string;
  time: string | null;
  rows: TermsRow[];
  message: string | null;
  /** 내가 거둔 제안이면 표 대신 줄 그은 요약과 안내. 보낸 말은 그대로 보인다 */
  withdrawn: { summary: string; note: string } | null;
};

export type HistoryEntry =
  | { kind: 'day'; key: string; text: string }
  | OfferBubble
  | { kind: 'mark'; key: string; mark: 'agreed' | 'ended'; text: string; time: string | null };

export type FinalCard = {
  title: string;
  /** 「나 2차 역제안」. 맺은 약속에는 없음 */
  by: string | null;
  tag: string | null;
  amount: string;
  summary: string;
  lines: { name: string; date: string; amount: string }[];
};

export type HistoryView = {
  lead: { name: string; text: string };
  title: string;
  /** 말풍선 셋째 줄 「11월 19일 18:40에 끝났어요」 */
  foot: string | null;
  entries: HistoryEntry[];
  final: FinalCard | null;
  note: string;
};

export type HistoryInput = {
  place: 'ended' | 'agreed';
  detail: Pick<ContractDetail, 'myRole' | 'contractNo'> & Partial<Pick<ContractDetail, 'endedAt' | 'offersPurgeAt'>>;
  history: OfferHistory;
  /** 상대 실명 「이하린」 */
  peerName: string;
  /** 상대 부름말 「하린」 */
  peerCall: string;
};

/** 내 제안 옆 이름. 상세에는 상대 이름만 있어서 실명 대신 쓴다 */
const ME = '나';

function dateOf(at: string | null | undefined): string {
  const time = parseDeadline(at);
  return time === null ? '' : longDate(kstDateOf(time));
}

function clockOf(at: string | null | undefined): string | null {
  const time = parseDeadline(at);
  return time === null ? null : formatDeadline(time);
}

/**
 * 회차마다 얼마인지. 「10만 원씩」, 나머지 원만 마지막에 붙으면 「33,333원씩, 마지막은 33,334원」,
 * 고르게 나누지 않았으면 「회차마다 달라요」(금액은 회차 금액 칸에). 한 번에 갚으면 빈 글
 */
function partText(terms: OfferTerms): string {
  const { installments } = terms;
  if (installments.length < 2) return '';
  if (!isEvenSplit(terms)) return '회차마다 달라요';
  const each = `${moneyText(installments[0].amount)}씩`;
  return evenPart(installments) === null ? `${each}, 마지막은 ${moneyText(installments[installments.length - 1].amount)}` : each;
}

/** 목록 칸. 줄 수가 같으면 바뀐 줄의 이전 값만 긋는다. 모두 바뀌었으면 「바뀜」은 마지막 줄에 하나(피그마) */
function listRow(label: string, lines: string[], old: string[] | null): TermsRow {
  if (!old) return { label, lines, before: null, marked: [] };
  const same = old.length === lines.length;
  const changed = lines.flatMap((line, i) => (same && line === old[i] ? [] : [i]));
  if (changed.length === 0) return { label, lines, before: null, marked: [] };
  const all = changed.length === lines.length;
  return { label, lines, before: (all ? old : changed.map((i) => old[i])).join(', '), marked: all ? [lines.length - 1] : changed };
}

/** 나눠 갚기 칸. 횟수가 그대로면 바뀐 금액 글만 긋는다 */
function splitRow(terms: OfferTerms, old: OfferTerms | null): TermsRow {
  const count = (value: OfferTerms) => `${value.installments.length}번`;
  const full = (value: OfferTerms) => [count(value), partText(value)].filter(Boolean).join(', ');
  const row = (before: string | null): TermsRow => ({ label: '나눠 갚기', lines: [full(terms)], before, marked: before === null ? [] : [0] });
  if (!old) return row(null);
  if (count(old) !== count(terms)) return row(full(old));
  return row(partText(old) === partText(terms) ? null : partText(old));
}

/** 표. previous 와 다른 값에만 이전 값을 담는다. 이전 값의 해 표기도 이 제안을 보낸 날 기준이라 다른 날이 같은 글이 되지 않는다 */
export function termsRows(offer: Offer, previous: Offer | null): TermsRow[] {
  const base = offeredOn(offer);
  const { terms } = offer;
  const old = previous?.terms ?? null;
  const dates = (value: OfferTerms) => value.installments.map((item) => dayText(item.dueDate, base));
  const amounts = (value: OfferTerms) => value.installments.map((item) => `${item.seq}회차 ${moneyText(item.amount)}`);
  const rows = [
    listRow('빌릴 돈', [moneyText(terms.amount)], old && [moneyText(old.amount)]),
    listRow('갚을 기한', [dayText(terms.dueDate, base)], old && [dayText(old.dueDate, base)]),
    splitRow(terms, old),
    listRow('회차 날짜', dates(terms), old && dates(old)),
  ];
  if (!isEvenSplit(terms)) rows.push(listRow('회차 금액', amounts(terms), old && amounts(old)));
  return rows;
}

/** 보이는 제안: 상대가 거둔 것은 뺀다 */
function visibleOffers(items: readonly Offer[], myRole: ContractDetail['myRole']): Offer[] {
  return items.filter((item) => item.status !== 'WITHDRAWN' || item.proposerRole === myRole);
}

/** 앞에 거두지 않은 제안이 있으면 역제안. 첫 제안을 거두고 다시 보낸 것은 제안 그대로 */
function offerTitle(offer: Offer, previous: Offer | null): string {
  const what = previous ? '역제안' : '제안';
  return offer.status === 'WITHDRAWN' ? `거둔 ${what}` : `${offer.round}차 ${what}`;
}

/** live = 거두지 않은 제안 수, shown = 보이는 제안 수(내가 거둔 것 포함) */
function headTitle(place: 'ended' | 'agreed', live: number, shown: number): string {
  if (live === 0) return shown > 0 ? '보낸 제안을\n거뒀어요' : '오간 제안이\n없어요';
  if (place === 'agreed') return live === 1 ? '한 번에\n합의했어요' : `${live}번 오가고\n합의했어요`;
  return `제안이 ${live}번\n오갔어요`;
}

/** 대화 줄. 날짜 줄은 날이 바뀔 때만 넣는다(24시간 지나 끝나면 끝 줄이 다음 날) */
function talkEntries({ place, detail, peerName, peerCall }: HistoryInput, items: readonly Offer[]): HistoryEntry[] {
  const entries: HistoryEntry[] = [];
  let day = '';
  const openDay = (at: string | null | undefined) => {
    const next = dateOf(at);
    if (!next || next === day) return;
    day = next;
    entries.push({ kind: 'day', key: `day-${entries.length}`, text: next });
  };
  for (const offer of items) {
    const mine = offer.proposerRole === detail.myRole;
    const previous = previousOffer(items, offer);
    openDay(offer.createdAt);
    entries.push({
      kind: 'offer',
      key: `offer-${offer.offerId}`,
      mine,
      title: offerTitle(offer, previous),
      who: mine ? ME : peerName,
      time: formatTimeOfDay(offer.createdAt),
      rows: termsRows(offer, previous),
      message: offer.message?.trim() || null,
      withdrawn:
        offer.status === 'WITHDRAWN'
          ? { summary: termsLine(offer.terms, offeredOn(offer)), note: `보냈다가 거뒀어요. ${peerCall}님에게는 보이지 않아요` }
          : null,
    });
    // 합의를 풀고 다시 협상했으면 합의 줄이 가운데에도 남는다
    if (offer.status === 'ACCEPTED') {
      openDay(offer.respondedAt);
      entries.push({
        kind: 'mark',
        key: `agreed-${offer.offerId}`,
        mark: 'agreed',
        text: mine ? `${peerName}님이 합의했어요` : '내가 합의했어요',
        time: formatTimeOfDay(offer.respondedAt),
      });
    }
  }
  if (place === 'ended') {
    openDay(detail.endedAt);
    entries.push({ kind: 'mark', key: 'ended', mark: 'ended', text: '협상이 끝났어요', time: formatTimeOfDay(detail.endedAt) });
  }
  return entries;
}

/** 처음 차용증 번호 「L-20261119-0042」. 조건을 바꾼 새 차용증은 끝에 차례가 붙는다(「L-20261119-0042-2」) */
const FIRST_CONTRACT_NO = /^L-\d{8}-\d+$/;

/**
 * 마지막 조건(거두지 않은 마지막 제안), 맺은 약속이면 합의한 조건. 그런 제안이 없으면 카드를 그리지 않는다.
 * 서버 finalTerms 는 쓰지 않는다: 누구의 어느 제안인지 알 수 없어, 상대가 거둔 제안의 조건이면 그대로 드러난다(MISSING.md).
 * 갚는 중에 조건을 바꾼 약속의 번호는 새 차용증 것이라 처음 합의한 조건 옆에 붙이지 않는다
 */
function finalCard({ place, detail, peerName }: HistoryInput, items: readonly Offer[], last: Offer | null): FinalCard | null {
  if (!last || (place === 'agreed' && last.status !== 'ACCEPTED')) return null;
  const { terms } = last;
  const base = offeredOn(last);
  const no = detail.contractNo;
  const agreedTag = no && FIRST_CONTRACT_NO.test(no) ? `차용증 ${no}` : null;
  const endedTag = last.status === 'ACCEPTED' ? '서명 전에 끝남' : '합의 안 됨';
  return {
    title: place === 'agreed' ? '합의한 조건' : '마지막 조건',
    by: place === 'agreed' ? null : `${last.proposerRole === detail.myRole ? ME : peerName} ${offerTitle(last, previousOffer(items, last))}`,
    tag: place === 'agreed' ? agreedTag : endedTag,
    amount: moneyText(terms.amount),
    summary: `${dayText(terms.dueDate, base)}까지 ${terms.installments.length}번`,
    lines: terms.installments.map((item) => ({ name: `${item.seq}회차`, date: dayText(item.dueDate, base), amount: moneyText(item.amount) })),
  };
}

export function historyView(input: HistoryInput): HistoryView {
  const { place, detail, history, peerName } = input;
  const items = visibleOffers(history.items, detail.myRole);
  const live = items.filter((item) => item.status !== 'WITHDRAWN');
  const last = live[live.length - 1] ?? null;
  const endedAt = clockOf(detail.endedAt);
  const agreedAt = last?.status === 'ACCEPTED' ? clockOf(last.respondedAt) : null;
  const purge = place === 'ended' ? purgeLine(detail.offersPurgeAt) : null;
  return {
    lead: { name: peerName, text: live.length > 0 ? '님과 주고받은 조건' : '님과의 협상이에요' },
    title: headTitle(place, live.length, items.length),
    foot: place === 'agreed' ? agreedAt && `${agreedAt} 합의` : endedAt && `${endedAt}에 끝났어요`,
    entries: talkEntries(input, items),
    final: finalCard(input, items, last),
    note: purge ? `두 분만 볼 수 있어요. ${purge}` : '두 분만 볼 수 있어요',
  };
}
