// 대여 송금 시도 기억(화면보다 오래 사는 메모리), 주인 진성민(4.4.5 F4f). 갚기의 store/repayAttempts(탁유진)와 같은 생각
// 보내는 중에 화면을 나갔다 오면 그 시도의 결과만 이어서 확인하고, 끝나지 않은 시도가 있는 동안 새 요청번호를 만들지 않는다.
// 계정(내 정보 userId)과 약속 번호로 하나씩 둔다. 로그아웃해도 지우지 않아 같은 계정으로 다시 들어오면 이어진다. 다른 계정에는 보이지 않는다.
// 승인 토큰과 PIN 은 넣지 않는다. 저장소에 쓰지 않아 앱을 끄면 사라지고, 그 뒤에는 약속 상태(DISBURSING)로만 안다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { type FundAttempt, mayLandLate, newFundAttempt } from '../domain/fundFlow.ts';

const attempts = new Map<string, FundAttempt>();
/** 끝났지만 보낸 요청이 늦게 닿을 수 있는 시도의 승인 토큰이 끝나는 때. 그 전에는 새 시도를 열지 않는다 */
const holds = new Map<string, number>();

/** 모두 지워질 때 부를 것(열어 둔 화면이 잠금을 다시 센다) */
const onCleared = new Set<() => void>();

const slot = (userId: number, contractId: number) => `${userId}:${contractId}`;

/** 이 계정의 이 약속에 아직 결과를 보이지 않은 시도. 없으면 null */
export function openFundAttempt(userId: number, contractId: number): FundAttempt | null {
  return attempts.get(slot(userId, contractId)) ?? null;
}

/** 앞 요청이 늦게 닿을 수 있어 새로 보내지 못하는 남은 밀리초. 없으면 0 */
export function fundHoldLeft(userId: number, contractId: number, now: number): number {
  return Math.max(0, (holds.get(slot(userId, contractId)) ?? now) - now);
}

/** 새 시도. 결과를 보이지 않은 앞 시도나 늦게 닿을 수 있는 앞 요청이 있으면 열지 않고 null(요청번호도 만들지 않음) */
export function beginFundAttempt(userId: number, contractId: number, makeKey: () => string, lapsesAt: number, now: number): FundAttempt | null {
  const name = slot(userId, contractId);
  if (attempts.has(name) || fundHoldLeft(userId, contractId, now) > 0) return null;
  holds.delete(name);
  const attempt = newFundAttempt(makeKey(), lapsesAt);
  attempts.set(name, attempt);
  return attempt;
}

/** 결과를 화면에 보였으니 놓는다. 그사이 다른 시도로 바뀌었으면 그대로 둔다 */
export function closeFundAttempt(userId: number, contractId: number, attempt: FundAttempt, now: number): void {
  const name = slot(userId, contractId);
  if (attempts.get(name) !== attempt) return;
  attempts.delete(name);
  if (mayLandLate(attempt, now)) holds.set(name, attempt.lapsesAt);
}

/** 모두 지운다(시험, DEV 패널 「협상 목업 처음으로」) */
export function clearFundAttempts(): void {
  attempts.clear();
  holds.clear();
  for (const tell of onCleared) tell();
}

/** clearFundAttempts 를 듣는다. 제품에서는 불리지 않는다. 돌려주는 함수로 그만 듣는다 */
export function onFundAttemptsCleared(tell: () => void): () => void {
  onCleared.add(tell);
  return () => void onCleared.delete(tell);
}
