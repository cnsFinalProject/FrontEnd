// F4f 보내기(s1, s2, s4)와 못 보냄 알림창. 실제 화면과 목업으로 돌린다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as PinMock from '../../../../api/mock/fixtures/pin.ts';
import { real } from '../../../connect/shared/testing/renderScreen.ts';
import { type Action, beginFundAttempt, bubble, clearFundAttempts, fundMock, getDevFlags, ids, MOCK_PIN, mockDisburseCount, moved, newClient, open, openFundAttempt, openScreen, peer, pinShown, primary, refetch, resetEachTest, rows, secondary, SEND, sendMoney, sheetTitle, stored, swapped, takeOnApproved, toPin, typePin, useDevState } from './testing/fundScreen.ts';

resetEachTest();

// ─── s1 → s2 → s4 ───

test('s1 → PIN → s4: 요청은 한 번, 도착 시각은 서버 값, 시도는 놓는다', async () => {
  const { screen } = await open(ids.ready);
  assert.equal(bubble(screen), '주계좌에서 바로 보내요');
  assert.ok(screen.has('내 주계좌') && screen.has('하린님 주계좌'));
  assert.deepEqual(rows(screen), ['23시간 55분 남았어요']);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
  assert.match(rows(screen)[0], /^\d+월 \d+일 \d\d:\d\d 도착$/);
  assert.equal(mockDisburseCount(), 1);
  assert.equal(stored(ids.ready).status, 'REPAYING');
  assert.equal(openFundAttempt(1, ids.ready), null);
  await screen.press('보낸 기록 보기');
  assert.deepEqual(moved(screen), ['/contract/[id]/fund/transfers']);
});

test('PIN 승인이 같은 순간 두 번 불려도 한 번만 보낸다. 보내는 동안 숫자판과 뒤로가 잠긴다', async () => {
  const { screen } = await open(ids.slow);
  await toPin(screen);
  const approval = real<typeof PinMock>('api/mock/fixtures/pin').mockApprovePin(getDevFlags(), { pin: MOCK_PIN, purpose: 'DISBURSE', targetId: ids.slow });
  const hook = await takeOnApproved(screen);
  await screen.run(() => {
    hook(approval);
    hook(approval);
  });
  assert.equal(screen.parts('PinPad')[0].lockedText, '보내는 동안 숫자판은 잠겨요');
  await screen.back();
  assert.ok(pinShown(screen));
  await screen.wait(1_000);
  assert.equal(mockDisburseCount(), 1);
});

test('PIN 앞에서 뒤로는 s1, 「나중에 보낼게요」는 홈(두 번 눌러도 한 번)', async () => {
  const { screen } = await open(ids.ready);
  await toPin(screen);
  await screen.back();
  assert.equal(bubble(screen), '주계좌에서 바로 보내요');
  const { onPress } = screen.button('나중에 보낼게요') as unknown as Action;
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.deepEqual(moved(screen), ['/(tabs)/home']);
  assert.equal(mockDisburseCount(), 0);
});

test('PIN 이 틀리거나 잠기면 보내지 않는다', async () => {
  const { screen } = await open(ids.ready);
  await toPin(screen);
  await typePin(screen, '111222');
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  await screen.run(() => primary(screen).onPress());
  await screen.run(() => useDevState.setState({ pinLocked: true }));
  await typePin(screen);
  assert.ok(await screen.until(() => String(sheetTitle(screen)).includes('잠')));
  assert.ok(screen.parts('PinPad')[0].disabled);
  assert.equal(mockDisburseCount(), 0);
  assert.equal(stored(ids.ready).status, 'CONCLUDED');
});

// ─── 못 보냄 ───

test('잔액 부족, 한도, 점검: 이유를 보이고 s1 로, 새 PIN 으로 다시 보낼 수 있다', async () => {
  const cases = [
    ['insufficientBalance', '주계좌에 돈이 부족해요'],
    ['fundDailyLimit', '30만 원을 못 보냈어요'],
    ['fundMaintenance', '모의은행 점검 중이에요'],
  ] as const;
  const { screen } = await open(ids.ready);
  for (const [flag, title] of cases) {
    useDevState.setState({ [flag]: true });
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === title), title);
    assert.equal(stored(ids.ready).status, 'CONCLUDED');
    useDevState.setState({ [flag]: false });
    await screen.run(() => primary(screen).onPress());
    assert.equal(screen.sheet(), undefined);
  }
  assert.equal(mockDisburseCount(), 3);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
});

test('점검 안내에 점검 끝 알림 신청을 두지 않는다(12-22 제외)', async () => {
  useDevState.setState({ fundMaintenance: true });
  const { screen } = await open(ids.ready);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '모의은행 점검 중이에요'));
  assert.equal(primary(screen).label, '확인');
  assert.ok(!String(screen.sheet()?.body).includes('알려'));
});

test('입금 거절로 돌려받음, 같은 계좌, 계좌 정지: 결과에서 알고, 새로 읽은 약속이 보내기 전일 때만 다시 보낼 수 있다', async () => {
  for (const [id, title, body] of [
    [ids.returned, '30만 원을 못 보냈어요', '도윤님 주계좌로 돌려드렸어요'],
    [ids.sameAccount, '보내는 계좌와 받는 계좌가 같아요', '빠져나간 돈은 없어요'],
    [ids.suspended, '30만 원을 못 보냈어요', '계좌가 정지돼'],
  ] as const) {
    const { screen } = await open(id);
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === title), title);
    assert.ok(String(screen.sheet()?.body).includes(body));
    await screen.run(() => primary(screen).onPress());
    assert.ok(await screen.until(() => screen.canPress(SEND)));
    assert.equal(stored(id).status, 'CONCLUDED');
    await screen.close();
  }
});

test('실패한 뒤 상세가 아직 처리 중이면 보내기를 잠그고, 다시 보내거나 두 번 알리지 않는다', async () => {
  const { screen } = await open(ids.returned);
  const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const read = negotiate.getNegotiateContract as (...args: unknown[]) => unknown;
  let late = true;
  negotiate.getNegotiateContract = (...args: unknown[]) => {
    const detail = read(...args) as { status: string };
    return late && mockDisburseCount() > 0 ? { ...detail, status: 'DISBURSING' } : detail;
  };
  try {
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === '30만 원을 못 보냈어요'));
    await screen.run(() => primary(screen).onPress());
    await screen.wait(700);
    assert.equal(screen.canPress(SEND), false);
    assert.equal(bubble(screen), '주계좌에서 바로 보내요');
    late = false;
    assert.ok(await screen.until(() => screen.canPress(SEND), 8_000));
    assert.equal(screen.sheet(), undefined);
  } finally {
    negotiate.getNegotiateContract = read;
  }
});

test('돌려받는 사이 24시간이 지났으면 돌려받은 것을 먼저 알리고(다시 보내기 없음) 이어서 취소를 알린다', async () => {
  const { screen } = await open(ids.returned);
  await sendMoney(screen);
  await screen.until(() => stored(ids.returned).status === 'DISBURSING');
  assert.equal(peer(ids.returned, 'expire').status, 'DISBURSING');
  assert.ok(await screen.until(() => sheetTitle(screen) === '30만 원을 못 보냈어요'));
  assert.ok(await screen.until(() => primary(screen).label === '확인'));
  assert.ok(String(screen.sheet()?.body).includes('돌려드렸어요'));
  assert.equal(screen.parts('Sheet').filter((part) => part.visible).length, 1);
  await screen.run(() => primary(screen).onPress());
  assert.equal(sheetTitle(screen), '약속이 취소됐어요');
  assert.equal(screen.canPress(SEND), false);
  await screen.run(() => secondary(screen).onPress());
  assert.deepEqual(moved(screen), ['/contract/[id]/done']);
});

test('PIN 화면에 약속 금액과 받는 사람을 보이고, 밀어서 뒤로 가지 못한다', async () => {
  const pin = real<Record<string, unknown>>('features/auth/F1iConfirmPin/F1iConfirmPin');
  const Real = pin.F1iConfirmPin as (props: Record<string, unknown>) => unknown;
  let props: Record<string, unknown> = {};
  pin.F1iConfirmPin = (given: Record<string, unknown>) => {
    props = given;
    return Real(given);
  };
  try {
    const { screen } = await open(ids.ready);
    await toPin(screen);
    assert.deepEqual([props.amount, props.peerName, props.swipeBack], [stored(ids.ready).latestOffer!.terms.amount, '이하린', false]);
    assert.deepEqual(props.target, { purpose: 'DISBURSE', contractId: ids.ready });
  } finally {
    pin.F1iConfirmPin = Real;
  }
});

test('은행 연결 안 됨(503): 한 번 다시 보내 보고 a12. 앞 요청이 늦게 닿을 수 있어 나갔다 와도 바로 새로 보내지 못한다', async () => {
  useDevState.setState({ fundUnavailable: true });
  const { screen, client } = await open(ids.ready);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '은행 연결이 잠시 안 돼요'));
  assert.equal(mockDisburseCount(), 2);
  assert.equal(stored(ids.ready).status, 'CONCLUDED');
  // 앞 요청이 늦게 닿을 수 있어 돈이 안 나갔다고 단정하거나 바로 다시 보내라고 하지 않는다
  assert.equal(screen.sheet()?.body, '약속은 아직 보내기 전이에요.\n몇 분 뒤에 다시 시도해 주세요');
  useDevState.setState({ fundUnavailable: false });
  await screen.run(() => primary(screen).onPress());
  await screen.wait(700);
  assert.equal(screen.canPress(SEND), false);
  assert.ok(screen.has('몇 분 뒤에 다시 보낼 수 있어요'));
  assert.ok(screen.canPress('취소 요청하기'));
  await screen.close();
  const again = await open(ids.ready, client);
  await again.screen.wait(300);
  assert.equal(again.screen.canPress(SEND), false);
});

test('「협상 목업 처음으로」가 시도 기억을 지우면 열어 둔 화면의 잠금도 풀린다(개발용)', async () => {
  useDevState.setState({ fundUnavailable: true });
  const { screen } = await open(ids.ready);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '은행 연결이 잠시 안 돼요'));
  useDevState.setState({ fundUnavailable: false });
  await screen.run(() => primary(screen).onPress());
  await screen.wait(700);
  assert.equal(screen.canPress(SEND), false);
  await screen.run(() => clearFundAttempts());
  assert.ok(await screen.until(() => screen.canPress(SEND), 500));
});

test('「협상 목업 처음으로」는 실제 API 에 붙은 개발 빌드에서 진짜 송금의 시도 기억을 지우지 않는다(개발용)', async () => {
  const client = real<{ USE_MOCK: boolean }>('api/client');
  for (const mock of [false, true]) {
    const attempt = beginFundAttempt(1, 7, () => 'key', performance.now() + 200_000, performance.now());
    const panel = await openScreen({ path: 'dev/DevStatePanel', name: 'DevStatePanel' }, {}, newClient());
    await panel.run(() => (panel.parts('Pressable').at(-1)!.onPress as () => void)());
    const reset = panel.parts('Pressable').find((part) => JSON.stringify(part.children, (key, value) => (key === '_owner' ? undefined : value)).includes('협상 목업 처음으로'));
    client.USE_MOCK = mock;
    try {
      await panel.run(() => (reset!.onPress as () => void)());
    } finally {
      client.USE_MOCK = true;
    }
    assert.equal(openFundAttempt(1, 7), mock ? null : attempt);
    await panel.close();
    clearFundAttempts();
  }
});

test('a12 나 a2 를 띄워 둔 채 약속을 다시 읽지 못하고 잠금이 풀려도, 글을 「빠져나간 돈은 없어요」로 바꾸지 않는다', async () => {
  for (const [code, status] of [['UPSTREAM_UNAVAILABLE', 503], ['INSUFFICIENT_BALANCE', 422]] as const) {
    clearFundAttempts();
    let count = 0;
    await swapped('disburse', () => {
      count += 1;
      throw count === 1 ? { code: 'UPSTREAM_UNAVAILABLE', status: 503, message: '' } : { code, status, message: '' };
    }, async () => {
      const { screen } = await open(ids.ready);
      await sendMoney(screen);
      assert.ok(await screen.until(() => screen.sheet() !== undefined, 9_000));
      await screen.wait(1_000);
      useDevState.setState({ networkError: true });
      await screen.wait(210_000);
      assert.ok(String(screen.sheet()?.body).includes('약속은 아직 보내기 전이에요'), code);
      useDevState.setState({ networkError: false });
      await screen.close();
    });
  }
});

test('보내기 잠금은 승인 토큰이 끝나면 화면을 열어 둔 채로도 풀린다', async () => {
  const { performance } = globalThis;
  const now = performance.now.bind(performance);
  let shift = 0;
  Object.defineProperty(performance, 'now', { value: () => now() + shift, configurable: true, writable: true });
  useDevState.setState({ fundUnavailable: true });
  try {
    const { screen, client } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => screen.sheet() !== undefined));
    await screen.close();
    // 3분 20초 가운데 3초쯤 남긴다
    shift = 196_000;
    const again = await open(ids.ready, client);
    await again.screen.wait(300);
    assert.equal(again.screen.canPress(SEND), false);
    assert.ok(await again.screen.until(() => again.screen.canPress(SEND), 6_000));
    assert.equal(again.screen.has('몇 분 뒤에 다시 보낼 수 있어요'), false);
  } finally {
    Object.defineProperty(performance, 'now', { value: now, configurable: true, writable: true });
  }
});

test('a12 를 띄워 둔 사이 앞 요청이 늦게 닿으면 알림창을 거두고 확인 중 → s4', async () => {
  const { disburse } = fundMock;
  let sent: Parameters<typeof disburse> | null = null;
  const { screen, client } = await open(ids.slow);
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    sent = args;
    throw { code: 'UPSTREAM_UNAVAILABLE', status: 503, message: '' };
  }, async () => {
    await sendMoney(screen);
    assert.ok(await screen.until(() => sheetTitle(screen) === '은행 연결이 잠시 안 돼요'));
  });
  disburse(...sent!);
  await refetch(screen, client, ids.slow);
  assert.ok(await screen.until(() => bubble(screen) === '은행 답을 기다리고 있어요'));
  assert.equal(screen.sheet(), undefined);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 14_000));
});

test('a12 를 띄워 둔 사이 약속이 취소되면 「보내기 전」이라고 하지 않고 취소를 알린다', async () => {
  useDevState.setState({ fundUnavailable: true });
  const { screen, client } = await open(ids.ready);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '은행 연결이 잠시 안 돼요'));
  peer(ids.ready, 'expire');
  await refetch(screen, client, ids.ready);
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
  assert.equal(screen.has('몇 분 뒤에 다시 보낼 수 있어요'), false);
});

test('첫 답을 잃고 다시 보낸 답이 잔액 부족, 한도, 점검, 같은 계좌면 잠근 동안 「빠져나간 돈은 없어요」라고 단정하지 않는다. 잠그지 않으면 그대로', async () => {
  const cases = [
    ['INSUFFICIENT_BALANCE', 422, '주계좌에 돈이 부족해요'],
    ['DAILY_LIMIT_EXCEEDED', 422, '30만 원을 못 보냈어요'],
    ['BANK_MAINTENANCE', 503, '모의은행 점검 중이에요'],
    ['SAME_ACCOUNT', 422, '보내는 계좌와 받는 계좌가 같아요'],
  ] as const;
  for (const lostFirst of [true, false]) {
    for (const [code, status, title] of cases) {
      clearFundAttempts();
      let count = 0;
      await swapped('disburse', () => {
        count += 1;
        throw lostFirst && count === 1 ? { code: 'TIMEOUT', status: 0, message: '' } : { code, status, message: '' };
      }, async () => {
        const { screen } = await open(ids.ready);
        await sendMoney(screen);
        assert.ok(await screen.until(() => sheetTitle(screen) === title, 9_000), code);
        const body = String(screen.sheet()?.body);
        assert.equal(body.includes('약속은 아직 보내기 전이에요.'), lostFirst, code);
        assert.equal(body.includes('빠져나간 돈은 없어요.'), !lostFirst, code);
        assert.equal(count, lostFirst ? 2 : 1);
        await screen.run(() => primary(screen).onPress());
        if (lostFirst) assert.ok(await screen.until(() => screen.has('몇 분 뒤에 다시 보낼 수 있어요')), code);
        assert.equal(screen.canPress(SEND) && lostFirst, false, code);
        await screen.close();
      });
    }
  }
});

test('첫 답을 잃고 다시 보낸 답이 계좌 정지면 까닭을 바로 알리되, 보내기는 잠가 둔다', async () => {
  let count = 0;
  await swapped('disburse', () => {
    count += 1;
    throw count === 1 ? { code: 'TIMEOUT', status: 0, message: '' } : { code: 'ACCOUNT_SUSPENDED', status: 422, message: '받는 계좌가 정지됐어요.' };
  }, async () => {
    const { screen } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => screen.sheet() !== undefined, 9_000));
    assert.equal(screen.sheet()?.body, '받는 계좌가 정지됐어요.');
    await screen.run(() => primary(screen).onPress());
    await screen.wait(700);
    assert.equal(screen.canPress(SEND), false);
    assert.ok(screen.has('몇 분 뒤에 다시 보낼 수 있어요'));
    assert.equal(count, 2);
  });
});
