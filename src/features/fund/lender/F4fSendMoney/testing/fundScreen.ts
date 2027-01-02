// F4f 화면 시험 도우미(시험 전용): 주소로 열기, PIN 누르기, 목업 되돌리기, 가짜 시계. sendMoney, checkResult, cancel, session 시험이 같이 쓴다. 주인 진성민(4.4.5)
// 목업 지연(300ms), 조회 간격, 은행 답 시간은 제품 값 그대로 두고 시계만 가짜로 돌려 실제로 기다리지 않는다. PC 가 바빠도 순서가 같다.

import assert from 'node:assert/strict';
import { mock, test } from 'node:test';

import type * as ContractApi from '../../../../../api/contract.ts';
import type * as FundApi from '../../../../../api/fund.ts';
import type * as FundMock from '../../../../../api/mock/fixtures/fund.ts';
import type * as FundStory from '../../../../../api/mock/fixtures/fundStory.ts';
import type * as NegotiateMock from '../../../../../api/mock/fixtures/negotiate.ts';
import type * as PinMock from '../../../../../api/mock/fixtures/pin.ts';
import type * as Session from '../../../../../lib/session.ts';
import type * as DevState from '../../../../../store/devState.ts';
import type * as Attempts from '../../../../../store/fundAttempts.ts';
import type * as ToastStore from '../../../../../ui/toast.ts';
import { closeScreens, openScreen as openRealClock, query, real } from '../../../../connect/shared/testing/renderScreen.ts';

export const fundMock = real<typeof FundMock>('api/mock/fixtures/fund');
export const { mockDisburseCount, resetFundMock, simulateFundPeer } = fundMock;
export const { FUND_SEED_IDS: ids } = real<typeof FundStory>('api/mock/fixtures/fundStory');
export const { getNegotiateContract, resetNegotiateMock } = real<typeof NegotiateMock>('api/mock/fixtures/negotiate');
export const { MOCK_PIN, resetPinMock } = real<typeof PinMock>('api/mock/fixtures/pin');
export const { contractKeys } = real<typeof ContractApi>('api/contract');
export const { fundKeys } = real<typeof FundApi>('api/fund');
export const { useDevState, getDevFlags } = real<typeof DevState>('store/devState');
export const { beginFundAttempt, clearFundAttempts, closeFundAttempt, openFundAttempt } = real<typeof Attempts>('store/fundAttempts');
export const { useToastStore } = real<typeof ToastStore>('ui/toast');
export const session = real<typeof Session>('lib/session');

export const ROUTE = { path: 'features/fund/shared/FundRoute', name: 'FundRoute' };
export const SEND = '30만 원 보내기';
export type Client = InstanceType<typeof query.QueryClient>;
export type Screen = Awaited<ReturnType<typeof openRealClock>>;
export type Action = { label: string; onPress: () => void; busy?: boolean };

export const newClient = () => new query.QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 }, mutations: { gcTime: 3_000 } } });
export const stored = (id: number) => getNegotiateContract(id, getDevFlags())!;
export const peer = (id: number, action: FundMock.PeerFundAction) => simulateFundPeer(id, action, getDevFlags());
export const bubble = (screen: Screen) => String(screen.parts('BubbleHeader')[0]?.title ?? '').replace('\n', ' ');
export const sheetTitle = (screen: Screen) => screen.sheet()?.title;
export const primary = (screen: Screen) => screen.sheet()?.primary as Action;
export const secondary = (screen: Screen) => screen.sheet()?.secondary as Action;
export const rows = (screen: Screen) => screen.parts('Row').map((part) => String(part.title));
export const toasts = () => JSON.stringify(useToastStore.getState());
export const moved = (screen: Screen) => screen.navigations.map((item) => (typeof item.to === 'object' ? (item.to as { pathname: string }).pathname : item.to));
export const refetch = (screen: Screen, client: Client, id: number) => screen.run(() => client.invalidateQueries({ queryKey: contractKeys.detail(id) }));

// ─── 가짜 시계 ───

/** 한 번에 돌리는 시간. 사이사이 약속(promise)이 끝나게 두어 이어서 거는 타이머가 제때 걸린다 */
const TICK_MS = 10;
/** 가짜 시계가 못 세는 진짜 일(원문 지문 계산 crypto.subtle.digest)로 아직 안 끝난 것 */
const working = new Set<Promise<unknown>>();
/** 걸린 일이 끝나게 둔다. 진짜 일이 남았으면 끝날 때까지 시계를 세워 둬서, PC 가 느려도 시계만 먼저 지나가지 않는다 */
async function settled(): Promise<void> {
  do {
    await Promise.allSettled(working);
    await new Promise<void>((resolve) => setImmediate(resolve));
  } while (working.size > 0);
}

/** 시계를 ms 만큼 돌린다. 화면을 연 동안에는 screen.wait 를 쓴다 */
export async function pass(ms: number): Promise<void> {
  await settled();
  for (let left = ms; left > 0; left -= TICK_MS) {
    mock.timers.tick(Math.min(TICK_MS, left));
    await settled();
  }
}

/** openScreen 과 같고, wait 와 until 이 가짜 시계를 돌린다 */
export async function openScreen(...args: Parameters<typeof openRealClock>): Promise<Screen> {
  const screen = await openRealClock(...args);
  const wait = async (ms: number) => {
    const waited = screen.wait(ms);
    await pass(ms);
    await waited;
  };
  const until = async (done: () => boolean, ms = 5_000) => {
    for (let passed = 0; passed < ms && !done(); passed += 50) await wait(50);
    return done();
  };
  return { ...screen, wait, until };
}

const realNow = performance.now;
const { subtle } = globalThis.crypto;
const realDigest = subtle.digest;
/** Date 와 performance.now(승인 토큰의 남은 시간)도 같이 간다 */
function startClock(): void {
  const start = { wall: Date.now(), mono: performance.now() };
  mock.timers.enable({ apis: ['setTimeout', 'setInterval', 'Date'], now: start.wall });
  performance.now = () => start.mono + (Date.now() - start.wall);
  subtle.digest = (...args) => {
    const work = realDigest.apply(subtle, args);
    const done = () => void working.delete(work);
    working.add(work);
    work.then(done, done);
    return work;
  };
}
function stopClock(): void {
  mock.timers.reset();
  performance.now = realNow;
  subtle.digest = realDigest;
  working.clear();
}

export async function open(id: number, client = newClient()) {
  const screen = await openScreen(ROUTE, { contractId: id }, client);
  assert.ok(await screen.until(() => bubble(screen) !== '' || screen.navigations.length > 0));
  return { screen, client };
}
export const pinShown = (screen: Screen) => screen.parts('PinPad').length > 0;
export async function toPin(screen: Screen) {
  assert.ok(await screen.until(() => screen.canPress(SEND)));
  await screen.press(SEND);
  assert.ok(await screen.until(() => pinShown(screen) && !screen.parts('PinPad')[0].disabled));
}
export async function typePin(screen: Screen, pin = MOCK_PIN) {
  for (const digit of pin) await screen.run(() => (screen.parts('PinPad')[0].input as { press: (digit: string) => void }).press(digit));
}
export async function sendMoney(screen: Screen) {
  await toPin(screen);
  await typePin(screen);
}
/** 목업 함수를 잠깐 바꿔 끼운다 */
export async function swapped<K extends keyof typeof FundMock>(name: K, fake: unknown, run: () => Promise<void>) {
  const target = fundMock as unknown as Record<string, unknown>;
  const before = target[name];
  target[name] = fake;
  try {
    await run();
  } finally {
    target[name] = before;
  }
}

/** 시험 파일마다 처음에 한 번 부른다 */
export function resetEachTest(): void {
  test.beforeEach(() => {
    startClock();
    resetNegotiateMock();
    resetFundMock();
    resetPinMock();
    clearFundAttempts();
    useDevState.getState().reset();
    useToastStore.setState(useToastStore.getInitialState());
  });
  test.afterEach(async () => {
    await closeScreens();
    stopClock();
  });
}

/** F1iConfirmPin 이 받은 onApproved 를 꺼낸다(같은 순간 두 번 부르려고) */
export async function takeOnApproved(screen: Screen): Promise<(approval: unknown) => void> {
  const pin = real<Record<string, unknown>>('features/auth/F1iConfirmPin/F1iConfirmPin');
  const Real = pin.F1iConfirmPin as (props: Record<string, unknown>) => unknown;
  let found: ((approval: unknown) => void) | null = null;
  pin.F1iConfirmPin = (props: Record<string, unknown>) => {
    found = props.onApproved as (approval: unknown) => void;
    return Real(props);
  };
  try {
    await screen.back();
    await toPin(screen);
  } finally {
    pin.F1iConfirmPin = Real;
  }
  return found!;
}
