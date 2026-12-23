// 대여 송금 시도 기억(화면보다 오래 사는 메모리), 주인 진성민(4.4.5 F4f). 갚기의 store/repayAttempts(탁유진)와 같은 생각
// 보내는 중에 화면을 나갔다 오면 그 시도의 결과만 이어서 확인하고, 끝나지 않은 시도가 있는 동안 새 요청번호를 만들지 않는다.
// 계정(내 정보 userId)과 약속 번호로 하나씩 둔다. 로그아웃해도 지우지 않아 같은 계정으로 다시 들어오면 이어진다. 다른 계정에는 보이지 않는다.
// 승인 토큰과 PIN 은 넣지 않는다. 저장소에 쓰지 않아 앱을 끄면 사라지고, 그 뒤에는 약속 상태(DISBURSING)로만 안다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { type FundAttempt, newFundAttempt } from '../domain/fundFlow.ts';

const attempts = new Map<string, FundAttempt>();

const slot = (userId: number, contractId: number) => `${userId}:${contractId}`;

/** 이 계정의 이 약속에 아직 결과를 보이지 않은 시도. 없으면 null */
export function openFundAttempt(userId: number, contractId: number): FundAttempt | null {
  return attempts.get(slot(userId, contractId)) ?? null;
}

/** 새 시도. 결과를 보이지 않은 앞 시도가 있으면 열지 않고 null(요청번호도 만들지 않음) */
export function beginFundAttempt(userId: number, contractId: number, makeKey: () => string): FundAttempt | null {
  const name = slot(userId, contractId);
  if (attempts.has(name)) return null;
  const attempt = newFundAttempt(makeKey());
  attempts.set(name, attempt);
  return attempt;
}

/** 결과를 화면에 보였으니 놓는다. 그사이 다른 시도로 바뀌었으면 그대로 둔다 */
export function closeFundAttempt(userId: number, contractId: number, attempt: FundAttempt): void {
  const name = slot(userId, contractId);
  if (attempts.get(name) === attempt) attempts.delete(name);
}

/** 모두 지운다(시험, DEV 패널 「협상 목업 처음으로」) */
export function clearFundAttempts(): void {
  attempts.clear();
}
