// 안전 확인 화면(F4a, F4b)을 실제 화면과 목업으로 돌려 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 되돌릴 수 없는 요청이라 몇 번 보내는지, 결과를 모를 때와 나갔다 왔을 때 무엇을 막는지를 본다. 규칙만 보는 것은 hooks/signStage.test.ts.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as Questions from '../../../domain/safetyQuestions.ts';
import type * as Session from '../../../lib/session.ts';
import type * as DevState from '../../../store/devState.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';

const { agree, getNegotiateContract, NEGOTIATE_SEED_IDS, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { simulateSignPeer } = real<typeof SignMock>('api/mock/fixtures/sign');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { BORROWER_QUESTIONS, LENDER_QUESTIONS } = real<typeof Questions>('domain/safetyQuestions');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { contractKeys } = real<{ contractKeys: { all: readonly unknown[]; detail: (id: number) => readonly unknown[] } }>('api/contract');
const session = real<typeof Session>('lib/session');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const { safetyFirst: id, safetyAgain, safetyUnchecked }: Record<string, number> = SIGN_SEED_IDS;
type Screen = Awaited<ReturnType<typeof openScreen>>;

/** 보낸 기록은 3초만 남긴다. 기본 5분이면 저장소를 비운 뒤 끝난 요청의 타이머가 테스트를 붙잡는다 */
const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });

/** 보낸 요청 수 */
const sent = (client: InstanceType<typeof query.QueryClient>, contractId = id) =>
  client.getMutationCache().findAll({ mutationKey: signKeys.request(contractId) }).length;

async function open(client = newClient(), contractId = id) {
  const screen = await openScreen(ROUTE, { contractId }, client);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined || screen.button('홈으로') !== undefined));
  return { screen, client };
}

const answer = (screen: Screen, index: number, value: 'YES' | 'NO') => {
  const label = value === 'NO' ? LENDER_QUESTIONS[index].no : LENDER_QUESTIONS[index].yes;
  const row = screen.parts('Pressable').find((part) => part.accessibilityLabel === label) as { onPress: () => void };
  return screen.run(row.onPress);
};
const answerAllNo = async (screen: Screen) => {
  for (const index of [0, 1, 2]) await answer(screen, index, 'NO');
};
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void; busy?: boolean };
const secondary = (screen: Screen) => screen.sheet()?.secondary as { label: string; onPress: () => void };
/** 안전 확인을 통과해 다음 화면(F4c 원문 읽고 서명)이 떴는지 */
const passed = (screen: Screen) => screen.button('원문 보고 서명하기') !== undefined;
const toastTexts = () => JSON.stringify(useToastStore.getState());
const stored = (contractId = id) => getNegotiateContract(contractId, getDevFlags())!;

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
});
test.afterEach(async () => {
  await closeScreens();
  useDevState.setState({ networkError: false, safetyReplyLost: false, safetyAnswered: false, counterUsedUp: false });
});

test('처음에는 고른 답이 없고, 셋 다 「아니요」여야 「서명하기」가 켜진다. 두 번 눌러도 한 번만 보내고 통과하면 원문 화면', async () => {
  const { screen, client } = await open();
  assert.equal(screen.parts('Pressable').some((part) => (part.accessibilityState as { checked?: boolean })?.checked), false);
  assert.equal(screen.canPress('서명하기'), false);
  await answer(screen, 0, 'NO');
  await answer(screen, 1, 'NO');
  assert.equal(screen.canPress('서명하기'), false);
  await answer(screen, 2, 'NO');
  assert.equal(screen.canPress('서명하기'), true);
  const { onPress } = screen.button('서명하기') as { onPress: () => void };
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => !screen.canPress('서명하기'), 200));
  assert.ok(await screen.until(() => passed(screen)));
  assert.equal(sent(client), 1);
  assert.equal(stored().mySafetyCheck, 'PASS');
});

test('역제안을 다 썼어도 빌려주는 사람의 질문 화면은 그대로', async () => {
  const texts = async () => {
    const { screen } = await open();
    await answerAllNo(screen);
    assert.ok(screen.has('하나라도 「네」를 고르면 서명을 멈춰요'));
    assert.equal(screen.has('역제안을 5번 다 써서'), false);
    assert.equal(screen.button('서명하기')?.accessibilityHint, undefined);
    assert.equal(screen.canPress('서명하기'), true);
    await closeScreens();
  };
  await texts();
  useDevState.setState({ counterUsedUp: true });
  await texts();
});

test('「네」를 고르면 a1, 「답 다시 고르기」는 보내지 않고 답을 비운다', async () => {
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  assert.equal(screen.sheet()?.body, '경찰 112, 금융감독원 1332를 알려 드려요.');
  await screen.run(secondary(screen).onPress);
  assert.equal(screen.sheet(), undefined);
  assert.equal(screen.parts('Pressable').some((part) => (part.accessibilityState as { checked?: boolean })?.checked), false);
  assert.equal(sent(client), 0);
});

test('「멈추기」는 두 번 눌러도 한 번, 멈춤 화면에 112 와 1332, 다시 열어도 멈춤 화면', async () => {
  const { screen, client } = await open();
  await answer(screen, 1, 'YES');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.has('서명을 멈추고')));
  assert.equal(sent(client), 1);
  assert.deepEqual([stored().endReason, stored().endedByRole], ['SAFETY_STOP', 'LENDER']);
  assert.ok(screen.has('하린님에게는 이유를 알리지 않아요'));
  assert.deepEqual(screen.parts('Row').map((row) => row.title), ['경찰', '금융감독원']);
  assert.equal(screen.navigations.length, 0);
  await screen.close();
  // 앱을 새로 연 것처럼 받은 응답이 없어도 같다
  const again = await open(newClient());
  assert.ok(again.screen.has('서명을 멈추고'));
  assert.equal(again.screen.parts('Row').length, 2);
});

test('응답을 못 받았는데 서버는 받았으면 다시 보내지 않고 다시 읽은 상태로 간다', async () => {
  useDevState.setState({ safetyReplyLost: true });
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.has('서명을 멈추고')));
  assert.equal(sent(client), 1);
});

test('보내지도 읽지도 못했으면 「불러오지 못했어요」로 잠그고, 다시 읽은 뒤에 고른 답 그대로 다시 누를 수 있다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  useDevState.setState({ networkError: true });
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.canPress('약속 취소'), false);
  assert.equal(sent(client), 1);
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('서명하기')));
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen)));
});

test('멈추기를 못 보냈으면 「네」가 남아, 「서명하기」로 지나가지 않고 a1 이 다시 뜬다', async () => {
  const { screen } = await open();
  await answerAllNo(screen);
  await answer(screen, 2, 'YES');
  useDevState.setState({ networkError: true });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('서명하기')));
  await screen.press('서명하기');
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  assert.equal(stored().mySafetyCheck, 'NONE');
});

test('보내는 중에 나갔다 돌아오면 결과를 읽을 때까지 잠겨 있고, 또 보내지 않는다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  await screen.close();
  const back = await openScreen(ROUTE, { contractId: id }, client);
  assert.equal(back.canPress('약속 취소'), false);
  for (const row of back.parts('Pressable')) if (row.accessibilityRole === 'radio') assert.equal(row.disabled, true);
  assert.ok(await back.until(() => passed(back)));
  assert.equal(sent(client), 1);
});

test('보낸 뒤 나갔다가 못 읽고 돌아오면 옛 버튼을 보이지 않고 「다시 불러오기」', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  await screen.close();
  await screen.wait(500);
  useDevState.setState({ networkError: true });
  const back = await openScreen(ROUTE, { contractId: id }, client);
  assert.equal(back.button('서명하기'), undefined);
  assert.ok(await back.until(() => back.canPress('다시 불러오기')));
  useDevState.setState({ networkError: false });
  await back.press('다시 불러오기');
  assert.ok(await back.until(() => passed(back)));
});

test('다른 기기에서 이미 통과한 뒤 「멈추기」를 누르면 말없이 넘기지 않고 알린다', async () => {
  useDevState.setState({ safetyAnswered: true });
  const { screen } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => toastTexts().includes('이미 안전 확인을 마쳤어요') && passed(screen)));
});

/** 홈 화면이 아래에 남아 있을 때처럼, 함께 다시 읽히는 느린 목록을 하나 둔다 */
function slowList(client: InstanceType<typeof query.QueryClient>, ms: number) {
  const queryFn = () => new Promise((resolve) => setTimeout(() => resolve([]), ms));
  return new query.QueryObserver(client, { queryKey: [...contractKeys.all, 'slow'], queryFn, initialData: [] }).subscribe(() => undefined);
}

test('홈 목록이 상세보다 늦게 와서 화면이 먼저 바뀌어도, 이미 통과한 뒤 멈추기를 알린다', async () => {
  useDevState.setState({ safetyAnswered: true });
  const client = newClient();
  const off = slowList(client, 1_500);
  const { screen } = await open(client);
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => passed(screen)));
  assert.ok(await screen.until(() => toastTexts().includes('이미 안전 확인을 마쳤어요'), 500));
  off();
});

test('느린 홈 목록을 기다리지 않고, 상세를 새로 읽을 때까지는 다시 보낼 수 없다', async () => {
  const client = newClient();
  const off = slowList(client, 3_000);
  const { screen } = await open(client);
  await answerAllNo(screen);
  const before = client.getQueryState(contractKeys.detail(id))!.dataUpdatedAt;
  useDevState.setState({ networkError: true });
  await screen.press('서명하기');
  assert.ok(await screen.until(() => client.getMutationCache().getAll().length === 1));
  // 요청은 실패하고 다시 읽기는 되게: 요청 응답(300ms)과 다시 읽기 응답(600ms) 사이에 연결을 돌려 놓는다
  await screen.wait(420);
  useDevState.setState({ networkError: false });
  const started = Date.now();
  while (!screen.canPress('서명하기')) {
    assert.ok(Date.now() - started < 1_500, '느린 목록까지 기다림');
    await screen.wait(20);
  }
  assert.ok(client.getQueryState(contractKeys.detail(id))!.dataUpdatedAt > before, '새로 읽기 전에 풀림');
  assert.equal(client.getQueryState(contractKeys.detail(id))!.isInvalidated, false);
  assert.ok(toastTexts().includes('응답을 받지 못했어요'));
  assert.equal(sent(client), 1);
  off();
});

test('통과한 뒤에도(원문 화면 자리) 안내한 대로 약속을 취소할 수 있다', async () => {
  useDevState.setState({ safetyAnswered: true });
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => passed(screen) && toastTexts().includes('멈추려면 약속을 취소해 주세요')));
  assert.ok(await screen.until(() => screen.canPress('약속 취소')));
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 취소할까요?');
  // 알림은 가지 않고 상대가 열어 둔 화면만 바뀐다(F-CTR-14)
  assert.equal(screen.sheet()?.body, '하린님 화면에도 협상이 끝났다고 보여요. 다시 하려면 처음부터 해요.');
  // 못 보냈으면 잠그고 알린 뒤, 다시 읽으면 다시 누를 수 있다
  useDevState.setState({ networkError: true });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
  assert.equal(screen.canPress('약속 취소'), false);
  useDevState.setState({ networkError: false });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('약속 취소')));
  await screen.press('약속 취소');
  const before = sent(client);
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), before + 1);
  assert.deepEqual([stored().endReason, stored().endedByRole], ['QUIT', 'LENDER']);
});

test('통과한 뒤 취소 응답을 못 받고 상태가 그대로면 알린다', async () => {
  const { screen } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen) && screen.canPress('약속 취소')));
  await screen.press('약속 취소');
  useDevState.setState({ networkError: true });
  await screen.run(primary(screen).onPress);
  await screen.wait(420);
  useDevState.setState({ networkError: false });
  assert.ok(await screen.until(() => toastTexts().includes('응답을 받지 못했어요')));
  assert.equal(stored().status, 'SIGNING');
});

test('통과한 뒤 상대가 끝내면 보던 화면 위에 알리고, 마친 질문을 다시 그리지 않는다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen)));
  simulateSignPeer(id, 'quit', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(screen.button('서명하기'), undefined);
  assert.ok(passed(screen));
  await screen.run(primary(screen).onPress);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } }]);
});

test('빌리는 사람으로 열면 빌려주는 사람 질문이 나오지 않는다', async () => {
  const contractId = NEGOTIATE_SEED_IDS.borrowerCountered;
  const { version, latestOffer } = stored(contractId);
  agree(contractId, { version, offerId: latestOffer!.offerId }, getDevFlags());
  const screen = await openScreen(ROUTE, { contractId }, newClient());
  // 협상에서 합의한 약속도 빌리는 사람 화면(F4h)으로 이어진다
  assert.ok(await screen.until(() => screen.has(BORROWER_QUESTIONS[0].title)));
  assert.equal(screen.has(LENDER_QUESTIONS[0].title), false);
});

test('고른 답은 읽기 도구에 전해지고, 보낸 뒤 요청 기록에 남지 않는다', async () => {
  const { screen, client } = await open();
  await answer(screen, 0, 'NO');
  const radio = (label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label);
  assert.equal(radio(LENDER_QUESTIONS[0].no)?.['aria-checked'], true);
  assert.equal(radio(LENDER_QUESTIONS[0].yes)?.['aria-checked'], false);
  await answer(screen, 1, 'NO');
  await answer(screen, 2, 'NO');
  await screen.press('서명하기');
  await screen.wait(50);
  const record = client.getMutationCache().findAll({ mutationKey: signKeys.request(id) })[0].state.variables as Record<string, unknown>;
  assert.equal(JSON.stringify(record).includes(LENDER_QUESTIONS[0].code), false);
  assert.throws(() => (record.answers as () => unknown)());
  assert.ok(await screen.until(() => passed(screen)));
});

test('웹 키보드 Space 로도 답을 고르고, 「네」면 a1 이 뜨고, 보내는 중에는 고를 수 없다', async () => {
  const { screen } = await open();
  const press = async (label: string, key = ' ') => {
    const view = screen.parts('View').find((part) => part.onKeyDown && part.testID === label) as { onKeyDown: (event: unknown) => void };
    let prevented = false;
    await screen.run(() => view.onKeyDown({ key, preventDefault: () => (prevented = true) }));
    return prevented;
  };
  const checked = (label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label)?.['aria-checked'];
  assert.equal(await press(LENDER_QUESTIONS[0].no, 'a'), false);
  assert.equal(checked(LENDER_QUESTIONS[0].no), false);
  // 화면이 내려가지 않게 기본 동작도 막는다
  assert.equal(await press(LENDER_QUESTIONS[0].no), true);
  assert.equal(checked(LENDER_QUESTIONS[0].no), true);
  await press(LENDER_QUESTIONS[1].yes);
  assert.equal(screen.sheet()?.title, '이 답이면 서명을 멈춰요');
  await screen.run(secondary(screen).onPress);
  await answerAllNo(screen);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => !screen.canPress('서명하기'), 200));
  await press(LENDER_QUESTIONS[1].yes);
  assert.equal(checked(LENDER_QUESTIONS[1].no), true);
  assert.ok(await screen.until(() => passed(screen)));
});

test('답하는 도중 상대가 그만두면 이유 없이 알리고, 요청은 막고, 협상 종료로 간다', async () => {
  const { screen, client } = await open();
  await answerAllNo(screen);
  await answer(screen, 0, 'YES');
  simulateSignPeer(id, 'quit', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(screen.sheets().filter((sheet) => sheet.visible).length, 1);
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.navigations.length, 0);
  await screen.run(primary(screen).onPress);
  assert.deepEqual(screen.navigations, [{ how: 'replace', to: { pathname: '/contract/[id]/negotiate', params: { id: String(id) } } }]);
});

test('상대가 먼저 그만둔 줄 모르고 보내도 저장되지 않고 끝난 것을 알린다', async () => {
  const { screen } = await open();
  await answerAllNo(screen);
  simulateSignPeer(id, 'quit', getDevFlags());
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.sheet()?.title === '협상이 끝났어요'));
  assert.equal(stored().endReason, 'QUIT');
});

test('상대가 합의를 풀면 알리고 협상으로, 처음 열 때 이미 끝나 있으면 알림창 없이 협상 종료로', async () => {
  const { screen, client } = await open();
  simulateSignPeer(id, 'reopen', getDevFlags());
  await screen.run(() => client.invalidateQueries({ queryKey: contractKeys.all }));
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.ok(toastTexts().includes('하린님이 합의를 풀었어요'));
  await screen.close();
  simulateSignPeer(safetyAgain, 'quit', getDevFlags());
  const ended = await openScreen(ROUTE, { contractId: safetyAgain }, newClient());
  assert.ok(await ended.until(() => ended.navigations.length > 0));
  assert.equal(ended.sheet(), undefined);
});

test('「약속 취소」는 확인한 뒤 한 번만 보내고 협상 종료로 간다', async () => {
  const { screen, client } = await open();
  await screen.press('약속 취소');
  assert.equal(screen.sheet()?.title, '약속을 취소할까요?');
  await screen.run(secondary(screen).onPress);
  assert.equal(sent(client), 0);
  await screen.press('약속 취소');
  const { onPress } = primary(screen);
  await screen.run(() => {
    onPress();
    onPress();
  });
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.equal(sent(client), 1);
  assert.deepEqual([stored().endReason, stored().endedByRole], ['QUIT', 'LENDER']);
  assert.equal(screen.sheet(), undefined);
});

test('처음 맺는 약속이 아니면 질문 없이 바로 「서명하기」', async () => {
  const contractId = safetyAgain;
  const { screen, client } = await open(newClient(), contractId);
  assert.equal(screen.has(LENDER_QUESTIONS[0].title), false);
  assert.equal(screen.parts('ContextBand')[0].tag, undefined);
  assert.equal(screen.canPress('서명하기'), true);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => passed(screen)));
  assert.equal(sent(client, contractId), 1);
});

test('앱이 확인하지 못한 줄에는 체크를 붙이지 않는다', async () => {
  const { screen } = await open(newClient(), safetyUnchecked);
  const row = screen.parts('Row').find((part) => part.title === '주계좌');
  assert.deepEqual([row?.sub, row?.right], ['아직 확인하지 못했어요', undefined]);
  assert.equal(screen.parts('StepCard').find((part) => part.title === '앱이 확인한 것')?.checked, false);
});

test('멈춘 뒤 계정이 바뀌면 늦게 온 응답을 남기지 않는다', async () => {
  const { screen, client } = await open();
  await answer(screen, 0, 'YES');
  await screen.run(primary(screen).onPress);
  await screen.close();
  // 로그아웃: 토큰과 쿼리 저장소를 비운다
  await screen.run(() => session.clearTokens());
  client.clear();
  await screen.wait(600);
  assert.equal(client.getQueryData(signKeys.stopped(id)), undefined);
  assert.equal(client.getQueryData(signKeys.unread(id)), undefined);
});
