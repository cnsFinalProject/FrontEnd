// F10b 계좌 등록(API-TR-11 CHANGE)이 401, SESSION_REPLACED 로 끝났을 때 할 일, 주인 탁유진
// 셈은 로그인이 끝났을 때 쓰는 공통 함수와 같다(src/lib/sessionEnd.ts endSessionIf, 4.1.4 에서 옮김). F10b 가 먼저 끝내면 공통 처리는 할 일이 없다.
// 이 파일은 node --test 로도 읽는다.

/** sentIn 은 등록을 보낸 때의 세션 차례 번호. 보낸 세션일 때만 그 세션을 끝낸다(PR #39 코드레빗) */
export { endSessionIf as endRegisterSession } from '../../../lib/sessionEnd.ts';
