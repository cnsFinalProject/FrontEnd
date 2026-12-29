// 7e 다시 온 제안 받기를 실제 화면과 목업으로 돌려 본다(가짜 시계). 읽기, 답, 서명의 갈래는 7b 와 7m 시험이 본다. 주인 진성민(4.6.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import { real } from '../../connect/shared/testing/renderScreen.ts';
import type { Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, hidesWhenHistoryDenied, identity, leave, openChange, resetChangeTests, sheet, signPaper, spy, stopsWhenLate, tap, title, toasts, until } from '../shared/testing/changeScreen.ts';

resetChangeTests();
const { apiError } = real<typeof Client>('api/client');

const asked = (screen: Screen) => screen.canPress('수락하기');
const bubble = (screen: Screen) => (screen.parts('BubbleHeader')[0] as { title: string }).title;
const compared = (screen: Screen) => screen.has('지난 안에서 바뀐 곳');

test('지난 안과 견주고 내가 남긴 거절 이유를 보인다', async () => {
  const screen = await openChange('7e', (one) => asked(one) && compared(one));
  assert.equal(bubble(screen), '2-2회차를 당겨서\n다시 보냈어요');
  for (const text of ['내가 남긴 거절 이유', '한 번에 받고 싶어요.', '지난 안과 같아요']) assert.ok(screen.has(text), text);
});

test('거둔 뒤 다시 온 제안이면 거절 이유가 없고, 방법이 달라졌으면 방법을 견준다', async () => {
  const withdrawn = await openChange('7e-after-withdraw', compared);
  assert.equal(withdrawn.has('내가 남긴 거절 이유'), false);
  const other = await openChange('7e-postpone', compared);
  assert.equal(bubble(other), '일정을 고쳐서\n다시 보냈어요');
  assert.ok(other.has('방법'));
});

test('이력을 못 읽으면 제안은 그대로 보이고, 눌러서 다시 읽으면 견준다', async () => {
  let broken = true;
  const change = real<Record<string, (...args: unknown[]) => unknown>>('api/mock/fixtures/change');
  const { mockChangeHistory } = change;
  Object.assign(change, {
    mockChangeHistory: (...args: unknown[]) => {
      if (broken) throw apiError('NETWORK_ERROR', '', 0);
      return mockChangeHistory(...args);
    },
  });
  try {
    const retry = (one: Screen) => (one.parts('Row') as { title: string; onPress?: () => void }[]).find((row) => row.title.startsWith('지난 안을 불러오지'));
    const screen = await openChange('7e', (one) => asked(one) && retry(one) !== undefined);
    assert.equal(compared(screen), false);
    broken = false;
    await screen.run(() => retry(screen)?.onPress?.());
    await until(screen, () => compared(screen));
  } finally {
    Object.assign(change, { mockChangeHistory });
  }
});

test('비교할 이력만 볼 수 없음이어도 감춘 채 통신 오류로 되살리지 않는다', () => hidesWhenHistoryDenied('7e'));

test('비교할 이력이 404 여도 감춘 채 통신 오류로 되살리지 않는다', () => hidesWhenHistoryDenied('7e', 'CONTRACT_NOT_FOUND', 404));

test('답 기한을 막 넘긴 순간에 수락을 눌러도 보내지 않는다', async () => {
  const accepts = spy('mockStoryAccept');
  const screen = await openChange('7e', asked);
  await screen.press('수락하기');
  await stopsWhenLate(screen, accepts);
});

test('수락 → 토스트로 서명 기한 → 먼저 서명', async () => {
  const messages = toasts();
  const signs = spy('mockStorySign');
  identity();
  const screen = await openChange('7e', asked);
  await screen.press('수락하기');
  assert.ok(screen.sheet());
  await tap(screen);
  await until(screen, () => screen.canPress('원문 보고 서명하기'));
  assert.deepEqual(messages, ['수락했어요']);
  await signPaper(screen);
  await until(screen, () => title(screen) === '서명했어요');
  assert.equal(signs.length, 1);
});

test('거절은 시트에서 쓰고 확인한 뒤 한 번 보낸다', async () => {
  const rejects = spy('mockStoryReject');
  const messages = toasts();
  const screen = await openChange('7e', asked);
  await screen.press('거절하기');
  assert.ok(screen.has('마지막으로 한 번 더 보낼 수 있어요'));
  await screen.press('거절 보내기');
  assert.equal(rejects.length, 0);
  assert.equal(title(screen), '거절할까요?');
  await tap(screen);
  await until(screen, () => screen.navigations.length > 0);
  assert.equal(rejects.length, 1);
  assert.deepEqual(messages, ['거절을 보냈어요']);
  assert.deepEqual(screen.navigations, [leave(ANSWER_ID)]);
});

test('갚기 결과를 기다리면 수락만 막고 배너로 남긴다. 거절은 된다', async () => {
  const screen = await openChange('7e-repaying', asked);
  await screen.press('수락하기');
  await tap(screen);
  await until(screen, () => sheet(screen)?.primary.label === '확인');
  await until(screen, () => !asked(screen));
  await tap(screen);
  assert.ok((screen.parts('Row') as { title: string }[]).some((row) => row.title === '결과를 기다리는 갚기가 있어요'));
  assert.equal(screen.canPress('거절하기'), true);
});
