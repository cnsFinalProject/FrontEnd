// 7f 조건 바꿔 주기 요청을 실제 화면과 목업으로 돌려 본다(가짜 시계). 고치기의 셈과 보내기 실패의 갈래는 7a 시험이 본다. 주인 진성민(4.6.6)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, changeMock, failReads, leave, openChange, reopen, ANSWER_REQUEST_ID, resetChangeTests, spy, story, tap, title, toasts, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const NEXT = '확인하러 가기';
const SEND = '하린님께 보내기';
const editing = (screen: Screen) => screen.canPress(NEXT);

test('빌려준 사람 글로 고치고, 두 번 눌러도 한 번 보낸 뒤 토스트와 약속 상세로', async () => {
  const sends = spy('mockStorySend');
  const messages = toasts();
  const screen = await openChange('7f', editing);
  for (const text of ['받았어요', '어떻게 바꿔 줄까요?', '나눠 받을 일정']) assert.ok(screen.has(text), text);
  await screen.press(NEXT);
  const { onPress } = screen.button(SEND) as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(sends.length, 1);
  assert.equal(changeMock.lastMockChange(ANSWER_ID)?.requesterRole, 'LENDER');
  assert.deepEqual(messages, ['하린님께 보냈어요']);
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('응답을 잃었는데 저장돼 있으면 다시 보내지 않고 보냈다고 한다', async () => {
  const sends = spy('mockStorySend');
  const messages = toasts();
  const screen = await openChange('7f-lost', editing);
  await screen.press(NEXT);
  await screen.press(SEND);
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(sends.length, 1);
  assert.deepEqual(messages, ['하린님께 보냈어요']);
});

test('응답을 잃고 약속도 못 읽다가 다시 읽으니 저장돼 있으면 토스트와 이동은 한 번이다', async () => {
  const messages = toasts();
  const screen = await openChange('7f-lost', editing);
  await screen.press(NEXT);
  const recover = failReads();
  await screen.press(SEND);
  await until(screen, () => title(screen) === '불러오지 못했어요');
  recover();
  await tap(screen);
  await until(screen, () => screen.navigations.length > 0);
  await screen.wait(3_000);
  assert.deepEqual(messages, ['하린님께 보냈어요']);
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('하린님의 제안을 거절한 뒤 보내면 새 변경이다: 같은 안도 막지 않고 횟수도 붙이지 않는다', async () => {
  const received = await openChange('7b', (one) => one.canPress('거절하기'));
  await received.press('거절하기');
  await received.press('거절 보내기');
  await tap(received);
  await until(received, () => received.navigations.length > 0);
  const theirs = changeMock.lastMockChange(ANSWER_ID)!;
  const screen = await reopen(false);
  await until(screen, () => editing(screen));
  await screen.run(() => (screen.parts('TextInput') as { onChangeText: (text: string) => void }[])[0].onChangeText(String(theirs.after[0].amount)));
  await screen.run(() => (screen.parts('Pressable') as { accessibilityLabel?: string; onPress: () => void }[]).find(({ accessibilityLabel }) => accessibilityLabel?.startsWith('2-2회차 날짜'))?.onPress());
  await screen.run(() => (screen.parts('DateSheet')[0] as { onPick: (date: string) => void }).onPick(theirs.after[1].dueDate));
  await screen.press(NEXT);
  assert.equal(screen.has('거절된 안과 같아요'), false);
  await screen.press(SEND);
  await until(screen, () => screen.navigations.length > 0);
  const mine = changeMock.lastMockChange(ANSWER_ID)!;
  assert.deepEqual([mine.requesterRole, mine.requestNo, mine.after], ['LENDER', 1, theirs.after]);
});

test('갚기 결과를 기다리면 알림창 없이 배너를 두고 다음으로 가지 못한다', async () => {
  const screen = await openChange('7f-repaying', (one) => one.has('어떻게 바꿔 줄까요?'));
  assert.equal(title(screen), undefined);
  assert.equal(screen.canPress(NEXT), false);
  assert.ok((screen.parts('Row') as { title: string }[]).some((row) => row.title === '결과를 기다리는 갚기가 있어요'));
});

test('갚기 결과가 나오면 화면을 나가지 않아도 다시 갈 수 있다', async () => {
  const screen = await openChange('7f-repaying', (one) => one.has('어떻게 바꿔 줄까요?'));
  assert.equal(screen.canPress(NEXT), false);
  const { changeStoryList } = story;
  Object.assign(story, { changeStoryList: (id: number) => ({ ...changeStoryList(id)!, pendingRepayment: null }) });
  await until(screen, () => editing(screen));
});

test('확인 화면에서 자정을 막 넘긴 순간에 눌러도 지난 날짜로 보내지 않고 고치기에서 까닭을 보인다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7f', editing);
  await screen.press(NEXT);
  Object.assign(story, { changeStoryToday: () => '2027-03-01' });
  await screen.press(SEND);
  await until(screen, () => screen.has('날짜를 다시 골라 주세요'));
  assert.equal(sends.length, 0);
});

test('막힘: 3번 다 씀, 상대가 먼저 보냄, 날짜나 합계가 안 맞음', async () => {
  const limit = await openChange('7f-limit', (one) => title(one) === '더 바꿀 수 없어요');
  await tap(limit);
  assert.deepEqual(limit.navigations, [leave(ANSWER_ID)]);
  const theirs = await openChange('7f-theirs', (one) => title(one) === '하린님이 보낸 요청이 있어요');
  await tap(theirs);
  assert.deepEqual(theirs.navigations.at(-1)?.to, { pathname: '/contract/[id]/change/review', params: { id: String(ANSWER_ID), requestId: String(ANSWER_REQUEST_ID) } });
  const stale = await openChange('7f-stale', editing);
  await stale.press(NEXT);
  await stale.press(SEND);
  await until(stale, () => title(stale) === '일정을 보내지 못했어요');
  assert.deepEqual(stale.navigations, []);
});

test('거절 결과에서 고치러 오면 거절된 안이 채워져 있고, 그대로는 보낼 수 없다', async () => {
  const screen = await openChange('7p-reject', (one) => one.canPress('고쳐서 다시 보내기'));
  await screen.press('고쳐서 다시 보내기');
  assert.ok(editing(screen));
  await screen.press(NEXT);
  assert.ok(screen.has('거절된 안과 같아요'));
  assert.equal(screen.button(SEND), undefined);
});
