// F6f 영수증 화면을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(4.5.1 리뷰, PR #61)
// 무엇을 그릴지 고르는 규칙만 보는 것은 receiptGate.test.ts. 목업 약속 42: 영수증은 1, 2-1 회차, 회차는 1, 2-1, 2-2, 3.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as DevState from '../../../store/devState.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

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
type SheetProps = { title: string; primary: { label: string; onPress: () => void } };
type StepCardProps = { header?: { index?: number; total?: number; title: string } };
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;

test.afterEach(async () => {
  await closeScreens();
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
