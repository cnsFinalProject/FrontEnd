// 문자 본인인증(F1h s1, F1b s4) 자리, 주인 탁유진
// 피그마 F1h 는 화면 안에서 통신사, 이름, 생년월일, 휴대폰을 넣고 문자로 받은 6자리를 3분 안에 넣는다.
// 서버(API-USR-16)는 포트원 V2 본인인증 ID 를 받는다. 이 화면 입력을 포트원에 어떻게 잇는지는 아직 미정이라
// (기능명세 F-USR-04-1 [확인 필요], 미정 사항 4번) 목업 모드만 돈다: 6자리면 통과하고 시험 인증 ID(mock-iv-)를 준다.
// 실제 모드는 IDENTITY_NOT_READY 로 실패한다(src/api/MISSING.md 「계정 찾기 본인인증」).
// 이름, 생년월일, 휴대폰, 인증번호는 로그와 오류 안내에 남기지 않는다(AGENTS.md).

import { apiError, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { CODE_LENGTH, CODE_TTL_MS, type IdentityForm } from '@/domain/identityForm';

const NOT_READY = () => apiError('IDENTITY_NOT_READY', '본인인증은 아직 준비 중이에요.', 0);

/** 목업이 보낸 번호의 끝 시각. 다시 받으면 새로 */
let mockCodeExpiresAt = 0;
let mockSeq = 0;

/** 인증번호를 보낸다. 끝 시각(밀리초)을 돌려준다. 실패는 ApiError */
export async function sendIdentityCode(form: IdentityForm): Promise<number> {
  if (!USE_MOCK) throw NOT_READY();
  void form;
  return mockCall(() => {
    mockCodeExpiresAt = Date.now() + CODE_TTL_MS;
    return mockCodeExpiresAt;
  });
}

/**
 * 받은 6자리를 확인하고 본인인증 ID 를 돌려준다.
 * - IDENTITY_CODE_WRONG: 번호가 틀림 → F1h a1 (목업은 「인증번호 틀림」 스위치)
 * - IDENTITY_CODE_EXPIRED: 3분이 지남 → F1h a2 (목업은 「인증 시간 지남」 스위치나 실제로 3분이 지났을 때)
 * 가입(F1b)은 서버가 약관 동의(API-USR-04) 때 준 본인인증 ID 로 인증하므로 그 ID 를 넘기면 그대로 돌려준다(presetId).
 * 계정 찾기(F1h)는 넘기지 않고 목업이 만든 ID 를 받는다
 */
export async function confirmIdentityCode(code: string, presetId?: string): Promise<string> {
  if (!USE_MOCK) throw NOT_READY();
  return mockCall((flags) => {
    if (flags.identityCodeExpired || mockCodeExpiresAt === 0 || Date.now() >= mockCodeExpiresAt) {
      throw apiError('IDENTITY_CODE_EXPIRED', '인증 시간이 지났어요.', 400);
    }
    if (flags.identityCodeWrong || !new RegExp(`^\\d{${CODE_LENGTH}}$`).test(code)) {
      throw apiError('IDENTITY_CODE_WRONG', '인증번호가 맞지 않아요.', 400);
    }
    mockCodeExpiresAt = 0;
    if (presetId) return presetId;
    mockSeq += 1;
    return `mock-iv-${mockSeq}`;
  });
}
