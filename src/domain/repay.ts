// 앱으로 갚기(F6a, F6g, F6b) 화면에 그릴 값과 글, 주인 탁유진(10번, 11번)
// 근거: 피그마 1208 프론트 12.20 F6a 2308:26(s1~s5, a1~a9, a7 화면 2308:1718), F6g 2339:43(나누지 않은 2회차),
// F6b 2316:31(한 번에 갚는 약속, 살아 있는 회차가 하나. 고르기는 contractDetail isOneShot). F6b 는 같은 화면에서 글만 다르다(oneShot 갈래).
// 금액, 회차, 남은 돈, 보낸 시각, 거래번호는 서버 값이다(API-TR-03, API-TR-05). 이 파일은 고르고 글로 바꾸기만 한다.
// 「갚은 뒤 남을 돈」(s2)은 보내기 전 미리 보기라 서버의 회차 금액을 더해 보이고, 서버로 보내지 않는다(MISSING.md).
// 이 파일은 node --test 로 바로 돌리므로 '@/' 경로 별칭을 쓰지 않는다.

import type { ContractStatus, Installment, InstallmentList, Peer, TransferStatus } from '../types/index.ts';
import {
  detailCard,
  installmentName,
  isOneShot,
  nextDue,
  ONE_SHOT_TURN,
  visibleInstallments,
  type DetailCardView,
  type ReceiptRow,
} from './contractDetail.ts';
import { dotDateTimeOf, shortDateWithDay } from './dates.ts';
import { moneyTight, withComma } from './money.ts';
import { senderText } from './moneyIn.ts';
import type { RepayAlert, RepayAttempt } from './repayFlow.ts';
import { callName } from './people.ts';

/** 이번에 갚을 회차(서버 값). s2 에서 「보내기」를 누를 때 정해 두고 그 뒤 단계가 같은 회차를 쓴다 */
export type RepayTarget = {
  installmentId: number;
  /** 「2-2」 */
  label: string;
  /** 회차 금액(원, API-TR-03 installment.amount). TR-04 에 이 값을 그대로 보낸다 */
  amount: number;
  dueDate: string;
};

/** 갚기 주소에 들어왔을 때 처음 보일 것 */
export type RepayEntry =
  /** s2 보낼 돈 확인 */
  | { kind: 'confirm'; target: RepayTarget }
  /** 결과를 모르는 갚기가 있음(TR-03 pendingRepayment): s2 대신 a7 부터 보이고 그 송금을 지켜본다 */
  | { kind: 'watch'; transferId: number; installmentId: number }
  /**
   * 앞서 떠난 화면의 시도가 아직 끝나지 않음(store/repayAttempts, 목록에는 아직 흔적이 없을 수 있음):
   * s2, 새 PIN, 새 요청번호 없이 a7 부터 조회로만 따라간다(PR #69 코드래빗 5002231697)
   */
  | { kind: 'resume'; installmentId: number }
  /** 갚을 수 있는 회차가 없음(상환일 전, 이미 갚음): 약속 상세로 */
  | { kind: 'leave' };

export function repayEntry(list: InstallmentList, today: string, attempt?: Pick<RepayAttempt, 'installmentId' | 'settled'> | null): RepayEntry {
  const pending = list.pendingRepayment;
  if (pending) return { kind: 'watch', transferId: pending.transferId, installmentId: pending.installmentId ?? -1 };
  if (attempt && !attempt.settled) return { kind: 'resume', installmentId: attempt.installmentId };
  const next = nextDue(list.installments, today);
  // 갚기는 서버 payable 이 true 일 때만(날짜로 정하지 않는다)
  if (!next?.payable) return { kind: 'leave' };
  return { kind: 'confirm', target: { installmentId: next.installmentId, label: next.label, amount: next.amountWon, dueDate: next.dueDate } };
}

/** 「도윤님」 */
const peerSir = (peerName: string | null | undefined) => (peerName ? `${callName(peerName)}님` : '상대');

/** 받는 사람 「박도윤 (doyun99)」. 아이디가 없으면 이름만 */
export function receiverText(peer: Pick<Peer, 'name' | 'loginId'> | null | undefined): string {
  return peer ? senderText(peer) : '';
}

/** 갚기 이름 「2-2회차 갚기」. 한 번에 갚는 약속은 「한 번에 갚기」(F6b 2316:196, 2316:229) */
const turnName = (target: RepayTarget, oneShot: boolean) => (oneShot ? ONE_SHOT_TURN : `${installmentName(target.label)} 갚기`);

/** s2 머리 말풍선 「2-2회차 갚기 / 도윤님께 3만원⏎보낼게요」(F6a 2308:256, F6g 2339:204, F6b 「한 번에 갚기」 2316:195) */
export function confirmBubble(target: RepayTarget, peerName: string | null | undefined, oneShot = false): { lead: string; title: string } {
  return { lead: turnName(target, oneShot), title: `${peerSir(peerName)}께 ${moneyTight(target.amount)}\n보낼게요` };
}

/** s2 「3만원 보내기」, s3 보내는 돈 카드 머리 「2-2회차 갚기」(한 번에 갚는 약속은 「한 번에 갚기」) */
export const sendButtonText = (target: RepayTarget) => `${moneyTight(target.amount)} 보내기`;
export const sendCardLabel = (target: RepayTarget, oneShot = false) => turnName(target, oneShot);

/** s2 보낼 돈 타일(F6a 2308:265, F6b 2316:170): 금액 묶음, 표 4줄, 파인 줄 「갚은 뒤 남을 돈」 */
export type SendSummaryView = {
  amount: string;
  amountFull: string;
  /** 금액 아래 올리브 한 줄 「회차 금액은 한 번에 보내요」(F6b 「약속한 돈을 한 번에 보내요」 2316:174) */
  note: string;
  rows: ReceiptRow[];
  /**
   * 「10만원」, 「1번 남음」. 한 번에 갚는 약속은 「0원」만(count null)이고 이름 아래 sub 「다 갚으면 유나님과 약속이 끝나요」(2316:192)
   */
  after: { amount: string; count: string | null; sub: string | null };
};

/** 이 회차를 빼고 아직 안 낸 회차(대체된 회차 제외) */
function othersLeft(items: readonly Installment[], installmentId: number): Installment[] {
  return visibleInstallments(items).filter((item) => item.installmentId !== installmentId && item.status !== 'PAID');
}

/**
 * 한 번에 갚는 약속(isOneShot)은 F6b s2(2316:170) 글: 「약속한 돈을 한 번에 보내요」, 회차 「한 번에 갚기, 12/17(목)」,
 * 「갚은 뒤 | 약속 끝」, 파인 줄 「갚은 뒤 남을 돈 / 다 갚으면 유나님과 약속이 끝나요 | 0원」(「N번 남음」 없음)
 */
export function sendSummaryView(list: InstallmentList, target: RepayTarget, peer: Pick<Peer, 'name' | 'loginId'> | null | undefined): SendSummaryView {
  const oneShot = isOneShot(list.installments);
  const name = oneShot ? ONE_SHOT_TURN : installmentName(target.label);
  const left = othersLeft(list.installments, target.installmentId);
  return {
    amount: moneyTight(target.amount),
    amountFull: `${withComma(target.amount)}원`,
    note: oneShot ? '약속한 돈을 한 번에 보내요' : '회차 금액은 한 번에 보내요',
    rows: [
      { label: '받는 사람', value: receiverText(peer) },
      { label: '보내는 곳', value: '내 주계좌' },
      { label: '회차', value: `${name}, ${shortDateWithDay(target.dueDate)}` },
      oneShot ? { label: '갚은 뒤', value: '약속 끝' } : { label: `갚은 뒤 ${name}`, value: '다 갚음' },
    ],
    after: {
      amount: moneyTight(left.reduce((sum, item) => sum + item.amount, 0)),
      count: oneShot ? null : `${left.length}번 남음`,
      sub: oneShot ? `다 갚으면 ${peerSir(peer?.name)}과 약속이 끝나요` : null,
    },
  };
}

/** 보낸 시각으로 보일 값: 도착 시각 → 나간 시각 → 요청 시각(서버 값) */
export function sentAtOf(transfer: Pick<TransferStatus, 'requestedAt' | 'withdrawnAt' | 'depositedAt'>): string {
  return transfer.depositedAt ?? transfer.withdrawnAt ?? transfer.requestedAt;
}

/**
 * s4 다 갚았어요(F6a 2308:376): 말풍선, 「이번에 보낸 돈」 타일.
 * 영수증은 갚은 뒤 서버가 따로 만들어(EVT-08) 늦을 수 있다. receiptReady 가 false 면(회차에 receiptDocumentId 가 아직 없음)
 * 「영수증이 나왔어요」 줄을 빼고, 화면은 「영수증 보기」도 그리지 않는다(들어옴 F5b, F6e 와 같은 방식)
 * 말풍선 큰 문장: 나눈 회차는 「3만원 보냈어요!⏎2-2회차 다 갚았어요」(F6a 2308:411), 나누지 않은 회차는 「2회차 10만원⏎다 갚았어요」(F6g 2339:344)
 * 한 번에 갚는 약속(oneShot)은 F6b s4(2316:333): 약속이 끝났으면(ended, 약속 상태 COMPLETED 서버 값) 「5만원 다 갚았어요! / 유나님과의 약속이⏎끝났어요」.
 * 완납이 늦게 바뀌는 동안(EVT-09)은 끝났다고 말하지 않고 「유나님과의 약속 / 5만원⏎다 갚았어요」(피그마에 없는 모양, 11번 가안).
 * 카드 줄 「유나님에게 알림을 보냈어요⏎완납 영수증이 나왔어요」(2316:275), 회차 「한 번에 갚기」.
 * 완납 전에 영수증이 먼저 나오면 둘째 줄은 「한 번에 갚기 영수증이 나왔어요」(영수증 화면 판 제목과 같게)
 */
export type RepayDoneView = {
  bubble: { lead: string; title: string };
  amount: string;
  amountFull: string;
  /** 「도윤님에게 알림을 보냈어요⏎2-2회차 영수증이 나왔어요」. 영수증이 아직 없으면 첫 줄만 */
  note: string;
  rows: ReceiptRow[];
};

export function repayDoneView(
  transfer: Pick<TransferStatus, 'amount' | 'transferNo' | 'requestedAt' | 'withdrawnAt' | 'depositedAt'>,
  label: string,
  peer: Pick<Peer, 'name' | 'loginId'> | null | undefined,
  receiptReady = true,
  oneShot: { ended: boolean } | null = null,
): RepayDoneView {
  const name = oneShot ? ONE_SHOT_TURN : label ? installmentName(label) : '';
  const sir = peerSir(peer?.name);
  const money = moneyTight(transfer.amount);
  // 회차 이름을 모르면(목록에서도 못 찾음) 이름 없이 「3만원 보냈어요!⏎다 갚았어요」
  const title = !label ? `${money} 보냈어요!\n다 갚았어요` : label.includes('-') ? `${money} 보냈어요!\n${name} 다 갚았어요` : `${name} ${money}\n다 갚았어요`;
  const bubble = !oneShot
    ? { lead: `${sir}과의 약속`, title }
    : oneShot.ended
      ? { lead: `${money} 다 갚았어요!`, title: `${sir}과의 약속이\n끝났어요` }
      : { lead: `${sir}과의 약속`, title: `${money}\n다 갚았어요` };
  // 한 번에 갚는 약속의 영수증 줄은 영수증 화면(s5) 판 제목과 같은 때 바뀐다(contractDetail receiptView):
  // 약속이 완납이 된 뒤에만 「완납 영수증」, 그 전(완납이 늦게 오는 동안)은 「한 번에 갚기 영수증」(PR #71 진성민, 코드래빗)
  const receiptLine = oneShot
    ? oneShot.ended
      ? '완납 영수증이 나왔어요'
      : `${ONE_SHOT_TURN} 영수증이 나왔어요`
    : `${name ? `${name} ` : ''}영수증이 나왔어요`;
  return {
    bubble,
    amount: money,
    amountFull: `${withComma(transfer.amount)}원`,
    note: receiptReady ? `${sir}에게 알림을 보냈어요\n${receiptLine}` : `${sir}에게 알림을 보냈어요`,
    rows: [
      { label: '회차', value: name },
      { label: '받는 사람', value: receiverText(peer) },
      { label: '보낸 시각', value: dotDateTimeOf(sentAtOf(transfer)) },
      { label: '거래번호', value: transfer.transferNo },
    ],
  };
}

/**
 * s4 의 회차 이름(「2-2」). 보낸 회차(targetLabel)를 알면 그 이름, 들어올 때 지켜본 갚기라 회차를 몰랐으면 새로 읽은 목록에서
 * 송금의 회차(installmentId)를 찾는다. 못 찾으면 빈 글(그러면 s4 글은 회차 이름 없이, 「영수증 보기」는 약속 상세로)
 */
export function doneLabel(targetLabel: string | null | undefined, list: InstallmentList | null | undefined, installmentId: number | null | undefined): string {
  const named = targetLabel?.trim();
  if (named) return named;
  return list?.installments.find((item) => item.installmentId === installmentId)?.label.trim() ?? '';
}

/**
 * s4 「영수증 보기」가 갈 곳. 회차 이름이 있으면 그 회차 영수증(/contract/[id]/receipt/[no]),
 * 비면 빈 번호 영수증 주소(F6f a2 잘못된 주소) 대신 약속 상세(상세 회차 원장에서 영수증을 연다)
 */
export function doneReceiptGoal(label: string): { kind: 'receipt'; no: string } | { kind: 'detail' } {
  const no = label.trim();
  return no ? { kind: 'receipt', no } : { kind: 'detail' };
}

/**
 * s4 「남은 돈」 약속 카드: 약속 상세 카드와 같고 아래 줄만 「30만원 중 20만원 갚았어요」(F6a 2308:458).
 * 한 번에 갚는 약속의 「약속 끝」 판(F6b 2316:297)은 아래 줄이 「5만원 다 갚았어요」(2316:307).
 * 마지막 회차를 갚아 약속이 끝났으면(약속 상태 COMPLETED, 서버 값) 작은 알약은 「완납」 한 칸(들어옴 moneyInCard 와 같다, PR #69 진성민)
 */
export function remainCard(list: InstallmentList, today: string, status?: ContractStatus): DetailCardView {
  const paidNote = isOneShot(list.installments)
    ? `${moneyTight(list.principal)} 다 갚았어요`
    : `${moneyTight(list.principal)} 중 ${moneyTight(list.paid)} 갚았어요`;
  const card = { ...detailCard(list, 'borrower', today), paidNote };
  if (status !== 'COMPLETED') return card;
  return { ...card, smallPill: { kind: 'status', pill: { tone: 'done', front: '완납', back: null } } };
}

/** s4 「다음은 3회차」 타일(F6a 2308:484). 남은 회차가 없으면 null */
export function nextTurnView(list: InstallmentList, today: string): { title: string; date: string; amount: string } | null {
  const next = nextDue(list.installments, today);
  if (!next) return null;
  return { title: `다음은 ${next.name}`, date: `${next.date}${next.tail}`, amount: next.amount };
}

/** a7 단계 하나. done 끝남, now 지금, todo 아직 */
export type CheckingStep = { title: string; sub: string; state: 'done' | 'now' | 'todo' };

/** a7 「은행이 확인하고 있어요」 화면(F6a 2308:1718). note 는 단계 아래 안내 두 줄 */
export type CheckingView = { bubble: { lead: string; title: string }; steps: CheckingStep[]; note: { main: string; sub: string } };

/** 「03.05 18:40」(한국 시각). 잘못된 값은 빈 글 */
function monthDayTime(at: string | null | undefined): string {
  return at ? dotDateTimeOf(at).slice(5) : '';
}

/**
 * sentAt: 보낸 시각(송금 상태의 요청 시각). 아직 송금 기록을 확인하지 못했으면(응답을 잃음) null: 서버가 받지 않았을 수도 있어
 * 「보냈어요」, 「은행이 확인하고 있어요」, 「결과는 알림으로 알려 드릴게요」라고 하지 않는다(피그마에 없는 가안 글, src/api/MISSING.md, PR #119)
 */
export function checkingView(input: { amount: number; peerName: string | null | undefined; sentAt: string | null | undefined }): CheckingView {
  const money = moneyTight(input.amount);
  const sir = peerSir(input.peerName);
  const when = monthDayTime(input.sentAt);
  const arrival: CheckingStep = { title: `${sir} 계좌에 도착`, sub: `${sir} 주계좌에 들어가면 끝나요`, state: 'todo' };
  if (!input.sentAt) {
    return {
      bubble: { lead: `${sir}께 ${money} 갚기`, title: '결과를 확인하고\n있어요' },
      steps: [
        { title: '보냈는지 확인하고 있어요', sub: `내 주계좌에서 ${money}`, state: 'now' },
        { title: '은행 확인', sub: `${sir} 계좌에 들어가는지 확인`, state: 'todo' },
        arrival,
      ],
      note: { main: '갚기 결과를 아직 확인하지 못했어요', sub: '화면을 닫았다면 갚기를 다시 열어 확인해 주세요' },
    };
  }
  return {
    bubble: { lead: `${sir}께 보낸 ${money}`, title: '은행이 확인하고\n있어요' },
    steps: [
      { title: '보냈어요', sub: when ? `${when}, 내 주계좌에서 ${money}` : `내 주계좌에서 ${money}`, state: 'done' },
      { title: '은행이 확인하고 있어요', sub: `${sir} 계좌에 들어가는지 확인 중`, state: 'now' },
      arrival,
    ],
    note: { main: '결과는 알림으로 알려 드릴게요', sub: '돈이 두 번 나가지 않아요. 이 화면을 닫아도 괜찮아요' },
  };
}

/** 알림창 글과 버튼 */
export type RepayAlertText = { title: string; body: string; primary: string; secondary?: string };

/** 공통 알림창 본문이 비었을 때(사용자 12-21 결정 가안) */
export const COMMON_ALERT_BODY = '잠시 뒤에 다시 갚아 주세요.';

/**
 * 알림창 글(피그마 12.20 F6a a3~a9 2308:974~2308:1473, F6b a3~a10 2316:584~2316:1317, 공통 알림창은 12-21 결정 가안).
 * 금액은 이번 회차 금액, 이름은 받는 사람 부르는 이름, message 는 서버가 준 문장(공통 알림창만 씀).
 * oneShot: 한 번에 갚는 약속. a6 마지막 줄이 「약속은 끝나지 않고 그대로예요.」(F6b 2316:889). a10 은 F6b 에만 있다(2316:1375)
 */
export function repayAlertText(
  alert: RepayAlert,
  input: { amount: number; peerName: string | null | undefined; label: string; message?: string | null; oneShot?: boolean },
): RepayAlertText {
  const money = moneyTight(input.amount);
  const sir = peerSir(input.peerName);
  switch (alert) {
    case 'a3':
      return { title: '주계좌에 돈이 부족해요', body: `주계좌 잔액이 ${money}보다 적어요.\n빠져나간 돈은 없어요.\n잔액을 채운 뒤 다시 갚아 주세요.`, primary: '확인' };
    case 'a4':
      return { title: '은행 점검 중이에요', body: '은행 점검 시간이라 보내지 못했어요.\n빠져나간 돈은 없어요.\n점검이 끝나면 다시 갚아 주세요.', primary: '확인' };
    case 'a5':
      return {
        title: '앞의 갚기를 처리하고 있어요',
        body: '먼저 누른 갚기를 은행이 처리하고 있어요.\n이번에는 보내지 않아서 빠져나간 돈은 없어요.\n결과는 알림으로 알려 드릴게요.',
        primary: '확인',
      };
    case 'a6':
      return {
        title: `${money}을 돌려드렸어요`,
        body: input.oneShot
          ? `${sir} 주계좌에 들어가지 않아\n내 주계좌로 돌려드렸어요.\n약속은 끝나지 않고 그대로예요.`
          : `${sir} 주계좌에 들어가지 않아서\n내 주계좌로 돌려드렸어요.\n${installmentName(input.label)}는 아직 안 갚은 그대로예요.`,
        primary: '다시 갚기',
        secondary: '나중에 갚기',
      };
    case 'a8':
      return { title: '보내는 계좌와 받는 계좌가 같아요', body: `내 주계좌와 ${sir} 주계좌가 같아요.\n빠져나간 돈은 없어요.\n내 정보에서 주계좌를 확인해 주세요.`, primary: '확인' };
    case 'a9':
      // 지금은 고르는 곳이 없다: 503 UPSTREAM_UNAVAILABLE 은 돈이 나갔는지 몰라 조회부터 한다(repayFlow ERROR_ALERT, #112)
      return { title: '은행 연결이 잠시 안 돼요', body: '은행과 연결이 잠시 끊겨서 보내지 못했어요.\n빠져나간 돈은 없어요.\n잠시 뒤에 다시 갚아 주세요.', primary: '확인' };
    case 'a10':
      return { title: '이미 다 갚은 약속이에요', body: '이 약속은 이미 다 갚아서 끝났어요.\n빠져나간 돈은 없어요.', primary: '끝난 약속 보기', secondary: '홈으로' };
    case 'common':
      return { title: '지금은 갚을 수 없어요', body: input.message?.trim() || COMMON_ALERT_BODY, primary: '확인' };
  }
}

/**
 * 알림창을 닫은 뒤 갈 곳: s2 보낼 돈 확인(새 번호, 새 PIN 으로 다시), s1 약속 상세,
 * a10 은 「끝난 약속 보기」 F9e(/contract/[id]/done), 「홈으로」와 덮개, 뒤로 키는 홈(F6b 흐름 메모 2316:1419)
 */
export function alertNext(alert: RepayAlert, choice: 'primary' | 'secondary' | 'close' = 'primary'): 'confirm' | 'detail' | 'done' | 'home' {
  if (alert === 'a10') return choice === 'primary' ? 'done' : 'home';
  if (choice === 'secondary') return 'detail';
  return alert === 'a5' ? 'detail' : 'confirm';
}
