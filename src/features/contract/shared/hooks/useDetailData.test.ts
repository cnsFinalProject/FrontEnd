// useDetailData(약속 상세 F5a, F5c 가 같이 읽는 값)를 실제 React 와 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts, 시험용 부품 testing/DetailProbe).
// 주인 탁유진(10번, PR #69 코드래빗). 목업 약속 1044(정유나, 빌린 사람)의 회차를 목업 값을 읽을 때 정하는 값으로 잠깐 바꿔 만든다(끝나면 되돌림).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { Installment, InstallmentList } from '../../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../../connect/shared/testing/renderScreen.ts';

const { contractKeys } = real<{ contractKeys: { installments: (id: number) => readonly unknown[] } }>('api/contract');
const { homeInstallmentLists, YUNA_CONTRACT_ID } = real<{ homeInstallmentLists: Record<number, InstallmentList>; YUNA_CONTRACT_ID: number }>(
  'api/mock/fixtures/contract',
);

const PROBE = { path: 'features/contract/shared/hooks/testing/DetailProbe', name: 'DetailProbe' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Seen = { receipts: Record<string, number | null>; statuses: Record<string, string> };
const seen = (screen: Screen): Seen => (screen.parts('View').find((part) => part.probe) as unknown as Seen | undefined) ?? { receipts: {}, statuses: {} };
/** 회차마다 영수증 번호. 아직 그리기 전이면 빈 값 */
const receipts = (screen: Screen) => seen(screen).receipts;
/** 회차마다 상태 */
const statuses = (screen: Screen) => seen(screen).statuses;

const item = (installmentId: number, label: string, dueDate: string, change: Partial<Installment> = {}): Installment => ({
  installmentId,
  label,
  dueDate,
  amount: 50_000,
  status: 'SCHEDULED',
  overdueDays: 0,
  paidAt: null,
  payable: false,
  receiptDocumentId: null,
  ...change,
});

test.afterEach(async () => {
  await closeScreens();
});

test('같은 약속 상세에서 두 회차를 이어 내면, 앞 회차 영수증 기다리기가 끝난 뒤 다음 회차의 늦은 영수증도 기다려 보인다', async () => {
  // 서버 모습: 1회차를 내고 영수증이 늦게 옴 → 2회차를 내고 영수증이 늦게 옴
  const state = { first: null as number | null, secondPaid: false, second: null as number | null };
  const list = (): InstallmentList => {
    const installments = [
      item(4451, '1', '2027-03-18', { status: 'PAID', paidAt: '2027-03-18T09:00:00Z', receiptDocumentId: state.first }),
      item(4452, '2', '2027-04-18', state.secondPaid ? { status: 'PAID', paidAt: '2027-04-18T09:00:00Z', receiptDocumentId: state.second } : {}),
    ];
    const paid = installments.filter((one) => one.status === 'PAID').reduce((sum, one) => sum + one.amount, 0);
    return { principal: 100_000, paid, remaining: 100_000 - paid, installments, pendingRepayment: null, disbursedAt: '2027-02-20T04:00:00Z' };
  };
  const saved = Object.getOwnPropertyDescriptor(homeInstallmentLists, YUNA_CONTRACT_ID) as PropertyDescriptor;
  Object.defineProperty(homeInstallmentLists, YUNA_CONTRACT_ID, { configurable: true, enumerable: true, get: list });
  try {
    const client = newClient();
    const screen = await openScreen(PROBE, { contractId: YUNA_CONTRACT_ID }, client);
    assert.ok(await screen.until(() => statuses(screen)['4451'] === 'PAID' && receipts(screen)['4451'] === null), '1회차는 냈는데 영수증이 아직 없다');
    // 1회차 영수증이 늦게 생긴다: 상세가 3초마다 다시 읽어 받는다
    state.first = 9701;
    assert.ok(await screen.until(() => receipts(screen)['4451'] === 9701, 8_000), '1회차 영수증');
    // 같은 화면에서 2회차를 낸다(갚기 결과로 회차를 새로 읽음). 영수증은 아직 없다
    state.secondPaid = true;
    await screen.run(() => void client.invalidateQueries({ queryKey: contractKeys.installments(YUNA_CONTRACT_ID) }));
    assert.ok(await screen.until(() => statuses(screen)['4452'] === 'PAID'), '2회차를 냈다');
    assert.equal(receipts(screen)['4452'], null, '2회차 영수증은 아직 없다');
    // 2회차 영수증이 늦게 생겨도 다시 읽기가 이어져 보인다(앞 회차 기다리기가 남아 막지 않는다)
    state.second = 9702;
    assert.ok(await screen.until(() => receipts(screen)['4452'] === 9702, 8_000), '2회차 영수증도 다시 읽어 받는다');
  } finally {
    Object.defineProperty(homeInstallmentLists, YUNA_CONTRACT_ID, saved);
  }
});
