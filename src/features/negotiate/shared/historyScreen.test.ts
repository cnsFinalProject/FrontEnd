// 협상 기록 F3e 를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 글과 줄 규칙은 hooks/historyView.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Contract } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';

/** 목업 모듈. 함수를 바꿔 끼우면 화면도 바뀐 것을 부른다 */
const mock = real<{ -readonly [K in keyof typeof NegotiateMock]: (typeof NegotiateMock)[K] }>('api/mock/fixtures/negotiate');
const { NEGOTIATE_SEED_IDS: SEED, resetNegotiateMock, getOfferHistory, getNegotiateContract } = mock;
const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys, getContract } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
}>('api/contract');

const { negotiateKeys } = real<{ negotiateKeys: { history: (id: number) => readonly unknown[] } }>('api/negotiate');

const ROUTE = { path: 'features/negotiate/shared/F3eHistory', name: 'F3eHistory' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

test.beforeEach(() => resetNegotiateMock());
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false });
  query.onlineManager.setOnline(true);
  mock.getOfferHistory = getOfferHistory;
  mock.getNegotiateContract = getNegotiateContract;
});

test('끝난 협상: 기록과 마지막 조건, 「홈으로」는 두 번 눌러도 한 번', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(screen.has('불러오는 중이에요'));
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  for (const text of ['1차 제안', '2차 역제안', '협상이 끝났어요', '합의 안 됨', '바뀜']) assert.ok(screen.has(text), text);
  // 끝난 이유는 적지 않는다
  assert.equal(screen.has('거절'), false);
  await screen.press('홈으로');
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('맺은 약속: 「차용증으로 돌아가기」는 열었던 화면으로', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordAgreed }, newClient());
  assert.ok(await screen.until(() => screen.has('합의한 조건')));
  assert.ok(screen.has('이하린님이 합의했어요'));
  assert.equal(screen.has('지워져요'), false);
  await screen.press('차용증으로 돌아가기');
  assert.deepEqual(screen.navigations, [{ how: 'back' }]);
});

test('상대가 거둔 제안은 그리지 않는다', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.has('거둔 역제안')));
  assert.equal(screen.has('3차'), false);
  assert.equal(screen.has('월급날'), false);
});

test('a1: 지우는 날이 지났으면 기록을 부르지 않고 알림창만 띄운다', async () => {
  const client = newClient();
  const screen = await openScreen(ROUTE, { contractId: SEED.recordPurged }, client);
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.equal(screen.sheet()?.title, '협상 기록이 지워졌어요');
  const reads = client.getQueryCache().findAll({ queryKey: ['negotiate'] });
  assert.ok(reads.every((item) => item.state.dataUpdatedAt === 0 && item.state.fetchStatus === 'idle'));
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('못 읽으면 「다시 불러오기」, 다시 읽으면 이어진다', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByMe }, newClient());
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
});

test('상세는 읽었는데 기록만 못 읽어도 「다시 불러오기」로 기록을 읽는다', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByMe;
  client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
});

test('오프라인이어도 불러오는 중에 멈추지 않는다', async () => {
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByMe }, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
});

test('아직 협상 중인 약속의 주소면 협상 화면으로 한 번만 보낸다', async () => {
  const contractId = SEED.borrowerCountered;
  const screen = await openScreen(ROUTE, { contractId }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(400);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(contractId) } } }]);
});

test('캐시에 협상 중으로 남아 있어도 다시 읽어 끝났으면 다른 화면으로 보내지 않는다', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByPeer;
  const ended = await getContract(contractId);
  client.setQueryData(contractKeys.detail(contractId), { ...ended, status: 'NEGOTIATING', endReason: null });
  await client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  assert.deepEqual(screen.navigations, []);
});

test('그 다시 읽기가 실패해도 옛 상태로 보내지 않고 「불러오지 못했어요」', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByPeer;
  client.setQueryData(contractKeys.detail(contractId), { ...(await getContract(contractId)), status: 'NEGOTIATING', endReason: null });
  await client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  assert.deepEqual(screen.navigations, []);
});

test('없는 약속', async () => {
  const screen = await openScreen(ROUTE, { contractId: 999_999 }, newClient());
  assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
  assert.ok(screen.canPress('홈으로'));
});

test('방금 읽은 캐시가 협상 중이어도 이 화면에서 한 번 읽은 뒤에만 보낸다', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByPeer;
  // 30초 안에 읽은 새 캐시(무효화되지 않음). 그사이 상대가 거절해 끝났다
  client.setQueryData(contractKeys.detail(contractId), { ...(await getContract(contractId)), status: 'NEGOTIATING', endReason: null });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.deepEqual(screen.navigations, []);
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  assert.deepEqual(screen.navigations, []);
});

test('합의돼 서명 중인 약속의 주소면 서명 화면으로', async () => {
  const contractId = SEED.lenderFirstOffer;
  const flags = real<typeof DevState>('store/devState').getDevFlags();
  const now = mock.getNegotiateContract(contractId, flags);
  assert.ok(now?.latestOffer);
  mock.agree(contractId, { version: now.version, offerId: now.latestOffer.offerId }, flags);
  const screen = await openScreen(ROUTE, { contractId }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/sign', params: { id: String(contractId) } } }]);
});

test('당사자가 아니면(NOT_PARTY) 상세에서든 기록에서든 「약속을 찾을 수 없어요」', async () => {
  const notParty = () => {
    throw { code: 'NOT_PARTY', message: '', status: 403 };
  };
  mock.getOfferHistory = notParty;
  const byHistory = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await byHistory.until(() => byHistory.has('약속을 찾을 수 없어요')));
  await closeScreens();
  mock.getNegotiateContract = notParty;
  const byDetail = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await byDetail.until(() => byDetail.has('약속을 찾을 수 없어요')));
});

test('주소의 번호가 잘못되면(undefined) 바로 「약속을 찾을 수 없어요」', async () => {
  const screen = await openScreen(ROUTE, { contractId: undefined }, newClient());
  assert.ok(screen.has('약속을 찾을 수 없어요'));
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
});

test('주소로 바로 열어 돌아갈 화면이 없으면 뒤로 = 협상 종료, 맺은 약속은 약속 상세', async () => {
  for (const [contractId, pathname, text] of [
    [SEED.endedRejectedByPeer, '/contract/[id]/negotiate', '마지막 조건'],
    [SEED.recordAgreed, '/contract/[id]', '합의한 조건'],
  ] as const) {
    setCanGoBack(false);
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has(text)));
    await screen.back();
    assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname, params: { id: String(contractId) } } }]);
    await closeScreens();
  }
});

/** 기록을 몇 번 불렀는지 센다 */
function countReads() {
  const count = { reads: 0 };
  mock.getOfferHistory = (...args) => {
    count.reads += 1;
    return getOfferHistory(...args);
  };
  return count;
}

test('협상 중에 읽어 둔 기록은 쓰지 않고 새로 읽는다', async () => {
  const client = newClient();
  const contractId = SEED.recordAgreed;
  // 협상 화면(useOfferHistory)이 마지막 제안 2번을 보낸 때 읽어 둔 기록. 합의가 빠져 있다
  const before = getOfferHistory(contractId, real<typeof DevState>('store/devState').getDevFlags());
  const open = before.items.map((item) => (item.status === 'ACCEPTED' ? { ...item, status: 'PROPOSED', respondedAt: null } : item));
  for (const latestOfferId of [2, null]) client.setQueryData([...negotiateKeys.history(contractId), latestOfferId], { items: open, finalTerms: null });
  const count = countReads();
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('이하린님이 합의했어요')));
  assert.equal(count.reads, 1);
});

test('맺은 약속을 열어 둔 채 상태가 바뀌어도 기록을 다시 부르거나 불러오는 중으로 바뀌지 않는다', async () => {
  const client = newClient();
  const contractId = SEED.recordAgreed;
  const count = countReads();
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.has('합의한 조건')));
  for (const status of ['DISBURSING', 'REPAYING', 'COMPLETED'] as const) {
    await screen.run(() => client.setQueryData<Contract>(contractKeys.detail(contractId), (detail) => detail && { ...detail, status }));
    await screen.wait(50);
    assert.ok(screen.has('합의한 조건'), status);
    assert.equal(screen.has('불러오는 중이에요'), false, status);
  }
  await screen.wait(400);
  assert.equal(count.reads, 1);
});

test('상세는 읽혔고 기록에서 인터넷이 끊겨도 멈추지 않고 「다시 불러오기」', async () => {
  const client = newClient();
  const contractId = SEED.endedRejectedByMe;
  client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
});

test('대화 판: 이전 값, 바뀜, 회차 금액, 마지막 조건의 회차 줄', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordUneven }, newClient());
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  const texts = screen.parts('Text').map((part) => part.children);
  // 1회차와 2회차 금액만 바뀌었다(3회차 10만 원은 그대로)
  for (const text of ['30만 원', '10만 원씩', '3번, 회차마다 달라요', '1회차 10만 원, 2회차 10만 원', '3회차 10만 원', '3회차', '4월 30일', '10만 원']) {
    assert.ok(texts.includes(text), text);
  }
  assert.equal(texts.filter((text) => text === '바뀜').length, 4);
  const labels = screen.parts('View').map((part) => part.accessibilityLabel);
  assert.ok(labels.includes('빌릴 돈, 20만 원, 이전 30만 원에서 바뀜'));
  assert.ok(labels.includes('3회차, 4월 30일, 10만 원'));
});

test('대화 판: 내가 거둔 제안은 표 대신 요약과 안내', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.has('거둔 역제안')));
  const texts = screen.parts('Text').map((part) => part.children);
  assert.ok(texts.includes('30만 원, 2월 28일까지 2번'));
  assert.ok(texts.includes('보냈다가 거뒀어요. 하린님에게는 보이지 않아요'));
  assert.equal(texts.filter((text) => text === '나눠 갚기').length, 2);
});

test('보내기 전 읽기가 실패하면 저절로 되풀이해 읽지 않고, 「다시 불러오기」를 눌러야 읽는다', async () => {
  const client = newClient();
  const contractId = SEED.borrowerCountered;
  client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
  let reads = 0;
  mock.getNegotiateContract = () => {
    reads += 1;
    throw { code: 'INTERNAL_ERROR', message: '', status: 500 };
  };
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
  await screen.wait(1_500);
  assert.equal(reads, 1);
  assert.deepEqual(screen.navigations, []);
  await screen.press('다시 불러오기');
  await screen.wait(1_000);
  assert.equal(reads, 2);
});

/** 지우는 때가 지금부터 ms 뒤인 끝난 협상 */
function purgeIn(ms: number) {
  const offersPurgeAt = new Date(Date.now() + ms).toISOString();
  mock.getNegotiateContract = (...args) => {
    const detail = getNegotiateContract(...args);
    return detail && { ...detail, offersPurgeAt };
  };
}

test('상세를 읽는 사이 지우는 때가 지나면 기록을 부르지 않고 a1', async () => {
  const count = countReads();
  // 목업 응답은 300ms 뒤에 온다
  purgeIn(100);
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await screen.until(() => screen.sheet() !== undefined));
  assert.equal(screen.sheet()?.title, '협상 기록이 지워졌어요');
  assert.equal(count.reads, 0);
});

/** 화면이 거는 1분짜리 시계 확인을 모아 둔다. 실제로 기다리지 않고 시계를 옮긴 뒤 직접 부른다 */
function holdPurgeTimer() {
  const [start, now] = [globalThis.setTimeout, Date.now];
  const held: (() => void)[] = [];
  globalThis.setTimeout = ((run: () => void, ms?: number) => {
    if (ms === 60_000) held.push(run);
    return start(run, ms);
  }) as typeof setTimeout;
  return {
    held,
    skip: (ms: number) => {
      Date.now = () => now() + ms;
    },
    restore: () => {
      globalThis.setTimeout = start;
      Date.now = now;
    },
  };
}

test('화면을 열어 둔 채 지우는 때가 지나면 보이던 기록을 치우고 a1', async () => {
  const timer = holdPurgeTimer();
  try {
    purgeIn(60 * 60_000);
    const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
    assert.ok(await screen.until(() => screen.has('마지막 조건')));
    assert.equal(screen.sheet(), undefined);
    assert.equal(timer.held.length, 1);
    // 아직 남았으면 그대로 두고 다시 기다린다
    timer.skip(30 * 60_000);
    await screen.run(timer.held[0]);
    assert.ok(screen.has('마지막 조건'));
    assert.equal(timer.held.length, 2);
    timer.skip(61 * 60_000);
    await screen.run(timer.held[1]);
    assert.equal(screen.sheet()?.title, '협상 기록이 지워졌어요');
    assert.equal(screen.has('마지막 조건'), false);
    assert.equal(screen.has('1차 제안'), false);
  } finally {
    timer.restore();
  }
});

test('지우는 날을 읽을 수 없으면 기록을 그대로 보이고, 시계를 되풀이해 보지 않는다', async () => {
  mock.getNegotiateContract = (...args) => {
    const detail = getNegotiateContract(...args);
    return detail && { ...detail, offersPurgeAt: '지난 달' };
  };
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  let zeros = 0;
  const start = globalThis.setTimeout;
  globalThis.setTimeout = ((run: () => void, ms?: number) => {
    if (!ms) zeros += 1;
    return start(run, ms);
  }) as typeof setTimeout;
  try {
    // 50ms 씩 스무 번 다시 그릴 틈을 준다
    await screen.until(() => false, 1_000);
  } finally {
    globalThis.setTimeout = start;
  }
  assert.ok(zeros < 5, `0ms 타이머 ${zeros}번`);
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.has('지워져요'), false);
});

test('지우는 때가 30일 남았으면 바로 지워진 것으로 보지 않는다', async () => {
  purgeIn(30 * 24 * 60 * 60_000);
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await screen.until(() => screen.has('마지막 조건')));
  await screen.wait(500);
  assert.equal(screen.sheet(), undefined);
});

test('내가 거둔 제안에도 보낸 말이 보인다', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.recordOnlyWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.has('거둔 제안')));
  assert.ok(screen.has('보낸 말'));
  assert.ok(screen.has('4월 말까지 3번에 나눠 갚을게요'));
});

test('홈의 상환 중 약속(1043, 1044)도 기록이 열린다', async () => {
  for (const contractId of [1043, 1044]) {
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has('합의한 조건')), String(contractId));
    await closeScreens();
  }
});
