// F4i 송금 기다림, F4j 돈 받았어요. 실제 화면과 목업을 가짜 시계로 돌린다. 주인 진성민(4.4.7, 4.4.8)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ContractMock from '../../../api/contract.ts';
import { pressHardwareBack, real, setFocused } from '../../connect/shared/testing/renderScreen.ts';
import { bubble, contractKeys, fundKeys, ids, moved, newClient, open, openScreen, peer, primary, refetch, resetEachTest, ROUTE, rows, type Screen, secondary, sheetTitle, stored, swapped, toasts, useDevState } from '../lender/F4fSendMoney/testing/fundScreen.ts';

resetEachTest();

const S1 = '도윤님이 30만\u{a0}원을 보낼 차례예요';
const SENDING = '도윤님이 30만\u{a0}원을 보내고 있어요';
const S2 = '취소 요청에 답을 기다리고 있어요';
const arrived = (screen: Screen) => screen.has('내 주계좌에 들어왔어요');
const tapPrimary = (screen: Screen) => screen.run(() => primary(screen).onPress());
/** 상대나 은행이 한 일을 바로 다시 읽는다 */
async function then(screen: Screen, client: Awaited<ReturnType<typeof open>>['client'], id: number, action: Parameters<typeof peer>[1]) {
  peer(id, action);
  await refetch(screen, client, id);
}
async function askCancel(screen: Screen) {
  await screen.press('취소 요청하기');
  await tapPrimary(screen);
}

// ─── 기다림과 도착 ───

test('s1 → 상대가 보내기 시작하면 보내는 중(취소 요청 버튼 없음) → 도착하면 F4j. 5초 다시 읽기만으로 바뀐다', async () => {
  const { screen, client } = await open(ids.waiting);
  assert.equal(bubble(screen), S1);
  assert.equal(screen.parts('Page')[0].title, '돈 받기');
  assert.ok(screen.canPress('취소 요청하기'));
  await then(screen, client, ids.waiting, 'send');
  assert.ok(await screen.until(() => bubble(screen) === SENDING, 1_000));
  assert.equal(screen.button('취소 요청하기'), undefined);
  assert.ok(await screen.until(() => arrived(screen), 6_000));
  assert.ok(await screen.until(() => screen.has('10만 원씩 3번') && rows(screen).some((title) => /\d+월 \d+일 \d\d:\d\d 도착/.test(title)), 1_500));
  assert.ok(screen.has('첫 갚는 날'));
  assert.equal(screen.sheet(), undefined);
  assert.deepEqual(screen.navigations, []);
  await screen.press('갚을 약속 보기');
  assert.deepEqual(moved(screen), ['/contract/[id]']);
});

test('보내던 돈이 되돌아오면 알리지 않고 s1. 결과를 모르는 동안은 보내는 중 그대로다', async () => {
  const { screen, client } = await open(ids.waitSending);
  await screen.wait(20_000);
  assert.equal(bubble(screen), SENDING);
  await then(screen, client, ids.waitSending, 'return');
  assert.ok(await screen.until(() => bubble(screen) === S1));
  assert.equal(screen.sheet(), undefined);
  assert.ok(!toasts().includes('못'));
});

test('다시 읽기가 실패하면 도착이나 취소로 바꾸지 않고 알린다. 다시 읽히면 안내가 사라진다', async () => {
  const { screen } = await open(ids.waitSending);
  await screen.run(() => useDevState.setState({ networkError: true }));
  assert.ok(await screen.until(() => screen.has('최신 내용을 불러오지 못했어요'), 10_000));
  assert.equal(bubble(screen), SENDING);
  await screen.run(() => useDevState.setState({ networkError: false }));
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => !screen.has('최신 내용을 불러오지 못했어요'), 2_000));
});

test('새로 열었을 때 이미 도착했거나 없는 약속이면 F4i 를 그리지 않는다', async () => {
  const { screen } = await open(ids.waitArrived);
  assert.deepEqual(moved(screen), ['/contract/[id]']);
  assert.ok(!arrived(screen));
  await screen.close();
  const missing = await openScreen(ROUTE, { contractId: 999_999 }, newClient());
  assert.ok(await missing.until(() => missing.has('약속을 찾을 수 없어요')));
});

test('F4j: 송금 전에 읽어 둔 빈 회차를 쓰지 않고, 못 읽으면 도착만 말하고 다시 불러올 수 있다', async () => {
  const api = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const load = api.negotiatedInstallments;
  const client = newClient();
  const empty: Awaited<ReturnType<typeof ContractMock.getInstallments>> = { principal: 0, paid: 0, remaining: 0, installments: [], pendingRepayment: null, disbursedAt: null };
  client.setQueryData(contractKeys.installments(ids.waitSending), empty);
  const { screen } = await open(ids.waitSending, client);
  api.negotiatedInstallments = () => empty;
  try {
    await then(screen, client, ids.waitSending, 'arrive');
    assert.ok(await screen.until(() => arrived(screen), 1_000));
    assert.ok(rows(screen).includes('도착했어요'));
    assert.ok(screen.has('불러오는 중이에요'));
    assert.ok(await screen.until(() => screen.has('갚을 일정을 불러오지 못했어요'), 32_000));
  } finally {
    api.negotiatedInstallments = load;
  }
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 2_000));
});

type Installments = Awaited<ReturnType<typeof ContractMock.getInstallments>>;
/** 도착한 약속의 F4j 만 연다(F4i 가 도착 때 하는 목록 다시 읽기 없이 F4j 의 읽기만 본다). read 는 회차 목업을 대신한다. reads 는 읽은 횟수 */
async function openArrived(read: (real: () => Installments) => Installments, run: (screen: Screen, reads: () => number) => Promise<void>, client = newClient()) {
  const api = real<Record<string, unknown>>('api/mock/fixtures/negotiate');
  const load = api.negotiatedInstallments as (...args: unknown[]) => Installments;
  let count = 0;
  // 목업은 약속 상세를 읽을 때 시작 번호의 약속을 만든다
  assert.equal(stored(ids.waitArrived).status, 'REPAYING');
  api.negotiatedInstallments = (...args: unknown[]) => {
    count += 1;
    return read(() => load(...args));
  };
  try {
    const nothing = () => undefined;
    const props = { contractId: ids.waitArrived, money: '30만 원', peerCall: '도윤님', onPromise: nothing, onDocument: nothing, onHome: nothing };
    await run(await openScreen({ path: 'features/fund/borrower/F4jMoneyReceived', name: 'F4jMoneyReceived' }, props, client), () => count);
  } finally {
    api.negotiatedInstallments = load;
  }
}
const FAILED = '갚을 일정을 불러오지 못했어요';

test('F4j: 회차 조회가 계속 5xx 면 다시 읽는 동안에도 「다시 불러오기」가 남아 있고, 읽히면 일정을 보인다', async () => {
  let broken = true;
  await openArrived((load) => {
    if (broken) throw { code: 'INTERNAL_ERROR', status: 500, message: '' };
    return load();
  }, async (screen, reads) => {
    assert.ok(await screen.until(() => screen.has(FAILED), 2_000));
    const before = reads();
    for (let i = 0; i < 200; i += 1) {
      await screen.wait(50);
      assert.ok(screen.has(FAILED) && screen.canPress('다시 불러오기') && !screen.has('불러오는 중이에요'), `${i * 50}ms`);
    }
    assert.ok(reads() >= before + 2);
    broken = false;
    await screen.press('다시 불러오기');
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 1_000));
  });
});

test('F4j: 한 번에 갚는 약속은 「1회차」가 아니라 「한 번에 갚기」, 나눠 갚으면 회차 이름', async () => {
  const first = (list: Installments) => ({ ...list, installments: list.installments.slice(0, 1) });
  await openArrived((load) => first(load()), async (screen) => {
    assert.ok(await screen.until(() => screen.has('한 번에 갚기'), 1_000));
    assert.ok(screen.has('한 번에') && !screen.has('1회차'));
  });
  await openArrived((load) => load(), async (screen) => {
    assert.ok(await screen.until(() => screen.has('1회차'), 1_000));
    assert.ok(!screen.has('한 번에 갚기'));
  });
});

test('F4j: 회차가 비어 있으면 30초까지만 다시 읽고 멈춘다. 「다시 불러오기」를 누르면 다시 30초', async () => {
  await openArrived((load) => ({ ...load(), installments: [], disbursedAt: null }), async (screen, reads) => {
    await screen.wait(29_000);
    assert.ok(reads() >= 8);
    assert.ok(screen.has('불러오는 중이에요'));
    await screen.wait(2_000);
    assert.ok(screen.has(FAILED));
    const stopped = reads();
    await screen.wait(30_000);
    assert.equal(reads(), stopped);
    await screen.press('다시 불러오기');
    await screen.wait(10_000);
    assert.ok(reads() >= stopped + 3);
    await screen.wait(22_000);
    const again = reads();
    await screen.wait(30_000);
    assert.equal(reads(), again);
    assert.ok(screen.has(FAILED));
  });
});

test('F4j: 빈 회차로 멈춘 뒤 「다시 불러오기」를 눌러도 일정이 올 때까지 안내와 버튼이 남는다', async () => {
  let ready = false;
  await openArrived((load) => (ready ? load() : { ...load(), installments: [] }), async (screen) => {
    assert.ok(await screen.until(() => screen.has(FAILED), 31_000));
    await screen.press('다시 불러오기');
    for (let i = 0; i < 200; i += 1) {
      assert.ok(screen.has(FAILED) && screen.canPress('다시 불러오기') && !screen.has('불러오는 중이에요'), `${i * 50}ms`);
      await screen.wait(50);
    }
    ready = true;
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 4_000));
    assert.ok(!screen.has(FAILED));
  });
});

test('F4j: 도착 시각만 오고 회차가 비어 있으면 다 읽은 것으로 보지 않고 다시 읽는다', async () => {
  let ready = false;
  await openArrived((load) => (ready ? load() : { ...load(), installments: [] }), async (screen) => {
    assert.ok(await screen.until(() => rows(screen).some((title) => /\d\d:\d\d 도착/.test(title)), 1_000));
    assert.ok(screen.has('불러오는 중이에요'));
    ready = true;
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 4_000));
  });
});

test('F4j: 받은 지 얼마 안 된 회차가 캐시에 있어도 열 때 새로 읽는다', async () => {
  const client = newClient();
  await openArrived((load) => load(), async (screen) => {
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 1_000));
    await screen.close();
  }, client);
  const key = contractKeys.installments(ids.waitArrived);
  const old = client.getQueryData<Installments>(key)!;
  client.setQueryData(key, { ...old, installments: old.installments.slice(0, 2) });
  await openArrived((load) => load(), async (screen, reads) => {
    assert.ok(screen.has('10만 원씩 2번'));
    assert.ok(await screen.until(() => screen.has('10만 원씩 3번'), 1_000));
    assert.equal(reads(), 1);
  }, client);
});

// ─── 차용증(s3) ───

test('s3 차용증: 서명 둘, 내려받기 꺼짐, 원문은 F4n. 뒤로는 s1, 안드로이드 뒤로도 같다', async () => {
  const { screen, client } = await open(ids.waiting);
  const openPaper = () => screen.run(() => (screen.parts('Row').find((row) => row.title === '차용증') as { onPress: () => void }).onPress());
  await openPaper();
  assert.deepEqual(rows(screen), ['L-20261119-0042', '박도윤 서명', '이하린 서명']);
  assert.equal(screen.parts('Row')[0].sub, '30만 원, 10만 원씩 3번 갚기');
  assert.equal(screen.canPress('내려받기'), false);
  await screen.back();
  assert.equal(bubble(screen), S1);
  await openPaper();
  await screen.run(() => assert.equal(pressHardwareBack(), true));
  assert.equal(bubble(screen), S1);
  assert.deepEqual(screen.navigations, []);
  await openPaper();
  await screen.press('원문 보기');
  assert.deepEqual(moved(screen), ['/contract/[id]/sign/document']);
  // 차용증을 보는 사이 도착해도 F4j 로 바뀐다
  await then(screen, client, ids.waiting, 'send');
  assert.ok(await screen.until(() => arrived(screen), 8_000));
});

// ─── 취소 ───

test('a1 을 두 번 눌러도 요청 한 번 → s2 → a2 로 거두면 s1. 거절됐다고 하지 않는다', async () => {
  const { screen, client } = await open(ids.waiting);
  await screen.press('취소 요청하기');
  assert.equal(sheetTitle(screen), '취소를 요청할까요?');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.equal(client.getMutationCache().findAll({ mutationKey: fundKeys.cancel(ids.waiting) }).length, 1);
  assert.ok(await screen.until(() => bubble(screen) === S2));
  await screen.press('취소 요청 거두기');
  assert.equal(sheetTitle(screen), '취소 요청을 거둘까요?');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen) === S1));
  await screen.wait(1_000);
  assert.equal(screen.sheet(), undefined);
});

test('거두기의 답을 잃었는데 요청이 사라졌으면 거절됐다고 하지 않는다. 서버가 막은 거두기면 상대의 거절을 알린다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  useDevState.setState({ cancelReplyLost: true });
  await screen.press('취소 요청 거두기');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen) === S1));
  await screen.wait(1_000);
  assert.equal(screen.sheet(), undefined);
  useDevState.setState({ cancelReplyLost: false });
  await askCancel(screen);
  assert.ok(await screen.until(() => bubble(screen) === S2));
  await screen.press('취소 요청 거두기');
  peer(ids.waitAsked, 'reject');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '도윤님이 취소를 거절했어요'));
  assert.equal(client.isMutating(), 0);
});

test('a5: 거절되면 한 번 알리고, 곧바로 온 상대 요청(a3)은 닫은 뒤에 뜬다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  peer(ids.waitAsked, 'reject');
  await then(screen, client, ids.waitAsked, 'ask');
  assert.ok(await screen.until(() => sheetTitle(screen) === '도윤님이 취소를 거절했어요'));
  await tapPrimary(screen);
  assert.equal(sheetTitle(screen), '도윤님이 취소하자고 해요');
});

test('a3 → a4 까지 확인해야 동의되고 합의 취소를 알린다. 닫으면 홈', async () => {
  const { screen } = await open(ids.waitReceived);
  assert.equal(sheetTitle(screen), '도윤님이 취소하자고 해요');
  await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
  assert.equal(screen.sheet(), undefined);
  await screen.press('취소 요청에 답하기');
  await screen.run(() => secondary(screen).onPress());
  assert.equal(sheetTitle(screen), '취소에 동의할까요?');
  assert.equal(stored(ids.waitReceived).status, 'CONCLUDED');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
  assert.ok(String(screen.sheet()?.body).includes('두 사람이 취소하기로'));
  await tapPrimary(screen);
  assert.deepEqual(moved(screen), ['/(tabs)/home']);
});

test('a4 를 연 사이 상대가 거두고 다시 요청하면 a3 부터 다시 묻는다. 거절하면 s1', async () => {
  const { screen, client } = await open(ids.waitReceived);
  await screen.run(() => secondary(screen).onPress());
  peer(ids.waitReceived, 'withdraw');
  await then(screen, client, ids.waitReceived, 'ask');
  assert.ok(await screen.until(() => sheetTitle(screen) === '도윤님이 취소하자고 해요'));
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen) === S1 && screen.sheet() === undefined));
});

test('a6: 취소 요청이 이미 시작된 송금에 막히면 보내는 중으로, 도착하면 취소가 안 됐다고 알린다', async () => {
  const { screen, client } = await open(ids.waiting);
  await screen.press('취소 요청하기');
  peer(ids.waiting, 'send');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen) === SENDING));
  assert.ok(toasts().includes('취소 요청을 보내지 못했어요'));
  assert.equal(screen.sheet(), undefined);
  assert.ok(await screen.until(() => sheetTitle(screen) === '취소는 안 됐어요', 8_000));
  assert.ok(arrived(screen));
  await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
  assert.equal(screen.sheet(), undefined);
  assert.ok(arrived(screen));
  assert.equal(client.isMutating(), 0);
});

test('막혔던 송금이 되돌아온 뒤 다음 송금이 도착하면 옛 취소 실패를 알리지 않는다', async () => {
  const { screen, client } = await open(ids.waiting);
  await screen.press('취소 요청하기');
  peer(ids.waiting, 'send');
  await tapPrimary(screen);
  assert.ok(await screen.until(() => bubble(screen) === SENDING, 1_000));
  await then(screen, client, ids.waiting, 'return');
  assert.ok(await screen.until(() => bubble(screen) === S1));
  await then(screen, client, ids.waiting, 'send');
  assert.ok(await screen.until(() => arrived(screen), 8_000));
  assert.equal(screen.sheet(), undefined);
});

test('취소 요청 뒤 약속을 못 읽으면 취소 버튼을 잠그고 「다시 불러오기」. 정말 실패했으면 알린다', async () => {
  const { screen } = await open(ids.waiting);
  await swapped('requestCancel', () => { throw { code: 'INTERNAL_ERROR', status: 500, message: '' }; }, async () => {
    await askCancel(screen);
    assert.ok(await screen.until(() => toasts().includes('취소 요청을 보내지 못했어요')));
  });
  await screen.press('취소 요청하기');
  await screen.run(() => useDevState.setState({ networkError: true }));
  await tapPrimary(screen);
  assert.ok(await screen.until(() => sheetTitle(screen) === '불러오지 못했어요'));
  assert.equal(screen.canPress('취소 요청하기'), false);
  await screen.run(() => useDevState.setState({ networkError: false }));
  await tapPrimary(screen);
  assert.ok(await screen.until(() => screen.sheet() === undefined && screen.canPress('취소 요청하기')));
});

// ─── 24시간, 가려진 화면 ───

test('a9: 24시간이 지나 자동 취소되면 까닭을 알린다. 기한이 지나도 서버가 취소하기 전에는 취소됐다고 하지 않는다', async () => {
  const { screen, client } = await open(ids.waiting);
  const key = contractKeys.detail(ids.waiting);
  await screen.run(() => client.setQueryData(key, (old: object) => ({ ...old, disburseDueAt: new Date(Date.now() - 1_000).toISOString() })));
  assert.ok(await screen.until(() => rows(screen).includes('보낼 시간이 지났어요'), 500));
  assert.equal(screen.sheet(), undefined);
  await then(screen, client, ids.waiting, 'expire');
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
  assert.ok(String(screen.sheet()?.body).includes('24시간 안에 돈을 보내지 않아'));
});

test('차용증 보기에 가려진 동안에는 알림창을 띄우지 않고, 돌아오면 그때 상태로 알린다', async () => {
  const { screen, client } = await open(ids.waitAsked);
  await screen.run(() => setFocused(false));
  await then(screen, client, ids.waitAsked, 'reject');
  await screen.wait(500);
  assert.equal(screen.sheet(), undefined);
  await then(screen, client, ids.waitAsked, 'expire');
  await screen.wait(500);
  assert.equal(screen.sheet(), undefined);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속이 취소됐어요'));
});
