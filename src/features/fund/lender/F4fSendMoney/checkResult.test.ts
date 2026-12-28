// F4f 결과를 모를 때, 나갔다 오기, 계정 바뀜(승인 토큰이 끝날 때까지 기다림은 domain/fundFlow.test.ts 가 가짜 시계로 본다). 실제 화면과 목업으로 돌린다. 주인 진성민(4.4.5)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { query, real, setFocused } from '../../../connect/shared/testing/renderScreen.ts';
import { bubble, clearFundAttempts, closeFundAttempt, contractKeys, fundMock, getDevFlags, ids, MOCK_PIN, mockDisburseCount, open, openFundAttempt, pass, peer, primary, refetch, resetEachTest, resetNegotiateMock, rows, SEND, sendMoney, session, sheetTitle, stored, swapped, toasts, useDevState } from './testing/fundScreen.ts';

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

test('접수됐는데 응답만 잃음: 약속이 처리 중이라 다시 보내지 않고 확인해 s4', async () => {
  const { screen } = await open(ids.replyLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 9_000));
  assert.ok(await screen.until(() => / 도착$/.test(rows(screen)[0])));
  assert.equal(mockDisburseCount(), 1);
});

test('요청이 닿지 않았을 수 있으면 은행 답이라고 하지 않고, 나갔다 와도 새로 보낼 수 없다', async () => {
  const { screen, client } = await open(ids.requestLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '확인하고 있어요', 9_000));
  assert.ok(!String(screen.sheet()?.body).includes('은행'));
  assert.equal(mockDisburseCount(), 2);
  await screen.close();
  const again = await open(ids.requestLost, client);
  assert.equal(bubble(again.screen), '보낸 결과를 확인하고 있어요');
  assert.ok(rows(again.screen).includes('지금은 다시 보낼 수 없어요'));
  assert.equal(stored(ids.requestLost).status, 'CONCLUDED');
  await again.screen.wait(3_500);
  assert.equal(again.screen.button(SEND), undefined);
  assert.equal(mockDisburseCount(), 2);
});

test('보내는 중에 나갔다 오면 새 요청 없이 결과를 이어 본다. 떠난 사이 난 실패도 돌아와서 알린다', async () => {
  const { screen, client } = await open(ids.returned);
  await sendMoney(screen);
  await screen.until(() => stored(ids.returned).status === 'DISBURSING');
  await screen.close();
  await pass(1_800);
  assert.equal(stored(ids.returned).status, 'CONCLUDED');
  const again = await open(ids.returned, client);
  assert.ok(await again.screen.until(() => sheetTitle(again.screen) === '30만 원을 못 보냈어요'));
  assert.equal(mockDisburseCount(), 1);
  assert.equal(openFundAttempt(1, ids.returned), null);
});

test('가려진 동안 난 실패는 다시 보일 때 알린다. 그 전에 화면이 사라지면 다시 들어와서 한 번 알리고, 새로 보낸 뒤에는 뜨지 않는다', async () => {
  for (const leaves of [false, true]) {
    clearFundAttempts();
    let fail: () => void = () => undefined;
    await swapped('transferByRequestNo', () => {
      fail();
      return { status: 'FAILED', failureCode: 'DEPOSIT_REJECTED_RETURNED', failureMessage: '돌려드렸어요' };
    }, () => swapped('disburse', (...args: Parameters<typeof fundMock.disburse>) => {
      resetNegotiateMock();
      return { requestNo: `T-${args[2]}`, status: 'DISBURSING' };
    }, async () => {
      const { screen, client } = await open(ids.ready);
      // 결과 조회가 떠난 사이 가려진다
      fail = () => setFocused(false);
      client.setQueryData(contractKeys.lists, []);
      await sendMoney(screen);
      await screen.wait(3_000);
      assert.equal(client.getQueryState(contractKeys.lists)?.isInvalidated, true, '알리기 전에도 홈 목록은 새로 읽게 한다');
      assert.equal(openFundAttempt(1, ids.ready)?.outcome?.kind, 'alert');
      assert.equal(screen.sheet(), undefined);
      fail = () => undefined;
      let now = screen;
      if (leaves) {
        await screen.close();
        setFocused(true);
        now = (await open(ids.ready, client)).screen;
      } else await screen.run(() => setFocused(true));
      assert.ok(await now.until(() => sheetTitle(now) === '30만 원을 못 보냈어요'), String(leaves));
      assert.equal(openFundAttempt(1, ids.ready), null);
      await now.run(() => primary(now).onPress());
      await now.close();
      const again = await open(ids.ready, client);
      await again.screen.wait(1_000);
      assert.equal(again.screen.sheet(), undefined, '두 번 알리지 않는다');
      await again.screen.close();
    }));
    const { screen } = await open(ids.ready);
    await sendMoney(screen);
    assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요')));
    assert.equal(screen.sheet(), undefined);
    await screen.close();
    resetNegotiateMock();
  }
});

test('가려진 사이 같은 약속을 연 다른 화면이 이미 알린 실패는, 돌아왔을 때 또 알리지 않는다', async () => {
  const { screen } = await open(ids.returned);
  await sendMoney(screen);
  await screen.until(() => stored(ids.returned).status === 'DISBURSING');
  await screen.wait(1_000);
  await screen.run(() => setFocused(false));
  await screen.wait(6_000);
  assert.equal(stored(ids.returned).status, 'CONCLUDED');
  // 위에 연 화면이 결과를 보이고 놓은 것과 같다
  closeFundAttempt(1, ids.returned, openFundAttempt(1, ids.returned)!, performance.now());
  await screen.run(() => setFocused(true));
  await screen.wait(6_000);
  assert.equal(screen.sheet(), undefined);
  assert.ok(screen.canPress(SEND));
});

/** 실패(a12 또는 답을 잃은 뒤 a2)가 정해지는 순간 화면이 가려진 데까지. land 는 서버에 닿지 않았던 앞 요청이 이제 닿게 한다 */
async function hiddenFailure(kind: 'a12' | 'a2', run: (screen: Awaited<ReturnType<typeof open>>['screen'], client: Awaited<ReturnType<typeof open>>['client'], land: () => void) => Promise<void>) {
  const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const read = negotiate.getNegotiateContract as (...args: unknown[]) => unknown;
  const { disburse } = fundMock;
  let sent: Parameters<typeof disburse> | null = null;
  let count = 0;
  let hide = false;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    sent = args;
    count += 1;
    if (kind === 'a2' && count === 1) throw { code: 'TIMEOUT', status: 0, message: '' };
    if (kind === 'a12' && count === 2) hide = true;
    throw kind === 'a2' ? { code: 'INSUFFICIENT_BALANCE', status: 422, message: '' } : { code: 'UPSTREAM_UNAVAILABLE', status: 503, message: '' };
  }, async () => {
    const { screen, client } = await open(ids.ready);
    negotiate.getNegotiateContract = (...args: unknown[]) => {
      if (hide) setFocused(false);
      hide = false;
      return read(...args);
    };
    try {
      await sendMoney(screen);
      // a2 는 답이 곧 결과라 그 답을 기다리는 사이 가린다
      assert.ok(await screen.until(() => count === 2, 9_000));
      if (kind === 'a2') await screen.run(() => setFocused(false));
      await screen.wait(3_000);
      assert.equal(openFundAttempt(1, ids.ready)?.outcome?.kind, 'alert');
      assert.equal(screen.sheet(), undefined);
      await run(screen, client, () => void disburse(sent![0], sent![1], sent![2], getDevFlags()));
      assert.equal(count, 2);
    } finally {
      negotiate.getNegotiateContract = read;
      setFocused(true);
    }
  });
}

test('가려지거나 나간 사이 앞 요청이 늦게 닿아 도착했으면, 돌아왔을 때 옛 실패를 알리지 않고 s4. 다시 읽지 못하는 동안은 확인 중', async () => {
  for (const kind of ['a12', 'a2'] as const) {
    for (const leaves of [false, true]) {
      for (const offline of [false, true]) {
        // 토큰이 끝난 뒤(잠금이 풀려 「빠져나간 돈은 없어요」라고 할 수 있는 때)까지 가려 둔다
        for (const away of [8_000, 210_000]) {
          const name = JSON.stringify({ kind, leaves, offline, away });
          clearFundAttempts();
          resetNegotiateMock();
          await hiddenFailure(kind, async (screen, client, land) => {
            land();
            await screen.wait(away);
            assert.equal(stored(ids.ready).status, 'REPAYING');
            let now = screen;
            if (leaves) {
              await screen.close();
              setFocused(true);
              now = (await open(ids.ready, client)).screen;
              useDevState.setState({ networkError: offline });
            } else {
              useDevState.setState({ networkError: offline });
              await screen.run(() => setFocused(true));
            }
            const told: unknown[] = [];
            const look = async (ms: number) => {
              for (let passed = 0; passed < ms; passed += 50) {
                // a11 「확인하고 있어요」는 실패가 아니다
                if (now.sheet() && sheetTitle(now) !== '확인하고 있어요') told.push(sheetTitle(now));
                await now.wait(50);
              }
            };
            await look(9_000);
            if (offline && !now.has('하린님 주계좌에 들어갔어요')) {
              assert.equal(now.button(SEND), undefined, name);
              // 다시 들어와 첫 다시 읽기가 실패해도 F4f 를 내리지 않고 확인을 이어 간다
              assert.equal(bubble(now), '보낸 결과를 확인하고 있어요', name);
              assert.equal(now.button('다시 불러오기'), undefined, name);
              useDevState.setState({ networkError: false });
              await look(9_000);
            }
            assert.ok(now.has('하린님 주계좌에 들어갔어요'), name);
            assert.deepEqual(told, [], name);
            assert.equal(openFundAttempt(1, ids.ready), null, name);
            await now.close();
          });
        }
      }
    }
  }
});

test('돌아와 약속을 다시 읽는 중에 또 가려지고 그사이 앞 요청이 닿았으면, 다시 돌아왔을 때도 새로 읽어 옛 실패 없이 s4', async () => {
  for (const kind of ['a12', 'a2'] as const) {
    clearFundAttempts();
    resetNegotiateMock();
    await hiddenFailure(kind, async (screen, _client, land) => {
      await screen.run(() => setFocused(true));
      // 읽기 답(300ms)이 오기 전에 또 가린다
      await screen.wait(100);
      await screen.run(() => setFocused(false));
      await screen.wait(2_000);
      assert.equal(openFundAttempt(1, ids.ready)?.outcome?.kind, 'alert', kind);
      assert.equal(screen.sheet(), undefined, kind);
      land();
      await screen.wait(210_000);
      assert.equal(stored(ids.ready).status, 'REPAYING', kind);
      await screen.run(() => setFocused(true));
      for (let passed = 0; passed < 9_000; passed += 50) {
        assert.equal(screen.sheet(), undefined, kind);
        await screen.wait(50);
      }
      assert.ok(screen.has('하린님 주계좌에 들어갔어요'), kind);
      assert.equal(openFundAttempt(1, ids.ready), null, kind);
      await screen.close();
    });
  }
});

test('가려진 사이 아무것도 닿지 않았으면, 다시 읽지 못하는 동안은 확인 중이고 읽히면 못 보냈다고 한 번 알린다. 새 송금을 영영 막지 않는다', async () => {
  await hiddenFailure('a12', async (screen) => {
    useDevState.setState({ networkError: true });
    await screen.run(() => setFocused(true));
    await screen.wait(9_000);
    assert.equal(screen.sheet(), undefined);
    assert.equal(bubble(screen), '보낸 결과를 확인하고 있어요');
    useDevState.setState({ networkError: false });
    assert.ok(await screen.until(() => sheetTitle(screen) === '은행 연결이 잠시 안 돼요', 9_000));
    assert.ok(String(screen.sheet()?.body).includes('약속은 아직 보내기 전이에요'));
    assert.equal(openFundAttempt(1, ids.ready), null);
    await screen.run(() => primary(screen).onPress());
    assert.ok(await screen.until(() => screen.canPress(SEND), 210_000));
    assert.equal(screen.sheet(), undefined);
  });
});

test('정해 둔 실패를 확인하다 로그인이 끝나면 결과를 모른다고 알리고 시도를 남긴다', async () => {
  await hiddenFailure('a12', async (screen) => {
    const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
    negotiate.getNegotiateContract = () => {
      throw { code: 'HTTP_401', status: 401, message: '' };
    };
    await screen.run(() => setFocused(true));
    await screen.wait(3_000);
    assert.equal(screen.sheet(), undefined);
    assert.ok(toasts().includes('송금 결과를 아직 확인하지 못했어요'));
    assert.ok(openFundAttempt(1, ids.ready));
  });
});

test('다른 기기의 송금이 돌아온 것을 가려진 채 알았어도, 그사이 다시 보내 도착했으면 못 보냈다고 하지 않는다', async () => {
  const { screen } = await open(ids.sending);
  const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const read = negotiate.getNegotiateContract as (...args: unknown[]) => unknown;
  try {
    peer(ids.sending, 'return');
    negotiate.getNegotiateContract = (...args: unknown[]) => (setFocused(false), read(...args));
    await screen.wait(6_000);
    assert.equal(screen.sheet(), undefined);
    negotiate.getNegotiateContract = (...args: unknown[]) => ({ ...(read(...args) as object), status: 'REPAYING' });
    await screen.run(() => setFocused(true));
    for (let passed = 0; passed < 3_000; passed += 50) {
      assert.equal(screen.sheet(), undefined);
      await screen.wait(50);
    }
    assert.ok(screen.has('하린님 주계좌에 들어갔어요'));
  } finally {
    negotiate.getNegotiateContract = read;
    setFocused(true);
  }
});

test('송금 번호를 받은 뒤 결과 조회가 안 되는 동안은 돌아왔다고 하지 않고, 나갔다 와도 확인 중. 조회가 되면 까닭을 알리고 새로 보낼 수 있다', async () => {
  const { transferByRequestNo } = fundMock;
  let down = true;
  await swapped('transferByRequestNo', (requestNo: string) => {
    if (down) throw { code: 'UPSTREAM_UNAVAILABLE', status: 503, message: '' };
    return transferByRequestNo(requestNo);
  }, async () => {
    const first = await open(ids.returned);
    await sendMoney(first.screen);
    await first.screen.wait(12_000);
    assert.equal(stored(ids.returned).status, 'CONCLUDED');
    await first.screen.run(() => (first.screen.sheet() as { onClose: () => void }).onClose());
    let screen = first.screen;
    for (const again of [false, true]) {
      if (again) {
        await screen.close();
        screen = (await open(ids.returned, first.client)).screen;
        await screen.wait(4_000);
      }
      assert.equal(screen.sheet(), undefined, String(again));
      assert.equal(bubble(screen), '은행 답을 기다리고 있어요', String(again));
      assert.equal(screen.button(SEND), undefined, String(again));
    }
    down = false;
    assert.ok(await screen.until(() => String(screen.sheet()?.body).includes('돌려드렸어요')));
    await screen.run(() => primary(screen).onPress());
    assert.ok(await screen.until(() => screen.canPress(SEND)));
    assert.equal(mockDisburseCount(), 1);
  });
});

test('API-TR-13 이 200 인데 본문이 비면 확인 중에 멈추지 않는다. 못 보냈다고도 하지 않고, 도착은 약속으로, 까닭은 다시 읽히면 안다', async () => {
  const { transferByRequestNo } = fundMock;
  let empty = true;
  await swapped('transferByRequestNo', (requestNo: string) => (empty ? null : transferByRequestNo(requestNo)), async () => {
    const arrives = await open(ids.ready);
    await sendMoney(arrives.screen);
    assert.ok(await arrives.screen.until(() => arrives.screen.has('하린님 주계좌에 들어갔어요'), 14_000));
    assert.equal(mockDisburseCount(), 1);
    await arrives.screen.close();
    const { screen } = await open(ids.returned);
    await sendMoney(screen);
    await screen.wait(12_000);
    assert.equal(stored(ids.returned).status, 'CONCLUDED');
    await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
    await screen.wait(210_000);
    assert.equal(screen.sheet(), undefined);
    assert.equal(bubble(screen), '은행 답을 기다리고 있어요');
    assert.equal(screen.button(SEND), undefined);
    assert.ok(openFundAttempt(1, ids.returned));
    empty = false;
    assert.ok(await screen.until(() => String(screen.sheet()?.body).includes('돌려드렸어요')));
    assert.equal(mockDisburseCount(), 2);
  });
});

test('확인하다 생각하지 못한 오류가 나도 시도를 놓지 않고, 다시 보내지 않고 확인만 이어 s4', async () => {
  const { screen } = await open(ids.slow);
  await sendMoney(screen);
  assert.ok(await screen.until(() => Boolean(openFundAttempt(1, ids.slow)?.requestNo)));
  const attempt = openFundAttempt(1, ids.slow)!;
  const { requestNo } = attempt;
  let broken = true;
  Object.defineProperty(attempt, 'requestNo', {
    configurable: true,
    get: () => {
      if (broken) throw new TypeError('시험: 생각하지 못한 오류');
      return requestNo;
    },
  });
  await screen.wait(9_000);
  assert.equal(bubble(screen), '은행 답을 기다리고 있어요');
  assert.equal(screen.button(SEND), undefined);
  assert.equal(sheetTitle(screen), undefined);
  assert.equal(openFundAttempt(1, ids.slow), attempt);
  broken = false;
  assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 14_000));
  assert.equal(mockDisburseCount(), 1);
});

/** 캐시에 남은 약속으로 F4f 를 다시 연 뒤 첫 다시 읽기를 error 로 실패하게 한다. recover 를 부르면 다시 읽힌다 */
async function openStale(error: { code: string; status: number }, run: (screen: Awaited<ReturnType<typeof open>>['screen'], readFailed: () => boolean, recover: () => void) => Promise<void>) {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: 2, retryDelay: 1_000, staleTime: 30_000 } } });
  await (await open(ids.ready, client)).screen.close();
  await pass(31_000);
  const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const read = negotiate.getNegotiateContract as (...args: unknown[]) => unknown;
  negotiate.getNegotiateContract = () => {
    throw { ...error, message: '' };
  };
  const recover = () => void (negotiate.getNegotiateContract = read);
  try {
    const { screen } = await open(ids.ready, client);
    await run(screen, () => client.getQueryState(contractKeys.detail(ids.ready))?.status === 'error', recover);
  } finally {
    recover();
  }
}

test('캐시로 들어와 보내는 중에 첫 다시 읽기가 실패해도 F4f 를 내리지 않고, 같은 번호로 한 번 다시 보내 s4', async () => {
  const sent: string[] = [];
  const { disburse } = fundMock;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    sent.push(`${args[1].approvalToken} ${args[2]}`);
    if (sent.length === 1) throw { code: 'NETWORK_ERROR', status: 0, message: '' };
    return disburse(...args);
  }, () =>
    openStale({ code: 'NETWORK_ERROR', status: 0 }, async (screen, readFailed, recover) => {
      await sendMoney(screen);
      assert.ok(await screen.until(() => sent.length === 1));
      assert.equal(readFailed(), false);
      assert.ok(await screen.until(readFailed));
      await screen.wait(100);
      assert.equal(screen.button('다시 불러오기'), undefined);
      assert.equal(screen.button(SEND), undefined);
      assert.equal(sent.length, 1);
      recover();
      assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 14_000));
      assert.equal(sent.length, 2);
      assert.equal(sent[0], sent[1]);
    }),
  );
});

test('캐시로 F4f 를 열었어도 첫 다시 읽기가 볼 수 없음이면 약속을 찾을 수 없다고 한다', async () => {
  await openStale({ code: 'CONTRACT_NOT_FOUND', status: 404 }, async (screen, readFailed) => {
    assert.ok(screen.canPress(SEND));
    assert.ok(await screen.until(readFailed));
    assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
    assert.equal(screen.button(SEND), undefined);
  });
});

test('볼 수 없음이 온 뒤 다시 읽기가 통신 오류로 끝나도 옛 약속과 보내기 버튼을 되살리지 않고, 새로 읽히면 다시 연다', async () => {
  for (const error of [{ code: 'CONTRACT_NOT_FOUND', status: 404 }, { code: 'NOT_PARTY', status: 403 }]) {
    const { screen, client } = await open(ids.ready);
    const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
    const read = negotiate.getNegotiateContract;
    try {
      negotiate.getNegotiateContract = () => {
        throw { ...error, message: '' };
      };
      await refetch(screen, client, ids.ready);
      assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')), error.code);
      useDevState.setState({ networkError: true });
      await refetch(screen, client, ids.ready);
      await screen.wait(1_000);
      assert.equal((client.getQueryState(contractKeys.detail(ids.ready))?.error as { code?: string } | null)?.code, 'NETWORK_ERROR', error.code);
      assert.ok(screen.has('약속을 찾을 수 없어요'), error.code);
      assert.equal(screen.button(SEND), undefined, error.code);
    } finally {
      negotiate.getNegotiateContract = read;
      useDevState.setState({ networkError: false });
    }
    await refetch(screen, client, ids.ready);
    assert.ok(await screen.until(() => screen.canPress(SEND)), error.code);
    await screen.close();
  }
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

test('첫 요청이 닿지 않았으면 같은 번호, 같은 토큰으로 한 번 다시 보내 s4', async () => {
  const sent: string[] = [];
  const { disburse } = fundMock;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => (sent.push(`${args[1].approvalToken} ${args[2]}`), disburse(...args)), async () => {
    const { screen } = await open(ids.resendArrives);
    await sendMoney(screen);
    assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 9_000));
    assert.equal(sent.length, 2);
    assert.equal(sent[0], sent[1]);
  });
});

test('접수됐는데 503 이 오면 a12 를 띄우지 않고 확인해 s4', async () => {
  const { screen } = await open(ids.gatewayLost);
  await sendMoney(screen);
  assert.ok(await screen.until(() => screen.sheet() !== undefined || screen.has('하린님 주계좌에 들어갔어요'), 9_000));
  assert.equal(screen.sheet(), undefined);
  assert.equal(mockDisburseCount(), 1);
});

test('다른 기기가 먼저 보내 INVALID_STATE 면 s1 이 아니라 확인 중', async () => {
  const { disburse } = fundMock;
  await swapped('disburse', (...args: Parameters<typeof disburse>) => {
    disburse(args[0], args[1], 'other-device', args[3], args[4], args[5]);
    return disburse(...args);
  }, async () => {
    const { screen } = await open(ids.slow);
    await sendMoney(screen);
    assert.ok(await screen.until(() => bubble(screen) === '은행 답을 기다리고 있어요', 9_000));
    assert.equal(screen.button(SEND), undefined);
    assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요'), 14_000));
  });
});

test('다시 읽기: 가려지면 상세와 결과 조회가 모두 멈췄다 다시 보이면 잇고, 도착이나 취소 뒤에는 멈춘다', async () => {
  const negotiate = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const read = negotiate.getNegotiateContract as (...args: unknown[]) => unknown;
  let reads = 0;
  negotiate.getNegotiateContract = (...args: unknown[]) => ((reads += 1), read(...args));
  const during = async (screen: Awaited<ReturnType<typeof open>>['screen'], ms = 6_000) => {
    await screen.wait(500);
    reads = 0;
    await screen.wait(ms);
    return reads;
  };
  try {
    for (const id of [ids.ready, ids.sending]) {
      const { screen } = await open(id);
      assert.ok((await during(screen)) > 0);
      await screen.run(() => setFocused(false));
      // 가려지기 전에 잠든 조회 하나가 끝나기를 기다린다
      await screen.wait(3_500);
      assert.equal(await during(screen), 0, String(id));
      await screen.run(() => setFocused(true));
      assert.ok((await during(screen)) > 0);
      peer(id, id === ids.sending ? 'arrive' : 'expire');
      assert.ok(await screen.until(() => screen.has('하린님 주계좌에 들어갔어요') || sheetTitle(screen) === '약속이 취소됐어요', 9_000));
      assert.equal(await during(screen), 0, String(id));
      await screen.close();
    }
  } finally {
    negotiate.getNegotiateContract = read;
    setFocused(true);
  }
});
