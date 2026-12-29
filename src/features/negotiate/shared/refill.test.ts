// 다시 내 차례가 된 쓰기 칸(F3a s1, F3b s2)에 무엇을 채우는지 실제 화면으로 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 상세를 캐시에 넣고 열어 목업 응답(300ms)을 기다리지 않는다. 규칙만 보는 것은 hooks/offerForm.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as DevState from '../../../store/devState.ts';
import type { ContractDetail, Offer } from '../../../types/index.ts';
import type * as Toast from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { reopen } = real<typeof SignMock>('api/mock/fixtures/sign');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof Toast>('ui/toast');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

const ROUTE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const SIDES = [
  ['빌려주는 사람(F3b)', SIGN_SEED_IDS.signReady],
  ['빌리는 사람(F3a)', SIGN_SEED_IDS.borrowerReady],
] as const;
const SEND = '역제안 보내기';

/** 합의를 내가 푼(API-CTR-21) 뒤의 상세. offer 로 마지막 제안을 바꿔 본다 */
function reopened(id: number, offer: Partial<Offer> = {}): ContractDetail {
  resetNegotiateMock();
  const before = getNegotiateContract(id, getDevFlags()) as ContractDetail;
  reopen(id, { offerId: before.latestOffer!.offerId }, getDevFlags());
  const detail = getNegotiateContract(id, getDevFlags()) as ContractDetail;
  return { ...detail, latestOffer: { ...detail.latestOffer!, ...offer } };
}

async function open(detail: ContractDetail) {
  useToastStore.setState({ current: null });
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  client.setQueryData(contractKeys.detail(detail.contractId), detail);
  return openScreen(ROUTE, { contractId: detail.contractId }, client);
}

type Screen = Awaited<ReturnType<typeof open>>;
const filled = (screen: Screen) => ({
  empty: screen.has('눌러서 적어요') || screen.has('눌러서 골라요'),
  dueDate: screen.parts('DateSheet')[0]?.value ?? null,
  amounts: (screen.parts('InstallmentEditor')[0]?.lines as { amount: number }[] | undefined)?.map((line) => line.amount),
});
const EMPTY = { empty: true, dueDate: null, amounts: undefined };

test.afterEach(closeScreens);

for (const [name, id] of SIDES) {
  test(`${name}: 합의를 풀면 합의했던 조건을 누가 보냈든 칸에 채우고, 뒤로는 연 곳(Page 기본값)이다`, async () => {
    for (const proposerRole of ['BORROWER', 'LENDER'] as const) {
      const detail = reopened(id, { proposerRole });
      assert.equal(detail.latestOffer?.status, 'ACCEPTED');
      const { terms } = detail.latestOffer!;
      const screen = await open(detail);
      assert.deepEqual(filled(screen), { empty: false, dueDate: terms.dueDate, amounts: terms.installments.map((item) => item.amount) }, proposerRole);
      assert.equal(screen.parts('Page')[0].onBack, undefined);
      await screen.close();
    }
  });

  test(`${name}: 푼 뒤 마지막 제안이 다른 상태로 오면 합의한 조건인지 알 수 없어 빈 칸이다`, async () => {
    for (const status of ['PROPOSED', 'REJECTED', 'COUNTERED', 'EXPIRED'] as const) {
      const screen = await open(reopened(id, { status }));
      assert.deepEqual(filled(screen), EMPTY, status);
      await screen.close();
    }
    // 상대가 거둔 제안은 볼 수 없다(F-CTR-12)
    const detail = reopened(id);
    const peer = detail.myRole === 'LENDER' ? 'BORROWER' : 'LENDER';
    const screen = await open(reopened(id, { status: 'WITHDRAWN', proposerRole: peer }));
    assert.deepEqual(filled(screen), EMPTY);
  });

  test(`${name}: 1차 제안이 바로 합의된 뒤 풀어도 먼저 제안이 아니라 다시 보내기 글이다`, async () => {
    const detail = reopened(id, { round: 1, proposerRole: 'BORROWER' });
    const { terms } = detail.latestOffer!;
    const screen = await open(detail);
    assert.equal(filled(screen).dueDate, terms.dueDate);
    const { lead, title } = screen.parts('BubbleHeader')[0] as { lead: { text: string }; title: string };
    assert.equal(lead.text, '님에게 다시 보내요');
    assert.equal(title, '다시\n내 차례예요');
    assert.equal(screen.canPress(SEND), true);
    assert.equal(screen.canPress('제안 보내기'), false);
  });

  test(`${name}: 채운 날짜가 지났으면 그대로 보내지 않고, 기한을 다시 고르면 회차 날짜도 새로 나눈다`, async () => {
    const past = { amount: 300_000, dueDate: '2026-01-31', installments: [{ seq: 1, dueDate: '2025-12-31', amount: 100_000 }, { seq: 2, dueDate: '2026-01-31', amount: 200_000 }] };
    const screen = await open(reopened(id, { terms: past }));
    assert.equal(filled(screen).dueDate, '2026-01-31');
    const confirms = () => screen.sheets().filter((sheet) => sheet.visible).length;
    await screen.press(SEND);
    assert.equal(confirms(), 0);
    assert.equal(useToastStore.getState().current?.message, '조건을 다시 확인해 주세요');
    const later = `${new Date().getFullYear() + 2}-03-31`;
    await screen.run(() => (screen.parts('DateSheet')[0].onPick as (date: string) => void)(later));
    assert.deepEqual(filled(screen), { empty: false, dueDate: later, amounts: [150_000, 150_000] });
    await screen.press(SEND);
    assert.equal(confirms(), 1);
  });

  test(`${name}: 첫 회차 날짜만 지났으면 지난 회차가 있다고 알리고, 같은 기한을 다시 고르면 보낼 수 있다`, async () => {
    const dueDate = `${new Date().getFullYear() + 2}-03-31`;
    const past = { amount: 300_000, dueDate, installments: [{ seq: 1, dueDate: '2025-12-31', amount: 100_000 }, { seq: 2, dueDate, amount: 200_000 }] };
    const detail = reopened(id, { terms: past });
    const screen = await open(detail);
    const confirms = () => screen.sheets().filter((sheet) => sheet.visible).length;
    await screen.press(SEND);
    assert.equal(confirms(), 0);
    const { message, sub } = useToastStore.getState().current as { message: string; sub?: string };
    assert.deepEqual([message, sub], ['지난 회차 날짜가 있어요', `${detail.myRole === 'LENDER' ? '돌려받을' : '갚을'} 기한을 다시 골라 주세요`]);
    await screen.run(() => (screen.parts('DateSheet')[0].onPick as (date: string) => void)(dueDate));
    await screen.press(SEND);
    assert.equal(confirms(), 1);
  });
}
