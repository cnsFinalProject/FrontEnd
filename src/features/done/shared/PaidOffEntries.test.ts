// 완납(F9c)으로 들어오는 곳과 끝난 약속에서 연 영수증의 뒤로를 실제 화면과 목업으로 돌려 본다. 주인 탁유진(13번)
// 들어오는 곳: 들어옴 F5b(빌려준 사람), 갚기 F6a s4(빌린 사람). 완납된 나눈 약속이면 「완납 확인서 보기」(결정 2 가안).
// 영수증 F6f 를 끝난 약속에서 열면(from) 뒤로와 오른쪽 버튼이 연 화면으로 돌아간다(결정 8).

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ClosedStory from '../../../api/mock/fixtures/closedStory.ts';
import { closeScreens, openScreen, query, real, setCanGoBack } from '../../connect/shared/testing/renderScreen.ts';

const closedStory = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const contractApi = real<{ getContract: (contractId: number) => Promise<unknown> }>('api/contract');
const originalContract = closedStory.closedStoryContract;
/** 약속 목업(API-CTR-02)을 바꿔 끼운다. 서버가 마지막 회차를 PAID 로 한 뒤 따로 COMPLETED 로 바꾸는 사이를 흉내 낸다 */
const patchContract = (make: (original: typeof originalContract) => typeof originalContract) => {
  (closedStory as { closedStoryContract: typeof originalContract }).closedStoryContract = make(originalContract);
};

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
const RECEIPT = { path: 'features/repay/shared/F6fReceipt', name: 'F6fReceipt' };
const MONEY_IN = { path: 'features/repay/lender/F5bMoneyIn', name: 'F5bMoneyIn' };
const S4 = { path: 'features/repay/borrower/F6aRepay/S4Done', name: 'S4Done' };

test.afterEach(async () => {
  await closeScreens();
  (closedStory as { closedStoryContract: typeof originalContract }).closedStoryContract = originalContract;
});

test('F9c 에서 연 영수증: 오른쪽 버튼은 가는 곳 이름 「완납 확인서 보기」(가안), 그 버튼과 뒤로는 연 화면으로, 바로 들어왔으면 F9c 를 연다', async () => {
  const screen = await openScreen(RECEIPT, { contractId: 1301, label: '2-1', from: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.canPress('완납 확인서 보기')));
  assert.equal(screen.button('회차 원장 보기'), undefined);
  await screen.press('완납 확인서 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'back' });
  await closeScreens();
  setCanGoBack(false);
  const direct = await openScreen(RECEIPT, { contractId: 1301, label: '2-1', from: 'paid' }, newClient());
  assert.ok(await direct.until(() => direct.canPress('완납 확인서 보기')));
  await direct.back();
  assert.deepEqual(direct.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/done', params: { id: '1301', view: 'paid' } } });
});

test('F9e 에서 연 나눈 약속 영수증: 오른쪽 버튼은 「회차 원장 보기」가 아니라 「끝난 약속 보기」(가안)이고 F9e 로 돌아간다', async () => {
  setCanGoBack(false);
  const screen = await openScreen(RECEIPT, { contractId: 1301, label: '1', from: 'closed' }, newClient());
  assert.ok(await screen.until(() => screen.canPress('끝난 약속 보기')));
  assert.equal(screen.button('회차 원장 보기'), undefined);
  await screen.press('끝난 약속 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/done', params: { id: '1301' } } });
});

test('F9e 에서 연 한 번에 갚은 약속 영수증: 「끝난 약속 보기」와 뒤로가 F9e 로(홈이 아님)', async () => {
  setCanGoBack(false);
  const screen = await openScreen(RECEIPT, { contractId: 1303, label: '1', from: 'closed' }, newClient());
  assert.ok(await screen.until(() => screen.canPress('끝난 약속 보기')));
  await screen.back();
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/done', params: { id: '1303' } } });
  await screen.press('끝난 약속 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]/done', params: { id: '1303' } } });
});

test('들어옴 F5b: 완납된 나눈 약속이면 「홈으로」 자리에 「완납 확인서 보기」, 누르면 홈을 거쳐 F9c', async () => {
  const screen = await openScreen(MONEY_IN, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => Boolean(screen.button('완납 확인서 보기'))));
  assert.equal(screen.button('홈으로'), undefined);
  await screen.press('완납 확인서 보기');
  assert.deepEqual(screen.navigations.slice(-2), [
    { how: 'dismissTo', to: '/(tabs)/home' },
    { how: 'push', to: { pathname: '/contract/[id]/done', params: { id: '1301', view: 'paid' } } },
  ]);
});

const view = {
  bubble: { lead: '하린님, 3회차를 갚았어요', title: '10만원을\n보냈어요' },
  amount: '10만원',
  amountFull: '100,000원',
  note: '도윤님에게 알림을 보냈어요',
  rows: [],
};

test('갚기 F6a s4: onPaidOff 가 있으면 「영수증 보기」 대신 「완납 확인서 보기」', async () => {
  let paid = 0;
  const props = { title: '다 갚았어요', view, remain: null, peerName: '박도윤', onReceipt: () => undefined, onDetail: () => undefined };
  const screen = await openScreen(S4, { ...props, onPaidOff: () => (paid += 1) }, newClient());
  assert.ok(screen.button('완납 확인서 보기'));
  assert.equal(screen.button('영수증 보기'), undefined);
  await screen.press('완납 확인서 보기');
  assert.equal(paid, 1);
  await closeScreens();
  const plain = await openScreen(S4, props, newClient());
  assert.ok(plain.button('영수증 보기'));
  assert.equal(plain.button('완납 확인서 보기'), undefined);
});

test('갚기 F6a s4: 완납을 기다리는 동안(paidOffWaiting) 주 버튼은 처리 중, 누르지 않는다', async () => {
  const props = { title: '다 갚았어요', view, remain: null, peerName: '박도윤', onReceipt: () => undefined, onDetail: () => undefined };
  const screen = await openScreen(S4, { ...props, paidOffWaiting: true }, newClient());
  const main = screen.button('완납 확인서 보기') as { busy?: boolean } | undefined;
  assert.equal(main?.busy, true);
  assert.equal(screen.canPress('완납 확인서 보기'), false);
  assert.equal(screen.button('영수증 보기'), undefined);
  await closeScreens();
  // 다시 읽기가 끝나면(paidOffWaiting false) 지금 버튼 그대로
  const done = await openScreen(S4, { ...props, paidOffWaiting: false }, newClient());
  assert.ok(done.button('영수증 보기'));
});

test('들어옴 F5b: 마지막 회차를 받았는데 약속이 아직 상환 중이면 주 버튼 처리 중, 완납이 되면 「완납 확인서 보기」', async () => {
  let completed = false;
  patchContract((original) => (id) => {
    const found = original(id);
    return found && id === 1301 && !completed ? { ...found, status: 'REPAYING' } : found;
  });
  const screen = await openScreen(MONEY_IN, { contractId: 1301 }, newClient());
  const main = () => screen.button('완납 확인서 보기') as { busy?: boolean } | undefined;
  assert.ok(await screen.until(() => main()?.busy === true));
  assert.equal(screen.button('홈으로'), undefined);
  completed = true;
  assert.ok(await screen.until(() => main() !== undefined && main()?.busy !== true, 6_000));
  assert.ok(screen.canPress('완납 확인서 보기'));
});

test('들어옴 F5b: 완납 다시 읽기가 실패하면 처리 중을 풀고 지금 버튼 「홈으로」', async () => {
  let reads = 0;
  patchContract((original) => (id) => {
    const found = original(id);
    if (id !== 1301 || !found) return found;
    reads += 1;
    if (reads > 1) throw Object.assign(new Error('fail'), { code: 'NETWORK_ERROR', status: 0 });
    return { ...found, status: 'REPAYING' };
  });
  const screen = await openScreen(MONEY_IN, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => Boolean(screen.button('홈으로')), 8_000));
  assert.equal(screen.button('완납 확인서 보기'), undefined);
});

test('들어옴 F5b: 약속이 캐시에 있고(상세에서 옴) 서버가 10번 안에 완납으로 바꾸지 않으면 처리 중을 풀고 「홈으로」', { timeout: 60_000 }, async () => {
  patchContract((original) => (id) => {
    const found = original(id);
    return found && id === 1301 ? { ...found, status: 'REPAYING' } : found;
  });
  const client = newClient();
  // 약속 상세에서 넘어온 모습: 같은 약속이 이미 캐시에 있다(다시 읽어도 같은 값)
  await client.fetchQuery({ queryKey: ['contracts', 'detail', 1301], queryFn: () => contractApi.getContract(1301) });
  const screen = await openScreen(MONEY_IN, { contractId: 1301 }, client);
  const main = () => screen.button('완납 확인서 보기') as { busy?: boolean } | undefined;
  assert.ok(await screen.until(() => main()?.busy === true));
  assert.ok(await screen.until(() => Boolean(screen.button('홈으로')), 45_000));
  assert.equal(main(), undefined);
});
