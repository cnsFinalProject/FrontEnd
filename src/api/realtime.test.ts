// 소식을 받으면 무엇을 언제 다시 읽는지 실제 TanStack Query 와 가짜 시계로 본다, 주인 탁유진 (4.1.5)

import assert from 'node:assert/strict';
import { afterEach, beforeEach, mock, test } from 'node:test';

import { query, real } from '../features/connect/shared/testing/renderScreen.ts';
import type * as Session from '../lib/session.ts';
import type * as Assistant from './assistant.ts';
import type * as Change from './change.ts';
import type * as Connect from './connect.ts';
import type * as ContractApi from './contract.ts';
import type * as Document from './document.ts';
import type * as Fund from './fund.ts';
import type * as Negotiate from './negotiate.ts';
import type * as NoticeApi from './notice.ts';
import type * as Realtime from './realtime.ts';
import type * as Repay from './repay.ts';

const { createReread } = real<typeof Realtime>('api/realtime');
const session = real<typeof Session>('lib/session');
const { contractKeys } = real<typeof ContractApi>('api/contract');
const { changeKeys } = real<typeof Change>('api/change');
const { overdueKeys, repayKeys } = real<typeof Repay>('api/repay');
const { closedDocumentKeys, documentKeys, signedPaperKeys } = real<typeof Document>('api/document');
const { fundKeys } = real<typeof Fund>('api/fund');
const { connectKeys } = real<typeof Connect>('api/connect');
const { negotiateKeys } = real<typeof Negotiate>('api/negotiate');
const { noticeKeys } = real<typeof NoticeApi>('api/notice');
const { assistantKeys } = real<typeof Assistant>('api/assistant');

/** 그 약속의 읽기, 여러 약속을 한데 그리는 읽기, 알림함 */
const contractReads = (id: number) => ({
  detail: contractKeys.detail(id),
  installments: contractKeys.installments(id),
  changes: changeKeys.history(id),
  overdueNotes: overdueKeys.notes(id),
  documents: documentKeys.list(id),
  transfers: fundKeys.transfers(id),
  invite: connectKeys.invite(id),
});
const SHARED = {
  list: contractKeys.list('ACTIVE'),
  summary: repayKeys.summary(true),
  calendar: repayKeys.calendar('2027-03'),
  batch: changeKeys.batch(5),
  helper: assistantKeys.latest,
};
const INBOX = { inbox: noticeKeys.inboxList('ALL'), unread: noticeKeys.unreadCount };
/** 소식으로 다시 읽으면 안 되는 것(까닭은 realtime.ts 머리) */
const NEVER = {
  qr: connectKeys.qr(7),
  scan: connectKeys.scan(7),
  offers: negotiateKeys.history(7),
  original: documentKeys.original(7, 1),
  originalHash: documentKeys.originalHash(7, 'h'),
  document: documentKeys.detail(1),
  payoff: closedDocumentKeys.payoff(1),
  signed: closedDocumentKeys.signed(7, 1),
  paper: signedPaperKeys.detail(7, 1),
  changePaper: changeKeys.paper(7, 2),
  fundUnread: fundKeys.unread(7),
  helperSettings: assistantKeys.settings,
  memories: assistantKeys.memories,
  alertSettings: noticeKeys.alertSettings,
  me: ['user', 'me'],
};
const other = Object.fromEntries(Object.entries(contractReads(8)).map(([name, key]) => [`${name} 8`, key]));

const settle = () => new Promise<void>((resolve) => setImmediate(resolve));
async function pass(ms: number): Promise<void> {
  await settle();
  mock.timers.tick(ms);
  await settle();
}

let client: InstanceType<typeof query.QueryClient>;
let reread: ReturnType<typeof createReread>;
/** 읽은 것의 이름, 읽은 차례대로 */
let reads: string[];
const stops: (() => void)[] = [];

/** 화면이 보고 있는 읽기 하나 */
function watch(name: string, queryKey: readonly unknown[], queryFn: () => unknown = () => ({ version: 5 })) {
  const observer = new query.QueryObserver(client, {
    queryKey,
    queryFn: async () => {
      reads.push(name);
      return queryFn();
    },
    staleTime: Infinity,
  });
  stops.push(observer.subscribe(() => undefined));
}
const signal = (contractId: number, version: number | null, type = 'OFFER_SENT') => reread.onMessage(JSON.stringify({ type, contractId, version }));
const names = (...groups: object[]) => groups.flatMap((group) => Object.keys(group)).sort();
/** 그사이 읽은 것 */
function taken(): string[] {
  return reads.splice(0).sort();
}

beforeEach(() => {
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'] });
  client = new query.QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });
  reread = createReread(client);
  reads = [];
});
afterEach(() => {
  reread.drop();
  for (const stop of stops.splice(0)) stop();
  client.clear();
  mock.timers.reset();
});

async function watchAll() {
  for (const group of [contractReads(7), other, SHARED, INBOX, NEVER]) for (const [name, key] of Object.entries(group)) watch(name, key);
  await settle();
  taken();
}

test('소식이 오면 그 약속과 여러 약속을 한데 그리는 것, 알림함만 한 번씩 다시 읽는다', async () => {
  await watchAll();
  signal(7, 5);
  assert.deepEqual(taken(), []);
  await pass(300);
  assert.deepEqual(taken(), names(contractReads(7), SHARED, INBOX));
});

test('이어지면 모든 약속을 다시 읽는다. QR, 원문, 설정 등은 그때도 두어 바뀌지 않는다', async () => {
  await watchAll();
  reread.onReady();
  await pass(300);
  assert.deepEqual(taken(), names(contractReads(7), other, SHARED, INBOX));
});

test('version: 읽어 둔 상세보다 작으면 알림함만, 같거나 크거나 없으면 약속도 읽는다. 모르는 종류도 읽는다', async () => {
  watch('detail', contractKeys.detail(7));
  watch('unread', noticeKeys.unreadCount);
  await settle();
  taken();
  for (const [version, expected] of [
    [4, ['unread']],
    [5, ['detail', 'unread']],
    [6, ['detail', 'unread']],
    [null, ['detail', 'unread']],
  ] as const) {
    signal(7, version, 'SOMETHING_NEW');
    await pass(300);
    assert.deepEqual(taken(), expected, String(version));
  }
});

test('깨진 본문은 조용히 버린다', async () => {
  watch('unread', noticeKeys.unreadCount);
  await settle();
  taken();
  for (const body of ['', '{', '{"type":"SESSION_REPLACED"}', '{"type":"A","contractId":"7","version":1}']) reread.onMessage(body);
  await pass(1_000);
  assert.deepEqual(taken(), []);
});

test('짧은 사이 온 여러 소식은 한 번만 읽는다', async () => {
  await watchAll();
  signal(7, 5);
  await pass(100);
  signal(8, null, 'REPAID');
  signal(7, 6);
  reread.onMessage('깨진 글');
  await pass(200);
  assert.deepEqual(taken(), names(contractReads(7), other, SHARED, INBOX));
  await pass(5_000);
  assert.deepEqual(taken(), []);
});

/** 끝내기 전까지 보내는 중인 요청 */
function send(): () => void {
  let finish = () => undefined as void;
  const mutation = client.getMutationCache().build(client, { mutationFn: () => new Promise<void>((resolve) => (finish = resolve)), networkMode: 'always' });
  void mutation.execute(undefined);
  return () => finish();
}

test('보내는 중인 요청이 있으면 끝날 때까지 미루고, 끝나지 않으면 20초 뒤에는 읽는다', async () => {
  watch('detail', contractKeys.detail(7));
  await settle();
  taken();
  const finish = send();
  await settle();
  signal(7, 6);
  for (let i = 0; i < 10; i += 1) await pass(300);
  assert.deepEqual(taken(), []);
  finish();
  await pass(300);
  assert.deepEqual(taken(), ['detail']);
  const never = send();
  await settle();
  signal(7, 6);
  for (let i = 0; i < 70; i += 1) await pass(300);
  assert.deepEqual(taken(), ['detail']);
  never();
});

test('처음 읽는 중에 온 소식은 그 읽기가 끝난 뒤 한 번 더 읽는다', async () => {
  const answers: ((value: unknown) => void)[] = [];
  watch('detail', contractKeys.detail(7), () => new Promise((resolve) => answers.push(resolve)));
  await settle();
  signal(7, 2);
  await pass(300);
  assert.deepEqual(taken(), ['detail']);
  answers[0]({ version: 1 });
  await settle();
  assert.deepEqual(taken(), ['detail']);
  answers[1]({ version: 2 });
  await settle();
  assert.deepEqual(client.getQueryData(contractKeys.detail(7)), { version: 2 });
  assert.deepEqual(taken(), []);
});

test('앱이 뒤에 있는 동안은 읽지 않고, 앞으로 오면 모아 둔 소식을 한 번 읽는다. 보내는 중이라 미루던 것도', async () => {
  await watchAll();
  signal(7, 6);
  reread.setAway(true);
  await pass(60_000);
  assert.deepEqual(taken(), []);
  reread.setAway(false);
  await pass(300);
  assert.deepEqual(taken(), names(contractReads(7), SHARED, INBOX));

  const finish = send();
  await settle();
  signal(7, 6);
  await pass(900);
  reread.setAway(true);
  finish();
  await pass(60_000);
  assert.deepEqual(taken(), []);
  reread.setAway(false);
  await pass(300);
  assert.deepEqual(taken(), names(contractReads(7), SHARED, INBOX));

  // 뒤에 있는 사이 로그아웃했으면 돌아와도 읽지 않는다. 모은 것이 없을 때도
  signal(7, 6);
  reread.setAway(true);
  reread.drop();
  reread.setAway(false);
  await pass(60_000);
  assert.deepEqual(taken(), []);
});

test('버리면(로그아웃, 계정 바뀜) 모아 둔 소식으로 읽지 않는다', async () => {
  await watchAll();
  signal(7, 6);
  reread.onReady();
  reread.drop();
  await pass(60_000);
  assert.deepEqual(taken(), []);
});

test('처음 읽기가 끝나기 전에 계정이 바뀌면 한 번 더 읽지 않는다', async () => {
  let answer: (value: unknown) => void = () => undefined;
  watch('detail', contractKeys.detail(7), () => new Promise((resolve) => (answer = resolve)));
  await settle();
  signal(7, 2);
  await pass(300);
  taken();
  session.configureSessionStorage(session.createMemoryStorage());
  await session.clearTokens();
  answer({ version: 1 });
  await settle();
  assert.deepEqual(taken(), []);
});
