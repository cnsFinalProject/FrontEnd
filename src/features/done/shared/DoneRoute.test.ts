// 끝난 약속 주소(/contract/[id]/done)를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 탁유진(13번)
// F9c 완납(?view=paid), F9e 끝난 약속 상세. 목업 약속은 src/api/mock/fixtures/closedStory.ts(1301~1307). 글과 값 계산은 domain/closed.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as ClosedStory from '../../../api/mock/fixtures/closedStory.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Contract, DocumentItem, InstallmentList } from '../../../types/index.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const closedStory = real<typeof ClosedStory>('api/mock/fixtures/closedStory');
const { setClosedScenario, DOCS_MAKING_MS } = closedStory;
const { useToastStore } = real<{ useToastStore: { getState: () => { current: { message: string } | null; hide: (id: number) => void } } }>('ui/toast');

const { useDevState } = real<typeof DevState>('store/devState');
const { contractKeys, getContract, getInstallments } = real<{
  contractKeys: { detail: (id: number) => readonly unknown[]; installments: (id: number) => readonly unknown[] };
  getContract: (id: number) => Promise<Contract>;
  getInstallments: (id: number) => Promise<InstallmentList>;
}>('api/contract');
const { closedDocumentKeys, documentKeys, getContractDocuments, getSignedDocument } = real<{
  closedDocumentKeys: { payoff: (id: number) => readonly unknown[]; certificate: (id: number) => readonly unknown[] };
  documentKeys: { list: (id: number) => readonly unknown[] };
  getContractDocuments: (id: number) => Promise<{ items: DocumentItem[] }>;
  getSignedDocument: (id: number, version: number) => Promise<{ contractNo: string; url: string | null }>;
}>('api/document');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');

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
  useDevState.getState().reset();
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

// ─── PR #83 코드래빗 ──────────────────────────────────

/** 이 약속의 「상환 중」 상세를 새것인 캐시로 들고 있는 저장소(다른 기기에서 다 갚은 뒤 30초 안에 연 모습) */
async function clientWithRepaying(contractId: number) {
  const client = newClient();
  client.setQueryData(contractKeys.detail(contractId), { ...(await getContract(contractId)), status: 'REPAYING', closedAt: null });
  return client;
}

for (const [view, title] of [
  [undefined, '완납한 약속'],
  ['paid', '모두 받았어요'],
] as const) {
  test(`캐시에 옛 「상환 중」이 있어도 서버가 완납이면 약속 상세로 보내지 않고 ${view === 'paid' ? 'F9c' : 'F9e'} 를 그린다`, async () => {
    const client = await clientWithRepaying(1301);
    const screen = await openScreen(ROUTE, { contractId: 1301, view }, client);
    assert.equal(screen.navigations.length, 0);
    assert.ok(screen.parts('View').some((part) => part.accessibilityLabel === '불러오는 중이에요'), '읽는 동안 빈 틀');
    assert.ok(await screen.until(() => headers(screen).includes(title) && screen.has('30만원')));
    await screen.wait(500);
    assert.deepEqual(screen.navigations, []);
  });
}

test('서버도 「상환 중」이면 읽은 뒤 약속 상세로 한 번만 보낸다', async () => {
  const client = await clientWithRepaying(42);
  const screen = await openScreen(ROUTE, { contractId: 42 }, client);
  assert.equal(screen.navigations.length, 0, '읽기 전에는 보내지 않는다');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(700);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]', params: { id: '42' } } }]);
});

test('다시 읽지 못하면 캐시의 「상환 중」대로 약속 상세로 한 번만 보낸다(그 화면이 실패를 다룬다)', async () => {
  const client = await clientWithRepaying(1301);
  setClosedScenario('loadFail');
  const screen = await openScreen(ROUTE, { contractId: 1301 }, client);
  assert.equal(screen.navigations.length, 0);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  await screen.wait(700);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]', params: { id: '1301' } } }]);
  assert.equal(sheetTitle(screen), undefined);
});

test('캐시의 「상환 중」을 다시 읽다 볼 수 없음이 오면 보내지 않고 a2', async () => {
  const client = await clientWithRepaying(1301);
  setClosedScenario('notParty');
  const screen = await openScreen(ROUTE, { contractId: 1301 }, client);
  assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속은\n볼 수 없어요'));
  assert.deepEqual(screen.navigations, []);
});

test('이미 그린 F9e 는 약속을 다시 읽는 동안 빈 틀로 돌아가지 않고 펼친 자리도 그대로다', async () => {
  const client = newClient();
  const screen = await openScreen(ROUTE, { contractId: 1301 }, client);
  assert.ok(await screen.until(() => screen.has('완납 확인서')));
  await pressBadge(screen, '보기 ›', 2);
  assert.ok(await screen.until(() => screen.has('갚은 돈 합계')));
  await screen.run(() => void client.refetchQueries({ queryKey: contractKeys.detail(1301) }));
  for (let i = 0; i < 12; i += 1) {
    assert.ok(headers(screen).includes('완납한 약속') && screen.has('갚은 돈 합계'));
    await screen.wait(50);
  }
  await closeScreens();
  // 완납은 끝난 상태라 새것이 아닌 캐시여도 약속을 기다리지 않는다(나머지 읽기만 기다림)
  client.setQueryData(contractKeys.detail(1304), await getContract(1304));
  const ended = await openScreen(ROUTE, { contractId: 1304 }, client);
  assert.ok(headers(ended).includes('남은 기록'));
});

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

/** 웹 새 창을 흉내 내 연 주소를 모은다 */
async function withTabs(run: (opened: string[]) => Promise<void>): Promise<void> {
  const g = globalThis as { open?: unknown };
  const saved = g.open;
  const opened: string[] = [];
  g.open = () => {
    const tab = { closed: false, opener: {} as unknown, close: () => (tab.closed = true), location: { set href(url: string) { opened.push(url); } } };
    return tab;
  };
  try {
    await run(opened);
  } finally {
    g.open = saved;
  }
}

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

test('F9e 2판을 여는 동안 1판을 누르면 버려지고, 실패 뒤 「다시 받기」는 실제로 읽던 2판을 다시 연다', async () => {
  const versions: number[] = [];
  patch('closedStorySigned', () => (_contractId, version) => {
    versions.push(version);
    throw apiError('NETWORK_ERROR', '인터넷 연결을 확인해 주세요.', 0);
  });
  const screen = await openScreen(ROUTE, { contractId: 1301 }, newClient());
  assert.ok(await screen.until(() => screen.has('예전 차용증')));
  const badges = () => screen.parts('Badge').filter((part) => part.label === '보기 ›').length;
  const before = badges();
  await pressBadge(screen, '보기 ›', 0);
  // 2판 줄은 도는 표시로 바뀌어 첫 「보기 ›」가 1판(예전 차용증)이다
  assert.equal(badges(), before - 1);
  await pressBadge(screen, '보기 ›', 0);
  assert.ok(await screen.until(() => sheetTitle(screen) === 'PDF를 받지 못했어요'));
  assert.deepEqual(versions, [2]);
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => versions.length === 2));
  assert.deepEqual(versions, [2, 2]);
});

test('F9e 상대가 거둔 제안의 금액은 말풍선, 카드, 기록 칸 어디에도 없고, 내가 거둔 제안은 그대로다(F-CTR-12)', async () => {
  const withdrawnBy = (proposerRole: 'LENDER' | 'BORROWER') =>
    patch('closedStoryContract', (original) => (...args) => {
      const found = original(...args);
      return found && { ...found, latestOffer: found.latestOffer && { ...found.latestOffer, status: 'WITHDRAWN' as const, proposerRole } };
    });
  const amountRows = (screen: Screen) => screen.parts('View').filter((part) => typeof part.accessibilityLabel === 'string' && part.accessibilityLabel.startsWith('약속 금액'));
  for (const [contractId, amount, day] of [
    [1304, '20만원', '끝난 날'],
    [1305, '5만원', '취소된 날'],
  ] as const) {
    withdrawnBy('BORROWER');
    const theirs = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await theirs.until(() => theirs.has(day)));
    assert.equal(amountRows(theirs).length, 0);
    assert.equal(theirs.has(amount), false);
    assert.equal(bubble(theirs)?.title.includes(amount), false);
    await closeScreens();
    withdrawnBy('LENDER');
    const mine = await openScreen(ROUTE, { contractId }, newClient());
    assert.ok(await mine.until(() => mine.has(day)));
    assert.equal(amountRows(mine).length, 1);
    assert.ok(mine.has(amount));
    await closeScreens();
  }
});

test('갚기 목업 1050 을 앱으로 다 갚으면 F9e 에 완납 확인서와 증명서가 나오고 차용증도 열린다', async () => {
  const repayMock = real<{
    resetRepayMock: () => void;
    mockRepay: (flags: unknown, installmentId: number, body: unknown, key: string, baseList: () => null, now: number) => unknown;
  }>('api/mock/fixtures/repayStory');
  const pinMock = real<{ MOCK_PIN: string; resetPinMock: () => void; mockApprovePin: (flags: unknown, body: unknown, now: number) => { approvalToken: string } }>('api/mock/fixtures/pin');
  repayMock.resetRepayMock();
  pinMock.resetPinMock();
  try {
    const kinds = async () => (await getContractDocuments(1050)).items.map((item) => item.kind);
    assert.deepEqual(await kinds(), ['SIGNED']);
    // 10초 전에 갚아 완납까지 끝난 모습
    const past = Date.now() - 10_000;
    const { approvalToken } = pinMock.mockApprovePin(useDevState.getState(), { pin: pinMock.MOCK_PIN, purpose: 'REPAY', targetId: 5501 }, past);
    repayMock.mockRepay(useDevState.getState(), 5501, { approvalToken, amount: 50_000 }, 'c4a8d9e7-8888-4999-a000-111122223333', () => null, past);
    assert.deepEqual(await kinds(), ['SIGNED', 'RECEIPT', 'PAYOFF_CONFIRMATION', 'TRANSACTION_CERTIFICATE']);
    const signed = await getSignedDocument(1050, 1);
    assert.equal(signed.contractNo, 'L-20261203-0021');
    assert.ok(signed.url);

    const screen = await openScreen(ROUTE, { contractId: 1050 }, newClient());
    assert.ok(await screen.until(() => screen.has('P-20261203-0021') && screen.has('H-20261203-0021')));
    assert.equal(screen.has('확인서를 만들고 있어요'), false);
    await pressBadge(screen, '보기 ›', 1);
    await pressBadge(screen, '보기 ›', 2);
    assert.ok(await screen.until(() => screen.has('갚은 돈 합계') && screen.has('바로바로를 거친 송금')));
    assert.ok(screen.has('R-20261217-0005'));
    assert.ok(screen.has('T-20261217-0214'));
    assert.ok(pdf(screen, '완납 확인서 PDF 저장') && pdf(screen, '거래 내역 증명서 PDF 저장'));
  } finally {
    repayMock.resetRepayMock();
    pinMock.resetPinMock();
  }
});

// ─── PR #83 코드래빗: 거부는 새로 읽어 성공할 때까지, 만드는 중은 10번까지 ─────────────

const CANNOT_SEE_TITLE = '이 약속은\n볼 수 없어요';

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

/** 만드는 중 다시 읽기(3초)를 0.1초로 줄여 돌린다(횟수만 본다) */
async function withFastPolls(run: () => Promise<void>): Promise<void> {
  const saved = globalThis.setInterval;
  globalThis.setInterval = ((fn: () => void, ms?: number, ...rest: unknown[]) => (saved as (...args: unknown[]) => unknown)(fn, ms === 3_000 ? 100 : ms, ...rest)) as typeof setInterval;
  try {
    await run();
  } finally {
    globalThis.setInterval = saved;
  }
}

for (const [name, contractId, view, failTitle] of [
  ['F9c 빌려준 사람', 1301, 'paid', 'PDF를 저장하지 못했어요'],
  ['F9c 빌린 사람', 1302, 'paid', 'PDF를 저장하지 못했어요'],
  ['F9e', 1301, undefined, 'PDF를 받지 못했어요'],
] as const) {
  const SAVE = '완납 확인서 PDF 저장';
  const making = (screen: Screen) => Boolean(pdf(screen, 'PDF 만드는 중'));

  test(`${name} PDF 를 끝내 만들지 못하면 10번 읽고 멈춰 버튼이 풀리고, 누르면 다시 읽어 아직이면 알림창 없이 또 10번, 나왔으면 연다`, async () => {
    await withFastPolls(() =>
      withTabs(async (opened) => {
        let reads = 0;
        setClosedScenario('pdfGenerating');
        patch('closedStoryPayoff', (original) => (...args) => {
          reads += 1;
          return original(...args);
        });
        const screen = await openScreen(ROUTE, { contractId, view }, newClient(), 'web');
        assert.ok(await screen.until(() => making(screen)));
        assert.ok(await screen.until(() => canPressPdf(screen, SAVE), 10_000), '버튼이 풀린다');
        assert.equal(reads, 10);
        await screen.wait(700);
        assert.equal(reads, 10, '멈춘 뒤 더 읽지 않는다');
        // 눌렀는데 아직 만드는 중
        await pressPdf(screen, SAVE);
        assert.ok(await screen.until(() => making(screen)));
        assert.equal(reads, 11);
        assert.equal(sheetTitle(screen), undefined);
        assert.deepEqual(opened, []);
        assert.ok(await screen.until(() => canPressPdf(screen, SAVE), 10_000), '또 10번 읽고 풀린다');
        assert.equal(reads, 21);
        assert.equal(sheetTitle(screen), undefined);
        // PDF 가 나온 뒤 누르면 연다
        setClosedScenario('normal');
        await pressPdf(screen, SAVE);
        assert.ok(await screen.until(() => opened.length === 1));
        assert.equal(sheetTitle(screen), undefined);
      }),
    );
  });

  for (const [code, status] of [
    ['NETWORK_ERROR', 0],
    ['HTTP_500', 500],
  ] as const) {
    test(`${name} PDF 만드는 중 다시 읽기가 ${code} 로 실패하면 바로 멈추고 버튼이 풀린다. 눌러 또 실패하면 실패 알림창`, async () => {
      await withFastPolls(() =>
        withTabs(async (opened) => {
          setClosedScenario('pdfGenerating');
          const screen = await openScreen(ROUTE, { contractId, view }, newClient(), 'web');
          assert.ok(await screen.until(() => making(screen)));
          let reads = 0;
          patch('closedStoryPayoff', () => () => {
            reads += 1;
            throw apiError(code, '요청을 처리하지 못했어요.', status);
          });
          assert.ok(await screen.until(() => canPressPdf(screen, SAVE)));
          await screen.wait(700);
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
        }),
      );
    });
  }
}
