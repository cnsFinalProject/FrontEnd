// 차용증 보기 F4n 과 PDF 뷰어를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 파일로 넘기는 것(lib/pdfFile)만 가짜로 바꿔 무엇을 몇 번 넘겼는지 센다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Contract from '../../../../api/mock/fixtures/contract.ts';
import type * as NegotiateMock from '../../../../api/mock/fixtures/negotiate.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { SignedDocument } from '../../../../types/index.ts';
import type * as ToastStore from '../../../../ui/toast.ts';
import { closeScreens, openScreen, query, real, setCanGoBack, setFocused } from '../../../connect/shared/testing/renderScreen.ts';
import { watchToasts } from '../testing/signing.ts';

const { BORROWER_CONTRACT_ID, MINJAE_CONTRACT_ID } = real<typeof Contract>('api/mock/fixtures/contract');
const { NEGOTIATE_SEED_IDS, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { useDevState } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { apiError } = real<{ apiError: (code: string, message: string, status: number) => unknown }>('api/client');
const api = real<Record<string, unknown>>('api/document');
const file = real<{ savePdfOnWeb: unknown; openPdfOutside: unknown }>('lib/pdfFile');

const PAPER = { path: 'features/sign/shared/F4nDocument/F4nDocument', name: 'F4nDocument' };
const VIEWER = { path: 'features/sign/shared/F4nDocument/F4nPdfViewer', name: 'F4nPdfViewer' };
/** 체결, 송금 전 */
const BEFORE = NEGOTIATE_SEED_IDS.recordAgreed;
const CANCELLED = 1305;

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
type Screen = Awaited<ReturnType<typeof openScreen>>;
type SheetProps = { title: string; primary: { label: string; onPress: () => void }; onClose: () => void };
const pressable = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label);
const tap = (screen: Screen, label: string) => screen.run(() => (pressable(screen, label)?.onPress as () => void)());
const sheetTitle = (screen: Screen) => (screen.sheet() as SheetProps | undefined)?.title;
const ready = (screen: Screen) => screen.until(() => Boolean(pressable(screen, 'PDF 보기')));

const saved = { ...api };
const savedFile = { ...file };
let handed: string[] = [];
let toasts = watchToasts();

test.beforeEach(() => {
  resetNegotiateMock();
  handed = [];
  file.savePdfOnWeb = (_bytes: Uint8Array, name: string) => void handed.push(name);
  file.openPdfOutside = async (url: string) => void handed.push(url);
  useToastStore.setState(useToastStore.getInitialState());
  toasts = watchToasts();
});
test.afterEach(async () => {
  await closeScreens();
  toasts.stop();
  useDevState.getState().reset();
  Object.assign(api, { getSignedDocument: saved.getSignedDocument, fetchSignedBytes: saved.fetchSignedBytes, getContractDocuments: saved.getContractDocuments });
  Object.assign(file, savedFile);
});

test('상환 중: 문서번호, 일정, 기록이 보이고 내려받으면 파일 하나와 토스트', async () => {
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await ready(screen));
  assert.ok(screen.has('L-20261207-0043') && screen.has('지금 약속') && screen.has('체결 기록'));
  assert.equal(screen.has('송금이 끝나면 열려요'), false);
  const press = pressable(screen, '내려받기')?.onPress as () => void;
  await screen.run(() => (press(), press()));
  assert.ok(await screen.until(() => handed.length > 0));
  assert.deepEqual(handed, ['L-20261207-0043.pdf']);
  assert.deepEqual(toasts.messages, ['차용증 PDF를 내려받았어요']);
});

test('앱은 새로 읽은 주소를 다른 앱으로 열고 「열었어요」', async () => {
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'ios');
  assert.ok(await ready(screen));
  await tap(screen, '내려받기');
  assert.ok(await screen.until(() => handed.length === 1));
  assert.deepEqual(toasts.messages, ['차용증 PDF를 열었어요']);
});

test('송금 전: 잠김 글이 보이고 누르면 a1, 파일은 넘기지 않는다. 그사이 송금이 끝났으면 바로 내려받는다', async () => {
  const screen = await openScreen(PAPER, { contractId: BEFORE }, newClient(), 'web');
  assert.ok(await ready(screen));
  assert.ok(screen.has('송금이 끝나면 열려요'));
  await tap(screen, '내려받기');
  assert.ok(await screen.until(() => sheetTitle(screen) === '내려받기는 잠겨 있어요'));
  assert.deepEqual(handed, []);
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.equal(sheetTitle(screen), undefined);

  const read = saved.getSignedDocument as (id: number, version: number) => Promise<SignedDocument>;
  api.getSignedDocument = async (id: number, version: number) => ({ ...(await read(id, version)), downloadable: true });
  await tap(screen, '내려받기');
  assert.ok(await screen.until(() => handed.length === 1));
  assert.equal(sheetTitle(screen), undefined);
  assert.equal(screen.has('송금이 끝나면 열려요'), false);
});

test('취소된 약속: 「지금 약속」이 없고 송금이 끝나면 열린다고 하지 않는다', async () => {
  const screen = await openScreen(PAPER, { contractId: CANCELLED }, newClient(), 'web');
  assert.ok(await ready(screen));
  assert.equal(screen.has('지금 약속'), false);
  assert.equal(screen.has('열려요'), false);
  assert.ok(screen.has('취소돼서 내려받을 수 없어요'));
});

test('PDF 만드는 중(GENERATING, 409)이면 버튼이 꺼지고, 다 되면 한 번 알린 뒤 「PDF 보기」로 뷰어', async () => {
  for (const conflict of [false, true]) {
    if (conflict) api.getSignedDocument = async () => Promise.reject(apiError('DOCUMENT_GENERATING', '', 409));
    else useDevState.setState({ signedPdfMaking: true });
    useToastStore.setState(useToastStore.getInitialState());
    const before = toasts.messages.length;
    const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
    assert.ok(await screen.until(() => Boolean(pressable(screen, 'PDF 만드는 중'))));
    assert.deepEqual([pressable(screen, 'PDF 만드는 중')?.disabled, pressable(screen, '내려받기')?.disabled], [true, true]);
    api.getSignedDocument = saved.getSignedDocument;
    useDevState.setState({ signedPdfMaking: false });
    assert.ok(await screen.until(() => toasts.messages.length > before, 8_000));
    assert.deepEqual(toasts.messages.slice(before), ['차용증 PDF가 준비됐어요']);
    await screen.run(() => useToastStore.getState().current?.action?.onPress());
    assert.deepEqual(screen.navigations.at(-1)?.to, { pathname: '/contract/[id]/sign/document', params: { id: String(MINJAE_CONTRACT_ID), pdf: '1' } });
    await screen.close();
  }
});

test('가려지면 만드는 중 다시 읽기를 멈추고, 돌아오면 다시 읽는다', async () => {
  let reads = 0;
  api.getSignedDocument = async () => ((reads += 1), Promise.reject(apiError('DOCUMENT_GENERATING', '', 409)));
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await screen.until(() => reads === 1));
  await screen.run(() => setFocused(false));
  await screen.wait(3_500);
  assert.equal(reads, 1);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => reads === 2));
});

test('받는 사이 화면을 떠나거나 가려지면 파일도 토스트도 알림창도 없다', async () => {
  for (const leave of ['close', 'blur'] as const) {
    const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
    assert.ok(await ready(screen));
    await tap(screen, '내려받기');
    await (leave === 'close' ? screen.close() : screen.run(() => setFocused(false)));
    await screen.wait(1_000);
    assert.deepEqual([handed, toasts.messages, sheetTitle(screen)], [[], [], undefined], leave);
    await screen.run(() => setFocused(true));
  }
});

test('받기 실패는 다시 내려받기, 만료된 주소(403)는 알리지 않고 새 주소로 받는다', async () => {
  useDevState.setState({ signedPdfFail: true });
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await ready(screen));
  await tap(screen, '내려받기');
  assert.ok(await screen.until(() => sheetTitle(screen) === '차용증 PDF를 내려받지 못했어요'));
  useDevState.setState({ signedPdfFail: false, signedPdfExpired: true });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => handed.length === 1));
  assert.equal(sheetTitle(screen), undefined);
});

test('볼 수 없음은 예전 값이 있어도 a2, 받는 사이 볼 수 없게 되면 넘기지 않는다', async () => {
  const client = newClient();
  const screen = await openScreen(PAPER, { contractId: BORROWER_CONTRACT_ID }, client, 'web');
  assert.ok(await ready(screen));
  await tap(screen, '내려받기');
  useDevState.setState({ notParty: true });
  await screen.run(() => client.refetchQueries({ queryKey: ['documents', 'contract', BORROWER_CONTRACT_ID] }));
  assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
  await screen.wait(1_000);
  assert.deepEqual([handed, toasts.messages], [[], []]);
});

test('못 읽으면 a1 에서 다시 불러오고, 잘못된 번호는 a2, 서명 전이면 「아직 차용증이 없어요」', async () => {
  useDevState.setState({ networkError: true });
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요'));
  useDevState.setState({ networkError: false });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await ready(screen));

  const bad = await openScreen(PAPER, { contractId: undefined }, newClient(), 'web');
  assert.equal(sheetTitle(bad), '이 약속을 볼 수 없어요');

  const early = await openScreen(PAPER, { contractId: 4005 }, newClient(), 'web');
  assert.ok(await early.until(() => sheetTitle(early) === '아직 차용증이 없어요'));
  await early.run(() => (early.sheet() as SheetProps).primary.onPress());
  assert.deepEqual(early.navigations.at(-1), { how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: '4005' } } });
});

test('뒤로: 열었던 화면, 없으면 약속 상세. 협상 기록 줄은 F3e', async () => {
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await ready(screen));
  setCanGoBack(false);
  await screen.back();
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]', params: { id: String(MINJAE_CONTRACT_ID) } } }]);
  const again = await openScreen(PAPER, { contractId: BEFORE }, newClient(), 'web');
  assert.ok(await again.until(() => Boolean(pressable(again, '협상 기록, 1~2차 제안'))));
  await tap(again, '협상 기록, 1~2차 제안');
  assert.deepEqual(again.navigations.at(-1)?.to, { pathname: '/contract/[id]/negotiate/history', params: { id: String(BEFORE) } });
});

test('뷰어: 송금 전에도 PDF 는 보이고 내려받기만 잠긴다. 닫기는 연 화면, 없으면 차용증 보기', async () => {
  const screen = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'web');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
  assert.equal(screen.parts('PdfView')[0].hideToolbar, true);
  assert.equal(screen.canPress('PDF 내려받기'), false);
  assert.ok(await screen.until(() => screen.has('송금이 끝나면 열려요')));
  setCanGoBack(false);
  await tap(screen, '닫기');
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/sign/document', params: { id: String(BEFORE) } } }]);
});

test('뷰어: 대체된 판도 열고, 만료된 주소는 새로 받고, 실패하면 다시 불러온다', async () => {
  useDevState.setState({ signedPdfExpired: true });
  const old = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 1 }, newClient(), 'web');
  assert.ok(await old.until(() => old.parts('PdfView').length === 1));
  assert.ok(old.has('L-20261119-0042.pdf') && old.has('처음 차용증, 두 사람 서명'));
  await old.close();

  useDevState.setState({ signedPdfExpired: false, signedPdfFail: true });
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
  assert.ok(await screen.until(() => screen.has('PDF를 불러오지 못했어요')));
  useDevState.setState({ signedPdfFail: false });
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
  // 그리다 실패(앱 웹뷰)해도 다시 불러온다
  await screen.run(() => (screen.parts('PdfView')[0].onError as () => void)());
  assert.ok(screen.has('PDF를 불러오지 못했어요'));
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
});

test('뷰어: 만드는 중이었다가 준비되면 저절로 그린다', async () => {
  useDevState.setState({ signedPdfMaking: true });
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
  assert.ok(await screen.until(() => screen.has('PDF를 만드는 중이에요')));
  useDevState.setState({ signedPdfMaking: false });
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1, 8_000));
});
