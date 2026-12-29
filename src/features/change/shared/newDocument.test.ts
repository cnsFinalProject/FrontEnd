// 7n 새 차용증 보기를 실제 화면과 목업으로 돌려 본다(가짜 시계). 주소가 같은 F4nDocument 를 열어 본다. 주인 진성민(4.6.12)
// 판마다 저마다의 조건을 그리는지, 만드는 중과 실패, 볼 수 없음, 내려받기를 본다. 글 고르기는 domain/changedPapers.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../api/client.ts';
import type { DocumentList, SignedDocument } from '../../../types/index.ts';
import { closeScreens, real } from '../../connect/shared/testing/renderScreen.ts';
import { contractKeys, newClient, openScreen, type Screen } from '../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { ANSWER_ID, failReads, resetChangeTests, SEND_ID, story, title, toasts, until } from './testing/changeScreen.ts';

resetChangeTests();
const { apiError } = real<typeof Client>('api/client');
const { changeKeys } = real<{ changeKeys: { history: (id: number) => readonly unknown[] } }>('api/change');
const api = real<{ getSignedDocument: (id: number, version: number) => Promise<SignedDocument>; fetchSignedBytes: (...input: unknown[]) => Promise<Uint8Array> }>('api/document');
/** 문서 목록과 변경 이력은 목업에서 바꾼다 */
const mock = real<{ withMockChangeDocuments: (id: number, list?: DocumentList) => DocumentList | undefined; mockChangeHistory: unknown }>('api/mock/fixtures/change');
const file = real<{ savePdfOnWeb: unknown; openPdfOutside: unknown }>('lib/pdfFile');
const original = { ...api };
const originalMock = { ...mock };
const originalFile = { ...file };
let handed: string[] = [];
test.beforeEach(() => {
  handed = [];
  file.savePdfOnWeb = (_bytes: Uint8Array, name: string) => void handed.push(name);
  file.openPdfOutside = async (url: string) => void handed.push(url);
});
test.afterEach(() => {
  Object.assign(api, original);
  Object.assign(mock, originalMock);
  Object.assign(file, originalFile);
});

const PAPER = { path: 'features/sign/shared/F4nDocument/F4nDocument', name: 'F4nDocument' };
type Part = { accessibilityLabel?: string; accessibilityState?: { checked?: boolean }; disabled?: boolean; onPress: () => void };
const find = (screen: Screen, label: string) => (screen.parts('Pressable') as Part[]).find(({ accessibilityLabel }) => accessibilityLabel?.startsWith(label));
const press = (screen: Screen, label: string) => screen.run(() => find(screen, label)!.onPress());
const chips = (screen: Screen) => (screen.parts('Pressable') as Part[]).filter(({ accessibilityState }) => accessibilityState?.checked !== undefined).map(({ accessibilityLabel, accessibilityState }) => [accessibilityLabel?.split(',')[0], accessibilityState?.checked]);
type Tile = { name: string; amount: string; paid?: string; badge?: { label: string }; children?: { name: string }[] };
const tiles = (screen: Screen) => (screen.parts('InstallmentList')[0] as { items: Tile[] }).items;
/** 머리의 작은 글과 큰 글 */
const head = (screen: Screen) => screen.parts('BubbleHeader')[0] as { lead?: { text: string }; title: string } | undefined;
const newPaper = (screen: Screen) => head(screen)?.lead?.text === '이전 차용증을 대체한 문서예요';
const oldPaper = (screen: Screen) => head(screen)?.lead?.text === '지금은 효력이 없어요';
let client = newClient();
async function open(scenario: '7d' | '7d-lender' | '7d-offer' | '7d-making', ready: (screen: Screen) => boolean = (one) => newPaper(one) && one.parts('InstallmentList').length > 0, platform?: 'web'): Promise<Screen> {
  await closeScreens();
  story.setChangeScenario(scenario);
  client = newClient();
  const screen = await openScreen(PAPER, { contractId: scenario === '7d-lender' ? ANSWER_ID : SEND_ID }, client, platform);
  await until(screen, () => ready(screen));
  return screen;
}

test('지금 판: 무엇을 대체했는지, 낸 회차까지 바뀐 일정, 제안과 수락과 서명을 한 장에서 본다', async () => {
  const screen = await open('7d');
  await until(screen, () => head(screen)?.title === '2회차를 나눈\n새 차용증이에요' && screen.has('남은 일정'));
  assert.deepEqual(chips(screen), [['새 차용증', true], ['이전 차용증', false]]);
  for (const text of ['지금 약속', 'L-20261119-0042-2', '2027년 2월 11일 09:20 두 사람 서명', '2026년 11월 19일 두 사람이 서명한', '2월 11일 09:20부터 효력이 없어요', '이하린, 2월 10일 20:14', '박도윤, 2월 11일 09:12', '박도윤 09:15, 이하린 09:20']) assert.ok(screen.has(text), text);
  assert.deepEqual(tiles(screen).map(({ name, paid, badge, children }) => [name, paid, badge?.label, children?.map((one) => one.name)]), [
    ['1회차', '냈어요', undefined, undefined],
    ['2회차', undefined, '둘로 나눴어요', ['2-1회차', '2-2회차']],
    ['3회차', undefined, undefined, undefined],
  ]);
  assert.equal(screen.has('문서확인번호'), false);
  assert.equal(screen.has('BR-'), false);
});

test('이전 차용증으로 바꾸면 그 판의 조건과 기록이고, 효력이 없다고 말한다. PDF 도 그 판이다', async () => {
  const screen = await open('7d');
  await press(screen, '이전 차용증');
  await until(screen, () => oldPaper(screen) && screen.parts('InstallmentList').length > 0);
  for (const text of ['2월 11일 09:20부터 대체됐어요', '대체됨', '이 차용증의 일정', '2026년 11월 19일 18:40 두 사람 서명']) assert.ok(screen.has(text), text);
  assert.equal(screen.has('지금 약속'), false);
  assert.equal(head(screen)?.title, '대체된\n이전 차용증이에요');
  assert.equal(screen.has('남은 일정'), false);
  assert.deepEqual(tiles(screen).map(({ name, amount }) => [name, amount]), [['1회차', '10만 원'], ['2회차', '10만 원'], ['3회차', '10만 원']]);
  assert.ok(find(screen, '협상 기록'));
  await press(screen, 'PDF 보기');
  assert.deepEqual(screen.navigations.at(-1)?.to, { pathname: '/contract/[id]/sign/document', params: { id: String(SEND_ID), pdf: '1' } });
  await press(screen, '새 차용증');
  await until(screen, () => newPaper(screen));
  assert.deepEqual(chips(screen), [['새 차용증', true], ['이전 차용증', false]]);
});

test('빌려준 사람은 받았다고, 미뤄 준 변경은 미룬 새 차용증이라고 말한다', async () => {
  const lender = await open('7d-lender');
  await until(lender, () => tiles(lender)[0].paid === '받았어요');
  const offer = await open('7d-offer');
  await until(offer, () => head(offer)?.title === '2회차를 미룬\n새 차용증이에요');
});

test('두 번 눌러도 한 번 내려받고, 지금 판과 이전 판의 토스트가 다르다', async () => {
  const messages = toasts();
  const screen = await open('7d');
  const { onPress } = find(screen, '내려받기')!;
  await screen.run(() => {
    onPress();
    onPress();
  });
  await until(screen, () => messages.length > 0);
  assert.equal(handed.length, 1);
  assert.match(messages[0], /^새 차용증 PDF를/);
  await press(screen, '이전 차용증');
  await until(screen, () => oldPaper(screen) && find(screen, '내려받기')?.disabled === false);
  await press(screen, '내려받기');
  await until(screen, () => messages.length > 1);
  assert.match(messages[1], /^차용증 PDF를/);
});

test('내려받는 사이 변경 이력만 볼 수 없음이 되면 파일도 토스트도 없다. 통신 오류가 뒤따라도 같고, 다시 읽히면 넘긴다', async () => {
  for (const last of ['denied', 'network', 'success'] as const) {
    const messages = toasts();
    const before = [handed.length, messages.length];
    const screen = await open('7d', undefined, 'web');
    let release = () => undefined as void;
    const held = new Promise<void>((resolve) => (release = resolve));
    let [fetching, finished] = [false, false];
    api.fetchSignedBytes = async (...input) => {
      fetching = true;
      await held;
      return original.fetchSignedBytes(...input).finally(() => (finished = true));
    };
    await press(screen, '내려받기');
    await until(screen, () => fetching);
    const reread = () => screen.run(() => client.invalidateQueries({ queryKey: changeKeys.history(SEND_ID) }));
    const fail = (code: string, status: number) => {
      mock.mockChangeHistory = () => {
        throw apiError(code, '', status);
      };
      return reread();
    };
    await fail('NOT_PARTY', 403);
    await until(screen, () => title(screen) === '이 약속을 볼 수 없어요');
    if (last === 'network') await fail('NETWORK_ERROR', 0);
    if (last === 'success') {
      mock.mockChangeHistory = originalMock.mockChangeHistory;
      await reread();
      await until(screen, () => newPaper(screen));
    }
    await screen.wait(500);
    release();
    await until(screen, () => finished);
    await screen.wait(1_000);
    const more = last === 'success' ? 1 : 0;
    assert.deepEqual([handed.length, messages.length], [before[0] + more, before[1] + more], last);
    Object.assign(api, original);
    Object.assign(mock, originalMock);
  }
});

test('PDF 를 만드는 중이어도 일정은 보이고, 다 되면 한 번 알린다', async () => {
  const messages = toasts();
  const screen = await open('7d-making');
  assert.ok(screen.has('PDF를 만드는 중이에요.\n일정은 이미 바뀌었어요'));
  assert.equal(find(screen, 'PDF 만드는 중')?.disabled, true);
  await until(screen, () => messages.length > 0, 20_000);
  await screen.wait(5_000);
  assert.deepEqual(messages, ['새 차용증 PDF가 준비됐어요']);
  assert.equal(find(screen, 'PDF 보기')?.disabled, false);
});

test('PDF 를 만들지 못했으면 일정은 바뀌었다고 말하고 버튼을 끈다', async () => {
  mock.withMockChangeDocuments = (id, before) => {
    const list = originalMock.withMockChangeDocuments(id, before)!;
    return { ...list, items: list.items.map((item) => (item.version === 2 ? { ...item, status: 'FAILED' as const } : item)) };
  };
  api.getSignedDocument = async (id, version) => ({ ...(await original.getSignedDocument(id, version)), ...(version === 2 ? { url: null } : {}) });
  const screen = await open('7d');
  assert.ok(screen.has('PDF를 만들지 못했어요.\n일정은 이미 바뀌었어요'));
  assert.deepEqual([find(screen, 'PDF 보기')?.disabled, find(screen, '내려받기')?.disabled], [true, true]);
});

test('변경 이력을 못 읽거나 이력이 차용증의 조건과 다르면 조건만 그린다', async () => {
  mock.mockChangeHistory = () => {
    throw apiError('NETWORK_ERROR', '', 0);
  };
  const screen = await open('7d');
  await screen.wait(500);
  assert.equal(head(screen)?.title, '회차를 나눈\n새 차용증이에요');
  assert.ok(screen.has('이 차용증의 일정'));
  assert.deepEqual(tiles(screen).map(({ name }) => name), ['1회차', '2-1회차', '2-2회차', '3회차']);
  assert.equal(screen.has('제안'), false);
});

test('회차를 새로 읽지 못하면 남은 일정과 남은 돈을 말하지 않고, 다시 읽히면 그린다', async () => {
  const { changeStoryList } = story;
  const screen = await open('7d', (one) => newPaper(one) && one.has('남은 일정'));
  const reread = () => screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  const sums = () => (screen.parts('SumRow') as { label: string }[]).map(({ label }) => label);
  assert.deepEqual(sums(), ['빌린 돈', '남은 돈']);
  Object.assign(story, {
    changeStoryList: () => {
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  await reread();
  await until(screen, () => screen.has('이 차용증의 일정'));
  assert.equal(screen.has('남은 일정'), false);
  assert.deepEqual(sums(), ['빌린 돈']);
  Object.assign(story, { changeStoryList });
  await reread();
  await until(screen, () => screen.has('남은 일정'));
});

test('고른 판을 못 읽으면 화면을 닫지 않고 그 자리에서 다시 읽는다', async () => {
  const screen = await open('7d');
  api.getSignedDocument = async (id, version) => (version === 1 ? Promise.reject(apiError('NETWORK_ERROR', '', 0)) : original.getSignedDocument(id, version));
  await press(screen, '이전 차용증');
  await until(screen, () => screen.has('이 차용증을 불러오지 못했어요'));
  assert.equal(find(screen, 'PDF 보기')?.disabled, true);
  assert.equal(chips(screen).length, 2);
  Object.assign(api, original);
  await screen.press('다시 불러오기');
  await until(screen, () => screen.parts('InstallmentList').length > 0 && tiles(screen).length === 3);
});

for (const code of ['DOCUMENT_NOT_FOUND', 'VERSION_NOT_FOUND']) test(`고른 판만 없다고 하면(${code}) 감추지 않고, 다시 불러오면 문서 목록도 읽어 지금 판으로 돌아간다`, async () => {
  const screen = await open('7d');
  api.getSignedDocument = async (id, version) => (version === 1 ? Promise.reject(apiError(code, '', 404)) : original.getSignedDocument(id, version));
  await press(screen, '이전 차용증');
  await until(screen, () => screen.has('이 차용증을 불러오지 못했어요'));
  assert.equal(title(screen), undefined);
  assert.equal(chips(screen).length, 2);
  mock.withMockChangeDocuments = (id, before) => {
    const list = originalMock.withMockChangeDocuments(id, before)!;
    return { ...list, items: list.items.filter(({ version }) => version !== 1) };
  };
  await screen.press('다시 불러오기');
  await until(screen, () => newPaper(screen) && screen.parts('InstallmentList').length > 0);
  assert.deepEqual(chips(screen).map(([name]) => name), ['새 차용증']);
});

test('고른 판이 목록에서 이미 빠졌으면 누르지 않아도 목록을 다시 읽어 지금 판으로 돌아간다. 보던 판이 없어졌을 때도 옛 내용을 두지 않는다', async () => {
  const drop = () => {
    mock.withMockChangeDocuments = (id, before) => {
      const list = originalMock.withMockChangeDocuments(id, before)!;
      return { ...list, items: list.items.filter(({ version }) => version !== 1) };
    };
    api.getSignedDocument = async (id, version) => (version === 1 ? Promise.reject(apiError('DOCUMENT_NOT_FOUND', '', 404)) : original.getSignedDocument(id, version));
  };
  const screen = await open('7d');
  drop();
  await press(screen, '이전 차용증');
  await until(screen, () => chips(screen).length === 1 && newPaper(screen) && screen.parts('InstallmentList').length > 0);
  assert.equal(title(screen), undefined);

  Object.assign(api, original);
  Object.assign(mock, originalMock);
  const watching = await open('7d');
  await press(watching, '이전 차용증');
  await until(watching, () => oldPaper(watching) && watching.parts('InstallmentList').length > 0);
  drop();
  await watching.run(() => client.refetchQueries({ queryKey: ['documents', 'paper', SEND_ID, 1] }));
  await until(watching, () => chips(watching).length === 1 && newPaper(watching));
});

test('고른 판의 PDF 가 서명한 원문과 다르면 그 판의 내용과 버튼만 감추고, 다른 판은 그대로 본다. 다시 불러오라고 하지 않는다', async () => {
  for (const broken of [1, 2]) {
    api.getSignedDocument = async (id, version) => (version === broken ? Promise.reject(apiError('DOCUMENT_INTEGRITY_FAILED', '', 500)) : original.getSignedDocument(id, version));
    const screen = await open('7d', newPaper);
    if (broken === 1) await press(screen, '이전 차용증');
    await until(screen, () => screen.has('보관된 PDF가 서명한 원문과 달라서 열지 않았어요'));
    assert.deepEqual([find(screen, 'PDF 보기')?.disabled, find(screen, '내려받기')?.disabled], [true, true]);
    assert.deepEqual([screen.parts('InstallmentList').length, screen.has('빌린 돈'), screen.has('다시 불러오기'), title(screen)], [0, false, false, undefined]);
    await press(screen, broken === 1 ? '새 차용증' : '이전 차용증');
    await until(screen, () => screen.parts('InstallmentList').length > 0);
    assert.equal(screen.has('서명한 원문과 달라서'), false);
  }
});

test('세 판이면 칩이 셋이고, 대체한 때는 바로 다음 판의 서명이다', async () => {
  mock.withMockChangeDocuments = (id, before) => {
    const list = originalMock.withMockChangeDocuments(id, before)!;
    const second = list.items.find(({ version }) => version === 2)!;
    return { ...list, items: [...list.items.map((item) => ({ ...item, superseded: true })), { ...second, documentId: 9999, version: 3, changeId: 77, docNo: 'L-20261119-0042-3', signedAt: '2027-02-20T01:00:00Z' }] };
  };
  api.getSignedDocument = async (id, version) => original.getSignedDocument(id, Math.min(version, 2));
  const screen = await open('7d');
  assert.deepEqual(chips(screen).map(([name]) => name), ['새 차용증', '2번째 차용증', '처음 차용증']);
  await press(screen, '2번째 차용증');
  await until(screen, () => screen.has('2월 20일 10:00부터 대체됐어요') && screen.parts('InstallmentList').length > 0);
  // 갚는 중 바꾼 판이라 변경 이력이 있어도, 효력이 없는 판에는 남은 일정을 그리지 않는다
  assert.ok(screen.has('이 차용증의 일정'));
  assert.equal(screen.has('남은 일정'), false);
  await press(screen, '처음 차용증');
  await until(screen, () => screen.has('2월 11일 09:20부터 대체됐어요'));
});

test('볼 수 없음이 오면 고른 판까지 감추고, 그 뒤 통신 오류로 되살리지 않는다', async () => {
  const screen = await open('7d');
  await press(screen, '이전 차용증');
  await until(screen, () => oldPaper(screen));
  const reread = () => screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  const hidden = () => title(screen) === '이 약속을 볼 수 없어요' && !oldPaper(screen) && !screen.has('L-20261119');
  const recover = failReads('NOT_PARTY', 403);
  await reread();
  await until(screen, hidden);
  recover();
  const reconnect = failReads();
  await reread();
  await screen.wait(1_000);
  assert.ok(hidden(), title(screen));
  reconnect();
  await reread();
  await until(screen, () => oldPaper(screen));
});

test('변경 이력이나 회차만 볼 수 없음이어도 감추고, 그 뒤 통신 오류로 되살리지 않는다', async () => {
  const { changeStoryList } = story;
  const targets: [object, string, unknown][] = [[mock, 'mockChangeHistory', originalMock.mockChangeHistory], [story, 'changeStoryList', changeStoryList]];
  for (const [owner, name, before] of targets) {
    const screen = await open('7d');
    const fail = (code: string, status: number) =>
      Object.assign(owner, {
        [name]: () => {
          throw apiError(code, '', status);
        },
      });
    const reread = () => screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
    const hidden = () => title(screen) === '이 약속을 볼 수 없어요' && !newPaper(screen) && !screen.has('L-20261119');
    fail('NOT_PARTY', 403);
    await reread();
    await until(screen, hidden);
    fail('NETWORK_ERROR', 0);
    await reread();
    await screen.wait(1_000);
    assert.ok(hidden(), name);
    Object.assign(owner, { [name]: before });
    await reread();
    await until(screen, () => newPaper(screen));
  }
});
