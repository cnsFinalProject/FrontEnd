// 포트원 V2 본인인증(F1b s4, F1h s1), 주인 탁유진
// 「본인인증 하기」를 누르면 포트원 본인인증 창을 연다. 웹(portone.web.ts): PC 는 화면 위 창, 모바일 웹은 인증 앱으로 갔다가
// 이 화면 주소로 돌아온다(useIdentityReturn). 휴대폰 앱(portone.ts): 포트원 React Native SDK 웹뷰를 화면 전체 창으로 열고 결과를 바로 받는다.
// 결과는 서버가 포트원에 다시 물어 확정한다(API-USR-05, 16). 앱은 본인인증 ID 만 넘긴다.
// - 가입(F1b): 서버가 약관 동의(API-USR-04) 때 준 ID 로 연다. 계정 찾기(F1h), 새 PIN(F1j): 앱이 UUID 를 만든다(src/api/MISSING.md).
//   휴대폰 앱 JS 엔진(Hermes)에는 crypto.randomUUID 가 없어 expo-crypto 의 기기 난수로 만든다(Math.random 은 쓰지 않음).
// - 목업 모드: 포트원 상점 ID 와 채널 키(.env)가 있으면 진짜 포트원 테스트 창을 열고, 없으면 앱 안 테스트 인증 창을 연다
//   (testIdentity.ts, TestIdentityWindow, 12.19 사용자 결정). 어느 창이든 마치면 서버 확인 대신 목업이 받는다
//   (가입은 받은 ID, 찾기는 포트원 창 ID 나 mock-iv-번호). 포트원 창 ID 는 목업 API-USR-16 이 받도록 목업에 적어 둔다
//   (markMockIdentityVerified). 「본인인증 창 실패」 스위치를 켜면 창을 마친 뒤 실패.
//   모바일 웹에서 인증 앱을 다녀와 주소로 받은 결과도 다음 API 앞에서 같은 목업 처리를 거친다(acceptReturnedIdentity).
//   휴대폰 브라우저 가입도 키가 있으면 포트원 창을 연다(12.19 사용자 결정, PR #54 의 휴대폰 가입 테스트 창을 되돌림).
//   목업은 인증 앱을 다녀오면 새 문서라 가입 요청 기억이 없어 「처음부터」 안내로 끝난다(F1b). 가입 요청 복구는 백엔드와 정한 뒤 잇는다.
// - 개발 모드 + 실제 API: 「테스트 본인인증 통과」는 창 없이 시험 ID 를 서버에 바로 보낸다(testIdentityId).
// 본인인증 ID 와 포트원 오류 글은 로그와 화면에 남기지 않는다(AGENTS.md).

import { randomUUID as deviceRandomUUID } from 'expo-crypto';

import { apiError, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { markMockIdentityVerified } from '@/api/mock/fixtures/auth';

import { TEST_IDENTITY_PREFIX } from './identityReturn';
import { openPortOneIdentity, PORTONE_READY } from './portone';
import { openTestIdentityWindow } from './testIdentity';

/** done: 창에서 인증을 마침(서버 확인 전). away: 인증 앱으로 떠남(돌아오면 주소로 결과를 읽음) */
export type IdentityOutcome = { kind: 'done'; identityVerificationId: string } | { kind: 'away' };

/** 창이 실패나 취소로 끝났을 때 안내 */
export const IDENTITY_FAILED_TEXT = '본인인증을 마치지 못했어요. 다시 해 주세요.';

/** 개발 모드에서 실제 API 로 반복 시험할 때만 「테스트 본인인증 통과」를 보인다 */
export const CAN_SKIP_IDENTITY = __DEV__ && !USE_MOCK;

let mockSeq = 0;

/** 본인인증 ID(UUID). 브라우저와 node 는 crypto.randomUUID, 휴대폰 앱은 expo-crypto(기기 난수). 둘 다 안 되면 시작하지 않는다 */
function randomId(): string {
  let uuid: string | undefined = globalThis.crypto?.randomUUID?.();
  if (!uuid) {
    try {
      const made: unknown = deviceRandomUUID();
      uuid = typeof made === 'string' ? made : undefined;
    } catch {
      uuid = undefined;
    }
  }
  if (!uuid) throw apiError('IDENTITY_NOT_READY', '이 기기에서는 본인인증을 시작하지 못했어요.', 0);
  return uuid;
}

/** 목업 모드에서 포트원 창 대신 앱 안 테스트 인증 창을 여는지: 포트원 키(상점 ID, 채널 키)가 없을 때만 */
const OPENS_TEST_WINDOW = USE_MOCK && !PORTONE_READY;

/**
 * 포트원 본인인증 창을 연다. presetId 는 가입(서버가 준 ID). 없으면 새 ID 를 만든다(계정 찾기).
 * 실패나 취소는 IDENTITY_FAILED, 설정이나 창 자리가 없으면 IDENTITY_NOT_READY, 창을 열지 못하면 IDENTITY_WINDOW_FAILED(ApiError)
 */
export async function startIdentityVerification(presetId?: string): Promise<IdentityOutcome> {
  // 목업 모드 앱 안 테스트 인증 창(키 없음). 「취소」는 포트원 창 취소와 같게 IDENTITY_FAILED
  if (OPENS_TEST_WINDOW) {
    const testWindow = openTestIdentityWindow();
    if (!testWindow) throw apiError('IDENTITY_NOT_READY', '테스트 인증 창을 열지 못했어요.', 0);
    if (!(await testWindow)) throw apiError('IDENTITY_FAILED', IDENTITY_FAILED_TEXT, 0);
    return { kind: 'done', identityVerificationId: await mockIdentity(presetId) };
  }
  const result = await openPortOneIdentity(presetId ?? randomId());
  if (!result) return { kind: 'away' };
  if (result.failed) throw apiError('IDENTITY_FAILED', IDENTITY_FAILED_TEXT, 0);
  // 목업 모드는 포트원 테스트 창을 마친 뒤 서버 확인 대신 목업이 받는다
  if (USE_MOCK) return { kind: 'done', identityVerificationId: await mockIdentity(result.identityVerificationId) };
  return { kind: 'done', identityVerificationId: result.identityVerificationId };
}

/**
 * 모바일 웹에서 인증 앱을 다녀와 주소로 받은 성공 결과를 다음 API(가입 API-USR-05, 찾기 API-USR-16) 앞에서 거친다.
 * 목업은 창 응답과 같게 목업이 받는다(「본인인증 창 실패」 스위치면 IDENTITY_FAILED, 포트원 ID 는 목업에 적어 둠).
 * 실제 API 는 받은 ID 를 그대로 돌려준다(서버가 포트원에 다시 물어 확정)
 */
export async function acceptReturnedIdentity(identityVerificationId: string): Promise<string> {
  if (!USE_MOCK) return identityVerificationId;
  return mockIdentity(identityVerificationId);
}

/**
 * 목업이 창 결과를 받는다. 「본인인증 창 실패」 스위치면 실패. ID 가 없으면(계정 찾기 테스트 창) mock-iv-번호.
 * ID 가 있으면(포트원 테스트 창, 가입의 받은 ID) 목업 API-USR-16 이 받도록 적어 둔다
 */
function mockIdentity(identityVerificationId?: string): Promise<string> {
  return mockCall(
    (flags): string => {
      if (flags.identityFailed) throw apiError('IDENTITY_FAILED', IDENTITY_FAILED_TEXT, 0);
      if (identityVerificationId) {
        markMockIdentityVerified(identityVerificationId);
        return identityVerificationId;
      }
      mockSeq += 1;
      return `mock-iv-${mockSeq}`;
    },
    // 우리 서버가 아니라 인증 창을 흉내 낸 것이라 로그인과 상관없다
    { auth: false },
  );
}

/**
 * 「테스트 본인인증 통과」(개발 모드 + 실제 API 만): 포트원 창 없이 서버에 보낼 ID.
 * 계정 찾기는 test-<uuid>, 가입은 서버가 묶어 둔 ID 를 그대로 쓴다(서버 개발 환경이 통과시켜야 함, src/api/MISSING.md)
 */
export function testIdentityId(presetId?: string): string {
  if (!CAN_SKIP_IDENTITY) throw apiError('IDENTITY_NOT_READY', '테스트 본인인증은 개발 모드에서만 돼요.', 0);
  return presetId ?? `${TEST_IDENTITY_PREFIX}${randomId()}`;
}
