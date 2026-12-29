// 7a 변경 요청 보내기를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.1)
// 몇 번 보내는지, 결과를 모를 때 다시 보내지 않는지, 상대가 답하면 어디로 가는지를 본다. 셈과 글 고르기는 domain/changeRequest.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { CreateChangeRequest, SignedDocument } from '../../../types/index.ts';
import { real } from '../../connect/shared/testing/renderScreen.ts';
import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, apiError, changeMock, failReads, failSigns, HELPER_ID, hidesWhenDenied, identity, leave, openChange, openHelperChange, REQUEST_ID, rereadAll, resetChangeTests, SEND_ID, signPaper, source, spy, story, tap, tapTwice, title, toasts, until, untilRetry } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const NEXT = '확인하러 가기';
const SEND = '도윤님께 보내기';
const editing = (screen: Screen) => screen.canPress(NEXT);
const waiting = (screen: Screen) => screen.has('도윤님 답을 기다려요');
async function send(screen: Screen) {
  await screen.press(NEXT);
  await screen.press(SEND);
}
const amounts = (screen: Screen) => screen.parts('TextInput') as { value: string; onChangeText: (text: string) => void }[];

test('고치기 → 확인 → 보내기: 안 끝난 회차 전부를 한 번만 보내고 답 기다림으로', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7a', editing);
  await screen.run(() => amounts(screen)[0].onChangeText('72000'));
  assert.equal(screen.canPress(NEXT), true);
  await screen.press(NEXT);
  assert.equal(sends.length, 0);
  const { onPress } = screen.button(SEND) as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  await until(screen, () => waiting(screen));
  assert.equal(sends.length, 1);
  const body = sends[0][1] as CreateChangeRequest;
  assert.equal(body.type, 'SPLIT');
  assert.deepEqual(body.newSchedule.map(({ amount }) => amount), [72_000, 28_000, 100_000]);
  assert.equal(body.newSchedule[0].dueDate, '2027-02-28');
});

test('합계가 다르면 다음으로 갈 수 없다', async () => {
  const screen = await openChange('7a', editing);
  await screen.run(() => amounts(screen)[1].onChangeText('10000'));
  assert.equal(screen.canPress(NEXT), false);
});

test('응답을 잃음: 저장돼 있으면 기다림으로, 아니면 모른다고 알리고 저절로 다시 보내지 않는다', async () => {
  const sends = spy('mockStorySend');
  const saved = await openChange('7a-lost', editing);
  await send(saved);
  await until(saved, () => waiting(saved));
  assert.equal(sends.length, 1);
  const none = await openChange('7a-lost-none', editing);
  await send(none);
  await until(none, () => title(none) === '아직 확인하지 못했어요');
  assert.equal(sends.length, 2);
});

test('답이 503 이어도 안 갔다고 하지 않는다: 약속을 먼저 읽어 저장된 요청을 찾는다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7a-lost-503', editing);
  await send(screen);
  await until(screen, () => waiting(screen));
  assert.equal(sends.length, 1);
});

test('기다리는 사이 볼 수 없음이 오면 감추고 통신 오류로 되살리지 않는다', async () => {
  const screen = await openChange('7a-wait', waiting);
  await hidesWhenDenied(screen, () => waiting(screen));
});

test('보낸 뒤 약속도 못 읽으면 다시 불러오게만 하고, 읽히면 저장된 요청을 찾는다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7a-lost', editing);
  const recover = failReads();
  await send(screen);
  await until(screen, () => title(screen) === '불러오지 못했어요');
  recover();
  await tap(screen);
  await until(screen, () => waiting(screen));
  assert.equal(sends.length, 1);
});

for (const [scenario, wanted] of [
  ['7a-fail', '보내지 못했어요'],
  ['7a-open', '지금은 보낼 수 없어요'],
  ['7a-stale', '일정을 다시 확인해 주세요'],
] as const)
  test(`${scenario}: 보내지지 않은 까닭을 알린다`, async () => {
    const screen = await openChange(scenario, editing);
    await send(screen);
    await until(screen, () => title(screen) === wanted);
    assert.deepEqual(screen.navigations, []);
  });

for (const code of ['CHANGE_LIMIT_EXCEEDED', 'SPLIT_LIMIT_EXCEEDED'])
  test(`나누기만 다 씀(${code}): 변경을 다 썼다고 하지 않고 날짜 미루기를 권한다`, async () => {
    const { changeStoryContract } = story;
    Object.assign(story, {
      changeStoryContract: (id: number) => {
        const detail = changeStoryContract(id);
        return detail?.changeLimits ? { ...detail, changeLimits: { ...detail.changeLimits, changesUsed: 1, splitsUsed: 3 } } : detail;
      },
      mockStorySend: () => {
        throw apiError(code, '', 409);
      },
    });
    const screen = await openChange('7a', editing);
    await send(screen);
    await until(screen, () => title(screen) === '더 나눌 수 없어요');
  });

test('이미 막혀 있으면 들어오자마자 알리고 확인으로 가지 않는다', async () => {
  const repaying = await openChange('7a-repaying', (screen) => title(screen) === '결과를 기다리는 갚기가 있어요');
  await tap(repaying);
  await repaying.press(NEXT);
  assert.equal(repaying.button(SEND), undefined);
  assert.equal(title(repaying), '결과를 기다리는 갚기가 있어요');
  const limit = await openChange('7a-limit', (screen) => title(screen) === '더 바꿀 수 없어요');
  await tap(limit);
  assert.deepEqual(limit.navigations, [leave(SEND_ID)]);
  const theirs = await openChange('7a-theirs', (screen) => title(screen) === '도윤님이 보낸 요청이 있어요');
  await tap(theirs);
  assert.deepEqual(theirs.navigations.at(-1)?.to, { pathname: '/contract/[id]/change/review', params: { id: String(SEND_ID), requestId: String(REQUEST_ID) } });
});

test('기다리는 사이 상대가 수락하고 서명하면 띠로 알리고, 누르면 서명한다', async () => {
  const signs = spy('mockStorySign');
  const messages = toasts();
  const host = identity();
  const screen = await openChange('7a-live', editing);
  await send(screen);
  await until(screen, () => waiting(screen));
  const bar = () => screen.parts('NoticeBar')[0] as { onPress: () => void } | undefined;
  await until(screen, () => bar() !== undefined, 20_000);
  assert.equal(screen.button('원문 보고 서명하기'), undefined);
  await screen.run(() => bar()?.onPress());
  await signPaper(screen);
  await until(screen, () => screen.has('일정이\n바뀌었어요'));
  assert.equal(host.opened, 1);
  assert.equal(signs.length, 1);
  assert.deepEqual(messages, []);
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
});

test('다음 회차와 붙은 회차는 고를 날이 없어 막고, 날짜는 다음 회차 전날까지만', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7a-tight', (one) => one.has('다음 회차가 3월 1일이라'));
  const dates = () => screen.parts('DateSheet')[0] as { min: string; max?: string };
  const options = () => (screen.parts('Segmented')[0] as { options: { disabled: boolean }[] }).options.map(({ disabled }) => disabled);
  assert.equal(screen.canPress(NEXT), false);
  assert.deepEqual(options(), [true, true]);
  const second = () => (screen.parts('Pressable') as { accessibilityLabel?: string; onPress: () => void }[]).find(({ accessibilityLabel }) => accessibilityLabel?.startsWith('2-2회차, '));
  await screen.run(() => second()?.onPress());
  assert.deepEqual(options(), [false, false]);
  assert.equal(dates().max, '2027-03-29');
  await send(screen);
  await until(screen, () => waiting(screen));
  const { newSchedule } = sends[0][1] as CreateChangeRequest;
  assert.deepEqual(newSchedule.map(({ dueDate }) => dueDate), ['2027-02-28', '2027-03-01', '2027-03-08', '2027-03-31']);
});

test('목업 서버도 날짜 순서와 회차 금액을 본다', () => {
  story.setChangeScenario('7a');
  const rows = [{ label: '2', dueDate: '2027-04-15', amount: 100_000 }, { label: '3', dueDate: '2027-03-31', amount: 100_000 }];
  const invalid = (newSchedule: typeof rows) => assert.throws(() => story.mockStorySend(SEND_ID as 1091, { type: 'POSTPONE', newSchedule }), { code: 'SCHEDULE_INVALID' });
  invalid(rows);
  invalid([{ ...rows[0], dueDate: '2027-03-31' }, rows[1]]);
  invalid([{ ...rows[0], dueDate: '2027-03-05', amount: 0 }, { ...rows[1], amount: 200_000 }]);
});

test('고치는 사이 회차를 모두 갚았으면 빈 화면 대신 알리고 약속 상세로', async () => {
  const screen = await openChange('7a', editing);
  const { changeStoryList } = story;
  Object.assign(story, {
    changeStoryList: (id: number) => {
      const list = changeStoryList(id)!;
      return { ...list, remaining: 0, paid: list.principal, installments: list.installments.map((item) => ({ ...item, status: 'PAID' as const })) };
    },
  });
  await rereadAll(screen);
  await until(screen, () => title(screen) === '바꿀 회차가 없어요');
  await tap(screen);
  assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
});

test('두 사람이 서명했는데 아직 수락됨이면 상대 차례라고 하지 않는다', async () => {
  const screen = await openChange('7a-applying', (one) => one.has('두 사람 서명이 끝났어요'));
  assert.equal(screen.has('차례예요'), false);
  assert.equal(screen.button('원문 보고 서명하기'), undefined);
});

/** 약속 상세의 차용증이 아직 옛 판(1판)이다 */
function keepOldPaper() {
  const { changeStoryContract } = story;
  Object.assign(story, {
    changeStoryContract: (id: number) => {
      const detail = changeStoryContract(id);
      const signedAt = '2026-11-19T09:40:00Z';
      return detail?.document ? { ...detail, document: { ...detail.document, version: 1, signatures: [{ role: 'LENDER' as const, signedAt }, { role: 'BORROWER' as const, signedAt }] } } : detail;
    },
  });
}

test('내 서명은 저장됐는데 상세가 늦고 옛 판이면 상대 서명을 기다린다고 하지 않는다', async () => {
  identity();
  keepOldPaper();
  const screen = await openChange('7a-sign', (one) => one.canPress('원문 보고 서명하기'));
  // 저장했다고 답하지만 상세는 아직 내 차례다
  Object.assign(story, { mockStorySign: () => ({ status: 'REPAYING', contractNo: null, signatures: [], disburseDueAt: null }) });
  await signPaper(screen);
  await until(screen, () => screen.has('두 사람 서명이 끝났어요'));
  assert.ok(screen.has('새 일정으로 바꾸고 있어요'));
  assert.equal(screen.has('차례예요'), false);
  assert.equal(screen.button('원문 보고 서명하기'), undefined);
});

test('빌려준 사람(7p)도 같다: 상세가 늦고 옛 판이면 두 줄 모두 서명했다고 한다', async () => {
  identity();
  keepOldPaper();
  const screen = await openChange('7p-sign', (one) => one.canPress('원문 보고 서명하기'));
  Object.assign(story, { mockStorySign: () => ({ status: 'REPAYING', contractNo: null, signatures: [], disburseDueAt: null }) });
  await signPaper(screen);
  await until(screen, () => (screen.parts('BubbleHeader') as { title: string }[]).some((head) => head.title === '새 일정으로 바꾸고 있어요'));
  const rows = (screen.parts('Row') as { title: string; sub?: string; right?: unknown }[]).filter((row) => row.title.endsWith(' 서명'));
  assert.deepEqual(rows.map(({ title: name, sub, right }) => [name, sub, right]), [['이하린 서명', '서명했어요', 'check'], ['박도윤 서명', '서명했어요', 'check']]);
  assert.equal(screen.parts('NoticeBar').length, 0);
});

test('상대가 수락만 했고 상세가 옛 판이면 두 사람 서명이 끝났다고 하지 않는다', async () => {
  keepOldPaper();
  const screen = await openChange('7a-accepted', (one) => one.has('도윤님이 수락했어요'));
  assert.ok(screen.has('도윤님 서명이 끝나면'));
  assert.equal(screen.has('두 사람 서명이 끝났어요'), false);
});

test('서명이 저장되지 않음(503): 「다시 시도」는 실패할 때마다 다시 풀리고, 두 번 눌러도 같은 인증으로 한 번씩만 보낸다', async () => {
  const bodies = failSigns(2);
  const host = identity();
  const screen = await openChange('7a-sign', (one) => one.canPress('원문 보고 서명하기'));
  await signPaper(screen);
  await untilRetry(screen);
  assert.equal(bodies.length, 1);
  await tapTwice(screen);
  await until(screen, () => bodies.length === 2);
  await untilRetry(screen);
  assert.equal(bodies.length, 2);
  assert.deepEqual(screen.navigations, []);
  await tapTwice(screen);
  await until(screen, () => screen.has('일정이\n바뀌었어요'));
  assert.equal(bodies.length, 3);
  assert.equal(new Set(bodies.map(({ identityVerificationId }) => identityVerificationId)).size, 1);
  assert.equal(host.opened, 1);
  assert.deepEqual(screen.navigations, []);
});

test('상대가 수락만 했으면 서명도 거두기도 없이 기다린다', async () => {
  const screen = await openChange('7a-accepted', (one) => one.has('도윤님이 수락했어요'));
  assert.equal(screen.button('요청 거두기'), undefined);
  assert.equal(screen.button('원문 보고 서명하기'), undefined);
});

test('거두기: 물어본 뒤 한 번만 보내고, 이미 수락됐으면 거뒀다고 하지 않는다', async () => {
  const withdraws = spy('mockStoryWithdraw');
  const messages = toasts();
  const screen = await openChange('7a-wait', waiting);
  await screen.press('요청 거두기');
  assert.equal(withdraws.length, 0);
  await tapTwice(screen);
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(withdraws.length, 1);
  assert.deepEqual(messages, ['요청을 거뒀어요']);
  const late = await openChange('7a-withdraw-late', waiting);
  await late.press('요청 거두기');
  await tap(late);
  await until(late, () => messages.length > 1);
  assert.equal(messages.filter((text) => text === '요청을 거뒀어요').length, 1);
  assert.deepEqual(late.navigations, []);
});

test('답 기한이 지나면 a4 뒤 약속 상세로', async () => {
  const late = await openChange('7a-live-expired', waiting);
  await until(late, () => title(late) === '답 기한이 지났어요', 20_000);
  await tap(late);
  assert.deepEqual(late.navigations, [leave(SEND_ID)]);
});

test('빌려준 사람이 답할 요청이 있는데 열면 보내지 않고 받은 요청을 알린다', async () => {
  const sends = spy('mockStorySend');
  story.setChangeScenario('7b');
  const screen = await openChange('7a', (one) => title(one) === '하린님이 보낸 요청이 있어요', { contractId: ANSWER_ID });
  await tap(screen, 'secondary');
  await screen.press(NEXT);
  assert.equal(title(screen), '하린님이 보낸 요청이 있어요');
  assert.equal(sends.length, 0);
});

test('상대가 보낸 안을 내가 거절한 뒤 보내면 새 변경이다: 상대의 안과 횟수를 내 것으로 세지 않는다', async () => {
  const sends = spy('mockStorySend');
  // 미루기의 처음 값이 상대가 보냈던 3월 7일과 같다
  const screen = await openChange('7a-after-theirs', editing, { type: 'POSTPONE' });
  await screen.press(NEXT);
  assert.equal(screen.has('거절된 안과 같아요'), false);
  await screen.press(SEND);
  await until(screen, () => waiting(screen));
  assert.equal((sends[0][1] as CreateChangeRequest).newSchedule[0].dueDate, '2027-03-07');
  const sent = changeMock.lastMockChange(SEND_ID);
  assert.deepEqual([sent?.requestNo, sent?.requesterRole], [1, 'BORROWER']);
  assert.notEqual(sent?.changeGroupId, REQUEST_ID);
});

test('확인 화면에서 자정을 넘겨 날짜가 안 맞으면 보내지 않고 고치기로 돌려보내 까닭을 보인다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7a', editing);
  await screen.press(NEXT);
  // 앞 조각이 2월 28일이라 3월 1일이 되면 고를 수 없는 날이다
  Object.assign(story, { changeStoryToday: () => '2027-03-01' });
  await screen.wait(61_000);
  await screen.press(SEND);
  await until(screen, () => screen.has('날짜를 다시 골라 주세요'));
  assert.equal(screen.canPress(NEXT), false);
  assert.equal(sends.length, 0);
});

test('도우미 b8 에서 온 약속(1071): 새 차용증 원문을 읽고 서명하면 새 일정과 새 차용증이 된다', async () => {
  const { helperSigned } = real<{ helperSigned: (id: number, version: number, url: () => string) => SignedDocument }>('api/mock/fixtures/signedPaper');
  const host = identity();
  const messages = toasts();
  // 답을 기다리는 동안의 남은 시간은 도우미 이야기 시각으로 센다
  const wait = await openHelperChange('s5', waiting);
  assert.equal((wait.parts('CountdownRow')[0] as { now: number }).now, Date.parse('2027-02-21T03:01:00Z'));
  const screen = await openHelperChange('b8', (one) => one.button('원문 보고 서명하기') !== undefined);
  const { after, before } = changeMock.lastMockChange(HELPER_ID)!;
  await signPaper(screen);
  await until(screen, () => screen.has('일정이\n바뀌었어요'));
  assert.equal(host.opened, 1);
  assert.deepEqual(messages, []);
  await until(screen, () => (screen.parts('Row') as { title: string }[]).some((row) => row.title.startsWith('다음 갚을 날')));
  await screen.press('약속 보기');
  assert.deepEqual(screen.navigations, [leave(HELPER_ID)]);
  const [contract, list] = [source().detail(HELPER_ID)!, source().list(HELPER_ID)!];
  const [first, second] = [1, 2].map((version) => helperSigned(HELPER_ID, version, () => ''));
  assert.deepEqual([contract.contractNo, contract.document?.version, contract.document?.signatures.length, contract.pendingChange], ['L-20261119-0042-2', 2, 2, null]);
  const rows = (items: readonly { label: string; dueDate: string; amount: number }[]) => items.slice(1).map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));
  assert.deepEqual(rows(list.installments), after);
  assert.equal(list.remaining, 200_000);
  assert.deepEqual([rows(first.terms.installments), rows(second.terms.installments)], [before, after]);
});
