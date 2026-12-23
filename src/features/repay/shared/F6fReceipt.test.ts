// F6f 영수증 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(4.5.1 리뷰, PR #61)
// 무엇을 그릴지 고르는 규칙만 보는 것은 receiptGate.test.ts. 목업 약속 42: 영수증은 1, 2-1 회차, 회차는 1, 2-1, 2-2, 3.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ClosedStory from '../../../api/mock/fixtures/closedStory.ts';
import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';

const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[]; installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<unknown>;
  getInstallments: (id: number) => Promise<unknown>;
}>('api/contract');
const { documentKeys, getContractDocuments } = real<{
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<unknown>;
}>('api/document');
const { setClosedScenario } = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');
type MockDocument = { kind: string; installmentLabel: string | null };
const { documentLists, receiptDocuments } = real<{
  documentLists: Record<number, { items: MockDocument[] }>;
  receiptDocuments: Record<number, { document: MockDocument }>;
}>('api/mock/fixtures/document');

const ROUTE = { path: 'features/repay/shared/F6fReceipt', name: 'F6fReceipt' };
const CONTRACT_ID = 42;
/** 목업 영수증 문서 번호: 1회차, 2-1회차(회차 2-1 의 receiptDocumentId) */
const RECEIPT_1_ID = 9001;
const RECEIPT_21_ID = 9002;
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

/** 서버 문서 목록이 늦어 2-1 영수증이 아직 없는 모습으로 run 을 돌린다(회차 2-1 에는 영수증 번호 9002 가 있다). 끝나면 되돌린다 */
async function withoutListed21(run: () => Promise<void>): Promise<void> {
  const saved = documentLists[CONTRACT_ID];
  documentLists[CONTRACT_ID] = { ...saved, items: saved.items.filter((item) => !(item.kind === 'RECEIPT' && item.installmentLabel === '2-1')) };
  try {
    await run();
  } finally {
    documentLists[CONTRACT_ID] = saved;
  }
}

/** 영수증 번호 9002 로 읽는 문서(API-DOC-03)를 잠깐 바꾼다. error 를 주면 읽을 때 그 오류로 실패한다. 되돌리는 함수를 준다 */
function swapReceipt21(next: { value: unknown } | { error: unknown }): () => void {
  const saved = Object.getOwnPropertyDescriptor(receiptDocuments, RECEIPT_21_ID) as PropertyDescriptor;
  Object.defineProperty(receiptDocuments, RECEIPT_21_ID, {
    configurable: true,
    enumerable: true,
    get: () => {
      if ('error' in next) throw next.error;
      return next.value;
    },
  });
  return () => Object.defineProperty(receiptDocuments, RECEIPT_21_ID, saved);
}

type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; primary: { label: string; onPress: () => void; busy?: boolean } };
type StepCardProps = { header?: { index?: number; total?: number; title: string } };
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;

test.afterEach(async () => {
  await closeScreens();
  setClosedScenario('normal');
  useDevState.getState().reset();
  query.onlineManager.setOnline(true);
});

test('갚은 회차(2-1)는 영수증을 그린다', async () => {
  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient());
  assert.ok(await screen.until(() => screen.parts('StepCard').length === 1));
  assert.equal(sheetTitle(screen), undefined);
});

test('약속에 있는데 아직 안 갚은 회차(3)는 「아직 영수증이 없어요」와 「약속 보기」', async () => {
  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '3' }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) === '아직 영수증이 없어요'));
  assert.equal((screen.sheet() as SheetProps).primary.label, '약속 보기');
});

for (const [name, label] of [
  ['그 약속에 없는 회차(9)', '9'],
  ['회차 이름이 없는 주소', undefined],
] as const) {
  test(`${name}는 「아직 영수증이 없어요」가 아니라 a2`, async () => {
    const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label }, newClient());
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
    // 늦게 끝난 읽기가 바꾸지 않는다
    await screen.wait(700);
    assert.equal(sheetTitle(screen), '이 약속을 볼 수 없어요');
  });
}

test('목록에 그 회차가 없는 채 인터넷이 끊기면 다시 읽기가 실패까지 가서 a1, 다시 불러오면 판단한다', async () => {
  const client = newClient();
  // 약속 상세에서 막 넘어온 것처럼 캐시가 새것이다(열 때 저절로 다시 읽지 않음)
  client.setQueryData(contractKeys.detail(CONTRACT_ID), await getContract(CONTRACT_ID));
  client.setQueryData(documentKeys.list(CONTRACT_ID), await getContractDocuments(CONTRACT_ID));
  client.setQueryData(contractKeys.installments(CONTRACT_ID), await getInstallments(CONTRACT_ID));
  query.onlineManager.setOnline(false);
  useDevState.setState({ networkError: true });

  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-2' }, client);
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요'));
  // a1 은 읽기 하나만 실패해도 뜬다. 나머지도 끝나 「다시 불러오기」가 풀린 뒤에 누른다(앱에서는 풀리기 전에 눌리지 않는다)
  assert.ok(await screen.until(() => !(screen.sheet() as SheetProps).primary.busy), '「다시 불러오기」가 풀린다');

  query.onlineManager.setOnline(true);
  useDevState.setState({ networkError: false });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === '아직 영수증이 없어요'));
});

test('문서 목록에 아직 없어도 그 회차의 영수증 번호(receiptDocumentId)로 영수증을 그린다(들어옴 「영수증 보기」, PR #65)', async () => {
  await withoutListed21(async () => {
    const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient());
    assert.ok(await screen.until(() => screen.parts('StepCard').length === 1), '「아직 영수증이 없어요」가 아니라 영수증');
    assert.equal(sheetTitle(screen), undefined);
    const header = (screen.parts('StepCard')[0] as StepCardProps).header;
    assert.deepEqual([header?.index, header?.total], [2, 2], '목록 끝에 붙여 센 순서');
    // 늦게 끝난 다시 읽기(목록에는 여전히 없음)가 바꾸지 않는다
    await screen.wait(700);
    assert.equal(sheetTitle(screen), undefined);
    assert.equal(screen.parts('StepCard').length, 1);
  });
});

for (const [code, status] of [
  ['HTTP_403', 403],
  ['HTTP_404', 404],
] as const) {
  test(`목록에 없어 영수증 번호로 읽은 문서가 본문 코드 없는 ${status} 오류(${code})면 a2`, async () => {
    const restore = swapReceipt21({ error: apiError(code, '요청을 처리하지 못했어요.', status) });
    try {
      await withoutListed21(async () => {
        const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient());
        assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
        // 늦게 끝난 다시 읽기(문서 목록, 회차 목록)가 바꾸지 않는다
        await screen.wait(700);
        assert.equal(sheetTitle(screen), '이 약속을 볼 수 없어요');
      });
    } finally {
      restore();
    }
  });
}

for (const [name, make] of [
  ['다른 회차(1회차) 영수증', () => receiptDocuments[RECEIPT_1_ID]],
  [
    '영수증이 아닌 문서(차용증)',
    () => {
      const found = receiptDocuments[RECEIPT_21_ID];
      return { ...found, document: { ...found.document, kind: 'SIGNED', installmentLabel: null } };
    },
  ],
] as const) {
  test(`목록에 없어 영수증 번호로 읽은 문서가 ${name}이면 그 회차 영수증이 아니므로 「아직 영수증이 없어요」`, async () => {
    // 바꿀 값은 바꾸기 전에 만든다(9002 를 바꾼 뒤 읽으면 바꾼 값이 나옴)
    const restore = swapReceipt21({ value: make() });
    try {
      await withoutListed21(async () => {
        const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient());
        assert.ok(await screen.until(() => sheetTitle(screen) === '아직 영수증이 없어요'));
        assert.equal(screen.parts('StepCard').length, 0, '그 문서로 영수증을 그리지 않는다');
        await screen.wait(700);
        assert.equal(sheetTitle(screen), '아직 영수증이 없어요');
      });
    } finally {
      restore();
    }
  });
}

// ─── F6b s5 완납 영수증(11번, 목업 약속 1050 한 번에 5만원) ─────────────

type ButtonProps = { label: string; onPress: () => void };

test('F6b 한 번에 갚는 약속을 다 갚으면 판 「완납 영수증」, 큰 글 「5만원 다 갚았어요」, 「끝난 약속 보기」 → F9e, 뒤로 → 홈', async () => {
  const repayMock = real<{
    resetRepayMock: () => void;
    mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
  }>('api/mock/fixtures/repayStory');
  const pinMock = real<{
    MOCK_PIN: string;
    resetPinMock: () => void;
    mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string };
  }>('api/mock/fixtures/pin');
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
  // 10초 전에 갚아 이미 완료되고 약속도 완납이 된 모습
  const flags = useDevState.getState();
  const past = Date.now() - 10_000;
  const { approvalToken } = pinMock.mockApprovePin(flags, { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, past);
  repayMock.mockRepay(flags, 5501, { approvalToken, amount: 50_000 }, 'e9c4f5a3-4444-4555-a666-777788889999', () => null, past);
  try {
    const screen = await openScreen(ROUTE, { contractId: 1050, label: '1' }, newClient());
    assert.ok(await screen.until(() => screen.parts('StepCard').length === 1));
    const card = screen.parts('StepCard')[0] as StepCardProps & { title?: string };
    assert.equal(card.header?.title, '완납 영수증');
    assert.equal(card.title, '5만원 다 갚았어요');
    assert.ok(screen.button('PDF 저장') || screen.button('PDF 만드는 중'));
    assert.equal(screen.button('회차 원장 보기'), undefined);
    await screen.run(() => (screen.button('끝난 약속 보기') as ButtonProps).onPress());
    assert.deepEqual(screen.navigations.slice(-2), [
      { how: 'dismissTo', to: '/(tabs)/home' },
      { how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '1050' } } },
    ]);
    await closeScreens();
    const back = await openScreen(ROUTE, { contractId: 1050, label: '1' }, newClient());
    assert.ok(await back.until(() => back.parts('StepCard').length === 1));
    await back.back();
    assert.deepEqual(back.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
  } finally {
    repayMock.resetRepayMock();
    pinMock.resetPinMock();
  }
});

test('F6b 완납이 늦게 오면 판 제목 「한 번에 갚기 영수증」과 「회차 원장 보기」, 약속을 다시 읽어 완납이 되면 「완납 영수증」과 「끝난 약속 보기」로 같이 바뀐다', async () => {
  const repayMock = real<{
    resetRepayMock: () => void;
    mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
  }>('api/mock/fixtures/repayStory');
  const pinMock = real<{
    MOCK_PIN: string;
    resetPinMock: () => void;
    mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string };
  }>('api/mock/fixtures/pin');
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
  // 2.5초 전에 갚기를 보내 막 완료된 모습(목업 송금 2.4초 뒤 완료, 약속 완납은 그 1.5초 뒤)
  const flags = useDevState.getState();
  const sent = Date.now() - 2_500;
  const { approvalToken } = pinMock.mockApprovePin(flags, { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, sent);
  repayMock.mockRepay(flags, 5501, { approvalToken, amount: 50_000 }, 'f1d5a6b4-5555-4666-a777-888899990000', () => null, sent);
  try {
    const screen = await openScreen(ROUTE, { contractId: 1050, label: '1' }, newClient());
    const header = () => (screen.parts('StepCard')[0] as StepCardProps | undefined)?.header?.title;
    assert.ok(await screen.until(() => header() !== undefined));
    assert.equal(header(), '한 번에 갚기 영수증');
    assert.ok(screen.button('회차 원장 보기'));
    assert.equal(screen.button('끝난 약속 보기'), undefined);
    assert.ok(await screen.until(() => header() === '완납 영수증', 8_000), '3초 뒤 다시 읽으면 완납');
    assert.ok(screen.button('끝난 약속 보기'));
    assert.equal(screen.button('회차 원장 보기'), undefined);
  } finally {
    repayMock.resetRepayMock();
    pinMock.resetPinMock();
  }
});

test('F6b 다른 기기에서 갚은 뒤 30초 안에 열어 「상환 중」 약속 캐시가 새것이어도 들어올 때 약속을 다시 읽어 「완납 영수증」(PR #71 코드래빗)', async () => {
  const repayMock = real<{
    resetRepayMock: () => void;
    mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
  }>('api/mock/fixtures/repayStory');
  const pinMock = real<{
    MOCK_PIN: string;
    resetPinMock: () => void;
    mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string };
  }>('api/mock/fixtures/pin');
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
  // 10초 전에 다른 기기에서 갚아 서버는 이미 완납(COMPLETED)
  const flags = useDevState.getState();
  const past = Date.now() - 10_000;
  const { approvalToken } = pinMock.mockApprovePin(flags, { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, past);
  repayMock.mockRepay(flags, 5501, { approvalToken, amount: 50_000 }, 'a2e6b7c5-6666-4777-a888-999900001111', () => null, past);
  try {
    const client = newClient();
    // 이 기기는 갚기 전에 읽은 약속(상환 중)을 새것으로 들고 있다(staleTime 30초 안). 회차와 문서 목록은 서버 값
    const fresh = (await getContract(1050)) as { status: string };
    assert.equal(fresh.status, 'COMPLETED');
    client.setQueryData(contractKeys.detail(1050), { ...fresh, status: 'REPAYING' });
    client.setQueryData(contractKeys.installments(1050), await getInstallments(1050));
    client.setQueryData(documentKeys.list(1050), await getContractDocuments(1050));
    const screen = await openScreen(ROUTE, { contractId: 1050, label: '1' }, client);
    const header = () => (screen.parts('StepCard')[0] as StepCardProps | undefined)?.header?.title;
    // 완납 기다리기(3초마다)보다 먼저, 들어올 때 다시 읽은 약속으로 바뀐다
    assert.ok(await screen.until(() => header() === '완납 영수증', 2_000), '들어올 때 약속을 다시 읽는다');
    assert.ok(screen.button('끝난 약속 보기'));
  } finally {
    repayMock.resetRepayMock();
    pinMock.resetPinMock();
  }
});

test('F6b 다른 기기에서 갚은 뒤 옛 SCHEDULED 회차 캐시가 새것이어도 들어올 때 회차를 다시 읽어 완납을 기다리고, 완납이 늦게 오면 「완납 영수증」과 「끝난 약속 보기」로 바뀐다(PR #71 코드래빗)', async () => {
  const repayMock = real<{
    resetRepayMock: () => void;
    mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
  }>('api/mock/fixtures/repayStory');
  const pinMock = real<{
    MOCK_PIN: string;
    resetPinMock: () => void;
    mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string };
  }>('api/mock/fixtures/pin');
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
  try {
    const client = newClient();
    // 이 기기는 갚기 전에 읽은 회차(SCHEDULED)와 약속(상환 중)을 새것으로 들고 있다(staleTime 30초 안)
    const before = (await getInstallments(1050)) as { installments: { status: string }[] };
    assert.deepEqual(
      before.installments.map((item) => item.status),
      ['SCHEDULED'],
    );
    client.setQueryData(contractKeys.installments(1050), before);
    client.setQueryData(contractKeys.detail(1050), await getContract(1050));
    // 2.5초 전에 다른 기기에서 갚아 송금은 막 끝났고, 약속 완납은 조금 뒤에 온다(목업 송금 2.4초 뒤 완료, 완납은 그 1.5초 뒤)
    const flags = useDevState.getState();
    const sent = Date.now() - 2_500;
    const { approvalToken } = pinMock.mockApprovePin(flags, { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, sent);
    repayMock.mockRepay(flags, 5501, { approvalToken, amount: 50_000 }, 'b3f7c8d6-7777-4888-a999-000011112222', () => null, sent);
    // 문서 목록에는 영수증이 있다(목록에서 찾으면 receiptRecheck 는 회차를 따로 읽지 않는다)
    client.setQueryData(documentKeys.list(1050), await getContractDocuments(1050));
    const screen = await openScreen(ROUTE, { contractId: 1050, label: '1' }, client);
    const header = () => (screen.parts('StepCard')[0] as StepCardProps | undefined)?.header?.title;
    assert.ok(await screen.until(() => header() !== undefined));
    assert.equal(header(), '한 번에 갚기 영수증', '들어올 때 다시 읽은 약속은 아직 상환 중');
    assert.ok(screen.button('회차 원장 보기'));
    assert.ok(await screen.until(() => header() === '완납 영수증', 8_000), '다시 읽은 회차(PAID)로 완납을 기다려 바뀐다');
    assert.ok(screen.button('끝난 약속 보기'));
    assert.equal(screen.button('회차 원장 보기'), undefined);
  } finally {
    repayMock.resetRepayMock();
    pinMock.resetPinMock();
  }
});

// ─── 끝난 약속 화면에서 연 영수증(from)의 뒤로 (PR #83 코드래빗) ──────────────

const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
/** 앱바 뒤로를 누른다 */
const pressAppBarBack = (screen: Screen) => screen.run(() => (screen.parts('Page')[0] as { onBack: () => void }).onBack());
/** 안드로이드 뒤로 키를 누른다. 화면이 맡지 않으면(기기 기본 동작) false */
async function pressAndroidBack(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}

for (const [from, to] of [
  ['paid', { pathname: '/contract/[id]/done', params: { id: '1301', view: 'paid' } }],
  ['closed', { pathname: '/contract/[id]/done', params: { id: '1301' } }],
  ['inbox', '/(tabs)/inbox'],
] as const) {
  const opener = { how: 'replace', to };
  for (const [name, press] of [
    ['앱바 뒤로', pressAppBarBack],
    ['안드로이드 뒤로 키', pressAndroidBack],
  ] as const) {
    test(`from=${from} 영수증의 ${name}: 쌓인 화면이 있으면 그 화면, 없으면 그 끝난 약속이나 알림함. 읽는 중에도 같다(실패 알림창 뒤에 깔린 화면도 같은 길)`, async () => {
      for (const stage of ['loading', 'ready', 'failed'] as const) {
        for (const stacked of [true, false]) {
          setCanGoBack(stacked);
          const client = newClient();
          setClosedScenario(stage === 'failed' ? 'loadFail' : 'normal');
          const screen = await openScreen(ROUTE, { contractId: 1301, label: '1', from }, client, 'android');
          if (stage === 'ready') assert.ok(await screen.until(() => screen.parts('StepCard').length === 1));
          if (stage === 'failed') assert.ok(await screen.until(() => sheetTitle(screen) !== undefined));
          if (stage === 'loading') assert.equal(screen.parts('StepCard').length, 0);
          await press(screen);
          assert.deepEqual(screen.navigations, [stacked ? { how: 'back' } : opener], `${stage} ${stacked}`);
          await closeScreens();
        }
      }
    });
  }
}

test('from 없는 영수증의 뒤로는 그대로: 읽는 중 앱바 뒤로는 홈, 안드로이드 뒤로 키는 기기 기본 동작', async () => {
  const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient(), 'android');
  assert.equal(await pressAndroidBack(screen), false);
  assert.ok(await screen.until(() => screen.parts('StepCard').length === 1));
  assert.equal(await pressAndroidBack(screen), false);
  assert.deepEqual(screen.navigations, []);
  await closeScreens();
  const loading = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, newClient(), 'android');
  await pressAppBarBack(loading);
  assert.deepEqual(loading.navigations, [HOME]);
});

test('from 이 있어도 실패 알림창의 「홈으로」는 홈, 약속 번호가 잘못된 주소의 뒤로도 돌아갈 화면이 없으면 홈', async () => {
  setClosedScenario('loadFail');
  setCanGoBack(false);
  const screen = await openScreen(ROUTE, { contractId: 1301, label: '1', from: 'closed' }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) !== undefined));
  const sheet = screen.sheet() as SheetProps & { secondary?: { label: string; onPress: () => void } };
  const home = [sheet.primary, sheet.secondary].find((button) => button?.label === '홈으로');
  assert.ok(home, JSON.stringify([sheet.primary.label, sheet.secondary?.label]));
  await screen.run(() => home.onPress());
  assert.deepEqual(screen.navigations, [HOME]);
  await closeScreens();
  setCanGoBack(false);
  const wrong = await openScreen(ROUTE, { contractId: undefined, label: '1', from: 'closed' }, newClient());
  await pressAppBarBack(wrong);
  assert.deepEqual(wrong.navigations, [HOME]);
});

// ─── PDF 만드는 중 한도(PR #83 코드래빗, 끝난 약속 문서와 같은 규칙 hooks/usePdfMaking) ─────────────

test('PDF 를 끝내 만들지 못하면 10번 읽고 멈춰 「PDF 저장」으로 풀린다. 누르면 아직이면 알림창 없이 또 읽고, 읽기가 실패하면 a3, 나왔으면 연다', async () => {
  const g = globalThis as { open?: unknown };
  const saved = { open: g.open, setInterval: globalThis.setInterval };
  const opened: string[] = [];
  g.open = () => {
    const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
    return tab;
  };
  // 3초 간격을 0.1초로 줄인다(횟수만 본다)
  globalThis.setInterval = ((fn: () => void, ms?: number) => saved.setInterval(fn, ms === 3_000 ? 100 : ms)) as typeof setInterval;
  try {
    useDevState.setState({ documentGenerating: true });
    const client = newClient();
    const { detail } = real<{ documentKeys: { detail: (id: number) => readonly unknown[] } }>('api/document').documentKeys;
    const reads = () => client.getQueryState(detail(RECEIPT_21_ID))?.dataUpdateCount ?? 0;
    const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, client, 'web');
    const free = () => screen.canPress('PDF 저장') && !(screen.button('PDF 저장') as { faded?: boolean }).faded;
    const press = () => screen.press('PDF 저장');
    assert.ok(await screen.until(() => Boolean(screen.button('PDF 만드는 중'))));
    assert.ok(await screen.until(free, 10_000), '버튼이 풀린다');
    assert.equal(reads(), 10);
    await screen.wait(700);
    assert.equal(reads(), 10, '멈춘 뒤 더 읽지 않는다');

    await press();
    assert.ok(await screen.until(() => Boolean(screen.button('PDF 만드는 중'))));
    assert.equal(sheetTitle(screen), undefined, '아직 만드는 중이면 a3 를 띄우지 않는다');
    // 기다리다 인터넷이 끊기면 바로 멈추고 풀린다
    useDevState.setState({ networkError: true });
    assert.ok(await screen.until(free));
    const stopped = reads();
    await screen.wait(700);
    assert.equal(reads(), stopped);
    assert.equal(sheetTitle(screen), undefined);
    await press();
    assert.ok(await screen.until(() => sheetTitle(screen) === '영수증 PDF를 저장하지 못했어요'));
    assert.deepEqual(opened, []);

    useDevState.setState({ networkError: false, documentGenerating: false });
    await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
    assert.ok(await screen.until(() => opened.length === 1));
    assert.equal(sheetTitle(screen), undefined);
  } finally {
    g.open = saved.open;
    globalThis.setInterval = saved.setInterval;
  }
});

// ─── 가진 PDF 주소를 받은 때(PR #83 코드래빗, 끝난 약속 문서와 같은 규칙 hooks/usePdfReceived) ─────────────

test('문서 목록 캐시만 없고 6분 된 영수증이 캐시에 있으면, 기기 시계가 10분 늦고 다시 읽기가 실패해도 만료된 주소를 열지 않는다', async () => {
  const g = globalThis as { open?: unknown };
  const saved = g.open;
  const opened: string[] = [];
  g.open = () => {
    const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
    return tab;
  };
  let restore: () => void = () => undefined;
  try {
    const client = newClient();
    const { detail } = real<{ documentKeys: { detail: (id: number) => readonly unknown[] } }>('api/document').documentKeys;
    const key = detail(RECEIPT_21_ID);
    const first = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, client, 'web');
    assert.ok(await first.until(() => client.getQueryData(key) !== undefined && client.isFetching() === 0));
    await first.close();
    const held = client.getQueryData(key) as object;
    client.removeQueries({ queryKey: documentKeys.list(CONTRACT_ID) });
    client.removeQueries({ queryKey: contractKeys.installments(CONTRACT_ID) });
    // 6분 전에 받은 5분짜리 주소. 서버 시각은 기기보다 10분 빠르다
    const receivedAt = Date.now() - 6 * 60_000;
    client.setQueryData(key, { ...held, urlExpiresAt: new Date(receivedAt + 15 * 60_000).toISOString() }, { updatedAt: receivedAt });
    restore = swapReceipt21({ error: apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0) });
    const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, client, 'web');
    assert.ok(await screen.until(() => screen.canPress('PDF 저장') && client.isFetching() === 0));
    await screen.press('PDF 저장');
    assert.ok(await screen.until(() => opened.length > 0 || sheetTitle(screen) === '영수증 PDF를 저장하지 못했어요'));
    assert.deepEqual(opened, []);
  } finally {
    restore();
    g.open = saved;
  }
});

for (const [name, denied, end] of [
  ['약속이 NOT_PARTY, 영수증은 성공', 'NOT_PARTY', 'ok'],
  ['약속이 NOT_PARTY, 영수증은 인터넷 끊김', 'NOT_PARTY', 'offline'],
  ['영수증 읽기가 NOT_PARTY', null, 'refused'],
  ['거부 없음, 영수증은 성공', null, 'ok'],
  ['거부 없음, 읽는 중 화면을 떠남', null, 'left'],
] as const) {
  const opens = denied === null && end !== 'refused';
  test(`영수증을 다시 읽는 중 ${name}: ${opens ? '지금처럼 연다' : '열지 않고 창을 닫는다. 토스트와 a3 없이 a2'}`, async () => {
    const g = globalThis as { open?: unknown };
    const saved = g.open;
    const { useToastStore } = real<{ useToastStore: { getState: () => { current: { id: number; message: string } | null; hide: (id: number) => void } } }>('ui/toast');
    const hideToast = () => {
      const { current, hide } = useToastStore.getState();
      if (current) hide(current.id);
    };
    hideToast();
    const opened: string[] = [];
    const tabs: { closed: boolean }[] = [];
    g.open = () => {
      const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
      tabs.push(tab);
      return tab;
    };
    let restore: () => void = () => undefined;
    try {
      const client = newClient();
      const { detail } = real<{ documentKeys: { detail: (id: number) => readonly unknown[] } }>('api/document').documentKeys;
      const key = detail(RECEIPT_21_ID);
      const screen = await openScreen(ROUTE, { contractId: CONTRACT_ID, label: '2-1' }, client, 'web');
      assert.ok(await screen.until(() => client.getQueryData(key) !== undefined && client.isFetching() === 0 && screen.canPress('PDF 저장')));
      // 가진 주소가 끝나 누르면 다시 읽는다
      await screen.run(() => client.setQueryData(key, { ...(client.getQueryData(key) as object), urlExpiresAt: new Date(0).toISOString() }));
      await screen.wait(100);
      if (end === 'offline') restore = swapReceipt21({ error: apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0) });
      if (end === 'refused') restore = swapReceipt21({ error: apiError('NOT_PARTY', '볼 수 없어요.', 403) });
      await screen.press('PDF 저장');
      assert.equal(tabs.length, 1);
      assert.deepEqual(opened, []);
      if (denied) {
        // 약속 읽기의 거부가 영수증 답(0.3초)보다 먼저 온다
        const contract = client.getQueryCache().find({ queryKey: contractKeys.detail(CONTRACT_ID) })!;
        const queryFn = async () => {
          throw apiError(denied, '볼 수 없어요.', 403);
        };
        await screen.run(() => void contract.fetch({ ...contract.options, queryFn } as Parameters<typeof contract.fetch>[0]).catch(() => undefined));
      }
      if (end === 'left') {
        await screen.close();
        await new Promise((resolve) => setTimeout(resolve, 600));
      } else await screen.wait(600);
      assert.equal(opened.length, opens ? 1 : 0);
      assert.equal(tabs[0].closed, !opens);
      assert.equal(useToastStore.getState().current?.message, opens ? '영수증 PDF를 열었어요' : undefined);
      if (end !== 'left') assert.equal(sheetTitle(screen), opens ? undefined : '이 약속을 볼 수 없어요');
      assert.equal((screen.parts('Sheet') as { title?: string; visible?: boolean }[]).some((sheet) => sheet.visible && sheet.title === '영수증 PDF를 저장하지 못했어요'), false);
    } finally {
      restore();
      g.open = saved;
      hideToast();
    }
  });
}
