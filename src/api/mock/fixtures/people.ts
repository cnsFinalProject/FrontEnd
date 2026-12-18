// 목업 사람 이름표(아이디, 실명), 주인 탁유진
// auth.ts 와 user.ts 가 같이 쓴다. 아무것도 import 하지 않는다.
// user.ts 가 auth.ts 를 읽고(지금 로그인한 아이디) auth.ts 가 user.ts 를 읽으면 먼저 읽힌 쪽 값이 아직 없어 앱이 멈춘다(PR #37 코드레빗).
// 그래서 auth.ts 는 user.ts 대신 이 파일을 읽는다.
// 이 파일은 node --test 로도 읽는다.

/** 목업 기본 계정 박도윤(user.ts doyunMe 와 같은 값) */
export const DOYUN = { loginId: 'doyun_park', name: '박도윤' } as const;
