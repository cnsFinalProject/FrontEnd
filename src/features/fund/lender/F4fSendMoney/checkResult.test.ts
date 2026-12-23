// F4f 결과를 모를 때, 나갔다 오기, 계정 바뀜(60초 기다림은 domain/fundFlow.test.ts 가 가짜 시계로 본다). 실제 화면과 목업으로 돌린다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { bubble, fundMock, ids, MOCK_PIN, mockDisburseCount, open, openFundAttempt, peer, resetEachTest, resetNegotiateMock, rows, SEND, sendMoney, session, sheetTitle, stored, swapped } from './testing/fundScreen.ts';

resetEachTest();

// ─── 결과를 모를 때, 나갔다 오기 ───

test('은행 답이 5초를 넘으면 a11 과 확인 중 화면, 다시 보내기 버튼 없음. 도착하면 s4', async () => {
  const { screen } = await open(ids.slow);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
  assert.equal(screen.button(SEND), undefined);
  await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
  assert.equal(bubble(screen), '은행 답을 기다리고 있어요');
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 14_000));
  assert.equal(screen.sheet(), undefined);
  assert.equal(mockDisburseCount(), 1);
});

test('접수됐는데 응답만 잃음: 다시 보내지 않고 약속으로 확인해 s4', async () => {
  const { screen } = await open(ids.replyLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 9_000));
  assert.ok(await screen.until(() => / 도착$/.test(rows(screen)[0])));
  assert.equal(mockDisburseCount(), 1);
});

test('요청이 닿지 않았을 수 있으면 60초 전에는 나갔다 와도 새로 보낼 수 없다', async () => {
  const { screen, client } = await open(ids.requestLost);
  await sendMoney(screen);
  await screen.until(() => mockDisburseCount() === 1);
  await screen.wait(500);
  await screen.close();
  const again = await open(ids.requestLost, client);
  assert.equal(bubble(again.screen), '은행 답을 기다리고 있어요');
  assert.equal(stored(ids.requestLost).status, 'CONCLUDED');
  await again.screen.wait(3_500);
  assert.equal(again.screen.button(SEND), undefined);
  assert.equal(mockDisburseCount(), 1);
});

test('보내는 중에 나갔다 오면 새 요청 없이 결과를 이어 본다. 떠난 사이 난 실패도 돌아와서 알린다', async () => {
  const { screen, client } = await open(ids.returned);
  await sendMoney(screen);
  await screen.until(() => stored(ids.returned).status === 'DISBURSING');
  await screen.close();
  await new Promise((resolve) => setTimeout(resolve, 1_800));
  assert.equal(stored(ids.returned).status, 'CONCLUDED');
  const again = await open(ids.returned, client);
  assert.ok(await again.screen.until(() => sheetTitle(again.screen) === '30만 원을 못 보냈어요'));
  assert.equal(mockDisburseCount(), 1);
  assert.equal(openFundAttempt(1, ids.returned), null);
});

test('시도 기억이 없어도 약속이 처리 중이면(앱을 껐다 켬) 확인만 하고, 도착하면 s4, 돌아오면 못 보냄', async () => {
  const { screen } = await open(ids.sending);
  assert.equal(screen.button(SEND), undefined);
  peer(ids.sending, 'arrive');
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 8_000));
  await screen.close();
  resetNegotiateMock();
  const second = await open(ids.sending);
  peer(ids.sending, 'return');
  assert.ok(await second.screen.until(() => sheetTitle(second.screen) === '30만 원을 못 보냈어요', 8_000));
  assert.equal(mockDisburseCount(), 0);
});

test('보내는 중 계정이 바뀌면 그 뒤로 송금 결과를 묻지 않는다', async () => {
  let reads = 0;
  const { transferByRequestNo } = fundMock;
  await swapped('transferByRequestNo', (requestNo: string) => ((reads += 1), transferByRequestNo(requestNo)), async () => {
    const { screen } = await open(ids.slow);
    await sendMoney(screen);
    assert.ok(await screen.until(() => reads === 1));
    await session.clearTokens();
    await screen.wait(3_500);
    // 바뀌기 전에 이미 떠난 요청 하나까지만
    assert.ok(reads <= 2, String(reads));
    assert.equal(screen.has('하린님 주계좌에 들어갔어요'), false);
  });
});

test('승인 토큰과 PIN 은 쿼리 저장소와 시도 기억에 남지 않는다', async () => {
  const { screen, client } = await open(ids.slow);
  await sendMoney(screen);
  await screen.until(() => mockDisburseCount() === 1);
  const kept = JSON.stringify([client.getQueryCache().getAll().map((item) => item.state.data), client.getMutationCache().getAll().map((item) => item.state), openFundAttempt(1, ids.slow)]);
  assert.ok(!kept.includes('mock-pin-approval') && !kept.includes(MOCK_PIN));
});

test('보내는 본문은 승인 토큰뿐이라 받는 사람이 주계좌를 바꿔도 서버가 지금 계좌로 보낸다', async () => {
  const bodies: unknown[] = [];
  const { disburse } = fundMock;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => (bodies.push(args[1]), disburse(...args)), async () => {
    const { screen } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => bodies.length === 1));
    assert.deepEqual(Object.keys(bodies[0] as object), ['approvalToken']);
  });
});
