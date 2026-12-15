// 내 정보(user) 목업 데이터 · 주인: 탁유진 (getMe 목업만 진성민이 먼저 만듦, 아래 src/api/user.ts 머리말 참고)
// 모양: API 명세 초안 v0.6.15 Me(API-USR-19). 목업에는 로그인한 사람이 없어서 연결을 시작하는 박도윤으로 둔다.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { DevFlags } from '../../../store/devState.ts';
import type { Me } from '../../../types/index.ts';

/** 가입을 마친 박도윤. 계좌번호는 가린 값만 */
export const doyunMe: Me = {
  userId: 1,
  loginId: 'doyun_park',
  status: 'ACTIVE',
  nextStep: 'NONE',
  name: '박도윤',
  phoneMasked: '010-****-1234',
  birthDate: '1990-05-12',
  primaryAccount: {
    accountRef: 'acc-doyun-01',
    bankCode: '088',
    bankName: '모의은행',
    productName: '모의은행 입출금',
    maskedNumber: '110-***-***482',
  },
  pinSet: true,
  pinLocked: false,
  kakaoLinked: false,
  pinFailedCount: 0,
};

/**
 * 「주계좌 없음」 스위치: 본인인증까지 하고 주계좌를 고르지 않은 가입 대기(PENDING).
 * Me.nextStep 은 PENDING 이면 ACCOUNT, primaryAccount 는 null(F2a a0)
 */
export function mockMe(flags: DevFlags): Me {
  if (!flags.noMainAccount) return doyunMe;
  return { ...doyunMe, status: 'PENDING', nextStep: 'ACCOUNT', primaryAccount: null, pinSet: false };
}
