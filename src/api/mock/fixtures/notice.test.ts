import assert from 'node:assert/strict';
import { test } from 'node:test';

import { mockAlertSettings, mockUpdateAlertSettings, resetNoticeMock } from './notice.ts';

test('상환 알림 목업: 처음은 켜짐, 끈 값이 남고 처음으로 되돌릴 수 있다', () => {
  resetNoticeMock();
  assert.equal(mockAlertSettings().repaymentAlertEnabled, true);
  assert.deepEqual(mockUpdateAlertSettings({ repaymentAlertEnabled: false }), { repaymentAlertEnabled: false });
  assert.equal(mockAlertSettings().repaymentAlertEnabled, false);
  // 며칠 전 알릴지는 서버 상수
  assert.deepEqual(mockAlertSettings().daysBefore, [1, 3, 5, 7]);
  resetNoticeMock();
  assert.equal(mockAlertSettings().repaymentAlertEnabled, true);
});

test('예외 스위치: 못 읽음과 저장 못 함은 503, 저장 못 하면 값이 그대로, 알림 날 없음은 빈 목록', () => {
  resetNoticeMock();
  assert.throws(() => mockAlertSettings({ alertReadFail: true }), { code: 'UPSTREAM_UNAVAILABLE' });
  assert.throws(() => mockUpdateAlertSettings({ repaymentAlertEnabled: false }, { alertSaveFail: true }), { code: 'UPSTREAM_UNAVAILABLE' });
  assert.equal(mockAlertSettings().repaymentAlertEnabled, true);
  assert.deepEqual(mockAlertSettings({ alertNoDays: true }).daysBefore, []);
});
