// 끝난 약속 F9c, F9e 의 「PDF 저장」이 열면 안 되는 주소를 열지 않는지 실제 화면과 목업으로 돌려 본다. 주인 탁유진(13번, PR #83 코드래빗)
// 캐시에 있던 만료된 주소(받은 때), 여는 중에 약속 전체를 볼 수 없게 된 때. 준비 코드는 testing/doneScreen.ts

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openScreen } from '../../connect/shared/testing/renderScreen.ts';
import {
  apiError,
  cleanUp,
  closedDocumentKeys,
  contractKeys,
  documentKeys,
  holdAnswers,
  newClient,
  patch,
  pdf,
  pressBadge,
  pressPdf,
  ROUTE,
  type Screen,
  sheetTitle,
  useToastStore,
  withTabs,
} from './testing/doneScreen.ts';

const realNow = Date.now;
test.afterEach(async () => {
  Date.now = realNow;
  const toast = useToastStore.getState().current as unknown as { id: number } | null;
  if (toast) useToastStore.getState().hide(toast.id);
  await cleanUp();
});

const PAYOFF = '완납 확인서 PDF 저장';
const PAYOFF_KEY = closedDocumentKeys.payoff(13105);
const CERTIFICATE_KEY = closedDocumentKeys.certificate(13106);
const CANNOT_SEE = '이 약속은\n볼 수 없어요';
type Client = ReturnType<typeof newClient>;
type Patched = 'closedStoryPayoff' | 'closedStoryCertificate' | 'closedStoryContract' | 'closedStoryInstallments' | 'closedStoryDocuments';
const fails = (name: Patched, code: string, status: number) =>
  patch(name, () => () => {
    throw apiError(code, '요청을 처리하지 못했어요.', status);
  });
const reread = (screen: Screen, client: Client, queryKey: readonly unknown[]) => screen.run(() => void client.refetchQueries({ queryKey }));
const settled = (client: Client) => client.isFetching({ queryKey: PAYOFF_KEY }) === 0 && client.isFetching({ queryKey: CERTIFICATE_KEY }) === 0;
/** 잡아 둔 답을 풀고 화면에 닿게 한다 */
const release = (screen: Screen, answer: ReturnType<typeof holdAnswers>) => screen.run(() => answer.release());
const openedToast = () => useToastStore.getState().current?.message;

for (const [name, view] of [
  ['F9c', 'paid'],
  ['F9e', undefined],
] as const) {
  /** 확인서와 증명서까지 다 읽은 화면 */
  const openReady = async (client: Client) => {
    const screen = await openScreen(ROUTE, { contractId: 1301, view }, client, 'web');
    assert.ok(await screen.until(() => pdf(screen, PAYOFF) !== undefined && client.getQueryData(PAYOFF_KEY) !== undefined && client.getQueryData(CERTIFICATE_KEY) !== undefined && settled(client)));
    // 저장소에 온 값이 화면에 그려진 뒤(다시 그리기는 한 박자 늦다)
    await screen.wait(100);
    return screen;
  };

  test(`${name} 문서 목록 캐시만 없고 6분 된 확인서가 캐시에 있으면, 기기 시계가 10분 늦고 다시 읽기가 실패해도 만료된 주소를 열지 않는다`, async () => {
    await withTabs(async (opened, tabs) => {
      const client = newClient();
      const first = await openReady(client);
      const held = client.getQueryData<{ url: string; urlExpiresAt: string }>(PAYOFF_KEY)!;
      await first.close();
      client.removeQueries({ queryKey: documentKeys.list(1301) });
      // 6분 전에 받은 5분짜리 주소. 서버 시각은 기기보다 10분 빠르다
      const receivedAt = Date.now() - 6 * 60_000;
      client.setQueryData(PAYOFF_KEY, { ...held, urlExpiresAt: new Date(receivedAt + 15 * 60_000).toISOString() }, { updatedAt: receivedAt });
      fails('closedStoryPayoff', 'NETWORK_ERROR', 0);
      const screen = await openScreen(ROUTE, { contractId: 1301, view }, client, 'web');
      assert.ok(await screen.until(() => pdf(screen, PAYOFF) !== undefined));
      await screen.wait(600);
      await pressPdf(screen, PAYOFF);
      assert.ok(await screen.until(() => sheetTitle(screen) === (view === 'paid' ? 'PDF를 저장하지 못했어요' : 'PDF를 받지 못했어요')));
      assert.deepEqual(opened, []);
      assert.deepEqual(tabs.map((tab) => tab.closed), [true]);
    });
  });

  test(`${name} 화면을 연 뒤 받은 주소는 앱 시계로 재어, 그 뒤 기기 시계를 되돌려도 쓴다`, async () => {
    await withTabs(async (opened) => {
      const client = newClient();
      const screen = await openReady(client);
      fails('closedStoryPayoff', 'NETWORK_ERROR', 0);
      Date.now = () => realNow() - 60 * 60_000;
      await pressPdf(screen, PAYOFF);
      assert.ok(await screen.until(() => opened.length === 1));
    });
  });

  for (const [what, denies, key, code, status] of [
    ['증명서', 'closedStoryCertificate', CERTIFICATE_KEY, 'NOT_PARTY', 403],
    ['약속', 'closedStoryContract', contractKeys.detail(1301), 'NOT_PARTY', 403],
    ['회차', 'closedStoryInstallments', contractKeys.installments(1301), 'HTTP_404', 404],
    ['문서 목록', 'closedStoryDocuments', documentKeys.list(1301), 'NOT_PARTY', 403],
  ] as const) {
    for (const end of ['인터넷 끊김', '성공'] as const) {
      test(`${name} 확인서를 다시 읽는 중 ${what} 읽기가 ${code} 로 끝나면, 확인서 읽기가 ${end}이어도 열지 않고 창을 닫는다`, async () => {
        await withTabs(async (opened, tabs) => {
          const client = newClient();
          const screen = await openReady(client);
          fails(denies, code, status);
          if (end === '인터넷 끊김') fails('closedStoryPayoff', 'NETWORK_ERROR', 0);
          // 두 답을 잡아 둔 채 누르고, 볼 수 없음을 먼저, 확인서 답을 나중에 푼다
          const denial = holdAnswers(denies);
          const payoff = holdAnswers('closedStoryPayoff');
          await reread(screen, client, key);
          await reread(screen, client, PAYOFF_KEY);
          assert.ok(await screen.until(() => denial.waiting() === 1 && payoff.waiting() === 1));
          await pressPdf(screen, PAYOFF);
          assert.equal(tabs.length, 1);
          await release(screen, denial);
          assert.ok(await screen.until(() => sheetTitle(screen) === CANNOT_SEE));
          assert.equal(payoff.waiting(), 1, '확인서 답은 아직 오지 않았다');
          assert.equal(tabs[0].closed, false);
          await release(screen, payoff);
          assert.ok(await screen.until(() => tabs[0].closed || opened.length > 0));
          await screen.wait(100);
          assert.deepEqual(opened, []);
          assert.equal(tabs[0].closed, true);
          assert.equal(openedToast(), undefined);
          assert.equal(sheetTitle(screen), CANNOT_SEE, '저장 실패 알림창을 겹치지 않는다');
        });
      });
    }
  }

  test(`${name} 증명서만 없는 것(DOCUMENT_NOT_FOUND)이면 확인서는 지금처럼 가진 주소로 연다`, async () => {
    await withTabs(async (opened) => {
      const client = newClient();
      const screen = await openReady(client);
      fails('closedStoryCertificate', 'DOCUMENT_NOT_FOUND', 404);
      fails('closedStoryPayoff', 'NETWORK_ERROR', 0);
      const missing = holdAnswers('closedStoryCertificate');
      const payoff = holdAnswers('closedStoryPayoff');
      await reread(screen, client, CERTIFICATE_KEY);
      await reread(screen, client, PAYOFF_KEY);
      assert.ok(await screen.until(() => missing.waiting() === 1 && payoff.waiting() === 1));
      await pressPdf(screen, PAYOFF);
      await release(screen, missing);
      assert.ok(await screen.until(() => client.getQueryState(CERTIFICATE_KEY)?.status === 'error'));
      assert.deepEqual(opened, [], '확인서 답을 기다린다');
      await release(screen, payoff);
      assert.ok(await screen.until(() => opened.length === 1));
      assert.ok(await screen.until(() => openedToast() === '완납 확인서 PDF를 열었어요'));
    });
  });
}

test('F9e 차용증 「보기 ›」를 여는 중 약속을 볼 수 없게 되면 받은 주소도 열지 않고 창을 닫는다', async () => {
  await withTabs(async (opened, tabs) => {
    const client = newClient();
    const screen = await openScreen(ROUTE, { contractId: 1301, view: undefined }, client, 'web');
    assert.ok(await screen.until(() => pdf(screen, PAYOFF) !== undefined && settled(client)));
    await screen.wait(100);
    fails('closedStoryContract', 'NOT_PARTY', 403);
    const denial = holdAnswers('closedStoryContract');
    const signed = holdAnswers('closedStorySigned');
    await reread(screen, client, contractKeys.detail(1301));
    await pressBadge(screen, '보기 ›', 0);
    assert.equal(tabs.length, 1);
    assert.ok(await screen.until(() => denial.waiting() === 1 && signed.waiting() === 1));
    await release(screen, denial);
    assert.ok(await screen.until(() => sheetTitle(screen) === CANNOT_SEE));
    assert.equal(tabs[0].closed, false);
    await release(screen, signed);
    assert.ok(await screen.until(() => tabs[0].closed || opened.length > 0));
    await screen.wait(100);
    assert.deepEqual(opened, []);
    assert.equal(tabs[0].closed, true);
  });
});

test('볼 수 없음이 없으면 확인서를 다시 읽는 중 화면을 떠나도 지금처럼 받은 주소를 연다', async () => {
  await withTabs(async (opened) => {
    const client = newClient();
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, client, 'web');
    assert.ok(await screen.until(() => pdf(screen, PAYOFF) !== undefined && settled(client) && client.getQueryData(PAYOFF_KEY) !== undefined));
    await screen.wait(100);
    const payoff = holdAnswers('closedStoryPayoff');
    await reread(screen, client, PAYOFF_KEY);
    assert.ok(await screen.until(() => payoff.waiting() === 1));
    await pressPdf(screen, PAYOFF);
    await screen.close();
    assert.deepEqual(opened, [], '확인서 답을 기다린다');
    payoff.release();
    assert.ok(await screen.until(() => opened.length > 0));
    await new Promise((resolve) => setTimeout(resolve, 100));
    assert.equal(opened.length, 1, '한 번만 연다');
  });
});
