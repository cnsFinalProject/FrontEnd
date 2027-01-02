// 끝난 약속 F9c, F9e 에서 PDF 를 만드는 중인 완납 확인서를 10번까지만 다시 읽는 것을 실제 화면과 목업으로 돌려 본다.
// 주인 탁유진(13번, PR #83 코드래빗). DoneRoute.test.ts 에서 나눔. 준비 코드는 testing/doneScreen.ts
// 읽은 횟수를 정확히 세므로 가짜 시계(F4f 도우미)로 돌린다. 진짜 시계로는 PC 가 바쁠 때 앞 시험이 걸어 둔 다시 읽기가
// 다음 시험으로 넘어와 한 번 더 세었다(11번). 가짜 시계는 시험이 끝나면 걸린 읽기까지 같이 지운다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { newClient, openScreen, resetEachTest } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import {
  apiError,
  canPressPdf,
  cleanUp,
  patch,
  pdf,
  pressPdf,
  restorePatches,
  ROUTE,
  type Screen,
  setClosedScenario,
  type SheetProps,
  sheetTitle,
  withTabs,
} from './testing/doneScreen.ts';

resetEachTest();
test.afterEach(cleanUp);

/** 3초마다 10번 읽고도 남는 시간 */
const POLLS_MS = 60_000;

for (const [name, contractId, view, failTitle] of [
  ['F9c 빌려준 사람', 1301, 'paid', 'PDF를 저장하지 못했어요'],
  ['F9c 빌린 사람', 1302, 'paid', 'PDF를 저장하지 못했어요'],
  ['F9e', 1301, undefined, 'PDF를 받지 못했어요'],
] as const) {
  const SAVE = '완납 확인서 PDF 저장';
  const making = (screen: Screen) => Boolean(pdf(screen, 'PDF 만드는 중'));

  test(`${name} PDF 를 끝내 만들지 못하면 10번 읽고 멈춰 버튼이 풀리고, 누르면 다시 읽어 아직이면 알림창 없이 또 10번, 나왔으면 연다`, async () => {
    await withTabs(async (opened) => {
      let reads = 0;
      setClosedScenario('pdfGenerating');
      patch('closedStoryPayoff', (original) => (...args) => {
        reads += 1;
        return original(...args);
      });
      const screen = await openScreen(ROUTE, { contractId, view }, newClient(), 'web');
      assert.ok(await screen.until(() => making(screen)));
      assert.ok(await screen.until(() => canPressPdf(screen, SAVE), POLLS_MS), '버튼이 풀린다');
      assert.equal(reads, 10);
      await screen.wait(7_000);
      assert.equal(reads, 10, '멈춘 뒤 더 읽지 않는다');
      // 눌렀는데 아직 만드는 중
      await pressPdf(screen, SAVE);
      assert.ok(await screen.until(() => making(screen)));
      assert.equal(reads, 11);
      assert.equal(sheetTitle(screen), undefined);
      assert.deepEqual(opened, []);
      assert.ok(await screen.until(() => canPressPdf(screen, SAVE), POLLS_MS), '또 10번 읽고 풀린다');
      assert.equal(reads, 21);
      assert.equal(sheetTitle(screen), undefined);
      // PDF 가 나온 뒤 누르면 연다
      setClosedScenario('normal');
      await pressPdf(screen, SAVE);
      assert.ok(await screen.until(() => opened.length === 1));
      assert.equal(sheetTitle(screen), undefined);
    });
  });

  for (const [code, status] of [
    ['NETWORK_ERROR', 0],
    ['HTTP_500', 500],
  ] as const) {
    test(`${name} PDF 만드는 중 다시 읽기가 ${code} 로 실패하면 바로 멈추고 버튼이 풀린다. 눌러 또 실패하면 실패 알림창`, async () => {
      await withTabs(async (opened) => {
        setClosedScenario('pdfGenerating');
        const screen = await openScreen(ROUTE, { contractId, view }, newClient(), 'web');
        assert.ok(await screen.until(() => making(screen)));
        let reads = 0;
        patch('closedStoryPayoff', () => () => {
          reads += 1;
          throw apiError(code, '요청을 처리하지 못했어요.', status);
        });
        assert.ok(await screen.until(() => canPressPdf(screen, SAVE)));
        await screen.wait(7_000);
        assert.equal(reads, 1, '실패 뒤 더 읽지 않는다');
        assert.equal(sheetTitle(screen), undefined);
        await pressPdf(screen, SAVE);
        assert.ok(await screen.until(() => sheetTitle(screen) === failTitle));
        assert.equal(reads, 2);
        // 알림창의 다시 저장하기: 읽히지만 아직 만드는 중이면 알림창이 닫히고 다시 기다린다
        restorePatches();
        await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
        assert.ok(await screen.until(() => making(screen) && sheetTitle(screen) === undefined));
        assert.deepEqual(opened, []);
      });
    });
  }
}
