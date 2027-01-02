// 원문 읽고 서명 화면(F4c 4.4.3(1/2, PR #75): 요약, 원문과 지문, 다시 협상. 4.4.3(2/2) 서명은 signSubmitScreen.test.ts)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 다시 협상(API-CTR-21)은 되돌릴 수 없어 몇 번 보내는지와 결과를 모를 때를, 원문은 지문이 같을 때만 종이를 보이는지를 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import type * as DocumentApi from '../../../api/document.ts';
import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as OriginalMock from '../../../api/mock/fixtures/original.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as OriginalStateModule from './hooks/originalState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';

const { downloadBytes, fetchOriginalBytes, throwIfAborted } = real<typeof DocumentApi>('api/document');
const { getNegotiateContract, resetNegotiateMock, simulateNegotiatePeer } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const signMock = real<typeof SignMock>('api/mock/fixtures/sign');
const { simulateSignPeer } = signMock;
const originalMock = real<{ -readonly [K in keyof typeof OriginalMock]: (typeof OriginalMock)[K] }>('api/mock/fixtures/original');
const { getOriginal } = originalMock;
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { apiError } = real<typeof Client>('api/client');
const { generatingAsNull, originalState } = real<typeof OriginalStateModule>('features/sign/shared/hooks/originalState');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const id: number = SIGN_SEED_IDS.signReady;
type Screen = Awaited<ReturnType<typeof openScreen>>;

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
const sent = (client: InstanceType<typeof query.QueryClient>) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).length;
const stored = () => getNegotiateContract(id, getDevFlags())!;
const toastTexts = () => JSON.stringify(useToastStore.getState());
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void };
const toNegotiate = [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } }];

async function open(client = newClient()) {
  const screen = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
  return { screen, client };
}

/** 「원문 보고 서명하기」로 원문을 펼친다 */
const openOriginal = (screen: Screen) => screen.press('원문 보고 서명하기');
const paperShown = (screen: Screen) => screen.has('제1조 (차용일과 지급)');

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  await closeScreens();
  originalMock.getOriginal = getOriginal;
  useDevState.setState({ networkError: false, originalGenerating: false, originalHashMismatch: false, originalFetchFail: false, reopenReplyLost: false, counterUsedUp: false });
});

test('안전 확인을 마쳤으면 요약부터: 금액, 회차, 두 버튼. 원문은 누르기 전에 펼치지 않는다', async () => {
  const { screen } = await open();
  assert.ok(screen.has('30만 원'));
  assert.ok(screen.has('1회차'));
  assert.ok(screen.has('10만 원'));
  assert.equal(screen.canPress('원문 보고 서명하기'), true);
  assert.equal(screen.canPress('고칠 곳이 있어요, 다시 협상'), true);
  assert.equal(paperShown(screen), false);
});

test('원문을 펼치면 앱이 계산한 지문이 서버와 같을 때 종이를 보인다. 서명 버튼은 서명하고 체크하기 전까지 꺼져 있다', async () => {
  const { screen } = await open();
  await openOriginal(screen);
  assert.ok(await screen.until(() => paperShown(screen)));
  assert.ok(screen.has('문서번호 L-20261119-0042'));
  assert.ok(screen.has('금 삼십만 원정 (₩300,000)'));
  assert.ok(screen.has('제2조 (변제 방법)'));
  assert.ok(screen.has('100,000원'));
  assert.ok(screen.has('계약일 두 사람 서명이 모두 끝난 날'));
  assert.ok(screen.has('내 서명 차례'));
  assert.equal(screen.canPress('인증하고 서명하기'), false);
});

test('서버 지문이 다르면 종이를 보이지 않고 「다시 받기」, 맞게 오면 종이', async () => {
  useDevState.setState({ originalHashMismatch: true });
  const { screen } = await open();
  await openOriginal(screen);
  assert.ok(await screen.until(() => screen.has('받은 원문이 서버 원문과 달라요')));
  assert.equal(paperShown(screen), false);
  // 확인되지 않은 요약은 흐리게(읽기 도구에도 알림)
  assert.ok(screen.parts('View').some((part) => typeof part.accessibilityHint === 'string' && part.accessibilityHint.includes('확인되지 않은 요약')));
  useDevState.setState({ originalHashMismatch: false });
  await screen.press('다시 받기');
  assert.ok(await screen.until(() => paperShown(screen)));
});

test('지문이 다를 때 안내: 역제안이 남았거나 모르면 다시 협상, 다 썼으면 막힌 다시 협상 대신 약속 취소', async () => {
  const REOPEN = '계속 다르면 다시 협상해 주세요';
  const CANCEL = '계속 다르면 약속을 취소하고 새로 맺어 주세요';
  useDevState.setState({ originalHashMismatch: true });
  for (const used of [false, true]) {
    useDevState.setState({ counterUsedUp: used });
    const { screen } = await open();
    await openOriginal(screen);
    assert.ok(await screen.until(() => screen.has('받은 원문이 서버 원문과 달라요')));
    assert.deepEqual([screen.has(REOPEN), screen.has(CANCEL)], [!used, used]);
    assert.equal(screen.canPress('고칠 곳이 있어요, 다시 협상'), !used);
    // 안내한 길이 실제로 있다
    assert.equal(screen.canPress('약속 취소'), true);
    await closeScreens();
  }
});

test('원문을 만드는 중이면 안내하고, 다 만들면 다시 읽어 보인다', async () => {
  useDevState.setState({ originalGenerating: true });
  const { screen } = await open();
  await openOriginal(screen);
  assert.ok(await screen.until(() => screen.has('원문을 만들고 있어요')));
  useDevState.setState({ originalGenerating: false });
  assert.ok(await screen.until(() => paperShown(screen), 6_000));
});

test('만드는 중에 볼 수 없게 되면(403, 404) 「만들고 있어요」에 머물지 않고 「다시 받기」, 저절로 다시 읽지 않는다', async () => {
  for (const [code, status] of [['NOT_PARTY', 403], ['DOCUMENT_NOT_FOUND', 404]] as const) {
    useDevState.setState({ originalGenerating: true });
    const { screen } = await open();
    await openOriginal(screen);
    assert.ok(await screen.until(() => screen.has('원문을 만들고 있어요')));
    let reads = 0;
    originalMock.getOriginal = () => {
      reads += 1;
      throw apiError(code, '', status);
    };
    assert.ok(await screen.until(() => screen.has('원문을 받지 못했어요'), 6_000), code);
    assert.equal(screen.has('원문을 만들고 있어요'), false);
    const seen = reads;
    await screen.wait(3_600);
    assert.equal(reads, seen);
    originalMock.getOriginal = getOriginal;
    useDevState.setState({ originalGenerating: false });
    await screen.press('다시 받기');
    assert.ok(await screen.until(() => paperShown(screen)));
    await closeScreens();
  }
});

test('만드는 중에 연결이 잠깐 끊긴 것은 「만들고 있어요」 그대로 두고 계속 다시 읽는다', async () => {
  useDevState.setState({ originalGenerating: true });
  const { screen } = await open();
  await openOriginal(screen);
  assert.ok(await screen.until(() => screen.has('원문을 만들고 있어요')));
  let reads = 0;
  originalMock.getOriginal = () => {
    reads += 1;
    throw apiError('NETWORK_ERROR', '', 0);
  };
  assert.ok(await screen.until(() => reads > 0, 6_000));
  await screen.wait(50);
  assert.ok(screen.has('원문을 만들고 있어요'));
  assert.equal(screen.has('원문을 받지 못했어요'), false);
  originalMock.getOriginal = getOriginal;
  useDevState.setState({ originalGenerating: false });
  assert.ok(await screen.until(() => paperShown(screen), 6_000));
});

test('409 DOCUMENT_GENERATING 으로 와도 다시 읽는 사이 「불러오는 중」으로 돌아가지 않는다(TanStack 이 받은 값 없는 다시 읽기에서 오류를 비움)', async () => {
  const client = newClient();
  const generating409 = () => Promise.reject({ code: 'DOCUMENT_GENERATING', message: '원문을 만들고 있어요.', status: 409 });
  /** 같은 질의를 세 번 읽으며 그때마다의 원문 자리 상태 */
  const kinds = async (queryFn: () => Promise<unknown>) => {
    const queryKey = ['test-original', Math.random()];
    const observer = new query.QueryObserver(client, { queryKey, queryFn, retry: false });
    const seen: string[] = [];
    const unsubscribe = observer.subscribe((result) => {
      const kind = originalState({ original: result.data as never, originalFailed: result.isError, computed: undefined, hashFailed: false }).kind;
      if (seen.at(-1) !== kind) seen.push(kind);
    });
    await new Promise((resolve) => setTimeout(resolve, 20));
    for (let i = 0; i < 2; i += 1) await observer.refetch();
    unsubscribe();
    observer.destroy();
    return seen;
  };
  // 오류로 두면(고치기 전) 다시 읽을 때마다 불러오는 중 → 실패로 번갈아 바뀐다
  assert.deepEqual(await kinds(generating409), ['loading', 'failed', 'loading', 'failed', 'loading', 'failed']);
  // 「만드는 중」 값으로 받으면 처음 한 번 뒤로는 그대로
  assert.deepEqual(await kinds(() => generating409().catch(generatingAsNull)), ['loading', 'generating']);
  client.clear();
});

test('원문 PDF 를 받지 못하면 종이 대신 「다시 받기」, 받으면 종이. 요약은 그대로', async () => {
  useDevState.setState({ originalFetchFail: true });
  const { screen } = await open();
  await openOriginal(screen);
  assert.ok(await screen.until(() => screen.has('원문을 받지 못했어요')));
  assert.equal(paperShown(screen), false);
  assert.ok(screen.has('이자 없이 빌려줘요'));
  useDevState.setState({ originalFetchFail: false });
  await screen.press('다시 받기');
  assert.ok(await screen.until(() => paperShown(screen)));
});

test('상세도 원문도 읽지 못하면 「불러오지 못했어요」, 다시 불러오면 요약', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(ROUTE, { contractId: id }, newClient());
  assert.ok(await screen.until(() => screen.has('불러오지 못했어요')));
  useDevState.setState({ networkError: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('이자 없이 빌려줘요')));
});

test('주소로 바로 열었는데 처음 읽기가 실패하면 앱바 뒤로는 홈. 앞 화면이 있으면 그리로(Page 기본값)', async () => {
  useDevState.setState({ networkError: true });
  for (const stacked of [false, true]) {
    setCanGoBack(stacked);
    const screen = await openScreen(ROUTE, { contractId: id }, newClient());
    assert.equal(screen.parts('Page')[0].onBack === undefined, stacked);
    assert.ok(await screen.until(() => screen.canPress('다시 불러오기')));
    assert.equal(screen.parts('Page')[0].onBack === undefined, stacked);
    if (!stacked) {
      await screen.back();
      assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: '/(tabs)/home' }]);
    }
    await closeScreens();
  }
});

test('「고칠 곳이 있어요, 다시 협상」 → a3 → 두 번 눌러도 한 번만 풀고, 내 차례인 협상 화면으로(상대가 풀었다는 토스트 없음)', async () => {
  const { screen, client } = await open();
  await screen.press('고칠 곳이 있어요, 다시 협상');
  assert.equal(screen.sheet()?.title, '합의를 풀고 다시 협상해요');
  assert.equal(screen.sheet()?.body, '3차 합의안이 풀리고, 고친 조건을 하린님께 다시 보내요. 서명은 새로 합의한 뒤에 해요.');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual(screen.navigations, toNegotiate);
  assert.deepEqual([stored().status, stored().myAction, stored().turnRole, stored().mySafetyCheck], ['NEGOTIATING', 'PROPOSE', 'LENDER', 'NONE']);
  assert.equal(toastTexts().includes('합의를 풀었어요'), false);
});

test('역제안을 5번 다 쓴 합의는 「다시 협상」을 막고 이유를 보인다. 서명 단계는 그대로', async () => {
  useDevState.setState({ counterUsedUp: true });
  const { screen, client } = await open();
  assert.equal(screen.canPress('고칠 곳이 있어요, 다시 협상'), false);
  assert.ok(screen.has('역제안을 5번 다 써서 다시 협상할 수 없어요'));
  assert.equal(screen.has('갚을 자신이 없으면'), false);
  assert.equal(screen.canPress('약속 취소'), true);
  assert.equal(screen.canPress('원문 보고 서명하기'), true);
  assert.equal(sent(client), 0);
  assert.equal(stored().status, 'SIGNING');
  // 남은 수가 있으면 안내 없이 누를 수 있다
  useDevState.setState({ counterUsedUp: false });
  await closeScreens();
  const again = await open();
  assert.equal(again.screen.canPress('고칠 곳이 있어요, 다시 협상'), true);
  assert.equal(again.screen.has('역제안을 5번 다 써서 다시 협상할 수 없어요'), false);
});

test('「그대로 두기」는 보내지 않는다', async () => {
  const { screen, client } = await open();
  await screen.press('고칠 곳이 있어요, 다시 협상');
  await screen.run((screen.sheet()?.secondary as { onPress: () => void }).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(sent(client), 0);
  assert.equal(stored().status, 'SIGNING');
});

test('다시 협상 응답을 못 받아도 다시 보내지 않고, 다시 읽은 상세로 협상 화면', async () => {
  useDevState.setState({ reopenReplyLost: true });
  const { screen, client } = await open();
  await screen.press('고칠 곳이 있어요, 다시 협상');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual(screen.navigations, toNegotiate);
});

test('보는 도중 상대가 합의를 풀면 토스트와 함께 협상 화면으로', async () => {
  const { screen } = await open();
  simulateSignPeer(id, 'reopen', getDevFlags());
  assert.ok(await screen.until(() => screen.navigations.length > 0, 7_000));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, toNegotiate);
});

test('상대가 합의를 풀고 다음 읽기 전에 새 제안까지 보내 차례가 나에게 와도, 상대가 풀었다는 토스트와 함께 협상 화면으로', async () => {
  const { screen } = await open();
  simulateSignPeer(id, 'reopen', getDevFlags());
  simulateNegotiatePeer(id, 'auto', getDevFlags());
  assert.equal(stored().turnRole, 'LENDER');
  assert.ok(await screen.until(() => screen.navigations.length > 0, 7_000));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, toNegotiate);
});

test('상대가 먼저 풀어 내 다시 협상이 INVALID_STATE 로 막히면 상대가 푼 것으로 알린다', async () => {
  const { screen, client } = await open();
  simulateSignPeer(id, 'reopen', getDevFlags());
  await screen.press('고칠 곳이 있어요, 다시 협상');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.equal(client.getQueryData(signKeys.reopenSent(id)), undefined);
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, toNegotiate);
});

test('다시 협상이 서버에 닿지 않고 실패하면(연결 끊김) 내가 푼 표시를 지워, 그 뒤 상대가 풀면 토스트와 함께 협상 화면으로', async () => {
  const { screen, client } = await open();
  const reopen = signMock.reopen;
  // 요청만 끊기고(서버는 그대로 SIGNING) 상세 다시 읽기는 되는 경우
  (signMock as { reopen: unknown }).reopen = () => {
    throw { code: 'NETWORK_ERROR', message: '인터넷 연결을 확인해 주세요.', status: 0 };
  };
  try {
    await screen.press('고칠 곳이 있어요, 다시 협상');
    await screen.run(primary(screen).onPress);
    // 요청이 실패하고 상세를 다시 읽은 뒤(요청 중 표시가 풀릴 때)까지
    assert.ok(await screen.until(() => sent(client) === 1 && client.isMutating() === 0));
  } finally {
    (signMock as { reopen: unknown }).reopen = reopen;
  }
  assert.equal(sent(client), 1);
  assert.equal(stored().status, 'SIGNING');
  assert.equal(client.getQueryData(signKeys.reopenSent(id)), undefined);
  assert.deepEqual(screen.navigations, []);
  simulateSignPeer(id, 'reopen', getDevFlags());
  assert.ok(await screen.until(() => screen.navigations.length > 0, 7_000));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  assert.deepEqual(screen.navigations, toNegotiate);
});

test('이미 끊긴 signal 이면 원문 PDF 를 받지 않고 바로 끝낸다(원문을 다시 읽는 사이 화면을 떠난 때)', async () => {
  const controller = new AbortController();
  controller.abort(new Error('LEFT'));
  await assert.rejects(fetchOriginalBytes(id, 'https://example.invalid/original.pdf', controller.signal), /LEFT/);
  assert.throws(() => throwIfAborted(controller.signal), /LEFT/);
  assert.doesNotThrow(() => throwIfAborted(new AbortController().signal));
  assert.doesNotThrow(() => throwIfAborted(undefined));
});

test('실제 PDF 받기: 2xx 면 바이트, 아니면 DOCUMENT_FETCH_FAILED, 시간 제한과 화면 이탈은 받기를 끊는다', async () => {
  const ok = Uint8Array.from([1, 2, 3]).buffer;
  /** 끊기면 AbortError 로 끝나는 가짜 fetch. 받은 signal 을 남긴다 */
  const signals: AbortSignal[] = [];
  const hang: DocumentApi.BytesFetch = (_url, { signal }) =>
    new Promise((_resolve, reject) => {
      signals.push(signal);
      signal.addEventListener('abort', () => reject(new Error('ABORTED')));
    });
  assert.deepEqual(Array.from(await downloadBytes(async () => ({ ok: true, status: 200, arrayBuffer: async () => ok }), 'u')), [1, 2, 3]);
  await assert.rejects(downloadBytes(async () => ({ ok: false, status: 403, arrayBuffer: async () => ok }), 'u'), (error) => {
    assert.deepEqual([(error as { code: string }).code, (error as { status: number }).status], ['DOCUMENT_FETCH_FAILED', 403]);
    return true;
  });
  // 시간 제한(30초 대신 짧게)을 넘으면 끊는다
  await assert.rejects(downloadBytes(hang, 'u', undefined, 30), /ABORTED/);
  // 화면을 떠나면(TanStack 이 signal 을 끊음) 바로 끊고, 끝난 뒤에는 듣기를 지운다
  const leave = new AbortController();
  const pending = downloadBytes(hang, 'u', leave.signal, 60_000);
  leave.abort();
  await assert.rejects(pending, /ABORTED/);
  assert.equal(signals.at(-1)?.aborted, true);
  // 이미 끊긴 signal 이면 fetch 를 부르지 않는다
  const before = signals.length;
  await assert.rejects(downloadBytes(hang, 'u', leave.signal), /abort/i);
  assert.equal(signals.length, before);
});

test('다시 협상을 보내는 중에는 약속 취소와 다시 협상이 잠긴다', async () => {
  const { screen } = await open();
  await screen.press('고칠 곳이 있어요, 다시 협상');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => !screen.canPress('약속 취소'), 200));
  assert.equal(screen.canPress('고칠 곳이 있어요, 다시 협상'), false);
  // 끝난 요청이 저장소를 비운 뒤에 값을 남기지 않게 결과까지 기다린다
  assert.ok(await screen.until(() => screen.navigations.length > 0));
});
