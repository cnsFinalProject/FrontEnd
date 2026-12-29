// 7c 거절 결과와 다시 제안을 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.3)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { changeMock, leave, openChange, REQUEST_ID, rereadAll, resetChangeTests, SEND_ID, sheet, spy, story, tap, title, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const NEXT = '확인하러 가기';
const waiting = (screen: Screen) => screen.has('도윤님 답을 기다려요');
const rejected = (screen: Screen) => screen.has('도윤님이 거절했어요');
const amounts = (screen: Screen) => screen.parts('TextInput') as { value: string; onChangeText: (text: string) => void }[];

test('기다리는 사이 거절되면 a3 뒤 7c 로', async () => {
  const screen = await openChange('7a-live-reject', waiting);
  await until(screen, () => title(screen) === '도윤님이 거절했어요', 20_000);
  await until(screen, () => sheet(screen)?.primary.busy === false);
  await tap(screen);
  await until(screen, () => screen.button('고쳐서 다시 제안하기 (1/3)') !== undefined);
});

test('7c: 거절된 안을 채워 고치기로 가고, 같은 조건 그대로는 보낼 수 없다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7c', rejected);
  assert.ok(screen.has('28일에 한 번에 받고 싶어요.'));
  await screen.press('고쳐서 다시 제안하기 (1/3)');
  assert.deepEqual(amounts(screen).map(({ value }) => value), ['7만 2천 원', '2만 8천 원']);
  await screen.press(NEXT);
  assert.ok(screen.has('거절된 안과 같아요'));
  assert.equal(screen.button('도윤님께 보내기 (2/3)'), undefined);
  assert.equal(sends.length, 0);
  await screen.back();
  await screen.run(() => amounts(screen)[0].onChangeText('80000'));
  await screen.press(NEXT);
  await screen.press('도윤님께 보내기 (2/3)');
  await until(screen, () => waiting(screen));
  assert.equal(sends.length, 1);
  assert.equal(changeMock.lastMockChange(SEND_ID)?.requestNo, 2);
});

test('7c: 지금 일정대로 갚기는 물어보기만 하고 아무것도 보내지 않는다. 이유가 없으면 이유 상자도 없다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7c-noreason', rejected);
  assert.equal(screen.has('도윤님이 남긴 이유'), false);
  await screen.press('지금 일정대로 갚을게요');
  assert.deepEqual(screen.navigations, []);
  await tap(screen);
  assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
  assert.equal(sends.length, 0);
});

for (const [scenario, wanted, props] of [
  ['7c-late', '다시 제안 기한이 지났어요', { requestId: REQUEST_ID }],
  ['7c-old', '다시 제안할 수 없어요', { requestId: REQUEST_ID }],
  ['7c-full', '더 보낼 수 없어요', { requestId: REQUEST_ID }],
] as const)
  test(`${scenario}: 다시 제안할 수 없으면 알리고 약속 상세로`, async () => {
    const screen = await openChange(scenario, (one) => title(one) === wanted, props);
    // 요청 뒤 일정이 바뀌었으면 지금 회차와 요청 때의 일정을 따로 보인다
    assert.equal(screen.has('요청을 보낼 때의 일정'), scenario === '7c-old');
    assert.equal(screen.canPress('고쳐서 다시 제안하기 (1/3)'), false);
    await tap(screen);
    assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
  });

test('7c-full: 알림창을 닫으면 거절 이유를 볼 수 있고 다시 제안만 꺼져 있다', async () => {
  const screen = await openChange('7c-full', (one) => title(one) === '더 보낼 수 없어요', { requestId: REQUEST_ID });
  await tap(screen, 'secondary');
  assert.equal(title(screen), undefined);
  assert.deepEqual(screen.navigations, []);
  assert.ok(screen.has('28일에 한 번에 받고 싶어요.'));
  assert.equal(screen.canPress('고쳐서 다시 제안하기 (3/3)'), false);
  // 다시 제안할 수 없으니 「다시 제안하지 않을까요?」를 묻지 않는다
  await screen.press('지금 일정대로 갚을게요');
  assert.equal(title(screen), undefined);
  assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
});

test('7c-late: 번호 없이 열면 끝난 변경 대신 새로 고치기', async () => {
  const screen = await openChange('7c-late', (one) => one.canPress(NEXT));
  assert.equal(title(screen), undefined);
});

for (const step of ['고치기', '확인'] as const)
  test(`7c 에서 다시 제안을 연 뒤 ${step} 화면에서 다시 제안 기한이 지나면 보내지 않고 알린다`, async () => {
    const sends = spy('mockStorySend');
    const screen = await openChange('7c', rejected);
    await screen.press('고쳐서 다시 제안하기 (1/3)');
    await screen.run(() => amounts(screen)[0].onChangeText('80000'));
    if (step === '확인') await screen.press(NEXT);
    Object.assign(story, { changeStoryToday: () => '2027-02-28' });
    await screen.wait(61_000);
    const send = '도윤님께 보내기 (2/3)';
    if (step === '확인') await screen.press(send);
    else if (screen.canPress(NEXT)) await screen.press(NEXT);
    if (step === '확인') await until(screen, () => title(screen) === '다시 제안 기한이 지났어요');
    assert.equal(screen.button(send) !== undefined, step === '확인');
    assert.equal(sends.length, 0);
  });

test('7c 를 보는 사이 변경이 끝나면 새로 읽은 결과로 바꿔 다시 제안을 막는다', async () => {
  const screen = await openChange('7c', rejected);
  assert.equal(screen.canPress('고쳐서 다시 제안하기 (1/3)'), true);
  changeMock.putMockChangeStory(SEND_ID, [changeMock.lastMockChange(SEND_ID)!], { ended: true });
  await rereadAll(screen);
  await until(screen, () => title(screen) === '다시 제안 기한이 지났어요');
  assert.equal(screen.canPress('고쳐서 다시 제안하기 (1/3)'), false);
});

test('확인 화면에서 자정을 넘긴 직후(화면 시계가 가기 전)에 눌러도 기한이 지난 다시 제안은 보내지 않는다', async () => {
  const sends = spy('mockStorySend');
  const screen = await openChange('7c', rejected);
  await screen.press('고쳐서 다시 제안하기 (1/3)');
  await screen.run(() => amounts(screen)[0].onChangeText('80000'));
  await screen.press(NEXT);
  Object.assign(story, { changeStoryToday: () => '2027-02-28' });
  await screen.press('도윤님께 보내기 (2/3)');
  assert.equal(title(screen), '다시 제안 기한이 지났어요');
  assert.equal(sends.length, 0);
});
