// F4f 송금 전 취소, 24시간 자동 취소, 들어올 때 넘기기. 실제 화면과 목업으로 돌린다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { real } from '../../../connect/shared/testing/renderScreen.ts';
import { bubble, clearFundAttempts, contractKeys, fundKeys, fundMock, fundSignalKeys, ids, mockDisburseCount, moved, newClient, open, openScreen, peer, pinShown, primary, refetch, resetEachTest, resetFundMock, resetNegotiateMock, ROUTE, secondary, SEND, sendMoney, sheetTitle, stored, swapped, toasts, toPin, typePin, useDevState, useToastStore } from './testing/fundScreen.ts';

resetEachTest();

// ─── 취소 ───

test('취소 요청 → s1b(보내기 꺼짐) → 거두면 s1. a10 을 두 번 눌러도 요청 한 번', async () => {
  const { screen, client } = await open(ids.ready);
  await screen.press('취소 요청하기');
  assert.equal(sheetTitle(screen), '하린님께 취소를 요청할까요?');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.equal(client.getMutationCache().findAll({ mutationKey: fundKeys.cancel(ids.ready) }).length, 1);
  assert.ok(await screen.until(() => bubble(screen) === '취소 요청에 답을 기다리고 있어요'));
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.canPress(SEND), false);
  assert.ok(screen.has('하린님이 답하기 전에는 보낼 수 없어요'));
  await screen.press('취소 요청 거두기');
  assert.ok(await screen.until(() => screen.canPress(SEND)));
  assert.equal(stored(ids.ready).pendingCancel, null);
});

test('내 요청에 상대가 거절하면 s1, 동의하면 취소 안내', async () => {
  const { screen } = await open(ids.cancelAsked);
  peer(ids.cancelAsked, 'reject');
  assert.ok(await screen.until(() => screen.canPress(SEND), 8_000));
  await screen.press('취소 요청하기');
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => bubble(screen) === '취소 요청에 답을 기다리고 있어요'));
  peer(ids.cancelAsked, 'agree');
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요', 8_000));
  assert.ok(String(screen.sheet()?.body).includes('두 사람이 취소하기로'));
  await screen.run(() => primary(screen).onPress());
  assert.deepEqual(moved(screen), ['/(tabs)/home']);
});

test('상대 취소 요청: a7 을 닫아도 보낼 수 없고 다시 답할 수 있다. 거절하면 s1', async () => {
  const { screen } = await open(ids.cancelReceived);
  assert.equal(sheetTitle(screen), '하린님이 취소하자고 해요');
  await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.button(SEND), undefined);
  await screen.press('취소 요청에 답하기');
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => screen.canPress(SEND)));
});

test('상대가 먼저 거둬 내 거절이 거절되면 답하지 못했다고 알린다. 그사이 새 요청이 와도 같다. 답만 잃었으면 알리지 않는다', async () => {
  for (const asksAgain of [false, true]) {
    useToastStore.setState(useToastStore.getInitialState());
    resetNegotiateMock();
    const { screen } = await open(ids.cancelReceived);
    peer(ids.cancelReceived, 'withdraw');
    if (asksAgain) peer(ids.cancelReceived, 'ask');
    await screen.run(() => primary(screen).onPress());
    assert.ok(await screen.until(() => toasts().includes('취소 요청에 답하지 못했어요')), String(asksAgain));
    assert.ok(await screen.until(() => (asksAgain ? sheetTitle(screen) === '하린님이 취소하자고 해요' : screen.canPress(SEND))));
    await screen.close();
  }
  useToastStore.setState(useToastStore.getInitialState());
  resetNegotiateMock();
  useDevState.setState({ cancelReplyLost: true });
  const { screen } = await open(ids.cancelReceived);
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => screen.canPress(SEND)));
  assert.ok(!toasts().includes('못했어요'));
});

test('상대 취소 요청에 a8 까지 확인해야 동의되고, 취소 안내가 뜬다', async () => {
  const { screen } = await open(ids.cancelReceived);
  await screen.run(() => secondary(screen).onPress());
  assert.equal(sheetTitle(screen), '취소에 동의할까요?');
  assert.equal(stored(ids.cancelReceived).status, 'CONCLUDED');
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
  assert.equal(stored(ids.cancelReceived).endReason, 'CANCEL_AGREED');
});

test('a8 이나 a10 을 연 채 요청이 바뀌면 닫힌다. 새 요청은 a7 부터', async () => {
  const { screen, client } = await open(ids.cancelReceived);
  await screen.run(() => secondary(screen).onPress());
  peer(ids.cancelReceived, 'withdraw');
  await refetch(screen, client, ids.cancelReceived);
  assert.ok(await screen.until(() => screen.canPress(SEND)));
  peer(ids.cancelReceived, 'ask');
  await refetch(screen, client, ids.cancelReceived);
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.equal(sheetTitle(screen), '하린님이 취소하자고 해요');
  peer(ids.cancelReceived, 'withdraw');
  await refetch(screen, client, ids.cancelReceived);
  assert.ok(await screen.until(() => screen.canPress('취소 요청하기')));
  await screen.press('취소 요청하기');
  peer(ids.cancelReceived, 'ask');
  await refetch(screen, client, ids.cancelReceived);
  assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
  peer(ids.cancelReceived, 'withdraw');
  await refetch(screen, client, ids.cancelReceived);
  assert.ok(await screen.until(() => screen.canPress(SEND)));
  assert.equal(screen.sheet(), undefined);
});

test('답을 잃고 다시 보낼 때 취소 요청이 먼저 열렸으면 보내지지 않고 a7. 거절해도 앞 요청이 늦게 닿을 수 있어 바로 보내지 못한다', async () => {
  const { screen } = await open(ids.resendArrives);
  const { disburse } = fundMock;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    if (mockDisburseCount() === 0) peer(ids.resendArrives, 'ask');
    return disburse(...args);
  }, async () => {
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요', 9_000));
  });
  assert.equal(mockDisburseCount(), 2);
  assert.equal(stored(ids.resendArrives).status, 'CONCLUDED');
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => screen.has('몇 분 뒤에 다시 보낼 수 있어요')));
  assert.equal(screen.canPress(SEND), false);
});

/** 두 번 다 답을 잃어 확인 중인 화면에 상대 취소 요청이 온 때 */
async function askedWhileChecking() {
  const { screen, client } = await open(ids.requestLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
  peer(ids.requestLost, 'ask');
  await refetch(screen, client, ids.requestLost);
  assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
  assert.equal(screen.button(SEND), undefined);
  return { screen, client };
}

test('서버가 받았는지 모르는 확인 중에 온 취소 요청: 바로 a7. 거절하면 확인 중으로 돌아가고 더 보내지 않는다', async () => {
  const { screen } = await askedWhileChecking();
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => bubble(screen) === '보낸 결과를 확인하고 있어요'));
  assert.equal(stored(ids.requestLost).pendingCancel, null);
  await screen.wait(3_500);
  assert.equal(screen.button(SEND), undefined);
  assert.equal(mockDisburseCount(), 2);
});

test('확인 중에 온 취소 요청에 동의하면 바로 취소 안내. 확인 중 글이나 잠금 안내가 남지 않는다', async () => {
  const { screen, client } = await askedWhileChecking();
  await screen.run(() => secondary(screen).onPress());
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => stored(ids.requestLost).status === 'CANCELLED'));
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요', 1_500));
  assert.notEqual(bubble(screen), '보낸 결과를 확인하고 있어요');
  await screen.wait(3_500);
  assert.equal(sheetTitle(screen), '약속이 취소됐어요');
  assert.equal(screen.has('몇 분 뒤에 다시 보낼 수 있어요'), false);
  assert.equal(screen.canPress(SEND), false);
  assert.equal(mockDisburseCount(), 2);
  assert.ok(!toasts().includes('못했어요'));
  await screen.close();
  // 끝난 약속을 다시 열면 보내기나 확인 중을 그리지 않는다
  const again = await open(ids.requestLost, client);
  assert.deepEqual(moved(again.screen), ['/contract/[id]']);
});

test('첫 답을 기다리는 사이 취소에 동의하면 그 답을 잃어도 다시 보내지 않는다', async () => {
  const api = real<Record<string, unknown>>('api/fund');
  const send = api.disburseLoan;
  let count = 0;
  let lose = () => {};
  api.disburseLoan = () => {
    count += 1;
    return new Promise((_resolve, reject) => {
      lose = () => reject({ code: 'TIMEOUT', status: 0, message: '' });
    });
  };
  try {
    const { screen, client } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
    peer(ids.ready, 'ask');
    await refetch(screen, client, ids.ready);
    assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
    await screen.run(() => secondary(screen).onPress());
    await screen.run(() => primary(screen).onPress());
    assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
    await screen.run(() => lose());
    await screen.wait(4_000);
    assert.equal(count, 1);
    assert.equal(sheetTitle(screen), '약속이 취소됐어요');
  } finally {
    api.disburseLoan = send;
  }
});

test('a7, a8 을 연 사이 상대가 요청을 거두고 앞 송금이 접수됐으면, 답은 서버가 거절하고 확인 중으로 간다', async () => {
  for (const say of ['reject', 'accept'] as const) {
    resetNegotiateMock();
    resetFundMock();
    clearFundAttempts();
    const { disburse } = fundMock;
    let sent: Parameters<typeof disburse> | null = null;
    await swapped('disburse', (...args: Parameters<typeof disburse>) => {
      sent = args;
      throw { code: 'TIMEOUT', status: 0, message: '' };
    }, async () => {
      const { screen, client } = await open(ids.slow);
      await sendMoney(screen);
      assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
      peer(ids.slow, 'ask');
      await refetch(screen, client, ids.slow);
      assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
      if (say === 'accept') await screen.run(() => secondary(screen).onPress());
      const { onPress } = primary(screen);
      peer(ids.slow, 'withdraw');
      disburse(...sent!);
      await screen.run(() => onPress());
      assert.ok(await screen.until(() => toasts().includes('취소 요청에 답하지 못했어요')), say);
      assert.ok(await screen.until(() => bubble(screen) === '은행 답을 기다리고 있어요'), say);
      assert.equal(stored(ids.slow).status, 'DISBURSING');
      assert.notEqual(sheetTitle(screen), '하린님이 취소하자고 해요');
      await screen.close();
    });
  }
});

test('a7 을 띄운 사이 앞 송금이 접수된 것을 결과 확인이 먼저 알면, 상세를 다시 읽기 전에도 a7 을 거둔다', async () => {
  const { disburse } = fundMock;
  let sent: Parameters<typeof disburse> | null = null;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    sent = args;
    throw { code: 'TIMEOUT', status: 0, message: '' };
  }, async () => {
    const { screen, client } = await open(ids.slow);
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
    peer(ids.slow, 'ask');
    await refetch(screen, client, ids.slow);
    assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
    peer(ids.slow, 'withdraw');
    disburse(...sent!);
    assert.ok(await screen.until(() => bubble(screen) === '은행 답을 기다리고 있어요', 4_300));
    // 상세는 아직 옛 취소 요청 그대로다(5초마다 읽음)
    assert.equal(client.getQueryData<{ pendingCancel: unknown }>(contractKeys.detail(ids.slow))?.pendingCancel != null, true);
    assert.notEqual(sheetTitle(screen), '하린님이 취소하자고 해요');
  });
});

test('PIN 을 누르는 사이 취소 요청이 오면 PIN 을 거두고 a7', async () => {
  const { screen, client } = await open(ids.ready);
  await toPin(screen);
  peer(ids.ready, 'ask');
  await refetch(screen, client, ids.ready);
  assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
  assert.equal(pinShown(screen), false);
});

test('PIN 이 맞은 바로 뒤 취소 요청이 먼저 닿으면(CANCEL_PENDING) 보내지지 않고 a7', async () => {
  const { screen } = await open(ids.ready);
  await toPin(screen);
  peer(ids.ready, 'ask');
  await typePin(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '하린님이 취소하자고 해요'));
  assert.equal(mockDisburseCount(), 1);
  assert.equal(stored(ids.ready).status, 'CONCLUDED');
});

test('취소 응답만 잃으면 다시 읽은 약속대로 넘어가고 못 했다고 알리지 않는다. 정말 안 됐으면 알린다', async () => {
  useDevState.setState({ cancelReplyLost: true });
  const { screen } = await open(ids.ready);
  await screen.press('취소 요청하기');
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => bubble(screen) === '취소 요청에 답을 기다리고 있어요'));
  assert.ok(!toasts().includes('못했어요'));
  useDevState.setState({ cancelReplyLost: false });
  await swapped('withdrawCancel', () => { throw { code: 'INTERNAL_ERROR', status: 500, message: '' }; }, async () => {
    await screen.press('취소 요청 거두기');
    assert.ok(await screen.until(() => toasts().includes('취소 요청을 거두지 못했어요')));
  });
  assert.equal(bubble(screen), '취소 요청에 답을 기다리고 있어요');
});

test('취소 요청 뒤 약속을 다시 읽지 못하면 보내기를 잠그고 「다시 불러오기」', async () => {
  const { screen } = await open(ids.ready);
  await screen.press('취소 요청하기');
  await screen.run(() => useDevState.setState({ networkError: true }));
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '불러오지 못했어요'));
  assert.equal(screen.canPress(SEND), false);
  await screen.run(() => useDevState.setState({ networkError: false }));
  await screen.run(() => primary(screen).onPress());
  assert.ok(await screen.until(() => screen.sheet() === undefined && screen.canPress(SEND)));
});

// ─── 24시간, 들어올 때 ───

test('보는 도중 24시간이 지나면 취소를 알리고 보낼 수 없다. UNSENT_24H 신호는 상세를 다시 읽게 한다', async () => {
  const { screen, client } = await open(ids.ready);
  peer(ids.ready, 'expire');
  const keys = fundSignalKeys({ type: 'UNSENT_24H', contractId: ids.ready, version: 1 });
  assert.deepEqual(fundSignalKeys({ type: 'OFFER_SENT', contractId: ids.ready, version: 1 }), []);
  await screen.run(() => Promise.all(keys.map((queryKey) => client.invalidateQueries({ queryKey }))));
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요', 1_500));
  assert.ok(String(screen.sheet()?.body).includes('24시간'));
  assert.equal(screen.canPress(SEND), false);
});

test('이미 취소됐거나 도착한 약속, 없는 약속을 새로 열면 보내기 화면을 그리지 않는다', async () => {
  const cancelled = await open(ids.cancelled);
  assert.deepEqual(moved(cancelled.screen), ['/contract/[id]']);
  assert.equal(cancelled.screen.button(SEND), undefined);
  await cancelled.screen.close();
  peer(ids.sending, 'arrive');
  const arrived = await open(ids.sending);
  assert.deepEqual(moved(arrived.screen), ['/contract/[id]']);
  await arrived.screen.close();
  const missing = await openScreen(ROUTE, { contractId: 999_999 }, newClient());
  assert.ok(await missing.until(() => missing.has('약속을 찾을 수 없어요')));
});
