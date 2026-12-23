// 알림(notification) API, 주인 탁유진
// 화면은 이 함수들(또는 아래 훅)만 부른다. 목업/실제 전환은 EXPO_PUBLIC_USE_MOCK.
// 경로 기준: API 명세 v0.6(12-15 사본) 「API 목록」. 앞의 /api/v1 은 client.ts 가 붙인다.
//   API-NTF-05 GET /me/alert-settings   상환 알림 설정(켜짐 여부, 며칠 전 알릴지). F10a 「상환 알림」, F10h 알림 설정(두 화면이 같은 값)
//   API-NTF-06 PUT /me/alert-settings   상환 알림 켜기, 끄기
// 알림함(F9a, F9b) API 는 그 화면 작업 때 이 파일에 더한다.

import { useMutation, useMutationState, useQuery, useQueryClient } from '@tanstack/react-query';

import { request, USE_MOCK } from '@/api/client';
import { mockCall } from '@/api/mock';
import { mockAlertSettings, mockUpdateAlertSettings } from '@/api/mock/fixtures/notice';
import { sessionGeneration } from '@/lib/session';
import type { AlertSettings, AlertSettingsUpdate } from '@/types';

/** API-NTF-05 상환 알림 설정. 저장한 적 없으면 켜짐 */
export async function getAlertSettings(): Promise<AlertSettings> {
  if (USE_MOCK) return mockCall((flags) => mockAlertSettings(flags));
  return request<AlertSettings>('/me/alert-settings');
}

/** API-NTF-06 상환 알림 켜기, 끄기. 서버가 저장한 값을 돌려준다 */
export async function updateAlertSettings(body: AlertSettingsUpdate): Promise<AlertSettingsUpdate> {
  if (USE_MOCK) return mockCall((flags) => mockUpdateAlertSettings(body, flags));
  return request<AlertSettingsUpdate>('/me/alert-settings', { method: 'PUT', body });
}

export const noticeKeys = {
  all: ['notice'] as const,
  alertSettings: ['notice', 'alertSettings'] as const,
  /** 상환 알림 저장(API-NTF-06). F10a 와 F10h 가 서로의 저장 중을 안다 */
  saveAlertSettings: ['notice', 'saveAlertSettings'] as const,
};

/** 상환 알림 설정. 인터넷이 끊겨도 읽기를 시작해 실패(「불러오지 못했어요」)까지 간다(networkMode always, 멈춰 기다리지 않음) */
export function useAlertSettings() {
  return useQuery({ queryKey: noticeKeys.alertSettings, queryFn: getAlertSettings, networkMode: 'always' });
}

/** 지금 저장하고 있는 값(어느 화면에서 눌렀든). 저장 중이 아니면 null */
export function useSavingRepaymentAlert(): boolean | null {
  const saving = useMutationState({
    filters: { mutationKey: noticeKeys.saveAlertSettings, status: 'pending' },
    select: (mutation) => (mutation.state.variables as AlertSettingsUpdate | undefined)?.repaymentAlertEnabled ?? null,
  });
  return saving.at(-1) ?? null;
}

type AlertSaveResult = {
  /** 저장됨. 서버가 돌려준 값 */
  onSaved?: (enabled: boolean) => void;
  onFailed?: () => void;
};

/**
 * 상환 알림 바꾸기. 되면 서버가 돌려준 값으로 설정을 바꾸고 다시 읽는다(화면은 저장하는 동안 스위치를 잠근다).
 * - 값을 넣기 전에 진행 중인 설정 읽기를 멈춘다. 저장 전에 보낸 읽기가 늦게 와서 저장한 값을 덮지 않게 한다
 * - 실패해도 다시 읽어 서버 값과 맞춘다
 * - 보낸 뒤 로그아웃이나 다른 계정 로그인이 있었으면(세션 차례 번호가 다름) 응답을 버린다
 * - 인터넷이 끊겨도 요청을 시작해 10초 제한과 오류 안내를 거치게 한다(networkMode always)
 * - 저장하는 동안 화면을 떠나도 결과(onSaved, onFailed)를 알린다. 세션이 바뀌었으면 알리지 않는다
 * - 저장은 한 번에 하나. 다른 화면에서 누른 것이 아직 저장 중이면(같은 순간 두 번 누름 포함) 새로 보내지 않는다
 */
export function useUpdateAlertSettings({ onSaved, onFailed }: AlertSaveResult = {}) {
  const queryClient = useQueryClient();
  const { mutate } = useMutation({
    mutationKey: noticeKeys.saveAlertSettings,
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
      onSaved?.(saved.repaymentAlertEnabled);
    },
    onError: (_error, _body, sent) => {
      if (sent?.generation === sessionGeneration()) onFailed?.();
    },
    onSettled: (_saved, _error, _body, sent) => {
      if (sent?.generation !== sessionGeneration()) return;
      void queryClient.invalidateQueries({ queryKey: noticeKeys.alertSettings });
    },
  });
  return (body: AlertSettingsUpdate) => {
    if (queryClient.isMutating({ mutationKey: noticeKeys.saveAlertSettings }) > 0) return;
    mutate(body);
  };
}
