// 안전 확인(API-CTR-20)과 다시 협상(API-CTR-21)이 싣는 합의안 번호(offerId)를 실제 화면과 목업으로 본다(connect/shared/testing/renderScreen.ts). 주인 진성민
// 번호는 사용자가 보고 답한 합의안의 것이어야 한다. 답을 고르는 중, 알림창이 떠 있는 중, 요청 중에 합의안이 바뀌는 경우와 거절(VERSION_CONFLICT) 뒤를 본다.

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as NegotiateMock from '../../../api/mock/fixtures/negotiate.ts';
import type * as OriginalMock from '../../../api/mock/fixtures/original.ts';
import type * as SignMock from '../../../api/mock/fixtures/sign.ts';
import type * as SignSeeds from '../../../api/mock/fixtures/signSeeds.ts';
import type * as SignApi from '../../../api/sign.ts';
import type * as Questions from '../../../domain/safetyQuestions.ts';
import type * as Sha256 from '../../../lib/sha256.ts';
import type * as DevState from '../../../store/devState.ts';
import type { ReopenRequest, SafetyCheckRequest } from '../../../types/index.ts';
import type * as ToastStore from '../../../ui/toast.ts';
import { closeScreens, openScreen, query, real } from '../../connect/shared/testing/renderScreen.ts';
import { type Screen, watchToasts } from './testing/signing.ts';

const negotiateMock = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
const { getNegotiateContract, resetNegotiateMock } = negotiateMock;
const signMock = real<typeof SignMock>('api/mock/fixtures/sign');
const { simulateSignPeer } = signMock;
const { mockOriginalBytes } = real<typeof OriginalMock>('api/mock/fixtures/original');
const { sha256Hex } = real<typeof Sha256>('lib/sha256');
const { SIGN_SEED_IDS } = real<typeof SignSeeds>('api/mock/fixtures/signSeeds');
const { signKeys } = real<typeof SignApi>('api/sign');
const { BORROWER_QUESTIONS, LENDER_QUESTIONS } = real<typeof Questions>('domain/safetyQuestions');
const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
const { useToastStore } = real<typeof ToastStore>('ui/toast');
const { contractKeys } = real<{ contractKeys: { detail: (id: number) => readonly unknown[] } }>('api/contract');

const ROUTE = { path: 'features/sign/shared/SignRoute', name: 'SignRoute' };
const { safetyFirst, safetyAgain, signReady, remoteWait, borrowerFirst, borrowerReady }: Record<string, number> = SIGN_SEED_IDS;
type Client = InstanceType<typeof query.QueryClient>;

const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
const stored = (id: number) => getNegotiateContract(id, getDevFlags())!;
const offerOf = (id: number) => stored(id).latestOffer!.offerId;
const reagree = (id: number) => simulateSignPeer(id, 'reagree', getDevFlags());
/** 다른 기기에서 내 서명까지 마친 것처럼 */
const signAsMe = (id: number) =>
  signMock.sign(
    id,
    { version: 1, signImageBytes: 1, docHash: sha256Hex(mockOriginalBytes(id, getDevFlags(), Date.now())), consents: { readAll: true, eSignAgree: true }, identityVerificationId: `offer-${id}-${Math.random()}` },
    getDevFlags(),
  );
const refetch = (screen: Screen, client: Client, id: number) => screen.run(() => client.refetchQueries({ queryKey: contractKeys.detail(id) }));
const primary = (screen: Screen) => screen.sheet()?.primary as { label: string; onPress: () => void };
const radio = (screen: Screen, label: string) => screen.parts('Pressable').find((part) => part.accessibilityLabel === label)!;
const choose = (screen: Screen, label: string) => screen.run(radio(screen, label).onPress as () => void);
const anyChecked = (screen: Screen) => screen.parts('Pressable').some((part) => (part.accessibilityState as { checked?: boolean })?.checked);
const passLender = async (screen: Screen) => {
  for (const question of LENDER_QUESTIONS) await choose(screen, question.no);
};
const [ASKED, FORWARD, REPAY] = BORROWER_QUESTIONS;
const CHANGED = '그사이 내용이 바뀌었어요';
const NOT_STOPPED = '아직 멈추지 않았어요';
const REOPEN = '고칠 곳이 있어요, 다시 협상';

/** 서버에 닿은 요청 본문 */
let bodies: { check: SafetyCheckRequest[]; reopen: ReopenRequest[] };
const originals = { safetyCheck: signMock.safetyCheck, reopen: signMock.reopen, getNegotiateContract, endNegotiation: negotiateMock.endNegotiation };
let toasts: ReturnType<typeof watchToasts>;
let clients: Client[] = [];

async function open(id: number, ready: string) {
  const client = newClient();
  clients.push(client);
  const screen = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await screen.until(() => screen.button(ready) !== undefined));
  return { screen, client };
}

test.beforeEach(() => {
  resetNegotiateMock();
  useToastStore.setState(useToastStore.getInitialState());
  bodies = { check: [], reopen: [] };
  Object.assign(signMock, {
    safetyCheck: (...args: Parameters<typeof originals.safetyCheck>) => {
      bodies.check.push(args[1]);
      return originals.safetyCheck(...args);
    },
    reopen: (...args: Parameters<typeof originals.reopen>) => {
      bodies.reopen.push(args[1]);
      return originals.reopen(...args);
    },
  });
  toasts = watchToasts();
});
test.afterEach(async () => {
  for (let i = 0; i < 100 && clients.some((client) => client.isMutating() > 0); i += 1) await new Promise((resolve) => setTimeout(resolve, 50));
  clients = [];
  await closeScreens();
  toasts.stop();
  Object.assign(signMock, { safetyCheck: originals.safetyCheck, reopen: originals.reopen });
  Object.assign(negotiateMock, { getNegotiateContract: originals.getNegotiateContract, endNegotiation: originals.endNegotiation });
  useDevState.setState({ networkError: false, signOfferChanged: false });
});

test('「서명하기」는 보던 합의안의 번호와 답을 한 번 싣고, 질문이 없는 약속은 번호만 싣는다', async () => {
  const offerId = offerOf(safetyFirst);
  const { screen } = await open(safetyFirst, '서명하기');
  await passLender(screen);
  const { onPress } = screen.button('서명하기') as { onPress: () => void };
  await screen.run(() => (onPress(), onPress()));
  assert.ok(await screen.until(() => screen.button(REOPEN) !== undefined));
  assert.deepEqual(bodies.check, [{ offerId, answers: LENDER_QUESTIONS.map(({ code }) => ({ questionCode: code, answer: 'NO' })) }]);
  assert.deepEqual(toasts.messages, []);
  await screen.close();

  const again = await open(safetyAgain, '서명하기');
  await again.screen.press('서명하기');
  assert.ok(await again.screen.until(() => again.screen.button(REOPEN) !== undefined));
  assert.deepEqual(bodies.check[1], { offerId: offerOf(safetyAgain) });
});

test('다시 협상(a3, a4)은 보던 합의안의 번호를 한 번만 싣는다', async () => {
  const lender = offerOf(signReady);
  const first = await open(signReady, REOPEN);
  await first.screen.press(REOPEN);
  const { onPress } = primary(first.screen);
  await first.screen.run(() => (onPress(), onPress()));
  assert.ok(await first.screen.until(() => first.screen.navigations.length > 0));
  assert.deepEqual(bodies.reopen, [{ offerId: lender }]);
  await first.screen.close();

  const borrower = offerOf(borrowerFirst);
  const second = await open(borrowerFirst, '서명하기');
  await choose(second.screen, REPAY.unsure);
  await second.screen.run(primary(second.screen).onPress);
  assert.ok(await second.screen.until(() => second.screen.navigations.length > 0));
  assert.deepEqual(bodies.reopen, [{ offerId: lender }, { offerId: borrower }]);
  assert.deepEqual(bodies.check, []);
});

test('답을 고르는 중 합의안이 바뀌면 답을 지우고 알린다. 다시 답하면 새 번호로 보낸다', async () => {
  const { screen, client } = await open(borrowerFirst, '서명하기');
  assert.ok(screen.has('2월 15일부터 10만 원씩 3번'));
  await choose(screen, ASKED.no);
  await choose(screen, FORWARD.no);
  await choose(screen, REPAY.yes);
  assert.equal(screen.canPress('서명하기'), true);
  reagree(borrowerFirst);
  await refetch(screen, client, borrowerFirst);
  assert.ok(await screen.until(() => !anyChecked(screen)));
  assert.equal(screen.canPress('서명하기'), false);
  assert.equal(screen.has('2월 15일부터 10만 원씩 3번'), false);
  assert.deepEqual(toasts.messages, [CHANGED]);
  assert.equal(useToastStore.getState().current?.sub, '조건을 다시 확인해 주세요');
  await choose(screen, ASKED.no);
  await choose(screen, FORWARD.no);
  await choose(screen, REPAY.yes);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.button(REOPEN) !== undefined));
  assert.deepEqual(bodies.check.map((body) => body.offerId), [offerOf(borrowerFirst)]);
});

test('알림창이 떠 있는 중 합의안이 바뀌면 닫는다. 바뀌기 전 버튼이 눌려도 옛 번호로 나가 새 합의는 그대로', async () => {
  for (const [id, ready, ask] of [
    [borrowerFirst, '서명하기', (screen: Screen) => choose(screen, REPAY.unsure)],
    [safetyFirst, '서명하기', (screen: Screen) => choose(screen, LENDER_QUESTIONS[0].yes)],
    [signReady, REOPEN, (screen: Screen) => screen.press(REOPEN)],
  ] as const) {
    const old = offerOf(id);
    const { screen, client } = await open(id, ready);
    await ask(screen);
    const late = primary(screen).onPress;
    reagree(id);
    await refetch(screen, client, id);
    assert.ok(await screen.until(() => screen.sheet() === undefined && screen.button('서명하기') !== undefined));
    assert.equal(anyChecked(screen), false);
    const closed = useToastStore.getState().current?.sub;
    await screen.run(late);
    assert.ok(await screen.until(() => bodies.check.length + bodies.reopen.length > 0 && client.isMutating() === 0));
    assert.deepEqual([...bodies.check, ...bodies.reopen].map((body) => body.offerId), [old]);
    assert.deepEqual([stored(id).status, stored(id).mySafetyCheck], ['SIGNING', 'NONE']);
    // 멈춤 알림창이 저절로 닫히면 멈추지 않았다고 알리고, 늦게 눌린 「멈추기」도 같은 말로 알린다
    assert.equal(closed, id === safetyFirst ? '그사이 내용이 바뀌었어요. 다시 확인해 주세요' : '조건을 다시 확인해 주세요');
    assert.deepEqual(toasts.messages, id === safetyFirst ? [NOT_STOPPED, NOT_STOPPED] : [CHANGED]);
    await screen.close();
    bodies = { check: [], reopen: [] };
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
  }
});

test('앱이 모르는 사이 바뀐 합의안에 「서명하기」, 「멈추기」를 누르면 거절되고, 새 조건으로 처음부터(안내는 한 번)', async () => {
  for (const press of ['서명하기', '멈추기'] as const) {
    resetNegotiateMock();
    bodies.check.length = 0;
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    const old = offerOf(safetyFirst);
    const { screen, client } = await open(safetyFirst, '서명하기');
    await passLender(screen);
    if (press === '멈추기') await choose(screen, LENDER_QUESTIONS[2].yes);
    reagree(safetyFirst);
    if (press === '서명하기') await screen.press('서명하기');
    else await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => bodies.check.length === 1 && client.isMutating() === 0));
    assert.equal(bodies.check[0].offerId, old);
    assert.ok(await screen.until(() => !anyChecked(screen) && screen.sheet() === undefined));
    assert.deepEqual([stored(safetyFirst).status, stored(safetyFirst).mySafetyCheck], ['SIGNING', 'NONE']);
    assert.deepEqual(toasts.messages, [press === '멈추기' ? NOT_STOPPED : CHANGED]);
    assert.equal(useToastStore.getState().current?.sub, press === '멈추기' ? '그사이 내용이 바뀌었어요. 다시 확인해 주세요' : '조건을 다시 확인해 주세요');
    assert.deepEqual(screen.navigations, []);
    await screen.close();
  }
});

test('다시 협상이 거절되면 새 합의는 풀리지 않고 안전 확인부터. 그 뒤 상대가 풀면 상대가 푼 것으로 알린다', async () => {
  const old = offerOf(signReady);
  const { screen, client } = await open(signReady, REOPEN);
  useDevState.setState({ signOfferChanged: true });
  await screen.press(REOPEN);
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.button('서명하기') !== undefined && client.isMutating() === 0));
  useDevState.setState({ signOfferChanged: false });
  assert.deepEqual(bodies.reopen, [{ offerId: old }]);
  assert.equal(stored(signReady).status, 'SIGNING');
  assert.equal(client.getQueryData(signKeys.reopenSent(signReady)), undefined);
  assert.deepEqual(toasts.messages, [CHANGED]);
  assert.deepEqual(screen.navigations, []);
  simulateSignPeer(signReady, 'reopen', getDevFlags());
  await refetch(screen, client, signReady);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual(toasts.messages, [CHANGED, '하린님이 합의를 풀었어요']);
});

test('상대가 이미 합의를 푼 뒤면 INVALID_STATE 와 VERSION_CONFLICT 어느 쪽으로 거절돼도 결과가 같다: 상대가 풀었다고 알리고 협상으로', async () => {
  // 둘 중 무엇이 먼저인지는 명세에 없다(MISSING.md)
  const outcomes: unknown[] = [];
  for (const code of ['INVALID_STATE', 'VERSION_CONFLICT']) {
    const reject = () => {
      throw { code, message: '서버 글', status: 409 };
    };
    for (const id of [signReady, safetyFirst]) {
      resetNegotiateMock();
      toasts.messages.length = 0;
      useToastStore.setState({ current: null });
      Object.assign(signMock, { reopen: reject, safetyCheck: reject });
      const { screen, client } = await open(id, id === signReady ? REOPEN : '서명하기');
      if (id === safetyFirst) await passLender(screen);
      else await screen.press(REOPEN);
      simulateSignPeer(id, 'reopen', getDevFlags());
      if (id === safetyFirst) await screen.press('서명하기');
      else await screen.run(primary(screen).onPress);
      assert.ok(await screen.until(() => screen.navigations.length > 0 && client.isMutating() === 0));
      outcomes.push([id, [...toasts.messages], screen.navigations.map((move) => (move.to as { pathname: string }).pathname), client.getQueryData(signKeys.reopenSent(id))]);
      await screen.close();
    }
  }
  const expected = [signReady, safetyFirst].map((id) => [id, ['하린님이 합의를 풀었어요'], ['/contract/[id]/negotiate'], undefined]);
  assert.deepEqual(outcomes, [...expected, ...expected]);
});

test('「멈추기」가 되지 않았을 때 다시 읽은 상태마다 안내가 한 번이고 사실과 같다: 원문 화면, 서명까지 마침, 협상, 협상 끝, 요청 중 먼저 바뀌거나 풀림', async () => {
  const outcomes: Record<string, unknown> = {};
  for (const state of ['원문', '서명 뒤', '협상', '끝', '먼저 바뀜', '먼저 풀림']) {
    resetNegotiateMock();
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    const { screen, client } = await open(safetyFirst, '서명하기');
    await choose(screen, LENDER_QUESTIONS[0].yes);
    if (state === '협상') simulateSignPeer(safetyFirst, 'reopen', getDevFlags());
    if (state === '끝') simulateSignPeer(safetyFirst, 'quit', getDevFlags());
    if (state === '원문' || state === '서명 뒤') {
      // 다른 기기에서 새 합의안의 안전 확인까지(서명 뒤 = 서명까지) 마침
      reagree(safetyFirst);
      originals.safetyCheck(safetyFirst, { offerId: offerOf(safetyFirst), answers: LENDER_QUESTIONS.map(({ code }) => ({ questionCode: code, answer: 'NO' })) }, getDevFlags());
    }
    if (state === '서명 뒤') signAsMe(safetyFirst);
    await screen.run(primary(screen).onPress);
    if (state === '먼저 바뀜') {
      reagree(safetyFirst);
      await screen.run(() => void client.setQueryData(contractKeys.detail(safetyFirst), stored(safetyFirst)));
      assert.ok(await screen.until(() => !anyChecked(screen), 200));
      assert.deepEqual([client.isMutating(), toasts.messages.length], [1, 0]);
    }
    if (state === '먼저 풀림') {
      simulateSignPeer(safetyFirst, 'reopen', getDevFlags());
      await screen.run(() => void client.setQueryData(contractKeys.detail(safetyFirst), stored(safetyFirst)));
      assert.ok(await screen.until(() => !anyChecked(screen), 200));
      assert.deepEqual([client.isMutating(), toasts.messages.length], [1, 0]);
    }
    assert.ok(await screen.until(() => client.isMutating() === 0));
    if (state === '협상' || state === '먼저 풀림') assert.ok(await screen.until(() => screen.navigations.length > 0));
    if (state === '원문') assert.ok(await screen.until(() => screen.button(REOPEN) !== undefined));
    if (state === '서명 뒤') assert.equal(stored(safetyFirst).myAction, 'WAIT_PEER_SIGN');
    // 「멈추기」가 없는 화면이라, 안내한 「약속 취소」가 그 화면에 있어야 한다
    if (state === '원문' || state === '서명 뒤') assert.ok(await screen.until(() => screen.canPress('약속 취소')));
    if (state === '끝') assert.ok(await screen.until(() => screen.sheet() !== undefined));
    outcomes[state] = [[...toasts.messages], useToastStore.getState().current?.sub, screen.navigations.length];
    await screen.close();
  }
  const changed = '그사이 내용이 바뀌었어요. 다시 확인해 주세요';
  assert.deepEqual(outcomes, {
    원문: [[NOT_STOPPED], '멈추려면 약속을 취소해 주세요', 0],
    '서명 뒤': [[NOT_STOPPED], '멈추려면 약속을 취소해 주세요', 0],
    협상: [[NOT_STOPPED], '하린님이 합의를 풀었어요', 1],
    끝: [[], undefined, 0],
    '먼저 바뀜': [[NOT_STOPPED], changed, 0],
    '먼저 풀림': [[NOT_STOPPED], '하린님이 합의를 풀었어요', 1],
  });
});

test('멈춤 알림창(a1)을 직접 닫으면 멈추지 않았다고 하지 않는다', async () => {
  const { screen } = await open(safetyFirst, '서명하기');
  await choose(screen, LENDER_QUESTIONS[0].yes);
  await screen.run((screen.sheet() as unknown as { onClose: () => void }).onClose);
  assert.equal(screen.sheet(), undefined);
  await screen.wait(100);
  assert.deepEqual(toasts.messages, []);
});

test('멈춤 알림창(a1)이 떠 있는 채 새 합의가 되고 다른 기기에서 그 안전 확인까지 통과하면, 「멈추기」가 없는 원문 화면이라 약속 취소를 알린다', async () => {
  const { screen, client } = await open(safetyFirst, '서명하기');
  await choose(screen, LENDER_QUESTIONS[0].yes);
  reagree(safetyFirst);
  originals.safetyCheck(safetyFirst, { offerId: offerOf(safetyFirst), answers: LENDER_QUESTIONS.map(({ code }) => ({ questionCode: code, answer: 'NO' })) }, getDevFlags());
  await refetch(screen, client, safetyFirst);
  assert.ok(await screen.until(() => screen.button(REOPEN) !== undefined && toasts.messages.length > 0));
  assert.equal(screen.sheet(), undefined);
  assert.ok(screen.canPress('약속 취소'));
  await screen.wait(100);
  assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [[NOT_STOPPED], '멈추려면 약속을 취소해 주세요']);
});

test('멈춤 알림창(a1)이 떠 있는 사이 상대가 합의를 풀면 멈추지 않았다는 말과 함께 한 번 알리고 협상으로. 이 기기가 보낸 다시 협상의 기록이 있으면 상대가 풀었다고 하지 않는다', async () => {
  for (const [id, yes, peer] of [
    [safetyFirst, LENDER_QUESTIONS[0].yes, '하린'],
    [borrowerFirst, ASKED.yes, '도윤'],
  ] as const) {
    for (const mine of [false, true]) {
      resetNegotiateMock();
      toasts.messages.length = 0;
      useToastStore.setState({ current: null });
      const { screen, client } = await open(id, '서명하기');
      if (mine) await screen.run(() => void client.setQueryData(signKeys.reopenSent(id), offerOf(id)));
      await choose(screen, yes);
      assert.ok(screen.sheet());
      simulateSignPeer(id, 'reopen', getDevFlags());
      await refetch(screen, client, id);
      assert.ok(await screen.until(() => screen.navigations.length > 0));
      await screen.wait(100);
      assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [[NOT_STOPPED], mine ? '지금 상태를 다시 불러왔어요' : `${peer}님이 합의를 풀었어요`], `${id} ${mine}`);
      assert.deepEqual(screen.navigations.map((move) => (move.to as { pathname: string }).pathname), ['/contract/[id]/negotiate']);
      await screen.close();
    }
  }
});

test('멈춤 알림창(a1)을 직접 닫은 뒤 합의가 풀림, 띄운 채 화면을 떠난 뒤 풀림, 띄운 채 상대가 협상을 끝냄: 멈추지 않았다고 하지 않는다', async () => {
  const outcomes: Record<string, unknown> = {};
  for (const how of ['직접 닫음', '떠남', '끝남']) {
    resetNegotiateMock();
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    const { screen, client } = await open(safetyFirst, '서명하기');
    await choose(screen, LENDER_QUESTIONS[0].yes);
    if (how === '직접 닫음') await screen.run((screen.sheet() as unknown as { onClose: () => void }).onClose);
    if (how === '떠남') await screen.close();
    simulateSignPeer(safetyFirst, how === '끝남' ? 'quit' : 'reopen', getDevFlags());
    await refetch(screen, client, safetyFirst);
    const status = () => client.getQueryData<{ status: string }>(contractKeys.detail(safetyFirst))?.status;
    assert.ok(await screen.until(() => status() === (how === '끝남' ? 'ENDED' : 'NEGOTIATING')), how);
    if (how === '직접 닫음') assert.ok(await screen.until(() => screen.navigations.length > 0));
    await screen.wait(100);
    if (how === '끝남') await screen.close();
    outcomes[how] = [...toasts.messages];
    if (how === '직접 닫음') await screen.close();
  }
  assert.deepEqual(outcomes, { '직접 닫음': ['하린님이 합의를 풀었어요'], 떠남: [], 끝남: [] });
});

test('「멈추기」가 한 번 실패한 뒤 다시 띄운 멈춤 알림창(a1)도, 새 합의로 저절로 닫히면 멈추지 않았다고 알린다', async () => {
  const { screen, client } = await open(safetyFirst, '서명하기');
  // 답을 다 골라야 「서명하기」가 켜져 있어 다시 띄울 수 있다
  await passLender(screen);
  await choose(screen, LENDER_QUESTIONS[2].yes);
  Object.assign(signMock, {
    safetyCheck: () => {
      throw timeout;
    },
  });
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => client.isMutating() === 0 && screen.sheet() === undefined && screen.canPress('서명하기')));
  assert.deepEqual(toasts.messages, ['응답을 받지 못했어요']);
  await screen.press('서명하기');
  assert.ok(screen.sheet());
  reagree(safetyFirst);
  await refetch(screen, client, safetyFirst);
  assert.ok(await screen.until(() => toasts.messages.length > 1));
  assert.equal(screen.sheet(), undefined);
  await screen.wait(100);
  assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [['응답을 받지 못했어요', NOT_STOPPED], '그사이 내용이 바뀌었어요. 다시 확인해 주세요']);
});

/** 「약속 취소」가 서버에 닿으면 reply 를 한다. 알림창까지 눌러 요청이 끝나고 안내가 뜰 때까지 기다린다 */
async function quitWith(reply: () => never) {
  Object.assign(negotiateMock, { endNegotiation: reply });
  const { screen, client } = await open(safetyFirst, '서명하기');
  await screen.press('약속 취소');
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => client.isMutating() === 0 && toasts.messages.length > 0));
  return { screen, client };
}
const timeout = { code: 'TIMEOUT', message: '응답이 늦어요', status: 0 };

test('「약속 취소」가 되지 않은 사이 합의안이 바뀌거나 풀리면 한 번 알린다: 서버가 거절하면 취소하지 못했다고, 결과를 모르면 응답을 받지 못했다고', async () => {
  for (const [error, message] of [
    [{ code: 'INVALID_STATE', message: '서버 글', status: 409 }, '약속을 취소하지 못했어요'],
    [{ code: 'INTERNAL_ERROR', message: '서버 글', status: 500 }, '응답을 받지 못했어요'],
    [{ code: 'UPSTREAM_UNAVAILABLE', message: '서버 글', status: 503 }, '응답을 받지 못했어요'],
    [{ code: 'HTTP_502', message: '요청을 처리하지 못했어요.', status: 502 }, '응답을 받지 못했어요'],
    [timeout, '응답을 받지 못했어요'],
    [{ code: 'NETWORK_ERROR', message: '연결할 수 없어요', status: 0 }, '응답을 받지 못했어요'],
  ] as const) {
    for (const [action, sub] of [
      ['reagree', CHANGED],
      ['reopen', '하린님이 합의를 풀었어요'],
    ] as const) {
      resetNegotiateMock();
      toasts.messages.length = 0;
      useToastStore.setState({ current: null });
      const { screen } = await quitWith(() => {
        simulateSignPeer(safetyFirst, action, getDevFlags());
        throw error;
      });
      if (action === 'reopen') assert.ok(await screen.until(() => screen.navigations.length > 0));
      await screen.wait(100);
      assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [[message], sub], `${error.code} ${action}`);
      assert.equal(stored(safetyFirst).endReason ?? null, null);
      await screen.close();
    }
  }
});

test('「약속 취소」가 INTERNAL_ERROR, UPSTREAM_UNAVAILABLE 로 끝나고 상태가 그대로면 서버 글 대신 응답을 받지 못했다고 한 번 알리고, 다시 보내지 않는다', async () => {
  for (const [code, status] of [['INTERNAL_ERROR', 500], ['UPSTREAM_UNAVAILABLE', 503]] as const) {
    resetNegotiateMock();
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    let sent = 0;
    const { screen } = await quitWith(() => {
      sent += 1;
      throw { code, message: '서버 글', status };
    });
    await screen.wait(500);
    assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub, sent], [['응답을 받지 못했어요'], '지금 상태를 다시 불러왔어요', 1], code);
    assert.deepEqual([screen.sheet(), screen.navigations, screen.canPress('약속 취소')], [undefined, [], true]);
    await screen.close();
  }
});

test('안전 확인, 멈추기, 다시 협상이 같은 코드로 끝나고 상태가 그대로면 전처럼 서버 글이다', async () => {
  for (const [code, status] of [['INTERNAL_ERROR', 500], ['UPSTREAM_UNAVAILABLE', 503]] as const) {
    for (const request of ['안전 확인', '멈추기', '다시 협상']) {
      resetNegotiateMock();
      toasts.messages.length = 0;
      useToastStore.setState({ current: null });
      const reject = () => {
        throw { code, message: '서버 글', status };
      };
      Object.assign(signMock, { safetyCheck: reject, reopen: reject });
      const { screen, client } = await open(request === '다시 협상' ? signReady : safetyFirst, request === '다시 협상' ? REOPEN : '서명하기');
      if (request === '안전 확인') {
        await passLender(screen);
        await screen.press('서명하기');
      } else {
        if (request === '멈추기') await choose(screen, LENDER_QUESTIONS[0].yes);
        else await screen.press(REOPEN);
        await screen.run(primary(screen).onPress);
      }
      assert.ok(await screen.until(() => client.isMutating() === 0 && toasts.messages.length > 0));
      assert.deepEqual(toasts.messages, ['서버 글'], `${code} ${request}`);
      await screen.close();
    }
  }
});

test('응답을 받지 못한 「약속 취소」가 새 합의 뒤에 늦게 처리되면, 취소하지 못했다는 말 없이 협상 주소로', async () => {
  const { screen, client } = await quitWith(() => {
    reagree(safetyFirst);
    throw timeout;
  });
  originals.endNegotiation(safetyFirst, { reason: 'QUIT' }, getDevFlags());
  await refetch(screen, client, safetyFirst);
  assert.ok(await screen.until(() => screen.navigations.length > 0));
  assert.deepEqual([stored(safetyFirst).status, stored(safetyFirst).endReason], ['ENDED', 'QUIT']);
  assert.deepEqual(toasts.messages, ['응답을 받지 못했어요']);
});

test('응답을 받지 못했다는 안내가 떠 있는 동안 합의안이 바뀌면 새 합의 안내로 바꾼다', async () => {
  const { screen, client } = await quitWith(() => {
    throw timeout;
  });
  assert.equal(useToastStore.getState().current?.sub, '지금 상태를 다시 불러왔어요');
  reagree(safetyFirst);
  await refetch(screen, client, safetyFirst);
  assert.ok(await screen.until(() => toasts.messages.length > 1));
  assert.deepEqual(toasts.messages, ['응답을 받지 못했어요', CHANGED]);
});

test('다시 협상(a3)을 띄운 채 새 합의가 되고 다른 기기에서 그 안전 확인까지 통과해도(같은 원문 화면) 알림창을 닫는다. 늦게 눌려도 옛 번호로 나가 새 합의는 그대로', async () => {
  const old = offerOf(signReady);
  const { screen, client } = await open(signReady, REOPEN);
  await screen.press(REOPEN);
  const late = primary(screen).onPress;
  reagree(signReady);
  originals.safetyCheck(signReady, { offerId: offerOf(signReady), answers: LENDER_QUESTIONS.map(({ code }) => ({ questionCode: code, answer: 'NO' })) }, getDevFlags());
  await refetch(screen, client, signReady);
  assert.ok(await screen.until(() => toasts.messages.length > 0));
  assert.ok(screen.button(REOPEN));
  assert.equal(screen.sheet(), undefined);
  await screen.run(late);
  assert.ok(await screen.until(() => bodies.reopen.length > 0 && client.isMutating() === 0));
  assert.deepEqual(bodies.reopen, [{ offerId: old }]);
  assert.deepEqual([stored(signReady).status, stored(signReady).mySafetyCheck], ['SIGNING', 'PASS']);
  assert.deepEqual(screen.navigations, []);
});

test('상대 서명을 기다리는 화면(F4e, F4h s6)의 「약속 취소」: 합의안이 그대로면 바뀌었다고 하지 않고, 바뀌었으면 안전 확인부터', async () => {
  const reply = { changed: false };
  const lost = (id: number) => () => {
    if (reply.changed) reagree(id);
    throw timeout;
  };
  for (const id of [remoteWait, borrowerReady]) {
    for (const changed of [false, true]) {
      resetNegotiateMock();
      toasts.messages.length = 0;
      useToastStore.setState({ current: null });
      reply.changed = changed;
      if (id === borrowerReady) signAsMe(id);
      Object.assign(negotiateMock, { endNegotiation: lost(id) });
      const { screen, client } = await open(id, '약속 취소');
      assert.equal(screen.button('서명하기'), undefined);
      await screen.press('약속 취소');
      await screen.run(primary(screen).onPress);
      assert.ok(await screen.until(() => client.isMutating() === 0 && toasts.messages.length > 0));
      if (changed) assert.ok(await screen.until(() => screen.button('서명하기') !== undefined));
      await screen.wait(100);
      assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [['응답을 받지 못했어요'], changed ? CHANGED : '지금 상태를 다시 불러왔어요'], `${id} ${changed}`);
      await screen.close();
    }
  }
});

test('상대 서명을 기다리며 「약속 취소」 알림창을 띄운 채 새 합의가 되고 다른 기기에서 그 서명까지 마치면(같은 기다림 화면) 알림창을 닫고 알린다', async () => {
  for (const id of [signReady, remoteWait, borrowerReady]) {
    resetNegotiateMock();
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    if (id !== remoteWait) signAsMe(id);
    const { screen, client } = await open(id, '약속 취소');
    await screen.press('약속 취소');
    assert.ok(screen.sheet());
    const old = offerOf(id);
    reagree(id);
    const questions = id === borrowerReady ? BORROWER_QUESTIONS.map(({ code }, index) => ({ questionCode: code, answer: index === 2 ? ('YES' as const) : ('NO' as const) })) : LENDER_QUESTIONS.map(({ code }) => ({ questionCode: code, answer: 'NO' as const }));
    originals.safetyCheck(id, { offerId: offerOf(id), answers: questions }, getDevFlags());
    signAsMe(id);
    assert.deepEqual([stored(id).myAction, offerOf(id) !== old], ['WAIT_PEER_SIGN', true]);
    await refetch(screen, client, id);
    assert.ok(await screen.until(() => toasts.messages.length > 0));
    assert.equal(screen.sheet(), undefined, `${id}`);
    assert.ok(screen.button('홈에서 기다리기'));
    assert.deepEqual(toasts.messages, [CHANGED]);
    await screen.close();
  }
});

test('이 기기가 보낸 다시 협상의 기록이 남아 있으면, 되지 않은 「약속 취소」 뒤 합의가 풀려 있어도 상대가 풀었다고 하지 않는다', async () => {
  for (const mine of [true, false]) {
    resetNegotiateMock();
    toasts.messages.length = 0;
    useToastStore.setState({ current: null });
    Object.assign(negotiateMock, {
      endNegotiation: () => {
        simulateSignPeer(signReady, 'reopen', getDevFlags());
        throw timeout;
      },
    });
    const { screen, client } = await open(signReady, REOPEN);
    // 다시 협상과 그 뒤 상세 읽기가 모두 응답을 못 받으면 이 기록이 남는다(src/api/sign.ts)
    if (mine) await screen.run(() => void client.setQueryData(signKeys.reopenSent(signReady), offerOf(signReady)));
    await screen.press('약속 취소');
    await screen.run(primary(screen).onPress);
    assert.ok(await screen.until(() => client.isMutating() === 0 && screen.navigations.length > 0));
    assert.deepEqual([toasts.messages, useToastStore.getState().current?.sub], [['응답을 받지 못했어요'], mine ? '지금 상태를 다시 불러왔어요' : '하린님이 합의를 풀었어요']);
    await screen.close();
  }
});

test('상대가 서명만 하면 합의안은 그대로라 고른 답과 알림창이 남고 안내도 없다(version 은 바뀜)', async () => {
  const { screen, client } = await open(borrowerFirst, '서명하기');
  await choose(screen, ASKED.no);
  await choose(screen, REPAY.unsure);
  const { title } = screen.sheet()!;
  const before = stored(borrowerFirst);
  simulateSignPeer(borrowerFirst, 'sign', getDevFlags());
  await refetch(screen, client, borrowerFirst);
  assert.notEqual(stored(borrowerFirst).version, before.version);
  assert.equal(offerOf(borrowerFirst), before.latestOffer!.offerId);
  const next = stored(borrowerFirst).version;
  assert.ok(await screen.until(() => client.getQueryData<{ version: number }>(contractKeys.detail(borrowerFirst))?.version === next));
  // 새 상세로 다시 그려진 뒤에 본다
  await screen.wait(100);
  assert.equal(screen.sheet()?.title, title);
  assert.deepEqual([ASKED.no, REPAY.unsure].map((label) => (radio(screen, label).accessibilityState as { checked?: boolean }).checked), [true, true]);
  assert.deepEqual(toasts.messages, []);
});

test('거절됐는데 다시 읽은 합의안이 그대로면 고른 답을 두고 바뀌었다고 알린다', async () => {
  const { screen, client } = await open(safetyFirst, '서명하기');
  Object.assign(signMock, {
    safetyCheck: () => {
      throw { code: 'VERSION_CONFLICT', message: '서버 글', status: 409 };
    },
  });
  await passLender(screen);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => screen.canPress('서명하기') && client.isMutating() === 0 && toasts.messages.length > 0));
  assert.deepEqual(toasts.messages, [CHANGED]);
  assert.equal(useToastStore.getState().current?.sub, '지금 상태를 다시 불러왔어요');
});

test('요청 중에 합의안이 바뀌어도 실은 번호는 그대로이고, 끝날 때까지 새 화면도 잠겨 있다', async () => {
  const old = offerOf(safetyFirst);
  const { screen, client } = await open(safetyFirst, '서명하기');
  await passLender(screen);
  await screen.press('서명하기');
  assert.equal(client.isMutating(), 1);
  // 요청이 서버에 닿기 전(300ms)에 합의안이 바뀌고 화면이 먼저 새 상세를 받는다
  reagree(safetyFirst);
  await screen.run(() => void client.setQueryData(contractKeys.detail(safetyFirst), stored(safetyFirst)));
  assert.ok(await screen.until(() => !anyChecked(screen), 200));
  assert.equal(client.isMutating(), 1);
  for (const row of screen.parts('Pressable')) if (row.accessibilityRole === 'radio') assert.equal(row.disabled, true);
  assert.ok(await screen.until(() => client.isMutating() === 0));
  assert.deepEqual(bodies.check.map((body) => body.offerId), [old]);
  assert.equal(stored(safetyFirst).mySafetyCheck, 'NONE');
  assert.deepEqual(toasts.messages, [CHANGED]);
});

test('보내지 못한 뒤 다시 누를 때: 합의안이 그대로면 고른 답 그대로, 그사이 바뀌었으면 답을 지우고 새 번호로', async () => {
  const old = offerOf(safetyFirst);
  const { screen } = await open(safetyFirst, '서명하기');
  await passLender(screen);
  const fail = async () => {
    useDevState.setState({ networkError: true });
    await screen.press('서명하기');
    assert.ok(await screen.until(() => screen.sheet()?.title === '불러오지 못했어요'));
    useDevState.setState({ networkError: false });
  };
  await fail();
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.canPress('서명하기')));
  assert.deepEqual(toasts.messages, []);
  // 합의안이 그대로면 고른 답도 그대로다. 또 실패한 사이 바뀜
  await fail();
  reagree(safetyFirst);
  await screen.run(primary(screen).onPress);
  assert.ok(await screen.until(() => screen.sheet() === undefined && !anyChecked(screen)));
  assert.equal(screen.canPress('서명하기'), false);
  assert.deepEqual(toasts.messages, [CHANGED]);
  assert.deepEqual(bodies.check, []);
  await passLender(screen);
  await screen.press('서명하기');
  assert.ok(await screen.until(() => bodies.check.length === 1));
  const [sent] = bodies.check as SafetyCheckRequest[];
  assert.notEqual(sent.offerId, old);
  assert.equal(sent.offerId, offerOf(safetyFirst));
});

test('상세에 합의안이 없으면 질문을 그리지 않고 「불러오지 못했어요」, 다시 불러와 있으면 이어 간다', async () => {
  for (const [id, ready] of [
    [safetyFirst, '서명하기'],
    [signReady, REOPEN],
  ] as const) {
    Object.assign(negotiateMock, {
      getNegotiateContract: (...args: Parameters<typeof getNegotiateContract>) => ({ ...originals.getNegotiateContract(...args)!, latestOffer: null }),
    });
    const { screen } = await open(id, '다시 불러오기');
    assert.ok(screen.has('불러오지 못했어요'));
    assert.equal(screen.button(ready), undefined);
    Object.assign(negotiateMock, { getNegotiateContract: originals.getNegotiateContract });
    await screen.press('다시 불러오기');
    assert.ok(await screen.until(() => screen.button(ready) !== undefined));
    assert.deepEqual(toasts.messages, []);
    await screen.close();
  }
});
