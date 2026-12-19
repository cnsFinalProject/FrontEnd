// F1c → F1d 로 넘기는 가입 마무리 표, 주인 탁유진
// 명세(API-USR-08, Me.nextStep): 가입 중에는 주계좌를 따로 저장하지 않는다(API-USR-07 은 ACTIVE 만). F1c 에서 고른 계좌와
// 오픈뱅킹 동의 2개를 앱이 들고 있다가 F1d 의 가입 완료(PUT /me/pin)에 PIN 과 함께 보낸다(F-USR-08-1, 08-2).
// 그래서 이 표는 메모리에만 둔다. 앱을 다시 켜면 없어지고, F1d 는 F1c 로 돌려보낸다(가입 대기는 F1c 부터 이어감).
// 이 파일은 node --test 로도 읽는다.

// 로그아웃이나 다른 계정 로그인(세션이 바뀜)이면 지운다. 다른 사람의 계좌와 동의가 PIN 화면으로 넘어가지 않게(PR #37 코드레빗)

import { onSessionChange, sessionGeneration } from '../../../lib/session.ts';
import type { AccountView, ConsentAgreement } from '../../../types/index.ts';

/** generation: 이 표를 만든 세션의 차례 번호. 표는 그 세션에서만 쓴다(PR #37 코드레빗) */
export type SignupDraft = { account: AccountView; consents: ConsentAgreement[]; generation: number };

let draft: SignupDraft | null = null;

/**
 * F1c 가 고른 계좌와 동의를 둔다. startedIn 은 F1c 가 「주계좌 등록」을 시작한 때의 세션 차례 번호.
 * 그사이 세션이 바뀌었으면(다른 계정 로그인, 로그아웃) 늦게 끝난 이전 세션의 결과라 두지 않고 false
 */
export function saveSignupDraft(next: Pick<SignupDraft, 'account' | 'consents'>, startedIn: number): boolean {
  if (startedIn !== sessionGeneration()) return false;
  draft = { account: next.account, consents: [...next.consents], generation: startedIn };
  return true;
}

/** 지금 세션의 표. 다른 세션에서 만든 표는 없는 것으로 본다 */
export function readSignupDraft(): SignupDraft | null {
  if (draft && draft.generation !== sessionGeneration()) draft = null;
  return draft;
}

/** 화면이 처음에 읽어 들고 있는 표가 아직 지금 세션의 바로 그 표인지(F1d 가 보내기 직전에 본다) */
export function isCurrentSignupDraft(held: SignupDraft | null): boolean {
  return held !== null && readSignupDraft() === held;
}

/** 가입을 마쳤거나 처음부터 할 때, 세션이 바뀔 때 */
export function clearSignupDraft(): void {
  draft = null;
}

onSessionChange(clearSignupDraft);
