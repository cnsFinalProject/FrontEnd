// 계좌 등록 테스트베드 갈래(API-TR-11 응답에 authorizeUrl 이 있을 때), 주인 탁유진
// F10b(CHANGE)와 F1c(SIGNUP)가 같이 쓴다(12.28 features/me/hooks 에서 옮김). 테스트베드(P7)로 바꿀 때는 화면을 고치지 않고 이 함수 안만 채운다.
// 백엔드 답(12-18):
//   - 여는 방법: 앱 안 웹뷰가 아니라 expo-web-browser 의 openAuthSessionAsync(authorizeUrl, REGISTRATION_RETURN_URL).
//     iOS 는 ASWebAuthenticationSession, 안드로이드는 Custom Tabs(시스템 브라우저라 본인인증 화면에 안전하고 돌아오는 주소도 바로 받음)
//   - 금융결제원 → 서버 API-TR-12(/api/v1/openbanking/callback) → 서버가 아래 딥링크로 302. 주소의 result 가 SUCCESS 또는 FAILED
//   - SUCCESS → 다음 단계(F10b s2, F1c s1), FAILED → 실패 알림창(F10b a2, F1c a3), 사용자가 그냥 닫음(cancel, dismiss) → 알림창 없이 그 자리
//   - 이 주소로 앱이 새로 열릴 때 「없는 화면」이 뜨지 않게 결과만 받고 원래 화면으로 돌려보내는 빈 경로 app/openbanking/result.tsx 가 필요하다
// TODO(P7 테스트베드): expo-web-browser 를 더하고 아래처럼 채운다. 빈 경로 파일도 같이 만든다.
//   if (!result.authorizeUrl) return 'FAILED'; // 응답 칸은 null 일 수 있다(부르는 쪽이 registerBroken 으로 먼저 거름)
//   const session = await WebBrowser.openAuthSessionAsync(result.authorizeUrl, REGISTRATION_RETURN_URL);
//   if (session.type !== 'success') return 'CANCEL';
//   return new URL(session.url).searchParams.get('result') === 'SUCCESS' ? 'SUCCESS' : 'FAILED';
//   result.expiresAt(가안 10분)이 지났으면 FAILED 로 본다.
// code, state 값은 앱이 다루지 않는다(서버가 받는다). 주소와 결과를 로그에 남기지 않는다.

import type { AccountRegistrationResponse } from '@/types';
import { toast } from '@/ui/toast';

/** API-TR-12 가 302 로 돌려보내는 앱 딥링크(app.json scheme baroborrow). 주소 끝에 ?result=SUCCESS|FAILED 가 붙는다 */
export const REGISTRATION_RETURN_URL = 'baroborrow://openbanking/result';

/** SUCCESS = 다음 단계, FAILED = 실패 알림창(F10b a2, F1c a3), CANCEL = 알림창 없이 그 자리 */
export type TestbedOutcome = 'SUCCESS' | 'FAILED' | 'CANCEL';

/** notReadySub: 아직 연결 전이라는 토스트의 둘째 줄. 하던 일(바꾸기, 등록)이 화면마다 달라 부르는 화면이 준다 */
export async function openTestbedRegistration(_result: AccountRegistrationResponse, notReadySub: string): Promise<TestbedOutcome> {
  // 아직 연결 전이라 안내만 하고 그 자리에 둔다
  toast('은행 계좌 등록 화면은 아직 연결 전이에요', { sub: notReadySub });
  return 'CANCEL';
}
