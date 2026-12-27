// 알림(notification) 목업 데이터, 주인 탁유진
// 모양: API 명세 v0.6 API-NTF-05, 06(상환 알림 설정). 켜기, 끄기만 사용자가 바꾸고 며칠 전 알릴지(daysBefore)는 서버 상수다.
// 바꾼 값은 앱을 다시 켜기 전까지 목업 안에 남는다. 처음으로는 resetNoticeMock.
// 이 파일은 node --test 로도 읽으므로 '@/' 경로 별칭을 쓰지 않는다.

import { apiError } from '../../client.ts';
import type { DevFlags } from '../../../store/devState.ts';
import type { AlertSettings, AlertSettingsUpdate } from '../../../types/index.ts';

/** 명세 예시 값(1, 3, 5, 7일 전). F10h 「이렇게 알려요」가 큰 수부터 그린다 */
const DAYS_BEFORE: readonly number[] = [1, 3, 5, 7];

/** 저장한 적 없으면 켜짐(명세 API-NTF-05) */
let repaymentAlertEnabled = true;

export function resetNoticeMock(): void {
  repaymentAlertEnabled = true;
}

/** 예외 스위치 가운데 이 목업이 보는 것 */
type AlertFlags = Partial<Pick<DevFlags, 'alertReadFail' | 'alertSaveFail' | 'alertNoDays'>>;

/** API-NTF-05 상환 알림 설정. 「상환 알림 못 읽음」이면 503, 「상환 알림 날 없음」이면 daysBefore 가 빈 목록 */
export function mockAlertSettings(flags: AlertFlags = {}): AlertSettings {
  if (flags.alertReadFail) throw apiError('UPSTREAM_UNAVAILABLE', '상환 알림을 불러오지 못했어요.', 503);
  return { repaymentAlertEnabled, daysBefore: flags.alertNoDays ? [] : [...DAYS_BEFORE] };
}

/** API-NTF-06 상환 알림 켜기, 끄기. 저장한 값을 돌려준다. 「상환 알림 저장 못 함」이면 503, 값은 그대로 */
export function mockUpdateAlertSettings(body: AlertSettingsUpdate, flags: AlertFlags = {}): AlertSettingsUpdate {
  if (flags.alertSaveFail) throw apiError('UPSTREAM_UNAVAILABLE', '상환 알림을 바꾸지 못했어요.', 503);
  repaymentAlertEnabled = body.repaymentAlertEnabled;
  return { repaymentAlertEnabled };
}
