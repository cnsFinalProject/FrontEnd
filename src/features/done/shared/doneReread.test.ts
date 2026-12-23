// 끝난 약속 F9c, F9e 의 약속, 회차, 문서 목록 다시 읽기를 실제 화면과 목업으로 돌려 본다: 옛 회차 캐시, 볼 수 없음 뒤 다른 오류.
// 주인 탁유진(13번, PR #83 코드래빗). DoneRoute.test.ts 에서 나눔. 준비 코드는 testing/doneScreen.ts

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type { InstallmentList } from '../../../types/index.ts';
import { openScreen, query } from '../../connect/shared/testing/renderScreen.ts';
import {
  apiError,
  cleanUp,
  clientWithRepaying,
  contractKeys,
  documentKeys,
  getContract,
  getContractDocuments,
  getInstallments,
  headers,
  newClient,
  patch,
  restorePatches,
  ROUTE,
  type Screen,
  setClosedScenario,
  type SheetProps,
  sheetTitle,
} from './testing/doneScreen.ts';

test.afterEach(cleanUp);

const CANNOT_SEE_TITLE = '이 약속은\n볼 수 없어요';

for (const [name, contractId, view] of [
  ['F9c 빌려준 사람', 1301, 'paid'],
  ['F9c 빌린 사람', 1302, 'paid'],
  ['F9e', 1301, undefined],
] as const) {
  /** 다른 기기에서 마지막 회차를 갚기 전에 읽은 회차(3회차 SCHEDULED) */
  const beforeLast = (list: InstallmentList): InstallmentList => ({
    ...list,
    installments: list.installments.map((item) => (item.label === '3' ? { ...item, status: 'SCHEDULED', paidAt: null, receiptDocumentId: null } : item)),
  });
  /** 마지막 회차를 갚기 전에 읽은 약속과 회차를 새것인 캐시로 들고 있는 저장소 */
  const staleClient = async () => {
    const client = await clientWithRepaying(contractId);
    client.setQueryData(contractKeys.installments(contractId), beforeLast(await getInstallments(contractId)));
    // 문서 목록도 있어 기다릴 것이 회차뿐이다
    client.setQueryData(documentKeys.list(contractId), await getContractDocuments(contractId));
    return client;
  };
  const drawn = (screen: Screen) => screen.has('3회차');
  const tail = contractId === 1301 ? '에 받음' : '에 갚음';
  const receipts = (screen: Screen) => screen.parts('Badge').filter((part) => part.label === '영수증 ›').length;
  /** 회차별 영수증 줄이 읽어 주는 글(증명서의 송금 줄은 「→」가 있어 뺀다) */
  const lines = (screen: Screen) =>
    screen.parts('View').map((part) => part.accessibilityLabel).filter((label): label is string => typeof label === 'string' && /^\S+회차 \S+원/.test(label) && !label.includes('→'));

  test(`${name} 캐시에 마지막 회차를 갚기 전 회차가 있으면 새로 읽을 때까지 빈 틀, 그 뒤 「영수증 ›」 넷`, async () => {
    const screen = await openScreen(ROUTE, { contractId, view }, await staleClient());
    assert.ok(
      await screen.until(() => {
        if (drawn(screen)) assert.equal(receipts(screen), 4, '옛 회차로 그리지 않는다');
        return drawn(screen);
      }),
    );
    assert.equal(lines(screen).at(-1), `3회차 10만원, 3/31(수)${tail}`);
  });

  test(`${name} 캐시에 안 낸 회차가 있는데 다시 읽지 못하면 옛 값으로 그리지 않고 불러오지 못함, 다시 불러오면 그린다`, async () => {
    const client = await staleClient();
    client.setQueryData(contractKeys.detail(contractId), await getContract(contractId));
    patch('closedStoryInstallments', () => () => {
      throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
    });
    const screen = await openScreen(ROUTE, { contractId, view }, client);
    assert.ok(await screen.until(() => {
      assert.equal(drawn(screen), false);
      return sheetTitle(screen) === (view === 'paid' ? '완납 기록을 불러오지 못했어요' : '약속을\n불러오지 못했어요');
    }));
    restorePatches();
    await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
    assert.ok(await screen.until(() => drawn(screen) && receipts(screen) === 4));
  });

  test(`${name} 모두 낸 회차 캐시면 빈 틀 없이 바로 그리고, 회차는 뒤에서 한 번 다시 읽는다`, async () => {
    const client = newClient();
    const first = await openScreen(ROUTE, { contractId, view }, client);
    assert.ok(await first.until(() => drawn(first)));
    await first.close();
    let reads = 0;
    patch('closedStoryInstallments', (original) => (...args) => {
      reads += 1;
      return original(...args);
    });
    const again = await openScreen(ROUTE, { contractId, view }, client);
    assert.ok(drawn(again));
    for (let i = 0; i < 10; i += 1) {
      await again.wait(50);
      assert.ok(drawn(again));
    }
    assert.equal(reads, 1);
  });

  test(`${name} 새로 읽어도 서버 회차가 늦으면 갇히지 않고 그리되 받은 날은 비우고, 다시 읽어 채운다`, async () => {
    let reads = 0;
    patch('closedStoryInstallments', (original) => (...args) => {
      reads += 1;
      const list = original(...args);
      return list && reads === 1 ? beforeLast(list) : list;
    });
    const client = newClient();
    client.setQueryData(contractKeys.installments(contractId), beforeLast(await getInstallments(contractId)));
    reads = 0;
    const screen = await openScreen(ROUTE, { contractId, view }, client);
    assert.ok(await screen.until(() => drawn(screen), 2_000));
    assert.equal(lines(screen).at(-1), '3회차 10만원');
    assert.equal(screen.has('3/31(수)'), false);
    assert.equal(receipts(screen), 3);
    assert.ok(await screen.until(() => receipts(screen) === 4, 6_000));
    assert.equal(lines(screen).at(-1), `3회차 10만원, 3/31(수)${tail}`);
    // 다 오면 더 읽지 않는다
    const after = reads;
    await screen.wait(3_500);
    assert.equal(reads, after);
  });
}

// ─── PR #83 코드래빗: 거부는 새로 읽어 성공할 때까지 ─────────────

for (const [name, contractId, view, plate] of [
  ['F9c 빌려준 사람', 1301, 'paid', '모두 받았어요'],
  ['F9c 빌린 사람', 1302, 'paid', '모두 갚았어요'],
  ['F9e 빌려준 사람', 1301, undefined, '완납한 약속'],
  ['F9e 빌린 사람', 1302, undefined, '완납한 약속'],
] as const) {
  for (const [what, target, key] of [
    ['약속(API-CTR-02)', 'closedStoryContract', contractKeys.detail(contractId)],
    ['회차(API-TR-03)', 'closedStoryInstallments', contractKeys.installments(contractId)],
    ['문서 목록(API-DOC-02)', 'closedStoryDocuments', documentKeys.list(contractId)],
  ] as const) {
    const fails = (code: string, status: number) =>
      patch(target, () => () => {
        throw apiError(code, '요청을 처리하지 못했어요.', status);
      });
    const shown = (screen: Screen) => headers(screen).includes(plate) && screen.has('30만원');

    test(`${name} ${what} 읽기가 성공, NOT_PARTY, 인터넷 끊김, 500 순서면 a2 를 유지하고, 다시 성공하면 그린다`, async () => {
      const client = newClient();
      const screen = await openScreen(ROUTE, { contractId, view }, client);
      assert.ok(await screen.until(() => shown(screen)));
      const reread = () => screen.run(() => void client.refetchQueries({ queryKey: key, exact: true }));
      fails('NOT_PARTY', 403);
      await reread();
      assert.ok(await screen.until(() => sheetTitle(screen) === CANNOT_SEE_TITLE));
      for (const [code, status] of [['NETWORK_ERROR', 0], ['HTTP_500', 500]] as const) {
        fails(code, status);
        await reread();
        for (let i = 0; i < 10; i += 1) {
          assert.equal(sheetTitle(screen), CANNOT_SEE_TITLE, code);
          assert.equal(screen.has('30만원'), false, code);
          await screen.wait(50);
        }
        assert.equal((client.getQueryState(key)?.error as { code?: string } | null)?.code, code, '그 읽기가 끝났다');
      }
      restorePatches();
      await reread();
      assert.ok(await screen.until(() => sheetTitle(screen) === undefined && shown(screen)));
      assert.deepEqual(screen.navigations, []);
    });

    test(`${name} ${what} 이 거부된 채 나갔다 인터넷이 끊겨 돌아와도 옛 내용을 그리지 않는다`, async () => {
      const client = newClient();
      const screen = await openScreen(ROUTE, { contractId, view }, client);
      assert.ok(await screen.until(() => shown(screen)));
      for (const [code, status] of [['NOT_PARTY', 403], ['NETWORK_ERROR', 0]] as const) {
        fails(code, status);
        await screen.run(() => void client.refetchQueries({ queryKey: key, exact: true }));
        await screen.wait(500);
      }
      await screen.close();
      const again = await openScreen(ROUTE, { contractId, view }, client);
      for (let i = 0; i < 12; i += 1) {
        assert.equal(again.has('30만원'), false);
        await again.wait(50);
      }
      assert.equal(sheetTitle(again), view === 'paid' ? '완납 기록을 불러오지 못했어요' : '약속을\n불러오지 못했어요');
    });
  }
}

test('거부된 채 화면을 떠나도 다른 화면이 쓰고 있는 약속 캐시는 지우지 않는다', async () => {
  const client = newClient();
  const other = new query.QueryObserver(client, { queryKey: contractKeys.detail(1301), queryFn: () => getContract(1301), staleTime: 60_000 });
  const stop = other.subscribe(() => undefined);
  try {
    const screen = await openScreen(ROUTE, { contractId: 1301 }, client);
    assert.ok(await screen.until(() => headers(screen).includes('완납한 약속')));
    setClosedScenario('notParty');
    await screen.run(() => void client.refetchQueries({ queryKey: contractKeys.detail(1301), exact: true }));
    assert.ok(await screen.until(() => sheetTitle(screen) === CANNOT_SEE_TITLE));
    await screen.close();
    assert.ok(client.getQueryState(contractKeys.detail(1301)));
  } finally {
    stop();
  }
});
