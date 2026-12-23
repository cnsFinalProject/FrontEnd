// F4e(비대면 계약, 빌려주는 사람의 상대 서명 기다림과 체결)를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 서명 저장까지는 F4c 시험(shared/signSubmitScreen)이 본다. 여기서는 서명한 뒤 기다림, 취소, 체결과 그 사이 실패를 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type { ContractDetail } from '../../../types/index.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';
import { bubbleTitle, identityHost, type Screen, toVerify, VERIFY } from '../shared/testing/signing.ts';

const negotiateMock = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { changeStoredContract, ended, getNegotiateContract, resetNegotiateMock } = negotiateMock;
const { simulateSignPeer } = real<typeof SignMock>('api/mock/fixtures/sign');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const session = real<typeof Session>('lib/session');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const { remoteWait: id, remoteReady, signReady }: Record<string, number> = SIGN_SEED_IDS;
type Client = InstanceType<typeof query.QueryClient>;

let clients: Client[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
  clients.push(client);
  return client;
};
const sent = (client: Client) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).length;
const stored = (contractId = id) => getNegotiateContract(contractId, getDevFlags())!;
const change = (next: (detail: ContractDetail) => ContractDetail) => changeStoredContract(id, getDevFlags(), Date.now(), next);
const toastTexts = () => JSON.stringify(useToastStore.getState());
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void };
const secondary = (screen: Screen) => screen.sheet()?.secondary as { label: string; onPress: () => void };
const moved = (pathname: string, contractId = id) => ({ how: 'replace', to: { pathname, params: { id: String(contractId) } } });
const title = (screen: Screen) => screen.parts('Page')[0].title;
const waiting = (screen: Screen) => bubbleTitle(screen).includes('서명을 기다려요');
const rows = (screen: Screen) => screen.parts('Row').map((part) => [part.title, part.right]);

async function openWait(client = newClient(), contractId = id) {
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => waiting(screen)));
  return { screen, client };
}
/** 「약속 취소」 → a1 */
async function askCancel(screen: Screen) {
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 취소할까요?');
}
/** 약속 취소(API-CTR-19)가 서버에서 실패한 것처럼 */
async function withQuitFailure(error: { code: string; status: number }, run: () => Promise<void>) {
  const target = negotiateMock as { endNegotiation: unknown };
  const { endNegotiation } = target;
  target.endNegotiation = () => {
    throw { message: '', ...error };
  };
  try {
    await run();
  } finally {
    target.endNegotiation = endNegotiation;
  }
}

let hostStop: (() => void) | null = null;

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  hostStop?.();
  hostStop = null;
  useDevState.setState({ networkError: false });
});

// ─── s1 → s2 ───

test('비대면 계약에서 서명을 저장하면 F4e s1, 앱바는 「서명 진행」', async () => {
  hostStop = identityHost().stop;
  const screen = await openScreen(ROUTE, { contractId: remoteReady }, newClient());
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => waiting(screen)));
  assert.equal(title(screen), '서명 진행');
  assert.deepEqual(rows(screen), [['박도윤 서명', 'check'], ['이하린 서명', 'wait']]);
  assert.equal(screen.navigations.length, 0);
});

test('기다리는 중 상대가 서명하면 s2: 문서번호와 두 서명 시각, 열려 있던 a1 은 거두고, 보내러 가기 → fund', async () => {
  const { screen } = await openWait();
  await askCancel(screen);
  simulateSignPeer(id, 'sign', getDevFlags());
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요'), 8_000));
  assert.equal(title(screen), '서명 진행');
  assert.equal(screen.sheet(), undefined);
  assert.deepEqual(rows(screen), [['차용증', undefined], ['박도윤 서명', 'check'], ['이하린 서명', 'check']]);
  assert.equal(screen.parts('Row')[0].sub, 'L-20261119-0042');
  for (const row of screen.parts('Row').slice(1)) assert.match(String(row.sub), /^\d+월 \d+일 \d\d:\d\d:\d\d$/);
  assert.equal(screen.button('약속 취소'), undefined);
  assert.equal(screen.navigations.length, 0);
  await screen.press('30만 원 보내러 가기');
  assert.deepEqual(screen.navigations, [moved('/contract/[id]/fund')]);
});

test('상대가 먼저 서명한 비대면 계약은 내 서명으로 바로 s2', async () => {
  hostStop = identityHost().stop;
  simulateSignPeer(remoteReady, 'sign', getDevFlags());
  const screen = await openScreen(ROUTE, { contractId: remoteReady }, newClient());
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
  await screen.press('원문 보고 서명하기');
  assert.ok(await screen.until(() => screen.has('제1조 (차용일과 지급)')));
  await toVerify(screen);
  await screen.press(VERIFY);
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요')));
  assert.equal(title(screen), '서명 진행');
  assert.equal(screen.navigations.length, 0);
});

test('「홈에서 기다리기」와 앱바 뒤로는 홈. 다시 들어오면 기다림, 그사이 체결됐으면 약속 상세', async () => {
  const { screen, client } = await openWait();
  await screen.press('홈에서 기다리기');
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }, { how: 'dismissTo', to: '/(tabs)/home' }]);
  await screen.close();
  const back = await openWait(client);
  await back.screen.close();
  simulateSignPeer(id, 'sign', getDevFlags());
  const later = await openScreen(ROUTE, { contractId: id }, newClient());
  assert.ok(await later.until(() => later.navigations.length > 0));
  assert.deepEqual(later.navigations, [moved('/contract/[id]')]);
});

// ─── a1 약속 취소 ───

test('a1 은 두 번 눌러도 한 번만 보내고 협상 종료로. 「계속 기다리기」는 보내지 않는다', async () => {
  const { screen, client } = await openWait();
  await askCancel(screen);
  assert.equal(screen.sheet()?.body, '하린님이 서명하기 전이라 취소할 수 있어요.\n협상이 끝나고 먼저 한 서명은 효력이 없어요.\n차용증은 만들어지지 않아요.');
  assert.deepEqual([primary(screen).label, secondary(screen).label], ['약속 취소하기', '계속 기다리기']);
  await screen.run(secondary(screen).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(sent(client), 0);
  await askCancel(screen);
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual([stored().status, stored().endReason, stored().endedByRole], ['ENDED', 'QUIT', 'LENDER']);
  assert.deepEqual(screen.navigations, [moved('/contract/[id]/negotiate')]);
});

test('취소를 누르는 사이 상대가 서명했으면 취소되지 않고, 까닭을 알리며 s2', async () => {
  const { screen, client } = await openWait();
  await askCancel(screen);
  simulateSignPeer(id, 'sign', getDevFlags());
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요'), 3_000));
  assert.ok(await screen.until(() => toastTexts().includes('약속을 취소하지 못했어요')));
  assert.ok(toastTexts().includes('취소하기 전에 상대가 서명했어요'));
  assert.equal(stored().status, 'CONCLUDED');
  assert.equal(sent(client), 1);
  assert.equal(screen.navigations.length, 0);
});

test('취소가 503, 504 로 실패하면 저절로 다시 보내지 않고 알린 뒤 다시 누를 수 있다', async () => {
  for (const [error, text] of [
    [{ code: 'UPSTREAM_UNAVAILABLE', status: 503 }, null],
    [{ code: 'GATEWAY_TIMEOUT', status: 504 }, '응답을 받지 못했어요'],
  ] as const) {
    useToastStore.setState(useToastStore.getInitialState());
    const before = toastTexts();
    const { screen, client } = await openWait();
    await askCancel(screen);
    await withQuitFailure(error, async () => {
      await screen.run(primary(screen).onPress);
      assert.ok(await screen.until(() => (text ? toastTexts().includes(text) : toastTexts() !== before)), error.code);
    });
    // 안내가 뜬 바로 뒤에는 요청이 아직 끝나지 않아 잠겨 있을 수 있다
    assert.ok(await screen.until(() => screen.canPress('약속 취소')));
    assert.equal(screen.sheet(), undefined);
    assert.ok(waiting(screen));
    assert.equal(sent(client), 1);
    assert.equal(stored().status, 'SIGNING');
    await closeScreens();
  }
});

test('취소는 됐는데 응답만 잃었으면 다시 보내지 않고 협상 종료로', async () => {
  const { screen, client } = await openWait();
  await askCancel(screen);
  await withQuitFailure({ code: 'TIMEOUT', status: 0 }, async () => {
    change((detail) => ended(detail, 'QUIT', 'LENDER', new Date().toISOString()));
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => screen.navigations.length > 0));
  });
  assert.equal(sent(client), 1);
  assert.equal(screen.sheet(), undefined);
  assert.deepEqual(screen.navigations, [moved('/contract/[id]/negotiate')]);
});

test('취소 뒤 내용을 새로 못 읽으면 잠그고 「불러오지 못했어요」, 다시 읽으면 풀린다', async () => {
  const { screen } = await openWait();
  await askCancel(screen);
  useDevState.setState({ networkError: true });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  assert.equal(screen.canPress('약속 취소'), false);
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('약속 취소')));
  assert.ok(waiting(screen));
});

test('취소를 보내고 나갔다 돌아오면 결과를 읽을 때까지 다시 보낼 수 없다', async () => {
  const { screen, client } = await openWait();
  await askCancel(screen);
  await screen.run(primary(screen).onPress);
  await screen.close();
  const back = await openScreen(ROUTE, { contractId: id }, client);
  assert.equal(back.canPress('약속 취소'), false);
  assert.ok(await back.until(() => back.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual(back.navigations, [moved('/contract/[id]/negotiate')]);
});

// ─── 상대와 서버가 바꾼 것 ───

test('기다리는 중 상대가 취소했거나 기한이 지났으면 까닭 없이 알리고 협상 종료로. 요청은 막는다', async () => {
  for (const reason of ['QUIT', 'EXPIRED'] as const) {
    resetNegotiateMock();
    const { screen, client } = await openWait();
    await askCancel(screen);
    change((detail) => ended(detail, reason, reason === 'QUIT' ? 'BORROWER' : null, new Date().toISOString()));
    assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요', 8_000), reason);
    assert.equal(screen.sheets().filter((sheet) => sheet.visible).length, 1);
    assert.equal(screen.canPress('약속 취소'), false);
    await screen.run(primary(screen).onPress);
    assert.deepEqual(screen.navigations, [moved('/contract/[id]/negotiate')]);
    assert.equal(sent(client), 0);
    await closeScreens();
  }
});

test('상대가 합의를 풀면 내 서명도 무효라 알리고 협상 화면으로', async () => {
  const { screen } = await openWait();
  simulateSignPeer(id, 'reopen', getDevFlags());
  assert.ok(await screen.until(() => screen.navigations.length > 0, 8_000));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, [moved('/contract/[id]/negotiate')]);
});

test('기다리는 중 다시 읽기가 끊겨도 화면은 그대로이고, 이어지면 체결을 안다', async () => {
  const { screen, client } = await openWait();
  useDevState.setState({ networkError: true });
  assert.ok(await screen.until(() => client.getQueryState(contractKeys.detail(id))?.status === 'error', 8_000));
  assert.ok(waiting(screen));
  simulateSignPeer(id, 'sign', getDevFlags());
  useDevState.setState({ networkError: false });
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요'), 8_000));
});

test('취소를 보낸 뒤 계정이 바뀌면 늦게 온 응답을 다음 사람에게 남기지 않는다', async () => {
  const { screen, client } = await openWait();
  await askCancel(screen);
  simulateSignPeer(id, 'sign', getDevFlags());
  await screen.run(primary(screen).onPress);
  await screen.close();
  await screen.run(() => session.clearTokens());
  client.clear();
  await screen.wait(900);
  assert.equal(client.getQueryData(signKeys.unread(id)), undefined);
  assert.equal(client.getQueryData(contractKeys.detail(id)), undefined);
  assert.equal(toastTexts().includes('약속을 취소하지 못했어요'), false);
});

test('다른 계정이 이 주소를 열면(NOT_PARTY) 서명 줄 없이 「약속을 찾을 수 없어요」', async () => {
  const { screen, client } = await openWait();
  const detail = client.getQueryCache().find({ queryKey: contractKeys.detail(id), exact: true })!;
  await screen.run(() => detail.setState({ status: 'error', error: { code: 'NOT_PARTY', message: '', status: 403 } as unknown as Error, errorUpdatedAt: Date.now(), fetchStatus: 'idle' }));
  assert.ok(await screen.until(() => screen.has('약속을 찾을 수 없어요')));
  assert.equal(screen.parts('Row').length, 0);
});

test('대면 계약은 그대로 F4c: 앱바 「원문 읽고 서명」, 「약속을 그만둘까요?」, 늦은 취소 토스트 없음', async () => {
  changeStoredContract(signReady, getDevFlags(), Date.now(), (detail) => ({ ...detail, myAction: 'WAIT_PEER_SIGN', document: { version: 1, signatures: [{ role: 'LENDER', signedAt: new Date().toISOString() }] } }) as typeof detail);
  const { screen } = await openWait(newClient(), signReady);
  assert.equal(title(screen), '원문 읽고 서명');
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 그만둘까요?');
  simulateSignPeer(signReady, 'sign', getDevFlags());
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.has('차용증을 만들었어요')));
  assert.equal(toastTexts().includes('약속을 취소하지 못했어요'), false);
});
