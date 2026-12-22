// 갚기 시도 기억(화면보다 오래 사는 메모리), 주인 탁유진(10번, PR #69 코드래빗 5002231697, 진성민 재현)
// 첫 갚기 요청(API-TR-04)의 답이 늦는 동안 a7 에서 약속 상세로 나갔다 다시 들어오면, 그 요청이 서버에 닿기 전에 회차(API-TR-03)를 읽어
// pendingRepayment 가 비어 보인다. 그때 s2 를 열어 새 PIN, 새 요청번호로 또 보내지 않게, 끝나지 않은 시도를 여기 둔다.
// 계정(내 정보 API-USR 의 userId), 약속 번호, 회차 번호로 시도 하나를 기억한다: 요청번호, 답을 기다리는 보내기 수, 다시 보내기를 썼는지,
// 알게 된 송금 번호, 다 끝났는지. 다른 계정에는 보이지 않는다.
// 로그아웃이나 탈퇴, 401 로 세션이 끝나도 지우지 않는다. 같은 계정으로 다시 로그인하면 새 요청 없이 조회로 결과를 이어 본다(PR #69 코드래빗).
// 승인 토큰은 넣지 않는다(토큰은 보내는 함수 안에만). 저장소(AsyncStorage 등)에 쓰지 않고 앱을 끄면 사라진다.
// 시도가 끝나는 때와 적는 곳은 domain/repayFlow(followRepay). 이 파일은 시도를 열고 찾기만 한다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { newRepayAttempt, type RepayAttempt } from '../domain/repayFlow.ts';

const attempts = new Map<string, RepayAttempt>();

const slot = (userId: number, contractId: number, installmentId: number) => `${userId}:${contractId}:${installmentId}`;

/** 이 계정의 이 약속에 끝나지 않은 시도. 없으면 null. 끝난 시도는 이때 지운다 */
export function openRepayAttempt(userId: number, contractId: number): RepayAttempt | null {
  const prefix = `${userId}:${contractId}:`;
  let open: RepayAttempt | null = null;
  for (const [name, attempt] of attempts) {
    if (!name.startsWith(prefix)) continue;
    if (attempt.settled) attempts.delete(name);
    else open ??= attempt;
  }
  return open;
}

/**
 * 새 시도를 연다. 이 계정의 이 약속에 끝나지 않은 시도가 있으면 열지 않고 null(새 요청번호도 만들지 않는다).
 * makeKey 는 새 요청번호를 만드는 함수(lib/requestKey newRequestKey). 열 수 있을 때만 부른다
 */
export function beginRepayAttempt(userId: number, contractId: number, installmentId: number, makeKey: () => string): RepayAttempt | null {
  if (openRepayAttempt(userId, contractId)) return null;
  const attempt = newRepayAttempt(installmentId, makeKey());
  attempts.set(slot(userId, contractId, installmentId), attempt);
  return attempt;
}

/** 모두 지운다(테스트만 쓴다. 앱은 로그아웃 때도 지우지 않는다) */
export function clearRepayAttempts(): void {
  attempts.clear();
}
