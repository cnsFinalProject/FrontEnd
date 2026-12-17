// PIN 입력 계산: 숫자 넣기, 지우기, 6자리가 차면 한 번만 넘기기, 숫자판 섞기. usePinInput, PinPad 가 쓴다
// RN 을 불러오지 않는다(node 테스트에서 읽음). 누른 숫자는 로그, 화면 글, 테스트 이름에 남기지 않는다(AGENTS.md 5).

export const PIN_LENGTH = 6;

/** 숫자판에 놓는 숫자 10개(섞기 전 순서) */
export const PIN_DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'] as const;

export type PinState = {
  /** 지금까지 누른 숫자. 6자리가 차서 넘긴 뒤에는 바로 비운다 */
  digits: string;
  /** 점을 몇 개 채울지. 넘긴 뒤에도 clear 전까지 6 으로 둔다 */
  filled: number;
  /** 6자리를 넘겼다. clear 전까지 누르기와 지우기를 받지 않는다 */
  done: boolean;
};

export type PinAction = { type: 'press'; digit: string } | { type: 'erase' } | { type: 'clear' };

export const EMPTY_PIN: PinState = { digits: '', filled: 0, done: false };

/**
 * 다음 상태. 마지막 숫자로 6자리가 찬 그 한 번만 complete 에 PIN 을 담는다.
 * 숫자 한 글자가 아닌 값, 다 찬 뒤 누르기, 넘긴 뒤 지우기는 무시한다(상태를 그대로 돌려준다).
 */
export function nextPin(state: PinState, action: PinAction, length = PIN_LENGTH): { state: PinState; complete?: string } {
  if (action.type === 'clear') return { state: EMPTY_PIN };
  if (state.done) return { state };
  if (action.type === 'erase') {
    if (state.digits.length === 0) return { state };
    const digits = state.digits.slice(0, -1);
    return { state: { digits, filled: digits.length, done: false } };
  }
  if (!/^[0-9]$/.test(action.digit) || state.digits.length >= length) return { state };
  const digits = state.digits + action.digit;
  if (digits.length < length) return { state: { digits, filled: digits.length, done: false } };
  return { state: { digits: '', filled: length, done: true }, complete: digits };
}

/** 0 이상 max 미만 정수 하나 */
export type RandomIndex = (max: number) => number;

type FillRandom = (values: Uint32Array) => void;

/** 이 환경의 crypto.getRandomValues. 없으면(옛 Hermes 등) null */
function cryptoFill(): FillRandom | null {
  const cryptoApi = (globalThis as { crypto?: { getRandomValues?: (values: Uint32Array) => Uint32Array } }).crypto;
  const getRandomValues = cryptoApi?.getRandomValues;
  if (typeof getRandomValues !== 'function') return null;
  return (values) => {
    getRandomValues.call(cryptoApi, values);
  };
}

/**
 * 고른 수를 내는 함수를 만든다. crypto.getRandomValues 가 있으면 그것으로, 한쪽으로 쏠리지 않게 남는 구간은 버리고 다시 뽑는다.
 * 없으면 Math.random 으로 대신한다. 섞기는 옆에서 보는 사람이 누른 자리로 PIN 을 알아채지 못하게 하는 것이라
 * 비밀 값이 아니다(PIN 은 서버가 확인한다).
 */
export function makeRandomIndex(fill: FillRandom | null = cryptoFill()): RandomIndex {
  if (!fill) return (max) => Math.floor(Math.random() * max);
  const buffer = new Uint32Array(1);
  const range = 2 ** 32;
  return (max) => {
    const limit = range - (range % max);
    for (;;) {
      fill(buffer);
      const value = buffer[0];
      if (value < limit) return value % max;
    }
  };
}

/** 숫자 10개를 섞는다(피셔-예이츠). 앞 9개는 위 세 줄, 마지막 하나는 맨 아래 가운데에 놓는다 */
export function shuffleDigits(randomIndex: RandomIndex = makeRandomIndex()): string[] {
  const digits: string[] = [...PIN_DIGITS];
  for (let i = digits.length - 1; i > 0; i -= 1) {
    const j = randomIndex(i + 1);
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }
  return digits;
}
