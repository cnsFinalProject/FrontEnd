// 알림(notification) 목업 데이터, 주인 탁유진
// 모양: API 명세 v0.6 API-NTF-05, 06(상환 알림 설정). 켜기, 끄기만 사용자가 바꾸고 며칠 전 알릴지(daysBefore)는 서버 상수다.
// 바꾼 값은 앱을 다시 켜기 전까지 목업 안에 남는다. 처음으로는 resetNoticeMock.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import type { AlertSettings, AlertSettingsUpdate } from '../../../types/index.ts';

/** 명세 예시 값(1, 3, 5, 7일 전). 화면에는 보이지 않는다 */
const DAYS_BEFORE: readonly number[] = [1, 3, 5, 7];

/** 저장한 적 없으면 켜짐(명세 API-NTF-05) */
let repaymentAlertEnabled = true;

export function resetNoticeMock(): void {
  repaymentAlertEnabled = true;
}

/** API-NTF-05 상환 알림 설정 */
export function mockAlertSettings(): AlertSettings {
  return { repaymentAlertEnabled, daysBefore: [...DAYS_BEFORE] };
}

/** API-NTF-06 상환 알림 켜기, 끄기. 저장한 값을 돌려준다 */
export function mockUpdateAlertSettings(body: AlertSettingsUpdate): AlertSettingsUpdate {
  repaymentAlertEnabled = body.repaymentAlertEnabled;
  return { repaymentAlertEnabled };
}
