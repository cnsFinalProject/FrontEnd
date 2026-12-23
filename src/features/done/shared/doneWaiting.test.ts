// 끝난 약속 F9c, F9e 가 늦게 오는 확인서, 증명서, 마지막 회차 영수증을 기다리며 다시 읽는 것을 실제 화면과 목업으로 돌려 본다. 주인 탁유진(13번)
// DoneRoute.test.ts 에서 나눔. 준비 코드는 testing/doneScreen.ts

import assert from 'node:assert/strict';
import { test } from 'node:test';

import { closeScreens, openScreen } from '../../connect/shared/testing/renderScreen.ts';
import {
  canPressPdf,
  cleanUp,
  countDocumentReads,
  DOCS_MAKING_MS,
  failedTiles,
  newClient,
  patch,
  pdf,
  retryButtons,
  ROUTE,
  setClosedScenario,
} from './testing/doneScreen.ts';

test.afterEach(cleanUp);

/** 문서 목록에서 이 종류를 뺀다(서버가 아직 만들지 않은 문서) */
const withoutKinds = (...kinds: string[]) =>
  patch('closedStoryDocuments', (original) => (...args) => {
    const list = original(...args);
    return list && { ...list, items: list.items.filter((item) => !kinds.includes(item.kind)) };
  });

test('확인서를 기다리는 문서 목록 다시 읽기는 두 문서가 생기면 멈춘다', async () => {
  const reads = countDocumentReads();
  try {
    // 2초 뒤에 생기게
    setClosedScenario('docsMaking', Date.now() - DOCS_MAKING_MS + 2_000);
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
    assert.ok(await screen.until(() => screen.has('갚은 돈 합계'), 10_000));
    const after = reads.count();
    await screen.wait(4_000);
    assert.equal(reads.count(), after);
  } finally {
    reads.restore();
  }
});

test('확인서를 기다리는 문서 목록 다시 읽기는 화면을 닫으면 멈춘다', async () => {
  const reads = countDocumentReads();
  try {
    setClosedScenario('docsMaking', Date.now());
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
    assert.ok(await screen.until(() => screen.has('확인서를 만들고 있어요')));
    assert.ok(await screen.until(() => reads.count() >= 2, 5_000), '3초마다 다시 읽는다');
    await closeScreens();
    const after = reads.count();
    await new Promise((resolve) => setTimeout(resolve, 4_000));
    assert.equal(reads.count(), after);
  } finally {
    reads.restore();
  }
});

test('F9e 막 완납되어 확인서가 아직 없으면 기다림 타일, 생기면 문서 줄과 PDF 버튼(F6b s4 에서 바로 오는 길)', async () => {
  setClosedScenario('docsMaking', Date.now() - DOCS_MAKING_MS + 2_000);
  const screen = await openScreen(ROUTE, { contractId: 1303 }, newClient());
  assert.ok(await screen.until(() => screen.has('확인서를 만들고 있어요')));
  assert.equal(pdf(screen, '완납 확인서 PDF 저장'), undefined);
  assert.ok(await screen.until(() => Boolean(pdf(screen, '완납 확인서 PDF 저장')), 10_000));
  assert.equal(screen.has('확인서를 만들고 있어요'), false);
  assert.ok(screen.has('거래 내역 증명서'));
});

test('F9c 증명서만 아직 없으면 확인서는 미리보기와 PDF 버튼, 증명서 자리만 기다림(가안 「증명서를 만들고 있어요」)', async () => {
  withoutKinds('TRANSACTION_CERTIFICATE');
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  assert.ok(await screen.until(() => canPressPdf(screen, '완납 확인서 PDF 저장')));
  assert.ok(screen.has('증명서를 만들고 있어요'));
  assert.equal(screen.has('확인서를 만들고 있어요'), false);
  assert.equal(pdf(screen, '거래 내역 증명서 PDF 저장'), undefined);
});

test('F9c 확인서만 아직 없으면 증명서는 미리보기와 PDF 버튼, 확인서 자리만 피그마 b2 큰 기다림', async () => {
  withoutKinds('PAYOFF_CONFIRMATION');
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('바로바로를 거친 송금')));
  assert.ok(screen.has('확인서를 만들고 있어요'));
  assert.equal(screen.has('증명서도 만들고 있어요'), false);
  assert.ok(await screen.until(() => canPressPdf(screen, '거래 내역 증명서 PDF 저장')));
  assert.equal(pdf(screen, '완납 확인서 PDF 저장'), undefined);
});

test('F9c 빌린 사람: 한 문서만 있으면 그 줄과 PDF 버튼만, 없는 쪽은 작은 기다림', async () => {
  withoutKinds('TRANSACTION_CERTIFICATE');
  const screen = await openScreen(ROUTE, { contractId: 1302, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('도윤님과 같은 문서예요')));
  assert.ok(screen.has('증명서를 만들고 있어요'));
  assert.equal(screen.parts('Badge').filter((part) => part.label === '보기 ›').length, 1);
  assert.ok(pdf(screen, '완납 확인서 PDF 저장'));
  assert.equal(pdf(screen, '거래 내역 증명서 PDF 저장'), undefined);
});

test('F9e 증명서만 아직 없으면 확인서 줄과 PDF 버튼, 아래 「증명서를 만들고 있어요」', async () => {
  withoutKinds('TRANSACTION_CERTIFICATE');
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => screen.has('증명서를 만들고 있어요')));
  assert.ok(pdf(screen, '완납 확인서 PDF 저장'));
  assert.equal(pdf(screen, '거래 내역 증명서 PDF 저장'), undefined);
  assert.equal(screen.has('확인서를 만들고 있어요'), false);
});

test('마지막 회차 영수증이 늦게 오면 F9c 는 회차를 다시 읽어 「영수증 ›」을 더한다', async () => {
  let reads = 0;
  patch('closedStoryInstallments', (original) => (...args) => {
    reads += 1;
    const list = original(...args);
    return list && reads === 1 ? { ...list, installments: list.installments.map((item) => (item.label === '3' ? { ...item, receiptDocumentId: null } : item)) } : list;
  });
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  const receipts = () => screen.parts('Badge').filter((part) => part.label === '영수증 ›').length;
  assert.equal(receipts(), 3);
  assert.ok(await screen.until(() => receipts() === 4, 6_000));
  // 다 오면 더 읽지 않는다
  const after = reads;
  await screen.wait(3_500);
  assert.equal(reads, after);
});

test('F9e 도 늦은 영수증을 다시 읽는다', async () => {
  let reads = 0;
  patch('closedStoryInstallments', (original) => (...args) => {
    reads += 1;
    const list = original(...args);
    return list && reads === 1 ? { ...list, installments: list.installments.map((item) => (item.label === '3' ? { ...item, receiptDocumentId: null } : item)) } : list;
  });
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  const receipts = () => screen.parts('Badge').filter((part) => part.label === '영수증 ›').length;
  assert.ok(await screen.until(() => receipts() === 3));
  assert.ok(await screen.until(() => receipts() === 4, 6_000));
});

test('확인서 기다리기는 10번(약 30초) 읽고 멈춰 「확인서가 아직 안 나왔어요」 + 「다시 불러오기」, 누르면 다시 읽는다', { timeout: 60_000 }, async () => {
  const reads = countDocumentReads();
  try {
    setClosedScenario('docsMaking', Date.now() + 10 * 60_000);
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
    assert.ok(await screen.until(() => screen.has('확인서를 만들고 있어요')));
    assert.ok(await screen.until(() => screen.has('확인서가 아직 안 나왔어요'), 40_000));
    // 이 화면을 연 뒤 읽기 10번(처음 읽기 포함, 들어옴 receiptPollOn 과 같은 세기)
    assert.equal(reads.count(), 10);
    assert.ok(screen.has('증명서도 아직 안 나왔어요'));
    const stopped = reads.count();
    await screen.wait(3_500);
    assert.equal(reads.count(), stopped);
    setClosedScenario('normal');
    await screen.run(() => retryButtons(screen)[0].onPress());
    assert.ok(await screen.until(() => screen.has('갚은 돈 합계'), 5_000));
  } finally {
    reads.restore();
  }
});

test('확인서 기다리는 다시 읽기가 실패하면 멈추고 「문서를 불러오지 못했어요」, 「다시 불러오기」로 다시 읽는다', async () => {
  const reads = countDocumentReads();
  try {
    setClosedScenario('docsMaking', Date.now() + 10 * 60_000);
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
    assert.ok(await screen.until(() => screen.has('확인서를 만들고 있어요')));
    setClosedScenario('loadFail');
    assert.ok(await screen.until(() => failedTiles(screen) === 2, 5_000));
    const stopped = reads.count();
    await screen.wait(3_500);
    assert.equal(reads.count(), stopped);
    setClosedScenario('normal');
    await screen.run(() => retryButtons(screen)[0].onPress());
    assert.ok(await screen.until(() => screen.has('갚은 돈 합계'), 5_000));
  } finally {
    reads.restore();
  }
});
