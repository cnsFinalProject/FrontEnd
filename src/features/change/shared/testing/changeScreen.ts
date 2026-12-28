// 갚는 중 변경(7a, 7b, 7c) 화면 시험 도우미(시험 전용): 상황을 두고 주소의 갈래를 연다. 시계는 F4f 도우미의 가짜 시계를 쓴다. 주인 진성민(4.6.1)

import assert from 'node:assert/strict';
import { test } from 'node:test';

import type * as Client from '../../../../api/client.ts';
import type * as StoryMock from '../../../../api/mock/fixtures/changeStory.ts';
import type * as DevState from '../../../../store/devState.ts';
import type { ChangeRequest } from '../../../../types/index.ts';
import { closeScreens, real } from '../../../connect/shared/testing/renderScreen.ts';
import { newClient, openScreen, resetEachTest, type Screen } from '../../../fund/lender/F4fSendMoney/testing/fundScreen.ts';
import { identityHost, layout, scrollTo, SIGN, VERIFY, watchToasts } from '../../../sign/shared/testing/signing.ts';

type Fn = (...args: unknown[]) => unknown;
export const story = real<typeof StoryMock & Record<string, Fn>>('api/mock/fixtures/changeStory');
export const changeMock = real<{ lastMockChange: (id: number) => ChangeRequest | null; editMockChange: (id: number, patch: Partial<ChangeRequest>) => void }>('api/mock/fixtures/change');
const { apiError } = real<typeof Client>('api/client');
const { useDevState } = real<typeof DevState>('store/devState');

export const SEND_ID = story.CHANGE_SEND_CONTRACT_ID;
export const ANSWER_ID = story.CHANGE_ANSWER_CONTRACT_ID;
export const REQUEST_ID = story.CHANGE_STORY_REQUEST_ID;
const SEND = { path: 'features/change/borrower/SendChangeRoute', name: 'SendChangeRoute' };
const ANSWER = { path: 'features/change/shared/ReceivedChangeRoute', name: 'ReceivedChangeRoute' };

let stops: (() => void)[] = [];
/** 시험 파일마다 처음에 한 번 부른다 */
export function resetChangeTests(): void {
  resetEachTest();
  const original = { ...story };
  test.afterEach(() => {
    for (const stop of stops) stop();
    stops = [];
    Object.assign(story, original);
    useDevState.getState().reset();
  });
}

export async function openChange(scenario: StoryMock.ChangeScenario, ready: (screen: Screen) => boolean, props: object = {}): Promise<Screen> {
  await closeScreens();
  story.setChangeScenario(scenario);
  const lender = scenario.startsWith('7b');
  const base = lender ? { contractId: ANSWER_ID, requestId: undefined } : { contractId: SEND_ID, requestId: undefined, type: 'SPLIT' };
  const screen = await openScreen(lender ? ANSWER : SEND, { ...base, ...props }, newClient());
  assert.ok(await screen.until(() => ready(screen)), scenario);
  return screen;
}

/** 목업 함수를 무엇으로 몇 번 불렀는지 */
export function spy(name: string): unknown[][] {
  const calls: unknown[][] = [];
  const before = story[name] as Fn;
  Object.assign(story, {
    [name]: (...args: unknown[]) => {
      calls.push(args);
      return before(...args);
    },
  });
  return calls;
}
/** 약속 다시 읽기가 실패한다. 돌려준 함수를 부르면 다시 된다 */
export function failReads(): () => void {
  const { changeStoryContract } = story;
  Object.assign(story, {
    changeStoryContract: () => {
      throw apiError('NETWORK_ERROR', '', 0);
    },
  });
  return () => void Object.assign(story, { changeStoryContract });
}
export const identity = () => {
  const { host, stop } = identityHost();
  stops.push(stop);
  return host;
};
export const toasts = () => {
  const { messages, stop } = watchToasts();
  stops.push(stop);
  return messages;
};

type Action = { label: string; onPress: () => void; busy?: boolean };
export const sheet = (screen: Screen) => screen.sheet() as { title: string; tag: string | null; primary: Action; secondary?: Action; onClose: () => void } | undefined;
export const title = (screen: Screen) => sheet(screen)?.title;
export const tap = (screen: Screen, which: 'primary' | 'secondary' = 'primary') => screen.run(() => sheet(screen)?.[which]?.onPress());
/** 같은 순간 두 번 */
export const tapTwice = (screen: Screen) => {
  const { onPress } = sheet(screen)!.primary;
  return screen.run(() => {
    onPress();
    onPress();
  });
};
export const until = async (screen: Screen, done: () => boolean, ms = 8_000) => assert.ok(await screen.until(done, ms), `${title(screen)}`);
export const leave = (id: number) => ({ how: 'dismissTo', to: { pathname: '/contract/[id]', params: { id: String(id) } } });

/** 원문을 끝까지 읽고 본인 확인까지 마친다 */
export async function signPaper(screen: Screen): Promise<void> {
  await screen.press('원문 보고 서명하기');
  await until(screen, () => screen.has('제1조 (차용일과 지급)'));
  assert.equal(screen.canPress(SIGN), false);
  await layout(screen);
  await scrollTo(screen, 2_000);
  await screen.press(SIGN);
  await until(screen, () => screen.canPress(VERIFY));
  const { onPress } = screen.button(VERIFY) as Action;
  await screen.run(() => {
    onPress();
    onPress();
  });
}
