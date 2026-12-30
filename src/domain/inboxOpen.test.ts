// 알림을 누르면 갈 곳(domain/inboxOpen.ts), 주인 탁유진(16번). 총괄 결정 표의 줄마다 하나 이상

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { ChangeRequest, ContractDetail, Installment, InstallmentList, Notice, TransferStatus } from '../types/index.ts';
import { contractIdOf, needsInstallments, noticeTarget, transferIdOf, type NoticeFacts } from './inboxOpen.ts';

const ID = 42;

const notice = (type: string, more: Partial<Notice> = {}): Notice => ({
  notificationId: 1,
  tab: 'BORROW',
  category: 'REPAYMENT',
  type,
  title: '제목',
  body: '설명',
  contractId: ID,
  link: { screen: 'CONTRACT_DETAIL', params: { contractId: ID } },
  read: false,
  createdAt: '2027-03-01T00:00:00Z',
  ...more,
});
const result = (type: string, more: Partial<Notice> = {}) => notice(type, { link: { screen: 'TRANSFER_RESULT', params: { transferId: 7 } }, ...more });

const contract = (more: Partial<ContractDetail> = {}): ContractDetail =>
  ({ contractId: ID, status: 'REPAYING', endReason: null, myRole: 'BORROWER', myAction: 'NONE', peer: { name: '박도윤' }, pendingChange: null, ...more }) as ContractDetail;
const lender = (more: Partial<ContractDetail> = {}) => contract({ myRole: 'LENDER', ...more });
const change = (requesterRole: 'LENDER' | 'BORROWER', batchId: number | null = null) => ({ changeId: 31, requesterRole, status: 'PENDING', batchId }) as ChangeRequest;

const turn = (label: string, status: Installment['status'], installmentId = 5, payable = false) => ({ installmentId, label, status, dueDate: '2027-03-05', amount: 30_000, payable }) as Installment;
const list = (...installments: Installment[]) => ({ installments }) as InstallmentList;
const transfer = (more: Partial<TransferStatus> = {}): TransferStatus => ({
  transferId: 7,
  transferNo: 'T-1',
  kind: 'REPAY',
  contractId: ID,
  installmentId: 5,
  amount: 30_000,
  status: 'COMPLETED',
  nextAction: 'NONE',
  requestedAt: '2027-03-01T00:00:00Z',
  ...more,
});

const facts = (more: Partial<NoticeFacts> = {}): NoticeFacts => ({ contract: contract(), transfer: null, installments: null, ...more });
/** 「/contract/[id]/receipt/[no] no=2-1」 처럼 */
function goes(item: Notice, more: Partial<NoticeFacts> = {}): string {
  const target = noticeTarget(item, facts(more));
  if (target.kind !== 'open') return target.kind;
  const rest = Object.entries(target.href.params).filter(([key, value]) => !(key === 'id' && value === String(ID)));
  return [target.href.pathname, ...rest.map(([key, value]) => `${key}=${value}`)].join(' ');
}
const DETAIL = '/contract/[id]';

test('갚기 결과: 성공이면 그 회차 영수증(끝난 약속도), 회차를 모르면 약속 상세, 처리 중이면 약속 상세', () => {
  const paid = { transfer: transfer(), installments: list(turn('2-1', 'PAID'), turn('2-2', 'SCHEDULED', 6)) };
  assert.equal(goes(result('REPAID'), paid), '/contract/[id]/receipt/[no] no=2-1 from=inbox');
  assert.equal(goes(result('REPAID'), { ...paid, contract: contract({ status: 'COMPLETED' }) }), '/contract/[id]/receipt/[no] no=2-1 from=inbox');
  assert.equal(goes(result('REPAID'), { transfer: transfer() }), DETAIL);
  assert.equal(goes(result('REPAY_STARTED'), { transfer: transfer({ status: 'REQUESTED' }) }), DETAIL);
  assert.equal(goes(result('REPAY_STARTED'), { transfer: transfer({ status: 'CONFIRMING', nextAction: 'WAIT' }) }), DETAIL);
});

test('갚기 실패, 돌려받음: 갚기 화면의 이유 글과 「약속 보기」. 그 뒤에 갚은 회차면 약속 상세', () => {
  const failed = transfer({ status: 'FAILED', failureCode: 'INSUFFICIENT_BALANCE' });
  const unpaid = list(turn('2-2', 'SCHEDULED'), turn('3', 'SCHEDULED', 6));
  const alert = noticeTarget(result('REPAY_FAILED'), facts({ transfer: failed, installments: unpaid }));
  assert.ok(alert.kind === 'failed');
  assert.equal(alert.title, '주계좌에 돈이 부족해요');
  assert.equal(alert.contractId, ID);
  assert.equal(alert.again, null);
  const returned = noticeTarget(result('REPAY_RETURNED'), facts({ transfer: transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED' }), installments: unpaid }));
  assert.ok(returned.kind === 'failed' && returned.body.includes('2-2회차는 아직 안 갚은 그대로예요'));
  const unknown = noticeTarget(result('REPAY_FAILED'), facts({ transfer: transfer({ status: 'FAILED', failureCode: 'NEW_CODE', failureMessage: '서버 문장' }), installments: unpaid }));
  assert.ok(unknown.kind === 'failed' && unknown.body === '서버 문장');
  assert.equal(goes(result('REPAY_RETURNED'), { transfer: failed, installments: list(turn('2-2', 'PAID')) }), DETAIL);
  assert.equal(goes(result('REPAY_FAILED'), { transfer: failed, contract: contract({ status: 'COMPLETED' }) }), 'ended', '끝난 약속이면 b4');
});

test('은행이 돌려보낸 갚기(a6): 그 회차를 지금 갚을 수 있을 때만 「다시 갚기」, 「나중에 갚기」. 다른 갚기 실패는 갚을 수 있어도 「약속 보기」', () => {
  const again = (failureCode: string | null, payable: boolean, status: Installment['status'] = 'SCHEDULED') => {
    const alert = noticeTarget(result('REPAY_RETURNED'), facts({ transfer: transfer({ status: 'FAILED', failureCode }), installments: list(turn('2-2', status, 5, payable)) }));
    assert.ok(alert.kind === 'failed', `${failureCode}`);
    return alert.again;
  };
  const both = { primary: '다시 갚기', secondary: '나중에 갚기' };
  assert.deepEqual(again('DEPOSIT_REJECTED_RETURNED', true), both);
  assert.deepEqual(again('DEPOSIT_REJECTED_RETURNED', true, 'OVERDUE'), both);
  assert.equal(again('DEPOSIT_REJECTED_RETURNED', false), null, '갚을 날 전이거나 잠김');
  for (const code of ['INSUFFICIENT_BALANCE', 'BANK_MAINTENANCE', 'ACCOUNT_SUSPENDED', 'NEW_CODE', null]) assert.equal(again(code, true), null, `${code}`);
});

test('갚기 실패인데 그 회차를 모르거나 다시 갚는 중이면 「아직 안 갚은 그대로」라고 말하지 않고 약속 상세', () => {
  const failed = transfer({ status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED' });
  assert.equal(goes(result('REPAY_RETURNED'), { transfer: failed, installments: null }), DETAIL, '회차를 못 읽음');
  assert.equal(goes(result('REPAY_RETURNED'), { transfer: failed, installments: list(turn('3', 'SCHEDULED', 6)) }), DETAIL, '그 회차가 없음');
  assert.equal(goes(result('REPAY_RETURNED'), { transfer: { ...failed, installmentId: null }, installments: list(turn('2-2', 'SCHEDULED')) }), DETAIL);
  assert.equal(goes(result('REPAY_RETURNED'), { contract: null, transfer: failed, installments: list(turn('2-2', 'SCHEDULED')) }), DETAIL, '약속을 못 읽음');
  const again = { ...list(turn('2-2', 'SCHEDULED')), pendingRepayment: { transferId: 8, installmentId: 5 } } as InstallmentList;
  assert.equal(goes(result('REPAY_RETURNED'), { transfer: failed, installments: again }), DETAIL, '다시 갚는 중');
});

test('대여 송금 결과: 성공이면 약속 상세, 실패면 서버 문장, 돌려받음이면 금액', () => {
  const sent = transfer({ kind: 'DISBURSE', installmentId: null, amount: 300_000 });
  assert.equal(goes(result('DISBURSED', { tab: 'LEND' }), { contract: lender(), transfer: sent }), DETAIL);
  const failed = noticeTarget(result('DISBURSE_FAILED'), facts({ contract: lender({ status: 'CONCLUDED' }), transfer: { ...sent, status: 'FAILED', failureCode: 'ACCOUNT_SUSPENDED', failureMessage: '주계좌가 정지돼 보낼 수 없어요.' } }));
  assert.deepEqual(failed, { kind: 'failed', contractId: ID, title: '돈을 보내지 못했어요', body: '주계좌가 정지돼 보낼 수 없어요.', again: null });
  const returned = noticeTarget(result('DISBURSE_FAILED'), facts({ contract: lender({ status: 'CONCLUDED' }), transfer: { ...sent, status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED' } }));
  assert.ok(returned.kind === 'failed' && returned.title === '30만원을 돌려드렸어요' && returned.again === null);
  assert.equal(goes(result('RETURN_HELD'), { contract: lender({ status: 'DISBURSING' }), transfer: { ...sent, status: 'CONFIRMING' } }), '/contract/[id]/fund');
});

test('대여 송금 실패 뒤 다시 보냈으면 옛 실패 알림은 지금 약속 상태의 화면. 약속을 못 읽으면 단정하지 않고 약속 상세', () => {
  const old = { transfer: transfer({ kind: 'DISBURSE', installmentId: null, status: 'FAILED', failureCode: 'ACCOUNT_SUSPENDED' }) };
  assert.equal(goes(result('DISBURSE_FAILED'), { ...old, contract: lender() }), DETAIL, '상환 중');
  assert.equal(goes(result('DISBURSE_FAILED'), { ...old, contract: lender({ status: 'DISBURSING' }) }), '/contract/[id]/fund');
  assert.equal(goes(result('DISBURSE_FAILED'), { ...old, contract: null }), DETAIL);
});

test('들어온 돈(REPAID, 빌려준 사람): 마지막에 받은 회차의 알림만 들어옴 화면. 더 나중에 받은 회차가 있거나 모르면 약속 상세, 완납 뒤면 b4', () => {
  const paid = (label: string, paidAt: string, id: number) => ({ ...turn(label, 'PAID', id), paidAt });
  const first = paid('1', '2027-01-31T05:07:22Z', 1);
  const second = paid('2-1', '2027-02-28T11:05:40Z', 2);
  const both = list(first, second, turn('2-2', 'SCHEDULED', 3));
  const at = (createdAt: string) => notice('REPAID', { tab: 'LEND', createdAt });
  const [old, fresh] = [at('2027-01-31T05:07:24Z'), at('2027-02-28T11:05:42Z')];
  const over = lender({ status: 'COMPLETED' });
  assert.equal(goes(fresh, { contract: lender(), installments: both }), '/contract/[id]/received');
  assert.equal(goes(old, { contract: lender(), installments: list(first) }), '/contract/[id]/received', '아직 그 뒤에 받은 회차가 없음');
  assert.equal(goes(old, { contract: lender(), installments: both }), DETAIL, '새 알림을 아직 못 읽었어도 회차로 안다');
  assert.equal(goes(at('2027-02-28T11:05:39Z'), { contract: lender(), installments: both }), '/contract/[id]/received', '서버끼리 시계가 조금 어긋남');
  assert.equal(goes(fresh, { contract: lender() }), DETAIL, '회차를 못 읽음');
  assert.equal(goes(fresh, { contract: over, installments: both }), '/contract/[id]/received');
  assert.equal(goes(old, { contract: over, installments: both }), 'ended');
  assert.equal(goes(notice('REPAID'), { installments: both }), DETAIL, '빌린 사람인데 송금 번호가 없음');
});

test('들어온 돈: 30초 간격으로 두 회차를 받았으면 어느 알림이든 약속 상세(어느 회차인지 모름)', () => {
  const paid = (label: string, paidAt: string, id: number) => ({ ...turn(label, 'PAID', id), paidAt });
  const twice = { contract: lender(), installments: list(paid('1', '2027-02-28T12:00:00Z', 1), paid('2', '2027-02-28T12:00:30Z', 2)) };
  const at = (createdAt: string) => notice('REPAID', { tab: 'LEND', createdAt });
  assert.equal(goes(at('2027-02-28T12:00:00Z'), twice), DETAIL);
  assert.equal(goes(at('2027-02-28T12:00:32Z'), twice), DETAIL);
  assert.equal(goes(at('2027-02-28T12:05:00Z'), twice), DETAIL, '둘 다 지난 뒤 늦게 온 알림');
});

test('들어온 돈: 늦게 온 알림은 받은 회차가 하나뿐일 때만, 둘 이상이면 마지막 회차와 때가 맞을 때만 들어옴 화면', () => {
  const paid = (label: string, paidAt: string, id: number) => ({ ...turn(label, 'PAID', id), paidAt });
  const [first, second] = [paid('1', '2027-01-31T12:00:00Z', 1), paid('2', '2027-02-28T12:00:00Z', 2)];
  const at = (createdAt: string) => notice('REPAID', { tab: 'LEND', createdAt });
  const one = { contract: lender(), installments: list(first, turn('2', 'SCHEDULED', 2)) };
  const two = { contract: lender(), installments: list(first, second, turn('3', 'SCHEDULED', 3)) };
  assert.equal(goes(at('2027-01-31T12:05:00Z'), one), '/contract/[id]/received', '하나만 받았고 알림이 5분 늦음');
  assert.equal(goes(at('2027-01-31T11:58:00Z'), one), DETAIL, '하나뿐이어도 알림보다 1분 넘게 뒤에 받음');
  assert.equal(goes(at('2027-02-28T12:00:02Z'), two), '/contract/[id]/received', '마지막 회차와 때가 맞음');
  assert.equal(goes(at('2027-02-28T12:05:00Z'), two), DETAIL, '둘 가운데 어느 것인지 모름');
});

test('연체 알림은 두 사람 모두 약속 상세(F-NTF-03-2: 빌린 사람 F5c, 빌려준 사람 F5a), 사정 알림은 빌려준 사람만 F8d', () => {
  const late = list(turn('2', 'OVERDUE'));
  assert.equal(goes(notice('OVERDUE', { tab: 'LEND' }), { contract: lender(), installments: late }), DETAIL);
  assert.equal(goes(notice('OVERDUE'), { installments: late }), DETAIL, '밀린 회차가 있어도 F8b 로 바로 가지 않는다');
  assert.equal(goes(notice('OVERDUE')), DETAIL);
  assert.equal(goes(notice('OVERDUE_NOTE', { tab: 'LEND' }), { contract: lender() }), '/contract/[id]/overdue');
  assert.equal(goes(notice('OVERDUE_NOTE_ANSWERED')), DETAIL);
});

test('연결 단계 약속: 홈 카드와 같은 연결 화면', () => {
  assert.equal(goes(notice('CONNECT_INVITED'), { contract: contract({ status: 'WAITING_PEER', myAction: 'CONFIRM_PEER' }) }), '/connect/open/[contractId] contractId=42');
  assert.equal(goes(notice('CONNECT_JOINED'), { contract: lender({ status: 'PEER_JOINED' }) }), '/connect/qr contractId=42');
  assert.equal(goes(notice('CONNECT_JOINED'), { contract: contract({ status: 'PEER_CONFIRMED' }) }), '/connect/scan contractId=42');
  assert.equal(goes(notice('CONNECT_INVITED')), DETAIL, '지금은 상환 중인 약속');
});

test('받은 초대: 약속을 못 읽으면(받기 전에는 당사자가 아님, 통신 끊김) 초대 열기, 다른 알림은 약속 상세', () => {
  assert.equal(goes(notice('CONNECT_INVITED'), { contract: null }), '/connect/open/[contractId] contractId=42');
  assert.equal(goes(notice('CONNECT_JOINED'), { contract: null }), DETAIL);
  assert.equal(goes(notice('CONNECT_INVITED'), { contract: contract({ status: 'NEGOTIATING' }) }), '/contract/[id]/negotiate', '이미 받은 초대');
});

test('협상, 서명, 송금 단계는 그 단계 주소. 알림 종류가 아니라 지금 상태로 고른다', () => {
  for (const [status, path] of [['NEGOTIATING', 'negotiate'], ['SIGNING', 'sign'], ['CONCLUDED', 'fund'], ['DISBURSING', 'fund']] as const) {
    assert.equal(goes(notice('OFFER_SENT'), { contract: contract({ status }) }), `/contract/[id]/${path}`, status);
  }
  assert.equal(goes(notice('PEER_SIGNED')), DETAIL);
});

test('변경: 받은 요청이면 답하는 화면과 요청 번호, 보낸 요청이면 보낸 화면, 열린 요청이 없으면 약속 상세', () => {
  const received = { contract: lender({ myAction: 'RESPOND_CHANGE', pendingChange: change('BORROWER') }) };
  assert.equal(goes(notice('CHANGE_PROPOSED'), received), '/contract/[id]/change/review requestId=31');
  assert.equal(goes(notice('CHANGE_ACCEPTED'), { contract: contract({ myAction: 'SIGN_CHANGE', pendingChange: change('BORROWER') }) }), '/contract/[id]/change');
  assert.equal(goes(notice('CHANGE_SIGN_EXPIRED'), { contract: contract({ myAction: 'WAIT_CHANGE', pendingChange: change('BORROWER') }) }), '/contract/[id]/change');
  assert.equal(goes(notice('CHANGE_ACCEPTED')), DETAIL);
  assert.equal(goes(notice('DUE_ALERT'), received), DETAIL, '변경 알림이 아님');
});

test('여러 약속을 묶은 변경 요청: 보낸 쪽은 모두의 답이 보이는 도우미, 받은 쪽은 답하는 화면(그 주소가 7m 을 고른다)', () => {
  assert.equal(goes(notice('CHANGE_ACCEPTED'), { contract: contract({ pendingChange: change('BORROWER', 6501) }) }), '/(tabs)/helper contractId=42 from=inbox');
  assert.equal(goes(notice('CHANGE_PROPOSED'), { contract: lender({ pendingChange: change('BORROWER', 6501) }) }), '/contract/[id]/change/review requestId=31');
});

test('묶음에서 상대가 모두 서명했다는 알림: 내가 서명할 차례면 묶음 서명, 아니면 약속 상세', () => {
  const mine = (over: Partial<ContractDetail> = {}) => ({ contract: contract({ myAction: 'SIGN_CHANGE', pendingChange: change('BORROWER', 6501), ...over }) });
  assert.equal(goes(notice('PEER_SIGNED'), mine()), '/change-batch/[batchId]/sign batchId=6501');
  assert.equal(goes(notice('PEER_SIGNED', { link: { screen: 'CHANGE_BATCH', params: { batchId: 9999 } } as Notice['link'] }), mine()), '/change-batch/[batchId]/sign batchId=6501', '알림의 link 는 쓰지 않는다');
  assert.equal(goes(notice('PEER_SIGNED'), mine({ myAction: 'WAIT_CHANGE' })), DETAIL, '이미 서명했거나 상대를 기다림');
  assert.equal(goes(notice('PEER_SIGNED'), { contract: lender({ myAction: 'SIGN_CHANGE', pendingChange: change('BORROWER', 6501) }) }), '/contract/[id]/change/review requestId=31', '묶음을 받은 사람은 7m');
  assert.equal(goes(notice('PEER_SIGNED'), mine({ pendingChange: null })), DETAIL);
});

test('약속 하나를 바꾸는 요청에서 상대가 서명했다는 알림: 내가 서명할 차례면 보낸 화면이나 받은 화면(둘 다 서명부터), 아니면 약속 상세(F-NTF-06)', () => {
  const signed = (myRole: 'LENDER' | 'BORROWER', requesterRole: 'LENDER' | 'BORROWER', myAction: ContractDetail['myAction'] = 'SIGN_CHANGE') =>
    goes(notice('PEER_SIGNED'), { contract: contract({ myRole, myAction, pendingChange: change(requesterRole) }) });
  assert.equal(signed('BORROWER', 'BORROWER'), '/contract/[id]/change', '7a');
  assert.equal(signed('LENDER', 'LENDER'), '/contract/[id]/change', '7p');
  assert.equal(signed('LENDER', 'BORROWER'), '/contract/[id]/change/review requestId=31', '7b, 7e');
  assert.equal(signed('BORROWER', 'LENDER'), '/contract/[id]/change/review requestId=31', '7h');
  for (const myAction of ['WAIT_CHANGE', 'RESPOND_CHANGE', 'REPAY'] as const) {
    assert.equal(signed('BORROWER', 'BORROWER', myAction), DETAIL, myAction);
    assert.equal(signed('LENDER', 'BORROWER', myAction), DETAIL, myAction);
  }
});

test('도우미 알림은 약속을 읽지 못해도 그 약속의 도우미', () => {
  assert.equal(goes(notice('ASSISTANT_SHORTFALL'), { contract: null }), '/(tabs)/helper contractId=42 from=inbox');
  assert.equal(goes(notice('ASSISTANT_DRAFT_READY', { link: { screen: 'ASSISTANT', params: null } })), '/(tabs)/helper contractId=42 from=inbox');
});

test('약속 번호가 없는 도우미 알림(서버 모양)도 도우미를 연다', () => {
  const none = { contractId: null, link: { screen: 'ASSISTANT', params: {} } };
  assert.equal(goes(notice('ASSISTANT_SHORTFALL', none), { contract: null }), '/(tabs)/helper from=inbox');
});

test('내 계정 알림: 다른 휴대폰 로그인은 알림창, PIN 잠김은 아직 잠겨 있을 때만 알림창', () => {
  const none = { tab: null, category: null, contractId: null, link: { screen: '모르는 이름', params: {} } }; // 갈 곳은 type 으로만 고른다
  const target = (type: string, pinLocked?: boolean | null) => noticeTarget(notice(type, none), facts({ contract: null, pinLocked }));
  assert.deepEqual(target('SESSION_REPLACED'), { kind: 'account', account: 'session' });
  assert.deepEqual(target('PIN_LOCKED', true), { kind: 'account', account: 'pin' });
  assert.deepEqual(target('PIN_LOCKED', false), { kind: 'pinFree' });
  assert.deepEqual(target('PIN_LOCKED'), { kind: 'stay' }, '못 읽었으면 잠겼다고도 풀렸다고도 하지 않는다');
  assert.deepEqual(target('NEW_ACCOUNT_KIND'), { kind: 'stay' });
});

test('완납 알림은 완납 화면. 서버가 아직 상환 중이면 약속 상세', () => {
  assert.equal(goes(notice('FULLY_PAID'), { contract: contract({ status: 'COMPLETED' }) }), '/contract/[id]/done view=paid');
  assert.equal(goes(notice('FULLY_PAID')), DETAIL);
});

test('끝난 약속: 지난 알림은 b4, 끝을 알리는 알림은 바로 끝난 약속, 연결에서 끊긴 약속은 알림만', () => {
  const paid = noticeTarget(notice('DUE_ALERT'), facts({ contract: contract({ status: 'COMPLETED' }) }));
  assert.deepEqual(paid, { kind: 'ended', contractId: ID, body: '다 갚아서 끝난 약속이에요.\n기록은 끝난 약속에서 볼 수 있어요.' });
  const quit = { contract: contract({ status: 'ENDED', endReason: 'QUIT' }) };
  const cancelled = { contract: contract({ status: 'CANCELLED', endReason: 'UNSENT_24H' }) };
  const past = noticeTarget(notice('OFFER_SENT'), facts(quit));
  assert.ok(past.kind === 'ended' && past.body.startsWith('취소되거나 그만둔 약속이에요.'));
  assert.equal(goes(notice('CONCLUDED'), cancelled), 'ended');
  assert.equal(goes(notice('ENDED'), quit), '/contract/[id]/negotiate from=inbox', '왜 끝났는지는 협상 종료 화면에만 있다. 뒤로는 알림함');
  assert.equal(goes(notice('ENDED'), cancelled), '/contract/[id]/done', '협상 화면이 없는 약속');
  for (const type of ['CONTRACT_CANCELLED', 'UNSENT_24H', 'CANCEL_ANSWERED']) assert.equal(goes(notice(type), cancelled), '/contract/[id]/done', type);
  assert.equal(goes(notice('CONNECT_INVITED'), { contract: contract({ status: 'CANCELLED', endReason: 'INVITE_EXPIRED' }) }), 'disconnected');
});

test('모르는 종류, 읽지 못한 약속, 약속 번호가 없는 알림. link 의 모르는 화면으로는 가지 않는다', () => {
  const odd = { link: { screen: 'https://example.test', params: null } };
  assert.equal(goes(notice('SOMETHING_NEW', odd)), DETAIL);
  assert.equal(goes(notice('CONCLUDED'), { contract: null }), DETAIL);
  assert.equal(goes(notice('BANK_MAINTENANCE_ENDED', { contractId: null, link: null })), 'stay');
});

test('번호 고르기: 송금 결과만 송금 번호를 쓰고, 이상한 값은 버린다', () => {
  assert.equal(transferIdOf(result('REPAID')), 7);
  assert.equal(transferIdOf(notice('REPAID', { link: { screen: 'CONTRACT_DETAIL', params: { transferId: 7 } } })), null);
  for (const transferId of [0, -1, 1.5, NaN, '7' as unknown as number]) assert.equal(transferIdOf(notice('REPAID', { link: { screen: 'TRANSFER_RESULT', params: { transferId } } })), null);
  assert.equal(contractIdOf(notice('X')), ID);
  assert.equal(contractIdOf(notice('X', { contractId: null, link: { screen: 'CONTRACT_DETAIL', params: { contractId: 9 } } })), 9);
  assert.equal(contractIdOf(result('X', { contractId: null }), transfer()), ID);
  assert.equal(contractIdOf(result('X', { contractId: null })), null);
});

test('회차는 필요한 알림에만 읽는다', () => {
  assert.equal(needsInstallments(result('REPAID'), contract(), transfer()), true);
  assert.equal(needsInstallments(result('REPAY_STARTED'), contract(), transfer({ status: 'CONFIRMING' })), false);
  assert.equal(needsInstallments(result('DISBURSED'), lender(), transfer({ kind: 'DISBURSE' })), false);
  assert.equal(needsInstallments(notice('OVERDUE'), contract(), null), false);
  assert.equal(needsInstallments(notice('OVERDUE'), lender(), null), false);
  assert.equal(needsInstallments(notice('DUE_ALERT'), contract(), null), false);
  assert.equal(needsInstallments(notice('REPAID'), lender(), null), true);
  assert.equal(needsInstallments(notice('REPAID'), lender({ status: 'COMPLETED' }), null), true);
  assert.equal(needsInstallments(notice('REPAID'), contract(), null), false);
});
