// 끝난 약속 F9c, F9e 에서 이미 본 완납 확인서와 증명서(API-DOC-03) 다시 읽기가 볼 수 없음이나 오류로 끝날 때를 실제 화면과 목업으로 돌려 본다.
// 주인 탁유진(13번, PR #83 코드래빗). DoneRoute.test.ts 에서 나눔. 준비 코드는 testing/doneScreen.ts

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { openScreen, query } from '../../connect/shared/testing/renderScreen.ts';
import {
  apiError,
  cleanUp,
  closedDocumentKeys,
  failedTiles,
  newClient,
  patch,
  pdf,
  pressBadge,
  pressPdf,
  restorePatches,
  retryButtons,
  ROUTE,
  type Screen,
  sheetTitle,
  useToastStore,
  withTabs,
} from './testing/doneScreen.ts';

test.afterEach(cleanUp);

/** 완납 확인서에만 있는 줄(「갚은 돈 합계」는 증명서에도 있다) */
const PAYOFF_ONLY = '다 갚은 날';

const PAYOFF_ID = 13105;

const CERTIFICATE_ID = 13106;

/** 완납 화면 셋: F9c 빌려준 사람(1301), F9c 빌린 사람(같은 약속의 이하린 쪽 1302, 문서는 같음), F9e */
type DoneProps = { contractId: number; view: 'paid' | undefined };

/** F9c 빌려준 사람은 바로 보이고, 나머지는 「보기 ›」로 확인서와 증명서를 펼친다. 두 미리보기가 다 보일 때까지 기다린다 */
async function openBothPreviews(props: DoneProps, client: InstanceType<typeof query.QueryClient>, platform: 'ios' | 'web' = 'ios') {
  const screen = await openScreen(ROUTE, props, client, platform);
  if (props.view !== 'paid' || props.contractId === 1302) {
    assert.ok(await screen.until(() => screen.has('H-20261119-0042')));
    // 확인서와 증명서는 마지막 두 줄이다
    const count = screen.parts('Badge').filter((part) => part.label === '보기 ›').length;
    await pressBadge(screen, '보기 ›', count - 2);
    await pressBadge(screen, '보기 ›', count - 1);
  }
  assert.ok(await screen.until(() => screen.has(PAYOFF_ONLY) && screen.has('바로바로를 거친 송금')));
  return screen;
}

const payoffFails = (code: string, status: number) =>
  patch('closedStoryPayoff', () => () => {
    throw apiError(code, '요청을 처리하지 못했어요.', status);
  });

const rereadPayoff = (screen: Screen, client: InstanceType<typeof query.QueryClient>) =>
  screen.run(() => void client.refetchQueries({ queryKey: closedDocumentKeys.payoff(PAYOFF_ID) }));

for (const [name, contractId, view] of [
  ['F9c 빌려준 사람', 1301, 'paid'],
  ['F9c 빌린 사람', 1302, 'paid'],
  ['F9e', 1301, undefined],
] as const) {
  for (const [code, status] of [
    ['NOT_PARTY', 403],
    ['CONTRACT_NOT_FOUND', 404],
    ['HTTP_403', 403],
  ] as const) {
    test(`${name} 이미 본 확인서를 다시 읽다 ${code} 면 화면 전체가 a2, 예전 내용은 그리지 않는다`, async () => {
      const client = newClient();
      const screen = await openBothPreviews({ contractId, view }, client);
      payoffFails(code, status);
      await rereadPayoff(screen, client);
      assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속은\n볼 수 없어요'));
      assert.equal(screen.has(PAYOFF_ONLY), false);
      assert.equal(screen.has('바로바로를 거친 송금'), false);
      assert.equal(pdf(screen, '완납 확인서 PDF 저장'), undefined);
    });
  }

  for (const [code, status] of [
    ['DOCUMENT_NOT_FOUND', 404],
    ['HTTP_404', 404],
  ] as const) {
    test(`${name} 이미 본 확인서를 다시 읽다 ${code} 면 그 자리만 「문서를 불러오지 못했어요」, 증명서는 그대로. PDF 저장도 옛 주소를 열지 않는다`, async () => {
      await withTabs(async (opened) => {
        const client = newClient();
        const screen = await openBothPreviews({ contractId, view }, client, 'web');
        payoffFails(code, status);
        await rereadPayoff(screen, client);
        assert.ok(await screen.until(() => failedTiles(screen) === 1));
        assert.equal(sheetTitle(screen), undefined);
        assert.equal(screen.has(PAYOFF_ONLY), false);
        assert.ok(screen.has('바로바로를 거친 송금'));
        await pressPdf(screen, '완납 확인서 PDF 저장');
        assert.ok(await screen.until(() => sheetTitle(screen) === (view === 'paid' ? 'PDF를 저장하지 못했어요' : 'PDF를 받지 못했어요')));
        assert.deepEqual(opened, []);
        await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
        // 그 뒤 인터넷이 끊긴 채 다시 불러와도 예전 내용과 주소가 되살아나지 않는다
        payoffFails('NETWORK_ERROR', 0);
        await screen.run(() => retryButtons(screen)[0].onPress());
        await screen.wait(500);
        assert.equal(failedTiles(screen), 1);
        assert.equal(screen.has(PAYOFF_ONLY), false);
        await pressPdf(screen, '완납 확인서 PDF 저장');
        await screen.wait(500);
        assert.deepEqual(opened, []);
        await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
        // 서버가 다시 주면 새 내용을 그린다
        restorePatches();
        await screen.run(() => retryButtons(screen)[0].onPress());
        assert.ok(await screen.until(() => screen.has(PAYOFF_ONLY) && failedTiles(screen) === 0));
      });
    });
  }

  for (const [code, status] of [
    ['NETWORK_ERROR', 0],
    ['HTTP_500', 500],
  ] as const) {
    test(`${name} 이미 본 확인서를 다시 읽다 ${code} 면 예전 내용과 PDF 주소를 그대로 쓴다`, async () => {
      await withTabs(async (opened) => {
        const client = newClient();
        const screen = await openBothPreviews({ contractId, view }, client, 'web');
        payoffFails(code, status);
        await rereadPayoff(screen, client);
        await screen.wait(500);
        assert.ok(screen.has(PAYOFF_ONLY));
        assert.equal(failedTiles(screen), 0);
        await pressPdf(screen, '완납 확인서 PDF 저장');
        assert.ok(await screen.until(() => opened.length === 1));
        // 누른 순간 다시 읽는 중이고 그 읽기가 인터넷 끊김으로 끝나도 가진 주소로 연다
        await screen.run(() => useToastStore.getState().hide((useToastStore.getState().current as unknown as { id: number }).id));
        await rereadPayoff(screen, client);
        await screen.wait(50);
        await pressPdf(screen, '완납 확인서 PDF 저장');
        assert.ok(await screen.until(() => opened.length === 2));
      });
    });
  }

  test(`${name} 증명서도 같다: 없는 문서면 그 자리만, 남의 약속이면 a2`, async () => {
    const client = newClient();
    const screen = await openBothPreviews({ contractId, view }, client);
    const fails = (code: string, status: number) =>
      patch('closedStoryCertificate', () => () => {
        throw apiError(code, '요청을 처리하지 못했어요.', status);
      });
    fails('DOCUMENT_NOT_FOUND', 404);
    await screen.run(() => void client.refetchQueries({ queryKey: closedDocumentKeys.certificate(CERTIFICATE_ID) }));
    assert.ok(await screen.until(() => failedTiles(screen) === 1));
    assert.equal(screen.has('바로바로를 거친 송금'), false);
    assert.ok(screen.has(PAYOFF_ONLY));
    fails('NOT_PARTY', 403);
    await screen.run(() => retryButtons(screen)[0].onPress());
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속은\n볼 수 없어요'));
  });

  for (const [code, status, title] of [
    ['DOCUMENT_NOT_FOUND', 404, view === 'paid' ? 'PDF를 저장하지 못했어요' : 'PDF를 받지 못했어요'],
    ['NOT_PARTY', 403, '이 약속은\n볼 수 없어요'],
  ] as const) {
    test(`${name} 「PDF 저장」을 누른 순간 다시 읽는 중이고 ${code} 로 끝나면 옛 주소를 열지 않는다`, async () => {
      await withTabs(async (opened) => {
        const client = newClient();
        const screen = await openBothPreviews({ contractId, view }, client, 'web');
        payoffFails(code, status);
        await rereadPayoff(screen, client);
        // 다시 읽기가 시작된 것이 화면에 닿은 뒤(목업 답은 0.3초 뒤) 누른다
        await screen.wait(50);
        await pressPdf(screen, '완납 확인서 PDF 저장');
        assert.ok(await screen.until(() => sheetTitle(screen) === title));
        await screen.wait(500);
        assert.deepEqual(opened, []);
        // 약속 전체를 볼 수 없으면 저장 실패 알림창을 겹치지 않는다
        assert.equal(sheetTitle(screen), title);
      });
    });
  }
}

for (const [name, contractId, view] of [
  ['F9c 빌려준 사람', 1301, 'paid'],
  ['F9c 빌린 사람', 1302, 'paid'],
  ['F9e', 1301, undefined],
] as const) {
  test(`${name} a2 뒤 다시 읽기가 인터넷 끊김이나 없는 문서로 끝나도 a2 를 유지하고, 새 내용이 오면 다시 그린다`, async () => {
    const client = newClient();
    const screen = await openBothPreviews({ contractId, view }, client);
    payoffFails('NOT_PARTY', 403);
    await rereadPayoff(screen, client);
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속은\n볼 수 없어요'));
    for (const [code, status] of [['NETWORK_ERROR', 0], ['DOCUMENT_NOT_FOUND', 404], ['HTTP_500', 500]] as const) {
      payoffFails(code, status);
      await rereadPayoff(screen, client);
      await screen.wait(500);
      assert.equal(sheetTitle(screen), '이 약속은\n볼 수 없어요', code);
      assert.equal(screen.has('30만원'), false, code);
    }
    restorePatches();
    await rereadPayoff(screen, client);
    assert.ok(await screen.until(() => sheetTitle(screen) === undefined && screen.has('30만원')));
  });

  for (const [code, status] of [
    ['NOT_PARTY', 403],
    ['DOCUMENT_NOT_FOUND', 404],
  ] as const) {
    test(`${name} ${code} 로 거부된 확인서는 화면을 나갔다 곧 돌아와도(인터넷 끊김) 예전 내용을 그리지 않는다`, async () => {
      const client = newClient();
      const screen = await openBothPreviews({ contractId, view }, client);
      payoffFails(code, status);
      await rereadPayoff(screen, client);
      await screen.wait(500);
      // 마지막 읽기가 인터넷 끊김이어도 거부된 채다
      payoffFails('NETWORK_ERROR', 0);
      await rereadPayoff(screen, client);
      await screen.wait(500);
      await screen.close();
      assert.equal(client.getQueryData(closedDocumentKeys.payoff(PAYOFF_ID)), undefined);
      assert.ok(client.getQueryData(closedDocumentKeys.certificate(CERTIFICATE_ID)), '거부되지 않은 증명서 캐시는 그대로');

      const again = await openScreen(ROUTE, { contractId, view }, client);
      if (view !== 'paid' || contractId === 1302) {
        assert.ok(await again.until(() => again.has('P-20261119-0042')));
        const count = again.parts('Badge').filter((part) => part.label === '보기 ›').length;
        await pressBadge(again, '보기 ›', count - 2);
      }
      assert.equal(again.has(PAYOFF_ONLY), false);
      assert.ok(await again.until(() => failedTiles(again) === 1));
      assert.equal(again.has(PAYOFF_ONLY), false);
    });
  }
}
