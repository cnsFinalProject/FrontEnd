// 차용증 보기 F4n 과 PDF 뷰어를 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 파일로 넘기는 것(lib/pdfFile)만 가짜로 바꿔 무엇을 몇 번 넘겼는지 센다.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type * as Received from '../../../../api/mock/fixtures/bundleReceived.ts';
import type * as Change from '../../../../api/mock/fixtures/change.ts';
import type * as Contract from '../../../../api/mock/fixtures/contract.ts';
import type * as Helper from '../../../../api/mock/fixtures/helper.ts';
import type * as NegotiateMock from '../../../../api/mock/fixtures/negotiate.ts';
import type * as TransferLog from '../../../../api/mock/fixtures/transferLog.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { ContractDetail, DocumentList, InstallmentList, SignedDocument } from '../../../../types/index.ts';
import type * as ToastStore from '../../../../ui/toast.ts';
import { closeScreens, fakePackage, openScreen as openRealClock, query, real, setCanGoBack, setFocused } from '../../../connect/shared/testing/renderScreen.ts';
import { watchToasts } from '../testing/signing.ts';

/** 안드로이드 앱에 PDF 를 그리는 부품이 있는지(없음 = Expo Go, 옛 개발 빌드). 개발 모드에서만 본다 */
let builtIn = true;
fakePackage('react-native', { UIManager: { hasViewManagerConfig: (name: string) => builtIn && name === 'RNPdfRendererView' } });
/** 그 앱을 개발 모드로 흉내 내 돌린다 */
async function onAndroidDev(has: boolean, work: () => Promise<void>): Promise<void> {
  const g = globalThis as { __DEV__?: boolean };
  g.__DEV__ = true;
  builtIn = has;
  try {
    await work();
  } finally {
    g.__DEV__ = false;
    builtIn = true;
  }
}

/** 이 시험이 가짜 시계로 도는지. 켠 시험은 목업 지연을 실제로 기다리지 않는다 */
let clockOn = false;
function startClock(): void {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: Date.now() });
  clockOn = true;
}
function stopClock(): void {
  if (clockOn) mock.timers.reset();
  clockOn = false;
}
/** 시계를 10ms 씩 돌린다. 사이사이 약속(promise)이 끝나게 두어 이어서 거는 타이머가 제때 걸린다 */
async function pass(ms: number): Promise<void> {
  const settled = () => new Promise<void>((resolve) => setImmediate(resolve));
  await settled();
  for (let left = ms; left > 0; left -= 10) {
    mock.timers.tick(Math.min(10, left));
    await settled();
  }
}
/** openScreen 과 같고, startClock 을 부른 시험에서는 wait 와 until 이 가짜 시계를 돌린다 */
async function openScreen(...args: Parameters<typeof openRealClock>): ReturnType<typeof openRealClock> {
  const screen = await openRealClock(...args);
  if (!clockOn) return screen;
  const wait = async (ms: number) => {
    await Promise.all([screen.wait(ms), pass(ms)]);
  };
  const until = async (done: () => boolean, ms = 5_000) => {
    for (let passed = 0; passed < ms && !done(); passed += 50) await wait(50);
    return done();
  };
  return { ...screen, wait, until };
}

const { BORROWER_CONTRACT_ID, LENDER_CONTRACT_ID, MINJAE_CONTRACT_ID } = real<typeof Contract>('api/mock/fixtures/contract');
const { NEGOTIATE_SEED_IDS, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { seedMockChange, answerMockChange, resetChangeMock } = real<typeof Change>('api/mock/fixtures/change');
const { HELPER_DOYUN_CONTRACT_ID, HELPER_YUNA_CONTRACT_ID, helperStoryDocuments } = real<typeof Helper>('api/mock/fixtures/helper');
const { RECEIVED_CONTRACT_ID, setReceivedScenario } = real<typeof Received>('api/mock/fixtures/bundleReceived');
const { documentLists } = real<{ documentLists: Record<number, DocumentList> }>('api/mock/fixtures/document');
const contractApi = real<{ getContract: (id: number) => Promise<ContractDetail>; getInstallments: (id: number) => Promise<InstallmentList> }>('api/contract');
const transferLog = real<typeof TransferLog>('api/mock/fixtures/transferLog');
const { setTransferLogScenario } = transferLog;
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
/** a1 의 둘째 줄 */
const lockedRest = (screen: Screen) => (screen.sheet() as { body?: { props: { children: string[] } } } | undefined)?.body?.props.children[1];
const ready = (screen: Screen) => screen.until(() => Boolean(pressable(screen, 'PDF 보기')));

/** 서명한 원문과 다를 때의 가안 글: 차용증 보기의 알림창, 7n 과 뷰어의 그 자리 */
const BROKEN_TITLE = '차용증을 열 수 없어요';
const BROKEN_TEXT = '보관된 PDF가 서명한 원문과 달라서 열지 않았어요';

const saved = { ...api };
const readSigned = saved.getSignedDocument as (id: number, version: number) => Promise<SignedDocument>;
const readList = saved.getContractDocuments as (id: number) => Promise<DocumentList>;
const { getContract: readContract, getInstallments: readRows } = contractApi;
const savedFile = { ...file };
let handed: string[] = [];
let toasts = watchToasts();

test.beforeEach(() => {
  resetNegotiateMock();
  resetChangeMock();
  handed = [];
  file.savePdfOnWeb = (_bytes: Uint8Array, name: string) => void handed.push(name);
  file.openPdfOutside = async (url: string) => void handed.push(url);
  useToastStore.setState(useToastStore.getInitialState());
  toasts = watchToasts();
});
test.afterEach(async () => {
  await closeScreens();
  stopClock();
  toasts.stop();
  useDevState.getState().reset();
  Object.assign(api, { getSignedDocument: saved.getSignedDocument, fetchSignedBytes: saved.fetchSignedBytes });
  Object.assign(file, savedFile);
  resetChangeMock();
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

  api.getSignedDocument = async (id: number, version: number) => ({ ...(await readSigned(id, version)), downloadable: true });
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

test('받는 사이 그 차용증만 볼 수 없게 되거나(404) 원문과 다르다고 하면 넘기지 않는다. 통신 오류가 뒤따라도 같다. 새로 읽어 성공하면 404 는 넘기고 원문과 다름은 넘기지 않는다', async () => {
  const fetchBytes = saved.fetchSignedBytes as (...input: unknown[]) => Promise<Uint8Array>;
  const key = ['documents', 'paper', MINJAE_CONTRACT_ID, 1];
  for (const file of [PAPER, VIEWER]) {
    for (const [code, then] of [['DOCUMENT_NOT_FOUND', null], ['DOCUMENT_NOT_FOUND', 'network'], ['VERSION_NOT_FOUND', 'network'], ['HTTP_404', 'network'], ['DOCUMENT_NOT_FOUND', 'success'], ['DOCUMENT_INTEGRITY_FAILED', 'network'], ['DOCUMENT_INTEGRITY_FAILED', 'success']] as const) {
      const name = `${file.name} ${code} ${then ?? ''}`;
      const client = newClient();
      const screen = await openScreen(file, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
      const shown = () => screen.parts('PdfView').length === 1 || Boolean(pressable(screen, 'PDF 보기'));
      assert.ok(await screen.until(shown), name);
      let release = () => undefined as void;
      const held = new Promise<void>((resolve) => (release = resolve));
      let fetching = false;
      let finished = false;
      const paperBroken = code === 'DOCUMENT_INTEGRITY_FAILED';
      api.fetchSignedBytes = async (...input: unknown[]) => {
        // 붙들어 두는 것은 내려받기뿐. 원문과 다르다가 풀리면 뷰어는 그릴 PDF 를 새로 받는다
        if (fetching) return fetchBytes(...input);
        fetching = true;
        await held;
        return fetchBytes(...input).finally(() => (finished = true));
      };
      await (file === PAPER ? tap(screen, '내려받기') : screen.press('PDF 내려받기'));
      assert.ok(await screen.until(() => fetching), name);
      const reread = (answer: unknown) => {
        api.getSignedDocument = answer;
        // 원문과 다른 판은 화면이 스스로 다시 읽지 않는다. 다른 곳이 읽어 답이 바뀐 것으로 본다
        if (paperBroken) return screen.run(() => client.fetchQuery({ queryKey: key, queryFn: () => (answer as typeof readSigned)(MINJAE_CONTRACT_ID, 1), gcTime: 0, staleTime: 0, retry: false }).catch(() => undefined));
        return screen.run(() => client.refetchQueries({ queryKey: key, exact: true }));
      };
      await reread(async () => Promise.reject(apiError(code, '', code === 'DOCUMENT_INTEGRITY_FAILED' ? 500 : 404)));
      // 약속은 볼 수 있으므로 그 판만 없으면 a2 가 아니다. 뷰어는 차용증 보기로 보낸다
      const hidden = () => {
        if (shown()) return false;
        if (code === 'HTTP_404') return sheetTitle(screen) === '이 약속을 볼 수 없어요';
        if (code === 'DOCUMENT_INTEGRITY_FAILED') return file === PAPER ? sheetTitle(screen) === BROKEN_TITLE : screen.has(BROKEN_TEXT);
        return file === PAPER ? sheetTitle(screen) === '약속을 불러오지 못했어요' : screen.navigations.at(-1)?.how === 'replace';
      };
      assert.ok(await screen.until(hidden), `${name} 감춤`);
      if (then === 'network') {
        await reread(async () => Promise.reject(apiError('NETWORK_ERROR', '', 0)));
        assert.ok(hidden(), `${name} 그대로 감춤`);
      }
      if (then === 'success') {
        await reread(saved.getSignedDocument);
        assert.ok(await screen.until(shown), `${name} 다시 보임`);
      }
      await screen.run(release);
      assert.ok(await screen.until(() => finished), name);
      await screen.wait(50);
      const given = [['L-20261207-0043.pdf'], ['차용증 PDF를 내려받았어요']];
      // 원문과 다르다는 답 전에 받기 시작한 파일은 그 뒤 성공해도 넘기지 않는다. 다시 누르면 새로 받아 넘긴다
      assert.deepEqual([handed, toasts.messages], then === 'success' && !paperBroken ? given : [[], []], name);
      if (then === 'success' && paperBroken) {
        await (file === PAPER ? tap(screen, '내려받기') : screen.press('PDF 내려받기'));
        assert.ok(await screen.until(() => handed.length === 1), name);
        assert.deepEqual([handed, toasts.messages], given, name);
      }
      await screen.close();
      Object.assign(api, { getSignedDocument: saved.getSignedDocument, fetchSignedBytes: saved.fetchSignedBytes });
      handed = [];
      toasts.stop();
      toasts = watchToasts();
    }
  }
});

test('보관한 PDF 가 서명한 원문과 다르면(DOCUMENT_INTEGRITY_FAILED) 내용도 PDF 도 보이지 않고 다시 불러오라고 하지 않는다. 저절로 다시 읽지도 않는다', async () => {
  let reads = 0;
  useDevState.setState({ signedPdfBroken: true });
  api.getSignedDocument = async (id: number, version: number) => ((reads += 1), readSigned(id, version));
  // 송금 전 약속은 풀리기를 기다리며 5초마다 다시 읽는다. 그것도 멈춘다
  for (const id of [MINJAE_CONTRACT_ID, BEFORE]) {
    const screen = await openScreen(PAPER, { contractId: id }, newClient(), 'web');
    assert.ok(await screen.until(() => sheetTitle(screen) === BROKEN_TITLE));
    const sheet = screen.sheet() as SheetProps & { secondary?: unknown };
    assert.deepEqual([sheet.primary.label, sheet.secondary], ['약속 보기', undefined]);
    assert.deepEqual([screen.has('빌린 돈'), Boolean(pressable(screen, 'PDF 보기'))], [false, false]);
    const before = reads;
    await screen.wait(5_500);
    assert.equal(reads, before);
    await screen.run(() => sheet.primary.onPress());
    assert.deepEqual(screen.navigations, [{ how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: String(id) } } }]);
    await screen.close();
  }
  const viewer = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
  assert.ok(await viewer.until(() => viewer.has(BROKEN_TEXT)));
  assert.deepEqual([viewer.parts('PdfView').length, viewer.has('다시 불러오기'), viewer.canPress('PDF 내려받기'), viewer.navigations], [0, false, false, []]);
});

test('뷰어: PDF 를 보던 중 원문과 다르다고 하면 받은 PDF 를 지우고, 서버가 고친 뒤에는 새로 받은 PDF 만 그린다', async () => {
  let downloads = 0;
  let reads = 0;
  api.getSignedDocument = async (id: number, version: number) => ((reads += 1), readSigned(id, version));
  api.fetchSignedBytes = async () => new Uint8Array([(downloads += 1)]);
  const client = newClient();
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
  const drawn = () => screen.parts('PdfView').map((part) => [...(part.bytes as Uint8Array)]);
  const reread = () => screen.run(() => client.refetchQueries({ queryKey: ['documents', 'paper', MINJAE_CONTRACT_ID, 1], exact: true }));
  assert.ok(await screen.until(() => drawn().length === 1));
  assert.deepEqual([drawn(), reads], [[[1]], 1]);
  useDevState.setState({ signedPdfBroken: true });
  await reread();
  assert.ok(await screen.until(() => screen.has(BROKEN_TEXT)));
  await screen.wait(300);
  assert.deepEqual([drawn(), client.getQueryData(['documents', 'paperPdf', MINJAE_CONTRACT_ID, 1]), downloads, reads], [[], undefined, 1, 2]);
  await screen.close();
  await screen.wait(50);
  useDevState.setState({ signedPdfBroken: false });
  const again = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
  assert.ok(await again.until(() => again.parts('PdfView').length === 1));
  assert.deepEqual([[...(again.parts('PdfView')[0].bytes as Uint8Array)], downloads, reads], [[2], 2, 3]);
});

test('원문과 다른 판은 다른 화면에서 돌아오거나 무효화돼도 다시 읽지 않는다. 화면을 새로 열면 읽어, 서버가 고쳤으면 보인다', async () => {
  for (const file of [PAPER, VIEWER]) {
    let reads = 0;
    api.getSignedDocument = async (id: number, version: number) => ((reads += 1), readSigned(id, version));
    useDevState.setState({ signedPdfBroken: true });
    const client = newClient();
    const screen = await openScreen(file, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
    const hidden = () => (file === PAPER ? sheetTitle(screen) === BROKEN_TITLE : screen.has(BROKEN_TEXT));
    assert.ok(await screen.until(hidden), file.name);
    useDevState.setState({ signedPdfBroken: false });
    await screen.run(() => setFocused(false));
    await screen.run(() => setFocused(true));
    await screen.run(() => client.invalidateQueries({ queryKey: ['documents'] }));
    await screen.wait(1_000);
    assert.deepEqual([reads, hidden()], [1, true], file.name);
    await screen.close();
    await screen.wait(50);
    const again = await openScreen(file, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
    assert.ok(await again.until(() => again.parts('PdfView').length === 1 || Boolean(pressable(again, 'PDF 보기'))), file.name);
    await again.close();
  }
});

test('약속만 못 읽었을 때 「다시 불러오기」는 원문과 다른 판을 다시 읽지 않는다', async () => {
  let reads = 0;
  api.getSignedDocument = async () => ((reads += 1), Promise.reject(apiError('DOCUMENT_INTEGRITY_FAILED', '', 500)));
  const client = newClient();
  client.setQueryData(['documents', 'contract', MINJAE_CONTRACT_ID], await readList(MINJAE_CONTRACT_ID));
  useDevState.setState({ networkError: true });
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
  assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요' && reads === 1));
  useDevState.setState({ networkError: false });
  await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
  assert.ok(await screen.until(() => sheetTitle(screen) === BROKEN_TITLE));
  await screen.wait(300);
  assert.equal(reads, 1);
});

test('약속을 볼 수 없으면(NOT_PARTY) 판이 없다는 답이 뒤따라도 뷰어는 이동하지 않고, 차용증 보기는 목록을 다시 읽지 않는다', async () => {
  // 차용증의 답이 약속의 답보다 늦게 온다
  api.getSignedDocument = async () => {
    await new Promise((done) => setTimeout(done, 800));
    throw apiError('DOCUMENT_NOT_FOUND', '', 404);
  };
  const list = ['documents', 'contract', BORROWER_CONTRACT_ID];
  const items = await readList(BORROWER_CONTRACT_ID);
  useDevState.setState({ notParty: true });
  for (const file of [PAPER, VIEWER]) {
    const client = newClient();
    client.setQueryData(list, items);
    const screen = await openScreen(file, { contractId: BORROWER_CONTRACT_ID, version: 2 }, client, 'web');
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'), file.name);
    await screen.wait(1_500);
    assert.equal(client.getQueryState(['documents', 'paper', BORROWER_CONTRACT_ID, 2])?.status, 'error', file.name);
    assert.deepEqual([sheetTitle(screen), screen.navigations, client.getQueryState(list)?.errorUpdateCount], ['이 약속을 볼 수 없어요', [], 1], file.name);
    await screen.close();
  }
});

test('내려받으려고 새로 읽었더니 원문과 다르면, 실패 알림창(다시 내려받기) 대신 보이던 내용을 감추고 알린다', async () => {
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await ready(screen));
  useDevState.setState({ signedPdfBroken: true });
  await tap(screen, '내려받기');
  assert.ok(await screen.until(() => sheetTitle(screen) === BROKEN_TITLE));
  await screen.wait(300);
  assert.deepEqual([(screen.sheets() as (SheetProps & { visible: boolean })[]).filter(({ visible }) => visible).length, screen.has('빌린 돈'), handed, toasts.messages], [1, false, [], []]);
});

test('지금 판이 없다고 하면 문서 목록을 저절로 한 번만 다시 읽는다. 목록에 그대로 있으면 되풀이하지 않고, 「다시 불러오기」를 누를 때만 또 읽는다', async () => {
  for (const code of ['DOCUMENT_NOT_FOUND', 'VERSION_NOT_FOUND']) {
    // 처음부터 없음, 보던 중 없어짐. 송금 전 약속은 5초마다 차용증을 다시 읽는 화면이라 그것도 멈추는지 같이 본다
    for (const [id, seen] of [[BEFORE, false], [MINJAE_CONTRACT_ID, false], [MINJAE_CONTRACT_ID, true]] as const) {
      const name = `${code} ${id} ${seen}`;
      const client = newClient();
      const lists = () => client.getQueryState(['documents', 'contract', id])?.dataUpdateCount;
      let reads = 0;
      const gone = async () => ((reads += 1), Promise.reject(apiError(code, '', 404)));
      if (!seen) api.getSignedDocument = gone;
      const screen = await openScreen(PAPER, { contractId: id }, client, 'web');
      if (seen) {
        assert.ok(await ready(screen), name);
        api.getSignedDocument = gone;
        await screen.run(() => client.refetchQueries({ queryKey: ['documents', 'paper', id, 1], exact: true }));
      }
      assert.ok(await screen.until(() => sheetTitle(screen) === '약속을 불러오지 못했어요' && lists() === 2), name);
      assert.equal(screen.has('빌린 돈'), false, name);
      await screen.wait(5_500);
      assert.deepEqual([lists(), reads, screen.navigations], [2, 1, []], name);
      await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
      assert.ok(await screen.until(() => lists() === 3 && reads === 2), name);
      await screen.wait(300);
      assert.deepEqual([lists(), reads], [3, 2], name);
      api.getSignedDocument = saved.getSignedDocument;
      await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
      assert.ok(await ready(screen), name);
      await screen.close();
    }
  }
});

test('볼 수 없음(NOT_PARTY)이 온 뒤 그 판이 없다거나 원문과 다르다고 해도 a2 그대로. 새로 연 뷰어도 같다', async () => {
  const key = ['documents', 'paper', MINJAE_CONTRACT_ID, 1];
  for (const code of ['DOCUMENT_NOT_FOUND', 'VERSION_NOT_FOUND', 'DOCUMENT_INTEGRITY_FAILED']) {
    const client = newClient();
    const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
    assert.ok(await ready(screen), code);
    const reread = (failure: unknown) => {
      api.getSignedDocument = async () => Promise.reject(failure);
      return screen.run(() => client.refetchQueries({ queryKey: key, exact: true }));
    };
    await reread(apiError('NOT_PARTY', '', 403));
    assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'), code);
    await reread(apiError(code, '', 404));
    await screen.wait(300);
    assert.equal(sheetTitle(screen), '이 약속을 볼 수 없어요', code);
    const viewer = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
    await viewer.wait(300);
    assert.deepEqual([sheetTitle(viewer), viewer.parts('PdfView').length, viewer.navigations], ['이 약속을 볼 수 없어요', 0, []], code);
    await viewer.close();
    await screen.close();
    api.getSignedDocument = saved.getSignedDocument;
  }
});

test('코드 없는 404 뒤에 그 판이 없다거나 원문과 다르다고 하면 그 안내로 바뀐다. 내용은 계속 감춘다', async () => {
  for (const [code, status, title] of [['DOCUMENT_NOT_FOUND', 404, '약속을 불러오지 못했어요'], ['DOCUMENT_INTEGRITY_FAILED', 500, BROKEN_TITLE]] as const) {
    const client = newClient();
    const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
    assert.ok(await ready(screen), code);
    for (const [failure, want] of [[apiError('HTTP_404', '', 404), '이 약속을 볼 수 없어요'], [apiError(code, '', status), title]] as const) {
      api.getSignedDocument = async () => Promise.reject(failure);
      await screen.run(() => client.refetchQueries({ queryKey: ['documents', 'paper', MINJAE_CONTRACT_ID, 1], exact: true }));
      assert.ok(await screen.until(() => sheetTitle(screen) === want), `${code} ${want}`);
      assert.deepEqual([screen.has('빌린 돈'), Boolean(pressable(screen, 'PDF 보기'))], [false, false], code);
    }
    await screen.close();
    api.getSignedDocument = saved.getSignedDocument;
  }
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

// 상환 중인 약속을 빌려준 쪽과 빌린 쪽에서
for (const [who, contractId, version, file] of [
  ['빌려준 쪽', MINJAE_CONTRACT_ID, 1, 'L-20261207-0043.pdf'],
  ['빌린 쪽', BORROWER_CONTRACT_ID, 2, 'L-20261119-0042-2.pdf'],
] as const) {
  test(`뷰어(${who}): PDF 보기와 내려받기가 겹치고 주소가 만료돼도 하나만 403 이고, 둘 다 끝까지 된다`, async () => {
    const read = saved.fetchSignedBytes as (id: number, version: number, url: string, signal?: AbortSignal) => Promise<Uint8Array>;
    useDevState.setState({ signedPdfExpired: true });
    const results: string[] = [];
    let running = 0;
    let most = 0;
    let both = () => undefined as void;
    const started = new Promise<void>((resolve) => (both = resolve));
    api.fetchSignedBytes = async (...input: Parameters<typeof read>) => {
      running += 1;
      most = Math.max(most, running);
      if (running === 2) both();
      await started; // 보기와 내려받기가 모두 받기를 시작할 때까지 첫 받기를 붙들어 겹치게 한다
      try {
        const bytes = await read(...input);
        results.push('ok');
        return bytes;
      } catch (error) {
        results.push(String((error as { status?: number }).status));
        throw error;
      } finally {
        running -= 1;
      }
    };
    const screen = await openScreen(VIEWER, { contractId, version }, newClient(), 'web');
    assert.ok(await screen.until(() => running === 1 && screen.canPress('PDF 내려받기')));
    assert.equal(screen.parts('PdfView').length, 0);
    await screen.press('PDF 내려받기');
    assert.ok(await screen.until(() => screen.parts('PdfView').length === 1 && handed.length === 1));
    assert.equal(most, 2);
    assert.deepEqual([...results].sort(), ['403', 'ok', 'ok']);
    assert.deepEqual(handed, [file]);
    assert.deepEqual(toasts.messages, ['차용증 PDF를 내려받았어요']);
    assert.equal(screen.has('PDF를 불러오지 못했어요'), false);
  });
}

test('뷰어: 만드는 중이었다가 준비되면 저절로 그린다', async () => {
  useDevState.setState({ signedPdfMaking: true });
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
  assert.ok(await screen.until(() => screen.has('PDF를 만드는 중이에요')));
  useDevState.setState({ signedPdfMaking: false });
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1, 8_000));
});

test('뷰어: PDF 를 앱 안에서 못 보는 기기에는 만드는 중에 「여기에 보여요」라고 하지 않는다', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator') as PropertyDescriptor;
  useDevState.setState({ signedPdfMaking: true });
  try {
    for (const [platform, userAgent, here] of [['web', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', true], ['ios', '', true], ['web', 'Mozilla/5.0 (Linux; Android 10; K) Mobile', false], ['android', '', true]] as const) {
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent, maxTouchPoints: 0 } });
      const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), platform);
      assert.ok(await screen.until(() => screen.has('PDF를 만드는 중이에요')), platform);
      assert.equal(screen.has('다 되면 여기에 보여요'), here, `${platform} ${userAgent}`);
      await screen.close();
    }
  } finally {
    Object.defineProperty(globalThis, 'navigator', before);
  }
});

test('차용증 보기: PDF 를 앱 안에서 못 보는 휴대폰 웹에는 만드는 중에 「여기서 열 수 있어요」라고 하지 않는다', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator') as PropertyDescriptor;
  useDevState.setState({ signedPdfMaking: true });
  try {
    for (const [platform, userAgent, maxTouchPoints, here] of [
      ['web', 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 0, true],
      ['ios', '', 0, true],
      ['android', '', 0, true],
      ['web', 'Mozilla/5.0 (Linux; Android 10; K) Mobile', 5, false],
      ['web', 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5, false],
      ['web', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5, false],
    ] as const) {
      Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent, maxTouchPoints } });
      const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), platform);
      assert.ok(await screen.until(() => screen.has('PDF를 만드는 중이에요')), platform);
      assert.equal(screen.has('다 되면 여기서 열 수 있어요'), here, `${platform} ${userAgent}`);
      await screen.close();
    }
  } finally {
    Object.defineProperty(globalThis, 'navigator', before);
  }
});

test('금액과 일정은 그 차용증의 조건(terms)으로 그린다', async () => {
  // 약속 값과 다른 조건을 줘도 조건대로
  api.getSignedDocument = async (id: number, version: number) => ({
    ...(await readSigned(id, version)),
    terms: { amount: 70_000, installments: [{ label: '2-1', dueDate: '2027-02-28', amount: 70_000 }] },
  });
  const screen = await openScreen(PAPER, { contractId: BORROWER_CONTRACT_ID }, newClient(), 'web');
  assert.ok(await ready(screen));
  assert.equal(screen.parts('SumRow')[0].amount, '7만 원');
  assert.deepEqual((screen.parts('InstallmentList')[0].items as { name: string; amount: string }[]).map((item) => [item.name, item.amount]), [['2-1회차', '7만 원']]);
});

/** 회차를 나누는 변경을 수락한 모습(새 차용증은 아직 서명 전) */
async function acceptChange(contractId: number): Promise<void> {
  const list = await readRows(contractId);
  const newSchedule = list.installments.filter((row) => row.status !== 'PAID' && row.status !== 'SUPERSEDED').map(({ label, dueDate, amount }) => ({ label, dueDate, amount }));
  const change = seedMockChange(await readContract(contractId), list, { type: 'POSTPONE', newSchedule } as Parameters<typeof seedMockChange>[2], '2027-02-21T03:00:00Z');
  const pending = await readList(contractId);
  assert.ok(pending.items.every((item) => item.kind !== 'SIGNED' || item.signedAt !== null), '답을 기다리는 동안은 새 차용증이 없다');
  answerMockChange(change.changeId, 'ACCEPTED', '2027-02-21T04:00:00Z');
}

test('목록에 있는 서명한 차용증은 모두 열린다(도우미 이야기 약속도)', async () => {
  let seen = 0;
  for (const id of [BORROWER_CONTRACT_ID, MINJAE_CONTRACT_ID, BEFORE, CANCELLED, 1301, 1302, 1303, 1306, 1046, 1050, HELPER_DOYUN_CONTRACT_ID, HELPER_YUNA_CONTRACT_ID]) {
    for (const item of (await readList(id)).items.filter((one) => one.kind === 'SIGNED')) {
      const doc = await readSigned(id, item.version as number);
      assert.equal(doc.contractNo, item.docNo, `${id} ${item.docNo}`);
      assert.equal(doc.terms.installments.reduce((sum, row) => sum + row.amount, 0), doc.terms.amount);
      seen += 1;
    }
  }
  assert.ok(seen >= 12);
});

test('변경을 수락했지만 새 차용증 서명 전이면 원래 차용증이 지금 약속이다(F-CTR-28). 체결되면 새 차용증', async () => {
  for (const [id, docNo] of [[HELPER_DOYUN_CONTRACT_ID, 'L-20261119-0042'], [HELPER_YUNA_CONTRACT_ID, 'L-20270209-0031'], [BORROWER_CONTRACT_ID, 'L-20261119-0042-2'], [LENDER_CONTRACT_ID, 'L-20261119-0042-2']] as const) {
    await acceptChange(id);
    const waiting = await readList(id);
    const fresh = waiting.items.find((item) => item.kind === 'SIGNED' && item.signedAt === null);
    assert.ok(fresh, '서명 전 새 차용증이 목록에 있다');
    const screen = await openScreen(PAPER, { contractId: id }, newClient(), 'web');
    assert.ok(await ready(screen), String(id));
    const numbers = () => screen.parts('Text').map((part) => part.children).filter((text) => typeof text === 'string' && text.startsWith('L-'));
    assert.deepEqual(numbers(), [docNo]);
    assert.ok(screen.has('새 차용증은 두 사람이 서명하면 바뀌어요'), `${id} 안내`);

    // 두 사람이 서명해 새 차용증이 체결된 뒤 돌아오면 새 차용증
    const store = helperStoryDocuments(id) ?? documentLists[id];
    const before = store.items;
    store.items = [...before.map((item) => (item.kind === 'SIGNED' ? { ...item, superseded: true } : item)), { ...fresh, signedAt: '2027-02-21T05:00:00Z' }];
    resetChangeMock();
    try {
      await screen.run(() => setFocused(false));
      await screen.run(() => setFocused(true));
      assert.ok(await screen.until(() => numbers()[0] === fresh.docNo), `${id} 새 차용증`);
      assert.equal(screen.has('새 차용증은 두 사람이'), false, `${id} 체결되면 안내 없음`);
      await screen.close();
    } finally {
      store.items = before;
    }
  }
});

test('들어올 때마다 약속과 문서 목록을 다시 읽고, 돌아오면 셋을 같이 다시 읽는다', async () => {
  const client = newClient();
  const counts = () => [['contracts', 'detail', MINJAE_CONTRACT_ID], ['documents', 'contract', MINJAE_CONTRACT_ID], ['documents', 'paper', MINJAE_CONTRACT_ID, 1]].map((key) => client.getQueryState(key)?.dataUpdateCount ?? 0);
  const reached = (screen: Screen, want: number[]) => screen.until(() => counts().join() === want.join());
  const first = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
  assert.ok(await ready(first));
  assert.deepEqual(counts(), [1, 1, 1]);
  await first.run(() => setFocused(false));
  await first.run(() => setFocused(true));
  assert.ok(await reached(first, [2, 2, 2]), counts().join());
  await first.close();
  // 30초 안에 다시 들어와도 약속과 목록을 다시 읽는다
  const again = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
  assert.ok(await again.until(() => counts()[0] === 3 && counts()[1] === 3), counts().join());
});

test('보고 있는 사이 송금이 도착하면 「송금 기록」 줄이 생기고, 돌아올 때도 다시 읽는다', async (t) => {
  t.after(() => setTransferLogScenario(undefined));
  setTransferLogScenario('empty');
  const client = newClient();
  const reads = () => client.getQueryState(['fund', 'transfers', BEFORE])?.dataUpdateCount ?? 0;
  const line = (screen: Screen) => (screen.parts('Pressable') as { accessibilityLabel?: string }[]).some((part) => part.accessibilityLabel?.startsWith('송금 기록'));
  const screen = await openScreen(PAPER, { contractId: BEFORE }, client, 'web');
  assert.ok(await ready(screen));
  assert.equal(line(screen), false);
  setTransferLogScenario('done');
  await screen.run(() => client.setQueryData<ContractDetail>(['contracts', 'detail', BEFORE], (old) => old && { ...old, status: 'REPAYING' }));
  assert.ok(await screen.until(() => line(screen)));
  const before = reads();
  await screen.run(() => setFocused(false));
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => reads() === before + 1));
});

test('송금 기록만 볼 수 없음이 오면 그 줄을 감추고, 통신 오류로 되살리지 않다가 새로 읽히면 보인다. 통신 오류뿐이면 그대로 둔다', async (t) => {
  const { mockTransferLog } = transferLog;
  t.after(() => void Object.assign(transferLog, { mockTransferLog }));
  const fail = (code: string, status: number) =>
    Object.assign(transferLog, {
      mockTransferLog: () => {
        throw apiError(code, '', status);
      },
    });
  const client = newClient();
  const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
  const line = () => (screen.parts('Pressable') as { accessibilityLabel?: string }[]).some((part) => part.accessibilityLabel?.startsWith('송금 기록'));
  const reread = () => screen.run(() => client.refetchQueries({ queryKey: ['fund', 'transfers', MINJAE_CONTRACT_ID], exact: true }));
  assert.ok(await screen.until(line));
  for (const [code, status, shown] of [['NETWORK_ERROR', 0, true], ['NOT_PARTY', 403, false], ['NETWORK_ERROR', 0, false]] as const) {
    fail(code, status);
    await reread();
    assert.ok(await screen.until(() => line() === shown), code);
    assert.ok(pressable(screen, 'PDF 보기'));
  }
  Object.assign(transferLog, { mockTransferLog });
  await reread();
  assert.ok(await screen.until(line));
});

test('보고 있는 사이 약속이 취소되면 「송금이 끝나면 열려요」가 남지 않는다', async () => {
  const client = newClient();
  const screen = await openScreen(PAPER, { contractId: BEFORE }, client, 'web');
  assert.ok(await screen.until(() => screen.has('송금이 끝나면 열려요')));
  await screen.run(() => client.setQueryData<ContractDetail>(['contracts', 'detail', BEFORE], (old) => old && { ...old, status: 'CANCELLED' }));
  assert.ok(await screen.until(() => screen.has('취소돼서 내려받을 수 없어요')));
  assert.equal(screen.has('열려요'), false);
});

test('볼 수 없음이 온 뒤 다시 읽기가 통신 오류로 끝나도 새로 읽어 성공할 때까지 a2 그대로다. 나갔다 와도 예전 내용을 그리지 않는다', async () => {
  const id = BORROWER_CONTRACT_ID;
  const shown = (screen: Screen) => screen.parts('PdfView').length === 1 || Boolean(pressable(screen, 'PDF 보기'));
  const hidden = (screen: Screen) => sheetTitle(screen) === '이 약속을 볼 수 없어요' && !shown(screen);
  for (const file of [PAPER, VIEWER]) {
    // 약속, 문서 목록, 차용증 가운데 어느 읽기가 거부돼도 같다. 지금 판은 2, 뷰어도 2 를 연다
    for (const key of [['contracts', 'detail', id], ['documents', 'contract', id], ['documents', 'paper', id, 2]]) {
      const name = `${file.name} ${key.join('/')}`;
      const client = newClient();
      const screen = await openScreen(file, { contractId: id, version: 2 }, client, 'web');
      assert.ok(await screen.until(() => shown(screen)), name);
      const reread = () => screen.run(() => client.refetchQueries({ queryKey: key, exact: true }));
      const code = () => (client.getQueryState(key)?.error as { code?: string } | null)?.code;

      // 차용증 목업은 notParty 스위치를 보지 않아 직접 거부한다
      if (key[1] === 'paper') api.getSignedDocument = async () => Promise.reject(apiError('NOT_PARTY', '', 403));
      else useDevState.setState({ notParty: true });
      await reread();
      assert.ok(await screen.until(() => hidden(screen)), `${name} 거부`);
      api.getSignedDocument = saved.getSignedDocument;
      useDevState.setState({ notParty: false, networkError: true });
      await reread();
      assert.ok(await screen.until(() => code() === 'NETWORK_ERROR'), name);
      await screen.wait(100);
      assert.ok(hidden(screen), `${name} 거부 뒤 통신 오류`);

      if (key[0] === 'contracts') {
        await screen.close();
        await new Promise((resolve) => setTimeout(resolve, 20));
        const again = await openScreen(file, { contractId: id, version: 2 }, client, 'web');
        await again.wait(600);
        assert.equal(shown(again), false, `${name} 나갔다 옴`);
        await again.close();
      } else {
        useDevState.setState({ networkError: false });
        await reread();
        assert.ok(await screen.until(() => shown(screen)), `${name} 새로 읽으면 다시 보임`);
        await screen.close();
      }
      useDevState.getState().reset();
    }
  }
});

test('볼 수 없음이 온 뒤 새로 연 뷰어도 새로 읽어 성공할 때까지 a2 다(준비 토스트의 「PDF 보기」). 아래 깔린 차용증 보기가 캐시를 쓰고 있어도 같다', async () => {
  const id = BORROWER_CONTRACT_ID;
  for (const key of [['contracts', 'detail', id], ['documents', 'contract', id], ['documents', 'paper', id, 2]]) {
    const name = key.join('/');
    const client = newClient();
    const paper = await openScreen(PAPER, { contractId: id }, client, 'web');
    assert.ok(await ready(paper), name);
    const reread = () => paper.run(() => client.refetchQueries({ queryKey: key, exact: true }));
    if (key[1] === 'paper') api.getSignedDocument = async () => Promise.reject(apiError('NOT_PARTY', '', 403));
    else useDevState.setState({ notParty: true });
    await reread();
    assert.ok(await paper.until(() => sheetTitle(paper) === '이 약속을 볼 수 없어요'), `${name} 거부`);
    // 그 뒤 우리 서버만 닿지 않는다. PDF 저장소는 주소만 있으면 준다
    api.getSignedDocument = saved.getSignedDocument;
    useDevState.setState({ notParty: false, networkError: true });
    api.fetchSignedBytes = async () => new Uint8Array(1);
    await reread();
    assert.ok(await paper.until(() => (client.getQueryState(key)?.error as { code?: string } | null)?.code === 'NETWORK_ERROR'), name);

    const viewer = await openScreen(VIEWER, { contractId: id, version: 2 }, client, 'web');
    for (let passed = 0; passed < 800; passed += 50) {
      assert.equal(viewer.parts('PdfView').length, 0, `${name} 뷰어`);
      await viewer.wait(50);
    }
    assert.ok(viewer.sheets().some((sheet) => sheet.visible && sheet.title === '이 약속을 볼 수 없어요'), `${name} a2`);

    useDevState.setState({ networkError: false });
    await reread();
    assert.ok(await viewer.until(() => viewer.sheets().every((sheet) => !sheet.visible)), `${name} 새로 읽으면 풀림`);
    // 차용증이 거부된 동안에는 PDF 도 받지 못했으므로 다시 불러온다
    if (viewer.canPress('다시 불러오기')) await viewer.press('다시 불러오기');
    assert.ok(await viewer.until(() => viewer.parts('PdfView').length === 1), `${name} 새로 읽으면 보임`);
    await closeScreens();
    Object.assign(api, { fetchSignedBytes: saved.fetchSignedBytes });
    useDevState.getState().reset();
  }
});

test('볼 수 없음이면 그 사이 PDF 가 준비돼도 토스트로 알리지 않는다', async () => {
  const id = BORROWER_CONTRACT_ID;
  const paperKey = ['documents', 'paper', id, 2];
  useDevState.setState({ signedPdfMaking: true });
  const client = newClient();
  const screen = await openScreen(PAPER, { contractId: id }, client, 'web');
  assert.ok(await screen.until(() => Boolean(pressable(screen, 'PDF 만드는 중'))));
  useDevState.setState({ notParty: true });
  await screen.run(() => client.refetchQueries({ queryKey: ['contracts', 'detail', id], exact: true }));
  assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
  useDevState.setState({ signedPdfMaking: false });
  await screen.run(() => client.refetchQueries({ queryKey: paperKey, exact: true }));
  assert.ok(await screen.until(() => client.getQueryData<SignedDocument>(paperKey)?.url != null));
  await screen.wait(50);
  assert.deepEqual(toasts.messages, []);
});

test('준비 토스트는 만드는 중을 본 그 판만: 다른 판으로 바뀌었는데 이미 준비돼 있으면 알리지 않는다', async () => {
  const id = BORROWER_CONTRACT_ID;
  const key = ['documents', 'contract', id];
  const store = documentLists[id];
  const both = store.items;
  const client = newClient();
  api.getSignedDocument = async (contractId: number, version: number) => ({ ...(await readSigned(contractId, version)), ...(version === 1 ? { status: 'GENERATING', url: null } : {}) });
  // 1판만 있던 때로 연다: 1판은 만드는 중, 새로 생긴 2판은 이미 준비됨
  store.items = both.filter((item) => item.kind !== 'SIGNED' || item.version === 1).map((item) => ({ ...item, superseded: false }));
  try {
    const screen = await openScreen(PAPER, { contractId: id }, client, 'web');
    assert.ok(await screen.until(() => Boolean(pressable(screen, 'PDF 만드는 중'))));
    store.items = both;
    await screen.run(() => client.refetchQueries({ queryKey: key, exact: true }));
    assert.ok(await ready(screen));
    await screen.wait(50);
    assert.deepEqual(toasts.messages, []);
  } finally {
    store.items = both;
  }
});

test('내려받는 사이 로그인이 끝나면(401) 실패 알림창을 띄우지 않는다. 다른 401 은 띄운다', async () => {
  for (const [code, sheet] of [['SESSION_REPLACED', undefined], ['UNAUTHENTICATED', undefined], ['HTTP_401', '차용증 PDF를 내려받지 못했어요']] as const) {
    for (const file of [PAPER, VIEWER]) {
      const screen = await openScreen(file, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
      assert.ok(await screen.until(() => (file === PAPER ? Boolean(pressable(screen, 'PDF 보기')) : screen.parts('PdfView').length === 1)));
      let asked = 0;
      api.getSignedDocument = async () => ((asked += 1), Promise.reject(apiError(code, '', 401)));
      await (file === PAPER ? tap(screen, '내려받기') : screen.press('PDF 내려받기'));
      assert.ok(await screen.until(() => asked > 0));
      await screen.wait(100);
      assert.deepEqual([sheetTitle(screen), handed, toasts.messages], [sheet, [], []], `${file.name} ${code}`);
      await screen.close();
      api.getSignedDocument = saved.getSignedDocument;
    }
  }
});

test('내려받는 사이 다른 읽기가 로그인 끝을 먼저 알아 캐시를 비워도 실패 알림창을 띄우지 않는다', async () => {
  for (const file of [PAPER, VIEWER]) {
    const client = newClient();
    const screen = await openScreen(file, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
    assert.ok(await screen.until(() => (file === PAPER ? Boolean(pressable(screen, 'PDF 보기')) : screen.parts('PdfView').length === 1)));
    await (file === PAPER ? tap(screen, '내려받기') : screen.press('PDF 내려받기'));
    await screen.run(() => client.clear());
    await screen.wait(50);
    assert.deepEqual([sheetTitle(screen), handed, toasts.messages], [undefined, [], []], file.name);
    await screen.close();
  }
});

test('뷰어: 그리지 못한 PDF 는 「다시 불러오기」 동안에도, 다시 받기가 실패해도 다시 그리지 않는다. 새로 받으면 한 번에 보인다', async () => {
  const key = ['documents', 'paperPdf', MINJAE_CONTRACT_ID, 1];
  // 받을 때마다 새 배열이다(fetchSignedBytes, structuralSharing false)
  const good = () => new Uint8Array([2]);
  const bad = () => new Uint8Array([1]);
  let answer = async () => bad();
  api.fetchSignedBytes = async () => {
    await new Promise((resolve) => setTimeout(resolve, 150));
    return answer();
  };
  const client = newClient();
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'ios');
  const drawn = () => screen.parts('PdfView').map((part) => part.bytes);
  const failed = () => screen.has('PDF를 불러오지 못했어요');
  const breakIt = () => screen.run(() => (screen.parts('PdfView')[0].onError as () => void)());
  /** 누르고, 받는 동안은 불러오는 중만 보인다 */
  const reload = async (name: string) => {
    await screen.press('다시 불러오기');
    await screen.wait(20);
    assert.deepEqual([client.getQueryState(key)?.fetchStatus, drawn(), failed(), screen.has('PDF를 불러오는 중이에요')], ['fetching', [], false, true], name);
    assert.ok(await screen.until(() => client.getQueryState(key)?.fetchStatus === 'idle'), name);
    await screen.wait(20);
  };
  assert.ok(await screen.until(() => drawn().length === 1));
  await breakIt();
  assert.deepEqual([drawn(), failed()], [[], true]);

  // 두 번 이어 실패해도 옛 바이트를 그리지 않는다
  answer = async () => Promise.reject(apiError('NETWORK_ERROR', '', 0));
  for (const name of ['첫 실패', '둘째 실패']) {
    await reload(name);
    assert.deepEqual([drawn(), failed()], [[], true], name);
  }
  // 같은 바이트가 와도 새로 받은 것은 한 번 그려 보고, 또 못 그리면 실패로 돌아온다
  answer = async () => bad();
  await reload('같은 바이트');
  assert.deepEqual([drawn(), failed()], [[bad()], false]);
  await breakIt();
  assert.deepEqual([drawn(), failed()], [[], true]);
  answer = async () => good();
  await reload('새 바이트');
  assert.deepEqual([drawn(), failed()], [[good()], false]);
});

test('묶음 조정 요청을 받은 약속(7m 1081): 차용증을 열고 PDF 까지 본다. 새 일정이 적용되면 새 차용증과 이전 차용증이 저마다의 조건이다', async () => {
  const id = RECEIVED_CONTRACT_ID;
  const old = [['1', 40_000], ['2', 40_000], ['3', 40_000]];
  const split = [['1', 40_000], ['2-1', 22_000], ['2-2', 18_000], ['3', 40_000]];
  for (const [scenario, versions] of [['7m', [old]], ['7m-sign', [old]], ['7m-signed', [old]], ['7m-applied', [old, split]]] as const) {
    setReceivedScenario(scenario);
    const signed = (await readList(id)).items.filter((item) => item.kind === 'SIGNED' && item.signedAt !== null);
    assert.equal(signed.length, versions.length, scenario);
    for (const [index, rows] of versions.entries()) {
      const doc = await readSigned(id, index + 1);
      assert.deepEqual([doc.contractNo, doc.terms.amount, doc.terms.installments.map((row) => [row.label, row.amount])], [signed[index].docNo, 120_000, rows], `${scenario} ${index + 1}판`);
      const viewer = await openScreen(VIEWER, { contractId: id, version: index + 1 }, newClient(), 'web');
      assert.ok(await viewer.until(() => viewer.parts('PdfView').length === 1), `${scenario} ${index + 1}판 뷰어`);
      await viewer.close();
    }
    const paper = await openScreen(PAPER, { contractId: id }, newClient(), 'web');
    assert.ok(await ready(paper), scenario);
    assert.ok(paper.has(signed.at(-1)?.docNo as string), scenario);
    await paper.close();
    // 없는 판과 두 사람이 서명하기 전인 새 판은 주지 않는다
    await assert.rejects(readSigned(id, versions.length + 1), { code: 'DOCUMENT_NOT_FOUND' }, scenario);
  }
});

test('뷰어: 캐시의 문서 목록이 서명 전이어도 새로 읽은 목록이 서명 완료면 닫지 않고 그린다', async () => {
  const client = newClient();
  const list = await readList(BORROWER_CONTRACT_ID);
  client.setQueryData<DocumentList>(['documents', 'contract', BORROWER_CONTRACT_ID], { ...list, items: list.items.map((item) => (item.kind === 'SIGNED' && item.version === 2 ? { ...item, signedAt: null } : item)) });
  const screen = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 2 }, client, 'web');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1 || screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, []);
  assert.equal(screen.parts('PdfView').length, 1);
});

test('뷰어: 방금 읽은 캐시가 있어도 문서 목록을 다시 읽어, 서명 전인 판이면 차용증 보기로 보낸다', async () => {
  await acceptChange(BORROWER_CONTRACT_ID);
  const client = newClient();
  const list = await readList(BORROWER_CONTRACT_ID);
  assert.equal(list.items.find((item) => item.kind === 'SIGNED' && item.version === 3)?.signedAt, null);
  client.setQueryData<DocumentList>(['documents', 'contract', BORROWER_CONTRACT_ID], list);
  // 서버가 서명 전 판도 내준다고 놓는다(목업은 DOCUMENT_NOT_FOUND 라 목록을 보지 않아도 넘어간다)
  api.getSignedDocument = async () => readSigned(BORROWER_CONTRACT_ID, 1);
  const screen = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 3 }, client, 'web');
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/sign/document', params: { id: String(BORROWER_CONTRACT_ID) } } }]);
});

test('뷰어를 연 채 송금이 끝나면 내려받기가 풀린다. 가려진 동안은 읽지 않는다', async () => {
  let paid = false;
  let reads = 0;
  api.getSignedDocument = async (id: number, version: number) => {
    reads += 1;
    const downloadable = paid; // 물어본 때의 값
    return { ...(await readSigned(id, version)), downloadable };
  };
  const client = newClient();
  const contractReads = () => client.getQueryState(['contracts', 'detail', BEFORE])?.dataUpdateCount ?? 0;
  const screen = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, client, 'web');
  assert.ok(await screen.until(() => screen.has('송금이 끝나면 열려요')));
  await screen.run(() => setFocused(false));
  const before = reads;
  const contractBefore = contractReads();
  await screen.wait(5_500);
  assert.deepEqual([reads, contractReads()], [before, contractBefore]);
  await screen.run(() => setFocused(true));
  assert.ok(await screen.until(() => reads > before));
  assert.equal(screen.canPress('PDF 내려받기'), false);
  paid = true;
  assert.ok(await screen.until(() => screen.canPress('PDF 내려받기'), 8_000));
  assert.equal(screen.has('송금이 끝나면 열려요'), false);
});

test('뷰어: 없는 판과 아직 서명 전인 판은 차용증 보기로 보내고, 볼 수 없음은 a2', async () => {
  const to = { how: 'replace', to: { pathname: '/contract/[id]/sign/document', params: { id: String(BORROWER_CONTRACT_ID) } } };
  const none = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 99 }, newClient(), 'web');
  assert.ok(await none.until(() => none.navigations.length > 0));
  assert.deepEqual(none.navigations, [to]);
  assert.equal(none.has('다시 불러오기'), false);
  await none.close();

  await acceptChange(BORROWER_CONTRACT_ID);
  api.getSignedDocument = async () => readSigned(BORROWER_CONTRACT_ID, 1);
  const unsigned = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 3 }, newClient(), 'web');
  assert.ok(await unsigned.until(() => unsigned.navigations.length > 0));
  assert.deepEqual(unsigned.navigations, [to]);
  assert.equal(unsigned.parts('PdfView').length, 0);
  await unsigned.close();
  api.getSignedDocument = saved.getSignedDocument;

  const client = newClient();
  const denied = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 1 }, client, 'web');
  assert.ok(await denied.until(() => denied.parts('PdfView').length === 1));
  useDevState.setState({ notParty: true });
  await denied.run(() => client.refetchQueries({ queryKey: ['documents', 'contract', BORROWER_CONTRACT_ID] }));
  assert.ok(await denied.until(() => sheetTitle(denied) === '이 약속을 볼 수 없어요'));
  assert.equal(denied.parts('PdfView').length, 0);
});

// 명세 v0.6.77 은 없는 판도 DOCUMENT_NOT_FOUND 로 준다. 약속을 볼 수 없는 것(NOT_PARTY, 약속 읽기의 CONTRACT_NOT_FOUND)과 섞지 않는다
for (const code of ['DOCUMENT_NOT_FOUND', 'VERSION_NOT_FOUND']) {
  test(`뷰어: 받은 적 없는 판이 없다고 하면(${code}) a2 가 아니라 차용증 보기로 보낸다`, async () => {
    api.getSignedDocument = async () => Promise.reject(apiError(code, '', 404));
    const screen = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 99 }, newClient(), 'web');
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/sign/document', params: { id: String(BORROWER_CONTRACT_ID) } } }]);
    assert.equal(sheetTitle(screen), undefined);
  });

  test(`차용증 보기: 처음부터 그 판이 없다고 하면(${code}) 볼 수 없다고 하지 않고, 다시 불러오면 문서 목록도 읽는다`, async () => {
    api.getSignedDocument = async () => Promise.reject(apiError(code, '', 404));
    const client = newClient();
    const screen = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, client, 'web');
    assert.ok(await screen.until(() => sheetTitle(screen) !== undefined));
    assert.equal(sheetTitle(screen), '약속을 불러오지 못했어요');
    const lists = () => client.getQueryState(['documents', 'contract', MINJAE_CONTRACT_ID])?.dataUpdateCount ?? 0;
    const before = lists();
    api.getSignedDocument = saved.getSignedDocument;
    await screen.run(() => (screen.sheet() as SheetProps).primary.onPress());
    assert.ok(await ready(screen));
    assert.ok(await screen.until(() => lists() > before));
  });
}

test('뷰어: 볼 수 없음(NOT_PARTY)이 온 뒤 문서가 없다고 해도 a2 그대로이고 다른 화면으로 보내지 않는다', async () => {
  api.getSignedDocument = async () => Promise.reject(apiError('NOT_PARTY', '', 403));
  const client = newClient();
  const screen = await openScreen(VIEWER, { contractId: BORROWER_CONTRACT_ID, version: 1 }, client, 'web');
  assert.ok(await screen.until(() => sheetTitle(screen) === '이 약속을 볼 수 없어요'));
  api.getSignedDocument = async () => Promise.reject(apiError('DOCUMENT_NOT_FOUND', '', 404));
  await screen.run(() => client.refetchQueries({ queryKey: ['documents', 'paper', BORROWER_CONTRACT_ID, 1], exact: true }));
  await screen.wait(300);
  assert.equal(sheetTitle(screen), '이 약속을 볼 수 없어요');
  assert.deepEqual(screen.navigations, []);
});

test('안드로이드도 송금 전에 앱 안에서 PDF 를 그리고, 주소는 다른 앱에 넘기지 않는다', async () => {
  startClock();
  const locked = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'android');
  assert.ok(await locked.until(() => locked.parts('PdfView').length === 1));
  assert.ok(locked.has('송금이 끝나면 열려요'));
  assert.equal(locked.canPress('PDF 내려받기'), false);
  assert.deepEqual(handed, []);
  await locked.close();

  const open = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'android');
  assert.ok(await open.until(() => open.canPress('PDF 내려받기') && open.parts('PdfView').length === 1));
  await open.press('PDF 내려받기');
  assert.ok(await open.until(() => handed.length === 1));
});

test('안드로이드 개발 빌드: 그리는 부품이 있으면 그리고, 없으면(Expo Go, 옛 빌드) PDF 를 받지 않고 안내와 「만드는 중」만', async () => {
  startClock();
  const read = saved.fetchSignedBytes as (...input: unknown[]) => Promise<Uint8Array>;
  let bytes = 0;
  api.fetchSignedBytes = (...input: unknown[]) => ((bytes += 1), read(...input));
  await onAndroidDev(true, async () => {
    const screen = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'android');
    assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
    assert.equal(bytes, 1);
    await screen.close();
  });
  bytes = 0;
  await onAndroidDev(false, async () => {
    const locked = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'android');
    assert.ok(await locked.until(() => locked.has('앱 안에서 PDF를 볼 수 없어요') && locked.has('송금이 끝나면 열려요')));
    assert.equal(locked.has('다른 앱으로 열어요'), false);
    assert.equal(locked.canPress('PDF 내려받기'), false);
    await locked.close();

    const paper = await openScreen(PAPER, { contractId: BEFORE }, newClient(), 'android');
    assert.ok(await ready(paper));
    await tap(paper, '내려받기');
    assert.ok(await paper.until(() => lockedRest(paper)?.includes('조건과 서명 기록은') === true));
    await paper.close();

    const open = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'android');
    assert.ok(await open.until(() => open.has('아래 버튼을 누르면 다른 앱으로 열어요')));
    assert.equal(open.parts('PdfView').length, 0);
    await open.close();

    useDevState.setState({ signedPdfMaking: true });
    const making = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'android');
    assert.ok(await making.until(() => making.has('PDF를 만드는 중이에요')));
    assert.equal(making.has('다 되면 여기에 보여요'), false);
    await making.close();
    const waiting = await openScreen(PAPER, { contractId: MINJAE_CONTRACT_ID }, newClient(), 'android');
    assert.ok(await waiting.until(() => waiting.has('PDF를 만드는 중이에요')));
    assert.equal(waiting.has('다 되면 여기서 열 수 있어요'), false);
    await waiting.close();
  });
  assert.equal(bytes, 0);
});

test('뷰어: 깨진 PDF 를 다시 불러오는 동안 깨진 것을 다시 그리지 않고, 새로 받은 것을 그린다', async () => {
  startClock();
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'android');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
  const first = screen.parts('PdfView')[0].bytes;
  await screen.run(() => (screen.parts('PdfView')[0].onError as () => void)());
  assert.ok(screen.has('PDF를 불러오지 못했어요'));
  await screen.press('다시 불러오기');
  assert.ok(await screen.until(() => screen.has('PDF를 불러오는 중이에요')));
  assert.equal(screen.parts('PdfView').length, 0);
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
  assert.notEqual(screen.parts('PdfView')[0].bytes, first);
});

test('휴대폰 웹: PDF 를 받지도 그리지도 않고 안내만, 송금 뒤에는 내려받을 수 있다. 데스크톱 웹은 그대로 그린다', async () => {
  const before = Object.getOwnPropertyDescriptor(globalThis, 'navigator') as PropertyDescriptor;
  const browser = (userAgent: string, maxTouchPoints: number) => Object.defineProperty(globalThis, 'navigator', { configurable: true, value: { userAgent, maxTouchPoints } });
  const read = saved.fetchSignedBytes as (...input: unknown[]) => Promise<Uint8Array>;
  let bytes = 0;
  api.fetchSignedBytes = (...input: unknown[]) => ((bytes += 1), read(...input));
  try {
    const phones: [string, number][] = [
      ['Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Mobile Safari/537.36', 5],
      ['Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Mobile/15E148 Safari/604.1', 5],
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', 5], // iPad
    ];
    for (const [agent, touch] of phones) {
      browser(agent, touch);
      bytes = 0;
      handed = [];
      const locked = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'web');
      assert.ok(await locked.until(() => locked.has('휴대폰 웹에서는 PDF를 볼 수 없어요') && locked.has('송금이 끝나면 열려요')), agent);
      assert.deepEqual([locked.parts('PdfView').length, locked.canPress('PDF 내려받기'), bytes], [0, false, 0], agent);
      await locked.close();
      const paper = await openScreen(PAPER, { contractId: BEFORE }, newClient(), 'web');
      assert.ok(await ready(paper), agent);
      await tap(paper, '내려받기');
      assert.ok(await paper.until(() => lockedRest(paper)?.includes('조건과 서명 기록은') === true), agent);
      await paper.close();
      const open = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, newClient(), 'web');
      assert.ok(await open.until(() => open.has('아래 버튼을 누르면 내려받아요')), agent);
      await open.press('PDF 내려받기');
      assert.ok(await open.until(() => handed.length === 1), agent);
      assert.deepEqual([open.parts('PdfView').length, bytes], [0, 1], agent);
      await open.close();
    }
    const desktops: [string, number][] = [
      ['Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.6 Safari/605.1.15', 0],
      ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36', 10], // 손가락으로 쓰는 노트북
    ];
    for (const [agent, touch] of desktops) {
      browser(agent, touch);
      const screen = await openScreen(VIEWER, { contractId: BEFORE, version: 1 }, newClient(), 'web');
      assert.ok(await screen.until(() => screen.parts('PdfView').length === 1), agent);
      assert.equal(screen.has('휴대폰 웹에서는'), false, agent);
      await screen.close();
    }
  } finally {
    Object.defineProperty(globalThis, 'navigator', before);
  }
});

test('화면을 떠나면 주소와 바이트가 캐시에 남지 않는다', async () => {
  const client = newClient();
  const screen = await openScreen(VIEWER, { contractId: MINJAE_CONTRACT_ID, version: 1 }, client, 'web');
  assert.ok(await screen.until(() => screen.parts('PdfView').length === 1));
  const left = () => client.getQueryCache().getAll().filter((one) => ['paper', 'paperPdf'].includes(String(one.queryKey[1])));
  assert.equal(left().length, 2);
  await screen.close();
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.deepEqual(left(), []);
});
