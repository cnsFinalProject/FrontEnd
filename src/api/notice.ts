// 알림(notification) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6(12-15 사본) 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-NTF-05 GET /me/alert-settings   상환 알림 설정(켜짐 여부, 며칠 전 알릴지). F10a 「상환 알림」
//   API-NTF-06 PUT /me/alert-settings   상환 알림 켜기, 끄기
// 알림함(F9a, F9b) API 는 그 화면 작업 때 이 파일에 더한다.

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockAlertSettings, mockUpdateAlertSettings } from '@/api/mock/fixtures/notice';
import { sessionGeneration } from '@/lib/session';
import type { AlertSettings, AlertSettingsUpdate } from '@/types';

/** API-NTF-05 상환 알림 설정. 저장한 적 없으면 켜짐 */
export async function getAlertSettings(): Promise<AlertSettings> {
  if (USE_MOCK) return mockCall(() => mockAlertSettings());
  return request<AlertSettings>('/me/alert-settings');
}

/** API-NTF-06 상환 알림 켜기, 끄기. 서버가 저장한 값을 돌려준다 */
export async function updateAlertSettings(body: AlertSettingsUpdate): Promise<AlertSettingsUpdate> {
  if (USE_MOCK) return mockCall(() => mockUpdateAlertSettings(body));
  return request<AlertSettingsUpdate>('/me/alert-settings', { method: 'PUT', body });
}

export const noticeKeys = {
  all: ['notice'] as const,
  alertSettings: ['notice', 'alertSettings'] as const,
};

export function useAlertSettings() {
  return useQuery({ queryKey: noticeKeys.alertSettings, queryFn: getAlertSettings });
}

/**
 * 상환 알림 바꾸기. 되면 서버가 돌려준 값으로 설정을 바꾸고 다시 읽는다(화면은 저장하는 동안 스위치를 잠근다).
 * - 값을 넣기 전에 진행 중인 설정 읽기를 멈춘다. 저장 전에 보낸 읽기가 늦게 와서 저장한 값을 덮지 않게 한다
 * - 실패해도 다시 읽어 서버 값과 맞춘다
 * - 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 응답을 버린다
 * - 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거치게 한다(networkMode always)
 */
export function useUpdateAlertSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updateAlertSettings,
    networkMode: 'always',
    onMutate: () => ({ generation: sessionGeneration() }),
    onSuccess: async (saved, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      await queryClient.cancelQueries({ queryKey: noticeKeys.alertSettings });
      // 멈추기를 기다리는 사이에 로그아웃했을 수 있어 한 번 더 본다
      if (sent?.generation !== sessionGeneration()) return;
      queryClient.setQueryData<AlertSettings>(noticeKeys.alertSettings, (settings) =>
        settings ? { ...settings, repaymentAlertEnabled: saved.repaymentAlertEnabled } : settings,
      );
    },
    onSettled: (_saved, _error, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      void queryClient.invalidateQueries({ queryKey: noticeKeys.alertSettings });
    },
  });
}
