// F1c → F1d 로 넘기는 가입 마무리 표, 주인 탁유진
// 명세(API-USR-08, Me.nextStep): 가입 중에는 주계좌를 따로 저장하지 않는다(API-USR-07 은 ACTIVE 만). F1c 에서 고른 계좌와
// 오픈뱅킹 동의 2개를 앱이 들고 있다가 F1d 의 가입 완료(PUT /me/pin)에 PIN 과 함께 보낸다(F-USR-08-1, 08-2).
// 그래서 이 표는 메모리에만 둔다. 앱을 다시 켜면 없어지고, F1d 는 F1c 로 돌려보낸다(가입 대기는 F1c 부터 이어감).
// 이 파일은 node --test 로도 읽는다.

// 로그아웃이나 다른 계정 로그인(세션이 바뀜)이면 지운다. 다른 사람의 계좌와 동의가 PIN 화면으로 넘어가지 않게(PR #37 코드레빗)

import { onSessionChange } from '../../../lib/session.ts';
import type { AccountView, ConsentAgreement } from '../../../types/index.ts';

export type SignupDraft = { account: AccountView; consents: ConsentAgreement[] };

let draft: SignupDraft | null = null;

export function saveSignupDraft(next: SignupDraft): void {
  draft = { account: next.account, consents: [...next.consents] };
}

export function readSignupDraft(): SignupDraft | null {
  return draft;
}

/** 가입을 마쳤거나 처음부터 할 때, 세션이 바뀔 때 */
export function clearSignupDraft(): void {
  draft = null;
}

onSessionChange(clearSignupDraft);
