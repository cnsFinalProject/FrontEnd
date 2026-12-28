// F4f 주계좌 없음: 내 정보에 주계좌가 없으면(null) 보내지 않고 a0 으로 등록을 안내한다. 실제 화면과 목업, 가짜 시계. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as PinMock from '../../../../api/mock/fixtures/pin.ts';
import type * as UserMock from '../../../../api/mock/fixtures/user.ts';
import type { Me } from '../../../../types/index.ts';
import { real } from '../../../connect/shared/testing/renderScreen.ts';
import { bubble, contractKeys, getDevFlags, ids, MOCK_PIN, mockDisburseCount, moved, newClient, open, openFundAttempt, pass, peer, pinShown, primary, resetEachTest, type Screen, secondary, SEND, sendMoney, session, sheetTitle, takeOnApproved, toasts, toPin, typePin } from './testing/fundScreen.ts';

resetEachTest();

const A0 = '주계좌를 먼저 등록해 주세요';
const users = real<typeof UserMock>('api/mock/fixtures/user') as { mockMe: typeof UserMock.mockMe };
const userApi = real<{ userKeys: { me: readonly unknown[] }; getMe: () => Promise<Me> }>('api/user');
const { userKeys } = userApi;
const load = users.mockMe;
/** 내 정보 응답을 바꾼다. null 이면 그대로 */
const answer = (change: ((me: Me) => Me) | null) => void (users.mockMe = change ? (flags) => change(load(flags)) : load);
const noAccount = (me: Me): Me => ({ ...me, primaryAccount: null });
const fails = () => { throw { code: 'INTERNAL_ERROR', status: 500, message: '' }; };
const nothingSent = () => {
  assert.equal(mockDisburseCount(), 0);
  assert.equal(openFundAttempt(1, ids.ready), null);
};
const asks = (screen: Screen) => {
  assert.equal(sheetTitle(screen), A0);
  assert.equal(screen.sheet()?.body, '돈은 주계좌로만 주고받아요. 주계좌가 있어야 보낼 수 있어요.');
  assert.ok(!pinShown(screen));
  assert.equal(bubble(screen), '주계좌를 먼저 등록해 주세요');
};
/** PIN 화면까지 가서, 맞은 PIN 을 바로 넘길 수 있게 한다(내 정보를 다시 읽는 사이를 보려고) */
const readyToApprove = async (screen: Screen) => {
  await toPin(screen);
  const approval = real<typeof PinMock>('api/mock/fixtures/pin').mockApprovePin(getDevFlags(), { pin: MOCK_PIN, purpose: 'DISBURSE', targetId: ids.ready });
  const hook = await takeOnApproved(screen);
  return () => hook(approval);
};
test.afterEach(() => answer(null));

test('주계좌가 없으면 보내기를 눌러도 PIN 대신 a0. 등록하면 계좌 관리로, 돌아오면 보낼 수 있다', async () => {
  answer(noAccount);
  const { screen, client } = await open(ids.ready);
  assert.equal(sheetTitle(screen), undefined);
  await screen.press(SEND);
  asks(screen);
  await screen.run(() => secondary(screen).onPress());
  assert.equal(sheetTitle(screen), undefined);
  await screen.press(SEND);
  await screen.run(() => primary(screen).onPress());
  assert.deepEqual(moved(screen), ['/(tabs)/me/account']);
  assert.equal(sheetTitle(screen), undefined);
  nothingSent();
  answer(null);
  await screen.run(() => client.invalidateQueries({ queryKey: userKeys.me }));
  assert.ok(await screen.until(() => bubble(screen) === '주계좌에서 바로 보내요'));
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
  assert.equal(mockDisburseCount(), 1);
});

test('가입을 덜 마쳤으면 연결 화면과 같은 주계좌 등록(F1c)으로 간다', async () => {
  answer((me) => ({ ...noAccount(me), status: 'PENDING', nextStep: 'ACCOUNT' }));
  const { screen } = await open(ids.ready);
  await screen.press(SEND);
  await screen.run(() => primary(screen).onPress());
  assert.deepEqual(moved(screen), ['/(auth)/account']);
});

test('PIN 을 여는 사이나 누르는 사이 주계좌가 없어지면 PIN 을 거두고 a0', async () => {
  const { screen, client } = await open(ids.ready);
  await toPin(screen);
  answer(noAccount);
  await screen.run(() => client.invalidateQueries({ queryKey: userKeys.me }));
  assert.ok(await screen.until(() => !pinShown(screen)));
  asks(screen);
  nothingSent();
});

test('PIN 이 맞은 뒤 새로 읽은 내 정보에 주계좌가 없으면 송금 요청이 나가지 않는다. 등록하면 새 PIN 으로 보낸다', async () => {
  const { screen, client } = await open(ids.ready);
  await toPin(screen);
  await screen.wait(1_000);
  answer(noAccount);
  await typePin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) !== undefined));
  await screen.wait(3_000);
  asks(screen);
  nothingSent();
  answer(null);
  await screen.run(() => client.invalidateQueries({ queryKey: userKeys.me }));
  assert.ok(await screen.until(() => sheetTitle(screen) === undefined));
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
  assert.equal(mockDisburseCount(), 1);
});

test('PIN 이 맞은 뒤 내 정보를 못 읽으면 보내지 않고 s1 에서 알린다. 다시 보낼 수 있다', async () => {
  const { screen } = await open(ids.ready, newClient());
  await toPin(screen);
  await screen.wait(1_000);
  users.mockMe = fails;
  await typePin(screen);
  assert.ok(await screen.until(() => toasts().includes('내 주계좌를 불러오지 못했어요')));
  await screen.wait(3_000);
  assert.ok(!pinShown(screen));
  nothingSent();
  answer(null);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
  assert.equal(mockDisburseCount(), 1);
});

test('내 정보에 주계좌 칸이 아예 없어도 없는 것으로 보고 a0', async () => {
  answer(({ primaryAccount: _none, ...me }) => me as Me);
  const { screen } = await open(ids.ready);
  await screen.press(SEND);
  asks(screen);
  nothingSent();
});

test('PIN 승인이 같은 순간 두 번 불려도 내 정보는 한 번만 다시 읽고 한 번만 보낸다', async () => {
  const { screen } = await open(ids.ready);
  const approve = await readyToApprove(screen);
  const { getMe } = userApi;
  let reads = 0;
  userApi.getMe = () => ((reads += 1), getMe());
  try {
    await screen.run(() => {
      approve();
      approve();
    });
    assert.ok(await screen.until(() => mockDisburseCount() > 0));
  } finally {
    userApi.getMe = getMe;
  }
  assert.equal(reads, 1);
  assert.equal(mockDisburseCount(), 1);
});

test('내 정보를 다시 읽는 사이 계정이 바뀌면 시도를 열지 않고 보내지 않는다', async () => {
  const { screen } = await open(ids.ready);
  const approve = await readyToApprove(screen);
  await screen.run(approve);
  await screen.run(() => session.clearTokens());
  await screen.wait(3_000);
  nothingSent();
});

test('내 정보를 다시 읽는 사이 화면을 떠나면 시도를 열지 않고 보내지 않는다', async () => {
  const { screen } = await open(ids.ready);
  const approve = await readyToApprove(screen);
  await screen.run(approve);
  await screen.close();
  await pass(3_000);
  nothingSent();
});

test('내 정보를 다시 읽는 사이 취소 요청이 온 것을 알면 보내지 않고 a7', async () => {
  const { screen, client } = await open(ids.ready);
  const approve = await readyToApprove(screen);
  peer(ids.ready, 'ask');
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.detail(ids.ready) }));
  await screen.wait(200);
  await screen.run(approve);
  await screen.wait(3_000);
  assert.equal(sheetTitle(screen), '하린님이 취소하자고 해요');
  assert.ok(!pinShown(screen));
  nothingSent();
});
