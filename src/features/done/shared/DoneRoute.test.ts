// 끝난 약속 주소(/contract/[id]/done)를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(13번)
// F9c 완납(?view=paid), F9e 끝난 약속 상세. 목업 약속은 src/api/mock/fixtures/closedStory.ts(1301~1307). 글과 값 계산은 domain/closed.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ClosedStory from '../../../api/mock/fixtures/closedStory.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const closedStory = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const { setClosedScenario, DOCS_MAKING_MS } = closedStory;
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string } | null; hide: (id: number) => void } } }>('ui/toast');

/** 문서 목록(API-DOC-02 목업)을 읽은 횟수를 센다. 되돌리는 함수를 준다 */
function countDocumentReads(): { count: () => number; restore: () => void } {
  const original = closedStory.closedStoryDocuments;
  let reads = 0;
  (closedStory as { closedStoryDocuments: typeof original }).closedStoryDocuments = (...args: Parameters<typeof original>) => {
    reads += 1;
    return original(...args);
  };
  return { count: () => reads, restore: () => ((closedStory as { closedStoryDocuments: typeof original }).closedStoryDocuments = original) };
}

type Story = typeof ClosedStory;
/** 목업 함수 하나를 바꿔 끼운다(테스트가 끝나면 되돌림). 서버가 늦게, 다르게 주는 모습을 흉내 낸다 */
const originals = new Map<string, unknown>();
function patch<K extends keyof Story>(name: K, make: (original: Story[K]) => Story[K]) {
  const story = closedStory as unknown as Record<string, unknown>;
  if (!originals.has(name)) originals.set(name, story[name]);
  story[name] = make(originals.get(name) as Story[K]);
}
function restorePatches() {
  for (const [name, original] of originals) (closedStory as unknown as Record<string, unknown>)[name] = original;
  originals.clear();
}
/** 문서 목록에서 이 종류를 뺀다(서버가 아직 만들지 않은 문서) */
const withoutKinds = (...kinds: string[]) =>
  patch('closedStoryDocuments', (original) => (...args) => {
    const list = original(...args);
    return list && { ...list, items: list.items.filter((item) => !kinds.includes(item.kind)) };
  });

const ROUTE = { path: 'features/done/shared/DoneRoute', name: 'DoneRoute' };
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });

type Screen = Awaited<ReturnType<typeof openScreen>>;
const failedTiles = (screen: Screen) => screen.parts('Text').filter((part) => part.children === '문서를 불러오지 못했어요').length;
const retryButtons = (screen: Screen) => screen.parts('Pressable').filter((part) => part.accessibilityLabel === '다시 불러오기') as { onPress: () => void }[];
type SheetProps = { title: string; body: string; primary: { label: string; onPress: () => void }; secondary?: { label: string } };
type Header = { index?: number; total?: number; title: string };
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
const headers = (screen: Screen) => screen.parts('StepCard').map((part) => (part.header as Header | undefined)?.title);
const bubble = (screen: Screen) => {
  const part = screen.parts('BubbleHeader')[0] as { title: string; lead?: { text: string }; otter: string } | undefined;
  return part ? { lead: part.lead?.text, title: part.title, otter: part.otter } : null;
};
const badge = (screen: Screen, label: string, index = 0) => screen.parts('Badge').filter((part) => part.label === label)[index] as { onPress?: () => void } | undefined;
const pressBadge = (screen: Screen, label: string, index = 0) => screen.run(() => badge(screen, label, index)?.onPress?.());
type PdfProps = { accessibilityLabel?: string; accessibilityState?: { disabled?: boolean; busy?: boolean }; onPress: () => void; style: unknown };
/** 흰 PDF 버튼(parts/ClosedParts PdfButton, 공통 Button 이 아니라 Pressable) */
const pdf = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label) as PdfProps | undefined;
const canPressPdf = (screen: Screen, label: string) => {
  const found = pdf(screen, label);
  return Boolean(found) && !found?.accessibilityState?.disabled;
};
const pressPdf = (screen: Screen, label: string) => screen.run(() => pdf(screen, label)!.onPress());
const pressQuiet = (screen: Screen, label: string) =>
  screen.run(() => (screen.parts('Pressable').find((part) => part.accessibilityLabel === label) as { onPress: () => void }).onPress());

test.afterEach(async () => {
  await closeScreens();
  setClosedScenario('normal');
  restorePatches();
  query.onlineManager.setOnline(true);
});

test('F9c 빌려준 사람: 말풍선, 판 셋, 확인서와 증명서 미리보기, 아래 버튼', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계') && screen.has('바로바로를 거친 송금')));
  assert.deepEqual(bubble(screen), { lead: '도윤님, 하린님이 모두 갚았어요', title: '30만원 약속이\n끝났어요', otter: 'handsUp' });
  assert.deepEqual(headers(screen), ['모두 받았어요', '완납 확인서', '거래 내역 증명서']);
  assert.ok(screen.has('같은 완납 확인서를 받아요'));
  assert.ok(screen.has('2026.11.19 ~ 2027.03.31'));
  assert.ok(screen.has('L-20261119-0042-2'));
  assert.ok(screen.has('2027.03.31 19:10'));
  assert.ok(screen.has('T-20261119-0087'));
  assert.ok(screen.has('5건'));
  // 두 사람 아이디는 피그마, 영수증과 같다(확인서 내용의 아이디)
  assert.ok(screen.has('박도윤 (doyun99)\n이하린 (harin_lee)'));
  assert.ok(pdf(screen, '완납 확인서 PDF 저장'));
  assert.ok(pdf(screen, '거래 내역 증명서 PDF 저장'));
  // 1차 문서에는 이자와 지연손해금 줄이 없다(결정 20)
  assert.equal(screen.has('이자'), false);
  assert.equal(screen.has('지연손해금'), false);
  // 회차별 영수증 「영수증 ›」 → 영수증, 뒤로 오면 F9c(from=paid)
  await pressBadge(screen, '영수증 ›', 1);
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/receipt/[no]', params: { id: '1301', no: '2-1', from: 'paid' } } });
});

test('F9c 아래 「끝난 약속 보기」는 F9d, 「홈으로」는 홈(결정 3)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => Boolean(screen.button('끝난 약속 보기'))));
  await screen.press('끝난 약속 보기');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/me/closed' });
  await closeScreens();
  const second = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await second.until(() => Boolean(second.button('끝난 약속 보기'))));
  await pressQuiet(second, '홈으로');
  assert.deepEqual(second.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/home' });
});

test('F9c PDF 를 열지 못하면 a1 「PDF를 저장하지 못했어요」, 「닫기」로 닫힌다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => canPressPdf(screen, '완납 확인서 PDF 저장')));
  // 시험의 앱 Linking 에는 주소 열기가 없어 열지 못한 것과 같다
  await pressPdf(screen, '완납 확인서 PDF 저장');
  assert.ok(await screen.until(() => sheetTitle(screen) === 'PDF를 저장하지 못했어요'));
  const sheet = screen.sheet() as SheetProps;
  assert.equal(sheet.body, '확인서 내용은 그대로 볼 수 있어요.\n잠시 뒤 다시 저장해 주세요.');
  assert.equal(sheet.primary.label, '다시 저장하기');
  await screen.run(() => (screen.sheet() as { onClose: () => void }).onClose());
  assert.equal(sheetTitle(screen), undefined);
});

test('F9c b1 PDF 만드는 중: 버튼 흐림 「PDF 만드는 중」 + 아래 한 줄', async () => {
  setClosedScenario('pdfGenerating');
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => Boolean(pdf(screen, 'PDF 만드는 중'))));
  // 흐리게 잠김(누를 수 없음)
  assert.equal(pdf(screen, 'PDF 만드는 중')?.accessibilityState?.disabled, true);
  assert.ok(screen.has('PDF를 만드는 중이에요'));
});

test('F9c b2 확인서가 아직 없으면 기다림 타일, 목록에 생기면 미리보기로 바뀐다(결정 19)', async () => {
  setClosedScenario('docsMaking', Date.now());
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('확인서를 만들고 있어요')));
  assert.ok(screen.has('증명서도 만들고 있어요'));
  assert.equal(pdf(screen, '완납 확인서 PDF 저장'), undefined);
  setClosedScenario('normal');
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계'), 8_000));
  assert.equal(screen.has('확인서를 만들고 있어요'), false);
});

test('F9c a2 불러오지 못함: 「완납 기록을 불러오지 못했어요」 + 「홈으로」', async () => {
  setClosedScenario('loadFail');
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) === '완납 기록을 불러오지 못했어요'));
  assert.equal((screen.sheet() as SheetProps).primary.label, '다시 불러오기');
  assert.equal((screen.sheet() as SheetProps).secondary?.label, '홈으로');
});

test('F9c 빌린 사람: 판 둘, 접힌 문서 두 줄 「보기 ›」로 미리보기를 펼친다', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1302, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => screen.has('도윤님과 같은 문서예요')));
  assert.deepEqual(bubble(screen), { lead: '하린님, 도윤님께 모두 갚았어요', title: '30만원 약속을\n끝냈어요', otter: 'handsUp' });
  assert.deepEqual(headers(screen), ['모두 갚았어요', '완납 확인서와 거래 내역 증명서']);
  assert.ok(screen.has('1/31(일)'));
  assert.ok(screen.has('에 갚음'));
  assert.equal(screen.has('갚은 돈 합계'), false);
  await pressBadge(screen, '보기 ›', 0);
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  // 빌린 쪽(이하린)에서도 두 사람 아이디가 다 보인다
  assert.ok(screen.has('박도윤 (doyun99)\n이하린 (harin_lee)'));
  assert.ok(pdf(screen, '완납 확인서 PDF 저장') && pdf(screen, '거래 내역 증명서 PDF 저장'));
});

test('view=paid 라도 한 번에 갚은 약속은 F9e(결정 1)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1303, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => headers(screen).includes('완납한 약속')));
  assert.deepEqual(bubble(screen), { lead: '유나님과의 약속', title: '5만원\n모두 갚았어요', otter: 'peek' });
  assert.ok(screen.has('한 번에 갚음'));
  assert.ok(screen.has('12/17(목)'));
  assert.ok(screen.has('서명한 차용증은 2036.12.17까지 보관해요'));
  // 대체된 판이 없으면 「지금 판」 알약도 없다
  assert.equal(screen.has('지금 판'), false);
});

test('F9e 완납: 카드, 회차별 영수증(from=closed), 문서 넷, PDF 두 버튼, 아래 안내', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => headers(screen).includes('문서')));
  assert.deepEqual(headers(screen), ['완납한 약속', '문서']);
  assert.deepEqual(bubble(screen), { lead: '하린님과의 약속', title: '30만원\n모두 받았어요', otter: 'peek' });
  for (const text of ['harin_lee', '다 받았어요', '약속 번호 L-20261119-0042', '차용증 원문', '지금 판', '예전 차용증', '대체됨', '2회차를 나누기 전 약속', '완납 확인서', '거래 내역 증명서']) {
    assert.ok(screen.has(text), text);
  }
  assert.ok(screen.has('서명한 차용증은 2037.03.31까지 보관해요'));
  assert.ok(pdf(screen, '완납 확인서 PDF 저장') && pdf(screen, '거래 내역 증명서 PDF 저장'));
  await pressBadge(screen, '영수증 ›', 0);
  assert.deepEqual(screen.navigations.at(-1), { how: 'push', to: { pathname: '/contract/[id]/receipt/[no]', params: { id: '1301', no: '1', from: 'closed' } } });
});

test('F9e 아래 「끝난 약속 목록」은 F9d(결정 4)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => Boolean(screen.button('끝난 약속 목록'))));
  await screen.press('끝난 약속 목록');
  assert.deepEqual(screen.navigations.at(-1), { how: 'dismissTo', to: '/(tabs)/me/closed' });
});

test('F9e 확인서 「보기 ›」는 미리보기를 펼치고, 차용증 「보기 ›」를 열지 못하면 b5', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => screen.has('완납 확인서')));
  // 줄 순서: 차용증 원문, 예전 차용증, 완납 확인서, 거래 내역 증명서
  await pressBadge(screen, '보기 ›', 2);
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  await pressBadge(screen, '보기 ›', 0);
  assert.ok(await screen.until(() => sheetTitle(screen) === 'PDF를 받지 못했어요'));
  assert.equal((screen.sheet() as SheetProps).primary.label, '다시 받기');
});

test('F9e b4 PDF 만드는 중: 피그마처럼 완납 확인서 버튼만 흐리고 아래 한 줄', async () => {
  setClosedScenario('pdfGenerating');
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => screen.has('완납 확인서 PDF를 만드는 중이에요')));
  assert.equal(screen.has('거래 내역 증명서 PDF를 만드는 중이에요'), false);
  assert.ok(await screen.until(() => canPressPdf(screen, '거래 내역 증명서 PDF 저장')));
  assert.equal(pdf(screen, 'PDF 만드는 중')?.accessibilityState?.disabled, true);
});

test('F9e s2 취소된 약속: 회색 카드, 큰 안내, 기록, 보기만 차용증, 아래 안내', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1305 }, newClient());
  assert.ok(await screen.until(() => headers(screen).includes('취소된 약속')));
  assert.deepEqual(bubble(screen), { lead: '민재님과의 약속', title: '보내기 전에\n취소됐어요', otter: 'peek' });
  for (const text of ['2026.10.03(토) 취소', '안 보냄', '5만원', '서명한 뒤 돈을 보내기 전에\n취소됐어요', '돈이 오가지 않아 갚을 돈이 없어요', '취소된 날', '2026.10.03(토)', 'minjae_choi']) {
    assert.ok(screen.has(text), text);
  }
  assert.ok(screen.has('보기만 돼요.\n돈을 보내기 전에 취소돼서\n내려받을 수 없어요'));
  assert.ok(screen.has('돈이 오가지 않아 영수증과 확인서는 없어요\n취소된 약속의 차용증도 지우지 않아요'));
  assert.equal(pdf(screen, '완납 확인서 PDF 저장'), undefined);
});

test('F9e b2 협상 종료: 남은 기록(30일 지나면 「지웠어요」, 안이면 가안 「지워요」)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1304 }, newClient());
  assert.ok(await screen.until(() => headers(screen).includes('남은 기록')));
  assert.deepEqual(bubble(screen), { lead: '서준님과의 약속', title: '서명 전에\n끝났어요', otter: 'peek' });
  assert.ok(screen.has('서명 전에 끝난 약속이라\n원문은 30일 뒤 지웠어요'));
  assert.ok(screen.has('2026.11.24(화)'));
  assert.ok(screen.has('협상 종료'));
  assert.ok(screen.has('돈이 오가지 않아 영수증과 확인서도 없어요'));
  await closeScreens();
  setClosedScenario('endedRecent');
  const recent = await openScreen(ROUTE, { contractId: 1304 }, newClient());
  assert.ok(await recent.until(() => recent.has('서명 전에 끝난 약속이라\n원문은 30일 뒤 지워요')));
});

test('F9e a1 불러오지 못함은 「끝난 약속 목록」, a2 남의 약속은 「홈으로」', async () => {
  setClosedScenario('loadFail');
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을\n불러오지 못했어요'));
  assert.equal((screen.sheet() as SheetProps).secondary?.label, '끝난 약속 목록');
  await closeScreens();
  setClosedScenario('notParty');
  const other = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await other.until(() => sheetTitle(other) === '이 약속은\n볼 수 없어요'));
  assert.equal((other.sheet() as SheetProps).primary.label, '홈으로');
});

test('연결 단계에서 끊긴 약속은 홈으로, 진행 중인 약속은 약속 상세로(결정 18)', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1307 }, newClient());
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations.at(-1), { how: 'replace', to: '/(tabs)/home' });
  await closeScreens();
  const active = await openScreen(ROUTE, { contractId: 42 }, newClient());
  assert.ok(await active.until(() => active.navigations.length > 0));
  assert.deepEqual(active.navigations.at(-1), { how: 'replace', to: { pathname: '/contract/[id]', params: { id: '42' } } });
});

test('F9c 확인서 내용(DOC-03)만 읽지 못하면 미리보기 자리에 「문서를 불러오지 못했어요」, 「다시 불러오기」는 그 문서 하나만 다시 읽는다', async () => {
  setClosedScenario('docFail');
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  assert.ok(await screen.until(() => failedTiles(screen) === 2));
  assert.equal(screen.has('갚은 돈 합계'), false);
  setClosedScenario('normal');
  await screen.run(() => retryButtons(screen)[0].onPress());
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  // 증명서는 다시 읽지 않아 그대로
  assert.equal(failedTiles(screen), 1);
  await screen.run(() => retryButtons(screen)[0].onPress());
  assert.ok(await screen.until(() => screen.has('바로바로를 거친 송금') && failedTiles(screen) === 0));
});

test('F9c 확인서 내용을 읽는 동안은 미리보기 자리에 도는 표시', async () => {
  const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient());
  const loading = () => screen.parts('View').some((part) => part.accessibilityLabel === '문서를 불러오는 중');
  assert.ok(await screen.until(loading, 3_000));
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계') && !loading()));
});

test('F9c 빌린 사람과 F9e: 「보기 ›」로 펼친 자리도 읽지 못하면 「문서를 불러오지 못했어요」', async () => {
  setClosedScenario('docFail');
  const borrower = await openScreen(ROUTE, { contractId: 1302, view: 'paid' }, newClient());
  assert.ok(await borrower.until(() => borrower.has('도윤님과 같은 문서예요')));
  assert.equal(failedTiles(borrower), 0);
  await pressBadge(borrower, '보기 ›', 0);
  assert.ok(await borrower.until(() => failedTiles(borrower) === 1));
  await closeScreens();
  const detail = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await detail.until(() => detail.has('거래 내역 증명서')));
  await pressBadge(detail, '보기 ›', 3);
  assert.ok(await detail.until(() => failedTiles(detail) === 1));
});

test('F9c 「완납 확인서 PDF 저장」으로 열면 토스트 「완납 확인서 PDF를 열었어요」, 증명서는 「거래 내역 증명서 PDF를 열었어요」', async () => {
  const g = globalThis as { open?: unknown };
  const saved = g.open;
  const opened: string[] = [];
  g.open = () => {
    const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
    return tab;
  };
  try {
    const screen = await openScreen(ROUTE, { contractId: 1301, view: 'paid' }, newClient(), 'web');
    assert.ok(await screen.until(() => canPressPdf(screen, '완납 확인서 PDF 저장') && canPressPdf(screen, '거래 내역 증명서 PDF 저장')));
    await pressPdf(screen, '완납 확인서 PDF 저장');
    assert.ok(await screen.until(() => useToastStore.getState().current?.message === '완납 확인서 PDF를 열었어요'));
    await pressPdf(screen, '거래 내역 증명서 PDF 저장');
    assert.ok(await screen.until(() => useToastStore.getState().current?.message === '거래 내역 증명서 PDF를 열었어요'));
    assert.equal(opened.length, 2);
    assert.equal(sheetTitle(screen), undefined);
  } finally {
    g.open = saved;
  }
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

test('F9e 협상 종료는 문서 목록을 읽지 않는다', async () => {
  const reads = countDocumentReads();
  try {
    const screen = await openScreen(ROUTE, { contractId: 1304 }, newClient());
    assert.ok(await screen.until(() => headers(screen).includes('남은 기록')));
    await screen.wait(500);
    assert.equal(reads.count(), 0);
  } finally {
    reads.restore();
  }
});

test('F9e 서버가 약속 금액(latestOffer)을 주지 않으면 「약속 금액」 줄과 카드 금액을 그리지 않는다', async () => {
  patch('closedStoryContract', (original) => (...args) => {
    const found = original(...args);
    return found && { ...found, latestOffer: null };
  });
  const amountRows = (screen: Screen) => screen.parts('View').filter((part) => typeof part.accessibilityLabel === 'string' && part.accessibilityLabel.startsWith('약속 금액'));
  const ended = await openScreen(ROUTE, { contractId: 1304 }, newClient());
  assert.ok(await ended.until(() => ended.has('끝난 날')));
  assert.equal(amountRows(ended).length, 0);
  await closeScreens();
  const cancelled = await openScreen(ROUTE, { contractId: 1305 }, newClient());
  assert.ok(await cancelled.until(() => cancelled.has('취소된 날')));
  assert.equal(amountRows(cancelled).length, 0);
  assert.equal(cancelled.has('5만원'), false);
  assert.ok(cancelled.has('안 보냄'));
});

test('F9e 차용증 「보기 ›」: 여는 동안 그 자리에 도는 표시, 인터넷이 끊겨 못 열면 빈 창을 닫고 b5', async () => {
  const g = globalThis as { open?: unknown };
  const saved = g.open;
  const tabs: { closed: boolean; url: string | null }[] = [];
  g.open = () => {
    const tab = { closed: false, url: null as string | null, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { tab.url = url; } } };
    tabs.push(tab);
    return tab;
  };
  try {
    const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient(), 'web');
    assert.ok(await screen.until(() => screen.has('차용증 원문')));
    query.onlineManager.setOnline(false);
    patch('closedStorySigned', () => () => {
      throw Object.assign(new Error('offline'), { code: 'NETWORK_ERROR', status: 0 });
    });
    await pressBadge(screen, '보기 ›', 0);
    const busy = () => screen.parts('View').some((part) => part.accessibilityLabel === '차용증 원문 보기' && (part.accessibilityState as { busy?: boolean } | undefined)?.busy === true);
    assert.ok(await screen.until(busy, 1_000));
    assert.ok(await screen.until(() => sheetTitle(screen) === 'PDF를 받지 못했어요', 3_000));
    assert.equal(tabs.length, 1);
    assert.equal(tabs[0].closed, true);
    assert.equal(tabs[0].url, null);
    assert.equal(busy(), false);
  } finally {
    g.open = saved;
  }
});
