// F4m(빌리는 사람 안전 확인 멈춤)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 본문은 F4b 와 같은 파일이라, 어느 진입 파일이 그려졌는지는 두 파일의 내보내기를 감싸 센다.
// 보는 것: 멈춘 뒤와 다시 열었을 때 F4m, 나가는 길은 홈 하나, 번호는 글로만, 상대에게 까닭이 보이지 않음.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as Questions from '../../../domain/safetyQuestions.ts';
import type * as DevState from '../../../store/devState.ts';
import type { Contract, HelpLine } from '../../../types/index.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, pressHardwareBack, query, real, setCanGoBack, setSearchParams } from '../../connect/shared/testing/renderScreen.ts';

const negotiateMock = real<{ -readonly [K in keyof typeof NegotiateMock]: (typeof NegotiateMock)[K] }>('api/mock/fixtures/negotiate');
const { getNegotiateContract, resetNegotiateMock } = negotiateMock;
const signMock = real<{ -readonly [K in keyof typeof SignMock]: (typeof SignMock)[K] }>('api/mock/fixtures/sign');
const { safetyCheck, simulateSignPeer } = signMock;
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { BORROWER_QUESTIONS } = real<typeof Questions>('domain/safetyQuestions');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { contractKeys } = real<{ contractKeys: { all: readonly unknown[]; detail: (id: number) => readonly unknown[] } }>('api/contract');

const SIGN_ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const NEGOTIATE_ROUTE = { path: 'features/negotiate/shared/NegotiateRoute', name: 'NegotiateRoute' };
const DETAIL_ROUTE = { path: 'features/contract/shared/ContractDetailRoute', name: 'ContractDetailRoute' };
const HOME = { how: 'dismissTo', to: '/(tabs)/home' };
const { borrowerFirst, borrowerStopped, safetyFirst, safetyStopped }: Record<string, number> = SIGN_SEED_IDS;
const [ASKED, FORWARD] = BORROWER_QUESTIONS;

type Screen = Awaited<ReturnType<typeof openScreen>>;
type Client = InstanceType<typeof query.QueryClient>;

/** 두 멈춤 화면의 내보내기를 감싸 마지막에 그려진 것을 남긴다 */
let drawn: 'F4b' | 'F4m' | null = null;
type StopModule = Record<string, (props: Record<string, unknown>) => unknown>;
for (const [name, path] of [['F4b', 'lender'], ['F4m', 'borrower']] as const) {
  const file = real<StopModule>(`features/sign/${path}/${name}SafetyStop`);
  const original = file[`${name}SafetyStop`];
  file[`${name}SafetyStop`] = (props) => {
    drawn = name;
    return original(props);
  };
}

let clients: Client[] = [];
const newClient = () => {
  const client = new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
  clients.push(client);
  return client;
};
const stored = (id: number) => getNegotiateContract(id, getDevFlags())!;
const sent = (client: Client, id: number) => client.getMutationCache().findAll({ mutationKey: signKeys.request(id) }).length;
const moved = (id: number, pathname: string) => ({ how: 'replace', to: { pathname, params: { id: String(id) } } });
/** 명세 F-CTR-15 의 도움받을 곳 */
const HELP = [['경찰', '112'], ['금융감독원', '1332']];
const stopped = (screen: Screen) => screen.has('서명을 멈추고\n협상을 끝냈어요');
const numbers = (screen: Screen) => screen.parts('Row').map((row) => [row.title, (row.right as { props: { children: string } }).props.children]);
const choose = (screen: Screen, label: string) =>
  screen.run(screen.parts('Pressable').find((part) => part.accessibilityLabel === label)!.onPress as () => void);

/** 화면에 보이는 글 전부(머리 말풍선, 판, 줄, 버튼 값까지) */
const shownText = (screen: Screen) =>
  JSON.stringify(
    ['Page', 'BubbleHeader', 'StepCard', 'Row', 'Text', 'Button', 'Pressable', 'Sheet'].map((name) =>
      screen.parts(name).map((props) => ['title', 'sub', 'label', 'lead', 'foot', 'body', 'children', 'accessibilityLabel'].map((key) => plain(props[key]))),
    ),
  );
/** 글만 남긴다(그림과 함수는 뺌) */
function plain(value: unknown): unknown {
  if (typeof value === 'string' || typeof value === 'number') return value;
  if (Array.isArray(value)) return value.map(plain);
  if (typeof value !== 'object' || value === null) return null;
  if ('props' in value) return plain((value as { props: { children?: unknown } }).props.children);
  return Object.values(value).map(plain);
}

/** 질문에 「네」를 고르고 a1 「멈추기」 */
async function stopFromQuestions(client = newClient(), label = ASKED.yes) {
  const screen = await openScreen(SIGN_ROUTE, { contractId: borrowerFirst }, client);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined));
  await choose(screen, label);
  await screen.run((screen.sheet()?.primary as { onPress: () => void }).onPress);
  return { screen, client };
}

async function openStopped(contractId = borrowerStopped, client = newClient()) {
  const screen = await openScreen(SIGN_ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => stopped(screen)));
  return { screen, client };
}

test.beforeEach(() => {
  drawn = null;
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  negotiateMock.getNegotiateContract = getNegotiateContract;
  signMock.safetyCheck = safetyCheck;
  useDevState.setState({ networkError: false, safetyReplyLost: false });
});

test('2번 「네」로 멈추면 같은 주소에서 F4m: 상대 이름, 두 곳의 번호, 3 서명 칸', async () => {
  const { screen, client } = await stopFromQuestions(newClient(), FORWARD.yes);
  assert.ok(await screen.until(() => stopped(screen)));
  assert.equal(drawn, 'F4m');
  assert.equal(sent(client, borrowerFirst), 1);
  assert.deepEqual([stored(borrowerFirst).endReason, stored(borrowerFirst).endedByRole], ['SAFETY_STOP', 'BORROWER']);
  assert.ok(screen.has('도윤님에게는 이유를 알리지 않아요'));
  assert.deepEqual(numbers(screen), HELP);
  assert.equal(screen.parts('Page')[0].title, '서명 전 안전 확인');
  assert.equal(screen.parts('StepProgress')[0].current, 2);
  // 다시 읽어 상세가 끝남이 돼도 다른 주소로 넘기거나 알림창을 띄우지 않는다
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  await screen.wait(500);
  assert.ok(stopped(screen));
  assert.deepEqual([screen.navigations.length, screen.sheet()], [0, undefined]);
});

test('번호는 글로만 보인다. 누를 수 있는 것은 「홈으로」 하나', async () => {
  const { screen } = await openStopped();
  for (const row of screen.parts('Row')) assert.equal(row.onPress, undefined);
  for (const text of screen.parts('Text')) assert.equal(text.onPress, undefined);
  assert.equal(screen.parts('Pressable').length, 0);
  assert.deepEqual(screen.parts('Button').map((part) => part.label), ['홈으로']);
});

test('「홈으로」와 앱바 뒤로는 홈으로 가고, 질문으로 되돌아가지 않는다', async () => {
  const { screen } = await openStopped();
  await screen.press('홈으로');
  assert.deepEqual(screen.navigations, [HOME]);
  await screen.close();
  const again = (await openStopped()).screen;
  await again.back();
  assert.deepEqual(again.navigations, [HOME]);
});

// ─── 알림함에서 연 멈춤 화면의 뒤로(12.24 결정) ──────────────

/** 안드로이드 뒤로 키. 화면이 맡지 않으면(기기 기본 동작) false */
async function pressAndroidBack(screen: Screen): Promise<boolean> {
  let handled = false;
  await screen.run(() => {
    handled = pressHardwareBack();
  });
  return handled;
}
const PAGE = { path: '../app/contract/[id]/sign/index', name: 'default' };
async function openPage(contractId: number, from?: string, client = newClient()) {
  setSearchParams({ id: String(contractId), from });
  return openScreen(PAGE, {}, client, 'android');
}

test('알림함에서 연 F4b, F4m: 앱바 뒤로와 안드로이드 뒤로는 쌓인 알림함, 바로 열었으면 알림함을 연다. 두 번 눌러도 한 번, 「홈으로」는 홈', async () => {
  for (const contractId of [safetyStopped, borrowerStopped]) {
    for (const stacked of [true, false]) {
      const expected = [stacked ? { how: 'back' } : { how: 'replace', to: '/(tabs)/inbox' }];
      for (const press of [(screen: Screen) => screen.back(), pressAndroidBack]) {
        setCanGoBack(stacked);
        const screen = await openPage(contractId, 'inbox');
        assert.ok(await screen.until(() => stopped(screen)));
        await press(screen);
        assert.notEqual(await press(screen), false);
        assert.deepEqual(screen.navigations, expected, `${contractId} ${stacked}`);
        await closeScreens();
      }
    }
    const screen = await openPage(contractId, 'inbox');
    assert.ok(await screen.until(() => stopped(screen)));
    await screen.press('홈으로');
    assert.deepEqual(screen.navigations, [HOME]);
    await closeScreens();
  }
});

test('알림함이 아닌 길이나 모르는 from 으로 연 F4b, F4m: 앱바 뒤로는 홈, 안드로이드 뒤로 키는 맡지 않는다', async () => {
  for (const contractId of [safetyStopped, borrowerStopped]) {
    for (const from of [undefined, 'abc']) {
      const screen = await openPage(contractId, from);
      assert.ok(await screen.until(() => stopped(screen)));
      assert.equal(await pressAndroidBack(screen), false);
      await screen.back();
      assert.deepEqual(screen.navigations, [HOME]);
      await closeScreens();
    }
  }
});

test('from=inbox 는 멈춤 화면 밖으로 새지 않는다: 안전 확인 중에는 뒤로를 맡지 않고, 거기서 멈추면 홈, 다른 주소로 넘길 때는 뺀다', async () => {
  const client = newClient();
  const live = await openPage(borrowerFirst, 'inbox', client);
  assert.ok(await live.until(() => live.button('서명하기') !== undefined));
  assert.equal(await pressAndroidBack(live), false);
  await choose(live, ASKED.yes);
  await live.run((live.sheet()?.primary as { onPress: () => void }).onPress);
  assert.ok(await live.until(() => stopped(live)));
  assert.equal(await pressAndroidBack(live), false);
  await live.back();
  assert.deepEqual(live.navigations, [HOME]);
  // 멈추기 뒤의 다시 읽기가 끝난 다음 치운다(남으면 캐시 시계가 시험을 5분 붙잡는다)
  assert.ok(await live.until(() => client.isMutating() === 0));
  await closeScreens();
  // 다시 살아난 협상
  negotiateMock.getNegotiateContract = (...args) => {
    const detail = getNegotiateContract(...args);
    return detail && { ...detail, status: 'NEGOTIATING', endReason: null, endedByRole: null };
  };
  const alive = await openPage(borrowerStopped, 'inbox');
  assert.ok(await alive.until(() => alive.navigations.length > 0));
  assert.deepEqual(alive.navigations, [moved(borrowerStopped, '/contract/[id]/negotiate')]);
});

test('협상 주소는 내가 멈춘 약속에만 from=inbox 를 서명 주소로 넘긴다', async () => {
  const goes = async (contractId: number) => {
    const screen = await openScreen(NEGOTIATE_ROUTE, { contractId, from: 'inbox' }, newClient());
    assert.ok(await screen.until(() => screen.navigations.length > 0));
    const to = [...screen.navigations];
    await closeScreens();
    return to;
  };
  for (const id of [safetyStopped, borrowerStopped]) {
    assert.deepEqual(await goes(id), [{ how: 'replace', to: { pathname: '/contract/[id]/sign', params: { id: String(id), from: 'inbox' } } }]);
  }
  // 이미 맺은 약속은 약속 상세로, from 없이
  assert.deepEqual(await goes(3201), [moved(3201, '/contract/[id]')]);
});

test('나갔다 오거나 앱을 새로 켜고 주소로 바로 열어도 F4m 이고, 질문을 다시 묻거나 보내지 않는다', async () => {
  const { screen, client } = await stopFromQuestions();
  assert.ok(await screen.until(() => stopped(screen)));
  await screen.close();
  // 같은 앱에서 나갔다 옴 / 받은 응답도 상세도 없는 새 앱
  for (const next of [client, newClient()]) {
    drawn = null;
    const before = sent(next, borrowerFirst);
    const { screen: back } = await openStopped(borrowerFirst, next);
    assert.equal(drawn, 'F4m');
    assert.equal(back.button('서명하기'), undefined);
    assert.deepEqual(numbers(back), HELP);
    assert.equal(sent(next, borrowerFirst), before);
    await back.close();
  }
});

test('빌려주는 사람이 멈춘 협상은 그대로 F4b', async () => {
  const { screen } = await openStopped(safetyStopped);
  assert.equal(drawn, 'F4b');
  assert.ok(screen.has('하린님에게는 이유를 알리지 않아요'));
});

test('약속 주소나 협상 주소로 들어와도 서명 주소로 와서 F4m 을 본다', async () => {
  const detail = await openScreen(DETAIL_ROUTE, { contractId: borrowerStopped }, newClient());
  assert.ok(await detail.until(() => detail.navigations.length > 0));
  assert.deepEqual(detail.navigations, [moved(borrowerStopped, '/contract/[id]/negotiate')]);
  await detail.close();
  const negotiate = await openScreen(NEGOTIATE_ROUTE, { contractId: borrowerStopped }, newClient());
  assert.ok(await negotiate.until(() => negotiate.navigations.length > 0));
  assert.deepEqual(negotiate.navigations, [moved(borrowerStopped, '/contract/[id]/sign')]);
});

test('서버가 준 도움받을 곳이 있으면 그것을 그린다', async () => {
  const helpLines: HelpLine[] = [{ name: '시험 기관', number: '000' }];
  signMock.safetyCheck = (...args) => ({ ...safetyCheck(...args), helpLines });
  const { screen, client } = await stopFromQuestions();
  assert.ok(await screen.until(() => stopped(screen)));
  assert.deepEqual(numbers(screen), [['시험 기관', '000']]);
  assert.ok(await screen.until(() => client.isMutating() === 0));
});

test('멈춘 뒤 상세를 다시 읽지 못해도 F4m 을 보인다', async () => {
  signMock.safetyCheck = (...args) => {
    const result = safetyCheck(...args);
    useDevState.setState({ networkError: true });
    return result;
  };
  const { screen, client } = await stopFromQuestions();
  assert.ok(await screen.until(() => stopped(screen)));
  // 다시 읽기가 실패해 화면이 가진 상세는 아직 멈추기 전 것이다
  assert.ok(await screen.until(() => client.isMutating() === 0));
  const read = client.getQueryState<Contract>(contractKeys.detail(borrowerFirst));
  assert.deepEqual([read?.status, read?.data?.status], ['error', 'SIGNING']);
  assert.ok(stopped(screen));
  assert.deepEqual([drawn, screen.sheet()], ['F4m', undefined]);
});

test('멈추기 응답을 못 받았어도 다시 보내지 않고 F4m 으로 간다', async () => {
  useDevState.setState({ safetyReplyLost: true });
  const { screen, client } = await stopFromQuestions();
  assert.ok(await screen.until(() => stopped(screen)));
  assert.equal(drawn, 'F4m');
  assert.equal(sent(client, borrowerFirst), 1);
  assert.deepEqual(numbers(screen), HELP);
});

test('상대가 멈췄으면 F4m 이 아니라 이유 없는 「협상이 끝났어요」. 새로 열면 협상 종료로', async () => {
  const client = newClient();
  const screen = await openScreen(SIGN_ROUTE, { contractId: borrowerFirst }, client);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined));
  // 상대의 안전 멈춤도 서버는 QUIT 으로 준다(API v0.6.46)
  simulateSignPeer(borrowerFirst, 'quit', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(screen.sheet()?.body, '약속은 맺지 않았고 오간 돈도 없어요.');
  assert.deepEqual([drawn, screen.has('1332')], [null, false]);
  await screen.close();
  const again = await openScreen(SIGN_ROUTE, { contractId: borrowerFirst }, newClient());
  assert.ok(await again.until(() => again.navigations.length > 0));
  assert.deepEqual(again.navigations, [moved(borrowerFirst, '/contract/[id]/negotiate')]);
  assert.equal(drawn, null);
});

test('빌리는 사람이 멈춘 것을 빌려주는 사람이 열면, 서버가 SAFETY_STOP 을 그대로 줘도 까닭과 도움받을 곳이 보이지 않는다', async () => {
  for (const endReason of ['QUIT', 'SAFETY_STOP'] as const) {
    negotiateMock.getNegotiateContract = (...args) => {
      const detail = getNegotiateContract(...args);
      return detail && { ...detail, status: 'ENDED', myAction: 'NONE', endReason, endedByRole: 'BORROWER', endedAt: '2026-12-23T03:00:00Z' };
    };
    const sign = await openScreen(SIGN_ROUTE, { contractId: safetyFirst }, newClient());
    assert.ok(await sign.until(() => sign.navigations.length > 0));
    assert.deepEqual(sign.navigations, [moved(safetyFirst, '/contract/[id]/negotiate')]);
    assert.equal(drawn, null);
    await sign.close();
    const ended = await openScreen(NEGOTIATE_ROUTE, { contractId: safetyFirst }, newClient());
    assert.ok(await ended.until(() => ended.button('홈으로') !== undefined));
    assert.equal(ended.navigations.length, 0);
    const text = shownText(ended);
    assert.ok(text.includes('하린님과의 협상이') && text.includes('차용증은 만들지 않았어요'));
    for (const clue of ['안전', '멈', '112', '1332', '이유']) assert.equal(text.includes(clue), false, clue);
    await ended.close();
  }
});
