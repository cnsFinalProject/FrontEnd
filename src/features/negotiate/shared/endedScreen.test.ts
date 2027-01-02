// 협상 종료(F3c, F3d, F3f)와 역제안 거둠(F3f s3)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 글 고르기 표는 hooks/endedView.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Contract } from '../../../types/index.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setCanGoBack, setFocused, setSearchParams } from '../../connect/shared/testing/renderScreen.ts';

const mock = real<{ -readonly [K in keyof typeof NegotiateMock]: (typeof NegotiateMock)[K] }>('api/mock/fixtures/negotiate');
const { NEGOTIATE_SEED_IDS: SEED, resetNegotiateMock, getNegotiateContract, simulateNegotiatePeer, withdrawOffer } = mock;
const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

const ROUTE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
const header = (screen: Screen) => screen.parts('BubbleHeader')[0] as { title: string; foot?: string | null; lead: { text: string; name?: string } };
const rows = (screen: Screen) => screen.parts('Row').map((row) => row.title);
const step = (screen: Screen) => screen.parts('StepProgress')[0].current;

/** 목업 상세 일부를 바꿔 준다 */
function patchDetail(patch: Partial<Contract>) {
  mock.getNegotiateContract = (...args) => {
    const detail = getNegotiateContract(...args);
    return detail ? { ...detail, ...patch } : detail;
  };
}

test.beforeEach(() => resetNegotiateMock());
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false, counterUsedUp: false });
  mock.getNegotiateContract = getNegotiateContract;
  mock.withdrawOffer = withdrawOffer;
});

test('F3f 이유별: 번호마다 머리, 이유 타일, 진행바', async () => {
  const cases: [number, string, string[], number][] = [
    [SEED.endedExpiredPeerTurn, '24시간이 지나\n협상이 끝났어요', ['24시간 동안 답이 없었어요'], 1],
    [SEED.endedRejectedByPeer, '협상이\n끝났어요', ['하린님이 거절했어요'], 1],
    [SEED.endedPeerDeniedByPeer, '협상이\n끝났어요', ['하린님이 연결을 끊었어요'], 1],
    [SEED.endedPeerDeniedByMe, '협상을\n끝냈어요', ['모르는 사람이라고 끊었어요'], 1],
    [SEED.endedQuitByMe, '서명 전에\n그만뒀어요', ['서명 전에 내가 그만뒀어요'], 2],
  ];
  for (const [contractId, title, reason, current] of cases) {
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has('마지막 조건 보기')), title);
    assert.equal(header(screen).title, title);
    assert.match(String(header(screen).foot), /에 끝났어요$/);
    assert.deepEqual(rows(screen), reason);
    assert.equal(step(screen), current);
    await screen.close();
  }
});

test('서버가 옛 끝난 이유 COUNTER_LIMIT 을 줘도 멈추지 않고, 깨졌다는 말 없이 협상 종료를 그린다', async () => {
  patchDetail({ endReason: 'COUNTER_LIMIT', endedByRole: null });
  const screen = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, newClient());
  assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
  assert.equal(header(screen).title, '하린님과의 협상이\n끝났어요');
  assert.deepEqual(rows(screen), []);
  assert.equal(screen.has('깨졌'), false);
  assert.ok(screen.canPress('홈으로'));
});

/** 화면에 보이는 것 전부: 글, 접근성 글, 버튼과 상태, 머리, 진행바, 알림창(모양과 함수만 뺌) */
const PARTS = ['Page', 'StepProgress', 'BubbleHeader', 'StepCard', 'Card', 'Row', 'View', 'Text', 'Pressable', 'Button', 'Sheet', 'NoticeBar', 'CheckMark', 'ClockMark'];
const HIDDEN_PROPS = new Set(['style', 'size', 'color', 'progress', 'footer', 'icon']);
function everything(screen: Screen) {
  const plain = (value: unknown): boolean =>
    ['string', 'number', 'boolean'].includes(typeof value) || value === null || (Array.isArray(value) ? value.every(plain) : typeof value === 'object' && !('$$typeof' in value));
  return PARTS.map((name) => [
    name,
    screen.parts(name).map((props) => Object.fromEntries(Object.entries(props).filter(([key, value]) => !HIDDEN_PROPS.has(key) && plain(value)))),
  ]);
}

test('상대가 서명 전에 끝낸 협상(그만둠, 안전 멈춤)은 글, 접근성 글, 버튼까지 같은 화면이고 이유가 없다', async () => {
  const DAY = 24 * 60 * 60_000;
  for (const myRole of ['LENDER', 'BORROWER'] as const) {
    for (const offersPurgeAt of [new Date(Date.now() + 30 * DAY).toISOString(), new Date(Date.now() - DAY).toISOString()]) {
      const seen: unknown[] = [];
      for (const endReason of ['QUIT', 'SAFETY_STOP'] as const) {
        patchDetail({ endReason, myRole, endedByRole: myRole === 'LENDER' ? 'BORROWER' : 'LENDER', endedAt: '2026-11-19T09:40:00Z', offersPurgeAt });
        const screen = await openScreen(ROUTE, { contractId: SEED.endedQuitByPeer }, newClient());
        assert.ok(await screen.until(() => screen.has('협상 기록')));
        assert.deepEqual(rows(screen), []);
        const all = everything(screen);
        const text = JSON.stringify(all);
        for (const shown of ['협상이 끝났어요', '차용증은 만들지 않았어요', '오간 돈은 없어요', '협상 기록', '홈으로']) assert.ok(text.includes(shown), shown);
        for (const clue of ['그만', '안전', '서명 전']) assert.equal(text.includes(clue), false, clue);
        seen.push(all);
        await screen.close();
      }
      assert.deepEqual(seen[0], seen[1]);
    }
  }
});

test('24시간 지남: 상대가 제안을 거둔 뒤, 내가 거둔 뒤, 첫 제안 전이면 누가 답하지 않았는지도 거뒀다는 것도 적지 않는다', async () => {
  const flags = useDevState.getState();
  const cases: [number, boolean][] = [
    [SEED.borrowerCountered, true],
    [SEED.lenderWithdrawn, false],
    [SEED.borrowerWithdrawn, false],
    [SEED.borrowerWrite, false],
  ];
  for (const [contractId, peerWithdraws] of cases) {
    getNegotiateContract(contractId, flags);
    if (peerWithdraws) simulateNegotiatePeer(contractId, 'withdraw', flags);
    simulateNegotiatePeer(contractId, 'expire', flags);
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
    assert.match(header(screen).lead.text, /^24시간 동안 답이 없어\n.+에 끝났어요$/);
    assert.deepEqual(rows(screen), []);
    const text = JSON.stringify(everything(screen));
    for (const clue of ['답하지 않', '거둔', '거뒀', '보낸']) assert.equal(text.includes(clue), false, clue);
    await screen.close();
  }
  // 상대가 제안한 채 내가 답하지 않았으면 그대로 F3c r3
  simulateNegotiatePeer(SEED.lenderFirstOffer, 'expire', flags);
  const mine = await openScreen(ROUTE, { contractId: SEED.lenderFirstOffer }, newClient());
  assert.ok(await mine.until(() => mine.has('마지막 조건 보기')));
  assert.match(header(mine).lead.text, /^24시간 동안 내가 답하지 않아/);
});

test('「마지막 조건 보기」와 「홈으로」는 두 번 눌러도 한 번', async () => {
  const contractId = SEED.endedRejectedByPeer;
  const screen = await openScreen(ROUTE, { contractId }, newClient());
  assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
  const link = screen.parts('Pressable').find((part) => part.accessibilityLabel === '마지막 조건 보기') as { onPress: () => void };
  await screen.run(link.onPress);
  await screen.run(link.onPress);
  assert.deepEqual(screen.navigations, [{ how: 'push', to: { pathname: '/contract/[id]/negotiate/history', params: { id: String(contractId) } } }]);
  await screen.close();
  const again = await openScreen(ROUTE, { contractId }, newClient());
  assert.ok(await again.until(() => again.canPress('홈으로')));
  await again.press('홈으로');
  await again.press('홈으로');
  assert.deepEqual(again.navigations, [HOME]);
});

// ─── 알림함에서 연 협상 종료의 뒤로(12.24 결정) ──────────────

/** F3c, F3d, F3f 하나씩 */
const ENDED_SEEDS = [SEED.endedRejectedByMe, SEED.endedQuitByPeer, SEED.endedRejectedByPeer];
const pressAppBarBack = (screen: Screen) => screen.run(() => (screen.parts('Page')[0] as { onBack: () => void }).onBack());
/** 안드로이드 뒤로 키. 화면이 맡지 않으면(기기 기본 동작) false */
async function pressAndroidBack(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}
async function openEnded(contractId: number, from?: 'inbox') {
  const screen = await openScreen(ROUTE, { contractId, from }, newClient(), 'android');
  assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
  return screen;
}

test('알림함에서 연 협상 종료: 앱바 뒤로와 안드로이드 뒤로는 쌓인 알림함, 바로 열었으면 알림함을 연다. 두 번 눌러도 한 번, 「홈으로」는 홈', async () => {
  for (const contractId of ENDED_SEEDS) {
    for (const stacked of [true, false]) {
      const expected = [stacked ? { how: 'back' } : { how: 'replace', to: '/(tabs)/inbox' }];
      for (const press of [pressAppBarBack, pressAndroidBack]) {
        setCanGoBack(stacked);
        const screen = await openEnded(contractId, 'inbox');
        await press(screen);
        assert.notEqual(await press(screen), false);
        assert.deepEqual(screen.navigations, expected, `${contractId} ${stacked} ${press.name}`);
        await closeScreens();
      }
    }
    const screen = await openEnded(contractId, 'inbox');
    await screen.press('홈으로');
    assert.deepEqual(screen.navigations, [HOME]);
    await closeScreens();
  }
});

test('알림함이 아닌 길로 연 협상 종료: 앱바 뒤로는 홈, 안드로이드 뒤로 키는 맡지 않는다', async () => {
  for (const contractId of ENDED_SEEDS) {
    const screen = await openEnded(contractId);
    assert.equal(await pressAndroidBack(screen), false);
    await pressAppBarBack(screen);
    assert.deepEqual(screen.navigations, [HOME]);
    await closeScreens();
  }
});

test('알림함에서 연 협상 종료에서 F3e 에 다녀와도 뒤로는 알림함. F3e 가 위에 있는 동안은 안드로이드 뒤로를 맡지 않는다', async () => {
  const screen = await openEnded(SEED.endedRejectedByPeer, 'inbox');
  const link = screen.parts('Pressable').find((part) => part.accessibilityLabel === '마지막 조건 보기') as { onPress: () => void };
  await screen.run(link.onPress);
  await screen.run(() => setFocused(false));
  assert.equal(await pressAndroidBack(screen), false);
  await screen.run(() => setFocused(true));
  assert.equal(await pressAndroidBack(screen), true);
  assert.deepEqual(screen.navigations.map(({ how }) => how), ['push', 'back']);
});

test('주소의 from 은 inbox 만 받는다(app/contract/[id]/negotiate)', async () => {
  const PAGE = { path: '../app/contract/[id]/negotiate/index', name: 'default' };
  for (const [from, to] of [['inbox', { how: 'back' }], ['abc', HOME], [undefined, HOME]] as const) {
    setSearchParams({ id: String(SEED.endedRejectedByPeer), from });
    const screen = await openScreen(PAGE, {}, newClient());
    assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
    await pressAppBarBack(screen);
    assert.deepEqual(screen.navigations, [to], String(from));
    await closeScreens();
  }
});

test('지우는 때가 지났으면 「약속과 협상 기록이 지워졌어요」이고 「마지막 조건 보기」와 보낸 역제안 줄이 없다. 이유는 남는다', async () => {
  patchDetail({ offersPurgeAt: new Date(Date.now() - 1_000).toISOString() });
  for (const [contractId, sub] of [
    [SEED.endedRejectedByPeer, undefined],
    [SEED.endedExpiredPeerTurn, undefined],
    [SEED.endedPeerDeniedByPeer, '협상 중에 끊으면 바로 끝나요'],
  ] as const) {
    const screen = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await screen.until(() => screen.has('약속과 협상 기록이 지워졌어요')));
    assert.equal(screen.has('마지막 조건 보기'), false);
    assert.equal(rows(screen).length, 1);
    assert.equal(screen.parts('Row')[0].sub, sub);
    assert.ok(screen.canPress('홈으로'));
    await screen.close();
  }
});

test('화면을 열어 둔 채 지우는 때가 되면 바로 바뀐다', async (t) => {
  // 화면 시계(setTimeout, setInterval)와 Date 를 흉내 낸다
  t.mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });
  const client = newClient();
  client.setQueryData(contractKeys.detail(SEED.endedRejectedByPeer), getNegotiateContractNow(1_000));
  const open = await openScreen(ROUTE, { contractId: SEED.endedRejectedByPeer }, client);
  assert.ok(open.has('마지막 조건 보기'));
  assert.match(String(open.parts('Row')[0].sub), /에 보낸 역제안$/);
  await open.run(() => t.mock.timers.tick(999));
  assert.ok(open.has('마지막 조건 보기'));
  await open.run(() => t.mock.timers.tick(2));
  assert.ok(open.has('약속과 협상 기록이 지워졌어요'));
  assert.equal(open.has('마지막 조건 보기'), false);
  assert.equal(open.parts('Row')[0].sub, undefined);
  await open.close();
  t.mock.timers.reset();
});

/** 지우는 때가 ms 뒤인 끝난 협상 상세 */
function getNegotiateContractNow(ms: number) {
  const detail = getNegotiateContract(SEED.endedRejectedByPeer, useDevState.getState());
  return { ...detail, offersPurgeAt: new Date(Date.now() + ms).toISOString() };
}

test('답을 기다리는 중 상대가 거절하면 a8 → 「끝난 이유 보기」 → F3f', async () => {
  const contractId = SEED.lenderFirstOffer;
  const flags = useDevState.getState();
  const before = getNegotiateContract(contractId, flags) as Contract;
  const terms = before.latestOffer?.terms;
  assert.ok(terms);
  mock.sendOffer(contractId, { version: before.version, ...terms }, flags);
  const client = newClient();
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.canPress('보낸 역제안 거두기')));
  simulateNegotiatePeer(contractId, 'reject', flags);
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.detail(contractId) }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(screen.has('마지막 조건 보기'), false);
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => screen.has('마지막 조건 보기')));
  assert.equal(screen.sheet(), undefined);
  assert.equal(header(screen).lead.text, '님이 거절했어요');
  assert.match(String(screen.parts('Row')[0].sub), /에 보낸 역제안$/);
});

test('F3f s3: 못 읽은 채 돌아오면 첫 다시 읽기가 끝날 때까지 「역제안 다시 쓰기」를 잠근다', async () => {
  const contractId = SEED.lenderWithdrawn;
  const client = newClient();
  client.setQueryData(contractKeys.detail(contractId), getNegotiateContract(contractId, useDevState.getState()));
  await client.invalidateQueries({ queryKey: contractKeys.detail(contractId) });
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(screen.button('역제안 다시 쓰기'));
  assert.equal(screen.canPress('역제안 다시 쓰기'), false);
  assert.ok(screen.canPress('홈으로'));
  assert.ok(await screen.until(() => screen.canPress('역제안 다시 쓰기')));
});

test('F3f s3: 역제안을 거둔 뒤 다시 내 차례, 「역제안 다시 쓰기」를 눌러야 쓰기 칸, 뒤로는 다시 s3', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.lenderWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.canPress('역제안 다시 쓰기')));
  assert.equal(header(screen).title, '다시\n내 차례예요');
  assert.deepEqual(rows(screen), ['거둔 역제안은 하린님이 볼 수 없어요', '역제안 5번 남았어요']);
  assert.equal(screen.button('역제안 보내기'), undefined);
  assert.equal(screen.holdsBack(), false);
  await screen.press('역제안 다시 쓰기');
  assert.ok(screen.canPress('역제안 보내기'));
  assert.equal(screen.holdsBack(), true);
  await screen.back();
  assert.ok(screen.canPress('역제안 다시 쓰기'));
  await screen.press('홈으로');
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [HOME]);
});

test('F3f s3: 첫 제안을 거둔 빌리는 사람은 「제안」이고 남은 역제안 줄이 없다', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.borrowerWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.canPress('제안 다시 쓰기')));
  assert.deepEqual(rows(screen), ['거둔 제안은 도윤님이 볼 수 없어요']);
  await screen.press('제안 다시 쓰기');
  assert.ok(screen.canPress('제안 보내기'));
  // F3a 앱바 뒤로 = 다시 s3
  assert.equal(screen.holdsBack(), true);
  await screen.back();
  assert.ok(screen.canPress('제안 다시 쓰기'));
  assert.equal(screen.button('제안 보내기'), undefined);
  assert.deepEqual(screen.navigations, []);
});

test('F3f s3: 서버가 남은 역제안 수를 주지 않으면 그 줄만 숨긴다', async () => {
  patchDetail({ counterRemaining: null });
  const screen = await openScreen(ROUTE, { contractId: SEED.lenderWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.canPress('역제안 다시 쓰기')));
  assert.deepEqual(rows(screen), ['거둔 역제안은 하린님이 볼 수 없어요']);
});

test('머리 말풍선 셋째 줄(foot): 큰 문장 아래에 보이고, 없으면 그리지 않는다', async () => {
  const BUBBLE = { path: 'ui/BubbleHeader', name: 'BubbleHeader' };
  const texts = async (foot?: string | null) => {
    const screen = await openScreen(BUBBLE, { otter: 'comfort', title: '협상이 끝났어요', foot }, newClient());
    const found = screen.parts('Text').map((part) => part.children);
    await screen.close();
    return found;
  };
  assert.deepEqual(await texts('11월 19일 18:40에 끝났어요'), ['협상이 끝났어요', '11월 19일 18:40에 끝났어요']);
  assert.deepEqual(await texts(null), ['협상이 끝났어요']);
  assert.deepEqual(await texts(), ['협상이 끝났어요']);
});

test('거두기 → s3, 다시 써서 보내면 답 기다림, 또 거두면 쓰기 칸이 아니라 다시 s3', async () => {
  const screen = await openScreen(ROUTE, { contractId: SEED.lenderWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.canPress('역제안 다시 쓰기')));
  await screen.press('역제안 다시 쓰기');
  await screen.press('역제안 보내기');
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => screen.canPress('보낸 역제안 거두기')));
  await screen.press('보낸 역제안 거두기');
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await screen.until(() => screen.canPress('역제안 다시 쓰기')));
  assert.equal(screen.button('역제안 보내기'), undefined);
});

test('F3f s3: 역제안을 다 썼으면 s3 대신 막힌 쓰기 구역의 안내', async () => {
  useDevState.setState({ counterUsedUp: true });
  const screen = await openScreen(ROUTE, { contractId: SEED.lenderWithdrawn }, newClient());
  assert.ok(await screen.until(() => screen.has('역제안을 5번 다 써서')));
  assert.equal(screen.button('역제안 다시 쓰기'), undefined);
  assert.equal(screen.canPress('역제안 보내기'), false);
});
