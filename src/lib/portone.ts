// 포트원 본인인증 창 열기, 휴대폰 앱(iOS, Android) 쪽, 주인 탁유진
// 웹은 portone.web.ts(@portone/browser-sdk/v2)가 대신 쓰인다(Expo 가 플랫폼에 맞는 파일을 고름).
// 브라우저 SDK 는 앱에서 돌지 않아, 앱은 포트원 React Native SDK 나 웹뷰로 붙일 때까지 준비 중으로 실패한다(src/api/MISSING.md).

import { apiError } from '@/api/client';

import type { PortOneResult } from './identityReturn';

/** 앱은 포트원 창을 아직 열 수 없다. 목업 모드는 테스트 인증 창을 연다(identity.ts) */
export const PORTONE_READY = false;

/** 앱은 포트원 창으로 화면을 떠나지 않는다(웹 쪽 설명은 portone.web.ts) */
export function portoneLeavesPage(): boolean {
  return false;
}

/** 포트원 창을 연다. 창이 끝나면 결과, 모바일 웹처럼 인증 앱으로 떠나면 null */
export async function openPortOneIdentity(identityVerificationId: string): Promise<PortOneResult | null> {
  void identityVerificationId;
  throw apiError('IDENTITY_NOT_READY', '앱 본인인증은 아직 준비 중이에요.', 0);
}
