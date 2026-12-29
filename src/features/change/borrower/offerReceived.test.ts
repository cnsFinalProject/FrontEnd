// 7h 날짜 미뤄 주기, 나눠 받기 제안 받기를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주인 진성민(4.6.7)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { hidesWhenDenied, hidesWhenHistoryDenied, identity, leave, openChange, REQUEST_ID, resetChangeTests, SEND_ID, signPaper, spy, stopsWhenLate, tap, tapTwice, title, toasts, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();

const asked = (screen: Screen) => screen.canPress('수락하기');
const signing = (screen: Screen) => screen.canPress('원문 보고 서명하기');
const bubble = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title: string }).title;

/** 일정 목록에 붙은 표시 */
const badges = (screen: Screen) => (screen.parts('InstallmentList')[0] as { items: { badge?: { label: string } }[] }).items.flatMap(({ badge }) => (badge ? [badge.label] : []));

test('나눠 받기와 미뤄 주기의 글, 다시 온 제안이면 지난 안과 견준다', async () => {
  const split = await openChange('7h', asked);
  assert.equal(bubble(split), '2회차를 둘로\n나눠 받겠대요');
  assert.ok(split.has('바뀐 곳'));
  assert.equal(split.has('받았어요'), false);
  const moved = await openChange('7h-postpone', asked);
  assert.equal(bubble(moved), '2회차를 3월 5일로\n미뤄 주겠대요');
  assert.deepEqual(badges(moved), ['미뤄 줘요']);
  assert.ok(moved.has('그대로예요'));
  const again = await openChange('7h-again', (one) => one.has('지난 안에서 바뀐 곳'));
  assert.equal(bubble(again), '2-2회차를 당겨서\n다시 보냈어요');
});

test('수락과 서명은 두 번 눌러도 한 번만. 빌린 사람이 먼저 서명한다', async () => {
  const accepts = spy('mockStoryAccept');
  const signs = spy('mockStorySign');
  identity();
  const screen = await openChange('7h', asked);
  await screen.press('수락하기');
  assert.ok(title(screen) === '수락할까요?');
  await tapTwice(screen);
  await until(screen, () => signing(screen));
  assert.equal(accepts.length, 1);
  assert.ok((screen.parts('Row') as { title: string; sub?: string }[]).some((row) => row.title === '이하린 서명' && row.sub === '먼저 서명해요'));
  await signPaper(screen);
  await until(screen, () => title(screen) === '서명했어요');
  assert.equal(signs.length, 1);
});

test('기다리는 사이 상대까지 서명하면 완료 화면', async () => {
  const screen = await openChange('7h-live-applied', (one) => one.canPress('홈으로'));
  await until(screen, () => screen.has('일정이\n바뀌었어요'), 20_000);
  assert.deepEqual(screen.navigations, []);
});

test('거절하면 상대가 다시 보낼 수 있다고 하고 약속 상세로', async () => {
  const rejects = spy('mockStoryReject');
  const messages = toasts();
  const screen = await openChange('7h', asked);
  await screen.press('거절하기');
  assert.ok(screen.has('고쳐서 다시 보낼 수 있어요'));
  await screen.press('거절 보내기');
  await tapTwice(screen);
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(rejects.length, 1);
  assert.deepEqual(messages, ['거절을 보냈어요']);
  assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
});

test('수락 응답을 잃음: 저장돼 있으면 서명으로, 아니면 모른다고 알리고 저절로 다시 보내지 않는다', async () => {
  const accepts = spy('mockStoryAccept');
  const saved = await openChange('7h-lost', asked);
  await saved.press('수락하기');
  await tap(saved);
  await until(saved, () => signing(saved));
  const none = await openChange('7h-lost-none', asked);
  await none.press('수락하기');
  await tap(none);
  await until(none, () => title(none) === '아직 확인하지 못했어요');
  assert.equal(accepts.length, 2);
});

test('갚기 결과를 기다리면 수락만 막는다', async () => {
  const screen = await openChange('7h-repaying', asked);
  await screen.press('수락하기');
  await tap(screen);
  await until(screen, () => title(screen) === '결과를 기다리는 갚기가 있어요');
  await until(screen, () => !asked(screen));
  await tap(screen);
  assert.equal(screen.canPress('거절하기'), true);
});

for (const [scenario, wanted] of [
  ['7h-expired', '답 기한이 지났어요'],
  ['7h-withdrawn', '도윤님이 요청을 거뒀어요'],
] as const)
  test(`${scenario}: 끝난 제안으로 들어오면 까닭을 알리고 약속 상세로`, async () => {
    const screen = await openChange(scenario, (one) => title(one) === wanted, { requestId: REQUEST_ID });
    assert.equal(asked(screen), false);
    await tap(screen);
    assert.deepEqual(screen.navigations, [leave(SEND_ID)]);
  });

test('볼 수 없음이 오면 감춘 채 통신 오류로 되살리지 않는다', async () => {
  const screen = await openChange('7h', asked);
  await hidesWhenDenied(screen, () => asked(screen));
});

test('다시 온 제안의 비교할 이력만 볼 수 없음이어도 감춘다', () => hidesWhenHistoryDenied('7h-again'));

test('다시 온 제안의 비교할 이력이 404 여도 감춘 채 통신 오류로 되살리지 않는다', () => hidesWhenHistoryDenied('7h-again', 'CONTRACT_NOT_FOUND', 404));

test('답 기한을 막 넘긴 순간에 거절을 눌러도 보내지 않는다', async () => {
  const rejects = spy('mockStoryReject');
  const screen = await openChange('7h', asked);
  await screen.press('거절하기');
  await screen.press('거절 보내기');
  await stopsWhenLate(screen, rejects);
});
